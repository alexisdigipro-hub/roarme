-- RoarTransfer, site audit (28 Dec 2026). Run before the functions of the same change. Safe to run again.
-- Every upload begun by someone without an account, and every address to upload to given through a Studio link: kept one
-- day (the hourly sweep in roartransfer-r2 deletes older ones), so that nobody fills the storage with files never finished.
create table if not exists public.roar_transfer_starts (
  id bigint generated always as identity primary key,
  kind text not null, ref text not null, ip text, size bigint not null default 0,
  at timestamptz not null default now()
);
create index if not exists roar_transfer_starts_ip on public.roar_transfer_starts (kind, ip, at);
create index if not exists roar_transfer_starts_ref on public.roar_transfer_starts (kind, ref, at);
alter table public.roar_transfer_starts enable row level security;
revoke all on public.roar_transfer_starts from anon, authenticated;
