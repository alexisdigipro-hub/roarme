-- A call answered or declined on one device stops ringing on one's others (Alex, 28 Dec 2026: "check everything about
-- notifications and sounds"): the answer went only to the caller, so the callee's other devices rang on, up to 45 seconds, and then
-- said "Missed call". The device that takes it calls this: the open RoarMes hear 'taken' in their own call inbox (calls.jsx), the
-- iPhones that ring through Apple are told by roar-push, all but the one that took it (keep, its VoIP token). Safe to run again.
create or replace function public.roar_call_taken(call uuid, keep text default '')
returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid;
begin
  if not exists (select 1 from roar_calls c where c.id = call and c.callee = auth.uid() and c.started_at > now() - interval '5 minutes') then return; end if;
  perform realtime.send(jsonb_build_object('callId', call), 'taken', 'call:' || auth.uid()::text, true);
  if not exists (select 1 from roar_voip_tokens t where t.user_id = auth.uid() and t.token <> coalesce(keep, '')) then return; end if;
  select hook_token into tok from roar_push_conf where id = 1;
  if tok is null then return; end if;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
    body := jsonb_build_object('taken', jsonb_build_object('call', call, 'keep', left(coalesce(keep, ''), 200))),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text)
  );
end $$;
revoke all on function public.roar_call_taken(uuid, text) from public, anon;
grant execute on function public.roar_call_taken(uuid, text) to authenticated;
