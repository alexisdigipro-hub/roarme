# RoarMail for iPhone

The mail of RoarMe as an app of its own (Alex, 27 Dec 2026). No code of the mail lives here: `npm run build:mail` in the root
builds it from RoarMe's own files (src/mailOnly.js, src/mailApp.jsx, scripts/mail-app.mjs) into dist-mail, and this folder
is only the shell round it: the name, the icon, the plugins. `.github/workflows/mail-ios.yml` makes the Xcode project
fresh each time (check: no signing; testflight: only when Alex asks).

- Bundle id com.themadlions.roarmail, the app RoarMail in App Store Connect.
- Its notifications: supabase/roarmail-push.sql and roar-push (`mail`, MAIL_TOPIC).
- Its walk: `node scripts/smoke-mail.mjs`; with SMOKE_LIKE=dist and SMOKE_SHOTS it is compared with RoarMe's own ROARMAIL.
- icons/AppIcon.png is the icon, web/ what the page itself shows of it: change both together.
