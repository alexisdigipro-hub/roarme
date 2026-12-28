-- Every device rings, always (Alex, 28 Dec 2026: "let it always ring", "and in general all of them, always"). A message used to
-- go to nobody's phone while RoarMe was in front of them anywhere (roar_profiles.active_until). Now only what they set
-- themselves keeps a device quiet: a muted chat, a block, notifications off, a paused project, a request not yet accepted.
-- active_until stays, for who is here. Run after message-requests.sql. Safe to run again.
create or replace function public.roar_push_targets(msg uuid)
 returns table(endpoint text, p256dh text, auth text, preview boolean, user_id uuid, unread integer, mention boolean)
 language sql stable security definer set search_path to 'public'
as $function$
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
  where (not mem.muted or mem.muted_until < now() or mem.user_id in (select uid from men))
    and not exists (select 1 from roar_blocks b where b.blocker = mem.user_id and b.blocked = m.user_id)
    and roar_sees(mem.user_id, m.room_id, m.channel)
    and (m.only_for is null or m.only_for = mem.user_id)
    and not roar_proj_paused(m.room_id)
$function$;
revoke all on function public.roar_push_targets(uuid) from public, anon, authenticated;
grant execute on function public.roar_push_targets(uuid) to service_role;
