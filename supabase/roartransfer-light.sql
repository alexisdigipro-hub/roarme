-- RoarTransfer Studio (28 Dec 2026). Run before the functions of the same change. Safe to run again.
-- 1. "No download" on a link: whoever has the link gets a light copy (sound at 128 kbps, a picture at 2048 px), made in the
--    browser of the one who uploads or shares, kept beside the original as <file_key>.light. Here: its type, empty = none yet.
alter table public.roarstudio_versions add column if not exists light text;
-- 2. The page needs to know that a link has a password, never its hash.
alter table public.roarstudio_shares add column if not exists has_password boolean generated always as (password_hash is not null) stored;
