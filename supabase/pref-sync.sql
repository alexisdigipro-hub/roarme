-- One set of settings for every device of an account (Alex, 6 Dec 2026: "what I do on the web happens on the phone,
-- and what I do on the phone happens on the web, all the settings"). Safe to run again.
-- data: the settings shared by every device (src/prefSync.js); snaps: each kind of device's own settings as they
-- were the first time it synced (web, web-phone, ios, desktop), kept so nothing is lost; seed_from: when set, only
-- that kind of device may give the account its first data (the others wait).
create table if not exists public.roar_pref_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb,
  updated_at timestamptz not null default now(),
  snaps jsonb not null default '{}'::jsonb,
  seed_from text
);
alter table public.roar_pref_sync enable row level security;
drop policy if exists roar_pref_sync_own on public.roar_pref_sync;
create policy roar_pref_sync_own on public.roar_pref_sync for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.roar_pref_sync from anon;
revoke all on public.roar_pref_sync from authenticated;
grant select, insert, update on public.roar_pref_sync to authenticated;

-- a device's first snapshot, added once and never overwritten
create or replace function public.roar_pref_snap(k text, d jsonb)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if k is null or length(k) > 20 or pg_column_size(d) > 200000 then return; end if;
  insert into public.roar_pref_sync (user_id, snaps) values (auth.uid(), jsonb_build_object(k, d))
  on conflict (user_id) do update set snaps = roar_pref_sync.snaps || jsonb_build_object(k, d)
  where not (roar_pref_sync.snaps ? k);
end $$;
revoke all on function public.roar_pref_snap(text, jsonb) from public, anon;
grant execute on function public.roar_pref_snap(text, jsonb) to authenticated;
