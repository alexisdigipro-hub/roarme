-- The pg_cron run log (cron.job_run_details) keeps only the last 7 days (Alex, 19 Dec 2026: it was 72 MB of the 150 MB
-- database). A job of its own deletes the older rows every night at 03:17 UTC. Safe to run again.
delete from cron.job_run_details where end_time < now() - interval '7 days';

select cron.unschedule('roar-cron-log-tidy') where exists (select 1 from cron.job where jobname = 'roar-cron-log-tidy');
select cron.schedule('roar-cron-log-tidy', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
