import { useEffect } from 'react'
import { locale } from './i18n.js'
import { Wordmark } from './ui.jsx'
import { appUrl } from './lib.js'
import { legalTitle } from './legalTitle.js'

/* Privacy Policy and Terms of Service (17 Oct 2026; 5 Dec: Apple and Google sign-in, QR, CallKit, link previews, call limits; 4 Dec: Roar for Claude; 23 Nov: PROjects, the Production Hub and the $; brought up to date 15 Nov for the App Store: phone number and SMS,
   contacts as hashes, location and live location, camera / microphone / photos, Apple push, group calls, reports,
   deletion inside the app; before that 25 Oct: emails, notifications, LiveKit calls,
   RoarTransfer on Cloudflare R2, folders synced, the other apps on the same account). Written to match what RoarMe really does: it keeps only what the
   chat needs, has no ads, no trackers and no outside analytics (its own daily count is told), and sells nothing. Greek when the app is in Greek.
   Shown in Settings > General, and as public pages: ?legal=privacy and ?legal=terms. */

const UPDATED = { en: '2 January 2027', el: '2 Ιανουαρίου 2027' }
// The company behind RoarMe, in the same words as every other text of ours (themadlions.com/legal, roarstars.com/terms)
const FIRM = {
  en: 'MAD LIONS LTD (МАД ЛАЙЪНС ЕООД), EIK 203955731, 22 Vasil Mechkuevski Street, 2700 Blagoevgrad, Bulgaria',
  el: 'MAD LIONS LTD (МАД ЛАЙЪНС ЕООД), EIK 203955731, 22 Vasil Mechkuevski Street, 2700 Blagoevgrad, Βουλγαρία',
}
const CONTACT = 'info@themadlions.com'

