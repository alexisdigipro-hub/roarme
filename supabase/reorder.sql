-- Reorder (Alex, 27 Dec 2026): one's own last five messages of a chat change places among themselves. What was sent when
-- stays true: created_at is never touched (read marks, pages and the list stand on it). ord_at is the place in the chat
-- (another's created_at of the same five, null = its own), reordered = dragged by its sender, shown to everyone beside
-- the time. An app that does not know ord_at shows the order they were sent in. Safe to run again.
alter table public.roar_messages add column if not exists ord_at timestamptz;
alter table public.roar_messages add column if not exists reordered boolean;

-- nobody sends a message already put somewhere else
create or replace function public.roar_reorder_guard() returns trigger
language plpgsql set search_path to 'public' as $$
begin new.ord_at := null; new.reordered := null; return new; end $$;
revoke all on function public.roar_reorder_guard() from public, anon, authenticated;
drop trigger if exists roar_reorder_guard on public.roar_messages;
create trigger roar_reorder_guard before insert on public.roar_messages for each row
  when (new.ord_at is not null or new.reordered is not null) execute function public.roar_reorder_guard();

-- ids: the messages in their new order, top to bottom; hands: those that were dragged
create or replace function public.roar_reorder(room uuid, ids uuid[], hands uuid[]) returns void
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); n int := coalesce(array_length(ids, 1), 0); ch text; five uuid[]; slots timestamptz[]; was uuid[]; i int;
begin
  if me is null or not roar_aal_ok() or not roar_is_member(room) or roar_blocked_in(room) then raise exception 'not allowed'; end if;
  if n < 2 or n > 5 or (select count(distinct x) from unnest(ids) x) <> n then raise exception 'two to five messages'; end if;
  select m.channel into ch from roar_messages m where m.id = ids[1] and m.room_id = room and m.user_id = me;
  if not found or not roar_sees(me, room, ch) then raise exception 'not your messages'; end if;
  perform 1 from roar_messages m where m.id = any(ids) order by m.id for update;
  select array_agg(q.id) into five from (select m.id from roar_messages m
    where m.room_id = room and m.user_id = me and m.channel is not distinct from ch
      and m.deleted_at is null and m.kind <> 'system' and m.only_for is null and not coalesce(m.file ? 'imported', false)
    order by m.created_at desc limit 5) q;
  if not (ids <@ coalesce(five, '{}')) then raise exception 'only your last five messages'; end if;
  select array_agg(coalesce(m.ord_at, m.created_at) order by coalesce(m.ord_at, m.created_at), m.created_at, m.id),
         array_agg(m.id order by coalesce(m.ord_at, m.created_at), m.created_at, m.id)
    into slots, was from roar_messages m where m.id = any(ids);
  if was = ids then return; end if;
  for i in 2..n loop if slots[i] <= slots[i - 1] then slots[i] := slots[i - 1] + interval '1 microsecond'; end if; end loop;
  for i in 1..n loop
    update roar_messages m set ord_at = nullif(slots[i], m.created_at), reordered = case when m.id = any(coalesce(hands, '{}')) then true else m.reordered end
      where m.id = ids[i] and (coalesce(m.ord_at, m.created_at) <> slots[i] or (m.id = any(coalesce(hands, '{}')) and m.reordered is null));
  end loop;
end $$;
revoke all on function public.roar_reorder(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.roar_reorder(uuid, uuid[], uuid[]) to authenticated;
