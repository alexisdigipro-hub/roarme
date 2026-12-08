-- No more emails about unread messages (Alex, 8 Dec 2026: "take it out as a feature completely"):
-- the every-10-minutes job that asked roar-email to send them is removed. The table roar_email_prefs stays, unused.
-- Safe to run again.
do $$ begin
  if exists (select 1 from cron.job where jobname = 'roar-email') then perform cron.unschedule('roar-email'); end if;
end $$;