const DOCS = {
  privacy: {
    en: {
      title: 'Privacy Policy',
      lead: 'RoarMe is a chat app by THE MAD LIONS, on the web and on iPhone. In short: we do not sell your data, we show no ads, we use no trackers and no outside analytics, we do not track you across other apps or websites, and we do not read or profile your messages. We keep only what the app needs to deliver your chats, and you can delete it at any time from inside the app.',
      sections: [
        ['What we keep, and why', [
          'Your account: email address, a password (stored only as a secure hash by our database provider), your @username and display name and, if you add them, a profile photo (it can also be a GIF or a video of up to 6 seconds, kept with no sound), an "about" line and a name colour. We need these so you can sign in and people can find you.',
          'Coming into a group by its link, as a guest: only the name you write. No email and no phone number are asked. Before you join, the page shows the group\'s name and picture, how many people are in it and who invites you. So that no one fills groups with made-up guests, we keep your internet address for one day, only as a code that cannot be turned back. A guest is deleted, with all of theirs, within about an hour after the last group they came to is gone; if you keep your place with an email, Apple or Google, you have an account like any other.',
          'Signing in with Apple or Google, if you choose it: Apple or Google tells us your email address and, if you allow it, your name; we never receive your Apple or Google password. Signing in on a computer with a QR code uses a one-time code that lasts two minutes and is deleted after use.',
          'Your phone number, only if you choose to add it. It is checked with a one-time code sent by SMS and is used so that friends who have your number can find you. You can remove it in Settings > Account, and turn off Let People Find Me in Settings > Privacy and Security.',
          'What you send: messages, photos, videos, voice and video messages and files, and what you share in a chat (a place, a live location, a contact card, an event, a call), with reactions, pins, reminders, scheduled messages and the time each chat was last read. We keep them so they reach the people in the chat and stay in your history.',
          'GIFs (optional): the GIFs you find through the GIF button come from KLIPY (klipy.com), a separate service. When you open that window, search in it, or see a KLIPY GIF in a chat, your device asks KLIPY for it directly, so KLIPY sees the words you search for, your IP address and the kind of device, as any website does. We send it no name, account, number that marks you, or anything from your chats. The message keeps only the GIF\'s address and title. The last ones you sent are remembered on your device. A GIF you make from your own video is sent like any video, and a copy without sound is kept in My GIFs, which only you can see, until you delete it or your account.',
          'Group pictures made with AI (optional): when you choose Create with AI, the group\'s name or the words you type go to Cloudflare, whose AI makes the picture for us. Cloudflare says it does not keep them after the answer and does not train AI with them. We ask you before the first time. We keep only how many pictures you made that day, never the words. A picture you choose is kept as the group\'s photo, like any other.',
          'Your "last seen" time, if your privacy settings allow it to be shown, and the list of people you have blocked.',
          'Your chat folders and the names you give your contacts, so they are the same on every device you use. Your other settings (theme, chat colours, wallpaper and similar) stay on your own device, apart from what the daily count below names.',
          'A daily count, our own: that you opened RoarMe that day and how many times, on which kind of device (iPhone, web, computer) and version, the language, Day or Night and the main colour. Only the RoarMe team sees it, as numbers, to know what to fix and what to make better. It says nothing about your chats or whom you talk with, it goes to no one else, each day is deleted after 90 days, and all of it is deleted with your account.',
          'Visits to the pages of roarme.app that need no account (never the app itself): which page opened and for how long, the page before it here, where a link you pressed leads, how far down the page you went, how fast it opened and any error in it, the site or the link you came from, the kind of device, the system, the browser, the language, and the country and city your connection seems to be in. Cloudflare works out the place from your IP address as the visit arrives, and we do not keep the address. Nothing is stored in your browser for this and there is no name in it.',
          'Your address book, if you use it: the contacts you add or import yourself (names, phone numbers, emails, addresses, birthdays, websites, notes, groups and a photo). Only you can see it; it is kept so you have it on every device, and you can export it as a .vcf file or delete any contact at any time. Contacts read from your iPhone are added only when you choose Import, or when you turn on Contacts sync (the app asks once; Settings > Contacts): then your iPhone\'s contacts that have a phone number or an email are kept in your address book, each linked to its iPhone contact, and contacts new or changed on your phone are sent when you open the app, at most once a day. A contact you save in RoarMe goes into your iPhone\'s Contacts only if you say yes, or choose Always. Deleting a contact in RoarMe never deletes it from your phone, and Remove Uploaded Contacts takes everything that came from your phone out of your account. Nothing is sent to the people in it.',
          'Projects, if a group is made one: its stage, dates, brief and details (such as artist, title, category and budget), tasks, location scouting (places, addresses, contact names and numbers you enter, notes and photos), ordinos linked to it and a cover picture. Every member of the group can see and change these. The project\'s admin side (budget, expenses, who worked on it and their fees) is seen only by the group\'s admins and the members they choose, and so is how often each member opened the project and for how long. All of it is deleted when the group stops being a project or is deleted.',
          'PROjects (optional, off until you turn it on): a project group has three chats (Pre Production, Production, Post Production); the group\'s admins choose who sees which, and only those in Pre Production and the admins can change the project; everyone in the group can see its Overview (song, ordino, open tasks and the team). A background picture a member uploads for the project is seen by everyone who sees it. Notices about tasks (put on a task, a task done, a task due) are shown only to the person they concern. Someone who linked a Production Hub can mark contacts as Hub Members with a category; these people are added to that person\'s new project groups in that category.',
          'Production Hub: if a project is tied to a Production Hub (The Mad Lions\' production tool, a separate service you link with a key), its title, stage, shoot day, category, tasks and locations are kept the same on both sides, and the hub\'s cover, songs, location photos and published ordinos are shown in RoarMe. When you use the $ in a project\'s chat, what you enter (a payment: description, role, amount, status, notes; or an expense: amount, VAT, what for, category, shop, date, who paid, notes and the photo or PDF of the receipt) is sent to that hub, where you are found by your RoarMe email; it is kept there under the hub\'s own terms.',
          'Roar for Claude (optional): if you add the Roar connector to Claude (Anthropic\'s assistant) and sign in on its page at connect.roarme.app, Claude can, only when you ask it, read and search your mail in the accounts you have in RoarMe, your chats and your PROjects, and see your RoarTransfer transfers; read and change your RoarList shot lists, with their pictures, floor plans and script; write mail drafts into the account\'s Drafts folder and replies into a chat\'s writing box, which are never sent for you; mark and move mail; and add or change a project\'s tasks. Your password is not given to Claude: it gets a key that works only as you and sees only what you see in RoarMe; the connector keeps none of your mail or messages. What Claude reads is handled by Anthropic under its own terms. Disconnect Roar in Claude\'s settings to stop it at any time; an unused key ends after 60 days.',
          'Reports: if you report a message or a person, we keep the report, your note and a copy of the reported message so we can review it. Reports are seen only by RoarMe\'s administrator.',
          'Errors and backups: when RoarMe breaks on your device it sends us what went wrong (the error, the screen, the kind of device and system), never your messages or files. To keep RoarMe safe we copy its database once a day (the newest ten copies are kept, seen only by RoarMe\'s administrator), keep a second copy of it and of the files you send in private storage at Cloudflare in Europe (what you delete leaves that copy within 30 days, and the copies of the database within 60) and look over it for spam, fake accounts and attacks.',
        ]],
        ['What we do not collect', [
          'No advertising identifiers, no ads, no tracking cookies, no outside analytics or crash-reporting tools, and no tracking across other companies\' apps or websites.',
          'We do not sell, rent or share your data with anyone for marketing, and we do not use your messages to build a profile of you or to train any AI.',
        ]],
        ['Your contacts (iPhone app)', [
          'Find Friends From Your Contacts works only if you start it and allow access to your contacts. The email addresses and phone numbers in your address book never leave your phone: the app turns each one into a one-way code (a SHA-256 hash) on the phone and sends only those codes, to see which ones belong to RoarMe users who allow being found. We do not keep the codes you send, and Find Friends never stores your address book (only Contacts sync does, if you turn it on). If you invite someone, the invitation goes by your phone\'s own Messages app.',
        ]],
        ['Your location', [
          'Your location is read only when you open Location in a chat and allow it. Send Location sends one place, as a message like any other.',
          'A Locked Message keeps its words on our servers until it opens: at the time you chose, or when a person in the chat is within the place you chose. To check the place, their phone sends its position once, when they press I’m Here; it is compared and not kept. One sent with Face ID is opened by the reader’s own device: their face or finger never reaches us. Where there is no Face ID, their RoarMe password opens it, or a number we send to their own email, kept scrambled and good for ten minutes.',
          'A Roary (a photo or a video that opens once, for 15 seconds) is kept on our servers until everyone in the chat has opened it, or for 14 days at most; then it is deleted, usually within a quarter of an hour. It is not in our second backup. We note who opened it and when; the message itself leaves the chat 2 minutes after the last person has opened it, and that note with it, usually within half an hour. In the iPhone app a screenshot or a screen recording of an open Roary is noticed and told to the chat; the picture taken never reaches us.',
          'Your birthday (day and month, and the year if you add it) is kept only if you add it in your profile; your contacts see the day and month unless you choose Nobody, and the year is shown to nobody. Share Battery is off until you turn it on; then, while RoarMe is open, your battery level and whether it is charging are kept and shown on your profile to the people you chose.',
          'Live Location sends your position again and again for the time you choose (15 minutes, 1 hour, 8 hours or until you stop it), and only while RoarMe is open on your phone. The people in that chat see it move. It stops when the time ends or when you press Stop Sharing; the last position stays with the message until the message is deleted.',
        ]],
        ['Camera, microphone and photos', [
          'RoarMe uses the camera and the microphone only when you take a photo or video, record a voice or video message, or are on a call, and your photo library only when you choose photos or files to send. Nothing is recorded or uploaded without your action.',
          'Photos you send from the Gallery are made smaller on your device before they are sent; files sent from File are sent exactly as they are.',
        ]],
        ['Emails, SMS and notifications', [
          'We email you to confirm your account and reset your password and, if you leave it on, to remind you of unread messages. These emails are sent through Resend and never contain what the messages say. Every reminder has a link that turns them off.',
          'If you add a phone number, the verification code is sent by SMS through Twilio, which receives your number for that purpose only.',
          'If you turn on notifications, your device gives us an address for it (a push token). In a browser, each notification is encrypted for your device before it leaves our server. In the iPhone app, notifications are delivered by the Apple Push Notification service. A notification shows who wrote and, if you allow previews, the start of the message; you can turn previews off in Settings > Notifications and Sounds.',
        ]],
        ['Calls', [
          'Voice and video calls, group video chats and call links connect through LiveKit, our call service, or directly between the devices (WebRTC), helped by connection servers of Google and Cloudflare. They are encrypted in transit and we never record or store them. These services see the devices\' IP addresses for the length of the call. We keep the call log (who called whom, when, and how long).',
          'In the iPhone app an incoming call rings on the iPhone\'s own call screen (CallKit). For that your iPhone gives us a separate call token (Apple VoIP push), used only to ring you and deleted when you sign out.',
        ]],
        ['RoarTransfer', [
          'Large files you send with RoarTransfer are stored with Cloudflare R2. You choose how long their link lasts (1, 3 or 7 days); when it ends the file is deleted within the hour. For a video or picture sent in a chat, your device also makes a smaller copy and a still for playing it there; they are stored with Supabase and deleted soon after the transfer ends. Each file can be downloaded a limited number of times.',
          'A download link works for anyone who has it until it ends. Share it only with people you want to have the file. RoarTransfer has its own Privacy Policy at roartransfer.com/privacy.',
        ]],
        ['RoarMe Pro', [
          'If you have RoarMe Pro, files over 150 MB that you send in a chat are stored with Cloudflare R2, and only the people in that chat can open them. They stay for as long as you have Pro and their message is there. When Pro ends they stay for 14 more days, we email you before they go, and then they are deleted.',
          'Payment is taken by Paddle.com, the reseller and Merchant of Record, under its own privacy policy. We never see your card. Paddle tells us which account the subscription belongs to, its plan, its dates and whether it is active, and we keep that so your account has Pro. If we give you Pro as a gift, we keep until when, and that you have seen the card that says so. Your name in gold shows others that you have Pro; you can hide it.',
        ]],
        ['When you use other services', [
          'The map in Location is OpenStreetMap\'s, and place names and search come from OpenStreetMap\'s Nominatim service. It receives the area of the map being shown (and what you search for) with your IP address, never your name or account.',
          'A video link (YouTube, Vimeo) plays in that service\'s own player, which then receives your IP address under its own policy.',
          'Link previews: when a message has a web address, our server fetches that page once to show its picture and title, so the site sees our server and not you. The preview is kept for 7 days, and the sender can remove it from the message.',
        ]],
        ['Where your data is, and who sees it', [
          'Accounts, messages and files are stored with Supabase, our database and storage provider, in London, United Kingdom; RoarTransfer files and the big files of RoarMe Pro with Cloudflare R2. The website is served from GitHub Pages. These providers, and Resend, Twilio, LiveKit, Apple and Google for the parts named above, act on our behalf and keep short technical logs (such as IP address and device type) for security and to keep the service running.',
          'To run RoarMe and keep it safe, its administrator at The Mad Lions can see the list of accounts (name, @username, email, when they joined and were last seen), the details of files sent (name, size, type, when, by whom, how often downloaded) and the reports people send. Never what other messages or files say.',
          'Data is encrypted in transit (HTTPS) and at rest by our providers. Messages are not end-to-end encrypted, except text written while Encrypted Chat is on in a chat: that is encrypted on the device and only the devices of the people in that chat can read it, not RoarMe. Photos, files and voice messages are never end-to-end encrypted.',
          'Your RoarMe account also is your Roar Account: it signs you in to every Roar app. Each of them has its own policy for what it keeps, at themadlions.com/legal.',
          'Mail (ROARMAIL): only if you add a mail account in RoarMe, or press Send to RoarMe in RoarMail on your computer, that mail account\'s password (or its Microsoft sign-in) is checked once against its mail server and kept encrypted in Supabase Vault, so RoarMe can read that account\'s mail from its mail server for you and send the mail you write there through it. Nobody can read the password back, not even you; the mail itself is fetched each time you look and is not stored by us; the newest mails and the ones you opened are kept on your phone so they open at once, until you clear them or sign out. Block Sender adds the sender to your block list (the one RoarMail keeps in your Roar Account, or one of its own in RoarMe if you do not use RoarMail). Removing the account in Settings > ROARMAIL, or Remove from RoarMe in RoarMail, deletes the password at once. With Notifications on (Settings > ROARMAIL), our mail server keeps your Inbox connected and, when a mail arrives, sends your devices a notification with its sender, subject and first line; only the number of the newest mail told about is kept.',
        ]],
        ['How long we keep it, and how to delete it', [
          'Messages stay until they are deleted. You can delete your own messages for everyone, clear a chat, and turn on Auto-Delete in any chat so that messages older than the time you pick are removed.',
          'Settings > Account > Delete My Account deletes your account at once, inside the app: your profile, phone number, contacts, folders, push tokens and your one-to-one chats. Messages you sent in groups stay for the other members, shown without your name. If you were a group\'s only admin, everyone else in it becomes an admin; a PROject whose only admin you were is deleted for everyone.',
          'When the only admin of a group leaves it, the group and all its messages are deleted for everyone in it. The app says so before.',
          'Devices that stay unused for a long time are signed out automatically. Server logs are kept by our providers for a short time only.',
        ]],
        ['Your rights', [
          'Under the GDPR you can ask to see, correct, export or delete your data, and you can object to its use. Write to ' + CONTACT + ' and we will answer within one month. You can also complain to the Bulgarian Commission for Personal Data Protection (www.cpdp.bg) or to the authority of the EU country where you live (in Greece, www.dpa.gr).',
          'We process your data to provide the service you asked for (your account and chats), on your consent where the app asks for it (contacts, location, camera, microphone, notifications, which you can withdraw in your device\'s settings), and for our legitimate interest in keeping RoarMe safe (reports and security logs).',
        ]],
        ['Age', [
          'RoarMe is for people aged 15 and over, and is not directed at children.',
        ]],
        ['Changes', [
          'If we change this policy we will update the date above and, for important changes, tell you in the app.',
        ]],
        ['Contact', [
          'The controller of your personal data is ' + FIRM.en + ' (THE MAD LIONS) · ' + CONTACT,
        ]],
      ],
    },
    el: {
      title: 'Πολιτική Απορρήτου',
      lead: 'Το RoarMe είναι μια εφαρμογή συνομιλίας της THE MAD LIONS, στο web και στο iPhone. Με λίγα λόγια: δεν πουλάμε τα δεδομένα σου, δεν δείχνουμε διαφημίσεις, δεν χρησιμοποιούμε trackers ή ξένα εργαλεία analytics, δεν σε παρακολουθούμε σε άλλες εφαρμογές ή ιστοσελίδες και δεν διαβάζουμε ούτε αναλύουμε τα μηνύματά σου. Κρατάμε μόνο ό,τι χρειάζεται για να λειτουργούν οι συζητήσεις σου, και μπορείς να το σβήσεις όποτε θέλεις μέσα από την εφαρμογή.',
      sections: [
        ['Τι κρατάμε και γιατί', [
          'Τον λογαριασμό σου: email, κωδικό (αποθηκεύεται μόνο κρυπτογραφημένος από τον πάροχο της βάσης), το @username και το όνομά σου και, αν τα προσθέσεις, φωτογραφία προφίλ (μπορεί να είναι και GIF ή βίντεο έως 6 δευτερόλεπτα, που κρατιέται χωρίς ήχο), ένα «σχετικά» και ένα χρώμα ονόματος. Τα χρειαζόμαστε για να συνδέεσαι και να σε βρίσκουν.',
          'Είσοδος σε ομαδική με το link της, ως καλεσμένος: μόνο το όνομα που γράφεις. Δεν ζητάμε email ούτε τηλέφωνο. Πριν μπεις, η σελίδα δείχνει το όνομα και τη φωτογραφία της ομαδικής, πόσοι είναι μέσα και ποιος σε καλεί. Για να μη γεμίζει κανείς τις ομαδικές με ψεύτικους καλεσμένους, κρατάμε τη διεύθυνση ίντερνετ σου για μία μέρα, μόνο ως κωδικό που δεν γυρίζει πίσω. Ο καλεσμένος διαγράφεται, με όλα τα δικά του, περίπου μία ώρα αφού κλείσει η τελευταία ομαδική στην οποία μπήκε· αν κρατήσεις τη θέση σου με email, Apple ή Google, έχεις λογαριασμό όπως όλοι.',
          'Σύνδεση με Apple ή Google, αν τη διαλέξεις: η Apple ή η Google μάς δίνει το email σου και, αν το επιτρέψεις, το όνομά σου· τον κωδικό σου στην Apple ή στη Google δεν τον λαμβάνουμε ποτέ. Η σύνδεση σε υπολογιστή με κωδικό QR χρησιμοποιεί κωδικό μιας χρήσης που ισχύει δύο λεπτά και σβήνεται μόλις χρησιμοποιηθεί.',
          'Τον αριθμό του κινητού σου, μόνο αν διαλέξεις να τον προσθέσεις. Επιβεβαιώνεται με κωδικό μιας χρήσης μέσω SMS και χρησιμοποιείται για να σε βρίσκουν φίλοι που έχουν τον αριθμό σου. Μπορείς να τον αφαιρέσεις από Ρυθμίσεις > Λογαριασμός, και να κλείσεις το «Να με βρίσκουν» από Ρυθμίσεις > Απόρρητο και ασφάλεια.',
          'Ό,τι στέλνεις: μηνύματα, φωτογραφίες, βίντεο, φωνητικά και βιντεομηνύματα και αρχεία, και ό,τι μοιράζεσαι σε μια συζήτηση (μια τοποθεσία, μια ζωντανή τοποθεσία, μια επαφή, ένα γεγονός, μια κλήση), μαζί με αντιδράσεις, καρφιτσώματα, υπενθυμίσεις, προγραμματισμένα μηνύματα και πότε διαβάστηκε κάθε συζήτηση. Τα κρατάμε για να φτάνουν σε όσους είναι στη συζήτηση και να μένουν στο ιστορικό σου.',
          'GIF (προαιρετικά): τα GIF που βρίσκεις από το κουμπί GIF έρχονται από το KLIPY (klipy.com), μια ξεχωριστή υπηρεσία. Όταν ανοίγεις εκείνο το παράθυρο, ψάχνεις μέσα του ή βλέπεις ένα GIF του KLIPY σε συνομιλία, η συσκευή σου το ζητά κατευθείαν από το KLIPY, οπότε το KLIPY βλέπει τις λέξεις που ψάχνεις, τη διεύθυνση IP σου και το είδος της συσκευής, όπως κάθε ιστοσελίδα. Δεν του στέλνουμε όνομα, λογαριασμό, αριθμό που να σε ξεχωρίζει ή κάτι από τις συνομιλίες σου. Το μήνυμα κρατά μόνο τη διεύθυνση και τον τίτλο του GIF. Τα τελευταία που έστειλες τα θυμάται η συσκευή σου. Ένα GIF που φτιάχνεις από δικό σου βίντεο στέλνεται όπως κάθε βίντεο, και ένα αντίγραφο χωρίς ήχο μένει στα Δικά μου (My GIFs), που τα βλέπεις μόνο εσύ, μέχρι να το σβήσεις ή να σβήσεις τον λογαριασμό σου.',
          'Εικόνες ομαδικής με AI (προαιρετικά): όταν διαλέγεις Create with AI, το όνομα της ομαδικής ή οι λέξεις που γράφεις πάνε στην Cloudflare, που η AI της φτιάχνει την εικόνα για εμάς. Η Cloudflare δηλώνει ότι δεν τα κρατάει μετά την απάντηση και δεν εκπαιδεύει AI με αυτά. Σε ρωτάμε πριν από την πρώτη φορά. Κρατάμε μόνο πόσες εικόνες έφτιαξες εκείνη τη μέρα, ποτέ τις λέξεις. Η εικόνα που διαλέγεις μένει ως φωτογραφία της ομαδικής, όπως κάθε άλλη.',
          'Πότε ήσουν τελευταία φορά συνδεδεμένος, αν το επιτρέπουν οι ρυθμίσεις απορρήτου σου, και τη λίστα με όσους έχεις μπλοκάρει.',
          'Τους φακέλους των συζητήσεών σου και τα ονόματα που δίνεις στις επαφές σου, για να είναι ίδια σε κάθε συσκευή σου. Οι υπόλοιπες ρυθμίσεις σου (θέμα, χρώματα, ταπετσαρία κ.λπ.) μένουν στη δική σου συσκευή, εκτός από όσα γράφει το ημερήσιο μέτρημα πιο κάτω.',
          'Ένα ημερήσιο μέτρημα, δικό μας: ότι άνοιξες το RoarMe εκείνη τη μέρα και πόσες φορές, σε τι είδους συσκευή (iPhone, web, υπολογιστής) και έκδοση, η γλώσσα, Μέρα ή Νύχτα και το βασικό χρώμα. Το βλέπει μόνο η ομάδα του RoarMe, σαν αριθμούς, για να ξέρει τι να διορθώσει και τι να βελτιώσει. Δεν λέει τίποτα για τις συζητήσεις σου ή με ποιον μιλάς, δεν πάει σε κανέναν άλλον, κάθε μέρα σβήνεται μετά από 90 μέρες, και όλο μαζί σβήνεται με τον λογαριασμό σου.',
          'Επισκέψεις στις σελίδες του roarme.app που δεν θέλουν λογαριασμό (ποτέ μέσα στην εφαρμογή): ποια σελίδα άνοιξε και για πόση ώρα, η προηγούμενη σελίδα εδώ, πού οδηγεί ένα link που πάτησες, πόσο κατέβηκες στη σελίδα, πόσο γρήγορα άνοιξε και τα λάθη της, το site ή το link από όπου ήρθες, το είδος της συσκευής, το σύστημα, τον browser, τη γλώσσα, και τη χώρα και την πόλη όπου φαίνεται να είναι η σύνδεσή σου. Τον τόπο τον βρίσκει η Cloudflare από τη διεύθυνση IP σου τη στιγμή που φτάνει η επίσκεψη, και τη διεύθυνση δεν την κρατάμε. Για αυτό δεν αποθηκεύεται τίποτα στον browser σου και δεν υπάρχει όνομα μέσα.',
          'Το βιβλίο επαφών σου, αν το χρησιμοποιείς: οι επαφές που προσθέτεις ή εισάγεις εσύ (ονόματα, τηλέφωνα, email, διευθύνσεις, γενέθλια, ιστοσελίδες, σημειώσεις, ομάδες και μια φωτογραφία). Το βλέπεις μόνο εσύ· κρατιέται για να το έχεις σε κάθε συσκευή σου, και μπορείς να το εξαγάγεις ως αρχείο .vcf ή να σβήσεις όποια επαφή θέλεις, όποτε θέλεις. Επαφές από το iPhone σου μπαίνουν μόνο όταν επιλέξεις Εισαγωγή ή όταν ανοίξεις τον Συγχρονισμό επαφών (η εφαρμογή ρωτάει μία φορά· Ρυθμίσεις > Επαφές): τότε οι επαφές του iPhone σου που έχουν τηλέφωνο ή email κρατιούνται στο βιβλίο επαφών σου, η καθεμία δεμένη με την επαφή του iPhone, και όσες είναι νέες ή αλλαγμένες στο κινητό στέλνονται όταν ανοίγεις την εφαρμογή, το πολύ μία φορά τη μέρα. Μια επαφή που αποθηκεύεις στο RoarMe μπαίνει στις Επαφές του iPhone μόνο αν πεις ναι ή διαλέξεις Πάντα. Αν σβήσεις μια επαφή στο RoarMe δεν σβήνεται ποτέ από το κινητό σου, και η Αφαίρεση επαφών που ανέβηκαν βγάζει από τον λογαριασμό σου ό,τι ήρθε από το κινητό. Δεν στέλνεται τίποτα στους ανθρώπους που περιέχει.',
          'Τα projects, αν μια ομάδα γίνει project: η φάση, οι ημερομηνίες, η περιγραφή και τα στοιχεία του (όπως καλλιτέχνης, τίτλος, κατηγορία και budget), εργασίες, location scouting (χώροι, διευθύνσεις, ονόματα και τηλέφωνα επαφών που γράφεις, σημειώσεις και φωτογραφίες), ordinos που συνδέονται με αυτό και μια εικόνα εξωφύλλου. Τα βλέπουν και τα αλλάζουν όλα τα μέλη της ομάδας. Το διαχειριστικό κομμάτι (budget, έξοδα, ποιοι δούλεψαν και οι αμοιβές τους) το βλέπουν μόνο οι διαχειριστές της ομάδας και τα μέλη που επιλέγουν, όπως και πόσες φορές και για πόση ώρα άνοιξε το project κάθε μέλος. Όλα σβήνονται όταν η ομάδα πάψει να είναι project ή διαγραφεί.',
          'PROjects (προαιρετικό, κλειστό μέχρι να το ανοίξεις): μια ομάδα project έχει τρία chat (Pre Production, Production, Post Production)· οι διαχειριστές της ομάδας επιλέγουν ποιος βλέπει ποιο, και μόνο όσοι είναι στο Pre Production και οι διαχειριστές μπορούν να αλλάξουν το project· όλοι στην ομάδα βλέπουν το Overview του (τραγούδι, ordino, ανοιχτές εργασίες και την ομάδα). Μια εικόνα φόντου που ανεβάζει ένα μέλος για το project τη βλέπουν όλοι όσοι το βλέπουν. Οι ειδοποιήσεις για εργασίες (σε έβαλαν σε μια εργασία, μια εργασία έγινε, μια εργασία λήγει) εμφανίζονται μόνο σε αυτόν που αφορούν. Όποιος έχει συνδέσει ένα Production Hub μπορεί να ορίσει επαφές ως Hub Members με μια κατηγορία· αυτοί μπαίνουν στις νέες ομάδες project του σε αυτή την κατηγορία.',
          'Production Hub: αν ένα project είναι συνδεδεμένο με ένα Production Hub (το εργαλείο παραγωγής της The Mad Lions, ξεχωριστή υπηρεσία που συνδέεις με ένα κλειδί), ο τίτλος, η φάση, η μέρα γυρίσματος, η κατηγορία, οι εργασίες και οι τοποθεσίες μένουν ίδια και στις δύο πλευρές, και το εξώφυλλο, τα τραγούδια, οι φωτογραφίες τοποθεσιών και τα δημοσιευμένα ordinos του hub φαίνονται στο RoarMe. Όταν χρησιμοποιείς το $ στο chat ενός project, ό,τι γράφεις (μια πληρωμή: περιγραφή, ρόλος, ποσό, κατάσταση, σημειώσεις· ή ένα έξοδο: ποσό, ΦΠΑ, για τι, κατηγορία, κατάστημα, ημερομηνία, ποιος πλήρωσε, σημειώσεις και η φωτογραφία ή το PDF της απόδειξης) στέλνεται σε αυτό το hub, όπου σε βρίσκει από το email του RoarMe· φυλάσσεται εκεί με τους όρους του hub.',
          'Roar για το Claude (προαιρετικό): αν προσθέσεις τον connector Roar στο Claude (τον βοηθό της Anthropic) και συνδεθείς στη σελίδα του, connect.roarme.app, το Claude μπορεί, μόνο όταν του το ζητήσεις, να διαβάζει και να ψάχνει τα mail των λογαριασμών που έχεις στο RoarMe, τα chat και τα PROjects σου, και να βλέπει τα transfers σου στο RoarTransfer· να διαβάζει και να αλλάζει τα shot lists σου στο RoarList, με τις εικόνες, τις κατόψεις και το σενάριό τους· να γράφει πρόχειρα mail στον φάκελο Drafts του λογαριασμού και απαντήσεις στο κουτί γραφής ενός chat, που δεν στέλνονται ποτέ για σένα· να σημαδεύει και να μετακινεί mail· και να προσθέτει ή να αλλάζει τις εργασίες ενός project. Ο κωδικός σου δεν δίνεται στο Claude: παίρνει ένα κλειδί που δουλεύει μόνο ως εσύ και βλέπει μόνο ό,τι βλέπεις στο RoarMe· ο connector δεν κρατά κανένα mail ή μήνυμά σου. Ό,τι διαβάζει το Claude το χειρίζεται η Anthropic με τους δικούς της όρους. Αποσύνδεσε το Roar από τις ρυθμίσεις του Claude για να το σταματήσεις όποτε θες· ένα κλειδί που δεν χρησιμοποιείται λήγει σε 60 μέρες.',
          'Αναφορές: αν αναφέρεις ένα μήνυμα ή ένα άτομο, κρατάμε την αναφορά, το σημείωμά σου και ένα αντίγραφο του μηνύματος για να την εξετάσουμε. Τις αναφορές τις βλέπει μόνο ο διαχειριστής του RoarMe.',
          'Σφάλματα και αντίγραφα ασφαλείας: όταν το RoarMe χαλάσει στη συσκευή σου, μας στέλνει τι πήγε στραβά (το σφάλμα, την οθόνη, το είδος της συσκευής και του συστήματος), ποτέ τα μηνύματα ή τα αρχεία σου. Για να μένει ασφαλές, αντιγράφουμε τη βάση του μία φορά τη μέρα (κρατάμε τα δέκα πιο πρόσφατα αντίγραφα, που τα βλέπει μόνο ο διαχειριστής του RoarMe), κρατάμε ένα δεύτερο αντίγραφό της και των αρχείων που στέλνεις σε ιδιωτικό χώρο της Cloudflare στην Ευρώπη (ό,τι διαγράφεις φεύγει και από εκεί μέσα σε 30 μέρες, και τα αντίγραφα της βάσης μέσα σε 60) και την ελέγχουμε για spam, ψεύτικους λογαριασμούς και επιθέσεις.',
        ]],
        ['Τι δεν συλλέγουμε', [
          'Κανένα αναγνωριστικό διαφήμισης, καμία διαφήμιση, κανένα cookie παρακολούθησης, κανένα ξένο εργαλείο analytics ή αναφοράς σφαλμάτων, και καμία παρακολούθηση σε εφαρμογές ή ιστοσελίδες άλλων εταιρειών.',
          'Δεν πουλάμε, δεν νοικιάζουμε και δεν δίνουμε τα δεδομένα σου σε κανέναν για μάρκετινγκ, και δεν χρησιμοποιούμε τα μηνύματά σου για να φτιάξουμε προφίλ σου ή για να εκπαιδεύσουμε κανένα AI.',
        ]],
        ['Οι επαφές σου (εφαρμογή iPhone)', [
          'Η Εύρεση φίλων από τις επαφές λειτουργεί μόνο αν την ξεκινήσεις εσύ και επιτρέψεις την πρόσβαση στις επαφές. Τα emails και τα τηλέφωνα της ατζέντας σου δεν φεύγουν ποτέ από το κινητό: η εφαρμογή μετατρέπει το καθένα σε κωδικό μίας κατεύθυνσης (SHA-256 hash) πάνω στο κινητό και στέλνει μόνο αυτούς τους κωδικούς, για να δει ποιοι ανήκουν σε χρήστες του RoarMe που επιτρέπουν να τους βρίσκουν. Δεν κρατάμε τους κωδικούς που στέλνεις, και η Εύρεση φίλων δεν αποθηκεύει ποτέ την ατζέντα σου (μόνο ο Συγχρονισμός επαφών, αν τον ανοίξεις). Αν προσκαλέσεις κάποιον, η πρόσκληση φεύγει από την εφαρμογή Μηνύματα του κινητού σου.',
        ]],
        ['Η τοποθεσία σου', [
          'Η τοποθεσία σου διαβάζεται μόνο όταν ανοίξεις την Τοποθεσία σε μια συζήτηση και το επιτρέψεις. Το Send Location στέλνει ένα σημείο, ως μήνυμα όπως κάθε άλλο.',
          'Το Κλειδωμένο Μήνυμα (Locked Message) κρατά τα λόγια του στους διακομιστές μας μέχρι να ανοίξει: την ώρα που διάλεξες, ή όταν κάποιος από τη συζήτηση βρεθεί μέσα στο μέρος που διάλεξες. Για τον έλεγχο του μέρους, το κινητό του στέλνει τη θέση του μία φορά, όταν πατήσει I’m Here· συγκρίνεται και δεν κρατιέται. Όποιο στάλθηκε με Face ID το ανοίγει η ίδια η συσκευή του παραλήπτη: το πρόσωπο ή το δάχτυλό του δεν φτάνει ποτέ σε εμάς. Όπου δεν υπάρχει Face ID, ανοίγει με τον κωδικό του στο RoarMe ή με έναν αριθμό που στέλνουμε στο δικό του email, τον κρατάμε κρυπτογραφημένο και ισχύει δέκα λεπτά.',
          'Ένα Roary (φωτογραφία ή βίντεο που ανοίγει μία φορά, για 15 δευτερόλεπτα) μένει στους διακομιστές μας μέχρι να το ανοίξουν όλοι στη συνομιλία ή το πολύ 14 μέρες· μετά σβήνεται, συνήθως μέσα σε ένα τέταρτο. Δεν μπαίνει στο δεύτερο αντίγραφο ασφαλείας μας. Σημειώνουμε ποιος το άνοιξε και πότε· το ίδιο το μήνυμα φεύγει από τη συνομιλία 2 λεπτά αφού το ανοίξει και ο τελευταίος, και η σημείωση μαζί του, συνήθως μέσα σε μισή ώρα. Στην εφαρμογή για iPhone, ένα στιγμιότυπο ή μια εγγραφή οθόνης σε ανοιχτό Roary γίνεται αντιληπτή και το μαθαίνει η συνομιλία· η εικόνα που τραβήχτηκε δεν φτάνει ποτέ σε εμάς.',
          'Τα γενέθλιά σου (μέρα και μήνας, και η χρονιά αν τη βάλεις) κρατιούνται μόνο αν τα προσθέσεις στο προφίλ σου· οι επαφές σου βλέπουν μέρα και μήνα εκτός αν διαλέξεις Nobody, και τη χρονιά δεν τη βλέπει κανείς. Το Share Battery είναι κλειστό μέχρι να το ανοίξεις· τότε, όσο το RoarMe είναι ανοιχτό, η στάθμη της μπαταρίας σου και αν φορτίζει κρατιούνται και φαίνονται στο προφίλ σου σε όσους διάλεξες.',
          'Η Ζωντανή τοποθεσία (Live Location) στέλνει τη θέση σου ξανά και ξανά για όσο διαλέξεις (15 λεπτά, 1 ώρα, 8 ώρες ή μέχρι να τη σταματήσεις), και μόνο όσο το RoarMe είναι ανοιχτό στο κινητό σου. Όσοι είναι στη συζήτηση τη βλέπουν να κινείται. Σταματά όταν λήξει ο χρόνος ή όταν πατήσεις Stop Sharing· η τελευταία θέση μένει με το μήνυμα μέχρι να σβηστεί το μήνυμα.',
        ]],
        ['Κάμερα, μικρόφωνο και φωτογραφίες', [
          'Το RoarMe χρησιμοποιεί την κάμερα και το μικρόφωνο μόνο όταν τραβάς φωτογραφία ή βίντεο, ηχογραφείς φωνητικό ή βιντεομήνυμα ή είσαι σε κλήση, και τη βιβλιοθήκη φωτογραφιών μόνο όταν διαλέγεις φωτογραφίες ή αρχεία για να στείλεις. Τίποτα δεν ηχογραφείται ή ανεβαίνει χωρίς δική σου ενέργεια.',
          'Οι φωτογραφίες που στέλνεις από το Gallery μικραίνουν στη συσκευή σου πριν σταλούν· τα αρχεία από το File στέλνονται ακριβώς όπως είναι.',
        ]],
        ['Emails, SMS και ειδοποιήσεις', [
          'Σου στέλνουμε email για να επιβεβαιώσεις τον λογαριασμό σου και να αλλάξεις κωδικό και, αν το αφήσεις ανοιχτό, για να σου θυμίσουμε αδιάβαστα μηνύματα. Τα emails αυτά στέλνονται μέσω της Resend και δεν περιέχουν ποτέ τι λένε τα μηνύματα. Κάθε υπενθύμιση έχει ένα link που τις σταματά.',
          'Αν προσθέσεις αριθμό κινητού, ο κωδικός επιβεβαίωσης στέλνεται με SMS μέσω της Twilio, που λαμβάνει τον αριθμό σου μόνο γι\' αυτόν τον σκοπό.',
          'Αν ανοίξεις τις ειδοποιήσεις, η συσκευή σου μάς δίνει μια διεύθυνση γι\' αυτό (push token). Σε browser, κάθε ειδοποίηση κρυπτογραφείται για τη συσκευή σου πριν φύγει από τον διακομιστή μας. Στην εφαρμογή iPhone, οι ειδοποιήσεις παραδίδονται από την υπηρεσία Apple Push Notification. Μια ειδοποίηση δείχνει ποιος έγραψε και, αν επιτρέπεις την προεπισκόπηση, την αρχή του μηνύματος· μπορείς να κλείσεις την προεπισκόπηση από Ρυθμίσεις > Ειδοποιήσεις και ήχοι.',
        ]],
        ['Κλήσεις', [
          'Οι φωνητικές κλήσεις, οι βιντεοκλήσεις, οι ομαδικές βιντεοσυνομιλίες και τα links κλήσεων συνδέονται μέσω της LiveKit, της υπηρεσίας κλήσεων που χρησιμοποιούμε, ή απευθείας ανάμεσα στις συσκευές (WebRTC), με τη βοήθεια διακομιστών σύνδεσης της Google και της Cloudflare. Κρυπτογραφούνται κατά τη μεταφορά και δεν τις ηχογραφούμε ούτε τις αποθηκεύουμε ποτέ. Οι υπηρεσίες αυτές βλέπουν τις διευθύνσεις IP των συσκευών όσο κρατάει η κλήση. Κρατάμε το ιστορικό κλήσεων (ποιος κάλεσε ποιον, πότε και για πόσο).',
          'Στην εφαρμογή του iPhone μια εισερχόμενη κλήση χτυπά στη δική του οθόνη κλήσεων του iPhone (CallKit). Γι\' αυτό το iPhone σου μάς δίνει ένα ξεχωριστό token κλήσεων (Apple VoIP push), που χρησιμοποιείται μόνο για να σε καλέσει και σβήνεται όταν αποσυνδεθείς.',
        ]],
        ['RoarTransfer', [
          'Τα μεγάλα αρχεία που στέλνεις με RoarTransfer φυλάσσονται στο Cloudflare R2. Διαλέγεις πόσο κρατάει το link τους (1, 3 ή 7 μέρες)· όταν λήξει, το αρχείο σβήνεται μέσα στην ώρα. Για βίντεο ή φωτογραφία που στέλνεις σε chat, η συσκευή σου φτιάχνει και ένα μικρότερο αντίγραφο και μια εικόνα για να παίζει εκεί· φυλάσσονται στη Supabase και σβήνονται λίγο αφού λήξει το transfer. Κάθε αρχείο κατεβαίνει περιορισμένο αριθμό φορών.',
          'Ένα link λήψης λειτουργεί για όποιον το έχει μέχρι να λήξει. Δώσ\' το μόνο σε όσους θέλεις να έχουν το αρχείο. Το RoarTransfer έχει δική του Πολιτική Απορρήτου στο roartransfer.com/privacy.',
        ]],
        ['RoarMe Pro', [
          'Αν έχεις RoarMe Pro, τα αρχεία πάνω από 150 MB που στέλνεις σε μια συζήτηση φυλάσσονται στο Cloudflare R2, και τα ανοίγουν μόνο όσοι είναι στη συζήτηση. Μένουν όσο έχεις Pro και υπάρχει το μήνυμά τους. Όταν λήξει το Pro μένουν 14 μέρες ακόμα, σου στέλνουμε email πριν φύγουν, και μετά σβήνονται.',
          'Την πληρωμή την παίρνει το Paddle.com, ο μεταπωλητής και Merchant of Record, με τη δική του πολιτική απορρήτου. Την κάρτα σου δεν τη βλέπουμε ποτέ. Το Paddle μάς λέει σε ποιον λογαριασμό ανήκει η συνδρομή, το πλάνο, τις ημερομηνίες της και αν είναι ενεργή, και τα κρατάμε για να έχει ο λογαριασμός σου Pro. Αν σου δώσουμε Pro ως δώρο, κρατάμε ως πότε ισχύει και ότι είδες την κάρτα που το λέει. Το χρυσό σου όνομα δείχνει στους άλλους ότι έχεις Pro· μπορείς να το κρύψεις.',
        ]],
        ['Όταν χρησιμοποιείς άλλες υπηρεσίες', [
          'Ο χάρτης στην Τοποθεσία είναι του OpenStreetMap, και τα ονόματα και η αναζήτηση τόπων έρχονται από την υπηρεσία Nominatim του OpenStreetMap. Λαμβάνει την περιοχή του χάρτη που βλέπεις (και ό,τι ψάχνεις) μαζί με τη διεύθυνση IP σου, ποτέ το όνομα ή τον λογαριασμό σου.',
          'Ένα link βίντεο (YouTube, Vimeo) παίζει στο δικό τους player, που τότε λαμβάνει τη διεύθυνση IP σου σύμφωνα με τη δική του πολιτική.',
          'Προεπισκόπηση links: όταν ένα μήνυμα έχει διεύθυνση ιστοσελίδας, ο server μας τη διαβάζει μία φορά για να δείξει την εικόνα και τον τίτλο της, έτσι η σελίδα βλέπει τον server μας και όχι εσένα. Η προεπισκόπηση φυλάγεται 7 ημέρες και ο αποστολέας μπορεί να τη βγάλει από το μήνυμα.',
        ]],
        ['Πού βρίσκονται τα δεδομένα σου και ποιος τα βλέπει', [
          'Οι λογαριασμοί, τα μηνύματα και τα αρχεία φυλάσσονται στη Supabase, τον πάροχο βάσης δεδομένων και αποθήκευσης, στο Λονδίνο, Ηνωμένο Βασίλειο· τα αρχεία του RoarTransfer και τα μεγάλα αρχεία του RoarMe Pro στο Cloudflare R2. Η ιστοσελίδα σερβίρεται από το GitHub Pages. Οι πάροχοι αυτοί, και οι Resend, Twilio, LiveKit, Apple και Google για όσα αναφέρονται πιο πάνω, λειτουργούν για λογαριασμό μας και κρατούν σύντομα τεχνικά αρχεία (όπως διεύθυνση IP και τύπο συσκευής) για ασφάλεια και για τη λειτουργία της υπηρεσίας.',
          'Για να λειτουργεί το RoarMe και να μένει ασφαλές, ο διαχειριστής του στη The Mad Lions βλέπει τη λίστα των λογαριασμών (όνομα, @username, email, πότε γράφτηκαν και πότε εμφανίστηκαν τελευταία), τα στοιχεία των αρχείων που στέλνονται (όνομα, μέγεθος, τύπος, πότε, από ποιον, πόσες φορές κατέβηκαν) και τις αναφορές που στέλνονται. Ποτέ τι λένε τα άλλα μηνύματα ή τα αρχεία.',
          'Τα δεδομένα κρυπτογραφούνται κατά τη μεταφορά (HTTPS) και κατά την αποθήκευση από τους παρόχους. Τα μηνύματα δεν έχουν κρυπτογράφηση από άκρο σε άκρο, εκτός από το κείμενο που γράφεται όσο είναι ανοιχτή η Κρυπτογραφημένη συνομιλία: αυτό κρυπτογραφείται στη συσκευή και μόνο οι συσκευές όσων είναι στη συζήτηση μπορούν να το διαβάσουν, όχι το RoarMe. Οι φωτογραφίες, τα αρχεία και τα φωνητικά δεν έχουν ποτέ κρυπτογράφηση από άκρο σε άκρο.',
          'Ο λογαριασμός σου στο RoarMe είναι ο Roar Account σου: σε συνδέει σε κάθε εφαρμογή Roar. Η καθεμία έχει τη δική της πολιτική για το τι κρατάει, στο themadlions.com/legal.',
          'Mail (ROARMAIL): μόνο αν προσθέσεις λογαριασμό email στο RoarMe, ή πατήσεις Send to RoarMe στο RoarMail του υπολογιστή σου, ο κωδικός εκείνου του λογαριασμού (ή η σύνδεσή του με τη Microsoft) ελέγχεται μία φορά στον mail server του και φυλάσσεται κρυπτογραφημένος στο Supabase Vault, ώστε το RoarMe να διαβάζει για σένα τα mail του από τον mail server του και να στέλνει από εκεί όσα γράφεις. Τον κωδικό δεν μπορεί να τον διαβάσει κανείς, ούτε εσύ· τα ίδια τα mail φέρνονται κάθε φορά που τα βλέπεις και δεν τα κρατάμε· τα πιο πρόσφατα και όσα άνοιξες φυλάσσονται στο κινητό σου για να ανοίγουν αμέσως, ώσπου να τα σβήσεις ή να αποσυνδεθείς. Το Block Sender βάζει τον αποστολέα στη λίστα αποκλεισμών σου (αυτή που κρατά το RoarMail στον Roar Account σου, ή μια δική του στο RoarMe αν δεν χρησιμοποιείς το RoarMail). Η αφαίρεση του λογαριασμού στο Settings > ROARMAIL, ή το Remove from RoarMe στο RoarMail, σβήνει αμέσως τον κωδικό. Με τις ειδοποιήσεις ανοιχτές (Settings > ROARMAIL), ο mail server μας κρατά το Inbox σου συνδεδεμένο και, όταν έρθει mail, στέλνει στις συσκευές σου ειδοποίηση με τον αποστολέα, το θέμα και την πρώτη γραμμή του· κρατάμε μόνο τον αριθμό του τελευταίου mail που ειπώθηκε.',
        ]],
        ['Πόσο τα κρατάμε και πώς τα σβήνεις', [
          'Τα μηνύματα μένουν μέχρι να σβηστούν. Μπορείς να σβήσεις τα δικά σου μηνύματα για όλους, να καθαρίσεις μια συζήτηση και να ενεργοποιήσεις την Αυτόματη διαγραφή σε κάθε συζήτηση, ώστε να σβήνονται τα μηνύματα που είναι παλιότερα από τον χρόνο που διάλεξες.',
          'Ρυθμίσεις > Λογαριασμός > Διαγραφή του λογαριασμού μου: σβήνει αμέσως, μέσα από την εφαρμογή, τον λογαριασμό, το προφίλ, τον αριθμό, τις επαφές, τους φακέλους, τα push tokens και τις ιδιωτικές σου συζητήσεις. Τα μηνύματα που έστειλες σε ομάδες μένουν για τα άλλα μέλη, χωρίς το όνομά σου. Αν ήσουν ο μοναδικός admin μιας ομάδας, γίνονται admin όλοι οι υπόλοιποι· ένα PROject με μοναδικό admin εσένα σβήνεται για όλους.',
          'Όταν ο μοναδικός admin μιας ομάδας βγαίνει από αυτήν, η ομάδα και όλα τα μηνύματά της σβήνονται για όλους. Η εφαρμογή το λέει πριν.',
          'Συσκευές που μένουν πολύ καιρό αχρησιμοποίητες αποσυνδέονται αυτόματα. Τα τεχνικά αρχεία των παρόχων κρατιούνται για λίγο μόνο.',
        ]],
        ['Τα δικαιώματά σου', [
          'Σύμφωνα με τον GDPR μπορείς να ζητήσεις να δεις, να διορθώσεις, να εξαγάγεις ή να σβήσεις τα δεδομένα σου, και να αντιταχθείς στη χρήση τους. Γράψε στο ' + CONTACT + ' και θα απαντήσουμε μέσα σε έναν μήνα. Μπορείς επίσης να απευθυνθείς στη βουλγαρική Επιτροπή Προστασίας Προσωπικών Δεδομένων (www.cpdp.bg) ή στην αρχή της χώρας της ΕΕ όπου ζεις (στην Ελλάδα, www.dpa.gr).',
          'Επεξεργαζόμαστε τα δεδομένα σου για να σου δώσουμε την υπηρεσία που ζήτησες (λογαριασμός και συζητήσεις), με τη συγκατάθεσή σου όπου η εφαρμογή τη ζητά (επαφές, τοποθεσία, κάμερα, μικρόφωνο, ειδοποιήσεις, που μπορείς να ανακαλέσεις από τις ρυθμίσεις της συσκευής σου), και για το έννομο συμφέρον μας να κρατάμε το RoarMe ασφαλές (αναφορές και αρχεία ασφαλείας).',
        ]],
        ['Ηλικία', [
          'Το RoarMe είναι για άτομα 15 ετών και άνω και δεν απευθύνεται σε παιδιά.',
        ]],
        ['Αλλαγές', [
          'Αν αλλάξουμε αυτή την πολιτική θα ενημερώσουμε την ημερομηνία πιο πάνω και, για σημαντικές αλλαγές, θα σε ενημερώσουμε μέσα στην εφαρμογή.',
        ]],
        ['Επικοινωνία', [
          'Υπεύθυνος επεξεργασίας των προσωπικών σου δεδομένων είναι η ' + FIRM.el + ' (THE MAD LIONS) · ' + CONTACT,
        ]],
      ],
    },
  },
  terms: {
    en: {
      title: 'Terms of Service',
      lead: 'These terms are the agreement between you and ' + FIRM.en + ' (THE MAD LIONS), for using RoarMe. By creating an account, or joining a group by its link, you accept them.',
      sections: [
        ['Your account', [
          'You must be 15 or older, as a guest of a group too. Give a real email address when you make an account, keep your password and devices safe, and tell us if you think someone else is using your account.',
          'You can also sign in with Apple or Google; then their terms apply to that sign-in as well.',
        ]],
        ['Your content', [
          'What you send stays yours. You allow us only to store it and deliver it to the people you send it to, so the app can work. We do not use it for anything else.',
          'You are responsible for what you send and for who you share RoarTransfer links with.',
        ]],
        ['PROjects and the Production Hub', [
          'PROjects is a tool for working together on a project in a group. A payment or expense you send to a Production Hub with the $ is a record for the production, not a payment: RoarMe does not move money. You are responsible for what you enter being correct; the hub\'s owner decides what to do with it under their own terms.',
        ]],
        ['Free and paid', [
          'RoarMe is free. RoarMe Pro is a subscription with more room and a few extras: files up to 2 GB in a chat, 50 GB of space, RoarTransfer links up to 20 GB for up to 7 days, ten accounts on a device, ten topics in a chat and your name in gold. It works on the web, on Mac and on Windows, not in the iPhone app. The price is shown before you pay, and nothing is ever charged without your clear order.',
          'Orders are processed by Paddle.com, the reseller and Merchant of Record. The subscription renews every month or every year until you cancel it; Pro then stays until the end of what you paid. You can ask for a full refund within 14 days of the order; Pro ends with the refund. Cancel it before you delete your account: deleting the account does not cancel the subscription.',
          'When Pro ends, the files over 150 MB that you sent in chats stay for 14 days, and then they are deleted for everyone in those chats.',
        ]],
        ['What is not allowed', [
          'Anything illegal; harassment, threats or hate; spam; malware or attempts to break into accounts or the service; content you have no right to share; and any content that sexualises minors, which we report to the authorities.',
          'We may remove content or close accounts that break these rules.',
          'To keep calls safe from abuse, RoarMe limits how many calls one account can start to the same person in a short time.',
          'There is no tolerance for objectionable content or abusive people. Anyone can report a message or a person (hold a message > Report, or a contact > Report) and block a person. We look at every report within 24 hours, remove what breaks these rules and close the account of whoever sent it.',
        ]],
        ['The service', [
          'RoarMe is provided "as is". We work to keep it running and safe, but we cannot promise it will never be interrupted or that nothing will ever be lost. Keep your own copies of anything important.',
          'We may change, add or remove features, and we may stop the service, telling you in advance where we can.',
        ]],
        ['Liability', [
          'As far as the law allows, THE MAD LIONS is not liable for indirect losses or for loss of data or content. Nothing here limits rights you have as a consumer under EU law and the law of the country where you live.',
        ]],
        ['Ending', [
          'You can stop using RoarMe and delete your account at any time in Settings > Account.',
        ]],
        ['Law', [
          'These terms follow the law of Bulgaria, and the courts of Blagoevgrad decide any dispute, unless the law where you live as a consumer gives you the right to go to your own courts or to rely on its rules.',
        ]],
        ['Changes and contact', [
          'If we change these terms we will update the date above and tell you in the app for important changes. Questions: ' + CONTACT + '.',
        ]],
      ],
    },
    el: {
      title: 'Όροι Χρήσης',
      lead: 'Οι όροι αυτοί είναι η συμφωνία ανάμεσα σε εσένα και τη ' + FIRM.el + ' (THE MAD LIONS), για τη χρήση του RoarMe. Με τη δημιουργία λογαριασμού τους αποδέχεσαι.',
      sections: [
        ['Ο λογαριασμός σου', [
          'Πρέπει να είσαι 15 ετών και άνω, και ως καλεσμένος σε ομαδική. Δώσε πραγματικό email όταν φτιάχνεις λογαριασμό, φύλαγε τον κωδικό και τις συσκευές σου, και πες μας αν πιστεύεις ότι κάποιος άλλος χρησιμοποιεί τον λογαριασμό σου.',
          'Μπορείς επίσης να συνδεθείς με Apple ή Google· τότε για εκείνη τη σύνδεση ισχύουν και οι δικοί τους όροι.',
        ]],
        ['Το περιεχόμενό σου', [
          'Ό,τι στέλνεις μένει δικό σου. Μας επιτρέπεις μόνο να το αποθηκεύουμε και να το παραδίδουμε σε όσους το στέλνεις, για να λειτουργεί η εφαρμογή. Δεν το χρησιμοποιούμε για τίποτε άλλο.',
          'Είσαι υπεύθυνος για ό,τι στέλνεις και για το σε ποιους δίνεις links του RoarTransfer.',
        ]],
        ['PROjects και Production Hub', [
          'Τα PROjects είναι ένα εργαλείο για να δουλεύει μια ομάδα μαζί σε ένα project. Μια πληρωμή ή ένα έξοδο που στέλνεις σε ένα Production Hub με το $ είναι καταγραφή για την παραγωγή, όχι πληρωμή: το RoarMe δεν μεταφέρει χρήματα. Είσαι υπεύθυνος να είναι σωστά όσα γράφεις· ο κάτοχος του hub αποφασίζει τι θα κάνει με αυτά με τους δικούς του όρους.',
        ]],
        ['Δωρεάν και επί πληρωμή', [
          'Το RoarMe είναι δωρεάν. Το RoarMe Pro είναι συνδρομή με περισσότερο χώρο και μερικά έξτρα: αρχεία ως 2 GB σε συζήτηση, 50 GB χώρος, σύνδεσμοι RoarTransfer ως 20 GB για ως 7 μέρες, δέκα λογαριασμοί σε μια συσκευή, δέκα θέματα σε μια συζήτηση και το όνομά σου σε χρυσό. Δουλεύει στο web, στο Mac και στα Windows, όχι στην εφαρμογή του iPhone. Η τιμή εμφανίζεται πριν πληρώσεις, και τίποτα δεν χρεώνεται ποτέ χωρίς τη ρητή εντολή σου.',
          'Οι παραγγελίες περνούν από το Paddle.com, τον μεταπωλητή και Merchant of Record. Η συνδρομή ανανεώνεται κάθε μήνα ή κάθε χρόνο μέχρι να την ακυρώσεις· το Pro μένει τότε ως το τέλος όσων πλήρωσες. Μπορείς να ζητήσεις όλα τα χρήματά σου πίσω μέσα σε 14 μέρες από την παραγγελία· με την επιστροφή τελειώνει και το Pro. Ακύρωσέ τη πριν σβήσεις τον λογαριασμό σου: η διαγραφή του λογαριασμού δεν ακυρώνει τη συνδρομή.',
          'Όταν λήξει το Pro, τα αρχεία πάνω από 150 MB που έστειλες σε συζητήσεις μένουν 14 μέρες, και μετά σβήνονται για όλους σε αυτές.',
        ]],
        ['Τι δεν επιτρέπεται', [
          'Οτιδήποτε παράνομο· παρενόχληση, απειλές ή μίσος· spam· κακόβουλο λογισμικό ή απόπειρες παραβίασης λογαριασμών ή της υπηρεσίας· περιεχόμενο που δεν έχεις δικαίωμα να μοιραστείς· και κάθε περιεχόμενο που σεξουαλικοποιεί ανηλίκους, το οποίο αναφέρουμε στις αρχές.',
          'Για να μένουν οι κλήσεις ασφαλείς από κατάχρηση, το RoarMe περιορίζει πόσες κλήσεις μπορεί να κάνει ένας λογαριασμός στο ίδιο άτομο σε λίγο χρόνο.',
          'Μπορούμε να αφαιρέσουμε περιεχόμενο ή να κλείσουμε λογαριασμούς που παραβιάζουν αυτούς τους κανόνες.',
          'Δεν υπάρχει καμία ανοχή σε απαράδεκτο περιεχόμενο ή σε καταχρηστική συμπεριφορά. Όποιος θέλει μπορεί να αναφέρει ένα μήνυμα ή ένα άτομο (κράτα πατημένο ένα μήνυμα > Report, ή σε μια επαφή > Report) και να μπλοκάρει ένα άτομο. Εξετάζουμε κάθε αναφορά μέσα σε 24 ώρες, αφαιρούμε ό,τι παραβιάζει τους κανόνες και κλείνουμε τον λογαριασμό όποιου το έστειλε.',
        ]],
        ['Η υπηρεσία', [
          'Το RoarMe παρέχεται «ως έχει». Φροντίζουμε να λειτουργεί σωστά και με ασφάλεια, αλλά δεν μπορούμε να εγγυηθούμε ότι δεν θα διακοπεί ποτέ ή ότι δεν θα χαθεί ποτέ τίποτα. Κράτα δικά σου αντίγραφα ό,τι είναι σημαντικό.',
          'Μπορούμε να αλλάξουμε, να προσθέσουμε ή να αφαιρέσουμε λειτουργίες, και να σταματήσουμε την υπηρεσία, ενημερώνοντάς σε από πριν όπου είναι δυνατό.',
        ]],
        ['Ευθύνη', [
          'Στον βαθμό που το επιτρέπει ο νόμος, η THE MAD LIONS δεν ευθύνεται για έμμεσες ζημίες ή για απώλεια δεδομένων ή περιεχομένου. Τίποτα εδώ δεν περιορίζει τα δικαιώματα που έχεις ως καταναλωτής σύμφωνα με το ευρωπαϊκό δίκαιο και το δίκαιο της χώρας όπου ζεις.',
        ]],
        ['Τερματισμός', [
          'Μπορείς να σταματήσεις να χρησιμοποιείς το RoarMe και να σβήσεις τον λογαριασμό σου όποτε θέλεις, από Ρυθμίσεις > Λογαριασμός.',
        ]],
        ['Δίκαιο', [
          'Οι όροι αυτοί διέπονται από το δίκαιο της Βουλγαρίας, και για κάθε διαφορά αρμόδια είναι τα δικαστήρια του Blagoevgrad, εκτός αν ο νόμος του τόπου όπου ζεις ως καταναλωτής σου δίνει το δικαίωμα να πας στα δικά σου δικαστήρια ή να βασιστείς στους δικούς του κανόνες.',
        ]],
        ['Αλλαγές και επικοινωνία', [
          'Αν αλλάξουμε τους όρους θα ενημερώσουμε την ημερομηνία πιο πάνω και θα σε ενημερώσουμε μέσα στην εφαρμογή για σημαντικές αλλαγές. Ερωτήσεις: ' + CONTACT + '.',
        ]],
      ],
    },
  },
}

