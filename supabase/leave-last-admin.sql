-- A group does not stay behind without an admin (Alex, 27 Dec 2026: "when I am the admin and I leave, the group is deleted
-- for the others too, with its messages"). Safe to run again. Takes the place of roar_leave() in hub-unlink.sql.
-- * The last admin to leave takes the group with them: members, messages and all that hangs from the room (on delete
--   cascade); its files leave storage with roar-cleanup. Each member's list hears it on live:<person> (live-direct.sql).
-- * While another admin stays, or when a plain member leaves, only that person goes.
-- The room's row is locked first, so two admins who leave in the same moment cannot each count on the other.
create or replace function public.roar_leave(r uuid) returns void
language plpgsql security definer set search_path = public as $$
declare was text;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  perform 1 from roar_rooms where id = r and kind = 'group' for update;
  if not found then return; end if;
  delete from roar_members where room_id = r and user_id = auth.uid() returning role into was;
  if was is null then return; end if;
  if (was = 'admin' and not exists (select 1 from roar_members where room_id = r and role = 'admin'))
    or not exists (select 1 from roar_members where room_id = r) then
    delete from roar_rooms where id = r;
  end if;
end $$;
revoke all on function public.roar_leave(uuid) from public, anon;
grant execute on function public.roar_leave(uuid) to authenticated;
