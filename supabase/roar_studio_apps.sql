-- What people do in every Roar app, for the Studio's statistics (themadlions.com/admin, Today > Statistics > Apps).
-- One row for each hour, person and thing done: [app, hour, who, what, times, country, device, version, language].
-- "who" is a code that means nothing outside this answer: no name, no email, no text, no file name leaves here.
-- Only for RoarMe's own administrators. Read only. Safe to run more than once.
create or replace function public.studio_app_events(p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (
    with ours as (select id from auth.users where coalesce(email, '') like '%@roarme.invalid'),
    r(app, at, who, what, n, country, device, version, lang) as (
      select 'roarme', d.day::timestamp at time zone 'Europe/Athens', d.user_id::text, 'Opened the app', d.opens::int, null::text,
        case d.kind when 'ios' then 'iPhone app' when 'desktop' then 'Computer app' when 'web-phone' then 'Browser on a phone' else 'Browser on a computer' end, d.version, d.lang from public.roar_app_days d
      union all select 'roarme', created_at, id::text, 'Joined', 1, null, null, null, null from public.roar_profiles
      union all select 'roarme', created_at, user_id::text, 'Sent a message', 1, null, null, null, null from public.roar_messages where kind <> 'system' and only_for is null and not (coalesce(file, '{}'::jsonb) ? 'imported')
      union all select 'roarme', started_at, caller::text, case when video then 'Video call' else 'Voice call' end, 1, null, null, null, null from public.roar_calls
      union all select 'roarme', started_at, started_by::text, 'Group call', 1, null, null, null, null from public.roar_group_calls
      union all select 'roartransfer', created_at, coalesce(created_by::text, 'guest:' || token), 'Sent a file', 1, null, null, null, null from public.roar_transfer_links
      union all select 'roartransfer', at, 'x:' || id, case kind when 'open' then 'A link was opened' when 'download' then 'A file was downloaded' else kind end, 1, country, device, null, null from public.roar_transfer_events
      union all select 'roartransfer', created_at, uploaded_by::text, 'Review: new version', 1, null, null, null, null from public.roarstudio_versions
      union all select 'roartransfer', created_at, coalesce(author::text, 'guest:' || coalesce(guest_name, id::text)), 'Review: note', 1, null, null, null, null from public.roarstudio_comments
      union all select 'roartransfer', first_at, coalesce(user_id::text, 'guest:' || viewer), 'Review: watched', greatest(plays, 1), null, null, null, null from public.roarstudio_watch
      union all select 'roardino', created_at, owner::text, 'New profile', 1, null, null, null, null from public.roardino_people
      union all select 'roardino', created_at, owner::text, 'New post', 1, null, null, null, null from public.roardino_posts
      union all select 'roardino', created_at, owner::text, 'New story', 1, null, null, null, null from public.roardino_stories
      union all select 'roardino', created_at, owner::text, 'Comment', 1, null, null, null, null from public.roardino_comments
      union all select 'roardino', created_at, user_id::text, 'Bravo', 1, null, null, null, null from public.roardino_bravos
      union all select 'roardino', created_at, user_id::text, 'Followed someone', 1, null, null, null, null from public.roardino_follows
      union all select 'roardino', created_at, owner::text, 'New casting', 1, null, null, null, null from public.roardino_calls
      union all select 'roardino', created_at, owner::text, 'Applied to a casting', 1, null, null, null, null from public.roardino_applies
      union all select 'roardino', created_at, user_id::text, 'Sent a message', 1, null, null, null, null from public.rdc_messages
      union all select 'roardinoapp', created_at, owner::text, 'New ordino', 1, null, null, null, null from public.roardino_ordinos
      union all select 'roardinoapp', opened_at, 'x:' || coalesce(nullif(visitor, ''), id::text), 'An ordino was opened', 1, null, null, null, null from public.roardino_opens
      union all select 'roarref', created_at, owner::text, 'New sheet', 1, null, null, null, null from public.roarref_sheets
      union all select 'roarlist', created_at, owner::text, 'New shot list', 1, null, null, null, null from public.roarlist_projects
      union all select 'roarwriter', created_at, owner::text, 'New script', 1, null, null, null, null from public.roarwriter_scripts
      union all select 'roarwriter', created_at, created_by::text, 'Saved a version', 1, null, null, null, null from public.roarwriter_versions
      union all select 'roarfxmask', created_at, owner::text, 'New mask', 1, null, null, null, null from public.roarmask_masks
      union all select 'roarmail', created_at, user_id::text, 'Added a mailbox', 1, null, null, null, null from public.roarmail_cloud
      union all select 'roarmail', day::timestamp at time zone 'Europe/Athens', user_id::text, 'Used the AI', n, null, null, null, null from public.roarmail_ai_usage
      union all select 'account', u.created_at, u.id::text, 'New account', 1, null, case coalesce(u.raw_app_meta_data ->> 'provider', '') when 'google' then 'Google' when 'apple' then 'Apple' else 'Email' end, null, null from auth.users u
    ), h as (
      select app, date_trunc('hour', at) at, who, what, sum(n)::int n, country, device, version, lang from r
      where at >= p_from and at < p_to and not exists (select 1 from ours where ours.id::text = r.who)
      group by 1, 2, 3, 4, 6, 7, 8, 9
    )
    select coalesce(jsonb_agg(jsonb_build_array(app, extract(epoch from at)::bigint, case when who like 'x:%' then null else left(md5('studio' || who), 10) end, what, n, country, device, version, lang) order by at), '[]'::jsonb) from h);
end $$;

-- how things stand now, whatever the days chosen: app -> [[label, number], ...]; and the visits RoarTransfer counted by itself
-- before the Studio did (25 Oct to 28 Dec 2026)
create or replace function public.studio_app_now() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.roar_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object('at', now(), 'apps', jsonb_build_object(
    'roarme', jsonb_build_array(
      jsonb_build_array('People', (select count(*) from public.roar_profiles p join auth.users u on u.id = p.id where coalesce(u.email, '') not like '%@roarme.invalid')),
      jsonb_build_array('Here now', (select count(*) from public.roar_profiles where active_until > now())),
      jsonb_build_array('Seen in 7 days', (select count(*) from public.roar_profiles where last_seen > now() - interval '7 days')),
      jsonb_build_array('Seen in 30 days', (select count(*) from public.roar_profiles where last_seen > now() - interval '30 days')),
      jsonb_build_array('Chats and groups', (select count(*) from public.roar_rooms)),
      jsonb_build_array('Notifications on', (select count(distinct user_id) from public.roar_push_subs)),
      jsonb_build_array('Pro', (select count(*) from public.roar_me_pro where until > now()))),
    'roartransfer', jsonb_build_array(
      jsonb_build_array('Senders with an account', (select count(distinct created_by) from public.roar_transfer_links)),
      jsonb_build_array('Files alive', (select count(*) from public.roar_transfer_links where expires_at > now() and stopped_at is null and binned_at is null)),
      jsonb_build_array('GB alive', (select round(coalesce(sum(size), 0) / 1073741824.0, 1) from public.roar_transfer_links where expires_at > now() and stopped_at is null and binned_at is null)),
      jsonb_build_array('Review projects', (select count(*) from public.roarstudio_projects)),
      jsonb_build_array('Pro', (select count(*) from public.roar_transfer_pro where until > now()))),
    'roardino', jsonb_build_array(
      jsonb_build_array('Profiles', (select count(*) from public.roardino_people)),
      jsonb_build_array('Posts', (select count(*) from public.roardino_posts)),
      jsonb_build_array('Open castings', (select count(*) from public.roardino_calls where open)),
      jsonb_build_array('Post views', (select coalesce(sum(views), 0) from public.roardino_posts))),
    'roardinoapp', jsonb_build_array(
      jsonb_build_array('Ordinos', (select count(*) from public.roardino_ordinos)),
      jsonb_build_array('Published', (select count(*) from public.roardino_ordinos where published_at is not null)),
      jsonb_build_array('Times opened', (select coalesce(sum(opens), 0) from public.roardino_ordinos))),
    'roarref', jsonb_build_array(
      jsonb_build_array('People', (select count(distinct owner) from public.roarref_sheets)),
      jsonb_build_array('Sheets', (select count(*) from public.roarref_sheets where deleted_at is null)),
      jsonb_build_array('Edited in 7 days', (select count(*) from public.roarref_sheets where updated_at > now() - interval '7 days'))),
    'roarlist', jsonb_build_array(jsonb_build_array('People', (select count(distinct owner) from public.roarlist_projects)), jsonb_build_array('Shot lists', (select count(*) from public.roarlist_projects))),
    'roarwriter', jsonb_build_array(jsonb_build_array('People', (select count(distinct owner) from public.roarwriter_scripts)), jsonb_build_array('Scripts', (select count(*) from public.roarwriter_scripts)), jsonb_build_array('Shared', (select count(*) from public.roarwriter_shares))),
    'roarfxmask', jsonb_build_array(jsonb_build_array('People', (select count(distinct owner) from public.roarmask_masks)), jsonb_build_array('Masks', (select count(*) from public.roarmask_masks)), jsonb_build_array('Devices', (select count(*) from public.roarmask_devices))),
    'roarmail', jsonb_build_array(
      jsonb_build_array('Computers', (select count(*) from public.roarmail_devices)),
      jsonb_build_array('Seen in 7 days', (select count(*) from public.roarmail_devices where last_seen > now() - interval '7 days')),
      jsonb_build_array('Mailboxes', (select count(*) from public.roarmail_cloud))),
    'account', jsonb_build_array(
      jsonb_build_array('Accounts', (select count(*) from auth.users where coalesce(email, '') not like '%@roarme.invalid')),
      jsonb_build_array('Signed in, 30 days', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days')))),
    'versions', jsonb_build_object('roarmail', (select coalesce(jsonb_agg(jsonb_build_array(v, n) order by n desc), '[]'::jsonb) from (select coalesce(version, '?') || case platform when 'darwin' then ', Mac' when 'win32' then ', Windows' else '' end v, count(*) n from public.roarmail_devices group by 1) x)),
    'before', (select coalesce(jsonb_agg(jsonb_build_array(extract(epoch from at)::bigint, left(md5('studio' || visitor), 10), page, ref, lang, country, device) order by at), '[]'::jsonb) from public.roar_site_visits where at < '2026-12-28T03:00:00Z'));
end $$;
revoke all on function public.studio_app_events(timestamptz, timestamptz), public.studio_app_now() from public, anon;
grant execute on function public.studio_app_events(timestamptz, timestamptz), public.studio_app_now() to authenticated;
