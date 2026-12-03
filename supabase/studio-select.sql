-- RoarTransfer Studio: Photo library and client selection (Alex, 2 Dec 2026). Safe to run again.
-- A photographer makes a Photo library in a project, uploads the pictures and sends a selection link. The client opens it
-- (an account is offered, never needed), ticks pictures, writes notes on them (the existing picks and comments), and
-- presses Send My Selection. The photographer gets the report in Studio (the bell) and by email.

-- a folder that is a Photo library
alter table public.roarstudio_folders add column if not exists photos boolean not null default false;

-- a link can be a selection link, for one Photo library
alter table public.roarstudio_shares add column if not exists folder_id uuid references public.roarstudio_folders(id) on delete cascade;
alter table public.roarstudio_shares drop constraint if exists roarstudio_shares_kind;
alter table public.roarstudio_shares add constraint roarstudio_shares_kind check (kind in ('review', 'finals', 'playlist', 'select'));

-- the bell knows a sent selection
alter table public.roarstudio_events drop constraint if exists roarstudio_events_kind_check;
alter table public.roarstudio_events add constraint roarstudio_events_kind_check check (kind in ('note', 'version', 'approve', 'final', 'shared', 'view', 'stream', 'download', 'selection'));

-- each sent selection, kept as it was sent (written only by the Edge Function, read by the project's editors)
create table if not exists public.roarstudio_selections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.roarstudio_projects(id) on delete cascade,
  folder_id uuid references public.roarstudio_folders(id) on delete cascade,
  share_token text references public.roarstudio_shares(token) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  guest_name text,
  picked uuid[] not null default '{}',
  note text,
  created_at timestamptz not null default now()
);
create index if not exists roarstudio_selections_project on public.roarstudio_selections(project_id, created_at desc);
alter table public.roarstudio_selections enable row level security;
drop policy if exists rs_selections_read on public.roarstudio_selections;
create policy rs_selections_read on public.roarstudio_selections for select to authenticated using (public.roarstudio_can(project_id, 'editor'));
revoke insert, update, delete on public.roarstudio_selections from anon, authenticated;

-- a Photo library's watermark (Alex, 3 Dec): written into every photo as it is made small in the browser before upload
alter table public.roarstudio_folders add column if not exists watermark text check (watermark is null or char_length(watermark) <= 80);

-- Selection folder (Alex, 3 Dec, after Pixieset): its settings (watermark on/off, text, opacity; downloads on/off and a PIN;
-- how many photos the client may choose; asking the client's email first; the cover photo), and the client's email on a selection
alter table public.roarstudio_folders add column if not exists sel jsonb not null default '{}'::jsonb;
alter table public.roarstudio_folders drop constraint if exists roarstudio_folders_sel_size;
alter table public.roarstudio_folders add constraint roarstudio_folders_sel_size check (pg_column_size(sel) < 4000);
alter table public.roarstudio_selections add column if not exists email text check (email is null or char_length(email) <= 200);
