-- Edit one's own Notice (Alex, 17 Dec 2026). The file column is not open to UPDATE, so this changes a Notice's words
-- (body) and its blocks (file.post) for the sender alone: the message must be theirs, not deleted and already a Notice.
-- Safe to run again.
create or replace function public.roar_edit_notice(msg uuid, b text, post jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select id, user_id, file, deleted_at into m from roar_messages where id = msg;
  if m.id is null or m.user_id <> auth.uid() then raise exception 'not your message'; end if;
  if m.deleted_at is not null then raise exception 'deleted'; end if;
  if m.file is null or not (m.file ? 'post') then raise exception 'not a notice'; end if;
  if b is null or length(btrim(b)) = 0 or length(b) > 8000 then raise exception 'bad text'; end if;
  if jsonb_typeof(post) <> 'object' or jsonb_typeof(post->'b') <> 'array' or pg_column_size(post) > 200000 then raise exception 'bad notice'; end if;
  update roar_messages set body = b, file = jsonb_set(m.file, '{post}', post), edited_at = now() where id = msg;
end $$;
revoke all on function public.roar_edit_notice(uuid, text, jsonb) from public, anon;
grant execute on function public.roar_edit_notice(uuid, text, jsonb) to authenticated;
