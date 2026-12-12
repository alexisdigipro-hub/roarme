-- Two-way contact sync (Alex, 12 Dec 2026). Safe to run again.
-- phone_id: the iPhone contact this entry is bound to (CNContact identifier), so a change on either side updates that
-- same contact; from_phone: the entry came up from the phone, so Settings > Contacts > Remove Uploaded can take
-- those back out. Nothing here deletes anything on a phone.
alter table public.roar_book add column if not exists phone_id text;
alter table public.roar_book add column if not exists from_phone boolean not null default false;
alter table public.roar_book drop constraint if exists roar_book_phone_id_len;
alter table public.roar_book add constraint roar_book_phone_id_len check (phone_id is null or length(phone_id) <= 200);
create index if not exists roar_book_phone on public.roar_book (owner, phone_id) where phone_id is not null;
