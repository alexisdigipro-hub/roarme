-- The nightly backup in pieces (Alex, 24 Dec 2026: "fix the nightly backup too"). It put the whole database in one jsonb
-- value, which Postgres refuses past about 250 MB: with many messages the backup would one night simply stop. Now each table
-- goes in pieces of about 4 MB (roar_backup_parts), so size does not matter. After admin-service.sql and offsite-backup.sql.
-- Safe to run again.
create table if not exists public.roar_backup_parts (
  backup_id bigint not null references public.roar_backups(id) on delete cascade,
  n int not null,
  tbl text not null,
  rows int not null,
  data jsonb not null,
  primary key (backup_id, n)
);
alter table public.roar_backup_parts enable row level security;
revoke all on public.roar_backup_parts from anon, authenticated;
alter table public.roar_backups alter column data drop not null;

-- one table's rows into pieces of about 4 MB, a row never cut. It reads row by row and holds one piece at a time, so it asks
-- for no room on the disk beside the copy itself. An empty table leaves one empty piece, so it is known it was there
create or replace function public.roar_backup_table(b bigint, name text, q text) returns table (r bigint, sz bigint)
language plpgsql security definer set search_path to 'public' as $$
declare k int := coalesce((select max(p.n) from roar_backup_parts p where p.backup_id = b), 0); v jsonb; had jsonb[] := '{}'; w bigint := 0; l int; wrote boolean := false;
begin
  r := 0; sz := 0;
  for v in execute format('select to_jsonb(x) from (%s) x', q) loop
    l := octet_length(v::text);
    if w > 0 and w + l > 4000000 then
      k := k + 1; insert into roar_backup_parts (backup_id, n, tbl, rows, data) values (b, k, name, cardinality(had), to_jsonb(had));
      had := '{}'; w := 0; wrote := true;
    end if;
    had := array_append(had, v); w := w + l; r := r + 1; sz := sz + l;
  end loop;
  if w > 0 or not wrote then insert into roar_backup_parts (backup_id, n, tbl, rows, data) values (b, k + 1, name, cardinality(had), to_jsonb(had)); end if;
  return next;
end $$;

create or replace function public.roar_backup_make(k text default 'auto')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare t record; one record; n bigint := 0; c int := 0; sz bigint := 0; rid bigint;
begin
  if not pg_try_advisory_xact_lock(hashtext('roar_backup')) then raise exception 'A backup is being made already.'; end if;
  insert into roar_backups (kind, tables, rows, bytes, data) values (k, 0, 0, 0, null) returning id into rid;
  for t in select tablename from pg_tables where schemaname = 'public' and tablename like 'roar\_%'
             and tablename not in ('roar_backups', 'roar_backup_parts', 'roar_service_runs', 'roar_app_error_log') order by tablename loop
    select * into one from roar_backup_table(rid, t.tablename, format('select * from %I', t.tablename));
    n := n + one.r; sz := sz + one.sz; c := c + 1;
  end loop;
  select * into one from roar_backup_table(rid, 'auth_users', 'select id, email, phone, created_at, last_sign_in_at from auth.users');
  sz := sz + one.sz;
  update roar_backups set tables = c, rows = n, bytes = sz where id = rid;
  -- the newest ten; when they weigh more than 1 GB together the oldest go, but never fewer than two stay
  delete from roar_backups where id in (select id from (select id, row_number() over w as i, sum(bytes) over w as upto from roar_backups
    window w as (order by at desc, id desc rows unbounded preceding)) x where i > 10 or (i > 2 and upto > 1000000000));
  return jsonb_build_object('id', rid, 'tables', c, 'rows', n, 'bytes', sz);
end $$;

-- Back Up Now: at once while it is small; a big one is made by the server within a minute, as a button may wait only 8 s
create or replace function public.roar_admin_backup()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  if coalesce((select bytes from roar_backups order by at desc limit 1), 0) > 40000000 then
    perform cron.schedule('roar-backup-now', '* * * * *', 'set statement_timeout = ''30min''; select cron.unschedule(''roar-backup-now''); select roar_backup_make(''button'')');
    return jsonb_build_object('soon', true, 'tables', 0, 'rows', 0, 'bytes', 0);
  end if;
  return roar_backup_make('button');
end $$;

-- Download: the list of pieces, then each by itself; the page puts them in one file
create or replace function public.roar_admin_backup_parts(i bigint)
returns table (n int, tbl text) language plpgsql security definer set search_path to 'public' as $$
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  return query select p.n, p.tbl from roar_backup_parts p where p.backup_id = i order by p.n;
end $$;
create or replace function public.roar_admin_backup_part(i bigint, part int)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  return (select p.data from roar_backup_parts p where p.backup_id = i and p.n = part);
end $$;
-- the whole in one answer, for the apps not updated yet, while it is small
create or replace function public.roar_admin_backup_get(i bigint)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  if (select bytes from roar_backups where id = i) > 40000000 then raise exception 'Update RoarMe to download this backup.'; end if;
  return (select jsonb_build_object('at', b.at, 'kind', b.kind, 'data', coalesce(b.data, (select jsonb_object_agg(t.tbl, t.d) from
    (select p.tbl, coalesce(jsonb_agg(e.v order by p.n, e.o) filter (where e.v is not null), '[]') as d
     from roar_backup_parts p left join lateral jsonb_array_elements(p.data) with ordinality e(v, o) on true where p.backup_id = i group by p.tbl) t)))
    from roar_backups b where b.id = i);
end $$;

revoke all on function public.roar_backup_table(bigint, text, text), public.roar_backup_make(text) from public, anon, authenticated;
revoke all on function public.roar_admin_backup(), public.roar_admin_backup_parts(bigint), public.roar_admin_backup_part(bigint, int), public.roar_admin_backup_get(bigint) from public, anon;
grant execute on function public.roar_admin_backup(), public.roar_admin_backup_parts(bigint), public.roar_admin_backup_part(bigint, int), public.roar_admin_backup_get(bigint) to authenticated;

-- the copies made the old way get pieces too (the old value stays as it was until they are ten nights old)
insert into public.roar_backup_parts (backup_id, n, tbl, rows, data)
  select b.id, row_number() over (partition by b.id order by e.key), e.key, jsonb_array_length(e.value), e.value
  from public.roar_backups b, lateral jsonb_each(b.data) e
  where b.data is not null and not exists (select 1 from public.roar_backup_parts p where p.backup_id = b.id);

-- the night's run may take as long as it needs
select cron.schedule('roar-backup', '41 2 * * *', $$set statement_timeout = '30min'; select roar_backup_make('auto')$$);
