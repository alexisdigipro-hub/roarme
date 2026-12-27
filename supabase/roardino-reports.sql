-- Roardino's reports and messages reach Alex by mail (27 Dec 2026): each new row of roardino_messages calls the function
-- roardino-report, which mails what has not been mailed yet. Every ten minutes the same is asked for whatever a failed
-- mail left behind, only when something waits. Safe to run again.
alter table public.roardino_messages add column if not exists mailed_at timestamptz;
-- what was there before today is not mailed
update public.roardino_messages set mailed_at = created_at where mailed_at is null and created_at < '2026-12-27 21:00+00';

-- a person who sends one never sets the stamp themselves
drop policy if exists roardino_messages_send on public.roardino_messages;
create policy roardino_messages_send on public.roardino_messages for insert to anon, authenticated
  with check (done = false and mailed_at is null and (user_id is null or user_id = auth.uid()));

create or replace function public.roardino_report_mail() returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from roardino_messages where mailed_at is null and not done) then
    perform net.http_post(url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roardino-report',
      headers := public.roar_cron_headers(), body := '{}'::jsonb, timeout_milliseconds := 20000);
  end if;
end $$;
revoke all on function public.roardino_report_mail() from public, anon, authenticated;

create or replace function public.roardino_report_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- a report is always kept, also when the mail cannot be asked for
  begin perform public.roardino_report_mail(); exception when others then null; end;
  return null;
end $$;
revoke all on function public.roardino_report_new() from public, anon, authenticated;
drop trigger if exists roardino_report_new on public.roardino_messages;
create trigger roardino_report_new after insert on public.roardino_messages for each statement execute function public.roardino_report_new();

select cron.schedule('roardino-reports', '*/10 * * * *', 'select public.roardino_report_mail()');
