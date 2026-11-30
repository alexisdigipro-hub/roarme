-- RoarTransfer DriveMode folders and rename (Alex, 30 Nov 2026): a Pro keeps folders (one level) in DriveMode;
-- each of their transfers (by the token the page knows it by) sits in at most one folder. Owner-only. Safe to run again.

create table if not exists public.roar_transfer_folders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index if not exists roar_transfer_folders_owner on public.roar_transfer_folders(owner);

create table if not exists public.roar_transfer_folder_items (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  token text not null check (token ~ '^[A-Za-z0-9]{6,32}$'),
  folder uuid not null references public.roar_transfer_folders(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (owner, token)
);
create index if not exists roar_transfer_folder_items_folder on public.roar_transfer_folder_items(folder);

alter table public.roar_transfer_folders enable row level security;
alter table public.roar_transfer_folder_items enable row level security;

drop policy if exists "own folders" on public.roar_transfer_folders;
create policy "own folders" on public.roar_transfer_folders for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

drop policy if exists "own folder items" on public.roar_transfer_folder_items;
create policy "own folder items" on public.roar_transfer_folder_items for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()) and exists (select 1 from public.roar_transfer_folders f where f.id = folder and f.owner = (select auth.uid())));

grant select, insert, update, delete on public.roar_transfer_folders, public.roar_transfer_folder_items to authenticated;

-- Rename from DriveMode: the title of every upload of mine that holds this token (what the link's page shows)
create or replace function public.roar_transfer_rename(t text, n text)
returns integer language plpgsql security definer set search_path = public as $$
declare k integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.roar_transfer_bundles set title = nullif(left(btrim(coalesce(n, '')), 120), '')
    where created_by = auth.uid() and (token = t or t = any(tokens));
  get diagnostics k = row_count;
  return k;
end $$;
revoke all on function public.roar_transfer_rename(text, text) from public, anon;
grant execute on function public.roar_transfer_rename(text, text) to authenticated;
