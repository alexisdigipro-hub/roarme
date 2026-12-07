-- More official accounts (Alex, 7 Dec 2026: "@cleopatra @santa @hermes, managed as @roarme, for marketing").
-- Every account in roar_official gets the blue mark and is answered from Settings > RoarMe Inbox, by an admin, from
-- their own login. @roarme stays THE RoarMe account (main): the welcome chat, "Talk to RoarMe" and the old calls with
-- no account given all mean it. Safe to run again.

alter table public.roar_official add column if not exists main boolean not null default false;
update public.roar_official set main = true
  where user_id = (select id from public.roar_profiles where username = 'roarme')
    and not exists (select 1 from public.roar_official where main);

-- the main account (it used to be "the first by id", which a new account could have taken)
create or replace function public.roar_official_id() returns uuid
language sql stable security definer set search_path = public as $$
  select user_id from roar_official order by main desc, user_id limit 1
$$;

-- the official account that is a member of this chat
create or replace function public.roar_official_in(r uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select m.user_id from roar_members m join roar_official o on o.user_id = m.user_id
  where m.room_id = r order by o.main desc limit 1
$$;

-- the accounts an admin answers for, with what each has not read
create or replace function public.roar_official_accounts()
returns table (user_id uuid, label text, main boolean, username text, display_name text, avatar_url text, unread int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  return query
    select o.user_id, o.label, o.main, p.username, p.display_name, p.avatar_url,
      (select count(*)::int from roar_members mo join roar_rooms r on r.id = mo.room_id and r.kind = 'direct'
         join roar_messages x on x.room_id = mo.room_id
         where mo.user_id = o.user_id and x.user_id <> o.user_id and x.deleted_at is null and x.kind <> 'system'
           and x.created_at > mo.last_read_at)
    from roar_official o join roar_profiles p on p.id = o.user_id
    order by o.main desc, p.display_name;
end $$;

drop function if exists public.roar_official_inbox();
drop function if exists public.roar_official_inbox(uuid);
create function public.roar_official_inbox(acc uuid default null)
returns table (room_id uuid, person uuid, username text, display_name text, avatar_url text,
  last_body text, last_kind text, last_from_them boolean, last_at timestamptz, unread int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare o uuid := coalesce(acc, roar_official_id());
begin
  if not roar_is_admin() or not exists (select 1 from roar_official where user_id = o) then raise exception 'not allowed'; end if;
  return query
    select r.id, p.id, p.username, p.display_name, p.avatar_url,
      lm.body, lm.kind, lm.user_id <> o, coalesce(lm.created_at, r.created_at),
      (select count(*)::int from roar_messages x where x.room_id = r.id and x.user_id <> o and x.deleted_at is null
         and x.kind <> 'system' and x.created_at > mo.last_read_at)
    from roar_rooms r
    join roar_members mo on mo.room_id = r.id and mo.user_id = o
    join roar_members mp on mp.room_id = r.id and mp.user_id <> o
    join roar_profiles p on p.id = mp.user_id
    left join lateral (select x.body, x.kind, x.user_id, x.created_at from roar_messages x
      where x.room_id = r.id and x.deleted_at is null and x.kind <> 'system' order by x.created_at desc limit 1) lm on true
    where r.kind = 'direct'
    order by coalesce(lm.created_at, r.created_at) desc;
end $$;

create or replace function public.roar_official_messages(r uuid, lim int default 300)
returns table (id uuid, user_id uuid, body text, kind text, file jsonb, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare o uuid := roar_official_in(r);
begin
  if not roar_is_admin() or o is null then raise exception 'not allowed'; end if;
  update roar_members set last_read_at = now() where room_id = r and user_id = o;
  return query
    select * from (select m.id, m.user_id, m.body, m.kind, m.file, m.created_at from roar_messages m
      where m.room_id = r and m.deleted_at is null order by m.created_at desc limit lim) z order by z.created_at;
end $$;

create or replace function public.roar_official_send(r uuid, body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare o uuid := roar_official_in(r); id uuid;
begin
  if not roar_is_admin() or o is null then raise exception 'not allowed'; end if;
  if body is null or length(trim(body)) = 0 or length(body) > 8000 then raise exception 'Write the answer'; end if;
  insert into roar_messages (room_id, user_id, kind, body) values (r, o, 'text', trim(body)) returning roar_messages.id into id;
  update roar_members set last_read_at = now() where room_id = r and user_id = o;
  return id;
end $$;

create or replace function public.roar_official_edit(m uuid, body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not roar_is_admin() then raise exception 'not allowed'; end if;
  if body is null or length(trim(body)) = 0 or length(body) > 8000 then raise exception 'Write the message'; end if;
  update roar_messages x set body = trim(roar_official_edit.body)
    where x.id = m and x.user_id in (select user_id from roar_official) and x.kind = 'text' and x.deleted_at is null;
  if not found then raise exception 'Only an official account''s own text messages can be corrected'; end if;
end $$;

-- an admin starts a chat as an official account (to send someone a message first)
create or replace function public.roar_official_open(acc uuid, person uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare k text; r uuid;
begin
  if not roar_is_admin() or not exists (select 1 from roar_official where user_id = acc) then raise exception 'not allowed'; end if;
  if person is null or person = acc or not exists (select 1 from roar_profiles where id = person) then raise exception 'No such person'; end if;
  k := least(acc::text, person::text) || ':' || greatest(acc::text, person::text);
  select id into r from roar_rooms where direct_key = k;
  if r is null then
    insert into roar_rooms (kind, direct_key, created_by) values ('direct', k, acc) returning id into r;
    insert into roar_members (room_id, user_id, role, last_read_at) values (r, acc, 'admin', now()), (r, person, 'admin', now() - interval '1 second')
      on conflict do nothing;
  end if;
  return r;
end $$;

revoke all on function public.roar_official_id(), public.roar_official_in(uuid), public.roar_official_accounts(),
  public.roar_official_inbox(uuid), public.roar_official_messages(uuid, int), public.roar_official_send(uuid, text),
  public.roar_official_edit(uuid, text), public.roar_official_open(uuid, uuid) from public, anon;
grant execute on function public.roar_official_id(), public.roar_official_accounts(),
  public.roar_official_inbox(uuid), public.roar_official_messages(uuid, int), public.roar_official_send(uuid, text),
  public.roar_official_edit(uuid, text), public.roar_official_open(uuid, uuid) to authenticated;

-- the three accounts (no password: nobody signs in to them, the admins answer for them)
do $$
declare a record; u uuid;
begin
  for a in select * from (values
    ('cleopatra', 'Cleopatra', 'cleopatra@roarme.invalid'),
    ('santa', 'Santa', 'santa@roarme.invalid'),
    ('hermes', 'Hermes', 'hermes@roarme.invalid')) v(un, dn, em)
  loop
    select id into u from roar_profiles where username = a.un;
    if u is null then
      select id into u from auth.users where email = a.em;
      if u is null then
        u := gen_random_uuid();
        insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
        values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', a.em, '', now(),
          '{"provider":"email","providers":["email"]}', '{"official":true}', now(), now());
        insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
        values (u::text, u, jsonb_build_object('sub', u::text, 'email', a.em), 'email', now(), now(), null);
      end if;
      insert into roar_profiles (id, username, display_name) values (u, a.un, a.dn) on conflict (id) do nothing;
    end if;
    insert into roar_official (user_id, label) values (u, a.dn) on conflict (user_id) do nothing;
  end loop;
end $$;
