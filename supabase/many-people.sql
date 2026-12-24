-- Ready for many people, part two (Alex, 24 Dec 2026: "fix all four, and look again for anything that will weigh when there
-- are many people, or big or many files"). After live-direct.sql. Safe to run again.

-- ---------- the live line carries more, so the apps stop asking ----------

-- my own place in a chat goes only to me; how far I have read goes to the others too: to everyone in a chat of up to 30,
-- to whoever wrote its last message in a bigger one (or a group of 500 would send 250,000 words for each message)
create or replace function public.roar_live_member() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare u uuid; body jsonb; n int;
begin
  if tg_op = 'UPDATE' then
    if new is not distinct from old then return null; end if;
    -- one's own message moves one's own read mark: the message itself is already on its way
    if pg_trigger_depth() > 1 and to_jsonb(new) - 'last_read_at' = to_jsonb(old) - 'last_read_at' then return null; end if;
    if new.last_read_at > old.last_read_at then
      body := roar_live_row('UPDATE', 'roar_reads', jsonb_build_object('room_id', new.room_id, 'user_id', new.user_id, 'last_read_at', new.last_read_at), null);
      select count(*) into n from (select 1 from roar_members where room_id = new.room_id limit 31) x;
      if n <= 30 then
        for u in select m.user_id from roar_members m where m.room_id = new.room_id and m.user_id <> new.user_id
            and not exists (select 1 from roar_suspended s where s.user_id = m.user_id)
        loop perform realtime.send(body, 'row', 'live:' || u::text, true); end loop;
      else
        select x.user_id into u from roar_messages x where x.room_id = new.room_id order by x.created_at desc limit 1;
        if u is not null and u <> new.user_id and exists (select 1 from roar_members where room_id = new.room_id and user_id = u)
          then perform realtime.send(body, 'row', 'live:' || u::text, true); end if;
      end if;
    end if;
  end if;
  perform realtime.send(roar_live_row(tg_op, 'roar_members', null, null), 'row', 'live:' || coalesce(new.user_id, old.user_id)::text, true);
  return null;
exception when others then raise warning 'roar_live_member: %', sqlerrm; return null;
end $$;

-- someone changed their name, photo or status: only who it was goes out (each app then reads them through roar_people,
-- with its own rules on what may be seen), to the people they share a chat with
create or replace function public.roar_live_profile() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare u uuid; body jsonb;
begin
  if (new.username, new.display_name, new.bio, new.avatar_url, new.name_color, new.privacy, new.presence, new.status_emoji, new.status_text, new.status_until, new.birth_day, new.birth_month, new.birthday_vis)
    is not distinct from
     (old.username, old.display_name, old.bio, old.avatar_url, old.name_color, old.privacy, old.presence, old.status_emoji, old.status_text, old.status_until, old.birth_day, old.birth_month, old.birthday_vis) then return null; end if;
  body := roar_live_row('UPDATE', 'roar_people', jsonb_build_object('id', new.id), null);
  for u in select distinct o.user_id from roar_members m join roar_members o on o.room_id = m.room_id
      where m.user_id = new.id and o.user_id <> new.id limit 500
  loop perform realtime.send(body, 'row', 'live:' || u::text, true); end loop;
  return null;
exception when others then raise warning 'roar_live_profile: %', sqlerrm; return null;
end $$;
drop trigger if exists roar_live on public.roar_profiles;
create trigger roar_live after update of username, display_name, bio, avatar_url, name_color, privacy, presence, status_emoji, status_text, status_until, birth_day, birth_month, birthday_vis
  on public.roar_profiles for each row execute function public.roar_live_profile();

-- "typing…": one word to the chat's people on the line they already hold, instead of a line per chat (up to 40 a person).
-- The apps not updated yet still listen on typing-<room>, so it goes there too until they are gone
create or replace function public.roar_typing(r uuid, is_on boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare u uuid; me uuid := auth.uid(); body jsonb; n int;
begin
  if me is null or not roar_aal_ok() or not roar_is_member(r) or exists (select 1 from roar_suspended where user_id = me) then return; end if;
  select count(*) into n from (select 1 from roar_members where room_id = r limit 201) x;
  if n > 200 then return; end if;
  body := jsonb_build_object('r', r, 'u', me, 'on', coalesce(is_on, false));
  for u in select m.user_id from roar_members m where m.room_id = r and m.user_id <> me
  loop perform realtime.send(body, 't', 'live:' || u::text, true); end loop;
  perform realtime.send(body, 't', 'typing-' || r::text, false);
end $$;

-- the light question that stands in for the whole list: when did anything last come, and in how many chats
create or replace function public.roar_pulse() returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('at', max(r.last_message_at), 'n', count(*))
  from roar_members m join roar_rooms r on r.id = m.room_id
  where m.user_id = auth.uid() and roar_aal_ok()
    and not (exists (select 1 from roar_pro_projects p where p.room_id = r.id) and roar_proj_paused(r.id))
$$;

revoke all on function public.roar_live_member(), public.roar_live_profile() from public, anon, authenticated;
revoke all on function public.roar_typing(uuid, boolean), public.roar_pulse() from public, anon;
grant execute on function public.roar_typing(uuid, boolean), public.roar_pulse() to authenticated;

select cron.schedule('roar-live-tidy', '*/5 * * * *', $$delete from realtime.messages where (topic like 'live:%' or topic like 'typing-%') and inserted_at < (now() at time zone 'utc') - interval '2 minutes'$$);

-- ---------- counting stops at 1,000 ----------
-- a muted group left unread for months would be counted whole, every time the list is read
create or replace function public.roar_my_rooms()
 returns table(room_id uuid, kind text, title text, avatar_url text, last_message_at timestamp with time zone, muted boolean, archived boolean, last_read_at timestamp with time zone, role text, unread integer, last_body text, last_kind text, last_user uuid, last_deleted boolean, members uuid[], project boolean, channels text[])
 language sql stable security definer set search_path to 'public'
as $function$
  select r.id, r.kind, r.title, r.avatar_url, r.last_message_at, m.muted, m.archived, m.last_read_at, m.role,
    (select count(*)::int from (select 1 from roar_messages x where x.room_id = r.id and x.created_at > m.last_read_at
       and x.user_id is distinct from auth.uid() and x.deleted_at is null and (x.only_for is null or x.only_for = auth.uid())
       and (pp.room_id is null or roar_sees(auth.uid(), r.id, x.channel)) limit 1000) few),
    l.body, l.kind, l.user_id, l.deleted_at is not null,
    (select array_agg(mm.user_id) from roar_members mm where mm.room_id = r.id),
    pp.room_id is not null,
    case when pp.room_id is null then null when m.role = 'admin' then '{pre,prod,post}'::text[] else coalesce(m.channels, '{prod}') end
  from roar_members m
  join roar_rooms r on r.id = m.room_id
  left join roar_pro_projects pp on pp.room_id = r.id
  left join lateral (select y.body, y.kind, y.user_id, y.deleted_at from roar_messages y where y.room_id = r.id
    and (y.only_for is null or y.only_for = auth.uid())
    and (pp.room_id is null or roar_sees(auth.uid(), r.id, y.channel)) order by y.created_at desc limit 1) l on true
  where m.user_id = auth.uid()
    and (pp.room_id is null or not roar_proj_paused(r.id))
  order by r.last_message_at desc
$function$;

-- the @ in the list looks at a chat's newest 1,000 unread messages
create or replace function public.roar_my_mentions()
 returns table(room_id uuid, n integer)
 language sql stable security definer set search_path to 'public'
as $function$
  select m.room_id, count(*)::int
  from roar_members m
  cross join lateral (select y.room_id, y.body, y.user_id, y.deleted_at, y.kind from roar_messages y
    where y.room_id = m.room_id and y.created_at > m.last_read_at order by y.created_at desc limit 1000) x
  where m.user_id = auth.uid() and x.user_id is distinct from auth.uid() and x.deleted_at is null and x.kind <> 'system'
    and x.body like '%@%' and auth.uid() in (select public.roar_mentioned(x.room_id, x.body, x.user_id, false))
  group by m.room_id
$function$;

-- ---------- the cleaning every 15 minutes ----------
-- it looked at every message ever written, with every member of its chat; now only at what may be gone: deleted for everyone,
-- hidden by someone, or in a chat all its people cleared. The answer is the same
create index if not exists roar_messages_deleted on public.roar_messages (deleted_at) where deleted_at is not null;
create or replace function public.roar_cleanup_ids() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select m.id from roar_messages m where m.deleted_at is not null and m.deleted_at < now() - interval '10 minutes'
  union
  select m.id from roar_messages m
  where m.id in (select h.message_id from roar_msg_hides h) and m.created_at < now() - interval '10 minutes'
    and exists (select 1 from roar_members mm where mm.room_id = m.room_id)
    and not exists (select 1 from roar_members mm where mm.room_id = m.room_id
      and not exists (select 1 from roar_msg_hides h where h.user_id = mm.user_id and h.message_id = m.id)
      and not (mm.cleared_at is not null and mm.cleared_at >= m.created_at))
  union
  select m.id from (select mm.room_id, min(mm.cleared_at) as upto from roar_members mm group by mm.room_id having bool_and(mm.cleared_at is not null)) c
  join roar_messages m on m.room_id = c.room_id and m.created_at <= c.upto and m.created_at < now() - interval '10 minutes'
$$;
revoke all on function public.roar_cleanup_ids() from public, anon, authenticated;
create or replace function public.roar_cleanup_rows()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare n int;
begin
  delete from roar_messages where id in (select x from roar_cleanup_ids() x limit 5000);
  get diagnostics n = row_count;
  return n;
end $function$;

-- "does any message still use this file?" was a walk through all messages for each file; now a look in an index
create index if not exists roar_messages_any_path on public.roar_messages ((file->>'path')) where (file->>'path') is not null;
create index if not exists roar_messages_any_thumb on public.roar_messages ((file->>'thumb')) where (file->>'thumb') is not null;
create index if not exists roar_messages_with_light on public.roar_messages (created_at) where file ? 'light' or file ? 'roartransfer';

-- a chat's newest reactions
create index if not exists roar_reactions_newest on public.roar_reactions (room_id, created_at desc);
drop index if exists public.roar_reactions_room;

-- the same index twice
drop index if exists public.roar_calls_caller_started;

-- ---------- one scheduled message that cannot go no longer holds everybody's ----------
create or replace function public.roar_send_scheduled()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare
  s record;
  n int := 0;
  step interval;
  k int;
  nxt timestamptz;
begin
  -- only the minute job runs this, never a signed-in person
  if auth.uid() is not null then raise exception 'not allowed'; end if;
  for s in select * from roar_scheduled where send_at <= now() order by send_at limit 500 for update skip locked loop
    begin
      if not exists (select 1 from roar_members where room_id = s.room_id and user_id = s.user_id) then
        delete from roar_scheduled where id = s.id;
        continue;
      end if;
      if exists (select 1 from roar_e2e_sessions where room_id = s.room_id and ended_at is null) then continue; end if;
      if not exists (select 1 from roar_rooms x join roar_members m on m.room_id = x.id and m.user_id <> s.user_id
          join roar_blocks b on (b.blocker = s.user_id and b.blocked = m.user_id) or (b.blocker = m.user_id and b.blocked = s.user_id)
          where x.id = s.room_id and x.kind = 'direct') then
        insert into roar_messages (room_id, user_id, kind, body, reply_to, file)
          values (s.room_id, s.user_id, 'text', s.body, (select id from roar_messages where id = s.reply_to and room_id = s.room_id), '{"scheduled": true}'::jsonb);
        n := n + 1;
      end if;
      step := case s.repeat when 'day' then interval '1 day' when 'week' then interval '7 days' when '2weeks' then interval '14 days'
        when 'month' then interval '1 month' when '3months' then interval '3 months' when '6months' then interval '6 months'
        when 'year' then interval '1 year' end;
      if step is null then
        delete from roar_scheduled where id = s.id;
      else
        k := s.times + 1;
        loop
          nxt := s.first_at + step * k;
          exit when nxt > now();
          k := k + 1;
        end loop;
        update roar_scheduled set send_at = nxt, times = k, reply_to = null where id = s.id;
      end if;
    exception when others then
      raise warning 'roar_send_scheduled %: %', s.id, sqlerrm; -- the others go; this one is tried again in the next minute
    end;
  end loop;
  return n;
end $function$;
