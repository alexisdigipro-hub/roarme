-- The cleanup every 15 minutes (roar-cleanup -> roar_orphan_files) took every chat file no message points to, and so
-- also the Location Scout photos a PROject keeps in roar-files/<room>/scout-* (they live in roar_pro_projects.scouts,
-- not in a message): they went about an hour after they were added (found 2 Dec). Safe to run again.
create or replace function public.roar_orphan_files() returns table (bucket text, name text)
language sql stable security definer set search_path = public, storage as $$
  select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id in ('roar-files', 'roar-transfers')
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from roar_messages m
      where (m.file->>'path' = o.name or m.file->>'thumb' = o.name) and coalesce(m.file->>'bucket', 'roar-files') = o.bucket_id)
    and not (o.bucket_id = 'roar-files' and split_part(o.name, '/', 2) like 'scout-%' and exists (
      select 1 from roar_pro_projects p where p.room_id::text = split_part(o.name, '/', 1) and strpos(p.scouts::text, o.name) > 0))
  limit 1000
$$;
revoke all on function public.roar_orphan_files() from public, anon, authenticated;
grant execute on function public.roar_orphan_files() to service_role;
