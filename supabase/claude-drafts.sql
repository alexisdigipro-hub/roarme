-- Drafts written by Claude through the Roar connector (4 Dec 2026, Alex: "drafts, never sent"). The connector, signed in
-- as the person, leaves the words here; RoarMe takes them into that chat's writing box (the device's own draft) and
-- deletes the row. Only the person reads or writes their own; only for a chat they are in. Safe to run again.
create table if not exists public.roar_drafts (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 8000),
  created_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.roar_drafts enable row level security;
drop policy if exists roar_drafts_own on public.roar_drafts;
create policy roar_drafts_own on public.roar_drafts for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.roar_is_member(room_id));
revoke all on public.roar_drafts from anon;
grant select, insert, update, delete on public.roar_drafts to authenticated;
