-- Move to Topic (Alex, 19 Dec 2026): a message goes from one topic of a chat to another, the same message (its time,
-- sender, reactions and replies kept), not a copy. One's own messages, or any message for a group's admin. The topic it
-- came from is kept as words (moved_from) for the small "moved from" line. Not in a PROject, not in an Encrypted Chat
-- message. ch null = General. Safe to run again.

alter table public.roar_messages add column if not exists moved_from text;

create or replace function public.roar_move_topic(ids uuid[], ch text) returns integer
language plpgsql security definer set search_path = public as $$
declare m record; n integer := 0; k text; from_t text;
begin
  if ids is null or array_length(ids, 1) is null then return 0; end if;
  if array_length(ids, 1) > 200 then raise exception 'Move up to 200 messages at a time.'; end if;
  for m in select x.id, x.room_id, x.user_id, x.channel, x.kind, x.file from roar_messages x where x.id = any(ids) and x.deleted_at is null loop
    if not roar_is_member(m.room_id) then raise exception 'You are not in this chat.'; end if;
    if exists (select 1 from roar_pro_projects p where p.room_id = m.room_id) then raise exception 'A project has its own three chats.'; end if;
    select kind into k from roar_rooms where id = m.room_id;
    if m.user_id is distinct from auth.uid() and not (k = 'group' and roar_is_admin(m.room_id)) then
      raise exception 'You can move only your own messages.';
    end if;
    if ch is not null and not exists (select 1 from roar_topics t where t.room_id = m.room_id and 't:' || t.id::text = ch) then
      raise exception 'This topic is not there any more.';
    end if;
    if m.channel is not distinct from ch then continue; end if;
    select t.title into from_t from roar_topics t where m.channel is not null and 't:' || t.id::text = m.channel and t.room_id = m.room_id;
    update roar_messages set channel = ch, moved_from = coalesce(from_t, 'General') where id = m.id;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.roar_move_topic(uuid[], text) from public, anon;
grant execute on function public.roar_move_topic(uuid[], text) to authenticated;
