-- A link that puts someone in a group (Alex, 28 Dec 2026: number 28 of https://claude.ai/artifact/GACdLxfBqvVG8SPSUPtje9,
-- "with just a name, and Gmail, and Apple"). Safe to run again. Run after live-direct.sql, group-ends.sql and capsule-face.sql.
-- The page is roarme.app/g/?c=CODE (landing/g). Whoever has RoarMe joins as they are; anyone else types a name and is in as a
-- guest: a real account with no email of its own (guest-…@roarme.invalid), made by the Edge Function roar-guest, that sees
-- only the groups whose link it was given. A guest becomes a full account in roar-guest too (email and code) or by signing in
-- with Google or Apple, and then its messages move over (roar_guest_move).

create table if not exists public.roar_room_links (
  room_id uuid primary key references public.roar_rooms(id) on delete cascade,
  code text not null unique,
  made_by uuid references auth.users(id) on delete set null,
  made_at timestamptz not null default now(),
  until timestamptz,                       -- null: as long as the group is there
  approve boolean not null default false,
  joined integer not null default 0
);
create table if not exists public.roar_guests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  rooms uuid[] not null default '{}',      -- every group whose link it used: only their people see it
  ip text,                                 -- a hash, for the limits; emptied after a day
  mail text,                               -- the address a code was sent to, while it becomes a full account
  mails integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists roar_guests_at on public.roar_guests (created_at desc);
create table if not exists public.roar_link_waits (
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  no boolean not null default false,       -- refused, or taken out of the group: the link does not let them in again
  primary key (room_id, user_id)
);
create index if not exists roar_link_waits_user on public.roar_link_waits (user_id);
alter table public.roar_room_links enable row level security;
alter table public.roar_guests enable row level security;
alter table public.roar_link_waits enable row level security;
revoke all on public.roar_room_links, public.roar_guests, public.roar_link_waits from public, anon, authenticated;
grant all on public.roar_room_links, public.roar_guests, public.roar_link_waits to service_role;

