-- The live line, straight to each person (Alex, 24 Dec 2026: "ready for many people"). Safe to run again.
-- Until now Realtime read every change of roar_messages and asked, for each connected person, whether they may see it:
-- one message cost as many checks as there were people online. Now the database itself sends each change to the private
-- channel live:<person> of the people of that chat only, after the very rules a read goes through (roar_sees,
-- roar_hist_ok, only_for). Nobody can listen to another's channel and no app can write in one (policy below).
-- The old way (the tables in the publication supabase_realtime) stays until the installed apps have moved.

create or replace function public.roar_live_row(op text, tbl text, n jsonb, o jsonb) returns jsonb
language sql immutable set search_path to 'public' as $$
  select jsonb_build_object('table', tbl, 'eventType', op, 'new', coalesce(n, '{}'::jsonb), 'old', coalesce(o, '{}'::jsonb))
$$;

-- a message, new or changed (edited, deleted for everyone, a poll's file...): to those who may read it
create or replace function public.roar_live_message() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare u uuid; body jsonb;
begin
  if roar_importing() then return null; end if;
  if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;
  body := roar_live_row(tg_op, 'roar_messages', to_jsonb(new), case when tg_op = 'UPDATE' then jsonb_build_object('id', old.id) end);
  for u in select m.user_id from roar_members m where m.room_id = new.room_id
      and (new.only_for is null or new.only_for = m.user_id or new.user_id = m.user_id)
      and (m.history_from is null or new.created_at >= m.history_from)
      and roar_sees(m.user_id, new.room_id, new.channel)
      and not exists (select 1 from roar_suspended s where s.user_id = m.user_id)
  loop perform realtime.send(body, 'row', 'live:' || u::text, true); end loop;
  return null;
exception when others then raise warning 'roar_live_message: %', sqlerrm; return null; -- a message is never lost for this
end $$;

-- reactions and pins: the chat's people; roles: a word to read the list again
create or replace function public.roar_live_side() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare u uuid; body jsonb; n jsonb; o jsonb; r uuid;
begin
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if n is not distinct from o then return null; end if;
  r := coalesce(n, o)->>'room_id';
  if tg_table_name = 'roar_roles' then n := null; o := null; end if;
  body := roar_live_row(tg_op, tg_table_name, n, o);
  for u in select m.user_id from roar_members m where m.room_id = r
      and not exists (select 1 from roar_suspended s where s.user_id = m.user_id)
  loop perform realtime.send(body, 'row', 'live:' || u::text, true); end loop;
  return null;
exception when others then raise warning 'roar_live_side: %', sqlerrm; return null;
end $$;

-- a chat's name, picture, pin, auto-delete...: read the list again (its last_message_at moves with every message, told already)
create or replace function public.roar_live_room() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare u uuid;
begin
  if to_jsonb(new) - '{last_message_at,ends_warned}'::text[] is not distinct from to_jsonb(old) - '{last_message_at,ends_warned}'::text[] then return null; end if;
  for u in select m.user_id from roar_members m where m.room_id = new.id
  loop perform realtime.send(roar_live_row('UPDATE', 'roar_rooms', null, null), 'row', 'live:' || u::text, true); end loop;
  return null;
exception when others then raise warning 'roar_live_room: %', sqlerrm; return null;
end $$;

-- my own place in a chat (added, taken out, read on another device, muted): only to me
create or replace function public.roar_live_member() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' then
    if new is not distinct from old then return null; end if;
    -- one's own message moves one's own read mark: the message itself is already on its way
    if pg_trigger_depth() > 1 and to_jsonb(new) - 'last_read_at' = to_jsonb(old) - 'last_read_at' then return null; end if;
  end if;
  perform realtime.send(roar_live_row(tg_op, 'roar_members', null, null), 'row', 'live:' || coalesce(new.user_id, old.user_id)::text, true);
  return null;
exception when others then raise warning 'roar_live_member: %', sqlerrm; return null;
end $$;

revoke all on function public.roar_live_row(text, text, jsonb, jsonb), public.roar_live_message(), public.roar_live_side(), public.roar_live_room(), public.roar_live_member() from public, anon, authenticated;

drop trigger if exists roar_live on public.roar_messages;
create trigger roar_live after insert or update on public.roar_messages for each row execute function public.roar_live_message();
drop trigger if exists roar_live on public.roar_reactions;
create trigger roar_live after insert or update or delete on public.roar_reactions for each row execute function public.roar_live_side();
drop trigger if exists roar_live on public.roar_pins;
create trigger roar_live after insert or update or delete on public.roar_pins for each row execute function public.roar_live_side();
drop trigger if exists roar_live on public.roar_roles;
create trigger roar_live after insert or update or delete on public.roar_roles for each row execute function public.roar_live_side();
drop trigger if exists roar_live on public.roar_rooms;
create trigger roar_live after update on public.roar_rooms for each row execute function public.roar_live_room();
drop trigger if exists roar_live on public.roar_members;
create trigger roar_live after insert or update or delete on public.roar_members for each row execute function public.roar_live_member();

-- one listens only to one's own; there is no policy to write, so only the database sends here
drop policy if exists roar_live_read on realtime.messages;
create policy roar_live_read on realtime.messages for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'live:' || (select auth.uid())::text and (select public.roar_aal_ok()));

-- Realtime keeps what it sent for three days; a message's words must not outlive the message, so ours go in minutes
select cron.schedule('roar-live-tidy', '*/5 * * * *', $$delete from realtime.messages where topic like 'live:%' and inserted_at < (now() at time zone 'utc') - interval '2 minutes'$$);
