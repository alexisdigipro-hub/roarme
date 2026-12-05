-- Remove Preview (Alex, 5 Dec 2026: "for everyone"): the sender of a message can take its link's picture away for
-- everyone in the chat. Safe to run again.
alter table public.roar_messages add column if not exists no_preview boolean not null default false;
grant update (no_preview) on public.roar_messages to authenticated;
