-- RoarMe Pro (Alex, 26 Dec 2026): 4.99 euro a month or 39.99 a year, VAT included, paid through Paddle on the web only.
-- Files in a chat up to 2 GB (Free 150 MB), 50 GB of room for them and for the transfers sent from RoarMe, transfers up to
-- 20 GB for 1, 3 or 7 days, ten accounts on a device, voice to text, translation, the paw beside the name.
-- roartransfer-pay hears of every subscription and hands it to roar_me_pro_paddle(), as RoarTransfer Pro's
-- (transfer-paddle.sql). The admins always have it. Safe to run again.
create table if not exists public.roar_me_pro (
  user_id uuid primary key references auth.users (id) on delete cascade,
  until timestamptz,                         -- empty: for always
  billing text check (billing is null or billing in ('month', 'year')),
  paid_until timestamptz,                    -- the `until` a payment wrote last
  gift_until timestamptz,                    -- given by hand; infinity: for always
  badge boolean not null default true,       -- the paw beside the name
  told_end timestamptz,                      -- the `until` the email "Pro ended" went out for
  told_last timestamptz,                     -- the `until` the email "three days left" went out for
  told_last_at timestamptz,                  -- and when: the files stay three days more, however late it went
  gift_at timestamptz,                       -- given from Admin, and when the person closed the card that says so
  gift_seen timestamptz,                     -- (roarme-pro-gift.sql)
  created_at timestamptz not null default now()
);
alter table public.roar_me_pro add column if not exists gift_at timestamptz;
alter table public.roar_me_pro add column if not exists gift_seen timestamptz;
create table if not exists public.roar_me_pro_subs (
  id text primary key,                       -- Paddle's sub_…
  env text not null default 'live',
  user_id uuid references auth.users (id) on delete set null,
  customer_id text,
  status text not null,
  billing text not null check (billing in ('month', 'year')),
  starts_at timestamptz,
  ends_at timestamptz,
  ends_for_good timestamptz,
  past_due_since timestamptz,
  refunded_at timestamptz,
  until timestamptz,
  event_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists roar_me_pro_subs_user on public.roar_me_pro_subs (user_id);
-- the big files of the chats, in R2 under chat/<owner>/…: a message points at one with file.store 'pro' and its key as the path
create table if not exists public.roar_me_pro_files (
  key text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  size bigint not null check (size > 0),
  created_at timestamptz not null default now()
);
create index if not exists roar_me_pro_files_user on public.roar_me_pro_files (user_id);
alter table public.roar_me_pro enable row level security;
alter table public.roar_me_pro_subs enable row level security;
alter table public.roar_me_pro_files enable row level security;
revoke all on public.roar_me_pro, public.roar_me_pro_subs, public.roar_me_pro_files from anon, authenticated;

create or replace function public.roar_me_pro_on(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from roar_admins a where a.user_id = u)
      or exists (select 1 from roar_me_pro p where p.user_id = u and (p.until is null or p.until > now()))
$$;

-- one person's Pro, from all their subscriptions and what they were given
create or replace function public.roar_me_pro_settle(u uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare p public.roar_me_pro; want timestamptz; gift timestamptz; fin timestamptz; bill text;
begin
  select s.until, s.billing into want, bill from public.roar_me_pro_subs s
    where s.user_id = u and s.until is not null order by s.until desc limit 1;
  if want is null then return null; end if;
  select * into p from public.roar_me_pro where user_id = u for update;
  if not found then
    insert into public.roar_me_pro (user_id, until, billing, paid_until) values (u, want, bill, want);
    return want;
  end if;
  gift := p.gift_until;
  -- somebody changed it by hand since: that is the gift now (or none, when it was taken away)
  if p.paid_until is null and p.gift_until is null or p.until is distinct from p.paid_until then
    gift := case when p.until is null then 'infinity'::timestamptz when p.until > now() then p.until else null end;
  end if;
  fin := case when gift = 'infinity' then null else greatest(want, gift) end;
  update public.roar_me_pro set until = fin, paid_until = fin, gift_until = gift,
    billing = case when gift = 'infinity' then billing when gift is null or want >= gift then bill else billing end
    where user_id = u;
  return fin;
end $$;

-- a subscription as Paddle tells it (in roartransfer-pay's words), or a full refund of it
create or replace function public.roar_me_pro_paddle(e jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.roar_me_pro_subs; at timestamptz := (e->>'at')::timestamptz; u uuid; st text := e->>'status'; till timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('roar_me_pro_subs'), hashtext(e->>'id'));
  select * into s from public.roar_me_pro_subs where id = e->>'id';
  if e->>'kind' = 'refund' then
    if s.id is null then return '{"known": false}'; end if;
    if s.refunded_at is null or s.refunded_at < at then
      update public.roar_me_pro_subs set refunded_at = at, until = least(until, at), updated_at = now() where id = s.id;
      if s.user_id is not null then perform public.roar_me_pro_settle(s.user_id); end if;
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
  insert into public.roar_me_pro_subs (id, env, user_id, customer_id, status, billing, starts_at, ends_at, ends_for_good, past_due_since, until, event_at)
    values (e->>'id', coalesce(e->>'env', 'live'), u, e->>'customer', st, e->>'billing', s.starts_at, s.ends_at, (e->>'stops')::timestamptz, s.past_due_since, till, at)
  on conflict (id) do update set user_id = excluded.user_id, customer_id = coalesce(excluded.customer_id, roar_me_pro_subs.customer_id), status = excluded.status,
    billing = excluded.billing, starts_at = excluded.starts_at, ends_at = excluded.ends_at, ends_for_good = excluded.ends_for_good,
    past_due_since = excluded.past_due_since, until = excluded.until, event_at = excluded.event_at, updated_at = now();
  if u is not null then perform public.roar_me_pro_settle(u); end if;
  return jsonb_build_object('user', u, 'until', till);
end $$;

-- a person's 50 GB (as a Mac counts them): their chat files a message of theirs still shows
-- (one that others forwarded stays, without counting; or that went up within the hour, before
-- its message), and their transfers from RoarMe (R2's me/<id>/…) until each link ends
create or replace function public.roar_me_pro_space(u uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare chat bigint; sent bigint; cap bigint := 50000000000; isp boolean := roar_me_pro_on(u);
begin
  select coalesce(sum(f.size), 0) into chat from roar_me_pro_files f where f.user_id = u
    and (f.created_at > now() - interval '1 hour'
      or exists (select 1 from roar_messages m where m.file->>'path' = f.key and m.file->>'store' = 'pro' and m.user_id = u and m.deleted_at is null));
  select coalesce(sum(x.size), 0) into sent from (
    select max(l.size) as size from roar_transfer_links l
    where l.created_by = u and l.store = 'r2' and l.stopped_at is null and l.expires_at > now() and l.path like 'me/' || u || '/%'
    group by l.path) x;
  return jsonb_build_object('pro', isp, 'limit', cap, 'chat', chat, 'transfers', sent, 'used', chat + sent, 'left', greatest(0, cap - chat - sent));
end $$;

-- what the app asks about its own person
create or replace function public.roar_me_pro_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); p public.roar_me_pro; adm boolean;
begin
  if u is null then return null; end if;
  select * into p from roar_me_pro where user_id = u;
  select exists (select 1 from roar_admins a where a.user_id = u) into adm;
  return roar_me_pro_space(u) || jsonb_build_object('admin', adm, 'until', case when adm then null else p.until end, 'billing', p.billing, 'badge', coalesce(p.badge, true),
    'gift', p.gift_at is not null and p.gift_seen is null and (p.until is null or p.until > now()));
end $$;

-- my own big files, the biggest first, each with the message it stands in
create or replace function public.roar_me_pro_big() returns table (message uuid, room uuid, name text, size bigint, at timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (f.size, f.key) m.id, m.room_id, m.file->>'name', f.size, m.created_at
  from roar_me_pro_files f join roar_messages m on m.file->>'path' = f.key and m.file->>'store' = 'pro' and m.user_id = f.user_id and m.deleted_at is null
  where f.user_id = auth.uid() order by f.size desc, f.key, m.created_at desc limit 100
$$;

-- show or hide my paw. An admin with no row gets one that ended, so nothing is given by it
create or replace function public.roar_me_pro_badge(show boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not roar_me_pro_on(auth.uid()) then raise exception 'not allowed'; end if;
  insert into roar_me_pro (user_id, until, badge, told_end, told_last) values (auth.uid(), now(), show, now(), now())
    on conflict (user_id) do update set badge = excluded.badge;
end $$;

-- which of these people wear the paw (only yes or no, and only who lets it show)
create or replace function public.roar_me_pro_people(ids uuid[]) returns setof uuid
language sql stable security definer set search_path = public as $$
  select x.id from (select distinct unnest(ids[1:1000]) as id) x left join roar_me_pro p on p.user_id = x.id
  where auth.uid() is not null and coalesce(p.badge, true) and roar_me_pro_on(x.id)
$$;

-- the chat files that stay in R2: a message shows them, and their owner has Pro or had it up to 14
-- days ago. None goes before its owner was written to twice, the last time three days before
create or replace function public.roar_me_pro_keep(after text default '') returns setof text
language sql stable security definer set search_path = public as $$
  select f.key from roar_me_pro_files f left join roar_me_pro p on p.user_id = f.user_id
  where f.key > after
    and (f.created_at > now() - interval '1 hour' -- its message is on its way
      or exists (select 1 from roar_messages m where m.file->>'path' = f.key and m.file->>'store' = 'pro' and m.deleted_at is null))
    and (exists (select 1 from roar_admins a where a.user_id = f.user_id) or (p.user_id is not null and (p.until is null or p.until > now() - interval '14 days'
      or p.told_last is distinct from p.until or p.told_last_at > now() - interval '3 days')))
  order by f.key limit 1000
$$;

-- whom to write to: Pro ended and they have big files in their chats; and once more three days before those go. Marked as
-- told here, so nobody hears twice; one who paid again in between is not in it
create or replace function public.roar_me_pro_ending() returns table (user_id uuid, email text, step text, goes timestamptz, files int, bytes bigint)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with due as (
    select p.user_id as who, p.until as ended, case when p.until < now() - interval '11 days' then 'last' else 'end' end as st
    from roar_me_pro p
    where p.until < now()
      and not exists (select 1 from roar_admins a where a.user_id = p.user_id)
      and case when p.until < now() - interval '11 days' then p.told_last is distinct from p.until else p.told_end is distinct from p.until end
  ), held as (
    select d.who, count(*)::int as n, sum(f.size)::bigint as b from due d join roar_me_pro_files f on f.user_id = d.who
    where exists (select 1 from roar_messages m where m.file->>'path' = f.key and m.deleted_at is null) group by d.who
  ), told as (
    update roar_me_pro p set told_end = p.until, told_last = case when d.st = 'last' then p.until else p.told_last end,
      told_last_at = case when d.st = 'last' then now() else p.told_last_at end from due d where p.user_id = d.who
  )
  select d.who, u.email::text, d.st, greatest(d.ended + interval '14 days', now() + interval '3 days'), h.n, h.b from due d join held h on h.who = d.who join auth.users u on u.id = d.who;
end $$;

revoke all on function public.roar_me_pro_on(uuid), public.roar_me_pro_settle(uuid), public.roar_me_pro_paddle(jsonb), public.roar_me_pro_space(uuid),
  public.roar_me_pro_keep(text), public.roar_me_pro_ending(), public.roar_me_pro_me(), public.roar_me_pro_big(), public.roar_me_pro_badge(boolean), public.roar_me_pro_people(uuid[]) from public, anon, authenticated;
grant execute on function public.roar_me_pro_on(uuid), public.roar_me_pro_settle(uuid), public.roar_me_pro_paddle(jsonb), public.roar_me_pro_space(uuid),
  public.roar_me_pro_keep(text), public.roar_me_pro_ending() to service_role;
grant execute on function public.roar_me_pro_me(), public.roar_me_pro_big(), public.roar_me_pro_badge(boolean), public.roar_me_pro_people(uuid[]) to authenticated;
