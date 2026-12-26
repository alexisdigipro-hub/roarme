-- The Studio's files after Pro ends (Alex, 26 Dec 2026: 14 days, with an email). The function roarstudio looks every morning
-- (action ending-sweep): an email when Pro has ended, one more 3 days before, and then the files of the projects they own go,
-- with their notes; the projects themselves stay, empty. Paying again at any moment before that stops it. The 14 days
-- count from the first email, so nobody loses files without having been told. Only for who had Pro and lost it: never the
-- admins, never who never had Pro. Safe to run again.
create table if not exists public.roarstudio_ending (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ended_at timestamptz not null,   -- the `until` of roar_transfer_pro this is about
  delete_at timestamptz not null,
  mailed_at timestamptz not null default now(),
  warned_at timestamptz,
  gone_at timestamptz,
  trash jsonb                      -- files still to be taken off the storage: [[project, key], …]
);
alter table public.roarstudio_ending enable row level security;
revoke all on public.roarstudio_ending from anon, authenticated;
grant select (user_id, ended_at, delete_at, gone_at) on public.roarstudio_ending to authenticated;
drop policy if exists roarstudio_ending_own on public.roarstudio_ending;
create policy roarstudio_ending_own on public.roarstudio_ending for select to authenticated using (user_id = (select auth.uid()));

-- what there is to do now, and what is no longer to be done
create or replace function public.roarstudio_ending_due()
returns table (step text, user_id uuid, email text, name text, ended_at timestamptz, delete_at timestamptz, files bigint, bytes numeric, trash jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  -- Pro again (or for always), or an admin: forgotten, unless files already given up are still on the storage
  delete from public.roarstudio_ending e where e.trash is null and (
    exists (select 1 from public.roar_admins a where a.user_id = e.user_id)
    or not exists (select 1 from public.roar_transfer_pro p where p.user_id = e.user_id and p.until <= now() and p.until = e.ended_at));
  return query
  select case when e.trash is not null then 'trash' when e.user_id is null then 'first'
              when e.warned_at is null then 'warn' else 'clear' end,
    p.user_id, u.email::text, coalesce(nullif(r.display_name, ''), r.username, ''), p.until, e.delete_at, f.n, f.b, e.trash
  from public.roar_transfer_pro p
  join auth.users u on u.id = p.user_id
  left join public.roar_profiles r on r.id = p.user_id
  left join public.roarstudio_ending e on e.user_id = p.user_id
  cross join lateral (select count(*) n, coalesce(sum(v.size), 0) b from public.roarstudio_versions v
    join public.roarstudio_projects q on q.id = v.project_id where q.owner = p.user_id) f
  where e.trash is not null or (
    p.until <= now() and f.n > 0 and not exists (select 1 from public.roar_admins a where a.user_id = p.user_id)
    and (e.user_id is null or e.gone_at is null and (
      e.warned_at is null and e.delete_at <= now() + interval '3 days'
      or e.warned_at <= now() - interval '2 days' and e.delete_at <= now())));
end $$;

-- takes the files off the projects and gives their keys back; looks once more that Pro has really ended
create or replace function public.roarstudio_ending_clear(u uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.roarstudio_ending; t timestamptz; keys jsonb;
begin
  select until into t from public.roar_transfer_pro where user_id = u for update;
  select * into e from public.roarstudio_ending where user_id = u for update;
  if t is null or t > now() or e.user_id is null or e.ended_at <> t or e.gone_at is not null or e.delete_at > now()
    or e.warned_at is null or e.warned_at > now() - interval '2 days'
    or exists (select 1 from public.roar_admins a where a.user_id = u) then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_array(k.project_id, k.key)), '[]') into keys from (
    select v.project_id, v.file_key as key from public.roarstudio_versions v
    union all select s.project_id, s.file_key from public.roarstudio_stems s
    union all select s.project_id, s.file_key from public.roarstudio_stills s
    union all select c.project_id, c.voice from public.roarstudio_comments c where c.voice is not null
    union all select c.project_id, c.attach from public.roarstudio_comments c where c.attach is not null
  ) k join public.roarstudio_projects q on q.id = k.project_id where q.owner = u and k.key is not null;
  delete from public.roarstudio_tracks x using public.roarstudio_projects q where q.id = x.project_id and q.owner = u;
  update public.roarstudio_ending set gone_at = now(), trash = keys where user_id = u;
  return keys;
end $$;
revoke all on function public.roarstudio_ending_due(), public.roarstudio_ending_clear(uuid) from public, anon, authenticated;
grant execute on function public.roarstudio_ending_due(), public.roarstudio_ending_clear(uuid) to service_role;

create or replace function public.roarstudio_ending_tick() returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok uuid;
begin
  if auth.uid() is not null then raise exception 'not allowed'; end if;
  select hook_token into tok from roarstudio_conf where id = 1;
  perform net.http_post(
    url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roarstudio',
    body := jsonb_build_object('action', 'ending-sweep'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-roarstudio-hook', tok::text)
  );
end $$;
revoke all on function public.roarstudio_ending_tick() from public, anon, authenticated;
select cron.unschedule('roarstudio-ending') where exists (select 1 from cron.job where jobname = 'roarstudio-ending');
select cron.schedule('roarstudio-ending', '20 8 * * *', $$select public.roarstudio_ending_tick()$$);
