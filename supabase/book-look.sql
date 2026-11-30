-- A contact's Look (Alex, 30 Nov): the round Picture (a photo, initials in a colour pair, or a RoarMoji) and the
-- Backdrop behind the contact's page (auto from the picture, a colour, or a photo). Only the owner sees it, as the rest
-- of roar_book (owner-only RLS already). Safe to run again.
alter table public.roar_book add column if not exists look jsonb not null default '{}'::jsonb;
alter table public.roar_book drop constraint if exists roar_book_look_size;
alter table public.roar_book add constraint roar_book_look_size check (jsonb_typeof(look) = 'object' and length(look::text) <= 2000);
