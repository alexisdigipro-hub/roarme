-- Calls that ring as the Phone app's in the iPhone app (Alex, 30 Nov; mobile/ios-app/RoarCall.swift, src/callkit.js).
-- roar_voip_tokens: each phone's VoIP push token for each account signed in on it (one may only write or delete their
-- own rows; nobody reads them but the server). When a caller gives up (status cancelled or missed), the callee's phones
-- are told through roar-push {callEnd}, so the call on the lock screen goes. Safe to run again.
create table if not exists public.roar_voip_tokens (
  token text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (token, user_id)
);
alter table public.roar_voip_tokens enable row level security;
drop policy if exists roar_voip_own_insert on public.roar_voip_tokens;
create policy roar_voip_own_insert on public.roar_voip_tokens for insert to authenticated with check (user_id = auth.uid());
drop policy if exists roar_voip_own_update on public.roar_voip_tokens;
create policy roar_voip_own_update on public.roar_voip_tokens for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists roar_voip_own_delete on public.roar_voip_tokens;
create policy roar_voip_own_delete on public.roar_voip_tokens for delete to authenticated using (user_id = auth.uid());
-- an upsert reads the row it may update: one's own only
drop policy if exists roar_voip_own_select on public.roar_voip_tokens;
create policy roar_voip_own_select on public.roar_voip_tokens for select to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.roar_voip_tokens to authenticated;

create or replace function public.roar_call_end_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid;
begin
  if new.callee is null or new.status is not distinct from old.status or new.status not in ('cancelled', 'missed') then return new; end if;
  if not exists (select 1 from roar_voip_tokens where user_id = new.callee) then return new; end if;
  select hook_token into tok from roar_push_conf where id = 1;
  if tok is null then return new; end if;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
    body := jsonb_build_object('callEnd', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text)
  );
  return new;
end $$;
revoke all on function public.roar_call_end_hook() from public, anon, authenticated;
drop trigger if exists roar_call_end on public.roar_calls;
create trigger roar_call_end after update of status on public.roar_calls
  for each row execute function public.roar_call_end_hook();

-- a call also reaches a phone that has only a VoIP token (supabase/call-push.sql asked for a Web Push / APNs row)
create or replace function public.roar_call_push_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid;
begin
  if new.callee is null then return new; end if;
  select hook_token into tok from roar_push_conf where id = 1;
  if tok is null then return new; end if;
  if not exists (select 1 from roar_push_subs where user_id = new.callee)
     and not exists (select 1 from roar_voip_tokens where user_id = new.callee) then return new; end if;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
    body := jsonb_build_object('call', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text)
  );
  return new;
end $$;
revoke all on function public.roar_call_push_hook() from public, anon, authenticated;
