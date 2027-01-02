// What's New (Alex, 22 Nov: "after an update, a small window once that says what changed, in bullets, minimal; closed, it
// does not come back; and a history of updates somewhere low in Settings"). NEWS is newest first; the window shows the
// newest entry once per device (localStorage roarme-news-seen), Settings > What's New lists them all.
// Every change people will notice adds a line to the newest entry, in its section (Everywhere, On a phone, On a
// computer; Alex, 22 Nov), or a new entry on a new day.
import { useEffect, useRef, useState } from 'react'
import { Modal, useTabSwipe } from './ui.jsx'
import { lang, locale, tr } from './i18n.js'
import { newsLabOn } from './newsLab.js'
import { store } from './mePro.js'
import { NEWS_EL } from './whatsnew-el.js'


export const NEWS = [
  {
    id: '2027-01-02',
    date: '2 January 2027',
    sections: [
      { title: 'Everywhere', items: [
        "Type an emoji and ours come up over it: the same one in all ten packs of RoarMoji. Tap one and it takes its place.",
        "Choose one of ours and every emoji in the message takes its pack, the ones you wrote and the ones you write next. Delete them all and the usual ones are back.",
        "Settings > Devices says what each sign-in is: a Roar app, RoarTransfer, RoarFx Mask or your connection with Claude, where it used to say Browser.",
        "Settings > Devices is shorter: one row for iPhone, one for Mac and one for each other kind. Tap it for the apps signed in there, and sign out one or all of them.",
        "Two-Step Verification is easier to turn on: one button puts the key in your iPhone's Passwords, you type the 6 digits and it is on. Find it in Settings > Account.",
        "A file in a chat takes half the height it did: the name on one line with its ending always in sight, and the time beside the size.",
        "Archived Projects stands in line with the chats over it, left and right, and so do the projects that open under it.",
        "A project looks like a folder in the list: its picture stands in a folder of quiet gold, in PROjects and in All, and Archived Projects is the same folder, shut.",
        "Delivered projects are in Archived Projects from the first moment, with a slow connection or none: they no longer show in the list and then move.",
        "The topics of a chat change places: on a phone hold one and pull it, on a computer just pull it. General stays first, and everyone in the chat sees the same order.",
        "A chat holds up to 3 topics beside General. The ones you already have stay.",
        "Search opens a page of its own: your recent ones with Clear, and Chats, Media, Files and Links over the keyboard. The X empties the box, and closes the search when it is empty.",
        "In Settings > Status the face opens Emoji and RoarMoji to choose from, and the words beside it open the keyboard. Your status shows the RoarMoji you chose.",
        "The search in Contacts lines up with the buttons above it, left and right, and its word sits in the middle of the bar.",
      ] },
      { title: 'RoarMe Pro', pro: true, items: [
        'RoarMe Pro has up to 10 topics in a chat.',
        "With two accounts on a device, each comes with its own look at once: Day or Night, colour, wallpaper and language. Nothing of the other one stays until a refresh.",
        "Sign in on a new device and RoarMe is in your language at once, not the next time you open it.",
      ] },
      { title: 'RoarMail', lab: true, items: [
        'Add Account is in Settings > ROARMAIL now, under your accounts. On the mail\'s own page it shows only while there is no account.',
      ] },
      { title: 'On a phone', items: [
        "Slide up on the emoji and they fill the screen, with your message still on top: RoarMoji, Emoji and GIFs. Slide down and the chat is back.",
      ] },
      { title: 'On iPhone', items: [
        "Slide from folder to folder and the page that comes in is already as it will be: projects in their folders, Archived Projects, the times and the ticks.",
        "Changing the page or the folder now gives a fuller tap, the one RoarTransfer has.",
        "Every page starts higher on the iPhone, closer to the clock, and the gap over its bar is now the same everywhere: chats, calls, settings, photos, windows.",
        "Settings ends just over the bar on a phone, without the empty space that was there, and its foot says the version alone.",
      ] },
    ],
  },
  {
    id: '2026-12-28',
    date: '28 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "The call sheets in PROjects are now made in RoarSheet: it is Roardino's call sheet with a new name, in English and Greek. The ones you made and the links you sent stay as they were.",
        "Create with AI for a group's picture: it is made from the group's name, and if you do not like it you ask for another or write what you want. Tap the picture in the group's profile or in New Group.",
        "Your profile photo and a group's photo can move. Choose a photo and tap Moving for a slow, gentle motion, or choose a short video or a GIF of your own: up to 6 seconds, with no sound. It stays still with Power Saving Mode, or with Auto-Play GIFs off.",
        "A new photo or name of someone shows as soon as you open RoarMe, not minutes later.",
        "Invite Link for a group: whoever opens it is in with just a name, or with Apple or Google, with nothing to download. It is in the group's profile, under Add people, and in New Group. You choose until when it works and whether you let each one in yourself.",
        "Save a song and it keeps the name, the artist and the cover you gave it here: they are written in the file, so RoarPlay, Music and every other player show them.",
        "Someone who came as a guest keeps their place whenever they want: the same group and the same messages, in an account of their own.",
        "All your devices now ring for a new message, always, also while you use RoarMe on another one. Only what you muted stays quiet.",
        "Answer or decline a call on one device, and your others stop ringing at once.",
        "With the message sound off, or a chat set to Without Sound, notifications on a computer come quietly too, and no message sounds twice there.",
        "The passcode screen has a new look: our mark on top, keys of glass, Face ID beside the 0. As it opens, the mark parts like a gate.",
        "The passcode lock no longer cuts a call: it waits for the end of it. After five wrong codes it waits 30 seconds, and Forgot Passcode asks before it signs you out.",
        "A call can be answered while RoarMe is locked, and you talk at once: your chats stay locked until you open them. Smaller, in a call, keeps the sound now.",
      ] },
      { title: 'On a phone', items: [
        "With a passcode on, your chats are hidden when you switch between apps on your iPhone.",
        "A message that arrives while RoarMe is open on your iPhone now rings, and vibrates when the phone is on silent, also inside the chat you have open.",
      ] },
      { title: 'On a computer', items: [
        "The big player is whole in its window: the cover and the buttons stay in place, and only the songs under them scroll.",
      ] },
    ],
  },
  {
    id: '2026-12-27',
    date: '27 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Blur Media: photos, videos and GIFs stay blurred until you tap them, and blur again when you leave the chat. It is off until you turn it on: Settings > Privacy and Security. For one chat alone: its profile, More.",
        "Settings are tidier: 11 rows on the first page in place of 17, in the order of your iPhone's own Settings. Devices are in Account, Chat Folders and Auto-Reply in Chats, Language, What's New and Power Saving Mode in General, AllMedia in Data and Storage. Nothing was taken out.",
        'The icons are full now, all over the app and in every theme: the menu at the bottom, Settings, the menu of a message, a person\'s card, the calls.',
        'RoarMoji, Emoji, GIFs: the little face in the writing box opens one window with all three. The usual emoji, ours in Puffy and Chrome, and thousands of GIFs.',
        'RoarMoji are alive: in all ten packs each one has its own motion, on and on in a message and in the window where you pick them, once in the row of reactions. Point at one there and it plays again.',
        'Our own emoji go in your words, and one sent alone is big and moves. Tap it to see it again.',
        'Emoji, formatting and the lock of Encrypted Chat are three icons of one line, always there on a computer. On a phone one button brings them up.',
        'GIFs: make your own from a small video, up to 6 seconds. It stays in My GIFs, to send again in any chat.',
        'Reorder: hold one of your last five messages (right click on a computer), choose Reorder and they tremble. Drag them up or down, tap anywhere else and they stay there. What you moved says reordered, for everyone.',
        'Roaries: tap the microphone until the dynamite comes, hold it and the camera opens. Your photo or video opens once, for 15 seconds, and is gone.',
        'Roaries: a Roary in the chat is now the dynamite alone, with a burning star. Tap it and it blows up into its photo or video.',
        'Reactions have pictures of our own that move, and the dynamite takes the place of the cup. The one a double tap adds: Settings > Chats > Quick reaction.',
        'Eight new packs of reactions, thirty in each: Graffiti, Tattoo, Punk, Bling, Lava, Rag Doll, Scrap Metal and Slime. Pick yours: Settings > Chats > Reactions.',
        'Thirty reactions of our own in two packs, Puffy and Chrome. The arrow at the end of the row brings them all down, and Settings > Chats is where you pick the pack and drag your own six into place.',
        'What you have chosen looks the same everywhere: a soft, flat tint, as on the open chat. No more shine or frame on the rows of Settings, the tabs and the choices.',
        'The screen before you send a photo or video has a new look: the cut, the caption, Send and the tools together on one plate of glass.',
        "Groups: when a group's only admin leaves, the group and its messages are deleted for everyone. The app asks first. If they delete their account, it stays and everyone in it becomes an admin. A PROject is deleted.",
        'Roaries: an opened one leaves the chat by itself after 2 minutes, and so does the line about a screenshot once it is read.',
        'Roaries: tap your own to see it again, until someone opens it. Then it is gone for you too.',
        'The X on a photo, video or file on its way stops it at any moment: nothing is sent.',
        'In Edit, the folder you are in keeps its colour, so its name reads clearly by day too.',
        'Bold in Greek is right: letters with an accent are the same as the rest, and bold, italic and underlined words in messages and names are in the font you chose.',
        'Save Image and Save Video, in the menu of a message, save at once. They no longer open the photo.',
        'Locked Message can open with Face ID: tap the round button beside Send. When its time comes, the other person taps the padlock and it opens with their face, their finger on a Mac, or their RoarMe password. It locks again when they leave the chat.',
        'Locked Message has a new look: a chrome padlock with a watch in it. Its hands show when it opens, and when the time comes it unlocks in front of you.',
        'B&W, the black and white look, is among the Toys too: Settings > Appearance > Toys. Off brings your colour back.',
        'Encrypted Chat has a calmer window: what it does stands on one soft tile, with one button to turn it on. The bar over the writing box, while it is on, lost its frame.',
        'Schedule Message is new: it reads as a sentence, Send it Tomorrow at 09:00. Tap the day for a month, the time to type it in four digits, and the last word to repeat it.',
        'RoarTransfer in a chat has one rule wherever you send from, Full Quality too. Free: up to 1 GB at a time, for 1 or 3 days.',
        'Sending with RoarTransfer: the days of the link stand in one bar, all in one row, and on a computer the window is bigger.',
        'Voice messages have a new wave: soft and low, and it swells with the voice while it plays. Slide your finger along it to go where you like. A dot shows the ones you have not heard on this device.',
        'The photos beside Seen, in the menu of a message, are bigger and show whole.',
        'Hold a voice message and its wave stays, over the menu too.',
        'The RoarMoji window is right on a phone: every one of them is on the screen, a little smaller, and they move smoothly.',
        'Hold a RoarMoji in a chat and its menu opens, as with any other message.',
      ] },
      { title: 'RoarMe Pro', pro: true, items: [
        'The name of who has RoarMe Pro is gold, and a light passes over it. It takes the place of the paw.',
        'RoarTransfer Pro, inside a chat: everything your plan gives. Up to 200 GB at a time, for 1, 3 or 7 days or what is left of your month, and 30 days or 3 months on a yearly plan.',
      ] },
      { title: 'On a phone', items: [
        'One-Hand Mode: the buttons at the top come down to your thumb, in your chats and inside a chat, with Search always in sight. Tap the picture beside the name to call, search and more. Settings > Appearance > App, Right or Left.',
        "Reply with a slide: another person's message now slides to the right, your own still to the left. To go back to your chats, slide from the left edge of the screen or beside a message.",
      ] },
      { title: 'On a computer', items: [
        'Videos are made smaller much faster on a computer: no more waiting as long as the video lasts. Cut and edited ones too.',
        "In the Mac and Windows app a photo, a video or a call that fills the window begins under the window's own buttons, so Back is always free.",
        'Settings, AllMedia has its Back button on a computer too.',
        "Hold the mouse over a button and a small frame of our own says what it is, in place of the computer's. On the microphone it says what a hold and a tap do.",
        'The song playing in your list is exactly as wide and as tall as the folders above it.',
      ] },
      { title: 'On iPhone', items: [
        'Roaries: a screenshot is told to both of you with a line in the chat, and the photo or video is kept out of it.',
      ] },
    ],
  },
  {
    id: '2026-12-26',
    date: '26 December 2026',
    sections: [
      { title: 'RoarMe Pro', pro: true, items: [
        'RoarMe Pro is here: files up to 2 GB in a chat, 50 GB of space, transfers up to 20 GB and ten accounts. Settings > RoarMe Pro.',
        'A gold paw beside your name, with RoarMe Pro.',
      ] },
      { title: 'Everywhere', items: [
        'The chat you have open is marked softer in the list: a quiet tint, no frame.',
        'B&W: quotes, the time under a photo and the (i) of a call read clearly, by Day and by Night.',
        'Files up to 150 MB go straight into the chat, as they are (100 before). Songs have the same limit (500 before).',
        'RoarTransfer inside RoarMe: links up to 1 GB, for 1 or 3 days. roartransfer.com keeps its free 5 GB.',
        'Accounts: two on one device. If you already have three, they stay.',
      ] },
    ],
  },
  {
    id: '2026-12-25',
    date: '25 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        'A chat left open on your computer no longer counts new messages as read while you are away: your phone shows them all.',
        'Claws: dress the whole of RoarMe in torn paper. Settings > Appearance > Toys.',
        'The roars and purrs now play inside the iPhone app too.',
        'My Profile has a card in the colours of your own photo, and everything about you in one box under it.',
        'A new Status window: your picture as others see it, your own words above it and four signs under it. Settings, under your name.',
        'Mac and Windows app 1.5.11: your own App Icon there too, on the Dock or the taskbar. Settings > Appearance > App Icon.',
        "iPhone app: choose RoarMe's icon from thirteen. Settings > Appearance > App Icon.",
        "RoarMe's own icon has a bigger bubble.",
        'Two real roars and three purrs for your messages: Settings > Notifications and Sounds > Message Sound.',
      ] },
    ],
  },
  {
    id: '2026-12-22',
    date: '22 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Messages: what you send shows at once. With no connection it waits with a small clock and goes by itself, even if you close RoarMe.',
        "Message requests: when someone you don't know writes to you first, it waits in Message Requests, with no notification, until you accept or block.",
        "Chats, lists and settings open faster, above all on an older phone or computer.",
        "Sign Out signs out only the device you are on. Your other devices and connections stay signed in.",
        "A chat stays still when you open it: pictures and links keep their place while they load. RoarMe also starts lighter.",
        "RoarTransfer videos in a chat have a Full Screen button at the bottom right.",
        "Adding people to a group: the names show above the keyboard as you type.",
        "Crop, trim and edit a video of any length before you send it.",
        "Videos look sharper, and files up to 100 MB go straight into the chat (50 before).",
        "A video from your library opens in the editor at once, ready to cut.",
        "Dragging the cut on a video no longer turns the page under it.",
        "Menu Labels: show or hide the words under the icons of the menu. Find it in Settings > Appearance > App.",
        "The bar at the foot is clear glass: what is behind it shows through, softly blurred.",
        "B&W: the icons of the bar at the foot are full.",
        "The photo and video editor has the app's own bar and buttons, in Day and Night.",
        "Full Quality in the photo and video editor: the originals go as a RoarTransfer link, for the days you pick.",
        "The Transfer window is smaller, with its button always in sight.",
        "Transfer sends one file at a time.",
        "Files in the + is for documents; photos and videos go from Media, with Full Quality.",
        "RoarTransfer cards play their videos and songs and show their pictures right in the chat.",
        "An expired RoarTransfer card shrinks to one line.",
        "Big videos sent with RoarTransfer play in the chat from a light copy, so they start at once. Download gives the original.",
        "Chats with RoarTransfer cards open faster.",
      ] },
    ],
  },
  {
    id: '2026-12-20',
    date: '20 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "The song's line follows your finger at once. Slide your finger down while you hold it to move through the song more finely.",
        "Player: hold the round note button in a chat's head, or choose Close Player in the big player's ⋯, to stop the music and take the player away.",
      ] },
    ],
  },
  {
    id: '2026-12-19',
    date: '19 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Any photo or video opened full screen has Edit: the pen beside Share. Your own is changed in its place, someone else's goes back as your edited copy.",
        "Topics: hold a message and choose Move to Topic to put it in another topic of the chat, or pick several with Select and move them together. Forward now lists this chat's topics too.",
        "Songs in a chat: drag anywhere on the song's card, left or right, to move through it. You no longer have to hit the thin line.",
        "Big player: a new look, in a soft colour taken from the song's cover. Tap the pen on the cover to change the song's name, artist and photo. Everyone in the chat sees the change.",
      ] },
      { title: 'On a phone', items: [
        "Search: pull the chat list down and the search drops in as a drop of glass.",
        "Chat list: a slide in the middle of the screen changes the folder. To bring out a chat's buttons, start the slide at the screen's right or left edge.",
        "Haptics: a light tap as a slide changes the folder, the page, the tab or the photo, and as a window or sheet is slid away.",
        "Player: inside a chat it waits as a round button in the chat's head. A tap opens the big player.",
      ] },
      { title: 'On a computer', items: [
        "Photos and videos you drop or paste into a chat open in the editor first, and the editor stands in the middle of the screen as on the phone.",
        "Drag files into a chat and drop them on Uncompressed, Compressed or RoarTransfer, to choose how they go.",
      ] },
    ],
  },
  {
    id: '2026-12-18',
    date: '18 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "My Profile: a cleaner page, your picture beside your name and the fields as plain lines. Save lights up once you change something.",
        "Reactions: when someone reacts to your message, you get a notification, unless the chat is muted.",
        "Topics: a topic with messages you have not read yet shows in the accent colour, with its count.",
        "Writing: the formatting bar over the box no longer hides the last message.",
        "Battery: on a computer you show as a small computer beside your name instead of a battery, and on a phone your battery as before.",
        "Voice messages: tap 1x beside the time to hear them at 1.5x or 2x. The speed is kept for every voice message.",
        "Topics: split any chat into separate conversations. Tap the + under the chat's name, give the topic a name and it becomes a tab; everyone in the chat sees it. Hold a tab to rename or delete it. They take the place of hashtags.",
        "Dividers: send --- or --- and a title to draw a line across the chat with the title on it. It is also in + > More > Divider.",
        "Menus, windows and pages now leave with a short motion instead of vanishing, and the call screen, the lock's keys and the PDF viewer come in with one.",
        "Smoother all round: the lists of Contacts and Calls, the chat list when you leave a chat, the attach sheet's tabs, Select and Edit now come in with a short motion, and windows rise without the small bounce back.",
        "Faster chats: your 15 most recent chats and their small pictures are fetched ahead and kept on the device, so a chat is there the moment you open it.",
        "Pinned messages: no bar under the chat's name any more. A round pin at the top opens them, and the two buttons beside each pin are bigger.",
      ] },
      { title: 'On a phone', items: [
        "Sliding a chat sideways: the buttons are round signs in stronger colours, and the one at the edge stretches as you pull.",
        "Spelling: tap a word with the red line under it in the writing box and the right spellings come up over it. Tap one to fix the word.",
      ] },
    ],
  },
  {
    id: '2026-12-17',
    date: '17 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "The pinned bar is one slim line under the chat's name: tap it to open all the pinned messages.",
        "The pinned messages open as a sheet that rises from the foot: the pins as messages, an arrow beside each that takes you to it in the chat, a search at the top.",
        "Notice: a message with no bubble that runs across the whole chat, with a title, bold, lists and alignment. Find it under + > More > Notice.",
        "Hashtags: write #word in any chat and a bar under the name gathers them, up to ten. Tap one to see only its messages, tap it again to see all.",
        "B&W: a black and white look with no colour at all. Find it in Settings > Appearance > Colour.",
      ] },
    ],
  },
  {
    id: '2026-12-16',
    date: '16 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "The player's bar can step aside the same way: hold it or slide it up and it becomes a small round button at the top. Tap it to bring the bar back.",
        "A sound file sent as a file plays in the chat like any song, and holding a file opens its menu.",
      ] },
    ],
  },
  {
    id: '2026-12-15',
    date: '15 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Photos sent one after another gather into a collage. A small button on it shows them one by one again, for everyone in the chat.",
        "Group chats show admin beside the name of whoever made the group.",
        "A pinned message can step aside: hold the bar, or slide it up, and it becomes a small pin at the top. Tap the pin to bring it back.",
      ] },
    ],
  },
  {
    id: '2026-12-12',
    date: '12 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Forward looks like Share with: tick one chat or several and press Send.",
        "The chat list shows ticks under the time when the last message is yours: one for sent, two for read.",
      ] },
      { title: 'On a phone', items: [
        "Contacts sync: your iPhone's contacts are kept in your Roar Account and stay up to date, and a contact saved in RoarMe can go into your iPhone too. Settings > Contacts.",
        "Round video messages: small in the chat, yours at the right. Tap one and it grows into the middle of the screen with its sound; tap anywhere else and it goes back.",
        "RoarMe opens without a connection: your chats kept on the phone show at once, and if there is nothing to show it tells you to check your connection.",
      ] },
    ],
  },
  {
    id: '2026-12-09',
    date: '9 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Days in a chat are thin lines: tap one to see the day, tap the day to open the chat's calendar.",
      ] },
    ],
  },
  {
    id: '2026-12-08',
    date: '8 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Settings has a search: type what you are looking for and it opens the very setting.",
      ] },
    ],
  },
  {
    id: '2026-12-06',
    date: '6 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Calls look like the iPhone's: round buttons, red End, green Answer, a banner at the top for an incoming call, and Speaker, Video and Flip during a call.",
        "Your settings are the same on every device: change them on the web or the phone and the other follows.",
        "Share Contact sends a contact into your chats, or to other apps from the top right.",
        "Every person has a QR code beside their username: show it, share it or save it.",
        "Scan QR Code in the Contacts + menu opens a chat with whoever's code you scan.",
        "A new, clearer window whenever RoarMe asks if you are sure.",
        "Videos and voice messages stay on your phone once seen, so chats open at once.",
        "Contact cards: Save Contact, Job title above Company, Block and Report side by side.",
      ] },
      { title: 'On a phone', items: [
        "iPhone app: RoarMe calls, voice and video, show in the Phone app's Recents.",
        "iPhone app: tap a RoarMe call in the Phone app's Recents and it calls that person back.",
        "Calls: an incoming call has Message (decline and send a ready reply) and Remind Me (decline and get a reminder to call back).",
        "Calls: in a voice call one row of Speaker, Mute and Add Person, the red End under it; Add Person turns the call into a group call.",
        "iPhone app: RoarMe's own camera wherever you pick a photo.",
      ] },
    ],
  },
  {
    id: '2026-12-05',
    date: '5 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        "Link previews: a link in a message shows the page's picture under your words.",
        'Saved Messages: your own chat at the top of the list, for notes and links. Turn it on in Settings > Chats.',
        'YouTube links play inside the chat: a tap opens the video full screen with RoarMe\'s own controls.',
        'Remove Preview: take the picture off your own link, from the message\'s menu.',
        'Files in the + sheet: Files, Library or Camera, always sent as they are, in full quality. Up to 50 MB in the chat; bigger goes by RoarTransfer.',
        'Roary is alive: all 20 of his stickers now really move, wave, laugh, hug and dance.',
        'A soft sound when you send a message (Settings > Notifications and Sounds > Sound When Sending to change or turn it off).',
      ] },
      { title: 'On a phone', items: [
        'A small buzz on every long press, the moment it takes, so you know to let go.',
        'iPhone app: Audio in the + sheet opens the Files app straight away.',
        'iPhone app: tap the writing box again, or hold it, to Paste.',
      ] },
    ],
  },
  {
    id: '2026-12-02',
    date: '2 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Sign in with Google: on the website, under Sign in and Sign up.',
      ] },
    ],
  },
  {
    id: '2026-12-01',
    date: '1 December 2026',
    sections: [
      { title: 'Everywhere', items: [
        'RoarMe in Russian and German: Settings > Language.',
        'Greek brought up to date on every new screen, with shorter words in the menus.',
      ] },
    ],
  },
  {
    id: '2026-11-30',
    date: '30 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Calls ring: someone calling you now reaches your phone even when it is locked or RoarMe is closed, with its own ring.',
        'The ring inside RoarMe is heard again, with a buzz on the phone.',
        'Settings, easier: every page has its own row in the menu (Chat Folders, Devices, Data and Storage, Auto-Reply, Language, Features), with its number beside it.',
        'Devices: every place you are signed in, and on a computer Sign in with QR Code: scan it from your phone (Settings > Devices > Link a Device) and you are in, no password.',
        'Someone writing shows in the chat itself too, as three dots at the foot.',
        'Contacts wear a colour: a contact with a photo gets a page in a colour taken from it, and Edit > Style lets you pick their picture (photo, initials in colour, a RoarMoji or Roary) and the backdrop (Auto, Poster with their photo whole at the top, a colour or another photo). Only you see it.',
        'New sounds: ten more for messages, a sound for mentions and Urgent messages, a sound as your message goes, and six ringtones. Settings > Notifications and Sounds, one row for each.',
      ] },
      { title: 'On a phone', items: [
        'In the iPhone app a call now rings like a phone call: the whole screen, over the lock screen too, with Answer and Decline, and your iPhone\'s own ringtone.',
      ] },
    ],
  },
  {
    id: '2026-11-29',
    date: '29 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Bold and more, easier: tap Aa in the box where you write. Press B, I, U or S and what you type next comes out that way; press it again to stop. Selected words still change at once.',
        'Formatting Bar: turn it on in Settings > Chats > Typing and it comes up by itself over the box as you start writing, with Undo, Redo, B, I, U, S, bullets and numbers.',
        'Writing in full screen has more tools: spoiler, code, quote, and the message centred or to the right.',
        'Spoiler is back in the small bar over the box.',
      ] },
    ],
  },
  {
    id: '2026-11-28',
    date: '28 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Groups with an end: in New group, or in a group\'s profile, set a date and time and the whole group is deleted for everyone then. Everyone is told an hour before.',
        'New Group, tidier: the name and picture, Auto-Delete Messages and Temporary Group on top, then the people of your chats in letter order.',
      ] },
      { title: 'RoarMail', lab: true, items: [
        'Every mail comes in: deleted mail an account keeps hidden no longer pushes real mail out of the list, and an account that is slow to answer keeps its mail on screen.',
        'A mail you read shows as read at once, in every list, and the unread numbers drop with it.',
        'Opening a mail no longer waits behind the list checking for new mail.',
      ] },
    ],
  },
  {
    id: '2026-11-27',
    date: '27 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Contacts: hold a contact for Voice Call, Video Call and Message, in the same glass capsule as Calls.',
        'Contacts and calls under your finger show a soft grey, no odd lines.',
        'Calls: a slide goes from All to Missed before the next page, and into Messages it lands on All.',
        'The circles for picking chats are clear to see, filled with your colour when picked, and level with the pictures.',
        'Picking chats with Select works again after a long press.',
        'No scroll bars anywhere; lists no longer slide sideways.',
        'On the first screen, Back to Your Account is as wide as Sign in and Sign up together.',
        'A soft tap you can feel as a message leaves, on a reaction, a copy, a delete, a held call or contact, and as a chat slides far enough to act.',
        'If a screen ever falls over, a short line with Reload shows instead of a white page, and we are told about it.',
      ] },
    ],
  },
  {
    id: '2026-11-26',
    date: '26 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Each account on the same phone keeps everything of its own: folders, pins, drafts, appearance, settings and mail. Nothing shows in the other account.',
        'More than one account: Settings > Add Account, then switch with one tap, or hold Settings in the bar at the foot. Notifications come from all of them, and a tap opens the right account.',
        'Pulling down to refresh no longer asks for your passcode or Face ID again.',
        'The folders at the top share the bar evenly, each one centred in its own part.',
        'Calls: hold a call for Voice Call, Video Call, Message and the Contact, in a glass capsule that grows out of the (i).',
        'Calls: each call shows the name and what happened, centred; the (i) opens a glass capsule over that call with its kind, who, the date, the time and how long.',
        'A new first screen: your photo with ROARME and two buttons, Sign in and Sign up; the form slides up from the foot, everything centred. Sign up can take your mobile number too (optional), checked with an SMS code the first time you come in.',
        'Terms of Service and Privacy Policy on the sign-up page are light blue and easy to read.',
        'Settings > General > Reset All Settings, at the foot of the page: the look, notifications and sounds, chats, data and mail settings go back to how RoarMe starts. Your folders, chats, contacts and accounts stay.',
        'The round Unread button sends out soft rings, with the number in the middle.',
        'The Calls sign in the bar at the foot has the same line weight as the signs beside it.',
        'A big RoarMoji or sticker with a reaction: the reaction and the time sit side by side under it, the time never broken in two.',
        'A delivered project now stays only in PROjects > Archived Projects, out of All, Unread and every other folder. Search still finds it.',
        'Tap a reply to see the message it answers: it lights up for a moment, words, photo or anything. From the calendar the day lights up too, so you see where it starts.',
        'An empty writing box stays one line tall, also beside a project\'s Workspace.',
        'A spoiler shimmers so you know to tap it, and opens from left to right.',
        'Bold, italic, underline and strike show straight away in the box you write in, with no asterisks to see.',
        'PROjects: a new project group no longer takes your whole team by itself. Add All Team in the group\'s Members or in Project Settings brings them in with one tap, each in their own chats.',
      ] },
      { title: 'On a computer', items: [
        'Arrow keys: left and right change folder, up and down open the chat above or below. While writing, hold Option (Alt on Windows).',
        'PROjects in the Mac and Windows apps: the Workspace can open in a window of its own. It sits snapped to the right of the chat window and moves with it; drag it away to keep it apart, for example on a second screen. Back into the chat window brings it home.',
        'Unlock with Touch ID in the Mac app: Settings > Privacy and Security > Passcode lock. The lock asks for your finger as soon as RoarMe opens; the passcode still works.',
      ] },
      { title: 'RoarMail', lab: true, items: [
        'ROARMAIL: Junk, Trash, Sent, Drafts and Archive are read ahead in the background, so they open at once.',
        'Mail answers faster: what you tap no longer waits behind mail being fetched in the background, and long folders scroll lighter.',
        'Mail stays in step with your other devices: new mail shows by itself every half minute, and mail deleted elsewhere goes. A slide right anywhere on an open mail takes you back.',
        'The buttons that come out when you slide a mail (Read, Star, Move, Block, Trash) work again.',
        'Mail is quicker: RoarMe now keeps your mail accounts connected, so reading, deleting and moving mail no longer waits for a fresh sign-in each time.',
        'Mail goes at once: Delete, Move, Junk and Empty Trash or Junk take the mail away the moment you tap, and the server catches up in the background.',
        'All Mail at the foot of a folder brings every mail in it, and More Results brings the rest of a search.',
        'A tap on Mail at the foot always takes you to the start of your mail.',
        'New mail notifies you the moment it arrives, with the sender, the subject and a line of it, even with RoarMe closed; a tap opens that mail. Settings > ROARMAIL > Notifications turns it off, for all or for one account. Blocked senders and Junk stay quiet.',
        'Settings > ROARMAIL has the settings of RoarMail on the computer: Mark as Read, Privacy Mode, Block Trackers, Clean Links, Undo Send, Full Slide, quotes in colours and more.',
      ] },
    ],
  },
  {
    id: '2026-11-25',
    date: '25 November 2026',
    sections: [
      { title: 'RoarMail', lab: true, items: [
        'RoarMail inside RoarMe: turn it on in Settings > ROARMAIL and Mail joins the bar at the foot. Add Gmail, iCloud, Outlook, Yahoo or any mail, read, reply and keep your inbox tidy.',
      ] },
      { title: 'Everywhere', items: [
        'Calendar in every chat: tap a day like November 23 to see every day with its photos, jump to one, or select days and clear them.',
        'Pull down to refresh now catches on every page, and inside Mail too.',
        'Slide right to go back works on every page, even when your finger starts on a button or a colour; from the screen\'s left edge it always goes back.',
        'Sliding a chat or a mail sideways is steadier: the whole row moves with your finger and its buttons come in whole from the edge, never over the words.',
        'Pull down to refresh on Settings, Calls, Media and the mail too; you come back to the same page.',
        'Unread shows only chats again. Tap the dots there to select several: Delete, Read, Move, Archive.',
        'RoarTransfer: a file that got stuck on its way up (100% and nothing more) now goes on another way by itself and arrives.',
        'Pull to refresh keeps you where you were: the same tab, folder, chat or Settings page.',
        "PROjects: the Production Hub's Calendar in a project's Overview, above the Team: the month with its dots, the day's events, All types, Not available and +, with everything you see in the hub.",
        'Make the Ordino: its + also lets you add an ordino by its link, so it takes no line of its own.',
        'ALL stays blue while anything is unread, whichever folder you are in.',
        'The folder bar slides sideways easily when there are many folders.',
        'PROjects Overview: Video Chat, Voice Call and Schedule in a slim row right under the tabs; the Calls tab is gone.',
        'Settings, alike everywhere: Microphone, Camera and Speakers as rows; Media with the same head as every page; What\'s New with its choices in the middle; red words and chosen choices that read by Night; the brand at the foot of Settings whole above the bar.',
        'PROjects background: one picture for all projects, and any project can still have its own (Project Settings > More > Background).',
      ] },
      { title: 'On a phone', items: [
        'The iPhone app stays upright when you turn the phone on its side.',
      ] },
      { title: 'RoarMail', lab: true, items: [
        'Conversations is a sign in the bar over the mails again, and the signs there stand evenly, in from the edges.',
        'Add Account at the foot of Mailboxes: Gmail, iCloud, Outlook, Yahoo, AOL or any mail, with the steps each one asks for, or Import from RoarMail on your computer.',
        'An open mail keeps room at its left and right edges, so the words never touch the screen.',
        'On a computer, Settings > RoarMail shows what RoarMail is, with the download for Mac and Windows.',
        'A mail wider than the screen is drawn smaller to fit whole, no longer cut at the sides.',
        'The filter bar stays at the top while you scroll the mails.',
        'Settings > RoarMail > Show: the sender and the subject, the sender only, or the subject only.',
        'Search sits at the top beside the +, on every page of the mail. Conversations moved to Settings > RoarMail, so the bar over the mails is shorter.',
        'Swipe between the tabs at the bottom in their order: Contacts, Calls, Messages, Mail, Settings.',
        'The dots at the top work for the page you are on: edit the mailboxes, move folders up or down, select several mails, or the open mail\'s menu.',
        'With one account, RoarMail opens straight on its folders.',
        'A mail\'s long-press menu stands in the middle of the screen.',
        'The + at the top right is back, and inside RoarMail it starts a new message.',
        'No more bar with the name over the mail: back is at the top left, beside the dots.',
        'RoarMail moved from the folders at the top to the bar at the bottom: Mail, right of Messages, with its unread count. The bar stays the same inside the mail; tap Mail there to go back to your accounts. Mail no longer stands in Unread.',
        'Inside RoarMail the top reads ROARMAIL.',
        'Inside RoarMail the bar at the bottom is Contacts, New Mail and Settings. Contacts lists everyone with an email; tap one to write to them.',
        'Every account shows its address under its name, and the unread counts stand in one line.',
        'Over the mails one bar, as wide as the folders: back and the filters; no Unread filter, unread mail shows anyway.',
        'RoarMail settings that work, and more: Preview Lines, Sender Pictures, Mail in Unread, Check Every, Quote in Replies, Send New Mail From, an account in All Inboxes or not, how much is kept.',
        'Junk: mail from blocked senders leaves the Inbox by itself; Blocked Senders with Unblock; hold a mail for Move to Junk, Not Junk and Block @domain.',
        'Writing a mail as Apple\'s Mail: a full, clean page, X and a round Send at the top, To with + for your contacts, Cc/Bcc and From folded in one line, Subject with the clip, then the whole page for your words.',
        'Pick several mails: hold a mail and choose Select, tap the others, then Read, Star, Move, Junk or Delete for all of them.',
        'RoarMail is a place of its own: it slides in, the folder bar steps aside for the mail\'s own bar, and RoarMe in the bar at the bottom slides you back to your chats. Mail there takes you back to all your accounts; New Mail is the + at the top right.',
        'Edit Mailboxes: the dots at the top left inside RoarMail. Tick what shows, drag to reorder, and add All Sent, All Drafts, All Trash, All Junk, All Archive, Flagged, Unread, Attachments or Today.',
        'Slide right goes back on every RoarMail page, inside an open mail too.',
        'Every head in RoarMail is the same slim bar: an account\'s folders, an open mail and Contacts.',
        'Slide a mail from the right edge of the screen: Read, Star, Move, Block and Trash come out and stay until you tap.',
        'Hold a mail: Reply, Reply All, Forward, Move To, Archive, All From This Sender, Block Sender and Delete.',
        'New Mail: the round pencil at the bottom right of every RoarMail page. Reply and Forward from an open mail; a forward carries its files.',
        'Eight filters under the folder name: Search, Unread, Starred, Attachments, Conversations, one day, oldest first, one sender.',
        'Empty Trash and Empty Junk.',
        'Senders in your contacts show with the name and photo you have for them.',
        'Faster: the newest mail and every unread one are fetched in the background, so they open at once.',
        'Unread holds your mail too, mixed with the chats by time; All, Chats or Mail at the top.',
        'Settings, RoarMail: your accounts, reading, actions, signature and the mail kept on this phone.',
      ] },
    ],
  },
  {
    id: '2026-11-24',
    date: '24 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Group pictures: a group with no photo wears the same round as a person with no photo, with the group sign in it, always the same colour for the same group.',
        'Group names in bold or italic show their first letter properly, not a box with a question mark.',
        'Archived is a word again in the folder bar, as every other folder.',
        'Empty folders made calm: one line and one glass button, Add Chats.',
        'On the computer, the welcome screen is only ROARME with by THEMADLIONS under it.',
        "A group's page no longer slides sideways on a phone, and in a PROject the Pre, Prod and Post choices sit under each name.",
        'On a computer the two panels have no white outline any more: the glass glows softly from its edges instead.',
      ] },
      { title: 'On a phone', items: [
        'Transfer: the Transfer button no longer hides under the bar at the foot of the + sheet.',
        'Transfer: while it uploads the ring keeps moving, a piece that hangs starts again by itself, and Stop and Keep Chatting stand side by side in the middle.',
        'Transfer: a file the phone no longer lets RoarMe read says so at once (pick it again), instead of trying for a minute and a half.',
        'The + sheet: it opens at two thirds of the screen, drag it up to fill the screen and down to bring it back or close it.',
        'Media: the camera is the first square of your photos, and Recents at the top opens your albums.',
        'Files: a tab of its own, with search, kinds, sort, list or grid, and several sent files picked at once to send again.',
        'The bar at the foot of the sheet is one frosted capsule.',
        'Chat Folders: drag a folder up or down by its dots to change the order of the tabs.',
      ] },
    ],
  },
  {
    id: '2026-11-23',
    date: '23 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Roary: our own sticker character, a plush lion cub in 20 poses that move. Tap + and choose RoarMoji, he is at the top.',
        'RoarMoji: our own 3D emoji that move, drawn wherever you send an emoji, big when a message is only emoji, and in reactions. Tap + and choose RoarMoji for all of them, with ten film cameras.',
        'Unread: when something is new the chosen folder lights up in your colour. Slide the folders to the right and a round button with the number appears under them; tap it for your unread chats.',
        'Archived is a round sign with three binders at the right of the folders.',
        'PROJECTS is written in capitals everywhere: PRO in gold and bold, JECTS thin.',
        'Earlier messages in groups: when you add people, an admin chooses whether they see the chat from before. The clock beside each member turns it on or off later.',
        'Folder colours: a round colour button beside B I U S in Edit Folder gives the folder name a colour of its own.',
        'Passcode: it opens as soon as the last digit is right, no OK. Each device keeps its own passcode.',
        'PROJECTS is now in the same lettering as the RoarMe wordmark, as tall as the other folders.',
      ] },
      { title: 'On a computer', items: [
        'Unread with a mouse: point at the folders and the round Unread button peeks out at the left; click ALL to bring it out, click again to put it back.',
      ] },
    ],
  },
  {
    id: '2026-11-22',
    date: '22 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'PROjects: a gold PROjects folder. Turn a group into a project from its long-press menu.',
        'Production Hub: link RoarMe to your production hub in Settings, PROjects. Projects stay the same on both sides, and PROjects is free for now.',
        'From the Hub: a project shows the hub\'s cover picture, its locations\' photos and its songs, which play in RoarMe.',
        'Archived Projects: delivered projects fold away at the foot of PROjects.',
        'PROjects is off to start: turn it on in Settings, PROjects, and the gold folder shows.',
        'Project chats: a project group has three chats, Pre Production, Production and Post Production. Admins choose who sees which; only Pre Production sees the Workspace.',
        'Project Settings on one page: Mark as Delivered on top, the details in one line, the stage as three choices.',
        'Unlink: untie a project from the hub in its settings. Deleting on one side only unlinks the other.',
        'Hub Member: with your hub linked, make a contact a member of your hub from their card and pick their category; put in a project group, they land in that category\'s chats.',
        'Add people suggests the people you talk to from the first letter.',
        'Banner: a project\'s cover banner is off to start; turn it on in Project Settings, More.',
        'Send from the Workspace: photos, videos, files, songs, places, links, locations and the ordino have a send arrow: pick Pre Production, Production or Post Production, or another chat or person.',
        'Hub Member is on a person\'s page too.',
        'Ordinos from the Hub show in the project by themselves, and Add Ordino Link puts in any ordino\'s link.',
        'Workspace background: upload your own picture in Project Settings, crop it and set its opacity; the whole team sees it.',
        'Appearance on one page: one preview on top shows every change, then Colour, Messages and App.',
        'Every member of a project sees its Overview, to look and listen.',
        'Hub Members join every new project in their category.',
        'Notices: when you are put on a task, a task of yours is done, or it is due tomorrow, a slim line comes into the project\'s chat for you alone, with the sound.',
        'A project has its own workspace: media, files, Location Scout, calls, links, tasks, and Admin for budget and fees.',
        'The project\u2019s Overview gives a taste of everything: small thumbnails, then the latest documents, locations, links and tasks.',
        'The project\u2019s banner is calmer: its name on your own photo or the theme\u2019s colour, the shoot day under it.',
        'Songs show their real waveform, finer, read from the sound itself.',
        'Project tasks are one list: each task has its own status, due date, priority, people and subtasks; Completed folds away.',
        'Type @ in a new task to give it to someone in the group.',
        'A project\u2019s Files has a menu of the kinds there are: PDF, Documents, Music and the rest.',
        'Production Hub, in Settings: link RoarMe to your production hub once, and every project here is a project there, both ways, with tasks, locations, stage and shoot day kept the same.',
        'Project settings are a page now. Project Info holds the details, brief, stage and the Shoot Day.',
        'Your address book: contacts with phones, emails, addresses and groups, import and export as .vcf.',
        'Archived is a drawer icon, always at the right end of the folder bar.',
        'Five new colours in Appearance.',
        'A project\u2019s Admin shows its People: how often each one came in, for how long, and what they sent. Its parts fold away with an arrow.',
        'Customer Service, in Settings, for the messages people send to RoarMe.',
        'This page, with what each update brought.',
      ] },
      { title: 'On a phone', items: [
        'In a project\u2019s chat the head shows the project\u2019s title and Project side by side; Project opens the workspace.',
        'The workspace pages fit the screen, with a slide between tabs.',
        'The number of unread messages on RoarMe\u2019s icon.',
      ] },
      { title: 'On a computer', items: [
        'A right click on a chat shows only its menu, with Preview Messages in it.',
        'Import from Telegram: bring a chat\u2019s history and files into RoarMe, from the profile\u2019s More.',
        'Anything dropped into a chat is sent straight away.',
        'A project\u2019s chat keeps its full name in the head, and the workspace stays beside it even in a narrow window.',
        'A tap on a project chat\u2019s name shows or hides the Workspace beside it.',
        'The Workspace\u2019s tabs are plain words, in your order.',
      ] },
    ],
  },
  {
    id: '2026-11-21',
    date: '21 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'The photo and video editor: crop, draw, adjust, looks, and trim for videos.',
        '\u201ctyping\u2026\u201d in the chat list and in the chat\u2019s head.',
        'Videos play in the chat by themselves, muted, and open full screen with a tap.',
        'Long-press menus redrawn, with the background softly blurred.',
      ] },
      { title: 'On a phone', items: [
        'RoarMe\u2019s own camera, with photo, video and dual, and pro controls.',
        'Pinch to zoom the photo library.',
      ] },
    ],
  },
  {
    id: '2026-11-20',
    date: '20 November 2026',
    sections: [
      { title: 'Everywhere', items: [
        'Your status: Online, Away, Do Not Disturb, Invisible, or a status of your own.',
        'Hold Send for Send Without Sound, Schedule Message and Locked Message.',
        'Birthdays: a small bar on the day, with Wish.',
        'Share Battery, if you want your contacts to see it.',
      ] },
    ],
  },
]

