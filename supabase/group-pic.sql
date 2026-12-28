-- A group's picture made by AI (Alex, 28 Dec 2026), by the worker roarme-ai (cloudflare/roarme-ai.js, do=pic). Here only how
-- many each person made today: never the words or which group. The day is UTC, as Cloudflare's free 10,000 neurons are; a
-- picture takes about 107, so 85 for everyone together stays inside them. The worker calls this as the person who asks.
-- Safe to run again.
create table if not exists public.roar_pic_used (
  day date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  n int not null default 0,
  primary key (day, user_id)
);
alter table public.roar_pic_used enable row level security;
revoke all on public.roar_pic_used from anon, authenticated;

create or replace function public.roar_pic_use() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); d date := (now() at time zone 'utc')::date; mine int; every int;
begin
  if u is null or roar_is_guest(u) then return '{"ok": false, "why": "bad"}'; end if;
  perform pg_advisory_xact_lock(hashtext('roar_pic_use'));
  delete from roar_pic_used x where x.day < d;
  select coalesce(sum(x.n), 0), coalesce(sum(x.n) filter (where x.user_id = u), 0) into every, mine from roar_pic_used x where x.day = d;
  if mine >= 10 then return '{"ok": false, "why": "mine"}'; end if;
  if every >= 85 then return '{"ok": false, "why": "every"}'; end if;
  insert into roar_pic_used (day, user_id, n) values (d, u, 1) on conflict (day, user_id) do update set n = roar_pic_used.n + 1;
  return '{"ok": true}';
end $$;
revoke all on function public.roar_pic_use() from public, anon;
grant execute on function public.roar_pic_use() to authenticated;
