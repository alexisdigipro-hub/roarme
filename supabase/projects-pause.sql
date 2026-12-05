-- PROjects off for a whole team (Alex, 5 Dec 2026: "when the admin turns PROjects off, the people in his projects must not
-- see it, nor the projects' chats, nor do I; turned on again, everything shows and the notifications come").
-- A project group is paused while none of its admins has PROjects on (roar_profiles.pro_on). A paused project is left out
-- of everyone's chat list (roar_my_rooms), of notifications (roar_push_targets) and of the icon's number
-- (roar_badge_counts). Nothing is deleted: turning the switch on brings it all back. Safe to run again.

create or replace function public.roar_proj_paused(r uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from roar_pro_projects pp where pp.room_id = r)
    and not exists (select 1 from roar_members m join roar_profiles p on p.id = m.user_id
                    where m.room_id = r and m.role = 'admin' and p.pro_on)
$$;
revoke all on function public.roar_proj_paused(uuid) from public, anon;
grant execute on function public.roar_proj_paused(uuid) to authenticated, service_role;

-- my rooms that are paused: the app keeps them quiet while it is open
create or replace function public.roar_paused_rooms() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
  select m.room_id from roar_members m where m.user_id = auth.uid() and roar_proj_paused(m.room_id)
$$;
revoke all on function public.roar_paused_rooms() from public, anon;
grant execute on function public.roar_paused_rooms() to authenticated;

create or replace function public.roar_my_rooms()
 returns table(room_id uuid, kind text, title text, avatar_url text, last_message_at timestamp with time zone, muted boolean, archived boolean, last_read_at timestamp with time zone, role text, unread integer, last_body text, last_kind text, last_user uuid, last_deleted boolean, members uuid[], project boolean, channels text[])
 language sql stable security definer set search_path to 'public'
as $function$
  select r.id, r.kind, r.title, r.avatar_url, r.last_message_at, m.muted, m.archived, m.last_read_at, m.role,
    (select count(*)::int from roar_messages x where x.room_id = r.id and x.created_at > m.last_read_at
       and x.user_id is distinct from auth.uid() and x.deleted_at is null and (x.only_for is null or x.only_for = auth.uid())
       and (pp.room_id is null or roar_sees(auth.uid(), r.id, x.channel))),
    l.body, l.kind, l.user_id, l.deleted_at is not null,
    (select array_agg(mm.user_id) from roar_members mm where mm.room_id = r.id),
    pp.room_id is not null,
    case when pp.room_id is null then null when m.role = 'admin' then '{pre,prod,post}'::text[] else coalesce(m.channels, '{prod}') end
  from roar_members m
  join roar_rooms r on r.id = m.room_id
  left join roar_pro_projects pp on pp.room_id = r.id
  left join lateral (select y.body, y.kind, y.user_id, y.deleted_at from roar_messages y where y.room_id = r.id
    and (y.only_for is null or y.only_for = auth.uid())
    and (pp.room_id is null or roar_sees(auth.uid(), r.id, y.channel)) order by y.created_at desc limit 1) l on true
  where m.user_id = auth.uid()
    and (pp.room_id is null or not roar_proj_paused(r.id))
  order by r.last_message_at desc
$function$;

create or replace function public.roar_push_targets(msg uuid)
 returns table(endpoint text, p256dh text, auth text, preview boolean, user_id uuid, unread integer, mention boolean)
 language sql stable security definer set search_path to 'public'
as $function$
  with m as (select * from roar_messages where id = msg and kind <> 'system' and user_id is not null),
  men as (select public.roar_mentioned(m.room_id, m.body, m.user_id) as uid from m where m.body like '%@%')
  select s.endpoint, s.p256dh, s.auth, s.preview, s.user_id,
    (select count(*)::int from roar_members mm join roar_messages x on x.room_id = mm.room_id
       where mm.user_id = s.user_id and (not mm.muted or mm.muted_until < now()) and x.created_at > mm.last_read_at
         and x.user_id is distinct from s.user_id and x.kind <> 'system' and x.deleted_at is null
         and (x.only_for is null or x.only_for = s.user_id) and roar_sees(s.user_id, x.room_id, x.channel)
         and not roar_proj_paused(mm.room_id)),
    mem.user_id in (select uid from men)
  from m
  join roar_members mem on mem.room_id = m.room_id and mem.user_id <> m.user_id
  join roar_push_subs s on s.user_id = mem.user_id
  left join roar_profiles p on p.id = mem.user_id
  where (not mem.muted or mem.muted_until < now() or mem.user_id in (select uid from men))
    and (p.active_until is null or p.active_until < now())
    and not exists (select 1 from roar_blocks b where b.blocker = mem.user_id and b.blocked = m.user_id)
    and roar_sees(mem.user_id, m.room_id, m.channel)
    and (m.only_for is null or m.only_for = mem.user_id)
    and not roar_proj_paused(m.room_id)
$function$;

create or replace function public.roar_badge_counts(ids uuid[])
 returns table(user_id uuid, n integer)
 language sql stable security definer set search_path to 'public'
as $function$
  select m.user_id, least(count(x.id), 9999)::int
  from roar_members m
  join roar_messages x on x.room_id = m.room_id and x.created_at > m.last_read_at
    and x.user_id is distinct from m.user_id and x.deleted_at is null and x.kind <> 'system'
    and (x.only_for is null or x.only_for = m.user_id)
  where m.user_id = any(ids)
    and not coalesce(m.archived, false)
    and not (coalesce(m.muted, false) and (m.muted_until is null or m.muted_until > now()))
    and roar_sees(m.user_id, x.room_id, x.channel)
    and not roar_proj_paused(m.room_id)
  group by m.user_id
$function$;
