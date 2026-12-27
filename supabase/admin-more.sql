-- A fuller Admin (Alex, 27 Dec 2026: "make the admin more detailed": a button that makes his own look the one RoarMe starts
-- with, controls, and statistics for today, yesterday, 3, 7 and 30 days; version 2 of
-- https://claude.ai/artifact/EujV6sMdECM2gwuzrFfLkU). After app-look.sql, admin.sql, welcome.sql, group-limit.sql,
-- group-calls.sql. Safe to run again.

-- 1. What Admin decides, kept beside the sign-in page's photo. 'conf': the switches; 'start': the looks RoarMe has started
-- with, newest first ({ at, prefs }), each for whoever signed up while it stood. Everyone reads them (nothing personal in them).
alter table public.roar_app_look add column if not exists data jsonb;

create or replace function public.roar_conf() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select data from roar_app_look where key = 'conf'), '{}'::jsonb)
$$;
revoke all on function public.roar_conf() from public, anon, authenticated;

create or replace function public.roar_admin_conf(patch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c jsonb; f record;
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into roar_app_look (key, data) values ('conf', '{}'::jsonb) on conflict (key) do nothing;
  select coalesce(data, '{}'::jsonb) into c from roar_app_look where key = 'conf' for update;
  if (patch->>'group')::int not between 50 and 1000 then raise exception 'A group takes from 50 to 1000 people.'; end if;
  if (patch->>'free')::int not between 50 and 500 then raise exception 'A file takes from 50 to 500 MB.'; end if;
  if length(coalesce(patch->>'welcome', '')) > 2000 or length(coalesce(patch->'notice'->>'text', '')) > 300 then raise exception 'That is too long.'; end if;
  if patch ? 'feat' then
    for f in select * from jsonb_each_text(patch->'feat') loop
      if f.value not in ('0', '1', '2') then raise exception 'bad request'; end if;
    end loop;
    patch := patch || jsonb_build_object('feat', coalesce(c->'feat', '{}'::jsonb) || (patch->'feat')); -- one feature at a time, the others stay
  end if;
  c := jsonb_strip_nulls(c || patch); -- null takes one away
  update roar_app_look set data = c, updated_at = now() where key = 'conf';
  return c;
end $$;
revoke all on function public.roar_admin_conf(jsonb) from public, anon;
grant execute on function public.roar_admin_conf(jsonb) to authenticated;

-- the look RoarMe starts with, from this moment on; the ones before stay for those who came in their time
create or replace function public.roar_admin_start(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l jsonb;
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p) <> 'object' or length(p::text) > 6000 then raise exception 'bad request'; end if;
  insert into roar_app_look (key, data) values ('start', '[]'::jsonb) on conflict (key) do nothing;
  select coalesce(data, '[]'::jsonb) into l from roar_app_look where key = 'start' for update;
  l := jsonb_build_array(jsonb_build_object('at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'prefs', p)) || l;
  update roar_app_look set data = l, updated_at = now() where key = 'start';
  return l;
end $$;
revoke all on function public.roar_admin_start(jsonb) from public, anon;
grant execute on function public.roar_admin_start(jsonb) to authenticated;

-- 2. The switches the database itself keeps, so an installed app of any age follows them.
-- New Sign-ups off: no new RoarMe profile. Not the account: the same accounts open the other Roar apps.
create or replace function public.roar_signup_open() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce((roar_conf()->>'signup')::boolean, true) = false and new.id = auth.uid()
     and not exists (select 1 from roar_profiles where id = new.id) then
    raise exception 'RoarMe is not taking new people right now. Try again another day.';
  end if;
  return new;
end $$;
revoke all on function public.roar_signup_open() from public, anon, authenticated;
create or replace trigger roar_signup_open before insert on public.roar_profiles for each row execute function public.roar_signup_open();

-- Calls: 0 nobody, 1 the admin only, 2 everyone
create or replace function public.roar_calls_open() returns trigger
language plpgsql security definer set search_path = public as $$
declare v int := coalesce((roar_conf()->'feat'->>'calls')::int, 2);
begin
  if v = 0 or (v = 1 and not exists (select 1 from roar_admins where user_id = auth.uid())) then
    raise exception 'Calls are off for now.';
  end if;
  return new;
end $$;
revoke all on function public.roar_calls_open() from public, anon, authenticated;
create or replace trigger roar_calls_open before insert on public.roar_calls for each row execute function public.roar_calls_open();
create or replace trigger roar_calls_open before insert on public.roar_group_calls for each row execute function public.roar_calls_open();

-- People in a Group (500 since group-limit.sql)
create or replace function public.roar_group_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare r uuid; most int := coalesce((roar_conf()->>'group')::int, 500);
begin
  for r in select distinct a.room_id from added a join roar_rooms x on x.id = a.room_id where x.kind = 'group' order by 1 loop
    perform 1 from roar_rooms where id = r for no key update; -- two adding at the same moment wait for each other
    if (select count(*) from roar_members where room_id = r) > most then
      raise exception 'A group can have up to % people.', most;
    end if;
  end loop;
  return null;
end $$;
revoke all on function public.roar_group_limit() from public, anon, authenticated;

-- Welcome Message (welcome.sql's own words until Admin writes others)
create or replace function public.roar_welcome(u uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o uuid := roar_official_id();
  k text;
  r uuid;
begin
  if o is null or u is null or u = o or exists (select 1 from roar_admins where user_id = u) then return null; end if;
  k := least(u::text, o::text) || ':' || greatest(u::text, o::text);
  if exists (select 1 from roar_rooms where direct_key = k) then return null; end if;
  insert into roar_rooms (kind, direct_key, created_by) values ('direct', k, o) returning id into r;
  insert into roar_members (room_id, user_id, role, last_read_at) values (r, o, 'admin', now()), (r, u, 'admin', now() - interval '1 second')
    on conflict do nothing;
  insert into roar_messages (room_id, user_id, kind, body) values (r, o, 'text', coalesce(nullif(btrim(roar_conf()->>'welcome'), ''),
'Welcome to RoarMe! 🦁

This is your chat with the RoarMe team. If you want to suggest something, ask a question, or tell us what you liked and what got in your way, write to us here: it is the most direct way, and we answer.'));
  return r;
end $$;
revoke all on function public.roar_welcome(uuid) from public, anon, authenticated;

-- 3. The daily count: per person, day and kind of device, how many times RoarMe opened, which version, the language and the
-- look. Counts only, our own, never a message, a chat or who talks with whom. Kept 90 days. It goes with the account.
create table if not exists public.roar_app_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('ios', 'desktop', 'web-phone', 'web')),
  opens int not null default 1,
  version text,
  lang text,
  mode text,
  accent text,
  primary key (user_id, day, kind)
);
create index if not exists roar_app_days_day on public.roar_app_days (day);
alter table public.roar_app_days enable row level security;
revoke all on public.roar_app_days from anon, authenticated;

create or replace function public.roar_app_open(k text, v text default null, l text default null, m text default null, a text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or k is null or k not in ('ios', 'desktop', 'web-phone', 'web') then return; end if;
  insert into roar_app_days as d (user_id, day, kind, version, lang, mode, accent)
  values (auth.uid(), (now() at time zone 'Europe/Athens')::date, k, left(v, 24), left(l, 5), left(m, 8), left(a, 16))
  on conflict (user_id, day, kind) do update set opens = least(d.opens + 1, 500), version = excluded.version,
    lang = excluded.lang, mode = excluded.mode, accent = excluded.accent;
end $$;
revoke all on function public.roar_app_open(text, text, text, text, text) from public, anon;
grant execute on function public.roar_app_open(text, text, text, text, text) to authenticated;

create or replace function public.roar_app_days_tidy() returns void language sql security definer set search_path = public as $$
  delete from roar_app_days where day < current_date - 90;
$$;
revoke all on function public.roar_app_days_tidy() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('roar-app-days-tidy') where exists (select 1 from cron.job where jobname = 'roar-app-days-tidy');
    perform cron.schedule('roar-app-days-tidy', '27 3 * * *', 'select roar_app_days_tidy()');
  end if;
end $$;

-- 4. The numbers of Admin: days 1, 3, 7 or 30, ending today or (back 1) yesterday, each beside the same stretch before it. While
-- a stretch still runs, the one before it stops at the same hour, so a morning is not measured against a whole day.
create or replace function public.roar_admin_numbers(days int default 7, back int default 0, tz text default 'Europe/Athens')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d int := least(greatest(coalesce(days, 7), 1), 90);
  b int := least(greatest(coalesce(back, 0), 0), 30);
  z text := coalesce(nullif(tz, ''), 'UTC');
  dend date; t0 timestamptz; t1 timestamptz; tn timestamptz; p0 timestamptz; p1 timestamptz;
  since date; today date;
  out jsonb;
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  begin perform now() at time zone z; exception when others then z := 'UTC'; end;
  today := (now() at time zone z)::date;
  dend := today - b;
  t0 := ((dend - (d - 1))::timestamp) at time zone z;
  t1 := ((dend + 1)::timestamp) at time zone z;
  tn := least(t1, now());
  p0 := ((dend - (2 * d - 1))::timestamp) at time zone z;
  p1 := ((tn at time zone z) - make_interval(days => d)) at time zone z;
  select min(a.day) into since from roar_app_days a;
  with people as (
    select u.id, u.created_at, p.username, p.display_name, p.avatar_url, p.last_seen
    from auth.users u join roar_profiles p on p.id = u.id where coalesce(u.email, '') not like '%@roarme.invalid'
  ), msgs as (
    select m.user_id, m.created_at at, m.file ? 'path' has_file, case
        when m.file ? 'gif' then 'GIFs' when m.file ? 'roary' then 'Roaries'
        when m.kind = 'image' then 'Photos' when m.kind = 'voice' then 'Voice'
        when m.kind = 'file' and (coalesce(m.file->>'type', '') like 'video/%' or (m.file->>'round') = 'true') then 'Videos'
        when m.kind = 'file' then 'Files' else 'Text' end k
    from roar_messages m join people on people.id = m.user_id
    where m.created_at >= p0 and m.created_at < t1 and m.kind <> 'system' and m.only_for is null and not (coalesce(m.file, '{}'::jsonb) ? 'imported')
  ), calls as (
    select c.caller, c.callee, c.started_at at from roar_calls c where c.started_at >= p0 and c.started_at < t1
    union all select g.started_by, null, g.started_at from roar_group_calls g where g.started_at >= p0 and g.started_at < t1
  ), objs as (
    select o.created_at at, coalesce((o.metadata->>'size')::bigint, 0) sz from storage.objects o
    where o.bucket_id in ('roar-files', 'roar-avatars', 'roar-walls', 'roar-gifs') and o.created_at >= p0 and o.created_at < t1
  ), act as ( -- who was here: wrote, called, was last seen then, or opened RoarMe that day (the day is all we keep of an opening, so not in the hours)
    select user_id u, at, true by_hour from msgs union all select caller, at, true from calls union all select callee, at, true from calls where callee is not null
    union all select id, last_seen, true from people where last_seen >= p0 and last_seen < t1
    union all select a.user_id, least(greatest(a.day::timestamp at time zone z, p0), now()), false from roar_app_days a join people on people.id = a.user_id
      where a.day > dend - 2 * d and a.day <= dend
  ), pts as (
    select 'new' k, created_at at, id u, 1::numeric n from people where created_at >= p0 and created_at < t1
    union all select 'act', at, u, case when by_hour then 1 end from act
    union all select 'msg', at, null, 1 from msgs
    union all select 'call', at, null, 1 from calls
    union all select 'file', at, null, 1 from msgs where has_file
    union all select 'space', at, null, sz from objs
  ), tot as (
    select k, case when k = 'act' then count(distinct u) filter (where at >= t0 and at < t1) else coalesce(sum(n) filter (where at >= t0 and at < t1), 0) end now,
           case when k = 'act' then count(distinct u) filter (where at >= p0 and at < p1) else coalesce(sum(n) filter (where at >= p0 and at < p1), 0) end was
    from pts group by k
  ), slots as (
    select g i, case when d = 1 then t0 + make_interval(hours => g) else ((dend - (d - 1) + g)::timestamp) at time zone z end s,
           case when d = 1 then t0 + make_interval(hours => g + 1) else ((dend - (d - 1) + g + 1)::timestamp) at time zone z end e
    from generate_series(0, case when d = 1 then 23 else d - 1 end) g
  ), ser as (
    select x.k, jsonb_agg(coalesce(v.n, 0) order by s.i) l
    from (values ('new'), ('act'), ('msg'), ('call'), ('file'), ('space')) x(k) cross join slots s
    left join lateral (select case when x.k = 'act' then count(distinct pts.u)::numeric else sum(pts.n) end n from pts where pts.k = x.k and pts.at >= s.s and pts.at < s.e and (d > 1 or pts.n is not null)) v on true
    group by x.k
  ), dev as (
    select a.user_id, a.kind from roar_app_days a join people on people.id = a.user_id where a.day > today - 30
    union select s.user_id, case when s.endpoint like 'https://api.push.apple.com/%' then 'ios' when coalesce(s.ua, '') like '%Electron%' then 'desktop'
        when coalesce(s.ua, '') ~ '(iPhone|iPad|Android)' then 'web-phone' else 'web' end from roar_push_subs s join people on people.id = s.user_id
  ), store as (
    select coalesce(o.owner_id, o.owner::text) u, coalesce(o.metadata->>'mimetype', '') mt, coalesce((o.metadata->>'size')::bigint, 0) sz
    from storage.objects o where o.bucket_id in ('roar-files', 'roar-avatars', 'roar-walls', 'roar-gifs')
  ), latest as ( -- each device as it was last seen, in 30 days
    select distinct on (a.user_id, a.kind) a.* from roar_app_days a join people on people.id = a.user_id where a.day > today - 30 order by a.user_id, a.kind, a.day desc
  ), mine as ( -- and each person, by the device used last
    select distinct on (user_id) * from latest order by user_id, day desc, opens desc
  ), came as (
    select p.id, (p.created_at at time zone z)::date j,
      exists (select 1 from roar_app_days a where a.user_id = p.id and a.day = (p.created_at at time zone z)::date + 1) next_day,
      exists (select 1 from roar_app_days a where a.user_id = p.id and a.day between (p.created_at at time zone z)::date + 7 and (p.created_at at time zone z)::date + 13) week
    from people p where since is not null and (p.created_at at time zone z)::date >= greatest(since, today - 60)
  ), opened as (
    select sum(a.opens) opens, count(distinct (a.user_id, a.day)) person_days, count(distinct a.user_id) who from roar_app_days a join people on people.id = a.user_id
    where a.day > dend - d and a.day <= dend
  )
  select jsonb_build_object(
    'days', d, 'back', b, 'first', dend - (d - 1), 'since', since,
    'now', (select jsonb_object_agg(k, now) from tot), 'was', (select jsonb_object_agg(k, was) from tot),
    'act_fair', coalesce(since <= dend - (2 * d - 1), false),
    'series', (select jsonb_object_agg(k, l) from ser),
    'kinds', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by n desc, k), '[]') from (select k, count(*) n from msgs where at >= t0 and at < t1 group by 1) x),
    'devices', (select coalesce(jsonb_agg(jsonb_build_array(kind, n) order by n desc, kind), '[]') from (select kind, count(distinct user_id) n from dev group by 1) x),
    'space', (select coalesce(jsonb_agg(jsonb_build_array(k, s) order by s desc), '[]') from (select case when mt like 'image/%' then 'Photos' when mt like 'video/%' then 'Videos'
        when mt like 'audio/%' then 'Sound' else 'Files' end k, sum(sz) s from store group by 1 having sum(sz) > 0) x),
    'space_top', (select coalesce(jsonb_agg(jsonb_build_array(coalesce(nullif(display_name, ''), username), s) order by s desc), '[]') from
        (select p.display_name, p.username, sum(sz) s from store join people p on p.id::text = store.u group by p.id, 1, 2 order by 3 desc limit 5) x),
    'top', (select coalesce(jsonb_agg(jsonb_build_array(coalesce(nullif(display_name, ''), username), n) order by n desc), '[]') from
        (select p.display_name, p.username, count(*) n from msgs join people p on p.id = msgs.user_id where at >= t0 and at < t1 group by p.id, 1, 2 order by 3 desc limit 5) x),
    'came', (select jsonb_build_object('n1', count(*) filter (where j < today), 'b1', count(*) filter (where j < today and next_day),
        'n7', count(*) filter (where j <= today - 13), 'b7', count(*) filter (where j <= today - 13 and week)) from came),
    'opens', (select jsonb_build_object('all', coalesce(opens, 0), 'who', who, 'each', coalesce(round(opens::numeric / nullif(person_days, 0), 1), 0)) from opened),
    'versions', (select coalesce(jsonb_agg(jsonb_build_array(kind, v, n) order by n desc, kind, v desc), '[]') from
        (select kind, coalesce(version, '') v, count(*) n from latest where kind in ('ios', 'desktop') group by 1, 2 order by 3 desc limit 12) x),
    'langs', (select coalesce(jsonb_agg(jsonb_build_array(lang, n) order by n desc), '[]') from (select lang, count(*) n from mine where lang is not null group by 1) x),
    'modes', (select coalesce(jsonb_agg(jsonb_build_array(mode, n) order by n desc), '[]') from (select mode, count(*) n from mine where mode is not null group by 1) x),
    'accents', (select coalesce(jsonb_agg(jsonb_build_array(accent, n) order by n desc), '[]') from (select accent, count(*) n from mine where accent is not null group by 1 order by 2 desc limit 6) x)
  ) into out;
  return out;
end $$;
revoke all on function public.roar_admin_numbers(int, int, text) from public, anon;
grant execute on function public.roar_admin_numbers(int, int, text) to authenticated;

-- 5. The card of one person: more than the list says. Counts only
create or replace function public.roar_admin_person(u uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'via', coalesce(a.raw_app_meta_data->>'provider', 'email'),
    'devices', (select coalesce(jsonb_agg(distinct k), '[]') from (
        select d.kind k from roar_app_days d where d.user_id = u and d.day > current_date - 30
        union select case when s.endpoint like 'https://api.push.apple.com/%' then 'ios' when coalesce(s.ua, '') like '%Electron%' then 'desktop'
          when coalesce(s.ua, '') ~ '(iPhone|iPad|Android)' then 'web-phone' else 'web' end from roar_push_subs s where s.user_id = u) x),
    'version', (select nullif(d.version, '') from roar_app_days d where d.user_id = u and d.kind in ('ios', 'desktop') order by d.day desc limit 1),
    'messages', (select count(*) from roar_messages m where m.user_id = u and m.kind <> 'system' and m.only_for is null and m.created_at > now() - interval '7 days'),
    'calls', (select count(*) from roar_calls c where u in (c.caller, c.callee) and c.started_at > now() - interval '7 days'),
    'groups', (select count(*) from roar_members mb join roar_rooms r on r.id = mb.room_id where mb.user_id = u and r.kind = 'group'),
    'contacts', (select count(*) from roar_book bk where bk.owner = u),
    'reported', (select count(*) from roar_reports rp where rp.reported = u),
    'blocked_by', (select count(*) from roar_blocks bl where bl.blocked = u))
    from auth.users a where a.id = u);
end $$;
revoke all on function public.roar_admin_person(uuid) from public, anon;
grant execute on function public.roar_admin_person(uuid) to authenticated;
