-- A group holds up to 500 people (Alex, 24 Dec 2026: "put a limit of 500 people in the groups"). Checked in one place, after
-- people are put in a group by whichever way (New group, Add Person, a project's team), so none goes round it. Direct
-- chats are not looked at. Safe to run again.
create or replace function public.roar_group_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare r uuid;
begin
  for r in select distinct a.room_id from added a join roar_rooms x on x.id = a.room_id where x.kind = 'group' order by 1 loop
    perform 1 from roar_rooms where id = r for no key update; -- two adding at the same moment wait for each other
    if (select count(*) from roar_members where room_id = r) > 500 then
      raise exception 'A group can have up to 500 people.';
    end if;
  end loop;
  return null;
end $$;
revoke all on function public.roar_group_limit() from public, anon, authenticated;
drop trigger if exists roar_group_limit on public.roar_members;
create trigger roar_group_limit after insert on public.roar_members
  referencing new table as added for each statement execute function public.roar_group_limit();
