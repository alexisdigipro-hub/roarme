-- Saved Messages and link previews (Alex, 5 Dec 2026, "1, 3" of the list of what other chats have). Safe to run again.

-- Saved Messages: one chat of one's own, a direct room whose only member is oneself (direct_key 'saved:<id>').
-- roar_push_targets leaves out the sender, so nothing ever notifies.
create or replace function public.roar_open_saved() returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k text; r uuid;
begin
  if me is null then raise exception 'not allowed'; end if;
  k := 'saved:' || me::text;
  select id into r from roar_rooms where direct_key = k;
  if r is null then
    insert into roar_rooms (kind, direct_key, created_by) values ('direct', k, me) returning id into r;
    insert into roar_members (room_id, user_id, role) values (r, me, 'admin') on conflict do nothing;
  end if;
  return r;
end $$;
revoke all on function public.roar_open_saved() from public, anon;
grant execute on function public.roar_open_saved() to authenticated;

-- Link previews: what roar-unfurl read from a page (title, description, picture, site), kept 7 days for everyone.
-- Only the Edge Function (service role) writes or reads it.
create table if not exists public.roar_link_cache (
  url text primary key,
  data jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
alter table public.roar_link_cache enable row level security;
revoke all on public.roar_link_cache from anon, authenticated;
