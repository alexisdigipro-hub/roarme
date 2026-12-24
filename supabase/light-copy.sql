-- The light copy of a RoarTransfer video (Alex, 24 Dec 2026; src/light.js): a big video plays in the chat from a 720p copy
-- the sender's device made, and its card shows a small still. Both lie in the chat's own folder of roar-files. Here: the
-- sender puts the copy's path on the message once it is made; the files count as in use until the transfer ends, then the
-- cleaner takes them; and who sees the message may read them. Safe to run again.

create or replace function public.roar_light_in(f jsonb, objname text) returns boolean
language sql immutable set search_path to 'public' as $$
  select coalesce(f->>'light' = objname, false)
    or (jsonb_typeof(f->'roartransfer'->'files') = 'array'
        and (jsonb_path_exists(f, '$.roartransfer.files[*] ? (@.light == $n || @.thumb == $n)', jsonb_build_object('n', objname))))
$$;
revoke execute on function public.roar_light_in(jsonb, text) from public, anon, authenticated;

-- i: which file of a card (from 0), null for a file of its own. p: the copy's path, or 'self' (the original plays as it is)
create or replace function public.roar_set_light(msg uuid, i int, p text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m record; at text[];
begin
  if auth.uid() is null or not roar_aal_ok() then raise exception 'Sign in first'; end if;
  select id, room_id, user_id, file, deleted_at into m from roar_messages where id = msg for update;
  if m.id is null or m.user_id <> auth.uid() then raise exception 'not your message'; end if;
  if m.deleted_at is not null then return; end if;
  if p is null or (p <> 'self' and not (split_part(p, '/', 1) = m.room_id::text and exists (
    select 1 from storage.objects o where o.bucket_id = 'roar-files' and o.name = p and o.owner = auth.uid()))) then raise exception 'bad file'; end if;
  if i is null then
    if m.file->>'bucket' is distinct from 'roar-transfers' then raise exception 'not a transfer'; end if;
    at := array['light'];
  else
    if i < 0 or jsonb_typeof(m.file->'roartransfer'->'files'->i) is distinct from 'object' then raise exception 'not a transfer'; end if;
    at := array['roartransfer', 'files', i::text, 'light'];
  end if;
  update roar_messages set file = jsonb_set(m.file, at, to_jsonb(p), true) where id = msg;
end $$;
revoke execute on function public.roar_set_light(uuid, int, text) from public, anon;
grant execute on function public.roar_set_light(uuid, int, text) to authenticated;

create or replace function public.roar_orphan_files() returns table (bucket text, name text)
language sql stable security definer set search_path to 'public', 'storage' as $$
  select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id in ('roar-files', 'roar-transfers')
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from roar_messages m
      where (m.file->>'path' = o.name or m.file->>'thumb' = o.name) and coalesce(m.file->>'bucket', 'roar-files') = o.bucket_id)
    -- a transfer's light copy and stills, until the transfer ends (compared as text: a date that is no date breaks nothing)
    and not (o.bucket_id = 'roar-files' and exists (select 1 from roar_messages m
      where (m.file ? 'light' or m.file ? 'roartransfer') and roar_light_in(m.file, o.name)
        and coalesce(m.file->>'expires', m.file->'roartransfer'->>'expires', '9') > to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS')))
    and not (o.bucket_id = 'roar-files' and split_part(o.name, '/', 2) like 'scout-%' and exists (
      select 1 from roar_pro_projects p where p.room_id::text = split_part(o.name, '/', 1) and strpos(p.scouts::text, o.name) > 0))
  limit 1000
$$;
revoke execute on function public.roar_orphan_files() from public, anon, authenticated;
grant execute on function public.roar_orphan_files() to service_role;

create or replace function public.roar_file_read_ok(objname text, obj_owner uuid) returns boolean
language plpgsql stable security definer set search_path to 'public' as $$
declare f text := split_part(objname, '/', 1); r uuid; me uuid := auth.uid();
begin
  if f !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  r := f::uuid;
  if not (roar_aal_ok() and roar_is_member(r)) then return false; end if;
  if obj_owner = me then return true; end if;
  if not exists (select 1 from roar_pro_projects where room_id = r)
     and not exists (select 1 from roar_members where room_id = r and user_id = me and history_from is not null) then
    return true;
  end if;
  if roar_is_admin(r) then return true; end if;
  if roar_sees(me, r, 'pre') and split_part(objname, '/', 2) like 'scout-%' then return true; end if;
  return exists (
    select 1 from roar_messages m
    where m.room_id = r and (m.file->>'path' = objname or m.file->>'thumb' = objname
        or ((m.file ? 'light' or m.file ? 'roartransfer') and roar_light_in(m.file, objname)))
      and m.deleted_at is null and roar_sees(me, r, m.channel) and roar_hist_ok(me, r, m.created_at)
      and (m.only_for is null or m.only_for = me or m.user_id = me));
end $$;
revoke execute on function public.roar_file_read_ok(text, uuid) from public, anon;
grant execute on function public.roar_file_read_ok(text, uuid) to authenticated;
