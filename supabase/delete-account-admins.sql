-- An account deleted leaves no group without an admin (Alex, 27 Dec 2026: "the group stays then, and whoever is in it can be
-- admin, all of them, and can delete the group if they want"). Safe to run again. After leave-last-admin.sql.
-- * Where the person going is a group's only admin, everyone else in it becomes one. With another admin there, nothing changes.
-- * A PROject whose only admin goes is deleted whole, for everyone (Alex, the same day): its budget and fees are the admin's.
-- * Both ways an account goes: by its owner (roar_delete_me, from security-2026-10-21.sql) and by Admin (roar_admin_delete,
--   from suspend.sql). The rest of the two functions is as it was.
create or replace function public.roar_pass_admin(u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare alone uuid[];
begin
  -- the groups where u is the only admin
  select coalesce(array_agg(a.room_id), '{}') into alone from roar_members a join roar_rooms r on r.id = a.room_id and r.kind = 'group'
    where a.user_id = u and a.role = 'admin'
      and not exists (select 1 from roar_members b where b.room_id = a.room_id and b.user_id <> u and b.role = 'admin');
  delete from roar_rooms where id = any (alone) and id in (select room_id from roar_pro_projects);
  update roar_members set role = 'admin' where room_id = any (alone) and user_id <> u;
end $$;
revoke all on function public.roar_pass_admin(uuid) from public, anon, authenticated;

create or replace function public.roar_delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not allowed'; end if;
  perform public.roar_pass_admin(me);
  delete from roar_rooms r where r.kind = 'direct' and r.direct_key like '%' || me::text || '%';
  delete from auth.users where id = me;
end $$;
revoke all on function public.roar_delete_me() from public, anon;
grant execute on function public.roar_delete_me() to authenticated;

create or replace function public.roar_admin_delete(u uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  dm uuid[];
  mine uuid[];
begin
  perform public.roar_admin_target(u);
  perform public.roar_pass_admin(u);
  select coalesce(array_agg(r.id), '{}') into dm from public.roar_rooms r
    where r.kind = 'direct' and exists (select 1 from public.roar_members m where m.room_id = r.id and m.user_id = u);
  update public.roar_calls set room_id = null where room_id = any (dm);
  update public.roar_scheduled set reply_to = null where reply_to in (select id from public.roar_messages where room_id = any (dm));
  delete from public.roar_rooms where id = any (dm);
  select coalesce(array_agg(id), '{}') into mine from public.roar_messages where user_id = u;
  update public.roar_messages set reply_to = null where reply_to = any (mine);
  update public.roar_rooms set pinned_message_id = null where pinned_message_id = any (mine);
  update public.roar_scheduled set reply_to = null where reply_to = any (mine);
  delete from public.roar_messages where id = any (mine);
  update public.roar_rooms set created_by = null where created_by = u;
  update public.roar_e2e_sessions set started_by = null where started_by = u;
  update public.roar_e2e_sessions set ended_by = null where ended_by = u;
  delete from auth.users where id = u;
end $$;
revoke all on function public.roar_admin_delete(uuid) from public, anon;
grant execute on function public.roar_admin_delete(uuid) to authenticated;
