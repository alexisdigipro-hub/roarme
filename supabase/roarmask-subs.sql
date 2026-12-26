-- RoarFx Mask by subscription or for life (Alex, 26 Dec 2026): one product, the web tool and the plugin for DaVinci Resolve.
-- Drawing and saving a mask stays free; the exports and the plugin ask roarmask_may(). Until roarmask_sale.open is true
-- (the day it can really be bought) roarmask_may() says yes to everybody signed in, so nobody is locked out.
-- Paddle's words come through roartransfer-pay?hook=live, the one address Paddle knows here. Safe to run again.
create table if not exists public.roarmask_subs (
  id text primary key,                       -- Paddle's sub_…, or txn_… when bought for life
  user_id uuid references auth.users (id) on delete set null,
  customer_id text,
  status text not null,
  billing text not null check (billing in ('month', 'year', 'life')),
  starts_at timestamptz,
  ends_at timestamptz,
  ends_for_good timestamptz,                 -- a cancel already asked for, at the end of what is paid
  past_due_since timestamptz,
  refunded_at timestamptz,
  until timestamptz,                         -- open because of this order, up to here; infinity: for life
  event_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists roarmask_subs_user on public.roarmask_subs (user_id);
alter table public.roarmask_subs enable row level security;
revoke all on public.roarmask_subs from anon, authenticated;

create table if not exists public.roarmask_sale (one boolean primary key default true check (one), open boolean not null default false);
insert into public.roarmask_sale (one) values (true) on conflict do nothing;
alter table public.roarmask_sale enable row level security;
revoke all on public.roarmask_sale from anon, authenticated;

-- { sale, member, may }: is it on sale, has this person paid (or is one of us), may they export and use the plugin
create or replace function public.roarmask_may(u uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('sale', s.open, 'member', m.yes, 'may', u is not null and (m.yes or not s.open))
  from (select coalesce((select open from roarmask_sale), false) as open) s,
       (select exists (select 1 from roarmask_subs where user_id = u and until > now())
            or exists (select 1 from roar_admins where user_id = u) as yes) m
$$;

-- an order as Paddle tells it (in roartransfer-pay's words), or a full refund of it
create or replace function public.roarmask_paddle(e jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.roarmask_subs; at timestamptz := (e->>'at')::timestamptz; u uuid; st text := e->>'status'; till timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('roarmask_subs'), hashtext(e->>'id'));
  select * into s from public.roarmask_subs where id = e->>'id';
  if e->>'kind' = 'refund' then
    if s.id is null then return '{"known": false}'; end if;
    if s.refunded_at is null or s.refunded_at < at then
      update public.roarmask_subs set refunded_at = at, until = least(until, at), updated_at = now() where id = s.id;
    end if;
    return jsonb_build_object('known', true, 'user', s.user_id);
  end if;
  -- Paddle may send things twice or out of order: only what is newer counts
  if s.id is not null and s.event_at >= at then return jsonb_build_object('old', true); end if;
  select a.id into u from auth.users a where a.id = coalesce(s.user_id, (e->>'user')::uuid);
  s.starts_at := coalesce((e->>'starts')::timestamptz, s.starts_at);
  s.ends_at := coalesce((e->>'ends')::timestamptz, s.ends_at);
  s.past_due_since := case when st = 'past_due' then coalesce(s.past_due_since, at) end;
  till := case
    when e->>'billing' = 'life' then coalesce(s.refunded_at, 'infinity'::timestamptz)
    when st in ('active', 'trialing') then s.ends_at + interval '6 hours' -- the word of a renewal needs a moment to come
    when st = 'past_due' then s.past_due_since + interval '14 days'       -- Paddle tries the card again meanwhile
    else least(coalesce(s.until, at), coalesce((e->>'canceled')::timestamptz, at), at) end;
  -- the paid time that was refunded gives nothing; the next one that is paid does
  if s.refunded_at is not null and s.starts_at <= s.refunded_at then till := least(till, s.refunded_at); end if;
  insert into public.roarmask_subs (id, user_id, customer_id, status, billing, starts_at, ends_at, ends_for_good, past_due_since, until, event_at)
    values (e->>'id', u, e->>'customer', st, e->>'billing', s.starts_at, s.ends_at, (e->>'stops')::timestamptz, s.past_due_since, till, at)
  on conflict (id) do update set user_id = excluded.user_id, customer_id = coalesce(excluded.customer_id, roarmask_subs.customer_id), status = excluded.status,
    billing = excluded.billing, starts_at = excluded.starts_at, ends_at = excluded.ends_at, ends_for_good = excluded.ends_for_good,
    past_due_since = excluded.past_due_since, until = excluded.until, event_at = excluded.event_at, updated_at = now();
  return jsonb_build_object('user', u, 'until', till);
end $$;
revoke all on function public.roarmask_may(uuid), public.roarmask_paddle(jsonb) from public, anon, authenticated;
grant execute on function public.roarmask_may(uuid), public.roarmask_paddle(jsonb) to service_role;
