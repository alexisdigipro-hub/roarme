# RoarMe · instructions for Claude Code

RoarMe is a public chat app for everybody (iPhone, web, Mac, Windows), not a tool for film crews: ideas are for the
general public first. Owner: Alex Konstantinidis, film director, not a developer. Talk to him in Greek, as a friend,
concrete, no em dashes. The app's text is English, with Greek, Russian and German.

**This file is what is true now. The story of every decision is in docs/HISTORY.md (long): never read it whole; grep it
for the thing in hand (a word, a class, a file) before changing that thing.** Where the two disagree, the newest note wins.

## How we work
1. A new look or feature: say in one or two plain sentences what will change and where, and start after his yes. A look
   gets a sample page first (an Artifact made from the app's real stylesheets and classes, Day and Night, phone width, 2 or 3
   versions side by side), said plainly to be a sample; it goes in the app when he says so ("βάλ' το").
2. A plain fix of something broken he points at is made at once.
3. Only what he asked. An idea of your own goes in the reply as a question. Change what exists; never a second one beside it.
4. Unsure what he means: ask. Read his answer against the very question or sample it answers. Before taking any setting or
   feature away in a tidy-up, list it to him by name.
5. What he asks holds on the phone and the computer alike, unless he names one.
6. Merge it yourself after the green check (a merge puts it on the web). TestFlight, Mac App Store and desktop releases only
   when he asks, and with everything asked in the session finished first.
7. Never ask for, paste or commit a credential. Service keys and Apple keys are secrets he sets himself.

## Shipping
- Branch from the newest main, commit, push, PR, wait for `build`, squash merge. If the check never starts, push the next real
  change; never an empty commit, never merge without green.
- `npm ci && npm run build`, then `node scripts/smoke.mjs dist` (CI runs both). A new main screen gets a step in the smoke test.
- Before pushing: eslint `no-undef` and `react-hooks/rules-of-hooks` over src. The build sees neither a deleted name nor a hook
  after an early return, and both have taken the whole app down. A new hook goes after every name it reads.
- Libraries are locked: package-lock.json in the root, mobile/ and desktop/. Make a lock from an empty folder holding only
  package.json (npm i --package-lock-only), or it lacks the Mac's pieces; wait for the iPhone check too when it changes.
- Every change people will notice: a line in whatsnew.jsx NEWS (plain English, its section) with its Greek in whatsnew-el.js and
  its Russian and German in i18n-ru.js / i18n-de.js. Lab things in a `lab: true` section.
- Every change: a dated note at the end of docs/HISTORY.md; if it changes something written here, change it here too.
- Workflows: pages.yml (site + web app), ios.yml (testflight), desktop.yml (.dmg / Windows), appstore.yml (listing, submit,
  screenshots, status), mail-ios.yml (RoarMail), transfer-ios.yml, roardino-ios.yml, qubi-ios.yml, roarscout-ios.yml. The last four live here only for the App Store key.
- A deploy keeps the js and css of the week's versions before (scripts/keep-old.mjs), so an app left open never asks for a piece that is gone; part.js loads the page again only if one is.
- Addresses: roarme.app is the public page (landing/), the web app is roarme.app/app/. A person's link is roarme.app/u/?n=name.
  lib.js appUrl() gives the site's address inside the apps, never location.

- The Mac app is the one downloaded from our page (desktop.yml, .dmg, with Windows beside it): this is the one we work on
  (Alex, 24 Dec 2026). The Mac App Store's copy (mac-appstore.yml) stays aside: never build it, offer it or ask about it unless he does.

## Code map
- React + Vite, plain CSS, no UI framework, no code from another site at run time (Apple 2.5.2).
- Chat.jsx: the app's frame, chat list, folders, tabs, windows. Room.jsx: an open chat. chatTiles.jsx (photos, files, collage,
  transfers), chatWriter.jsx (full-screen writing, marks), chatShare.jsx (Share with, Forward, Add Person), newChat.jsx (New chat,
  call, group), myProfile.jsx, chatCommon.jsx (shared bits). Keep new pieces out of Chat.jsx and Room.jsx when they can stand alone.
