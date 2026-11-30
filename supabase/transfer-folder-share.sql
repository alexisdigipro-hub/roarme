-- RoarTransfer MyDrive (Alex, 30 Nov 2026): every account has a Favorites folder of its own, made by itself, that cannot be
-- deleted or renamed; a file can be in Favorites and in one other folder. Every folder can have a link of its own: an
-- upload's link (roar_transfer_bundles, marked with folder) whose files follow the folder as it changes, so the same
-- roartransfer.com/<token> always shows what is in it now. Safe to run again. Needs transfer-folders.sql first.

alter table public.roar_transfer_folders add column if not exists kind text check (kind in ('fav'));
alter table public.roar_transfer_folders add column if not exists share_token text unique;
create unique index if not exists roar_transfer_folders_one_fav on public.roar_transfer_folders(owner) where kind = 'fav';
alter table public.roar_transfer_bundles add column if not exists folder uuid;
create index if not exists roar_transfer_bundles_folder on public.roar_transfer_bundles(folder) where folder is not null;

-- a file in Favorites and in one other folder
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'roar_transfer_folder_items_pkey'
             and pg_get_constraintdef(oid) = 'PRIMARY KEY (owner, token)') then
    alter table public.roar_transfer_folder_items drop constraint roar_transfer_folder_items_pkey;
    alter table public.roar_transfer_folder_items add primary key (owner, token, folder);
  end if;
end $$;

-- Favorites cannot be deleted from the page (deleting the account still takes it)
drop policy if exists "own folders" on public.roar_transfer_folders;
drop policy if exists "own folders read" on public.roar_transfer_folders;
drop policy if exists "own folders add" on public.roar_transfer_folders;
drop policy if exists "own folders change" on public.roar_transfer_folders;
drop policy if exists "own folders delete" on public.roar_transfer_folders;
create policy "own folders read" on public.roar_transfer_folders for select to authenticated using (owner = (select auth.uid()));
create policy "own folders add" on public.roar_transfer_folders for insert to authenticated with check (owner = (select auth.uid()) and kind is null);
create policy "own folders change" on public.roar_transfer_folders for update to authenticated using (owner = (select auth.uid()) and kind is null) with check (owner = (select auth.uid()) and kind is null);
create policy "own folders delete" on public.roar_transfer_folders for delete to authenticated using (owner = (select auth.uid()) and kind is null);

-- Favorites, made the first time MyDrive asks (every account, old and new)
create or replace function public.roar_transfer_folders_init()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.roar_transfer_folders (owner, name, kind) values (auth.uid(), 'Favorites', 'fav')
    on conflict (owner) where kind = 'fav' do nothing;
end $$;
revoke all on function public.roar_transfer_folders_init() from public, anon;
grant execute on function public.roar_transfer_folders_init() to authenticated;

-- the folder's files as file tokens (an upload of many in it counts with all its files)
create or replace function public.roar_transfer_folder_tokens(f uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}') from (
    select l.token as x from public.roar_transfer_folders d
      join public.roar_transfer_folder_items i on i.folder = d.id
      join public.roar_transfer_links l on l.token = i.token and l.created_by = d.owner
      where d.id = f and l.stopped_at is null
    union
    select unnest(b.tokens::text[]) from public.roar_transfer_folders d
      join public.roar_transfer_folder_items i on i.folder = d.id
      join public.roar_transfer_bundles b on b.token = i.token and b.created_by = d.owner and b.folder is null
      where d.id = f
  ) s
$$;
revoke all on function public.roar_transfer_folder_tokens(uuid) from public, anon, authenticated;

-- the folder's link follows the folder (made again if the clean-up took it while the folder was empty)
create or replace function public.roar_transfer_folder_sync(f uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d record; tk text[]; ex timestamptz;
begin
  select * into d from public.roar_transfer_folders where id = f;
  if not found or d.share_token is null then return; end if;
  tk := public.roar_transfer_folder_tokens(f);
  select max(expires_at) into ex from public.roar_transfer_links where token = any(tk);
  insert into public.roar_transfer_bundles (token, tokens, created_by, expires_at, title, folder)
    values (d.share_token, tk, d.owner, coalesce(ex, now()), d.name, d.id)
    on conflict (token) do update set tokens = excluded.tokens, expires_at = excluded.expires_at, title = excluded.title
    where public.roar_transfer_bundles.folder = d.id;
end $$;
revoke all on function public.roar_transfer_folder_sync(uuid) from public, anon, authenticated;

-- Get Link: the folder's own link, made once
create or replace function public.roar_transfer_folder_share(f uuid)
returns text language plpgsql security definer set search_path = public as $$
declare d record; t text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; i int;
begin
  select * into d from public.roar_transfer_folders where id = f and owner = auth.uid();
  if not found then raise exception 'not allowed'; end if;
  if d.share_token is null then
    loop
      t := '';
      for i in 1..8 loop t := t || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
      exit when not exists (select 1 from public.roar_transfer_bundles where token = t)
        and not exists (select 1 from public.roar_transfer_links where token = t);
    end loop;
    update public.roar_transfer_folders set share_token = t where id = f;
  end if;
  perform public.roar_transfer_folder_sync(f);
  return coalesce(d.share_token, t);
end $$;
revoke all on function public.roar_transfer_folder_share(uuid) from public, anon;
grant execute on function public.roar_transfer_folder_share(uuid) to authenticated;

create or replace function public.roar_transfer_folder_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'roar_transfer_folder_items' then
    if tg_op in ('INSERT', 'UPDATE') then perform public.roar_transfer_folder_sync(new.folder); end if;
    if tg_op in ('DELETE', 'UPDATE') then perform public.roar_transfer_folder_sync(old.folder); end if;
    return null;
  end if;
  if tg_op = 'DELETE' then delete from public.roar_transfer_bundles where folder = old.id; return null; end if;
  if new.name is distinct from old.name then perform public.roar_transfer_folder_sync(new.id); end if;
  return null;
end $$;
drop trigger if exists roar_transfer_folder_items_touch on public.roar_transfer_folder_items;
create trigger roar_transfer_folder_items_touch after insert or update or delete on public.roar_transfer_folder_items
  for each row execute function public.roar_transfer_folder_touch();
drop trigger if exists roar_transfer_folders_touch on public.roar_transfer_folders;
create trigger roar_transfer_folders_touch after update or delete on public.roar_transfer_folders
  for each row execute function public.roar_transfer_folder_touch();

-- folders' links never show as uploads in My transfers, and Rename never touches them
create or replace function public.roar_my_bundles()
returns table(token text, tokens text[], title text, created_at timestamptz, expires_at timestamptz, recipients text[])
language sql stable security definer set search_path = public as $$
  select b.token, b.tokens::text[], b.title, b.created_at, b.expires_at, coalesce(b.recipients::text[], '{}')
  from public.roar_transfer_bundles b
  where auth.uid() is not null and b.created_by = auth.uid() and b.folder is null
  order by b.created_at desc
  limit 2000
$$;

create or replace function public.roar_transfer_rename(t text, n text)
returns integer language plpgsql security definer set search_path = public as $$
declare k integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.roar_transfer_bundles set title = left(btrim(coalesce(n, '')), 120)
    where created_by = auth.uid() and folder is null and (token = t or t = any(tokens));
  get diagnostics k = row_count;
  return k;
end $$;
