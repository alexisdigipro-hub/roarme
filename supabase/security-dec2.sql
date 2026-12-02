-- Security check of 2 December 2026 (Alex: "a full service, no security holes"). Safe to run again.
-- Found by a read-only review of the live database; nothing here was applied without Alex's yes.

-- 1. roar_project_add_member (the old, empty roar_projects feature) told any signed-in user whether an email
--    has a Roar account and its id. Nothing in RoarMe calls it any more.
revoke execute on function public.roar_project_add_member(uuid, text, text) from public, anon, authenticated;

-- 2. Telegram import wrote messages under another member's account. Now every imported message is the
--    importer's own, carrying the other person's name only as file.imported.as (drawn as "imported", never as theirs).
create or replace function public.roar_import_messages(r uuid, rows jsonb) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); x jsonb; f jsonb; clean jsonb; u uuid; k text; d timestamptz; rep uuid; mid uuid; tag jsonb; n int := 0; len int; today int; key text; who text;
begin
  if me is null or not roar_aal_ok() then raise exception 'Sign in first'; end if;
  if not roar_is_member(r) then raise exception 'You are not in this chat'; end if;
  if exists (select 1 from roar_rooms where id = r and kind = 'group') and not roar_is_admin(r) then raise exception 'Only an admin of the group can import its history'; end if;
  if roar_blocked_in(r) then raise exception 'You cannot write in this chat'; end if;
  if exists (select 1 from roar_e2e_sessions where room_id = r and ended_at is null) then raise exception 'Turn Encrypted Chat off first'; end if;
  if jsonb_typeof(rows) is distinct from 'array' then raise exception 'Nothing to import'; end if;
  len := jsonb_array_length(rows);
  if len = 0 then return 0; end if;
  if len > 200 then raise exception 'Too many messages in one go'; end if;
  insert into roar_import_log (user_id, day, n) values (me, current_date, len)
    on conflict (user_id, day) do update set n = roar_import_log.n + excluded.n returning roar_import_log.n into today;
  if today > 150000 then raise exception 'That is enough for today. The import goes on from where it stopped tomorrow.'; end if;
  perform set_config('roar.importing', '1', true);
  for x in select * from jsonb_array_elements(rows) loop
    begin mid := (x->>'id')::uuid; d := (x->>'at')::timestamptz; exception when others then continue; end;
    if mid is null or d is null then continue; end if;
    u := null; begin u := nullif(x->>'user_id', '')::uuid; exception when others then u := null; end;
    tag := jsonb_build_object('src', 'telegram', 'by', me);
    who := nullif(left(coalesce(x->>'as', ''), 80), '');
    if u is not null and u <> me and exists (select 1 from roar_members where room_id = r and user_id = u) then
      select coalesce(nullif(display_name, ''), username) into who from roar_profiles where id = u;
    end if;
    if u is distinct from me and who is not null then tag := tag || jsonb_build_object('as', left(who, 80)); end if;
    k := coalesce(x->>'kind', 'text');
    if k not in ('text', 'image', 'file', 'voice') then k := 'text'; end if;
    f := case when jsonb_typeof(x->'file') = 'object' then x->'file' else '{}'::jsonb end;
    clean := '{}'::jsonb;
    foreach key in array array['path', 'name', 'size', 'type', 'thumb', 'dur', 'peaks', 'round', 'asFile', 'location'] loop
      if f ? key then clean := clean || jsonb_build_object(key, f->key); end if;
    end loop;
    if clean ? 'path' and split_part(clean->>'path', '/', 1) <> r::text then continue; end if;
    if clean ? 'thumb' and split_part(clean->>'thumb', '/', 1) <> r::text then clean := clean - 'thumb'; end if;
    if k in ('image', 'file', 'voice') and not (clean ? 'path') then k := 'text'; end if;
    if pg_column_size(clean) > 20000 then clean := clean - 'peaks'; end if;
    rep := null; begin rep := nullif(x->>'reply_to', '')::uuid; exception when others then rep := null; end;
    if rep is not null and not exists (select 1 from roar_messages where id = rep and room_id = r) then rep := null; end if;
    insert into roar_messages (id, room_id, user_id, kind, body, file, reply_to, created_at)
      values (mid, r, me, k, left(coalesce(x->>'body', ''), 20000), clean || jsonb_build_object('imported', tag), rep, d)
      on conflict (id) do nothing;
    if found then n := n + 1; end if;
  end loop;
  perform set_config('roar.importing', '0', true);
  return n;
