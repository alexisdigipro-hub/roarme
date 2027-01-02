-- Message Everyone in RoarMe Inbox (Alex, 2 Jan 2027: "one message to all, not one by one"). An admin writes once, as
-- an official account; everybody gets it as an ordinary message in their own chat with that account, and what they
-- answer comes to the inbox. Run after official-more.sql, suspend.sql, group-link.sql and scheduled.sql. Safe to run again.
--   Who: every person but the official accounts, the admins (they read RoarMe's chats in the inbox), guests, blocked
--        accounts, and whoever blocked that account. The list is made as Send is pressed.
--   How: 20 people every 10 seconds, by a job that stands only while something is going out, so the notifications
--        (one for each message, roar_push) never leave all together and nothing depends on the admin's phone.
--   Once: the app makes the send's id. The same id twice, or the same words again within a day, sends nothing more, and a
--        person's row goes in the same step as their message, so nobody gets it twice.
--   The message carries {"scheduled": true, "all": <send>}: 'scheduled' as every message that leaves by itself (no
--        auto-reply answers it, what the person wrote before stays unread), 'all' so the inbox knows it is no answer.

create table if not exists public.roar_broadcasts (
  id uuid primary key,
  acc uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 8000),
  made_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  total int not null default 0,
  sent int not null default 0,
  skipped int not null default 0,   -- left, was blocked or failed since Send was pressed
  done_at timestamptz
);
create unique index if not exists roar_broadcasts_one on public.roar_broadcasts ((true)) where done_at is null; -- one at a time
create index if not exists roar_broadcasts_acc on public.roar_broadcasts (acc, created_at desc);

-- who still waits for it; a row goes as its message goes
create table if not exists public.roar_broadcast_left (
  broadcast uuid not null references public.roar_broadcasts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (broadcast, user_id)
);
create index if not exists roar_broadcast_left_user on public.roar_broadcast_left (user_id);

-- nobody reads or writes them but the functions here
alter table public.roar_broadcasts enable row level security;
alter table public.roar_broadcast_left enable row level security;
revoke all on public.roar_broadcasts, public.roar_broadcast_left from public, anon, authenticated;

