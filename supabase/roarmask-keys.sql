-- The key of the RoarFx Mask plugin for DaVinci Resolve (Alex, 26 Dec 2026: "the login must not be there, it must be with a key
-- again", like EditPanel). One key for each account that has RoarFx Mask, on up to 2 computers. The key gives the plugin that
-- account's masks to read and the effects, and nothing else of the account. It works while roarmask_may() says yes. Safe to run again.
create table if not exists public.roarmask_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.roarmask_devices (
  user_id uuid not null references public.roarmask_keys (user_id) on delete cascade,
  device_id text not null,
  name text not null default '',
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (user_id, device_id)
);
alter table public.roarmask_keys enable row level security;
alter table public.roarmask_devices enable row level security;
revoke all on public.roarmask_keys, public.roarmask_devices from anon, authenticated;

-- signed in, in the tool: this person's key (made the first time they may have one) and the computers it is on
create or replace function public.roarmask_key_of(u uuid, fresh boolean default false) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if u is null or not (roarmask_may(u)->>'may')::boolean then return jsonb_build_object('may', false); end if;
  perform pg_advisory_xact_lock(hashtext('roarmask_keys'), hashtext(u::text));
  if fresh then delete from roarmask_keys where user_id = u; end if;
  select key into k from roarmask_keys where user_id = u;
  if k is null then
    b := gen_random_bytes(16);
    select 'RFM' || string_agg(case when i % 4 = 0 then '-' else '' end || substr(abc, get_byte(b, i) % 32 + 1, 1), '' order by i) into k from generate_series(0, 15) i;
    insert into roarmask_keys (user_id, key) values (u, k);
  end if;
  return jsonb_build_object('may', true, 'key', k, 'max', 2, 'devices',
    coalesce((select jsonb_agg(jsonb_build_object('name', name, 'seen', seen_at) order by created_at) from roarmask_devices where user_id = u), '[]'));
end $$;

-- what the plugin says with its key: activate, check or deactivate this computer
create or replace function public.roarmask_key_use(act text, k text, dev text, dev_name text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid; n int; here boolean;
begin
  select user_id into u from roarmask_keys where key = k;
  if u is null then return jsonb_build_object('ok', false, 'status', 404, 'error', 'This key was not found. Copy it again from RoarFx Mask on the web.'); end if;
  if coalesce(length(dev), 0) not between 16 and 80 then return jsonb_build_object('ok', false, 'status', 400, 'error', 'bad request'); end if;
  perform pg_advisory_xact_lock(hashtext('roarmask_keys'), hashtext(u::text));
  if act = 'deactivate' then
    delete from roarmask_devices where user_id = u and device_id = dev;
    return jsonb_build_object('ok', true);
  end if;
  if not (roarmask_may(u)->>'may')::boolean then return jsonb_build_object('ok', false, 'status', 402, 'error', 'This key has no RoarFx Mask order that is open now.'); end if;
  select exists (select 1 from roarmask_devices where user_id = u and device_id = dev), (select count(*) from roarmask_devices where user_id = u) into here, n;
  if not here and act = 'activate' then
    if n >= 2 then return jsonb_build_object('ok', false, 'status', 409, 'error', 'This key is already on 2 computers. Press Deactivate on one of them, or free them from RoarFx Mask on the web.', 'used', n, 'max', 2); end if;
    insert into roarmask_devices (user_id, device_id, name) values (u, dev, left(coalesce(dev_name, ''), 60)); n := n + 1;
  elsif not here then
    return jsonb_build_object('ok', false, 'status', 403, 'error', 'This key is not active on this computer any more.', 'used', n, 'max', 2);
  else
    update roarmask_devices set seen_at = now(), name = coalesce(nullif(left(dev_name, 60), ''), name) where user_id = u and device_id = dev;
  end if;
  return jsonb_build_object('ok', true, 'user', u, 'used', n, 'max', 2);
end $$;
-- the Licence window of the plugin: the order behind the key and the computers it is on
create or replace function public.roarmask_key_info(u uuid, dev text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('order', (select jsonb_build_object('billing', billing, 'status', status, 'renews_at', case when ends_for_good is null and billing <> 'life' then ends_at end, 'cancels_at', ends_for_good)
      from roarmask_subs where user_id = u and until > now() order by (billing = 'life') desc, event_at desc limit 1),
    'max', 2, 'used', (select count(*) from roarmask_devices where user_id = u),
    'macs', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'here', device_id = dev) order by created_at) from roarmask_devices where user_id = u), '[]'))
$$;
revoke all on function public.roarmask_key_info(uuid, text) from public, anon, authenticated;
grant execute on function public.roarmask_key_info(uuid, text) to service_role;
revoke all on function public.roarmask_key_of(uuid, boolean), public.roarmask_key_use(text, text, text, text) from public, anon, authenticated;
grant execute on function public.roarmask_key_of(uuid, boolean), public.roarmask_key_use(text, text, text, text) to service_role;