const lang = () => (locale() === 'el-GR' ? 'el' : 'en')
export const legalUrl = (doc) => `${appUrl()}?legal=${doc}` // inside the iPhone app, the website's address

/* the text itself; data-raw keeps the app's word-by-word translation away from it */
export function LegalDoc({ doc }) {
  const l = lang()
  const d = DOCS[doc][l]
  return (
    <article className="legal" data-raw="1" lang={l}>
      <p className="legal-date">{l === 'el' ? 'Τελευταία ενημέρωση' : 'Last updated'}: {UPDATED[l]}</p>
      <p className="legal-lead">{d.lead}</p>
      {d.sections.map(([h, ps]) => (
        <section key={h}>
          <h3>{h}</h3>
          {ps.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
        </section>
      ))}
    </article>
  )
}

/* the public page (?legal=privacy or ?legal=terms), no account needed */
export function LegalPage({ doc }) {
  const d = Object.prototype.hasOwnProperty.call(DOCS, doc) ? doc : 'privacy'
  useEffect(() => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme || 'glass'
    document.title = `${legalTitle(d)} · RoarMe`
  }, [d])
  const other = d === 'privacy' ? 'terms' : 'privacy'
  return (
    <div className="legal-page">
      <div className="legal-card">
        <a className="legal-brand" href={`${window.location.origin}${window.location.pathname}`}><Wordmark by /></a>
        <h1>{legalTitle(d)}</h1>
        <LegalDoc doc={d} />
        <a className="legal-other" href={legalUrl(other)}>{legalTitle(other)} →</a>
      </div>
    </div>
  )
}
