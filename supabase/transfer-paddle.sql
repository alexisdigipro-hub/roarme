-- RoarTransfer Pro paid through Paddle (Alex, 26 Dec 2026). The function roartransfer-pay hears of every subscription and
-- hands it to roar_pro_paddle(), which keeps it here and sets roar_transfer_pro: until when, and by the month or the year.
-- What was given by hand is never shortened by a payment: gift_until keeps it, and it stands again when the payment ends.
-- Safe to run again.
create table if not exists public.roar_pro_subs (
  id text primary key,                       -- Paddle's sub_…
  env text not null default 'live',
  user_id uuid references auth.users (id) on delete set null,
  customer_id text,
  status text not null,
  billing text not null check (billing in ('month', 'year')),
  starts_at timestamptz,
  ends_at timestamptz,
  ends_for_good timestamptz,                 -- a cancel already asked for, at the end of what is paid
  past_due_since timestamptz,
  refunded_at timestamptz,
  until timestamptz,                         -- Pro because of this subscription, up to here
  event_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists roar_pro_subs_user on public.roar_pro_subs (user_id);
alter table public.roar_pro_subs enable row level security;
revoke all on public.roar_pro_subs from anon, authenticated;

alter table public.roar_transfer_pro add column if not exists paid_until timestamptz; -- the `until` a payment wrote last
alter table public.roar_transfer_pro add column if not exists gift_until timestamptz; -- given by hand; infinity: for always

-- one person's Pro, from all their subscriptions and what they were given
create or replace function public.roar_pro_settle(u uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare p public.roar_transfer_pro; want timestamptz; gift timestamptz; fin timestamptz; bill text;
begin
  select s.until, s.billing into want, bill from public.roar_pro_subs s
    where s.user_id = u and s.until is not null order by s.until desc limit 1;
  if want is null then return null; end if;
  select * into p from public.roar_transfer_pro where user_id = u for update;
  if not found then
    insert into public.roar_transfer_pro (user_id, until, billing, paid_until) values (u, want, bill, want);
    return want;
  end if;
  gift := p.gift_until;
  -- somebody changed it by hand since: that is the gift now (or none, when it was taken away)
  if p.paid_until is null and p.gift_until is null or p.until is distinct from p.paid_until then
    gift := case when p.until is null then 'infinity'::timestamptz when p.until > now() then p.until else null end;
  end if;
  fin := case when gift = 'infinity' then null else greatest(want, gift) end;
  update public.roar_transfer_pro set until = fin, paid_until = fin, gift_until = gift,
    billing = case when gift = 'infinity' then billing when gift is null or want >= gift then bill else billing end
    where user_id = u;
  return fin;
end $$;

-- a subscription as Paddle tells it (in roartransfer-pay's words), or a full refund of it
create or replace function public.roar_pro_paddle(e jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.roar_pro_subs; at timestamptz := (e->>'at')::timestamptz; u uuid; st text := e->>'status'; till timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('roar_pro_subs'), hashtext(e->>'id'));
  select * into s from public.roar_pro_subs where id = e->>'id';
  if e->>'kind' = 'refund' then
    if s.id is null then return '{"known": false}'; end if;
    if s.refunded_at is null or s.refunded_at < at then
      update public.roar_pro_subs set refunded_at = at, until = least(until, at), updated_at = now() where id = s.id;
      if s.user_id is not null then perform public.roar_pro_settle(s.user_id); end if;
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
    when st in ('active', 'trialing') then s.ends_at + interval '6 hours' -- the word of a renewal needs a moment to come
    when st = 'past_due' then s.past_due_since + interval '14 days'       -- Paddle tries the card again meanwhile
    else least(coalesce(s.until, at), coalesce((e->>'canceled')::timestamptz, at), at) end;
  -- the paid time that was refunded gives nothing; the next one that is paid does
  if s.refunded_at is not null and s.starts_at <= s.refunded_at then till := least(till, s.refunded_at); end if;
  insert into public.roar_pro_subs (id, env, user_id, customer_id, status, billing, starts_at, ends_at, ends_for_good, past_due_since, until, event_at)
    values (e->>'id', coalesce(e->>'env', 'live'), u, e->>'customer', st, e->>'billing', s.starts_at, s.ends_at, (e->>'stops')::timestamptz, s.past_due_since, till, at)
  on conflict (id) do update set user_id = excluded.user_id, customer_id = coalesce(excluded.customer_id, roar_pro_subs.customer_id), status = excluded.status,
    billing = excluded.billing, starts_at = excluded.starts_at, ends_at = excluded.ends_at, ends_for_good = excluded.ends_for_good,
    past_due_since = excluded.past_due_since, until = excluded.until, event_at = excluded.event_at, updated_at = now();
  if u is not null then perform public.roar_pro_settle(u); end if;
  return jsonb_build_object('user', u, 'until', till);
end $$;
revoke all on function public.roar_pro_settle(uuid), public.roar_pro_paddle(jsonb) from public, anon, authenticated;
grant execute on function public.roar_pro_settle(uuid), public.roar_pro_paddle(jsonb) to service_role;
