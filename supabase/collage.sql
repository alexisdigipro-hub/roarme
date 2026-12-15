-- Photos and videos sent in a row show as one collage (Alex, 15 Dec 2026). Whether a group shows as a collage or one by
-- one is kept on its first message: null or true = collage, false = one by one. Anyone who sees the message may change
-- it, and it changes for everyone in the chat. Safe to run again.
alter table public.roar_messages add column if not exists collage boolean;

create or replace function public.roar_set_collage(msg uuid, v boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m record;
begin
  select id, room_id, channel, created_at into m from roar_messages where id = msg and deleted_at is null;
  if m.id is null or not roar_is_member(m.room_id)
     or not roar_sees(auth.uid(), m.room_id, coalesce(m.channel, 'pre'))
     or not roar_hist_ok(auth.uid(), m.room_id, m.created_at) then
    raise exception 'not a member';
  end if;
  update roar_messages set collage = v where id = msg;
end $$;
revoke all on function public.roar_set_collage(uuid, boolean) from public, anon;
grant execute on function public.roar_set_collage(uuid, boolean) to authenticated;
