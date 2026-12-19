-- A song's own name, artist and cover, set by anyone in the chat and seen by everyone there (Alex, 19 Dec 2026:
-- "anyone changes it, everyone sees it at once"). One row per song of a chat: (room, the file's path). The cover is a
-- public picture in roar-avatars/<who set it>/songcover-*.jpg, kept here as its link. Safe to run again.
create table if not exists public.roar_song_meta (
  room_id uuid not null references public.roar_rooms(id) on delete cascade,
  path text not null,
  title text check (title is null or char_length(title) <= 120),
  artist text check (artist is null or char_length(artist) <= 120),
  cover text check (cover is null or (char_length(cover) <= 600 and cover ~ '^https://')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (room_id, path)
);
alter table public.roar_song_meta enable row level security;
drop policy if exists roar_song_meta_read on public.roar_song_meta;
create policy roar_song_meta_read on public.roar_song_meta for select to authenticated using (roar_aal_ok() and roar_is_member(room_id));
drop policy if exists roar_song_meta_add on public.roar_song_meta;
create policy roar_song_meta_add on public.roar_song_meta for insert to authenticated with check (roar_aal_ok() and roar_is_member(room_id) and updated_by = auth.uid());
drop policy if exists roar_song_meta_change on public.roar_song_meta;
create policy roar_song_meta_change on public.roar_song_meta for update to authenticated using (roar_aal_ok() and roar_is_member(room_id)) with check (roar_aal_ok() and roar_is_member(room_id) and updated_by = auth.uid());
revoke all on public.roar_song_meta from anon;
grant select, insert, update on public.roar_song_meta to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'roar_song_meta') then
    alter publication supabase_realtime add table public.roar_song_meta;
  end if;
end $$;
