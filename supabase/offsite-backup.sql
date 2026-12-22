-- RoarMe's backup outside Supabase, in Cloudflare R2's private bucket roarme-offsite (Alex, 22 Dec 2026; the Edge Function
-- roar-offsite does the copying). Nobody but the service role reaches any of this. Safe to run again.
create table if not exists public.roar_offsite (key text primary key, size bigint, copied_at timestamptz not null default now(), gone_at timestamptz);
create table if not exists public.roar_offsite_runs (id bigint generated always as identity primary key, at timestamptz not null default now(), report jsonb not null);
alter table public.roar_offsite enable row level security;
alter table public.roar_offsite_runs enable row level security;
revoke all on public.roar_offsite, public.roar_offsite_runs from anon, authenticated;

-- files not copied yet, the oldest first
create or replace function public.roar_offsite_todo(most integer default 400) returns table (bucket text, name text, size bigint, type text)
language sql stable security definer set search_path to 'public' as $$
  select o.bucket_id, o.name, coalesce((o.metadata->>'size')::bigint, 0), coalesce(nullif(o.metadata->>'mimetype', ''), 'application/octet-stream')
  from storage.objects o left join roar_offsite b on b.key = 'files/' || o.bucket_id || '/' || o.name
  where o.bucket_id in ('roar-files', 'roar-avatars', 'roar-walls') and b.key is null and coalesce((o.metadata->>'size')::bigint, 0) > 0
  order by o.created_at limit least(most, 1000)
$$;
-- what is gone from RoarMe is noted, and named for deletion 30 days later; database copies older than 60 days too
create or replace function public.roar_offsite_gone() returns setof text
language plpgsql security definer set search_path to 'public' as $$
begin
  update roar_offsite b set gone_at = now() where b.key like 'files/%' and b.gone_at is null
    and not exists (select 1 from storage.objects o where 'files/' || o.bucket_id || '/' || o.name = b.key);
  delete from roar_offsite_runs where at < now() - interval '60 days';
  return query select b.key from roar_offsite b where b.gone_at < now() - interval '30 days' or (b.key like 'db/%' and b.copied_at < now() - interval '60 days') limit 500;
end $$;
revoke all on function public.roar_offsite_todo(integer), public.roar_offsite_gone() from public, anon, authenticated;
grant execute on function public.roar_offsite_todo(integer), public.roar_offsite_gone() to service_role;

-- every hour at :23 (new files through the day; the database's copy after 02:41)
select cron.unschedule('roar-offsite') where exists (select 1 from cron.job where jobname = 'roar-offsite');
select cron.schedule('roar-offsite', '23 * * * *', $c$
  select net.http_post(url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-offsite', headers := public.roar_cron_headers(), body := '{}'::jsonb, timeout_milliseconds := 120000)
$c$);
