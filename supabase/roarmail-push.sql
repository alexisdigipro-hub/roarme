-- The RoarMail app for iPhone (Alex, 27 Dec 2026): the phones that have it, for its notifications. Kept apart from
-- roar_push_subs, because Apple sends to each app by its own name and everything that is told about chats and calls reads
-- roar_push_subs: here only roar-push's new mail (and Send Test) looks. The same columns as there, so src/push.js writes
-- both alike. Each person sees and changes only their own rows, with the second step (2FA) done where there is one.
-- Safe to run again.
create table if not exists public.roarmail_push_subs (
  endpoint text not null check (endpoint ~ '^https://api\.push\.apple\.com/3/device/[0-9A-Fa-f]{32,}$' and char_length(endpoint) < 500),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null default 'apns' check (char_length(p256dh) < 200),
  auth text not null default 'apns' check (char_length(auth) < 100),
  preview boolean not null default true,
  sound text check (sound is null or char_length(sound) < 40),
  urgent text check (urgent is null or char_length(urgent) < 40),
  badge boolean not null default true,
  ua text not null default '' check (char_length(ua) < 300),
  created_at timestamptz not null default now(),
  primary key (endpoint, user_id)
);
create index if not exists roarmail_push_subs_user on public.roarmail_push_subs (user_id);
alter table public.roarmail_push_subs enable row level security;
drop policy if exists roarmail_push_subs_mine on public.roarmail_push_subs;
create policy roarmail_push_subs_mine on public.roarmail_push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists roar_mfa on public.roarmail_push_subs;
create policy roar_mfa on public.roarmail_push_subs as restrictive for all to authenticated using (public.roar_aal_ok()) with check (public.roar_aal_ok());
revoke all on public.roarmail_push_subs from anon;
grant select, insert, update, delete on public.roarmail_push_subs to authenticated;
grant all on public.roarmail_push_subs to service_role;