- ui.jsx (Modal, Avatar, Lens, icons I / FOOT_I, slides), extras.jsx (attach sheet, viewer, players in a chat), player.jsx (songs),
  calls.jsx + callkit.js (calls), groupcall.jsx, Profile.jsx, SettingsPages.jsx, prefs.js (settings, applyLook), book.jsx (address
  book), pro.jsx + hub.jsx + hubCal.jsx (PROjects), mail.jsx (ROARMAIL), photoSend.jsx (editor), lib.js (Supabase, files), cache.js.
- RoarMe Pro: mePro.js (who has it, limits, whose name is gold (goldName in chatCommon.jsx, class gname), PRO_OPEN) and meProPage.jsx (Settings > RoarMe Pro). Given as a gift in Admin > Pro (adminPro.jsx, roarme-pro-gift.sql), and the card its person sees once is giftPro.jsx. Every size a chat or a transfer
  takes is read from there, never written again elsewhere. words.jsx: voice to text and translation (worker cloudflare/roarme-ai.js), off until Alex says: wordsOpen(), Admin > Controls, Off or Me until the Privacy Policy and the Terms say it.
  Open to everyone since 26 Dec 2026; the sale's own switch is ME_OPEN in roartransfer-pay. store() copies (iPhone, Mac App Store) show nothing of it.
- RoarMail for iPhone (27 Dec 2026): the same mail built alone, `npm run build:mail` into dist-mail. mailOnly.js MAIL_APP, mailApp.jsx (its frame), scripts/mail-app.mjs (its words and files), mail-ios/ (shell, icon), mail-ios.yml (check; testflight only when he asks), roarmail_push_subs. A change to the mail is a change to both: run `node scripts/smoke-mail.mjs` too (SMOKE_LIKE=dist SMOKE_SHOTS=<dir> compares them).
- Styles: styles.css, themes-halo.css, themes-glass.css, in that order; later blocks overrule earlier ones. Roar is the only theme
  (Frost is off, its file not imported). A new block uses a class prefix that grep finds nowhere, and variables whose names are free.
- Keep writing `:is(.a, .b)` in the sources: scripts/css-buckets.mjs writes it out at build time, so it stays quick to match.
- After a big removal: python3 scripts/css-tidy.py, then css-prune.py, and compare screens.
- Roaries (roary.jsx, roaryOpen.jsx, supabase/roaries.sql, mobile/ios-app/RoarShield.swift): a photo or video opened once for 15 seconds. The message never says which it is;
  in the chat it is the dynamite alone (class ry-big), with its own motion. The
  button's dynamite by season: roar_app_look 'roary' = puffy or chrome.
