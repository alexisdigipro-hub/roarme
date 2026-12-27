-- My GIFs (Alex, 27 Dec 2026: "every user can put up a small video and we make it a GIF"). A GIF someone makes from a video
-- is a small mp4 with no sound. It goes into the chat as any video does (roar-files), and a copy stays with the one who
-- made it, in a bucket of their own (roar-gifs/<me>/<random>-<width>x<height>.mp4), so it is there to send again after the
-- message is gone. No table: the folder is the list. KLIPY's GIFs are never kept here, only their address in the message.
-- Safe to run again.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('roar-gifs', 'roar-gifs', false, 6291456, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- one's own folder only, and at most 200 in it
create or replace function public.roar_gif_room() returns boolean
language sql stable security definer set search_path to 'public', 'storage' as $$
  select auth.uid() is not null and roar_aal_ok()
    and (select count(*) from storage.objects o where o.bucket_id = 'roar-gifs' and o.name like auth.uid()::text || '/%') < 200
$$;
revoke all on function public.roar_gif_room() from public, anon;
grant execute on function public.roar_gif_room() to authenticated;

drop policy if exists roar_gifs_read on storage.objects;
create policy roar_gifs_read on storage.objects for select to authenticated
  using (bucket_id = 'roar-gifs' and split_part(name, '/', 1) = (select auth.uid())::text and public.roar_aal_ok());
drop policy if exists roar_gifs_write on storage.objects;
create policy roar_gifs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'roar-gifs' and split_part(name, '/', 1) = (select auth.uid())::text and public.roar_gif_room());
drop policy if exists roar_gifs_delete on storage.objects;
create policy roar_gifs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'roar-gifs' and split_part(name, '/', 1) = (select auth.uid())::text and public.roar_aal_ok());

-- the cleanup every 15 minutes (roaries.sql's own words, with the GIFs of a deleted account added)
create or replace function public.roar_orphan_files() returns table (bucket text, name text)
language sql stable security definer set search_path to 'public', 'storage' as $$
  (select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id = 'roar-roaries'
    and case when exists (select 1 from roar_roaries r where r.path = o.name)
      then exists (select 1 from roar_roaries r join roar_messages m on m.id = r.message_id where r.path = o.name
        and (r.done_at < now() - interval '2 minutes' or m.deleted_at is not null or r.created_at < now() - interval '14 days'))
      else o.created_at < now() - interval '1 hour' end
  limit 1000)
  union all
  (select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id = 'roar-gifs' and not exists (select 1 from auth.users u where u.id::text = split_part(o.name, '/', 1))
  limit 1000)
  union all
  (select o.bucket_id::text, o.name::text from storage.objects o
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
  limit 1000)
$$;
revoke execute on function public.roar_orphan_files() from public, anon, authenticated;
grant execute on function public.roar_orphan_files() to service_role;
