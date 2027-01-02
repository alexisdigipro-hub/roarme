import { getPrefs } from './prefs.js'

/* RoarMe in English or Greek (Alex, 16 Oct: "only English and Greek, the whole app in Greek").
   The app is written in English; in Greek every interface text on the page is swapped for its
   translation as it appears (exact texts from i18n-el.js, the changing ones from PATTERNS below).
   Messages, names and bios are never touched. Changing the language reloads RoarMe. */

// the Greek dictionary (about 90 KB) is fetched only for someone who reads RoarMe in Greek
let EL = {}
const done = new Map() // texts already looked up: the patterns below run once per text, not on every redraw

// Russian and German (Alex, 1 Dec): their own dictionaries (i18n-ru.js, i18n-de.js), each with EL (exact texts,
// What's New lines too) and PAT ([regex source, replace template]) for the texts with names and numbers
export const LANGS = [['en', 'English', 'English'], ['el', 'Greek', 'Ελληνικά'], ['ru', 'Russian', 'Русский'], ['de', 'German', 'Deutsch']]
const LOCALES = { en: 'en-GB', el: 'el-GR', ru: 'ru-RU', de: 'de-DE' }
export const lang = () => { const l = getPrefs().lang; return LOCALES[l] ? l : 'en' }
export const locale = () => LOCALES[lang()]
export const langName = () => (LANGS.find(([k]) => k === lang()) || LANGS[0])[2]
let PAT = [] // the patterns of Russian or German, compiled once loaded

const plural = (n, one, many) => (Number(n) === 1 ? one : many)
const dur = (n, unit) => {
  const u = { hour: ['ώρα', 'ώρες'], day: ['ημέρα', 'ημέρες'], week: ['εβδομάδα', 'εβδομάδες'], month: ['μήνα', 'μήνες'] }[unit.replace(/s$/, '')]
  return `${n} ${plural(n, u[0], u[1])}`
}
const ago = (s) => s.replace(/^now$/, 'τώρα').replace(/^(\d+) min ago$/, 'πριν από $1 λεπ.').replace(/^(\d+) h ago$/, 'πριν από $1 ώρ.')

