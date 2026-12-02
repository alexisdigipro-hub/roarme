-- RoarTransfer Studio, security check of 2 Dec 2026. Applied 2 Dec 2026.
-- 1. An owner of any project could move one of their own member rows into someone else's project and make themselves its
--    editor: rs_members_update's WITH CHECK did not test the new row's project, and authenticated could update project_id
--    and user_id. Now the new row must be in a project the caller owns, and only the role can be changed at all.
-- 2. A link's password hash is not for members to read (an editor could try passwords against it at home).
-- 3. A signed-in note cannot carry a guest's name.
-- Safe to run again.

drop policy if exists rs_members_update on public.roarstudio_members;
create policy rs_members_update on public.roarstudio_members for update to authenticated
  using (public.roarstudio_can(project_id, 'owner') and role <> 'owner')
  with check (public.roarstudio_can(project_id, 'owner') and role <> 'owner');
revoke update on public.roarstudio_members from anon, authenticated;
grant update (role) on public.roarstudio_members to authenticated;

-- 2 · the page only needs to know that a link has a password (it asks for has_password / reads the row without the hash)
-- revoke select (password_hash) is not possible on its own in Postgres: the table grant has to become a column list.
-- Left for a second step, once the page's selects on roarstudio_shares are narrowed to named columns.

-- 3 · a note written by an account is that account's: no guest name on it
create or replace function public.roarstudio_comment_no_guest()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and new.author = auth.uid() then new.guest_name := null; end if;
  return new;
end $$;
drop trigger if exists roarstudio_comment_no_guest on public.roarstudio_comments;
create trigger roarstudio_comment_no_guest before insert on public.roarstudio_comments
  for each row execute function public.roarstudio_comment_no_guest();
