-- Usernames up to 32 characters (Alex, 6 Dec 2026: Greek names are long). Safe to run again.
alter table public.roar_profiles drop constraint if exists roar_username_ok;
alter table public.roar_profiles add constraint roar_username_ok check (username ~ '^[a-z0-9_]{3,32}$');
