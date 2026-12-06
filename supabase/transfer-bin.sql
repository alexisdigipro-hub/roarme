-- RoarTransfer's Bin (Alex, 6 Dec 2026: "whatever I delete goes to the Bin first"). Applied 6 Dec. Safe to run again.
-- Delete stops the link and keeps the file 30 days; Restore brings the link back (its old expiry, at least one more day);
-- Empty bin / Delete for good lets the file go. The hourly R2 sweep (roartransfer-r2 'sweep') keeps a file while a live
-- link points at it, so a binned R2 file keeps one hidden live row (ip 'bin-keep', a random token nobody has, dated one
-- second before the original so it never becomes the file's token) for 30 days. Restore and Empty bin take it away.
alter table public.roar_transfer_links add column if not exists binned_at timestamptz;
alter table public.roar_transfer_links add column if not exists binned_exp timestamptz;

create or replace function public.roar_transfer_bin(paths text[])
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if auth.uid() is null or not public.roar_aal_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  with b as (
    update public.roar_transfer_links l set binned_at = now(), binned_exp = l.expires_at,
      stopped_at = coalesce(l.stopped_at, now()), expires_at = least(l.expires_at, now())
    where l.path = any(paths) and l.created_by = auth.uid() and l.binned_at is null and l.stopped_at is null
      and l.expires_at > now() and coalesce(l.ip, '') <> 'bin-keep'
    returning l.path, l.name, l.size, l.type, l.created_at, l.store, l.created_by
  ), k as (
    insert into public.roar_transfer_links (token, path, name, size, type, expires_at, created_by, created_at, store, ip, max_downloads)
    select replace(gen_random_uuid()::text, '-', ''), b.path, b.name, b.size, b.type, now() + interval '30 days', b.created_by,
      b.created_at - interval '1 second', b.store, 'bin-keep', 0
    from b where b.store = 'r2'
    returning 1
  )
  select count(*) into n from b;
  return n;
end $$;

create or replace function public.roar_transfer_restore(paths text[])
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if auth.uid() is null or not public.roar_aal_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.roar_transfer_links l set stopped_at = null, binned_at = null,
    expires_at = greatest(coalesce(l.binned_exp, now()), now() + interval '1 day'), binned_exp = null
  where l.path = any(paths) and l.created_by = auth.uid() and l.binned_at > now() - interval '30 days';
  get diagnostics n = row_count;
  delete from public.roar_transfer_links l where l.path = any(paths) and l.created_by = auth.uid() and l.ip = 'bin-keep';
  delete from public.roar_transfer_hidden h where h.user_id = auth.uid() and h.path = any(paths);
  return n;
end $$;

create or replace function public.roar_transfer_empty_bin(paths text[])
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if auth.uid() is null or not public.roar_aal_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- the files leave R2 at the next hourly sweep: nothing keeps them any more
  delete from public.roar_transfer_links l where l.path = any(paths) and l.created_by = auth.uid() and l.ip = 'bin-keep';
  update public.roar_transfer_links l set binned_at = null where l.path = any(paths) and l.created_by = auth.uid() and l.binned_at is not null;
  insert into public.roar_transfer_hidden (user_id, path)
  select auth.uid(), t.path from public.roar_transfer_items() t
  where t.user_id = auth.uid() and t.path = any(paths) and (t.stopped or t.deleted or t.expires < now())
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- what is in my Bin: every binned path, and for files sent to my receive page, who sent them
create or replace function public.roar_transfer_binned()
returns table(path text, binned_at timestamptz, drop_id uuid, sender_name text, sender_email text, received_at timestamptz,
  token text, name text, size bigint, type text)
language sql stable security definer set search_path to 'public' as $$
  select l.path, l.binned_at, i.id, i.sender_name, i.sender_email, i.created_at, l.token, l.name, l.size::bigint, l.type
  from public.roar_transfer_links l
  left join public.roar_transfer_bundles b on l.path like 'pro/%/inbox/%' and l.token = any(b.tokens)
  left join public.roar_transfer_inbox i on i.bundle = b.token and i.owner = auth.uid()
  where auth.uid() is not null and public.roar_aal_ok() and l.created_by = auth.uid() and l.binned_at > now() - interval '30 days'
    and coalesce(l.ip, '') <> 'bin-keep'
    and not exists (select 1 from public.roar_transfer_hidden h where h.user_id = auth.uid() and h.path = l.path)
$$;

revoke all on function public.roar_transfer_bin(text[]), public.roar_transfer_restore(text[]), public.roar_transfer_binned(), public.roar_transfer_empty_bin(text[]) from public, anon;
grant execute on function public.roar_transfer_bin(text[]), public.roar_transfer_restore(text[]), public.roar_transfer_binned(), public.roar_transfer_empty_bin(text[]) to authenticated;
