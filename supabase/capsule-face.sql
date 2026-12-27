-- Locked Message that opens with Face ID (Alex, 27 Dec 2026: "only the Face ID, as an extra"). Run after capsules.sql and
-- capsule-notify.sql. The face is asked by the phone itself, and by the RoarMe password or a number sent to one's email
-- where there is none; nothing of a face ever comes here.
-- An installed app from before asks roar_capsule_open, which keeps the words of such a message and answers 'Update RoarMe to
-- open it.', the line that app shows as it is. The newer app reads that same line as "ask for the face now" (FACE_WHY in
-- src/capsule.jsx: the two must stay the same), then asks roar_capsule_face. Safe to run again.
alter table public.roar_capsules add column if not exists face boolean not null default false;

create or replace function public.roar_capsule_put_face(msg uuid, words text, at timestamptz, la double precision, lo double precision, r integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform roar_capsule_put(msg, words, at, la, lo, r);
  update roar_capsules set face = true where message_id = msg and user_id = auth.uid();
end $$;

-- as in capsule-notify.sql, plus the face
create or replace function public.roar_capsule_open(msg uuid, la double precision default null, lo double precision default null)
returns table (body text, why text) language plpgsql security definer set search_path = public, extensions as $$
declare c record; d double precision; tok uuid; held boolean;
begin
  select * into c from roar_capsules where message_id = msg;
  if c.message_id is null then return query select null::text, 'gone'; return; end if;
  if not roar_is_member(c.room_id) then return query select null::text, 'no'; return; end if;
  if c.user_id = auth.uid() then return query select c.body, 'mine'; return; end if;
  held := c.face and coalesce(current_setting('roar.face', true), '') <> msg::text;
  if c.open_at is not null and now() >= c.open_at then
    if held then return query select null::text, 'Update RoarMe to open it.'; return; end if;
    update roar_capsules set opened_at = coalesce(opened_at, now()) where message_id = msg;
    return query select c.body, 'time'; return;
  end if;
  if c.lat is not null and la is not null and lo is not null then
    d := 6371000 * 2 * asin(sqrt(power(sin(radians(la - c.lat) / 2), 2) + cos(radians(c.lat)) * cos(radians(la)) * power(sin(radians(lo - c.lng) / 2), 2)));
    if d <= c.radius_m then
      if held then return query select null::text, 'Update RoarMe to open it.'; return; end if;
      update roar_capsules set opened_at = coalesce(opened_at, now()) where message_id = msg;
      if c.opened_at is null and c.notified_at is null then
        update roar_capsules set notified_at = now() where message_id = msg;
        select hook_token into tok from roar_push_conf where id = 1;
        if tok is not null then
          perform net.http_post(
            url := 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/functions/v1/roar-push',
            body := jsonb_build_object('capsule', msg, 'by', auth.uid()),
            headers := jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', tok::text));
        end if;
      end if;
      return query select c.body, 'place'; return;
    end if;
    return query select null::text, 'far:' || round(d)::text; return;
  end if;
  return query select null::text, 'locked';
end $$;

-- the same question, after the face, the password or the number: only this message, only for this one question
create or replace function public.roar_capsule_face(msg uuid, la double precision default null, lo double precision default null)
returns table (body text, why text) language plpgsql security definer set search_path = public, extensions as $$
begin
  perform set_config('roar.face', msg::text, true);
  return query select o.body, o.why from roar_capsule_open(msg, la, lo) o;
  perform set_config('roar.face', '', true);
end $$;

-- does this account have a password (who signs in with Apple or Google may have none)
create or replace function public.roar_has_password() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(encrypted_password, '') <> '' from auth.users where id = auth.uid()), false)
$$;

-- the six-digit number for one's email (Edge Function roar-code sends it): kept hashed, ten minutes, five tries, one a minute
create table if not exists public.roar_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hash text not null,
  tries integer not null default 0,
  made_at timestamptz not null default now()
);
alter table public.roar_codes enable row level security;
revoke all on public.roar_codes from anon, authenticated;

create or replace function public.roar_code_make(u uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare n text; b bytea;
begin
  if exists (select 1 from roar_codes where user_id = u and made_at > now() - interval '1 minute') then return null; end if;
  b := gen_random_bytes(4);
  n := lpad(((((get_byte(b, 0) & 127)::bigint << 24) + (get_byte(b, 1) << 16) + (get_byte(b, 2) << 8) + get_byte(b, 3)) % 1000000)::text, 6, '0');
  insert into roar_codes (user_id, hash) values (u, crypt(n, gen_salt('bf', 8)))
  on conflict (user_id) do update set hash = excluded.hash, tries = 0, made_at = now();
  return n;
end $$;

create or replace function public.roar_code_ok(code text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare c record;
begin
  -- counted before it is looked at, so many guesses at once cannot pass the five
  update roar_codes set tries = tries + 1 where user_id = auth.uid() and tries < 5 and made_at > now() - interval '10 minutes' returning * into c;
  if c.user_id is null or c.hash <> crypt(coalesce(code, ''), c.hash) then return false; end if;
  update roar_codes set tries = 5 where user_id = c.user_id;
  return true;
end $$;

revoke all on function public.roar_capsule_put_face(uuid, text, timestamptz, double precision, double precision, integer), public.roar_capsule_open(uuid, double precision, double precision),
  public.roar_capsule_face(uuid, double precision, double precision), public.roar_has_password(), public.roar_code_ok(text) from public, anon;
grant execute on function public.roar_capsule_put_face(uuid, text, timestamptz, double precision, double precision, integer), public.roar_capsule_open(uuid, double precision, double precision),
  public.roar_capsule_face(uuid, double precision, double precision), public.roar_has_password(), public.roar_code_ok(text) to authenticated;
revoke all on function public.roar_code_make(uuid) from public, anon, authenticated;
grant execute on function public.roar_code_make(uuid) to service_role;
