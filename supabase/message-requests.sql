-- Messages from people one does not know come as a request, and nobody can flood (Alex, 22 Dec 2026). Safe to run again.
-- 1. roar_members.request: true on the side of who has not accepted yet. A chat someone I do not know opens with me
--    starts so; it goes false when I accept, or when I write there. While it is on: no notification, no count, no call,
--    and the two are not "contacts" for the privacy settings (before this, anyone became a contact by opening a chat).
alter table public.roar_members add column if not exists request boolean not null default false;
create index if not exists roar_members_request on public.roar_members (user_id) where request;

-- does p know q: saved in the contacts, in the address book, in a group with them, or an official account
create or replace function public.roar_knows(p uuid, q uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from roar_contacts where owner = p and person = q)
    or exists (select 1 from roar_book where owner = p and person = q)
    or exists (select 1 from roar_official where user_id = q)
    or exists (select 1 from roar_members a join roar_members b on b.room_id = a.room_id and b.user_id = q join roar_rooms r on r.id = a.room_id and r.kind = 'group' where a.user_id = p)
$$;
revoke all on function public.roar_knows(uuid, uuid) from public, anon, authenticated;

create or replace function public.roar_open_direct(other uuid) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); k text; r uuid;
begin
  if me is null or other is null or other = me then raise exception 'not allowed'; end if;
  if not exists (select 1 from roar_profiles where id = other) then raise exception 'no such person'; end if;
  k := least(me::text, other::text) || ':' || greatest(me::text, other::text);
  select id into r from roar_rooms where direct_key = k;
  if r is null then
    if roar_blocked_between(me, other) then raise exception 'You cannot message this person.'; end if;
    -- at most 30 new people a day
    if (select count(*) from roar_rooms where kind = 'direct' and created_by = me and created_at > now() - interval '1 day') >= 30 then
      raise exception 'Too many new chats today. Try again tomorrow.';
    end if;
    insert into roar_rooms (kind, direct_key, created_by) values ('direct', k, me) returning id into r;
    insert into roar_members (room_id, user_id, role, request) values (r, me, 'admin', false), (r, other, 'admin', not roar_knows(other, me)) on conflict do nothing;
  end if;
  return r;
end $$;

create or replace function public.roar_accept_request(r uuid) returns void
language sql security definer set search_path to 'public' as $$
  update roar_members set request = false where room_id = r and user_id = auth.uid() and request
$$;
revoke all on function public.roar_accept_request(uuid) from public, anon;
grant execute on function public.roar_accept_request(uuid) to authenticated;