const SEEN = 'roarme-news-seen'
const seen = () => { try { return localStorage.getItem(SEEN) || '' } catch { return '' } }
const markSeen = () => { try { localStorage.setItem(SEEN, newest().id) } catch { /* private window */ } }

// B of the sample https://claude.ai/artifact/AU8jUvGrMNKYDnFRb4ijGD (Alex, 22 Nov): a quiet timeline, each change a dot on a
// fine line, its first words in bold (what comes before ": " when it is short), and All / Phone / Computer to filter
const WHERE = { 'On a phone': 'phone', 'On a computer': 'computer', RoarMail: 'phone' }
// pro: what the App Store's copies say nothing of
const itemsOf = (n) => (n.sections || [{ title: '', items: n.items || [] }]).filter((g) => (!g.lab || newsLabOn()) && (!g.pro || !store())).flatMap((g) => g.items.map((t) => ({ t, w: WHERE[g.title] || 'all' })))
// the newest entry with something for this person (an entry of lab lines alone is nothing for everyone else)
const newest = () => NEWS.find((n) => itemsOf(n).length) || NEWS[0]
function Line({ t: en, w, showTag }) {
  const t = lang() === 'el' ? NEWS_EL[en] || en : tr(en)
  const i = t.indexOf(': ')
  const head = i > 0 && i < 42 ? t.slice(0, i) : ''
  return (
    <li className="wn-i" data-raw="">
      {head ? <><b>{head}.</b> <span className="wn-d">{t.slice(i + 2, i + 3).toUpperCase() + t.slice(i + 3)}</span></> : <span className="wn-d">{t}</span>}
      {showTag && w !== 'all' && <span className="wn-tag">{lang() === 'el' ? (w === 'phone' ? 'Κινητό' : 'Υπολογιστής') : tr(w === 'phone' ? 'Phone' : 'Computer')}</span>}
    </li>
  )
}
function Entry({ n, where = 'all' }) {
  const d = new Date(`${n.id}T12:00:00`)
  const all = itemsOf(n)
  const list = where === 'all' ? all : all.filter((x) => x.w === where)
  if (!list.length) return null
  return (
    <section className="wn-entry">
      <div className="wn-date"><b>{d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</b><span>{d.getFullYear()}</span></div>
      <ul className="wn-tl">{list.map((x) => <Line key={x.t} t={x.t} w={x.w} showTag={where === 'all'} />)}</ul>
    </section>
  )
}
function WhereSeg({ where, setWhere }) {
  return (
    <div className="wn-seg" role="tablist">
      {[['all', 'All'], ['phone', 'Phone'], ['computer', 'Computer']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={where === k} className={where === k ? 'on' : ''} onClick={() => setWhere(k)}>{l}</button>)}
    </div>
  )
}

// the window, once after an update
export function WhatsNewHost() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (seen() === newest().id || seen() > newest().id) return undefined
    // after the app has settled, in sight, with no other window or the lock over it; tried again until it can show
    let t = 0
    const tryOpen = () => {
      if (seen() === newest().id || seen() > newest().id) return
      if (document.hidden || document.querySelector('.modal-back, .lock, .prs2')) { t = setTimeout(tryOpen, 1500); return }
      setOpen(true)
    }
    t = setTimeout(tryOpen, 1500)
    const vis = () => { if (!document.hidden) { clearTimeout(t); t = setTimeout(tryOpen, 800) } }
    document.addEventListener('visibilitychange', vis)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', vis) }
  }, [])
  const [where, setWhere] = useState('all')
  if (!open) return null
  const close = () => { markSeen(); setOpen(false) }
  const kinds = new Set(itemsOf(newest()).map((x) => x.w))
  return (
    <Modal title="What's New" onClose={close} foot={<button type="button" className="btn btn-main wn-ok" onClick={close}>Got It</button>}>
      <div className="wn">
        {kinds.size > 1 && <WhereSeg where={where} setWhere={setWhere} />}
        <Entry n={newest()} where={where} />
      </div>
    </Modal>
  )
}

// Settings > What's New: every update
export function WhatsNewPage() {
  const [where, setWhere] = useState('all')
  useEffect(() => { markSeen() }, [])
  // a slide left or right goes All > Phone > Computer; on All a slide right still goes back out of the page (Alex, 13 Dec 2026)
  const swipe = useRef(null)
  useTabSwipe(swipe, ['all', 'phone', 'computer'], where, setWhere)
  const shown = NEWS.filter((n) => itemsOf(n).length && (where === 'all' || itemsOf(n).some((x) => x.w === where)))
  return (
    <div className="wn wn-page" ref={swipe} data-tabs-swipe={where === 'all' ? '' : 'mid'} style={{ minHeight: '72vh' }}>
      <WhereSeg where={where} setWhere={setWhere} />
      {shown.length ? shown.map((n) => <div key={n.id} className="set-box wn-box"><Entry n={n} where={where} /></div>) : <p className="wn-none">Nothing just for this one yet.</p>}
    </div>
  )
}
