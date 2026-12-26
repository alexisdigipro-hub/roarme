-- RoarMe Pro (Alex, 26 Dec 2026): voice to text and translation, made by Cloudflare Workers AI in the worker roarme-ai
-- (cloudflare/roarme-ai.js). Here only how much of each a person used this month: never a word, a sound or which chat.
-- The worker calls this as the person who asks, so there is no service key in it. Safe to run again.
create table if not exists public.roar_me_pro_used (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  voice int not null default 0,   -- seconds of voice messages
  words int not null default 0,   -- translations, one for every thousand letters
  primary key (user_id, month)
);
alter table public.roar_me_pro_used enable row level security;
revoke all on public.roar_me_pro_used from anon, authenticated;

-- takes n of a kind if there is room for it this month: 300 minutes of voice, 1000 translations
create or replace function public.roar_me_pro_use(kind text, n int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); m date := date_trunc('month', now() at time zone 'utc')::date; r public.roar_me_pro_used;
begin
  if u is null or n is null or n < 1 or n > 3600 or kind is null or kind not in ('voice', 'words') then return '{"ok": false, "why": "bad"}'; end if;
  if not roar_me_pro_on(u) then return '{"ok": false, "why": "pro"}'; end if;
  insert into roar_me_pro_used (user_id, month) values (u, m) on conflict do nothing;
  select * into r from roar_me_pro_used x where x.user_id = u and x.month = m for update;
  if (kind = 'voice' and r.voice + n > 18000) or (kind = 'words' and r.words + n > 1000) then return '{"ok": false, "why": "month"}'; end if;
  update roar_me_pro_used x set voice = x.voice + case when kind = 'voice' then n else 0 end, words = x.words + case when kind = 'words' then n else 0 end
    where x.user_id = u and x.month = m;
  return '{"ok": true}';
end $$;
revoke all on function public.roar_me_pro_use(text, int) from public, anon;
grant execute on function public.roar_me_pro_use(text, int) to authenticated;