create or replace function public.roar_are_contacts(a uuid, b uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select auth.uid() is not null and auth.uid() in (a, b)
    and exists (select 1 from roar_rooms r where r.kind = 'direct' and r.direct_key = least(a::text, b::text) || ':' || greatest(a::text, b::text)
      and not exists (select 1 from roar_members m where m.room_id = r.id and m.request))
$$;

create or replace function public.roar_may_call(person uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select person is not null and person <> auth.uid() and not roar_blocked_between(auth.uid(), person)
    and not exists (select 1 from roar_rooms r join roar_members m on m.room_id = r.id and m.user_id = person and m.request
      where r.direct_key = least(auth.uid()::text, person::text) || ':' || greatest(auth.uid()::text, person::text))
    and coalesce((select case coalesce(privacy->>'calls', 'everybody') when 'nobody' then false when 'contacts' then roar_are_contacts(person, auth.uid()) else true end from roar_profiles where id = person), false)
$$;

-- 2. how fast one may write: 40 in 10 seconds, 150 in a minute, 3,000 in a day (the busiest minute so far had 10).
--    What the server writes itself (auto-reply, scheduled, reminders, imports) is not counted against anyone.
create index if not exists roar_messages_user_at on public.roar_messages (user_id, created_at desc);
drop index if exists public.roar_messages_user;
create or replace function public.roar_message_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare n10 integer; n60 integer;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() or roar_importing() or coalesce(new.file, '{}'::jsonb) ?| array['auto', 'scheduled'] then return new; end if;
  select count(*) filter (where created_at > now() - interval '10 seconds'), count(*) into n10, n60
    from roar_messages where user_id = new.user_id and created_at > now() - interval '1 minute';
  if n10 >= 40 or n60 >= 150 or (n60 >= 20 and (select count(*) from roar_messages where user_id = new.user_id and created_at > now() - interval '1 day') >= 3000) then
    raise exception 'You are sending too fast. Wait a moment.';
  end if;
  -- writing in a chat is accepting it
  update roar_members set request = false where room_id = new.room_id and user_id = new.user_id and request;
  return new;
end $$;
revoke all on function public.roar_message_limit() from public, anon, authenticated;
drop trigger if exists roar_message_limit on public.roar_messages;
create trigger roar_message_limit before insert on public.roar_messages for each row execute function public.roar_message_limit();

-- 3. a request is quiet: no notification and no count until it is accepted
create or replace function public.roar_push_targets(msg uuid)
returns table(endpoint text, p256dh text, auth text, preview boolean, user_id uuid, unread integer, mention boolean)
language sql stable security definer set search_path to 'public' as $$
  with m as (select * from roar_messages where id = msg and kind <> 'system' and user_id is not null),
  men as (select public.roar_mentioned(m.room_id, m.body, m.user_id) as uid from m where m.body like '%@%')
  select s.endpoint, s.p256dh, s.auth, s.preview, s.user_id,
    (select count(*)::int from roar_members mm join roar_messages x on x.room_id = mm.room_id
       where mm.user_id = s.user_id and not mm.request and (not mm.muted or mm.muted_until < now()) and x.created_at > mm.last_read_at
         and x.user_id is distinct from s.user_id and x.kind <> 'system' and x.deleted_at is null
         and (x.only_for is null or x.only_for = s.user_id) and roar_sees(s.user_id, x.room_id, x.channel)
         and not roar_proj_paused(mm.room_id)),
    mem.user_id in (select uid from men)
  from m
  join roar_members mem on mem.room_id = m.room_id and mem.user_id <> m.user_id and not mem.request
  join roar_push_subs s on s.user_id = mem.user_id
  left join roar_profiles p on p.id = mem.user_id
  where (not mem.muted or mem.muted_until < now() or mem.user_id in (select uid from men))
    and (p.active_until is null or p.active_until < now())
    and not exists (select 1 from roar_blocks b where b.blocker = mem.user_id and b.blocked = m.user_id)
    and roar_sees(mem.user_id, m.room_id, m.channel)
    and (m.only_for is null or m.only_for = mem.user_id)
    and not roar_proj_paused(m.room_id)
$$;
create or replace function public.roar_badge_counts(ids uuid[]) returns table(user_id uuid, n integer)
language sql stable security definer set search_path to 'public' as $$
  select m.user_id, least(count(x.id), 9999)::int
  from roar_members m
  join roar_messages x on x.room_id = m.room_id and x.created_at > m.last_read_at
    and x.user_id is distinct from m.user_id and x.deleted_at is null and x.kind <> 'system'
    and (x.only_for is null or x.only_for = m.user_id)
  where m.user_id = any(ids)
    and not m.request
    and not coalesce(m.archived, false)
    and not (coalesce(m.muted, false) and (m.muted_until is null or m.muted_until > now()))
    and roar_sees(m.user_id, x.room_id, x.channel)
    and not roar_proj_paused(m.room_id)
  group by m.user_id
$$;

-- the chat list says which chats are requests (list-in-one.sql's function with one more key)
create or replace function public.roar_list() returns jsonb
language sql stable security invoker set search_path to 'public' as $$
  with l as materialized (select x.*, x.ordinality as n from public.roar_my_rooms() with ordinality x)
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(to_jsonb(l) - 'n' - 'ordinality' order by l.n) from l), '[]'::jsonb),
    'pins', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'pinned_message_id', r.pinned_message_id, 'auto_delete_hours', r.auto_delete_hours))
      from public.roar_rooms r where r.id in (select room_id from l)), '[]'::jsonb),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'room_id', o.room_id, 'name', o.name, 'user_ids', o.user_ids) order by o.name)
      from public.roar_roles o where o.room_id in (select room_id from l)), '[]'::jsonb),
    'mentions', coalesce((select jsonb_agg(to_jsonb(m)) from public.roar_my_mentions() m), '[]'::jsonb),
    'seen', coalesce((select jsonb_agg(s) from public.roar_my_seen() s), '[]'::jsonb),
    'paused', coalesce((select jsonb_agg(p) from public.roar_paused_rooms() p), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(m.room_id) from public.roar_members m where m.user_id = auth.uid() and m.request), '[]'::jsonb),
    'drafts', coalesce((select jsonb_agg(jsonb_build_object('room_id', d.room_id, 'body', d.body)) from public.roar_drafts d), '[]'::jsonb))
$$;
