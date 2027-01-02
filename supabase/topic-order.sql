-- The order of a chat's topics (Alex, 2 Jan 2027: "I can not change the order of the topics"). One order for everyone in the
-- chat, kept in roar_topics.pos. Who may rename a topic may move it (roar_topic_may, topics.sql: a group's admins, either of
-- two). ids: the topics as they should stand; one not named (made by another person meanwhile) goes after them, one of
-- another chat is passed over. Safe to run again.
create or replace function public.roar_topic_order(ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if ids is null or cardinality(ids) = 0 then return; end if;
  if cardinality(ids) > 50 then raise exception 'Too many topics.'; end if;
  select t.room_id into r from roar_topics t where t.id = any(ids) order by array_position(ids, t.id) limit 1;
  if r is null then raise exception 'This topic is not there any more.'; end if;
  perform roar_topic_may((select t.id from roar_topics t where t.room_id = r limit 1));
  update roar_topics t set pos = o.n
    from (select x.id, row_number() over (order by array_position(ids, x.id) nulls last, x.pos, x.created_at)::integer as n
          from roar_topics x where x.room_id = r) o
    where o.id = t.id and t.pos is distinct from o.n;
end $$;
revoke all on function public.roar_topic_order(uuid[]) from public, anon;
grant execute on function public.roar_topic_order(uuid[]) to authenticated;

-- How many topics a chat may hold beside General (Alex, 2 Jan 2027): 3 for who is on Free, 10 with RoarMe Pro, by the plan of
-- the one who makes the next. What is already there stays, whatever the plan. It was 8 for all (topics.sql). One at a time
-- per chat, so two people at once do not pass it; a new one goes after the last.
create or replace function public.roar_topic_create(r uuid, t text) returns uuid
language plpgsql security definer set search_path = public as $$
declare n integer; last integer; most integer; id uuid; ttl text := btrim(coalesce(t, ''));
begin
  if not roar_is_member(r) then raise exception 'You are not in this chat.'; end if;
  if exists (select 1 from roar_pro_projects p where p.room_id = r) then raise exception 'A project has its own three chats.'; end if;
  if char_length(ttl) < 1 or char_length(ttl) > 32 then raise exception 'A topic needs a name of up to 32 letters.'; end if;
  perform pg_advisory_xact_lock(hashtext('roar_topics'), hashtext(r::text));
  most := case when roar_me_pro_on(auth.uid()) then 10 else 3 end;
  select count(*), coalesce(max(x.pos), 0) into n, last from roar_topics x where x.room_id = r;
  if n >= most then raise exception 'A chat can have up to % topics.', most; end if;
  insert into roar_topics (room_id, title, pos, created_by) values (r, ttl, last + 1, auth.uid()) returning roar_topics.id into id;
  return id;
end $$;
revoke all on function public.roar_topic_create(uuid, text) from public, anon;
grant execute on function public.roar_topic_create(uuid, text) to authenticated;
