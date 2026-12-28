-- RoarTransfer Studio (28 Dec 2026). Run after roartransfer.com asks for has_password (studio/app.js). Safe to run again.
-- The members of a project read its links without the password's hash; the functions (service role) still read everything.
revoke select on public.roarstudio_shares from anon, authenticated;
grant select (token, project_id, track_id, can_comment, can_approve, can_download, has_password, expires_at, created_by, created_at, kind, playlist_id, pay_lock, folder_id)
  on public.roarstudio_shares to authenticated;
