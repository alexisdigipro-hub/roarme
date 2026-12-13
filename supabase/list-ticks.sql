-- The chat list's ticks (Alex, 13 Dec 2026, from a colleague: "under the time, the sent or read ticks"): the chats of
-- mine whose newest message someone else has read. Chat.jsx shows the ticks only where that newest message is my own.
create or replace function public.roar_my_seen() returns setof uuid
language sql stable security definer set search_path = public as $$
  select m.room_id from roar_members m join roar_rooms r on r.id = m.room_id
  where m.user_id = auth.uid() and r.last_message_at is not null
    and exists (select 1 from roar_members o where o.room_id = m.room_id and o.user_id <> auth.uid() and o.last_read_at >= r.last_message_at)
$$;
revoke all on function public.roar_my_seen() from public, anon;
grant execute on function public.roar_my_seen() to authenticated;
