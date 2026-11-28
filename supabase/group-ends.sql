-- Groups with an end (Alex, 28 Nov 2026: "groups that last a set time / day"; when the time comes the whole group is
-- deleted, for everyone, with no way back). Safe to run again.
-- roar_rooms.ends_at: when the group goes (null = never). Set by the group's admins through roar_set_group_end.
-- pg_cron 'roar-group-ends' every minute: an hour before, one message "⏳ This group ends in 1 hour." from the group's
-- maker (so the usual push tells everyone); at the time, the group's row is deleted (its members, messages and the rest
-- go with it by cascade; roar-cleanup then takes its files out of storage, since no message points to them).
alter table public.roar_rooms add column if not exists ends_at timestamptz;
alter table public.roar_rooms add column if not exists ends_warned boolean not null default false;

create or replace function public.roar_set_group_end(r uuid, at timestamptz) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from roar_rooms where id = r and kind = 'group') or not roar_is_admin(r) then raise exception 'not allowed'; end if;
  if at is not null and at < now() + interval '5 minutes' then raise exception 'The end must be at least 5 minutes from now.'; end if;
  update roar_rooms set ends_at = at, ends_warned = (at is not null and at < now() + interval '1 hour') where id = r;
end $$;
revoke all on function public.roar_set_group_end(uuid, timestamptz) from public, anon;
grant execute on function public.roar_set_group_end(uuid, timestamptz) to authenticated;

create or replace function public.roar_group_ends_tick() returns void
language plpgsql security definer set search_path = public as $$
declare g record;
begin
  for g in select id, created_by from roar_rooms
           where kind = 'group' and ends_at is not null and not ends_warned and ends_at <= now() + interval '1 hour' and ends_at > now() loop
    update roar_rooms set ends_warned = true where id = g.id;
    if g.created_by is not null and exists (select 1 from roar_members where room_id = g.id and user_id = g.created_by) then
      insert into roar_messages (room_id, user_id, kind, body) values (g.id, g.created_by, 'text', '⏳ This group ends in 1 hour.');
    end if;
  end loop;
  delete from roar_rooms where kind = 'group' and ends_at is not null and ends_at <= now();
end $$;
revoke all on function public.roar_group_ends_tick() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('roar-group-ends') where exists (select 1 from cron.job where jobname = 'roar-group-ends');
    perform cron.schedule('roar-group-ends', '* * * * *', $c$select public.roar_group_ends_tick()$c$);
  end if;
end $$;
