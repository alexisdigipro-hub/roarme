-- RoarMe's admin page, roarme.app/admin (Alex, 17 Dec 2026: "a page with the statistics of the whole app: all the
-- users, how many messages, the new sign-ups, everything, gathered"). One call gives every number of the page; only the
-- admins (roar_is_admin()) get an answer. Numbers only, never a message's words. Safe to run again.
drop function if exists roar_admin_stats(int, text);
create or replace function roar_admin_stats(days int default 30, tz text default 'Europe/Athens', upto date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d int := least(greatest(coalesce(days, 30), 1), 365);
  z text := coalesce(nullif(tz, ''), 'UTC');
  today date; endd date; t0 timestamptz; t1 timestamptz; p0 timestamptz; d0 timestamptz; y0 timestamptz;
  out jsonb;
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  begin perform now() at time zone z; exception when others then z := 'UTC'; end;
  today := (now() at time zone z)::date;
  endd := least(coalesce(upto, today), today);             -- the day looked at: today, or a day of the past
  d0 := (endd::timestamp) at time zone z;                  -- that day's start
  t1 := ((endd + 1)::timestamp) at time zone z;            -- and its end
  y0 := ((endd - 1)::timestamp) at time zone z;            -- the day before it
  t0 := ((endd - (d - 1))::timestamp) at time zone z;      -- the range's start
  p0 := t0 - make_interval(days => d);                     -- the range before it
  with people as (                                         -- real accounts: not the official / test ones
    select u.id, u.created_at, p.username, p.display_name, p.last_seen, p.active_until, (p.id is not null) as has_profile
    from auth.users u left join roar_profiles p on p.id = u.id
    where coalesce(u.email, '') not like '%@roarme.invalid'
  ), msgs as (                                             -- what people sent: no imports, no notes for one person, no system lines
    select m.user_id, m.created_at, case
        when m.kind = 'image' then 'Photos'
        when m.kind = 'voice' then 'Voice'
        when m.kind = 'file' and (m.file->>'round') = 'true' then 'Round videos'
        when m.kind = 'file' and coalesce(m.file->>'type', '') like 'video/%' then 'Videos'
        when m.kind = 'file' and coalesce(m.file->>'type', '') like 'audio/%' then 'Music'
        when m.kind = 'file' then 'Files'
        when m.file ? 'location' then 'Places'
        when m.file ? 'poll' then 'Polls'
        else 'Text' end as k
    from roar_messages m
    where m.kind <> 'system' and m.only_for is null and not (coalesce(m.file, '{}'::jsonb) ? 'imported')
  ), dayz as (select g::date as dd from generate_series(endd - (d - 1), endd, interval '1 day') g),
  dev as (                                                 -- where notifications are on: the best sign of a device we have
    select s.user_id, case when s.endpoint like 'https://api.push.apple.com/%' then 'iPhone app'
        when coalesce(s.ua, '') like '%Electron%' then 'Computer app'
        when coalesce(s.ua, '') ~ '(iPhone|iPad|Android)' then 'Web on a phone' else 'Web on a computer' end as k
    from roar_push_subs s
  )
  select jsonb_build_object(
    'days', d, 'tz', z, 'at', now(), 'day', endd, 'past', endd < today,
    'users', jsonb_build_object(
      'all', (select count(*) from people where created_at < t1),
      'now', (select count(*) from people),
      'with_profile', (select count(*) from people where has_profile and created_at < t1),
      'new', (select count(*) from people where created_at >= t0 and created_at < t1),
      'new_before', (select count(*) from people where created_at >= p0 and created_at < t0),
      'new_today', (select count(*) from people where created_at >= d0 and created_at < t1),
      'online', (select count(*) from people where active_until > now()),
      -- on a day of the past we only know who wrote or called then, and whose last visit was that day
      'active_today', (select count(*) from people pp where (pp.last_seen >= d0 and pp.last_seen < t1)
                       or exists (select 1 from msgs where msgs.user_id = pp.id and msgs.created_at >= d0 and msgs.created_at < t1)
                       or exists (select 1 from roar_calls c where (c.caller = pp.id or c.callee = pp.id) and c.started_at >= d0 and c.started_at < t1)),
      'active_yesterday', (select count(*) from people pp where (pp.last_seen >= y0 and pp.last_seen < d0)
                       or exists (select 1 from msgs where msgs.user_id = pp.id and msgs.created_at >= y0 and msgs.created_at < d0)
                       or exists (select 1 from roar_calls c where (c.caller = pp.id or c.callee = pp.id) and c.started_at >= y0 and c.started_at < d0)),
      'active_7', (select count(*) from people where last_seen >= now() - interval '7 days'),
      'active_30', (select count(*) from people where last_seen >= now() - interval '30 days'),
      'hours', (select jsonb_agg(coalesce(c.n, 0) order by h) from generate_series(0, 23) h
                left join (select extract(hour from created_at at time zone z)::int hh, count(*) n from people where created_at >= d0 and created_at < t1 group by 1) c on c.hh = h),
      'gone', (select count(*) from people where has_profile and (last_seen is null or last_seen < now() - interval '30 days')),
      'series', (select jsonb_agg(jsonb_build_array(dayz.dd, coalesce(c.n, 0)) order by dayz.dd) from dayz
                 left join (select (created_at at time zone z)::date dd, count(*) n from people where created_at >= t0 and created_at < t1 group by 1) c on c.dd = dayz.dd)),
    'messages', jsonb_build_object(
      'all', (select count(*) from msgs where created_at < t1),
      'range', (select count(*) from msgs where created_at >= t0 and created_at < t1),
      'before', (select count(*) from msgs where created_at >= p0 and created_at < t0),
      'today', (select count(*) from msgs where created_at >= d0 and created_at < t1),
      'writers', (select count(distinct user_id) from msgs where created_at >= t0 and created_at < t1),
      'hours', (select jsonb_agg(coalesce(c.n, 0) order by h) from generate_series(0, 23) h
                left join (select extract(hour from created_at at time zone z)::int hh, count(*) n from msgs where created_at >= d0 and created_at < t1 group by 1) c on c.hh = h),
      'kinds', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by n desc), '[]'::jsonb) from (select k, count(*) n from msgs where created_at >= t0 and created_at < t1 group by 1) x),
      'series', (select jsonb_agg(jsonb_build_array(dayz.dd, coalesce(c.n, 0)) order by dayz.dd) from dayz
                 left join (select (created_at at time zone z)::date dd, count(*) n from msgs where created_at >= t0 and created_at < t1 group by 1) c on c.dd = dayz.dd)),
    'chats', jsonb_build_object(
      'direct', (select count(*) from roar_rooms r where r.kind = 'direct' and coalesce(r.direct_key, '') not like 'saved:%'),
      'groups', (select count(*) from roar_rooms r where r.kind = 'group' and not exists (select 1 from roar_pro_projects pp where pp.room_id = r.id)),
      'projects', (select count(*) from roar_pro_projects),
      'active', (select count(*) from roar_rooms r where exists (select 1 from roar_messages m where m.room_id = r.id and m.created_at >= t0 and m.created_at < t1)),
      'new', (select count(*) from roar_rooms r where r.created_at >= t0 and r.created_at < t1)),
    'calls', jsonb_build_object(
      'voice', (select count(*) from roar_calls c where c.started_at >= t0 and c.started_at < t1 and not c.video),
      'video', (select count(*) from roar_calls c where c.started_at >= t0 and c.started_at < t1 and c.video),
      'answered', (select count(*) from roar_calls c where c.started_at >= t0 and c.started_at < t1 and c.answered_at is not null),
      'all', (select count(*) from roar_calls c where c.started_at >= t0 and c.started_at < t1),
      'group', (select count(*) from roar_group_calls g where g.started_at >= t0 and g.started_at < t1),
      'minutes', (select coalesce(round(sum(extract(epoch from (c.ended_at - c.answered_at))) / 60), 0) from roar_calls c
                  where c.started_at >= t0 and c.started_at < t1 and c.answered_at is not null and c.ended_at is not null and c.ended_at > c.answered_at)),
    'devices', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by n desc), '[]'::jsonb) from (select k, count(distinct user_id) n from dev group by 1) x),
    'storage', jsonb_build_object(
      'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'roar-files'),
      'photos', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id in ('roar-avatars', 'roar-walls')),
      'objects', (select count(*) from storage.objects where bucket_id in ('roar-files', 'roar-avatars', 'roar-walls')),
      'db', pg_database_size(current_database()),
      'all', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
      'buckets', (select coalesce(jsonb_agg(jsonb_build_array(bucket_id, b, n) order by b desc), '[]'::jsonb) from
                  (select bucket_id, coalesce(sum((metadata->>'size')::bigint), 0) b, count(*) n from storage.objects group by 1) x),
      'kinds', (select coalesce(jsonb_agg(jsonb_build_array(k, b, n) order by b desc), '[]'::jsonb) from
                (select case when mt like 'image/%' then 'Photos' when mt like 'video/%' then 'Videos' when mt like 'audio/%' then 'Sound'
                    when mt = 'application/pdf' then 'PDF' else 'Other files' end k, sum(sz) b, count(*) n
                 from (select coalesce(metadata->>'mimetype', '') mt, coalesce((metadata->>'size')::bigint, 0) sz from storage.objects
                       where bucket_id in ('roar-files', 'roar-avatars', 'roar-walls')) o group by 1) x),
      'tables', (select coalesce(jsonb_agg(jsonb_build_array(nm, b) order by b desc), '[]'::jsonb) from
                 (select n.nspname || '.' || c.relname nm, pg_total_relation_size(c.oid) b from pg_class c join pg_namespace n on n.oid = c.relnamespace
                  where c.relkind = 'r' and n.nspname in ('public', 'auth', 'storage', 'cron') order by 2 desc limit 10) x),
      'added', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id in ('roar-files', 'roar-avatars', 'roar-walls') and created_at >= t0 and created_at < t1)),
    'health', jsonb_build_object(
      'errors_new', (select count(*) from roar_app_errors where not coalesce(seen, false)),
      'reports_waiting', (select count(*) from roar_reports where handled_at is null),
      'suspended', (select count(*) from roar_suspended),
      'blocks', (select count(*) from roar_blocks),
      'backup_at', (select max(at) from roar_backups)),
    'newest', (select coalesce(jsonb_agg(jsonb_build_object(
        'name', n.display_name, 'username', n.username, 'joined', n.created_at, 'seen', n.last_seen,
        'online', coalesce(n.active_until > now(), false), 'profile', n.has_profile,
        'device', (select string_agg(distinct dev.k, ', ') from dev where dev.user_id = n.id),
        'messages', (select count(*) from msgs where msgs.user_id = n.id)) order by n.created_at desc), '[]'::jsonb)
      from (select * from people order by created_at desc limit 25) n)
  ) into out;
  return out;