- Passcode lock (lock.jsx, classes lkn-): locking takes Chat off the page, so it never comes in a call: what keeps something going there says so in onCall.js, as calls.jsx does. The calls live outside Chat, in callHost.jsx, and ring and go on over the lock (html.lkn-shut); while locked they show nothing that leads to the chats or the people. The iPhone's app switcher is covered by RoarShield.swift "cover".
- Reactions: rx.jsx has their packs (assets/rx/<pack>, thirty each, PACKS), motion (rxFly, rxBoom; the drawing's own: films in public/rx/<pack>, made by scripts/roarmoji, rxLive on and on in a message, rxGrid.js all together on one canvas in the window they are picked from, from public/rx/<pack>/s, rxPlay once, packs that have them in FILMS), the row of six with its arrow and the settings; what is kept in roar_reactions stays the plain emoji. New ones: Seedream 5.5 with that pack's dynamite as reference. A new pack: its folder, a line in PACKS, an unseen sign in ours.jsx SIGN, its name in the three languages.
- A photo that moves, of a person or a group (28 Dec 2026): livePic.jsx (classes lvp-), its window livePick.jsx and CropModal `moves`. avatar_url stays the still jpg, `?mv=glide` or `?mv=mp4|webm|gif` at its end says what moves (a file of the same name in roar-avatars, live-pics.sql), so what sends or shows a photo elsewhere needs nothing. Avatar plays it from 40px up.
- Two-Step Verification (2 Jan 2027): twoStep.jsx (classes tfs-), the sign-in's own step is MfaGate in Auth.jsx. An unfinished setup stays ten minutes in memory (kept), never on the device.
- A project in the list is a folder of quiet gold, Archived Projects the same one shut: projectFolder.jsx (classes pjf-, pja).
- Blur Media (blurMedia.jsx, classes bmv-): photos, videos and GIFs blurred until tapped, off at first. A new tile that shows a person's photo or video puts a <Veil k={path} /> in its positioned box, after the picture.
- GIFs: gif.jsx (what a chat needs: the tile, My GIFs, the message's shape), gifPick.jsx (the window, classes gfx-). KLIPY is asked straight from the device, never through us, with the key roar-gif hands out (secret KLIPY_KEY); nothing of the person is sent. A message with file.gif is never shown as words, link or video: ask isGifMsg(). One's own: the editor's GIF button, 6 s at most (GIF_MAX), copies in the bucket roar-gifs (supabase/gifs.sql).
- Admin: admin.jsx PAGES, a line for each page ('admin:people'), numbers in adminNumbers.jsx (roar_admin_numbers), Controls in adminControls.jsx. What Controls sets is the row 'conf' of roar_app_look, read with appConf.js: a feature asks featOn('gifs') and useAppConf(), the free file size is freeMb(), the group's size is in the database. English only.
- RoarMe Inbox (inbox.jsx): Message Everyone is messageAll.jsx (classes msa-) and supabase/message-everyone.sql; the database sends it, 20 people every 10 seconds, file.all marks it. Never send one to try it: the live ones are Alex's.
- The daily count (dayCount.js, roar_app_days): opened, device, version, language, look; nothing more goes in it without the Privacy Policy.
- Icons are full, not in lines (Alex, 27 Dec 2026): fullIcons.jsx (FULL.name, the inside of a 24 x 24 svg, as svg(FULL.bin, 16)), written by scripts/full-icons.py, never by hand; a new one is drawn there. Lines stay only for what has no inside (arrows, +, x, ticks, lists)
  and for the face, the A and the lock of the writing box, which he wants as they are.
- One-Hand Mode (a phone, off at first): useOneHand() in prefs.js, html[data-ohm], classes ohm- at the end of styles.css. Only `order` moves the bars; a new bar in a chat or over the lists needs its place there too.
- What a button is, on a computer: tips.js draws it from the title every button has (classes rtip-), the computer's own never shows. A new button needs a short title, ' · ' for a second part; never an svg <title>.
- Locked Message (capsule.jsx, capsuleKey.jsx, capsules.sql, capsule-notify.sql, capsule-face.sql, the newest last): with Face ID the words come from roar_capsule_face; roar_capsule_open's "Update RoarMe to open it." is also what the app reads (FACE_WHY), never change one alone.
- A group's link (28 Dec 2026): landing/g is the page, groupLink.jsx what the start and a chat need, groupLinkWin.jsx the admins' window, guest.jsx a guest's own (classes jg-), group-link.sql and functions/roar-guest. A guest (me.guest, html[data-guest]) sees its groups alone: a new way to start a chat, a call or a group, or to look for people, must refuse a guest in the database (roar_is_guest). install.jsx STORES gets RoarMe's address in a store when it has one.
- Create with AI (groupPic.jsx, classes gpa-): a group's picture from its name, by the worker roarme-ai do=pic, counted in roar_pic_use() (group-pic.sql) so all of them stay in Cloudflare's free day; asks before the first.
- The list's search (2 Jan 2027): listSearch.jsx (classes lsr-), a page over the list while Chat.jsx seekOn; recent ones in roarme-recent-search, on the device.
- Topics: their bar's order is pulled by hand (topicDrag.jsx, roar_topic_order, by who may rename); 3 in a chat on Free, 10 with Pro (topicsMax() in mePro.js, roar_topic_create in topic-order.sql).
- Reorder (reorder.jsx): a message's place in a chat is placeOf(m) (ord_at, else created_at); created_at stays when it was sent (time shown, read marks, pages).
- Emoji, formatting (an A on its line), lock in the writing box: composeTools.jsx (classes cmt-, no frame, one line and height; always all three on a computer, one button on a phone). Its window is gifPick.jsx with emojiPick.jsx (RoarMoji | Emoji | GIFs, in that order; the list and words in assets/emoji, Unicode CLDR).
  On a phone it grows with a slide up (gfxGrow.js, class gfx-up): over the chat, which keeps its size, by transforms alone; with gfx-full there is no room over the writing box, so what opens over it opens under it.
  Ours in a message (ours.jsx, classes rme-) are the reactions' pictures: the plain emoji and one unseen sign after it, U+2063 Puffy, U+2064 Chrome. What cuts, cleans or compares a message's words keeps those signs. A writing box draws them with OursOver. An ordinary emoji just typed brings ours in a row over the box: emojiRow.jsx (classes esg-), NEAR says which one the undrawn bring; a new pack or picture shows there by itself. While a message has one of ours, all its drawn emoji are in that pack (allTo, typedTo).
- Bold, italic, underline and strike are Unicode letters in the text (fancy.jsx). A new place that shows a message's or a chat's words draws them with tmlWord or drawMarks; the writing box has the font Roar Math (scripts/roar-math.py).
- The first set of our own emoji (RoarMoji, Roary, Roar Emoji) is off: moji.jsx MOJI_ON, pictures in mojiFiles.js, not in the build.

## Database (Supabase bzmjhbnwhdwmncxkqkdl)
- Shared with the other Roar apps: only roar_* here. Every change is a file in supabase/*.sql, safe to run again.
- Never try a big size on the live database (25 Dec 2026: 300 MB filled its disk and it restarted): PostgreSQL is in the container.
- Backups: roar_backups (its words in roar_backup_parts, ~4 MB each) in the database every night, and roar-offsite copies it and all files to Cloudflare R2 (roarme-offsite).
- Every table has RLS; a SECURITY DEFINER function has a fixed search_path and checks auth.uid() itself.
- The chat list is one request, roar_list(); what the list needs goes in it.
- Old functions stay while an installed app may still call them.
- The live line: triggers (supabase/live-direct.sql) send each change to live:<person>, only to who may read it; liveLine.js hears it.
  It also carries who read (roar_reads), changed people (roar_people, the id only) and typing (roar_typing): many-people.sql. Add no
  timer that asks again and again: send it on the line, with a slow question behind it (lineUp() says if the line stands).
  A new rule on who reads roar_messages goes in roar_live_message() too. The old postgres_changes run beside it for installed apps:
  never drop them from the publication before those have updated, and add no new unfiltered postgres_changes.
- Realtime: a subscribe callback that makes its channel again must ignore everything after its own cleanup. A filter on a
  column other than the key never hears a DELETE.
- "Is someone looking" is here.js looking() / onLook(), never document.hidden alone (the Mac app is never hidden): read marks, counts, sounds, online.
- roar-push sends every notification (APNs, VoIP, Web Push). One tag per message, never per chat. It goes to every device, always (Alex, 28 Dec 2026): nothing is held back because RoarMe is open somewhere.

## Look
- Glass in Day and Night: round glass buttons, pills, soft tiles. **Never a word (underlined or bare) as a button.** Accent fills use
  --halo-mine-top / --halo-mine with --halo-ink, never --halo alone.
- A chosen row is a flat tint, never a shine, an edge or an accent: --pick, and --pick-over under the pointer or the keyboard (end of styles.css). The chosen one of a .seg is --lg-chip.
- Alone on a page, choices, chips and captions are centred; a list keeps its left edge. Things in a row are equal in size and gap.
- A bar over messages is solid. Bars under a chat's head: 34px capsules, 10px from the sides, 8px apart. On a phone the lists'
  side gap is 20px.
- On a phone every bar stands at the same height under the clock (Alex, 2 Jan 2027): --topin is the line, --bargap (10px) the step to the bar, both at the top of styles.css; never env(safe-area-inset-top) or another number anywhere else.
- A layer over the whole window takes its top from calc(var(--sat, var(--topin)) + var(--bargap, N)), so it starts under the window buttons in the Mac and Windows app (N: its step there).
- No scroll bars anywhere. Nothing may be wider than the screen; a scrolling flex column's boxes get flex-shrink 0.
- Words inside a message take --fs (Message Text Size), never fixed px. Pictures have no frame round them.
- Menus, windows, questions already have one look each: use Modal, .menu, sure() / choose(); never window.alert, confirm or prompt.
- New labels: one or two words in every language.
- The starting look and Reset Appearance are startPrefs(): prefs.js DEFAULTS with the look Alex set in Admin > New People's Look when that person signed up (startLook.js); change DEFAULTS only when he asks. A new look setting goes in a part of adminLook.jsx PARTS.

## Motion and touch
- Only transform and opacity move. Glass Travel is the signature (lens: 150 ms, then 300 ms on cubic-bezier(.25,1.45,.45,1)). A whole
  page never runs past its place. All of it off with Power Saving and reduced motion (calm()).
- What mounts takes mo-rise / mo-through / mo-pop / mo-drop; what leaves goes through exits.js.
- A swipe or pull decides after about 10px, listens in the capture phase and handles touchcancel; one that lands gives haptic(8). A
  long press gives haptic(12) as its timer fires, and the lift that ends it does nothing.
- Keyboard in the iPhone app: it lies over the page (resize none). A full-screen layer with a field keeps the whole screen and
  steps its inside up by --kbh.

## Speed
- Never `:has()` on html, .app, .main, .side or .room-view: use hasFlags.js. No container-type on a box holding a long list.
- No backdrop blur on what slides or on many rows; never will-change: opacity, a mask or a filter on the parent of a blur.
- Nothing in a chat may change height as it loads: shapes.js keeps every picture's size on the device (tw / th in the message's file
  when it is sent), and a tile takes its final box from the first frame. A new kind of tile with a picture does the same.
- The start stays small: mail.jsx, pro.jsx, whatsnew.jsx and legal.jsx are fetched when opened (part.js). What the frame or a chat
  needs of them is in mailCore.jsx, proCore.jsx, newsLab.js, legalTitle.js; never import the big ones statically.
- Lists and chats show from the device first (cache.js, picLink, vidLink), then from the cloud; what did not change keeps its object.
- A setting syncs by itself (prefSync.js) unless it is in DEVICE_ONLY. A localStorage key named roarme-… follows its account: window.roarBind in index.html moves them before anything reads them (acctLocal.js); what keeps a copy in memory from the load hears roarme-owner.

## Privacy
- Ask in our own words before reading the phone's contacts and before anything of them is sent (App Review 5.1.2).
- Nothing of a message's words in error reports or statistics. A change in what is kept or sent goes in legal.jsx (Privacy Policy,
  both languages, with its date).
- Inside the iPhone app: nothing about buying elsewhere, installing, or the Home Screen (inApp()).

## Only Alex sees (inThemeLab)
ROARMAIL, Tasks, Remind Me. Claws (the torn paper look, Settings > Appearance > Toys: toys.js, toys.css) is everyone's, off at first. PROjects is everyone's, off until switched on in Settings.

## Taken out: never bring back unless he asks
Articles, hashtags, the pinned bar (only the round pin), automatic "N hours later" lines, unread-message emails, Frost and the
older themes, the Gummy and Balloon looks (their app icons stay), the first set of our own emoji (RoarMoji), RoarSheet (the call sheet, once Roardino) inside the chat, any link with the hub's chat, buttons with a word under them on a slid chat.
