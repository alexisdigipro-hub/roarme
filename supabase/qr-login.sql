-- Sign in on a computer by scanning a QR code with the iPhone (Alex, 30 Nov: "Devices as Telegram's, with the QR").
-- A signed-out computer asks roar-qr for a code (a row here, its secret kept only as a SHA-256), shows it as a QR for two
-- minutes and asks every 2 s; the phone, signed in, scans it and approves (approved_by); roar-qr then hands the computer a
-- one-time sign-in for that account and the row is used. Only the server (service role) reads or writes this table.
-- Safe to run again.
create table if not exists public.roar_qr_logins (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  ua text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 minutes',
  approved_by uuid references auth.users(id) on delete cascade,
  approved_at timestamptz,
  used_at timestamptz
);
alter table public.roar_qr_logins enable row level security;
revoke all on public.roar_qr_logins from anon, authenticated;
create index if not exists roar_qr_logins_created on public.roar_qr_logins (created_at);
-- old codes go by themselves
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('roar-qr-tidy') where exists (select 1 from cron.job where jobname = 'roar-qr-tidy');
    perform cron.schedule('roar-qr-tidy', '17 * * * *', $c$delete from public.roar_qr_logins where created_at < now() - interval '1 hour'$c$);
  end if;
end $$;