create or replace function public.roar_is_guest(u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from roar_guests where user_id = u)
$$;
-- may I see this guest: only who is in a group it came to
create or replace function public.roar_guest_seen(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select g = auth.uid() or exists (select 1 from roar_guests x join roar_members m on m.room_id = any (x.rooms) where x.user_id = g and m.user_id = auth.uid())
$$;
revoke all on function public.roar_is_guest(uuid), public.roar_guest_seen(uuid) from public, anon;
grant execute on function public.roar_is_guest(uuid), public.roar_guest_seen(uuid) to authenticated, service_role;

-- the people everyone reads: a guest sees only who shares a group with it, and is seen only there. `guest` is new, last.
create or replace view public.roar_people with (security_barrier = true) as
 SELECT id,
    username,
    display_name,
    bio,
    name_color,
    created_at,
        CASE
            WHEN ((id <> auth.uid()) AND (presence = 'invisible'::text)) THEN NULL::timestamp with time zone
            WHEN roar_can_see(id, (privacy ->> 'last_seen'::text)) THEN last_seen
            ELSE NULL::timestamp with time zone
        END AS last_seen,
        CASE
            WHEN roar_can_see(id, (privacy ->> 'photo'::text)) THEN avatar_url
            ELSE ''::text
        END AS avatar_url,
        CASE
            WHEN (id = auth.uid()) THEN privacy
            ELSE '{}'::jsonb
        END AS privacy,
        CASE
            WHEN (id = auth.uid()) THEN presence
            WHEN (presence = 'invisible'::text) THEN 'offline'::text
            ELSE presence
        END AS presence,
        CASE
            WHEN ((status_until IS NULL) OR (status_until > now())) THEN status_emoji
            ELSE ''::text
        END AS status_emoji,
        CASE
            WHEN ((status_until IS NULL) OR (status_until > now())) THEN status_text
            ELSE ''::text
        END AS status_text,
        CASE
            WHEN ((status_until IS NULL) OR (status_until > now())) THEN status_until
            ELSE NULL::timestamp with time zone
        END AS status_until,
        CASE
            WHEN ((id = auth.uid()) OR ((birthday_vis = 'contacts'::text) AND roar_are_contacts(id, auth.uid()))) THEN birth_day
            ELSE NULL::smallint
        END AS birth_day,
        CASE
            WHEN ((id = auth.uid()) OR ((birthday_vis = 'contacts'::text) AND roar_are_contacts(id, auth.uid()))) THEN birth_month
            ELSE NULL::smallint
        END AS birth_month,
        CASE
            WHEN (id = auth.uid()) THEN birth_year
            ELSE NULL::smallint
        END AS birth_year,
        CASE
            WHEN (id = auth.uid()) THEN birthday_vis
            ELSE ''::text
        END AS birthday_vis,
        CASE
            WHEN roar_can_see(id, COALESCE((privacy ->> 'battery'::text), 'nobody'::text)) THEN battery_level
            ELSE NULL::smallint
        END AS battery_level,
        CASE
            WHEN roar_can_see(id, COALESCE((privacy ->> 'battery'::text), 'nobody'::text)) THEN battery_charging
            ELSE NULL::boolean
        END AS battery_charging,
        CASE
            WHEN roar_can_see(id, COALESCE((privacy ->> 'battery'::text), 'nobody'::text)) THEN battery_at
            ELSE NULL::timestamp with time zone
        END AS battery_at,
    (EXISTS ( SELECT 1 FROM roar_guests g WHERE g.user_id = p.id)) AS guest
   FROM roar_profiles p
  WHERE (CASE WHEN (EXISTS ( SELECT 1 FROM roar_guests g WHERE g.user_id = p.id)) THEN roar_guest_seen(id) ELSE true END)
    AND (NOT (SELECT roar_is_guest()) OR id = auth.uid() OR roar_shares_room(id));
revoke insert, update, delete, truncate, references, trigger on public.roar_people from authenticated, anon, public;
grant select on public.roar_people to authenticated;

-- What a guest may not do, held where the rows are made, so no function goes round it: start a chat or a group, bring others
-- in, ring someone, or be put in a group by anything but a link.
create or replace function public.roar_guest_room() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and roar_is_guest(auth.uid()) then raise exception 'You are here as a guest. Keep your place first.'; end if;
  return new;
end $$;
create or replace function public.roar_guest_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('roar.link', true), '') = '1' then return new; end if;
  if roar_is_guest(new.user_id) then raise exception 'A guest comes in only with a group''s link.'; end if;
  if auth.uid() is not null and roar_is_guest(auth.uid()) then raise exception 'You are here as a guest. Keep your place first.'; end if;
  -- an admin put back someone taken out: the link works for them again
  delete from roar_link_waits where room_id = new.room_id and user_id = new.user_id;
  return new;
end $$;
create or replace function public.roar_guest_call() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if roar_is_guest(new.caller) or roar_is_guest(new.callee) then raise exception 'A guest can only talk in the group.'; end if;
  return new;
end $$;
revoke all on function public.roar_guest_room(), public.roar_guest_member(), public.roar_guest_call() from public, anon, authenticated;
create or replace trigger roar_guest_room before insert on public.roar_rooms for each row execute function public.roar_guest_room();
create or replace trigger roar_guest_member before insert on public.roar_members for each row execute function public.roar_guest_member();
create or replace trigger roar_guest_call before insert on public.roar_calls for each row execute function public.roar_guest_call();
-- nor look for people by the phone's contacts
create or replace trigger roar_guest_contacts before insert on public.roar_contact_lookups for each row execute function public.roar_guest_room();

-- a guest finds no chat with the RoarMe team waiting: it sees one group. It comes when it becomes a full account.
create or replace function public.roar_welcome_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_guest(new.id) then perform roar_welcome(new.id); end if;
  return new;
end $$;
revoke all on function public.roar_welcome_new() from public, anon, authenticated;

