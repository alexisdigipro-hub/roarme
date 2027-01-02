-- Topics (Alex, 18 Dec 2026: "instead of the hashtags, tabs: more than one chat inside a group, like threads, made from the
-- +; everyone in it sees them all", then "in personal chats too"). A chat that is not a PROject can hold up to 8 topics
-- beside General. A message carries its topic in roar_messages.channel as 't:<topic id>' (the column the PROjects' three
-- chats use; null = General, so every older message is in General). A new message goes into the topic its sender has
-- open (roar_members.cur_channel, as in a PROject). A topic taken away deletes nothing: its messages read as General,
-- since their channel then names no topic. Anyone in the chat makes one; in a group only its admins rename or remove.
-- Safe to run again, but then run topic-order.sql after it (the limits since 2 Jan 2027: 3 on Free, 10 with Pro).

create table if not exists public.roar_topics (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 32),
  pos integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists roar_topics_room on public.roar_topics (room_id, pos);
alter table public.roar_topics enable row level security;
drop policy if exists roar_topics_read on public.roar_topics;
create policy roar_topics_read on public.roar_topics for select to authenticated using (public.roar_is_member(room_id));
revoke all on public.roar_topics from anon;
grant select on public.roar_topics to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.roar_topics;
exception when duplicate_object then null; when undefined_object then null; end $$;

alter table public.roar_messages drop constraint if exists roar_messages_channel_ok;
alter table public.roar_messages add constraint roar_messages_channel_ok
  check (channel is null or channel in ('pre', 'prod', 'post') or channel ~ '^t:[0-9a-f-]{36}$');

-- the tab of a new message: a PROject's as before; in any other chat the sender's open topic, if it is one of this chat's
create or replace function public.roar_message_channel() returns trigger
language plpgsql security definer set search_path = public as $$
declare m record; allowed text[];
begin
  if new.user_id is null then return new; end if;
  if not exists (select 1 from roar_pro_projects p where p.room_id = new.room_id) then
    if new.channel is null then
      select cur_channel into new.channel from roar_members where room_id = new.room_id and user_id = new.user_id;
    end if;
    if new.channel is not null and not exists (select 1 from roar_topics t where t.room_id = new.room_id and 't:' || t.id::text = new.channel) then
      new.channel := null;
    end if;
    return new;
  end if;
  if new.channel is not null then return new; end if;
  select role, channels, cur_channel into m from roar_members where room_id = new.room_id and user_id = new.user_id;
  if m is null then return new; end if;
  allowed := case when m.role = 'admin' then '{pre,prod,post}'::text[] else coalesce(m.channels, '{prod}') end;
  new.channel := case when m.cur_channel = any(allowed) then m.cur_channel else allowed[1] end;
  return new;
end $$;

create or replace function public.roar_topic_create(r uuid, t text) returns uuid
language plpgsql security definer set search_path = public as $$
declare n integer; id uuid; ttl text := btrim(coalesce(t, ''));
begin
  if not roar_is_member(r) then raise exception 'You are not in this chat.'; end if;
  if exists (select 1 from roar_pro_projects p where p.room_id = r) then raise exception 'A project has its own three chats.'; end if;
  if char_length(ttl) < 1 or char_length(ttl) > 32 then raise exception 'A topic needs a name of up to 32 letters.'; end if;
  select count(*) into n from roar_topics where room_id = r;
  if n >= 8 then raise exception 'A chat can have up to 8 topics.'; end if;
  insert into roar_topics (room_id, title, pos, created_by) values (r, ttl, n + 1, auth.uid()) returning roar_topics.id into id;
  return id;
end $$;

-- in a group only an admin renames or removes; in a chat of two, either of them
create or replace function public.roar_topic_may(tid uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare r uuid; k text;
begin
  select t.room_id into r from roar_topics t where t.id = tid;
  if r is null then raise exception 'This topic is not there any more.'; end if;
  if not roar_is_member(r) then raise exception 'You are not in this chat.'; end if;
  select kind into k from roar_rooms where id = r;
  if k = 'group' and not roar_is_admin(r) then raise exception 'Only an admin of the group can change its topics.'; end if;
  return r;
end $$;

create or replace function public.roar_topic_rename(tid uuid, t text) returns void
language plpgsql security definer set search_path = public as $$
declare ttl text := btrim(coalesce(t, ''));
begin
  perform roar_topic_may(tid);
  if char_length(ttl) < 1 or char_length(ttl) > 32 then raise exception 'A topic needs a name of up to 32 letters.'; end if;
  update roar_topics set title = ttl where id = tid;
end $$;

create or replace function public.roar_topic_delete(tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  r := roar_topic_may(tid);
  delete from roar_topics where id = tid;
  update roar_members set cur_channel = null where room_id = r and cur_channel = 't:' || tid::text;
end $$;

revoke all on function public.roar_topic_create(uuid, text) from public, anon;
revoke all on function public.roar_topic_may(uuid) from public, anon;
revoke all on function public.roar_topic_rename(uuid, text) from public, anon;
revoke all on function public.roar_topic_delete(uuid) from public, anon;
grant execute on function public.roar_topic_create(uuid, text) to authenticated;
grant execute on function public.roar_topic_rename(uuid, text) to authenticated;
grant execute on function public.roar_topic_delete(uuid) to authenticated;
