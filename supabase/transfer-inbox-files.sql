-- Received as single files (Alex, 6 Dec 2026: "My Files is a drive; what people send me should show as files, one by one"):
-- every file of every drop on my receive page in the last 30 days, with who sent it. Only the page's owner. Safe to run again.
drop function if exists public.roar_transfer_inbox_files();
create function public.roar_transfer_inbox_files()
returns table (drop_id uuid, bundle text, sender_name text, sender_email text, message text, received_at timestamptz,
  token text, name text, size bigint, type text, expires_at timestamptz, path text, downloads bigint)
language sql stable security definer set search_path = public as $$
  select i.id, i.bundle, i.sender_name, i.sender_email, i.message, i.created_at,
         l.token, l.name, l.size::bigint, l.type, l.expires_at, l.path, coalesce(l.downloads, 0)::bigint
  from public.roar_transfer_inbox i
  join public.roar_transfer_bundles b on b.token = i.bundle
  join public.roar_transfer_links l on l.token = any(b.tokens)
  where i.owner = auth.uid() and i.created_at > now() - interval '60 days' and l.stopped_at is null
    and not exists (select 1 from public.roar_transfer_hidden h where h.user_id = auth.uid() and h.path = l.path)
  order by i.created_at desc, array_position(b.tokens, l.token)
$$;
revoke all on function public.roar_transfer_inbox_files() from public, anon;
grant execute on function public.roar_transfer_inbox_files() to authenticated;