end $$;
revoke all on function roar_admin_stats(int, text, date) from public, anon;
grant execute on function roar_admin_stats(int, text, date) to authenticated;

-- The people behind the numbers (Alex, 18 Dec 2026: "I want to tap the number and see which profiles these are, and more
-- about each user; what is this 'no profile yet'"). Every real account with what we know of it: who, how they signed up,
-- when they were last here, their devices and how much they use RoarMe. Counts only, never a message's words. Admins only.
drop function if exists roar_admin_people(int, text);
create or replace function roar_admin_people(days int default 30, tz text default 'Europe/Athens', upto date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d int := least(greatest(coalesce(days, 30), 1), 365);
  z text := coalesce(nullif(tz, ''), 'UTC');
  today date; endd date; t0 timestamptz; t1 timestamptz; d0 timestamptz;
  out jsonb;
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  begin perform now() at time zone z; exception when others then z := 'UTC'; end;
  today := (now() at time zone z)::date;
  endd := least(coalesce(upto, today), today);
  d0 := (endd::timestamp) at time zone z;
  t1 := ((endd + 1)::timestamp) at time zone z;
  t0 := ((endd - (d - 1))::timestamp) at time zone z;
  with msgs as (
    select m.user_id, count(*) n, count(*) filter (where m.created_at >= t0 and m.created_at < t1) r, count(*) filter (where m.created_at >= d0 and m.created_at < t1) t, max(m.created_at) last
    from roar_messages m
    where m.kind <> 'system' and m.only_for is null and not (coalesce(m.file, '{}'::jsonb) ? 'imported') group by 1
  ), mem as (
    select mb.user_id, count(*) filter (where r.kind = 'direct' and coalesce(r.direct_key, '') not like 'saved:%') direct,
           count(*) filter (where r.kind = 'group') groups
    from roar_members mb join roar_rooms r on r.id = mb.room_id group by 1
  ), cl as (
    select x.u, count(*) n, count(*) filter (where x.s >= t0 and x.s < t1) r, count(*) filter (where x.s >= d0 and x.s < t1) t from (
      select caller u, started_at s from roar_calls union all select callee, started_at from roar_calls) x group by 1
  ), sto as (                                             -- what each person keeps on the server, every Roar app together
    select coalesce(o.owner::text, o.owner_id) u, coalesce(sum((o.metadata->>'size')::bigint), 0) b, count(*) n,
           coalesce(sum((o.metadata->>'size')::bigint) filter (where o.bucket_id in ('roar-files', 'roar-avatars', 'roar-walls')), 0) rb,
           coalesce(sum((o.metadata->>'size')::bigint) filter (where o.created_at >= t0 and o.created_at < t1), 0) nb
    from storage.objects o group by 1
  ), dev as (
    select s.user_id, string_agg(distinct case when s.endpoint like 'https://api.push.apple.com/%' then 'iPhone app'
        when coalesce(s.ua, '') like '%Electron%' then 'Computer app'
        when coalesce(s.ua, '') ~ '(iPhone|iPad|Android)' then 'Web on a phone' else 'Web on a computer' end, ', ') k
    from roar_push_subs s group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id, 'email', u.email, 'name', p.display_name, 'username', p.username, 'avatar', p.avatar_url, 'bio', p.bio,
      'joined', u.created_at, 'confirmed', u.email_confirmed_at, 'signin', u.last_sign_in_at,
      'via', coalesce(u.raw_app_meta_data->>'provider', 'email'), 'phone', (u.phone is not null and u.phone <> ''),
      'profile', (p.id is not null), 'seen', p.last_seen, 'online', coalesce(p.active_until > now(), false),
      'presence', p.presence, 'projects_on', coalesce(p.pro_on, false),
      'device', dev.k,
      'messages', coalesce(msgs.n, 0), 'messages_range', coalesce(msgs.r, 0), 'messages_today', coalesce(msgs.t, 0), 'last_message', msgs.last,
      'direct', coalesce(mem.direct, 0), 'groups', coalesce(mem.groups, 0),
      'calls', coalesce(cl.n, 0), 'calls_range', coalesce(cl.r, 0),
      'contacts', (select count(*) from roar_book b where b.owner = u.id),
      'reported', (select count(*) from roar_reports rp where rp.reported = u.id),
      'blocked_by', (select count(*) from roar_blocks bl where bl.blocked = u.id),
      'suspended', exists (select 1 from roar_suspended s where s.user_id = u.id),
      'bytes', coalesce(sto.b, 0), 'bytes_roarme', coalesce(sto.rb, 0), 'bytes_range', coalesce(sto.nb, 0), 'files', coalesce(sto.n, 0),
      'new', u.created_at >= t0, 'new_today', u.created_at >= d0,
      'active_today', coalesce(p.last_seen >= d0 and p.last_seen < t1, false) or coalesce(msgs.t, 0) > 0 or coalesce(cl.t, 0) > 0
    ) order by u.created_at desc), '[]'::jsonb)
  from (select * from auth.users where coalesce(email, '') not like '%@roarme.invalid' and created_at < t1 order by created_at desc limit 2000) u
  left join roar_profiles p on p.id = u.id
  left join msgs on msgs.user_id = u.id left join mem on mem.user_id = u.id
  left join cl on cl.u = u.id left join dev on dev.user_id = u.id left join sto on sto.u = u.id::text
  into out;
  return out;
end $$;
revoke all on function roar_admin_people(int, text, date) from public, anon;
grant execute on function roar_admin_people(int, text, date) to authenticated;
