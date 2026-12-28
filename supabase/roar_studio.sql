-- One look at RoarMe's database for the Studio (themadlions.com/admin, Services): sizes, backups, scheduled jobs, errors.
-- Only for RoarMe's own administrators, signed in with their Roar Account. Read only. Safe to run more than once.
create or replace function public.roar_admin_state() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'at', now(),
    'db_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'files_bytes', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects),
    'accounts', (select count(*) from auth.users),
    'accounts_month', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'backup_at', (select max(at) from public.roar_backups),
    'offsite', (select jsonb_build_object('at', at, 'error', left(report ->> 'error', 160)) from public.roar_offsite_runs order by at desc limit 1),
    'offsite_ok', (select max(at) from public.roar_offsite_runs where coalesce(report ->> 'error', '') = ''),
    'errors_new', (select count(*) from public.roar_app_errors where not seen),
    'reports_open', (select count(*) from public.roar_reports where handled_at is null),
    'transfers_week', (select count(*) from public.roar_transfer_links where created_at > now() - interval '7 days'),
    'jobs', (select coalesce(jsonb_agg(x order by x.name), '[]'::jsonb) from (
      select j.jobname as name, j.schedule, j.active,
        (select max(d.start_time) from cron.job_run_details d where d.jobid = j.jobid) as last,
        (select count(*) from cron.job_run_details d where d.jobid = j.jobid and d.status = 'failed' and d.start_time > now() - interval '7 days') as failed
      from cron.job j) x)
  );
end $$;
revoke all on function public.roar_admin_state() from public, anon;
grant execute on function public.roar_admin_state() to authenticated;
