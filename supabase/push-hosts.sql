-- Notifications go only to the real push services (2 Dec 2026, security check): roar_push_subs took any https address,
-- and roar-push then posted to it, so a signed-in person could make our server call any site. Only Apple (Web Push and
-- the iPhone app, APNs, sandbox too), Google (Chrome, Android, Edge on FCM), Mozilla (Firefox) and Microsoft (WNS).
-- Safe to run again.
create or replace function public.roar_push_host_ok() returns trigger
language plpgsql set search_path to 'public' as $$
declare h text := lower(substring(new.endpoint from '^https://([^/:?#]+)'));
begin
  if h is null or not (
       h in ('web.push.apple.com', 'api.push.apple.com', 'api.sandbox.push.apple.com', 'fcm.googleapis.com',
             'android.googleapis.com', 'updates.push.services.mozilla.com')
    or h like '%.notify.windows.com' or h like '%.push.apple.com') then
    raise exception 'Not a push service';
  end if;
  return new;
end $$;
drop trigger if exists roar_push_host_ok on public.roar_push_subs;
create trigger roar_push_host_ok before insert or update of endpoint on public.roar_push_subs for each row execute function public.roar_push_host_ok();
