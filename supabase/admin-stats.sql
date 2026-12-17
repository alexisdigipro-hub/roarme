-- RoarMe's admin page, roarme.app/admin (Alex, 17 Dec 2026: "a page with the statistics of the whole app: all the
-- users, how many messages, the new sign-ups, everything, gathered"). One call gives every number of the page; only the
-- admins (roar_is_admin()) get an answer. Numbers only, never a message's words. Safe to run again.
create or replace function roar_admin_stats(days int default 30, tz text default 'Europe/Athens')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d int := least(greatest(coalesce(days, 30), 1), 365);
  z text := coalesce(nullif(tz, ''), 'UTC');
  today date; t0 timestamptz; p0 timestamptz; d0 timestamptz; y0 timestamptz;
  out jsonb;
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  begin perform now() at time zone z; exception when others then z := 'UTC'; end;
  today := (now() at time zone z)::date;
  d0 := (today::timestamp) at time zone z;                 -- today's start
  y0 := ((today - 1)::timestamp) at time zone z;           -- yesterday's start
  t0 := ((today - (d - 1))::timestamp) at time zone z;     -- the range's start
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
  ), dayz as (select g::date as dd from generate_series(today - (d - 1), today, interval '1 day') g),
  dev as (                                                 -- where notifications are on: the best sign of a device we have
    select s.user_id, case when s.endpoint like 'https://api.push.apple.com/%' then 'iPhone app'
        when coalesce(s.ua, '') like '%Electron%' then 'Computer app'
        when coalesce(s.ua, '') ~ '(iPhone|iPad|Android)' then 'Web on a phone' else 'Web on a computer' end as k
    from roar_push_subs s
  )
  select jsonb_build_object(
    'days', d, 'tz', z, 'at', now(),
    'users', jsonb_build_object(
      'all', (select count(*) from people),
      'with_profile', (select count(*) from people where has_profile),
      'new', (select count(*) from people where created_at >= t0),
      'new_before', (select count(*) from people where created_at >= p0 and created_at < t0),
      'new_today', (select count(*) from people where created_at >= d0),
      'online', (select count(*) from people where active_until > now()),
      'active_today', (select count(*) from people where last_seen >= d0 and last_seen <= now() + interval '1 hour'),
      'active_yesterday', (select count(*) from people where last_seen >= y0 and last_seen < d0),
      'active_7', (select count(*) from people where last_seen >= now() - interval '7 days'),
      'active_30', (select count(*) from people where last_seen >= now() - interval '30 days'),
      'gone', (select count(*) from people where has_profile and (last_seen is null or last_seen < now() - interval '30 days')),
      'series', (select jsonb_agg(jsonb_build_array(dayz.dd, coalesce(c.n, 0)) order by dayz.dd) from dayz
                 left join (select (created_at at time zone z)::date dd, count(*) n from people where created_at >= t0 group by 1) c on c.dd = dayz.dd)),
    'messages', jsonb_build_object(
      'all', (select count(*) from msgs),
      'range', (select count(*) from msgs where created_at >= t0),
      'before', (select count(*) from msgs where created_at >= p0 and created_at < t0),
      'today', (select count(*) from msgs where created_at >= d0),
      'writers', (select count(distinct user_id) from msgs where created_at >= t0),
      'kinds', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by n desc), '[]'::jsonb) from (select k, count(*) n from msgs where created_at >= t0 group by 1) x),
      'series', (select jsonb_agg(jsonb_build_array(dayz.dd, coalesce(c.n, 0)) order by dayz.dd) from dayz
                 left join (select (created_at at time zone z)::date dd, count(*) n from msgs where created_at >= t0 group by 1) c on c.dd = dayz.dd)),
    'chats', jsonb_build_object(
      'direct', (select count(*) from roar_rooms r where r.kind = 'direct' and coalesce(r.direct_key, '') not like 'saved:%'),
      'groups', (select count(*) from roar_rooms r where r.kind = 'group' and not exists (select 1 from roar_pro_projects pp where pp.room_id = r.id)),
      'projects', (select count(*) from roar_pro_projects),
      'active', (select count(*) from roar_rooms r where r.last_message_at >= t0),
      'new', (select count(*) from roar_rooms r where r.created_at >= t0)),
    'calls', jsonb_build_object(
      'voice', (select count(*) from roar_calls c where c.started_at >= t0 and not c.video),
      'video', (select count(*) from roar_calls c where c.started_at >= t0 and c.video),
      'answered', (select count(*) from roar_calls c where c.started_at >= t0 and c.answered_at is not null),
      'all', (select count(*) from roar_calls c where c.started_at >= t0),
      'group', (select count(*) from roar_group_calls g where g.started_at >= t0),
      'minutes', (select coalesce(round(sum(extract(epoch from (c.ended_at - c.answered_at))) / 60), 0) from roar_calls c
                  where c.started_at >= t0 and c.answered_at is not null and c.ended_at is not null and c.ended_at > c.answered_at)),
    'devices', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by n desc), '[]'::jsonb) from (select k, count(distinct user_id) n from dev group by 1) x),
    'storage', jsonb_build_object(
      'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'roar-files'),
      'photos', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id in ('roar-avatars', 'roar-walls')),
      'objects', (select count(*) from storage.objects where bucket_id in ('roar-files', 'roar-avatars', 'roar-walls')),
      'db', pg_database_size(current_database())),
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
revoke all on function roar_admin_stats(int, text) from public, anon;
grant execute on function roar_admin_stats(int, text) to authenticated;
