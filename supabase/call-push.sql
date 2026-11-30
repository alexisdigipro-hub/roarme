-- A call rings the callee's phone even when it is locked (Alex, 30 Nov: "the call does not ring"). Until now a call
-- reached the callee only through Realtime, which a locked phone or a RoarMe in the back never hears. A new row in
-- roar_calls now asks roar-push {call} to tell every device of the callee at once (the ring sound, time-sensitive).
-- Safe to run again.
create or replace function public.roar_call_push_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid;
begin
  if new.callee is null then return new; end if;
  select hook_token into tok from roar_push_conf where id = 1;
  if tok is null then return new; end if;
  if not exists (select 1 from roar_push_subs where user_id = new.callee) then return new; end if;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
    body := jsonb_build_object('call', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text)
  );
  return new;
end $$;
revoke all on function public.roar_call_push_hook() from public, anon, authenticated;

drop trigger if exists roar_call_push on public.roar_calls;
create trigger roar_call_push after insert on public.roar_calls
  for each row execute function public.roar_call_push_hook();
