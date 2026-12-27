-- RoarMe Pro as a gift (Alex, 27 Dec 2026: "a page here where I can make anyone I want Pro, as a gift, and a pop-up for
-- them"). After roarme-pro.sql, whose roar_me_pro_me() tells the person of a gift they have not seen. Only the admins
-- (roar_is_admin()) can look, give and take back. Safe to run again.
--  gift_at: when it was given from Admin; gift_seen: when the person closed the card that says so.
alter table public.roar_me_pro add column if not exists gift_at timestamptz;
alter table public.roar_me_pro add column if not exists gift_seen timestamptz;

-- a word to the person's own open apps to ask again; nothing of it is in the word itself. A gift is never lost for this
create or replace function public.roar_me_pro_tell(u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(roar_live_row('UPDATE', 'roar_me_pro', null, null), 'row', 'live:' || u::text, true);
exception when others then raise warning 'roar_me_pro_tell: %', sqlerrm;
end $$;

-- who has Pro now: the gift, and what they pay. The admins, who always have it, are not in it
create or replace function public.roar_admin_me_pro()
returns table (id uuid, username text, display_name text, avatar_url text, email text, until timestamptz, gift boolean, gift_until timestamptz, billing text, paid_until timestamptz, renews boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select p.user_id, r.username::text, r.display_name::text, r.avatar_url::text, a.email::text, p.until,
    -- nobody pays and it runs: it was given, also when by hand in the table
    s.until is null or coalesce(p.gift_until > now(), false),
    nullif(case when s.until is null then p.until else p.gift_until end, 'infinity'::timestamptz),
    s.billing, s.until, coalesce(s.status <> 'canceled' and s.ends_for_good is null, false)
  from roar_me_pro p
  join auth.users a on a.id = p.user_id
  left join roar_people r on r.id = p.user_id
  left join lateral (select x.until, x.billing, x.status, x.ends_for_good from roar_me_pro_subs x
    where x.user_id = p.user_id and x.until > now() order by x.until desc limit 1) s on true
  where (p.until is null or p.until > now()) and not exists (select 1 from roar_admins z where z.user_id = p.user_id)
  order by coalesce(p.gift_at, p.created_at) desc;
end $$;

-- give: from today, for 'month', '3months', 'year' or 'always'. A second gift takes the place of the first; paid time stays
create or replace function public.roar_admin_me_pro_give(u uuid, span text) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare till timestamptz; fin timestamptz;
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  till := case span when 'month' then now() + interval '1 month' when '3months' then now() + interval '3 months'
    when 'year' then now() + interval '1 year' when 'always' then 'infinity'::timestamptz end;
  if till is null then raise exception 'For how long?'; end if;
  if not exists (select 1 from auth.users a where a.id = u) then raise exception 'No such account'; end if;
  if exists (select 1 from roar_admins a where a.user_id = u) then raise exception 'An admin always has Pro'; end if;
  insert into roar_me_pro (user_id, until, gift_until, gift_at) values (u, nullif(till, 'infinity'::timestamptz), till, now())
  -- paid_until = until: the change is not "by hand" for roar_me_pro_settle(), which puts gift and payments together
  on conflict (user_id) do update set gift_until = till, gift_at = now(), gift_seen = null, paid_until = roar_me_pro.until;
  if exists (select 1 from roar_me_pro_subs s where s.user_id = u and s.until is not null) then
    fin := roar_me_pro_settle(u);
  else
    fin := nullif(till, 'infinity'::timestamptz);
    update roar_me_pro set until = fin, paid_until = null, billing = null where user_id = u;
  end if;
  perform roar_me_pro_tell(u);
  return fin;
end $$;

-- take the gift back; what they pay for stays theirs. Their big files stay 14 days more, as when Pro ends
create or replace function public.roar_admin_me_pro_take(u uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update roar_me_pro set gift_until = null, gift_at = null, gift_seen = null, paid_until = coalesce(until, now()), until = coalesce(until, now()) where user_id = u;
  if not found then return; end if;
  if exists (select 1 from roar_me_pro_subs s where s.user_id = u and s.until is not null) then
    perform roar_me_pro_settle(u);
    update roar_me_pro set until = now(), paid_until = now() where user_id = u and until > now()
      and not exists (select 1 from roar_me_pro_subs s where s.user_id = u and s.until > now());
  else
    update roar_me_pro set until = now(), paid_until = null, billing = null where user_id = u;
  end if;
  perform roar_me_pro_tell(u);
end $$;

-- the person closed the card: it does not come again, on any device
create or replace function public.roar_me_pro_gift_seen() returns void
language sql security definer set search_path = public as $$
  update roar_me_pro set gift_seen = now() where user_id = auth.uid() and gift_at is not null and gift_seen is null
$$;

revoke all on function public.roar_me_pro_tell(uuid), public.roar_admin_me_pro(), public.roar_admin_me_pro_give(uuid, text),
  public.roar_admin_me_pro_take(uuid), public.roar_me_pro_gift_seen() from public, anon, authenticated;
grant execute on function public.roar_admin_me_pro(), public.roar_admin_me_pro_give(uuid, text), public.roar_admin_me_pro_take(uuid),
  public.roar_me_pro_gift_seen() to authenticated;