create or replace function public.roar_link_code() returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', 1 + (get_byte(b, i) % 56), 1), '')
  from (select gen_random_bytes(12) b) x, generate_series(0, 11) i
$$;
revoke all on function public.roar_link_code() from public, anon, authenticated;

-- the group's link, for its admins. fresh: a new one, and the old stops.
create or replace function public.roar_link_of(r uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', l.code, 'until', l.until, 'approve', l.approve, 'joined', l.joined, 'ends_at', g.ends_at,
    'waits', coalesce((select jsonb_agg(jsonb_build_object('id', w.user_id, 'name', coalesce(nullif(p.display_name, ''), p.username), 'guest', roar_is_guest(w.user_id)) order by w.at)
      from roar_link_waits w join roar_profiles p on p.id = w.user_id where w.room_id = r and not w.no), '[]'::jsonb))
  from roar_room_links l join roar_rooms g on g.id = l.room_id where l.room_id = r
$$;
revoke all on function public.roar_link_of(uuid) from public, anon, authenticated;

create or replace function public.roar_link_make(r uuid, fresh boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g record;
begin
  select * into g from roar_rooms where id = r and kind = 'group';
  if not found or not roar_is_admin(r) or exists (select 1 from roar_pro_projects where room_id = r) then raise exception 'not allowed'; end if;
  insert into roar_room_links (room_id, code, made_by, until)
    values (r, roar_link_code(), auth.uid(), case when g.ends_at is null then now() + interval '7 days' end)
  on conflict (room_id) do nothing;
  if fresh or exists (select 1 from roar_room_links where room_id = r and until < now()) then
    update roar_room_links set code = roar_link_code(), made_by = auth.uid(), made_at = now(), joined = 0,
      until = case when g.ends_at is null then now() + interval '7 days' end where room_id = r;
  end if;
  return roar_link_of(r);
end $$;
-- days: how long it works from now, null as long as the group is there
create or replace function public.roar_link_set(r uuid, days integer, ask boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_admin(r) then raise exception 'not allowed'; end if;
  if days is not null and (days < 1 or days > 365) then raise exception 'not allowed'; end if;
  update roar_room_links set until = case when days is null then null else now() + make_interval(days => days) end, approve = coalesce(ask, false) where room_id = r;
  return roar_link_of(r);
end $$;
create or replace function public.roar_link_approve(r uuid, ask boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_admin(r) then raise exception 'not allowed'; end if;
  update roar_room_links set approve = coalesce(ask, false) where room_id = r;
  return roar_link_of(r);
end $$;

-- what the page shows before anyone joins: the name, the picture, how many, who invites. Never the people or the messages.
create or replace function public.roar_link_see(c text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', g.title, 'pic', g.avatar_url, 'ends_at', g.ends_at, 'approve', l.approve,
    'people', (select count(*) from roar_members m where m.room_id = g.id),
    'by', (select coalesce(nullif(p.display_name, ''), p.username) from roar_profiles p where p.id = l.made_by),
    'closed', coalesce((roar_conf()->>'signup')::boolean, true) = false,
    'room', case when auth.uid() is not null and roar_is_member(g.id) then g.id end)
  from roar_room_links l join roar_rooms g on g.id = l.room_id
  where l.code = c and (l.until is null or l.until > now()) and (g.ends_at is null or g.ends_at > now())
$$;

-- puts u in, or among those who wait for an admin's yes. Only the functions below call it.
create or replace function public.roar_link_enter(c text, u uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l record; a uuid; was record;
begin
  select x.* into l from roar_room_links x join roar_rooms g on g.id = x.room_id
    where x.code = c and (x.until is null or x.until > now()) and (g.ends_at is null or g.ends_at > now()) for update of x;
  if not found then raise exception 'This link no longer works. Ask for a new one.'; end if;
  if exists (select 1 from roar_members where room_id = l.room_id and user_id = u) then return jsonb_build_object('room', l.room_id); end if;
  select * into was from roar_link_waits where room_id = l.room_id and user_id = u;
  if was.no then raise exception 'You cannot join this group with a link.'; end if;
  update roar_guests set rooms = array_append(rooms, l.room_id) where user_id = u and not (l.room_id = any (rooms));
  perform set_config('roar.link', '1', true);
  if l.approve then
    if was.user_id is null then
      insert into roar_link_waits (room_id, user_id) values (l.room_id, u);
      for a in select user_id from roar_members where room_id = l.room_id and role = 'admin' loop
        insert into roar_messages (room_id, user_id, kind, body, only_for) values (l.room_id, u, 'system', 'asks to join with the link', a);
      end loop;
    end if;
    perform set_config('roar.link', '', true);
    return jsonb_build_object('room', l.room_id, 'wait', true);
  end if;
  delete from roar_link_waits where room_id = l.room_id and user_id = u;
  insert into roar_members (room_id, user_id) values (l.room_id, u);
  perform set_config('roar.link', '', true);
  update roar_room_links set joined = joined + 1 where room_id = l.room_id;
  insert into roar_messages (room_id, user_id, kind, body) values (l.room_id, u, 'system', 'joined with the link');
  return jsonb_build_object('room', l.room_id);
end $$;
revoke all on function public.roar_link_enter(text, uuid) from public, anon, authenticated;

-- someone signed in (or a guest already in another group) joins as they are
create or replace function public.roar_link_join(c text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not roar_aal_ok() or not exists (select 1 from roar_profiles where id = auth.uid())
    or exists (select 1 from roar_suspended where user_id = auth.uid()) then raise exception 'not allowed'; end if;
  return roar_link_enter(c, auth.uid());
end $$;
-- the admins' answer to who waits
create or replace function public.roar_link_answer(r uuid, person uuid, yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_admin(r) then raise exception 'not allowed'; end if;
  if not exists (select 1 from roar_link_waits where room_id = r and user_id = person and not no) then return roar_link_of(r); end if;
  if yes then
    delete from roar_link_waits where room_id = r and user_id = person;
    perform set_config('roar.link', '1', true);
    insert into roar_members (room_id, user_id) values (r, person) on conflict do nothing;
    perform set_config('roar.link', '', true);
    update roar_room_links set joined = joined + 1 where room_id = r;
    insert into roar_messages (room_id, user_id, kind, body) values (r, person, 'system', 'joined with the link');
  else
    update roar_link_waits set no = true where room_id = r and user_id = person;
  end if;
  return roar_link_of(r);
end $$;
-- what a person who waits is waiting for
create or replace function public.roar_link_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('room', g.id, 'title', g.title, 'pic', g.avatar_url)), '[]'::jsonb)
  from roar_link_waits w join roar_rooms g on g.id = w.room_id where w.user_id = auth.uid() and not w.no
$$;

-- taken out by an admin: the same link does not bring them back
create or replace function public.roar_remove_member(r uuid, person uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if person = auth.uid() or not exists (select 1 from roar_rooms where id = r and kind = 'group') or not roar_is_admin(r) then raise exception 'not allowed'; end if;
  delete from roar_members where room_id = r and user_id = person;
  if found and exists (select 1 from roar_room_links where room_id = r) then
    insert into roar_link_waits (room_id, user_id, no) values (r, person, true) on conflict (room_id, user_id) do update set no = true;
  end if;
end $$;

-- a free @username out of a name
create or replace function public.roar_free_username(n text) returns text
language plpgsql security definer set search_path = public as $$
declare b text := lower(coalesce(n, '')); t text;
begin
  b := replace(replace(replace(replace(replace(replace(replace(b, 'θ', 'th'), 'χ', 'ch'), 'ψ', 'ps'), 'ж', 'zh'), 'ч', 'ch'), 'ш', 'sh'), 'ю', 'yu');
  b := translate(b, 'αβγδεζηικλμνξοπρσςτυφωάέήίόύώϊϋΐΰабвгдеёзийклмнопрстуфхцыэяäöüß', 'avgdeziiklmnxoprsstyfoaeiioyoiyiyabvgdeeziiklmnoprstufhcyeaaous');
  b := left(trim(both '_' from regexp_replace(b, '[^a-z0-9]+', '_', 'g')), 24);
  if length(b) < 3 then b := 'roar'; t := 'roar_' || (1000 + floor(random() * 899000))::int; else t := b; end if;
  while exists (select 1 from roar_profiles where username = t) loop t := b || '_' || (1000 + floor(random() * 899000))::int; end loop;
  return t;
end $$;
revoke all on function public.roar_free_username(text) from public, anon, authenticated;

-- who came by a link and signed in with Google or Apple goes straight in, without the two first-time steps (they can change both)
create or replace function public.roar_link_profile(nm text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); e text;
begin
  if u is null then raise exception 'not allowed'; end if;
  if exists (select 1 from roar_profiles where id = u) then return; end if;
  select split_part(email, '@', 1) into e from auth.users where id = u;
  insert into roar_profiles (id, username, display_name) values (u, roar_free_username(coalesce(nullif(trim(nm), ''), e)), left(trim(coalesce(nm, '')), 64));
end $$;

-- For the Edge Function alone ---------------------------------------------------------------------------------------------

-- may one more guest come in by this link, from this place: '' or why not
create or replace function public.roar_guest_may(c text, iph text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when roar_link_see(c) is null then 'This link no longer works. Ask for a new one.'
    when coalesce((roar_conf()->>'signup')::boolean, true) = false then 'RoarMe is not taking new people right now. Try again another day.'
    when (select count(*) from roar_guests where ip = iph and created_at > now() - interval '1 hour') >= 120
      or (select count(*) from roar_guests g join roar_room_links l on l.room_id = any (g.rooms) where l.code = c and g.created_at > now() - interval '1 day') >= 500
      or (select count(*) from roar_guests where created_at > now() - interval '1 hour') >= 3000 then 'Too many people came in at once. Try again in a while.'
    else '' end
$$;
create or replace function public.roar_guest_in(u uuid, nm text, c text, iph text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(nm), '') = '' then raise exception 'Write your name.'; end if;
  insert into roar_guests (user_id, ip) values (u, iph);
  insert into roar_profiles (id, username, display_name) values (u, 'guest_' || substr(replace(u::text, '-', ''), 1, 10), left(trim(nm), 40));
  return roar_link_enter(c, u);
end $$;
-- the address a code goes to; at most 5 in a guest's life
create or replace function public.roar_guest_mail(u uuid, m text) returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if not exists (select 1 from roar_guests where user_id = u and mails < 5) then raise exception 'not allowed'; end if;
  n := roar_code_make(u);
  if n is not null then update roar_guests set mail = lower(trim(m)), mails = mails + 1 where user_id = u; end if;
  return n;
end $$;
-- the code typed: {mail, other} where other is the account that already has this address
create or replace function public.roar_guest_code(u uuid, n text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c record; m text;
begin
  update roar_codes set tries = tries + 1 where user_id = u and tries < 5 and made_at > now() - interval '10 minutes' returning * into c;
  if c.user_id is null or c.hash <> crypt(coalesce(n, ''), c.hash) then return null; end if;
  select mail into m from roar_guests where user_id = u;
  if m is null then return null; end if;
  return jsonb_build_object('mail', m, 'other', (select id from auth.users where lower(email) = m and id <> u limit 1));
end $$;
-- a guest is a full account from now on
create or replace function public.roar_guest_done(u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  delete from roar_codes where user_id = u;
  delete from roar_guests where user_id = u;
  if not found then return; end if;
  select display_name into n from roar_profiles where id = u;
  update roar_profiles set username = roar_free_username(n) where id = u and username like 'guest\_%';
  perform roar_welcome(u);
end $$;
-- everything a guest did goes to the account of the same person, and the guest is gone
create or replace function public.roar_guest_move(g uuid, t uuid) returns void
language plpgsql security definer set search_path = public as $$
declare rs uuid[];
begin
  if g = t or not exists (select 1 from roar_guests where user_id = g) or not exists (select 1 from roar_profiles where id = t) or roar_is_guest(t) then raise exception 'not allowed'; end if;
  select coalesce(array_agg(room_id), '{}') into rs from roar_members where user_id = g;
  perform set_config('roar.link', '1', true);
  create temp table if not exists roar_gm on commit drop as select * from roar_members with no data;
  delete from roar_gm where true;
  insert into roar_gm select * from roar_members where user_id = g;
  delete from roar_members where user_id = g;
  insert into roar_members (room_id, user_id, joined_at, last_read_at, muted, muted_until, history_from, cur_channel)
    select room_id, t, joined_at, last_read_at, muted, muted_until, history_from, cur_channel from roar_gm on conflict do nothing;
  perform set_config('roar.link', '', true);
  insert into roar_link_waits (room_id, user_id, at, no) select room_id, t, at, no from roar_link_waits where user_id = g
    and not exists (select 1 from roar_members m where m.room_id = roar_link_waits.room_id and m.user_id = t) on conflict do nothing;
  update roar_messages set user_id = t where user_id = g;
  update roar_messages set only_for = t where only_for = g;
  delete from roar_reactions a where a.user_id = g and exists (select 1 from roar_reactions b where b.message_id = a.message_id and b.user_id = t);
  update roar_reactions set user_id = t where user_id = g;
  update roar_polls set created_by = t where created_by = g;
  delete from roar_poll_votes a where a.user_id = g and exists (select 1 from roar_poll_votes b where b.message_id = a.message_id and b.user_id = t);
  update roar_poll_votes set user_id = t where user_id = g;
  update roar_roaries set user_id = t where user_id = g;
  update roar_capsules set user_id = t where user_id = g;
  update roar_pins set pinned_by = t where pinned_by = g;
  update roar_scheduled set user_id = t where user_id = g;
  delete from auth.users where id = g;
end $$;
-- guests whose groups are all gone, or who never got in, leave no trace; the hashes of places last a day
create or replace function public.roar_guests_tick() returns void
language plpgsql security definer set search_path = public as $$
begin
  update roar_guests set ip = null where ip is not null and created_at < now() - interval '1 day';
  delete from auth.users u using roar_guests g where g.user_id = u.id and g.created_at < now() - interval '1 hour'
    and not exists (select 1 from roar_rooms r where r.id = any (g.rooms))
    and u.email like 'guest-%@roarme.invalid';
end $$;

revoke all on function public.roar_link_make(uuid, boolean), public.roar_link_set(uuid, integer, boolean), public.roar_link_approve(uuid, boolean), public.roar_link_see(text),
  public.roar_link_join(text), public.roar_link_answer(uuid, uuid, boolean), public.roar_link_mine(), public.roar_link_profile(text), public.roar_remove_member(uuid, uuid),
  public.roar_guest_may(text, text), public.roar_guest_in(uuid, text, text, text), public.roar_guest_mail(uuid, text), public.roar_guest_code(uuid, text),
  public.roar_guest_done(uuid), public.roar_guest_move(uuid, uuid), public.roar_guests_tick() from public, anon, authenticated;
grant execute on function public.roar_link_make(uuid, boolean), public.roar_link_set(uuid, integer, boolean), public.roar_link_approve(uuid, boolean),
  public.roar_link_join(text), public.roar_link_answer(uuid, uuid, boolean), public.roar_link_mine(), public.roar_link_profile(text), public.roar_remove_member(uuid, uuid) to authenticated;
grant execute on function public.roar_link_see(text) to anon, authenticated;
grant execute on function public.roar_guest_may(text, text), public.roar_guest_in(uuid, text, text, text), public.roar_guest_mail(uuid, text), public.roar_guest_code(uuid, text),
  public.roar_guest_done(uuid), public.roar_guest_move(uuid, uuid) to service_role;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('roar-guests') where exists (select 1 from cron.job where jobname = 'roar-guests');
    perform cron.schedule('roar-guests', '17 * * * *', $c$select public.roar_guests_tick()$c$);
  end if;
end $$;