// texts with names and numbers in them
const PATTERNS = [
  // what the mail's shield says (2 Jan 2027)
  [/^It says it is (.+), but it does not come from a \1 address\.$/, (_, a) => `Λέει ότι είναι ${a}, αλλά δεν έρχεται από διεύθυνση της ${a}.`],
  [/^The sender’s address is made to look like (.+)\.$/, (_, a) => `Η διεύθυνση του αποστολέα είναι φτιαγμένη να μοιάζει με της ${a}.`],
  [/^Replies go to another address: (.+)$/, (_, a) => `Οι απαντήσεις πάνε σε άλλη διεύθυνση: ${a}`],
  [/^A file that can run something or hide what it is: (.+)$/, (_, a) => `Αρχείο που μπορεί να τρέξει κάτι ή να κρύβει τι είναι: ${a}`],
  // RoarMe Pro (26 Dec 2026)
  [/^([\d.]+ GB) of ([\d.]+ GB)$/, (_, a, b) => `${a} από ${b}`],
  [/^([\d.]+ GB) left$/, (_, a) => `Μένουν ${a}`],
  [/^Yours until (.+)\.$/, (_, a) => `Δικό σου ως ${a}.`],
  [/^Renews on (.+)\.$/, (_, a) => `Ανανεώνεται στις ${a}.`],
  [/^(.+) is over (1|2) GB\. Send it with RoarTransfer\.$/, (_, a, g) => `Το ${a} είναι πάνω από ${g} GB. Στείλ' το με RoarTransfer.`],
  [/^(.+) is over 1 GB, the most RoarTransfer takes\.$/, (_, a) => `Το ${a} είναι πάνω από 1 GB, το όριο του RoarTransfer.`],
  [/^Up to (\d+) MB in the chat$/, (_, a) => `Ως ${a} MB στη συνομιλία`],
  [/^Bigger\? RoarTransfer sends up to ([\d.]+) GB\.$/, (_, a) => `Πιο μεγάλο; Το RoarTransfer στέλνει ως ${a} GB.`],
  [/^Over (\d+) MB: it goes by RoarTransfer, up to 1 GB, kept 3 days\.$/, (_, a) => `Πάνω από ${a} MB: πάει με RoarTransfer, ως 1 GB, και μένει 3 μέρες.`],
  [/^(\d+) files over (\d+) MB go by RoarTransfer, kept 3 days\.$/, (_, a, b) => `${a} αρχεία πάνω από ${b} MB πάνε με RoarTransfer και μένουν 3 μέρες.`],
  [/^A group can have up to (\d+) people\.$/, (_, a) => `Μια ομάδα χωράει έως ${a} άτομα.`],
  [/^You have not sent anything with RoarTransfer yet\. Files over (\d+) MB in a chat go with it\.$/, (_, a) => `Δεν έχεις στείλει ακόμα με RoarTransfer. Αρχεία πάνω από ${a} MB σε συνομιλία πάνε με αυτό.`],
  [/^Any file, as it is\. Free sends (\d+) MB\.$/, (_, a) => `Κάθε αρχείο, όπως είναι. Δωρεάν ως ${a} MB.`],
  [/^Files over (\d+) MB that you send will show here\.$/, (_, a) => `Εδώ θα φαίνονται όσα αρχεία στέλνεις πάνω από ${a} MB.`],
  [/^(\d+) files are over (\d+) MB, the most a chat takes\.$/, (_, a, b) => `${a} αρχεία είναι πάνω από ${b} MB, το όριο της συνομιλίας.`],
  [/^Over (\d+) MB, the most a chat takes\.$/, (_, a) => `Πάνω από ${a} MB, το όριο της συνομιλίας.`],
  [/^(.+) is over (\d+) MB, the most a chat takes\.$/, (_, a, b) => `Το ${a} είναι πάνω από ${b} MB, το όριο της συνομιλίας.`],
  [/^(.+) wants to message you\. They will not know you have read this until you accept\.$/, (_, n) => `Θέλει να σου γράψει: ${n}. Δεν θα δει ότι το διάβασες, μέχρι να αποδεχτείς.`],
  [/^(.+) goes into your phone's contacts too\.$/, (_, n) => `Η επαφή ${n} θα μπει και στις επαφές του κινητού σου.`],
  [/^(\d+) delivered$/, (_, n) => `${n} ${n === '1' ? 'παραδόθηκε' : 'παραδόθηκαν'}`],
  [/^Call (\d+) People$/, (_, n) => `Κλήση σε ${n} άτομα`],
  [/^Calling (\d+) more people$/, (_, n) => `Καλούνται ${n} ακόμα άτομα`],
  [/^We sent a code to (.+)\. Type it here, or tap the link in the email\.$/, (_, e) => `Στείλαμε έναν κωδικό στο ${e}. Γράψ' τον εδώ ή πάτα τον σύνδεσμο στο email.`],
  [/^We sent a 6-digit code by SMS to (.+)\.$/, (_, n) => `Στείλαμε έναν 6ψήφιο κωδικό με SMS στο ${n}.`],
  [/^Try again in (\d+) sec$/, (_, n) => `Ξανά σε ${n} δευτ.`],
  [/^Wrong passcode, 2 tries left$/, () => 'Λάθος κωδικός, άλλες 2 προσπάθειες'],
  [/^Wrong passcode, 1 try left$/, () => 'Λάθος κωδικός, άλλη 1 προσπάθεια'],
  [/^Send Again in (\d+)s$/, (_, n) => `Στείλε ξανά σε ${n} δευτ.`],
  [/^up to (\d) GB · until (.+)$/, (_, g, d) => `έως ${g} GB · ως ${d}`],
  [/^(\d+) files · (.+) of (\d) GB$/, (_, n, s, g) => `${n} αρχεία · ${s} από ${g} GB`],
  [/^1 file · (.+) of (\d) GB$/, (_, s, g) => `1 αρχείο · ${s} από ${g} GB`],
  [/^This is over ([\d.]+) GB, the most you can send at once\.$/, (_, g) => `Είναι πάνω από ${g} GB, το όριο για μία αποστολή.`],
  [/^up to ([\d.]+) GB$/, (_, g) => `έως ${g} GB`],
  [/^of ([\d.]+) GB$/, (_, g) => `από ${g} GB`],
  [/^(\d+) days$/, (_, n) => `${n} μέρες`],
  [/^Over ([\d.]+) GB$/, (_, g) => `Πάνω από ${g} GB`],
  [/^Until (.+)$/, (_, d) => `Ως ${d}`],
  [/^and (\d+) more$/, (_, n) => `και ${n} ακόμα`],
  [/^(\d+) files · (.+)$/, (_, n, s) => `${n} αρχεία · ${s}`],
  [/^1 file · (.+)$/, (_, s) => `1 αρχείο · ${s}`],
  [/^Remind me on (.+) at (\d{1,2}:\d{2})$/, (_, d, h) => `Υπενθύμιση ${d}, ${h}`],
  [/^Reminder set for (.+) at (\d{1,2}:\d{2})$/, (_, d, h) => `Υπενθύμιση για ${d}, ${h}`],
  [/^Role · (\d+) people$/, (_, n) => `Ρόλος · ${n} άτομα`],
  [/^@(\S+) is taken by RoarMe$/, (_, n) => `Το @${n} το χρησιμοποιεί το RoarMe`],
  [/^@(\S+) added$/, (_, n) => `Προστέθηκε το @${n}`],
  [/^Answer as (.+)…$/, (_, n) => `Απάντησε ως ${n}…`],
  [/^Updated to RoarMe (\d+\.\d+\.\d+)$/, (_, v) => `Ενημερώθηκε στο RoarMe ${v}`],
  [/^(.+) asks to delete your message( \(1 of (\d+)\))?$/, (_, n, x, c) => `${n}: ζητάει να σβηστεί το μήνυμά σου${c ? ` (1 από ${c})` : ''}`],
  [/^Asked (.+) to delete it$/, (_, n) => `Ζητήθηκε από ${n} να το σβήσει`],
  [/^(.+) deleted the message$/, (_, n) => `${n}: έσβησε το μήνυμα`],
  [/^(.+) kept the message$/, (_, n) => `${n}: κράτησε το μήνυμα`],
  [/^Waiting for (.+)$/, (_, n) => `Αναμονή για ${n}`],
  [/^(.+) is now an admin$/, (_, n) => `${n}: έγινε admin`],
  [/^(.+) is no longer an admin$/, (_, n) => `${n}: δεν είναι πια admin`],
  [/^Send on (.+) at (\d{1,2}:\d{2})$/, (_, d, h) => `Αποστολή ${d}, ${h}`],
  [/^Save for (.+) at (\d{1,2}:\d{2})$/, (_, d, h) => `Αποθήκευση για ${d}, ${h}`],
  [/^Scheduled for (.+) at (\d{1,2}:\d{2})$/, (_, d, h) => `Προγραμματίστηκε για ${d}, ${h}`],
  [/^(\d{1,2} \S+ \d{4}) at (\d{1,2}:\d{2})$/, (_, d, h) => `${d}, ${h}`],
  [/^RoarMe (\d+\.\d+\.\d+) is ready$/, (_, v) => `Το RoarMe ${v} είναι έτοιμο`],
  [/^Downloading RoarMe (\d+\.\d+\.\d+)$/, (_, v) => `Λήψη του RoarMe ${v}`],
  [/^(.+) gave you a task$/, (_, n) => `${n}: σου έδωσε ένα task`],
  [/^(.+) accepted your task$/, (_, n) => `${n}: αποδέχτηκε το task σου`],
  [/^(.+) declined your task$/, (_, n) => `${n}: απέρριψε το task σου`],
  [/^(.+) finished your task$/, (_, n) => `${n}: ολοκλήρωσε το task σου`],
  [/^(.+) started your task$/, (_, n) => `${n}: ξεκίνησε το task σου`],
  [/^Sent to (.+): waiting for an answer$/, (_, n) => `Στάλθηκε σε ${n}: περιμένει απάντηση`],
  [/^(\d+) people joined$/, (_, n) => `Μπήκαν ${n} άτομα`],
  [/^(\d+) members$/, (_, n) => `${n} μέλη`],
  [/^(\d+) hours later$/, (_, n) => `${n} ώρες μετά`],
  [/^Their name: (.+)$/, (_, n) => `Το όνομά του/της: ${n}`],
  [/^(\d+) selected$/, (_, n) => `${n} επιλεγμένα`],
  [/^(\d+) chats?$/, (_, n) => `${n} ${plural(n, 'συνομιλία', 'συνομιλίες')}`],
  [/^(\d+) of (\d+)$/, (_, a, b) => `${a} από ${b}`],
  [/^(\d+)% · (.+) of (.+)$/, (_, p, a, b) => `${p}% · ${a} από ${b}`],
  [/^(\d+) h ago$/, (_, n) => `πριν από ${n} ώρ.`],
  [/^(\d+) min ago$/, (_, n) => `πριν από ${n} λεπ.`],
  [/^active (.+)$/, (_, s) => `ενεργή ${ago(s)}`],
  [/^last seen yesterday$/, () => 'τελευταία φορά χθες'],
  [/^last seen (.+)$/, (_, s) => `τελευταία φορά ${s}`],
  [/^Muted for (\d+) (hours?|days?)$/, (_, n, u) => `Σίγαση για ${dur(n, u)}`],
  [/^Messages go after 1 (day|week|month)$/, (_, u) => `Τα μηνύματα σβήνουν μετά από ${dur(1, u)}`],
  [/^(\d+) messages forwarded$/, (_, n) => `Προωθήθηκαν ${n} μηνύματα`],
  [/^Moved to (.+)$/, (_, t) => `Μεταφέρθηκε: ${t}`],
  [/^(\d+) moved to (.+)$/, (_, n, t) => `${n} μεταφέρθηκαν: ${t}`],
  [/^Move (\d+) to$/, (_, n) => `Μεταφορά ${n} σε`],
  [/^Topic in (.+)$/, (_, t) => `Θέμα στο ${t}`],
  [/^Moved from (.+)$/, (_, t) => `Από: ${t}`],
  [/^Call ended · (.+)$/, (_, t) => `Η κλήση τελείωσε · ${t}`],
  [/^Missed call from (.+)$/, (_, w) => `Αναπάντητη κλήση από ${w}`],
  [/^(.+) did not answer$/, (_, w) => `Δεν απάντησε: ${w}`],
  [/^(.+) declined$/, (_, w) => `Απέρριψε την κλήση: ${w}`],
  [/^(.+) is on another call$/, (_, w) => `Σε άλλη κλήση: ${w}`],
  [/^(.+) does not take calls from you\.$/, (_, w) => `${w}: δεν δέχεται κλήσεις από σένα.`],
  [/^(.+) is over 100 MB\.$/, (_, f) => `${f}: πάνω από 100 MB.`],
  [/^Making it smaller · (\d+)%$/, (_, n) => `Γίνεται μικρότερο · ${n}%`],
  [/^(.+) is over 100 MB even made smaller\. Send a shorter clip\.$/, (_, f) => `${f}: πάνω από 100 MB ακόμα και μικρότερο. Στείλε πιο σύντομο απόσπασμα.`],
  [/^(.+) is over 3 GB, the most RoarTransfer takes\.$/, (_, f) => `${f}: πάνω από 3 GB, το όριο του RoarTransfer.`],
  [/^RoarTransfer · (\d+)% · (.+) of (.+)$/, (_, n, a, b) => `RoarTransfer · ${n}% · ${a} από ${b}`],
  [/^(\d+) files over 100 MB go by RoarTransfer, kept 3 days\.$/, (_, n) => `${n} αρχεία πάνω από 100 MB πάνε με RoarTransfer και μένουν 3 μέρες.`],
  [/^(Bold|Italic|Underline|Strikethrough|Code|Spoiler) \((.+)\)$/, (_, w, k) => `${{ Bold: 'Έντονα', Italic: 'Πλάγια', Underline: 'Υπογράμμιση', Strikethrough: 'Διαγραφή', Code: 'Κώδικας', Spoiler: 'Spoiler' }[w]} (${k})`],
  [/^(\d+) files sent!$/, (_, n) => `Στάλθηκαν ${n} αρχεία!`],
  [/^(\d+) files · (.+) of 3 GB$/, (_, n, s) => `${n} αρχεία · ${s} από 3 GB`],
  [/^1 file · (.+) of 3 GB$/, (_, s) => `1 αρχείο · ${s} από 3 GB`],
  [/^(.+) of (.+) · (\d+) of (\d+) sent$/, (_, a, b, x, y) => `${a} από ${b} · ${x} από ${y} στάλθηκαν`],
  [/^In (.+), and anyone with the link can download until (.+)\.$/, (_, w, d) => `Στο ${w}, και όποιος έχει το link μπορεί να το κατεβάσει ως ${d}.`],
  [/^Pinned message (\d+) of (\d+)$/, (_, a, b) => `Καρφιτσωμένο ${a} από ${b}`],
  [/^Pinned messages · (\d+)$/, (_, n) => `Καρφιτσωμένα · ${n}`],
  [/^(\d+) pinned messages$/, (_, n) => `${n} καρφιτσωμένα μηνύματα`],
  [/^Delete (\d+) Files$/, (_, n) => `Διαγραφή ${n} αρχείων`],
  [/^Delete (\d+) files for everyone\?$/, (_, n) => `Διαγραφή ${n} αρχείων για όλους;`],
  [/^Delete (\d+) files for you\?$/, (_, n) => `Διαγραφή ${n} αρχείων για σένα;`],
  [/^(\d+) days left$/, (_, n) => `μένουν ${n} μέρες`],
  [/^(\d+) h left$/, (_, n) => `μένουν ${n} ώρες`],
  [/^([A-Z0-9]{1,5}) · (Video|Image|Audio|Document|File)$/, (_, e, k) => `${e} · ${{ Video: 'Βίντεο', Image: 'Εικόνα', Audio: 'Ήχος', Document: 'Έγγραφο', File: 'Αρχείο' }[k]}`],
  [/^until (.+)$/, (_, d) => `ως ${d}`],
  [/^of 3 GB · (\d+) files$/, (_, n) => `από 3 GB · ${n} αρχεία`],
  [/^of 3 GB · 1 file$/, () => 'από 3 GB · 1 αρχείο'],
  [/^(\d+) Photos?, (\d+) Videos?$/, (_, p, v) => `${p} φωτογραφίες, ${v} βίντεο`],
  [/^New RoarMe app: (.+)$/, (_, v) => `Νέα εφαρμογή RoarMe: ${v}`],
  [/^You have (.+)\. Download it and install it over the old one\.$/, (_, v) => `Έχεις την ${v}. Κατέβασέ τη και βάλ’ τη πάνω από την παλιά.`],
  [/^RoarMe (\d+\.\d+\.\d+) is out$/, (_, v) => `Βγήκε το RoarMe ${v}`],
  [/^Version (.+)$/, (_, v) => `Έκδοση ${v}`],
  [/^Delete all (\d+) calls from your list\? The other person keeps theirs\.$/, (_, n) => `Διαγραφή και των ${n} κλήσεων από τη λίστα σου; Ο άλλος κρατά τις δικές του.`],
  [/^Joined (.+)$/, (_, d) => `Γράφτηκε ${d}`],
  [/^Seen (.+)$/, (_, d) => `Εμφανίστηκε ${d}`],
  [/^(\d+) messages$/, (_, n) => `${n} μηνύματα`],
  [/^(\d+) chats$/, (_, n) => `${n} συζητήσεις`],
  [/^(\d+) files · (.+)$/, (_, n, b) => `${n} αρχεία · ${b}`],
  [/^(\d+) new messages$/, (_, n) => `${n} νέα μηνύματα`],
  [/^in (\d+) chats$/, (_, n) => `σε ${n} συνομιλίες`],
  [/^and (\d+) more$/, (_, n) => `και ${n} ακόμα`],
  [/^(\d+) min read$/, (_, n) => `${n} λεπτά ανάγνωσης`],
  [/^(\d+) min$/, (_, n) => `${n} λεπτά`],
  [/^In (\d+) min$/, (_, n) => `Σε ${n} λεπτά`],
  [/^Join from (.+)$/, (_, t) => `Μπες από τις ${t}`],
  [/^In (\d+) h (\d+) min$/, (_, h, n) => `Σε ${h} ώρ. ${n} λεπ.`],
  [/^In (\d+) h$/, (_, h) => `Σε ${h} ώρ.`],
  [/^In (\d+) days$/, (_, n) => `Σε ${n} μέρες`],
  [/^Starting now: (.+)$/, (_, t) => `Ξεκινά τώρα: ${t}`],
  [/^Call with (.+)$/, (_, w) => `Κλήση με ${w}`],
  [/^Expires in (\d+) days$/, (_, n) => `Λήγει σε ${n} μέρες`],
  [/^Expires in (\d+) h$/, (_, n) => `Λήγει σε ${n} ώρες`],
  [/^Expires (.+)$/, (_, d) => `Λήγει ${d}`],
  [/^(.+) added$/, (_, w) => `Προστέθηκε: ${w}`],
  [/^(.+) removed$/, (_, w) => `Αφαιρέθηκε: ${w}`],
  [/^(.+) blocked$/, (_, w) => `Αποκλείστηκε: ${w}`],
  [/^(.+) unblocked$/, (_, w) => `Άρση αποκλεισμού: ${w}`],
  [/^Block (.+)\? They will not be able to message or call you, or add you to groups\.$/, (_, w) => `Αποκλεισμός: ${w}; Δεν θα μπορεί να σου στέλνει μηνύματα, να σε καλεί ή να σε βάζει σε ομάδες.`],
  [/^Chats in (.+)$/, (_, f) => `Συνομιλίες στο ${f}`],
  [/^Clear the history of (.+)\? It goes for you only\. Once everyone in the chat has cleared it, it leaves RoarMe's servers too\.$/, (_, w) => `Εκκαθάριση ιστορικού με ${w}; Σβήνει μόνο για σένα. Όταν το σβήσουν όλοι στη συνομιλία, φεύγει και από τους servers του RoarMe.`],
  [/^Delete (.+) and leave the group\?$/, (_, g) => `Διαγραφή της ομάδας ${g} και αποχώρηση;`],
  [/^Delete (.+) for everyone, with all its messages\?$/, (_, g) => `Διαγραφή της ομάδας ${g} για όλους, μαζί με όλα τα μηνύματα;`],
  [/^Delete the chat with (.+) from your list\? A new message brings it back\.$/, (_, w) => `Διαγραφή της συνομιλίας με ${w} από τη λίστα σου; Ένα νέο μήνυμα τη φέρνει πίσω.`],
  [/^Delete this chat from your list\? A new message brings it back\.$/, () => 'Διαγραφή αυτής της συνομιλίας από τη λίστα σου; Ένα νέο μήνυμα τη φέρνει πίσω.'],
  [/^Delete (\d+) chats from your list\? A new message brings it back\.$/, (_, n) => `Διαγραφή ${n} συνομιλιών από τη λίστα σου; Ένα νέο μήνυμα τις φέρνει πίσω.`],
  [/^Delete the folder (.+)\? The chats in it stay\.$/, (_, f) => `Διαγραφή του φακέλου ${f}; Οι συνομιλίες του μένουν.`],
  [/^Leave (.+)\? You are its admin, so the group and all its messages are deleted for everyone\.$/, (_, g) => `Αποχώρηση από ${g}; Είσαι ο admin, οπότε η ομάδα και όλα τα μηνύματά της σβήνονται για όλους.`],
  [/^Leave (.+)\?$/, (_, g) => `Αποχώρηση από ${g};`],
  [/^No messages with (.+) yet\. Say hi\.$/, (_, w) => `Δεν υπάρχουν ακόμα μηνύματα με ${w}. Πες ένα γεια.`],
  [/^Remove (.+) from (.+)\?$/, (_, w, g) => `Αφαίρεση ${w} από ${g};`],
  [/^Quote from yourself$/, () => 'Παράθεση από τον εαυτό σου'],
  [/^Quote from (.+)$/, (_, w) => `Παράθεση από ${w}`],
  [/^Reply to yourself$/, () => 'Απάντηση στον εαυτό σου'],
  [/^Reply to (.+)$/, (_, w) => `Απάντηση σε ${w}`],
  [/^Seen by (.+)$/, (_, w) => `Το είδαν: ${w}`],
  [/^Sign out all (\d+) sign-ins on (.+)\? This device stays signed in\.$/, (_, n, d) => `Αποσύνδεση και των ${n} συνδέσεων σε ${d}; Αυτή η συσκευή μένει συνδεδεμένη.`],
  [/^Sign out (.+)\?$/, (_, d) => `Αποσύνδεση: ${d};`],
  [/^Sign Out All on (.+)$/, (_, d) => `Αποσύνδεση όλων: ${d}`],
  [/^(\d+) sign-ins?$/, (_, n) => (n === '1' ? '1 σύνδεση' : `${n} συνδέσεις`)],
  [/^(\d+) sign-ins, the ones above$/, (_, n) => `Οι ${n} συνδέσεις από πάνω`],
  [/^Theme updated: (.+)$/, (_, t) => `Το θέμα άλλαξε: ${t}`],
  [/^Upload failed \((.+)\)$/, (_, c) => `Το ανέβασμα απέτυχε (${c})`],
  [/^Your photo for (.+)$/, (_, w) => `Η φωτογραφία σου για ${w}`],
  [/^Photo · (.+)$/, (_, s) => `Φωτογραφία · ${s}`],
  [/^Video · (.+)$/, (_, s) => `Βίντεο · ${s}`],
  [/^GIF · (.+)$/, (_, s) => `GIF · ${s}`],
  [/^Open RoarMe \((\d+) unread\)$/, (_, n) => `Άνοιγμα RoarMe (${n} αδιάβαστα)`],
  [/^(\d+) px$/, (_, n) => `${n} px`],
  [/^Chat with (.+)$/, (_, n) => `Συνομιλία με ${n}`],
  [/^Remove (.+)$/, (_, n) => `Αφαίρεση: ${n}`],
  [/^About (.+)$/, (_, n) => `Σχετικά: ${n}`],
  [/^Unread, (\d+)$/, (_, n) => `Μη αναγνωσμένα, ${n}`],
  [/^(\d+) Photos?$/, (_, n) => `${n} ${plural(n, 'φωτογραφία', 'φωτογραφίες')}`],
  [/^(\d+) Videos?$/, (_, n) => `${n} βίντεο`],
]

/* one text in Greek, keeping the spaces around it; anything unknown stays as it is */
export function tr(s) {
  if (lang() === 'en' || typeof s !== 'string') return s
  const t = s.trim()
  if (!t || !/[A-Za-z]/.test(t)) return s
  let out = done.get(t)
  if (out === undefined) {
    out = EL[t]
    // "@nina · last seen 21:04": the name stays, the rest is translated (2 Dec)
    const at = out == null && /^(@\S+ · )(.+)$/.exec(t)
    if (at) { const rest = tr(at[2]); if (rest !== at[2]) out = at[1] + rest }
    if (out == null) {
      if (lang() === 'el') {
        for (const [re, f] of PATTERNS) {
          const m = t.match(re)
          if (m) { out = f(...m); break }
        }
      } else {
        for (const [re, tpl] of PAT) {
          if (re.test(t)) { out = t.replace(re, tpl); break }
        }
      }
    }
    if (out == null) out = null
    if (done.size > 5000) done.clear()
    done.set(t, out)
  }
  return out == null ? s : s.replace(t, out)
}

// what is never translated: messages, names, bios, file names, previews of themes and wallpapers
const SKIP = '.rtip, .bubble .text, .quote span, .peek-msg span, .pf-field span, .compose-ref-text span, .fmt-pre, .fmt-code, .room-top strong, .head-text strong, .person-text b, .pf-name, .set-me-text, .call-who b, .file-text b, .music-top b, .wall-b, .set-preview, .mfa-secret, kbd, [data-raw]'
const ATTRS = ['placeholder', 'title', 'aria-label']

function fixText(node) {
  const el = node.parentElement
  if (!el || el.closest(SKIP) || el.closest('script, style')) return
  const v = node.nodeValue
  const n = tr(v)
  if (n !== v) node.nodeValue = n
}
function fixAttrs(el) {
  if (el.closest(SKIP)) return
  ATTRS.forEach((a) => {
    const v = el.getAttribute(a)
    if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n) }
  })
}
// one pass over what came in: a part never translated (a message, a name) is passed over whole, so opening a chat
// no longer checks every word of every message against the list above (Alex, 21 Oct: RoarMe lighter)
const NEVER = `${SKIP}, script, style, svg`
const prune = { acceptNode: (n) => (n.nodeType === 1 && n.matches(NEVER) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }
function setAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a)
    if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n) }
  }
}
function walk(root) {
  if (root.nodeType === 3) { fixText(root); return }
  if (root.nodeType !== 1 || root.closest(NEVER)) return
  setAttrs(root)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, prune)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 1) setAttrs(n)
    else { const v = n.nodeValue; const t = tr(v); if (t !== v) n.nodeValue = t }
  }
}

export function startI18n() {
  document.documentElement.lang = lang()
  if (lang() === 'en') return
  // the browser's own windows (confirm, prompt) in the language too
  const oc = window.confirm.bind(window)
  const op = window.prompt.bind(window)
  window.confirm = (m) => oc(tr(m))
  window.prompt = (m, d) => op(tr(m), d)
  const obs = new MutationObserver((list) => {
    list.forEach((m) => {
      if (m.type === 'characterData') fixText(m.target)
      else if (m.type === 'attributes') fixAttrs(m.target)
      else m.addedNodes.forEach(walk)
    })
  })
  const go = () => {
    walk(document.body)
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
  }
  const load = { el: () => import('./i18n-el.js'), ru: () => import('./i18n-ru.js'), de: () => import('./i18n-de.js') }[lang()]
  load().then((m) => {
    EL = m.EL
    PAT = (m.PAT || []).map(([src, tpl]) => [new RegExp(src), tpl])
    done.clear()
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go)
  })
}
