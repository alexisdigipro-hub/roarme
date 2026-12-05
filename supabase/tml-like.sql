-- THEMADLIONS gets a like from RoarMe (Alex, 5 Dec 2026: "whoever writes it gets a like on it straight away from RoarMe").
-- A message whose words name THEMADLIONS, however written (The Mad Lions, Themadlions…), gets a lion's paw 🐾 (drawn red by the app) from the official
-- RoarMe account (@roarme) the moment it is sent. Not on RoarMe's own messages, not on imported ones (Encrypted Chat's
-- words are sealed, so they never match). Safe to run again.
create or replace function public.roar_tml_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare rm uuid;
begin
  if new.body is null or new.body !~* 'the\s*mad\s*lions' then return new; end if;
  if new.file ? 'imported' then return new; end if;
  select id into rm from roar_profiles where username = 'roarme' limit 1;
  if rm is null or rm = new.user_id then return new; end if;
  insert into roar_reactions (message_id, room_id, user_id, emoji) values (new.id, new.room_id, rm, '🐾') on conflict do nothing;
  return new;
end $$;
revoke all on function public.roar_tml_like() from public, anon, authenticated;
drop trigger if exists roar_tml_like on public.roar_messages;
create trigger roar_tml_like after insert on public.roar_messages for each row execute function public.roar_tml_like();
