-- Roaries (Alex, 27 Dec 2026): a photo or a video taken with the chat's own button that each person opens once, for 15
-- seconds, and is gone. The message in roar_messages carries only '🧨 Roary' and file.roary { opened: [who] }: never what it
-- is. Where the file lies is kept here, in a table nobody reads; roar_roary_open gives it to a member of the chat, once.
-- The files have a bucket of their own (roar-roaries): it is not in the offsite backup (roar_offsite_todo names its
-- buckets), and roar-cleanup empties it within 15 minutes of the last person's look, or after 14 days unopened.
-- Safe to run again.

create table if not exists public.roar_roaries (
  message_id uuid primary key references public.roar_messages(id) on delete cascade,
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null unique,
  video boolean not null default false,
  flip boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.roar_roary_opens (
  message_id uuid not null references public.roar_roaries(message_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  asked_at timestamptz not null default now(),
  seen_at timestamptz,
  shot_at timestamptz,
  primary key (message_id, user_id)
);
create index if not exists roar_roaries_room on public.roar_roaries (room_id);
create index if not exists roar_roaries_user on public.roar_roaries (user_id);
create index if not exists roar_roary_opens_user on public.roar_roary_opens (user_id);
alter table public.roar_roaries enable row level security;
alter table public.roar_roary_opens enable row level security;
revoke all on public.roar_roaries, public.roar_roary_opens from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('roar-roaries', 'roar-roaries', false, 52428800, array['image/jpeg', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- the file comes down only for someone who has just asked to open it and has not seen it yet (2 minutes, so a lost
-- connection can try again), and for its sender as often as they like until the first one has opened it (Alex, 27 Dec 2026)
create or replace function public.roar_roary_read_ok(objname text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select roar_aal_ok() and exists (
    select 1 from roar_roaries r join roar_messages m on m.id = r.message_id
    where r.path = objname and r.done_at is null and m.deleted_at is null and roar_is_member(r.room_id)
      and case when r.user_id = auth.uid()
        then not exists (select 1 from roar_roary_opens o where o.message_id = r.message_id and o.seen_at is not null)
        else exists (select 1 from roar_roary_opens o where o.message_id = r.message_id and o.user_id = auth.uid()
          and o.seen_at is null and o.asked_at > now() - interval '2 minutes') end)
$$;
revoke all on function public.roar_roary_read_ok(text) from public, anon;
grant execute on function public.roar_roary_read_ok(text) to authenticated;
drop policy if exists roar_roaries_read on storage.objects;
create policy roar_roaries_read on storage.objects for select to authenticated
  using (bucket_id = 'roar-roaries' and public.roar_roary_read_ok(name));
-- <room>/<me>/<random>.jpg
drop policy if exists roar_roaries_write on storage.objects;
create policy roar_roaries_write on storage.objects for insert to authenticated
  with check (bucket_id = 'roar-roaries' and public.roar_aal_ok() and public.roar_file_ok(name)
    and split_part(name, '/', 2) = (select auth.uid())::text);

-- the sender says where the file is, once, right after the message
create or replace function public.roar_roary_put(msg uuid, p text, is_video boolean, flipped boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $$
declare m record;
begin
  select id, room_id, user_id, file into m from roar_messages where id = msg and deleted_at is null;
  if m.id is null or m.user_id is distinct from auth.uid() or not coalesce(m.file ? 'roary', false) then raise exception 'not your message'; end if;
  if split_part(p, '/', 1) <> m.room_id::text or split_part(p, '/', 2) <> auth.uid()::text then raise exception 'wrong place'; end if;
  insert into roar_roaries (message_id, room_id, user_id, path, video, flip)
  values (msg, m.room_id, m.user_id, p, coalesce(is_video, false), coalesce(flipped, false)) on conflict (message_id) do nothing;
end $$;

-- who may still open one: a member who sees the message, once; its sender, until the first of them has
create or replace function public.roar_roary_open(msg uuid)
returns table (path text, video boolean, flip boolean, why text) language plpgsql security definer set search_path to 'public' as $$
declare r record; m record; o record; me uuid := auth.uid();
begin
  select id, room_id, user_id, channel, only_for, created_at, deleted_at, file into m from roar_messages where id = msg;
  if m.id is null or m.deleted_at is not null or me is null or not roar_aal_ok() or not roar_is_member(m.room_id)
     or not roar_sees(me, m.room_id, m.channel) or not roar_hist_ok(me, m.room_id, m.created_at)
     or (m.only_for is not null and m.only_for <> me and m.user_id <> me) then
    return query select null::text, false, false, 'no'; return;
  end if;
  select * into r from roar_roaries where message_id = msg;
  if r.message_id is null then
    return query select null::text, false, false, case when m.created_at > now() - interval '1 minute' then 'wait' else 'gone' end; return;
  end if;
  if r.done_at is not null and m.user_id = me then return query select null::text, false, false, 'seen'; return; end if;
  if r.done_at is not null or r.created_at < now() - interval '14 days' then return query select null::text, false, false, 'gone'; return; end if;
  if m.user_id = me then
    if exists (select 1 from roar_roary_opens where message_id = msg and seen_at is not null) then return query select null::text, false, false, 'seen'; return; end if;
    return query select r.path, r.video, r.flip, 'ok'; return;
  end if;
  insert into roar_roary_opens (message_id, user_id) values (msg, me) on conflict do nothing;
  select * into o from roar_roary_opens where message_id = msg and user_id = me;
  if o.seen_at is not null or o.asked_at < now() - interval '2 minutes' then
    perform roar_roary_mark(msg, me);
    return query select null::text, false, false, 'opened'; return;
  end if;
  return query select r.path, r.video, r.flip, 'ok';
end $$;

-- one person's look is over (or began): written on the message, so every device shows Opened; the last one ends the file
create or replace function public.roar_roary_mark(msg uuid, who uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare r record;
begin
  update roar_roary_opens set seen_at = coalesce(seen_at, now()) where message_id = msg and user_id = who;
  if not found then return; end if;
  update roar_messages set file = jsonb_set(file, '{roary,opened}', coalesce(file->'roary'->'opened', '[]'::jsonb) || to_jsonb(who::text))
    where id = msg and file ? 'roary' and not coalesce(file->'roary'->'opened', '[]'::jsonb) ? who::text;
  select * into r from roar_roaries where message_id = msg for update;
  if r.done_at is null and not exists (
    select 1 from roar_members mm where mm.room_id = r.room_id and mm.user_id <> r.user_id
      and not exists (select 1 from roar_roary_opens o where o.message_id = msg and o.user_id = mm.user_id and o.seen_at is not null)) then
    update roar_roaries set done_at = now() where message_id = msg;
  end if;
end $$;

-- the picture is on the screen now: it does not open again
create or replace function public.roar_roary_seen(msg uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin perform roar_roary_mark(msg, auth.uid()); end $$;

revoke all on function public.roar_roary_put(uuid, text, boolean, boolean), public.roar_roary_open(uuid), public.roar_roary_mark(uuid, uuid),
  public.roar_roary_seen(uuid) from public, anon, authenticated;
grant execute on function public.roar_roary_put(uuid, text, boolean, boolean), public.roar_roary_open(uuid),
  public.roar_roary_seen(uuid) to authenticated;

-- the cleanup every 15 minutes (light-copy.sql's own words, with the Roaries added): one that everyone has opened, one
-- whose message is gone, one 14 days old; a file with no message at all after an hour, as with every other
create or replace function public.roar_orphan_files() returns table (bucket text, name text)
language sql stable security definer set search_path to 'public', 'storage' as $$
  (select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id = 'roar-roaries'
    and case when exists (select 1 from roar_roaries r where r.path = o.name)
      then exists (select 1 from roar_roaries r join roar_messages m on m.id = r.message_id where r.path = o.name
        and (r.done_at < now() - interval '2 minutes' or m.deleted_at is not null or r.created_at < now() - interval '14 days'))
      else o.created_at < now() - interval '1 hour' end
  limit 1000)
  union all
  (select o.bucket_id::text, o.name::text from storage.objects o
  where o.bucket_id in ('roar-files', 'roar-transfers')
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from roar_messages m
      where (m.file->>'path' = o.name or m.file->>'thumb' = o.name) and coalesce(m.file->>'bucket', 'roar-files') = o.bucket_id)
    -- a transfer's light copy and stills, until the transfer ends (compared as text: a date that is no date breaks nothing)
    and not (o.bucket_id = 'roar-files' and exists (select 1 from roar_messages m
      where (m.file ? 'light' or m.file ? 'roartransfer') and roar_light_in(m.file, o.name)
        and coalesce(m.file->>'expires', m.file->'roartransfer'->>'expires', '9') > to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS')))
    and not (o.bucket_id = 'roar-files' and split_part(o.name, '/', 2) like 'scout-%' and exists (
      select 1 from roar_pro_projects p where p.room_id::text = split_part(o.name, '/', 1) and strpos(p.scouts::text, o.name) > 0))
  limit 1000)
$$;
revoke execute on function public.roar_orphan_files() from public, anon, authenticated;
grant execute on function public.roar_orphan_files() to service_role;

-- the button's dynamite, for everyone at once and with no new build: 'puffy' (red vinyl) or 'chrome'
insert into public.roar_app_look (key, path) values ('roary', 'puffy') on conflict (key) do nothing;

-- Opened ones, and the line that tells of a screenshot, leave the chat by themselves (Alex, 27 Dec 2026: "these too should
-- be deleted on their own after 2 minutes, if someone has seen them"). A Roary goes 2 minutes after the last person who can
-- open it has; the line goes 2 minutes after the Roary's sender has read it. Deleted as any message is, so every open
-- RoarMe hears it, and roar-cleanup takes the rows after
create table if not exists public.roar_roary_shots (
  message_id uuid primary key references public.roar_messages(id) on delete cascade,
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  by_user uuid,
  owner uuid,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists roar_roary_shots_room on public.roar_roary_shots (room_id);
alter table public.roar_roary_shots enable row level security;
revoke all on public.roar_roary_shots from anon, authenticated;

-- a screenshot (or a screen recording) while it was open: one line in the chat, for both to see
create or replace function public.roar_roary_shot(msg uuid, rec boolean default false) returns void
language plpgsql security definer set search_path to 'public' as $$
declare m record; line record;
begin
  update roar_roary_opens set shot_at = now() where message_id = msg and user_id = auth.uid() and shot_at is null
    and seen_at > now() - interval '1 minute';
  if not found then return; end if;
  select room_id, channel, user_id into m from roar_messages where id = msg and deleted_at is null;
  if m.room_id is null or not roar_is_member(m.room_id) then return; end if;
  insert into roar_messages (room_id, user_id, kind, body, channel)
  values (m.room_id, auth.uid(), 'system', case when rec then 'recorded the screen on a Roary' else 'took a screenshot of a Roary' end, m.channel)
  returning id, created_at into line;
  insert into roar_roary_shots (message_id, room_id, by_user, owner, created_at) values (line.id, m.room_id, auth.uid(), m.user_id, line.created_at);
end $$;
revoke all on function public.roar_roary_shot(uuid, boolean) from public, anon;
grant execute on function public.roar_roary_shot(uuid, boolean) to authenticated;
-- the lines written before this table was
insert into public.roar_roary_shots (message_id, room_id, by_user, created_at)
select id, room_id, user_id, created_at from public.roar_messages
where kind = 'system' and body in ('took a screenshot of a Roary', 'recorded the screen on a Roary') and deleted_at is null
on conflict (message_id) do nothing;

create or replace function public.roar_roary_sweep() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  update roar_roary_shots s set seen_at = (select min(mm.last_read_at) from roar_members mm where mm.room_id = s.room_id
      and mm.user_id is distinct from s.by_user and mm.last_read_at >= s.created_at
      and (mm.user_id = s.owner or not exists (select 1 from roar_members o where o.room_id = s.room_id and o.user_id = s.owner)))
    where s.seen_at is null;
  update roar_messages m set deleted_at = now(), body = '' where m.deleted_at is null and m.id in (
    select r.message_id from roar_roaries r where r.done_at < now() - interval '2 minutes'
    union all select s.message_id from roar_roary_shots s where s.seen_at < now() - interval '2 minutes');
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.roar_roary_sweep() from public, anon, authenticated;
select cron.schedule('roar-roaries', '* * * * *', $c$select public.roar_roary_sweep()$c$);
