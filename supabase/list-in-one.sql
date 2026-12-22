-- The chat list in one request (Alex, 22 Dec 2026: it took seven, every 20 seconds, on every open device).
-- roar_list() gives what Chat.jsx loadRooms used to ask for one by one. Security invoker: roar_rooms, roar_roles and
-- roar_drafts are read under the person's own rules, and the functions inside check auth.uid() themselves as before.
-- The old functions stay for the apps already installed. Safe to run again.
create or replace function public.roar_list() returns jsonb
language sql stable security invoker set search_path to 'public' as $$
  with l as materialized (select x.*, x.ordinality as n from public.roar_my_rooms() with ordinality x)
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(to_jsonb(l) - 'n' - 'ordinality' order by l.n) from l), '[]'::jsonb),
    'pins', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'pinned_message_id', r.pinned_message_id, 'auto_delete_hours', r.auto_delete_hours))
      from public.roar_rooms r where r.id in (select room_id from l)), '[]'::jsonb),
    'roles', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'room_id', o.room_id, 'name', o.name, 'user_ids', o.user_ids) order by o.name)
      from public.roar_roles o where o.room_id in (select room_id from l)), '[]'::jsonb),
    'mentions', coalesce((select jsonb_agg(to_jsonb(m)) from public.roar_my_mentions() m), '[]'::jsonb),
    'seen', coalesce((select jsonb_agg(s) from public.roar_my_seen() s), '[]'::jsonb),
    'paused', coalesce((select jsonb_agg(p) from public.roar_paused_rooms() p), '[]'::jsonb),
    'drafts', coalesce((select jsonb_agg(jsonb_build_object('room_id', d.room_id, 'body', d.body)) from public.roar_drafts d), '[]'::jsonb))
$$;
revoke all on function public.roar_list() from public, anon;
grant execute on function public.roar_list() to authenticated;