end $function$;

-- 3. A message's sender cannot bring back a deleted message (an admin's or their own delete), and nobody can
--    forge file.imported (drawn under someone else's name) outside a real import.
create or replace function public.roar_message_guard() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null and new.deleted_at is null then raise exception 'A deleted message stays deleted'; end if;
    if old.deleted_at is not null then new.body := old.body; end if;
  elsif coalesce(current_setting('roar.importing', true), '0') <> '1' and new.file is not null and new.file ? 'imported' then
    new.file := new.file - 'imported';
  end if;
  return new;
end $$;
drop trigger if exists roar_message_guard on public.roar_messages;
create trigger roar_message_guard before insert or update on public.roar_messages for each row execute function public.roar_message_guard();

-- 4. PROjects: only a group's admin makes it a project or stops it, so an ordinary member can no longer create the
--    row (which hid older messages from everyone) or delete it (which tore down the three chats' walls).
--    Members who see Pre Production keep saving the Workspace (upsert on an existing row).
create or replace function public.roar_is_project(r uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from roar_pro_projects where room_id = r) $$;
revoke execute on function public.roar_is_project(uuid) from public, anon;
grant execute on function public.roar_is_project(uuid) to authenticated;
drop policy if exists roar_pro_projects_add on public.roar_pro_projects;
create policy roar_pro_projects_add on public.roar_pro_projects for insert to authenticated
  with check (roar_is_member(room_id) and exists (select 1 from roar_rooms r where r.id = room_id and r.kind = 'group')
              and (roar_is_admin(room_id) or roar_is_project(room_id)));
drop policy if exists roar_pro_projects_drop on public.roar_pro_projects;
create policy roar_pro_projects_drop on public.roar_pro_projects for delete to authenticated using (roar_is_admin(room_id));

-- 5. Chat files follow the PROjects chats and "Show Earlier Messages": a member who is walled off reads only the
--    files of messages they can see, their own uploads and (Pre Production) the Workspace's own files.
--    Uploading keeps the plain member check (roar_file_ok).
create index if not exists roar_messages_file_path on public.roar_messages (room_id, (file->>'path')) where file ? 'path';
create index if not exists roar_messages_file_thumb on public.roar_messages (room_id, (file->>'thumb')) where file ? 'thumb';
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
    where m.room_id = r and (m.file->>'path' = objname or m.file->>'thumb' = objname)
      and m.deleted_at is null and roar_sees(me, r, m.channel) and roar_hist_ok(me, r, m.created_at)
      and (m.only_for is null or m.only_for = me or m.user_id = me));
end $$;
revoke execute on function public.roar_file_read_ok(text, uuid) from public, anon;
grant execute on function public.roar_file_read_ok(text, uuid) to authenticated;
drop policy if exists roar_files_read on storage.objects;
create policy roar_files_read on storage.objects for select to authenticated
  using (bucket_id = 'roar-files' and roar_file_read_ok(name, owner));

-- 6. A Production Hub owner's Add All Team respects each person's "Who can add me to groups".
create or replace function public.roar_add_hub_team(r uuid) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n integer;
begin
  if not exists (select 1 from roar_members where room_id = r and user_id = auth.uid() and role = 'admin') then raise exception 'Only an admin of the group can add the team'; end if;
  insert into roar_members (room_id, user_id, role, channels)
  select r, hm.member, 'member', hm.channels from roar_hub_members hm
  where hm.owner = auth.uid()
    and not exists (select 1 from roar_members x where x.room_id = r and x.user_id = hm.member)
    and not exists (select 1 from roar_blocks b where (b.blocker = hm.member and b.blocked = auth.uid()) or (b.blocker = auth.uid() and b.blocked = hm.member))
    and roar_may_add(hm.member)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $function$;

-- 7. A live location row stays in the chat it was sent to (only its place and end move).
revoke update on public.roar_live from anon, authenticated;
grant update (lat, lng, acc, until, stopped_at, updated_at) on public.roar_live to authenticated;

-- 8. Tidy: the anon role holds no grants on tables that only signed-in people use (RLS already shut them).
do $$ declare t text; begin
  foreach t in array array['roar_live','roar_polls','roar_poll_votes','roar_voip_tokens','roar_notifications','roar_group_calls','roar_connect','roar_projects','roar_project_members'] loop
    if to_regclass('public.' || t) is not null then execute format('revoke all on public.%I from anon', t); end if;
  end loop;
end $$;
