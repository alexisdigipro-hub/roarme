-- A reaction tells the message's sender (Alex, 18 Dec 2026: "when someone reacts to a message, a notification").
-- A new reaction, or a changed one, asks roar-push {reaction} to tell the author of the message, unless it is their own,
-- it comes from an official account (the automatic 🔥 of supabase/tml-like.sql) or the message was imported.
-- roar-push leaves out a muted chat, a blocked reactor, and whoever has RoarMe in front of them. Safe to run again.
create or replace function public.roar_reaction_push_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid; author uuid; f jsonb;
begin
  if tg_op = 'UPDATE' and new.emoji is not distinct from old.emoji then return new; end if;
  select user_id, file into author, f from roar_messages where id = new.message_id;
  if author is null or author = new.user_id then return new; end if;
  if f ? 'imported' then return new; end if;
  if exists (select 1 from roar_official where user_id = new.user_id) then return new; end if;
  select hook_token into tok from roar_push_conf where id = 1;
  if tok is null then return new; end if;
  if not exists (select 1 from roar_push_subs where user_id = author) then return new; end if;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
    body := jsonb_build_object('reaction', jsonb_build_object('message', new.message_id, 'by', new.user_id)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text)
  );
  return new;
end $$;
revoke all on function public.roar_reaction_push_hook() from public, anon, authenticated;

drop trigger if exists roar_reaction_push on public.roar_reactions;
create trigger roar_reaction_push after insert or update of emoji on public.roar_reactions
  for each row execute function public.roar_reaction_push_hook();
