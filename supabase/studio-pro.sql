-- RoarTransfer Studio inside RoarTransfer (Alex, 1 Dec 2026): making a Studio project needs RoarTransfer Pro (or an admin);
-- people invited to a project keep reaching it without Pro, and existing projects stay. Safe to run again.
drop policy if exists rs_projects_insert_pro on public.roarstudio_projects;
create policy rs_projects_insert_pro on public.roarstudio_projects as restrictive for insert to authenticated
  with check (public.roar_transfer_pro_me());