create or replace function public.roar_broadcast_people(a uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from roar_profiles p join auth.users u on u.id = p.id
  where (u.banned_until is null or u.banned_until < now())
    and not exists (select 1 from roar_official o where o.user_id = p.id)
    and not exists (select 1 from roar_admins d where d.user_id = p.id)
    and not exists (select 1 from roar_guests g where g.user_id = p.id)
    and not exists (select 1 from roar_suspended s where s.user_id = p.id)
    and not exists (select 1 from roar_blocks b where (b.blocker = p.id and b.blocked = a) or (b.blocker = a and b.blocked = p.id))
$$;

-- what the window shows: how many would get it, and the last one of this account
create or replace function public.roar_official_all(acc uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not roar_is_admin() or not exists (select 1 from roar_official o where o.user_id = roar_official_all.acc) then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'people', (select count(*) from roar_broadcast_people(roar_official_all.acc)),
    'last', (select jsonb_build_object('id', b.id, 'body', b.body, 'at', b.created_at, 'total', b.total, 'sent', b.sent, 'skipped', b.skipped, 'done', b.done_at is not null)
      from roar_broadcasts b where b.acc = roar_official_all.acc order by b.created_at desc limit 1));
end $$;

create or replace function public.roar_official_all_send(send uuid, acc uuid, body text) returns jsonb
language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
declare t text := btrim(coalesce(body, ''), E' \n\r\t'); n int; a uuid := acc;
begin
  if not roar_is_admin() or not exists (select 1 from roar_official o where o.user_id = a) then raise exception 'not allowed'; end if;
  if send is null or t = '' or char_length(t) > 8000 then raise exception 'Write the message'; end if;
  perform pg_advisory_xact_lock(hashtext('roar_broadcast')); -- two presses at the same moment wait for each other
  -- the same press again (a double tap, or the connection was cut after it left): only how it goes
  if exists (select 1 from roar_broadcasts b where b.id = send) then return roar_official_all(a); end if;
  if exists (select 1 from roar_broadcasts b where b.done_at is null) then raise exception 'Another message to everyone is still going out. Wait a moment.'; end if;
  if exists (select 1 from roar_broadcasts b where b.acc = a and b.body = t and b.created_at > now() - interval '1 day') then
    raise exception 'You have already sent this message to everyone today.';
  end if;
  insert into roar_broadcasts (id, acc, body, made_by) values (send, a, t, auth.uid());
  insert into roar_broadcast_left (broadcast, user_id) select send, x from roar_broadcast_people(a) x;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'There is nobody to send it to.'; end if;
  update roar_broadcasts b set total = n where b.id = send;
  perform cron.schedule('roar-broadcast', '10 seconds', 'select public.roar_broadcast_tick()');
  return roar_official_all(a);
end $$;

-- the next twenty; the last one takes the job down
create or replace function public.roar_broadcast_tick() returns int
language plpgsql security definer set search_path = public as $$
declare b record; p uuid; k text; r uuid; ok int := 0; bad int := 0;
begin
  if auth.uid() is not null then raise exception 'not allowed'; end if;
  select * into b from roar_broadcasts where done_at is null order by created_at limit 1 for update skip locked;
  if not found then
    if not exists (select 1 from roar_broadcasts where done_at is null) then
      perform cron.unschedule(jobid) from cron.job where jobname = 'roar-broadcast';
    end if;
    return 0;
  end if;
  for p in delete from roar_broadcast_left l where l.broadcast = b.id
      and l.user_id in (select x.user_id from roar_broadcast_left x where x.broadcast = b.id order by x.user_id limit 20) returning l.user_id loop
    begin
      r := null;
      -- blocked, or became a guest or an admin, since Send was pressed
      if p not in (select roar_broadcast_people(b.acc)) then bad := bad + 1; continue; end if;
      k := least(b.acc::text, p::text) || ':' || greatest(b.acc::text, p::text);
      select id into r from roar_rooms where direct_key = k;
      if r is null then -- no chat with this account yet: it starts now, as in roar_official_open
        insert into roar_rooms (kind, direct_key, created_by) values ('direct', k, b.acc) returning id into r;
        insert into roar_members (room_id, user_id, role, last_read_at) values (r, b.acc, 'admin', now()), (r, p, 'admin', now() - interval '1 second');
      elsif not exists (select 1 from roar_members where room_id = r and user_id = p)
        or exists (select 1 from roar_e2e_sessions where room_id = r and ended_at is null) then
        bad := bad + 1; continue;
      end if;
      insert into roar_messages (room_id, user_id, kind, body, file)
        values (r, b.acc, 'text', b.body, jsonb_build_object('scheduled', true, 'all', b.id));
      ok := ok + 1;
    exception when others then
      raise warning 'roar_broadcast_tick: %', sqlerrm; -- one that fails never holds the others
      bad := bad + 1;
    end;
  end loop;
  update roar_broadcasts x set sent = x.sent + ok, skipped = x.skipped + bad,
    done_at = case when not exists (select 1 from roar_broadcast_left l where l.broadcast = b.id) then now() end where x.id = b.id;
  return ok;
end $$;

revoke all on function public.roar_broadcast_people(uuid), public.roar_broadcast_tick(),
  public.roar_official_all(uuid), public.roar_official_all_send(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.roar_official_all(uuid), public.roar_official_all_send(uuid, uuid, text) to authenticated;

-- the inbox: a message to everyone is no answer. Who wrote and waits goes on waiting, with their own words in the row;
-- who did not is not put there (the rest as in official-more.sql)
create or replace function public.roar_official_inbox(acc uuid default null)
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
      where x.room_id = r.id and x.deleted_at is null and x.kind <> 'system' order by x.created_at desc limit 1) lt on true
    left join lateral (select x.body, x.kind, x.user_id, x.created_at from roar_messages x
      where x.room_id = r.id and x.deleted_at is null and x.kind <> 'system' and not (x.user_id = o and coalesce(x.file, '{}'::jsonb) ? 'all')
      order by x.created_at desc limit 1) la on true
    cross join lateral (select case when la.user_id <> o then la.body else lt.body end as body,
      case when la.user_id <> o then la.kind else lt.kind end as kind,
      case when la.user_id <> o then la.user_id else lt.user_id end as user_id,
      case when la.user_id <> o then la.created_at else lt.created_at end as created_at) lm
    where r.kind = 'direct'
    order by coalesce(lm.created_at, r.created_at) desc;
end $$;
revoke all on function public.roar_official_inbox(uuid) from public, anon;
grant execute on function public.roar_official_inbox(uuid) to authenticated;
