// ROARMAIL, the small part the app's frame needs (24 Dec 2026, a lighter start): the word, the icons, the switch, the way
// back and the count of unread mail. The mail itself is mail.jsx, fetched only where ROARMAIL is on.
import { useEffect, useState } from 'react'
import { onPhone } from './push.js'
import { FULL } from './fullIcons.jsx'
import { MAIL_APP } from './mailOnly.js'

export const KEY = 'roarme-mail-on'
// only on a phone (Alex, 24 Nov: "the mail in our chat is only for the phone; on the desktop there is the app itself")
export const mailHere = () => onPhone()
export const mailSwitchNow = () => { if (MAIL_APP) return true; try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const s = (d, f) => <svg viewBox="0 0 24 24" width="20" height="20" fill={f ? 'currentColor' : 'none'} stroke={f ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
export const MAIL_I = {
  mail: s(FULL.mail),
  inbox: s(FULL.inbox),
  drafts: s(FULL.file),
  sent: s(FULL.plane),
  spam: s(FULL.ban),
  trash: s(FULL.bin),
  archive: s(FULL.archive),
  flagged: s(FULL.star),
  folder: s(FULL.folder),
  back: s(<path strokeWidth="2.4" d="M15 5l-7 7 7 7" />),
  chev: s(<path d="M9 5l7 7-7 7" />),
  search: s(<><circle strokeWidth="2.4" cx="11" cy="11" r="6.5" /><path strokeWidth="2.4" d="M16 16l4 4" /></>),
  unread: s(<circle cx="12" cy="12" r="5" />, 1),
  star: s(FULL.star),
  starF: s(<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />, 1),
  clip: s(<path strokeWidth="2.4" d="M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8" />),
  markUnread: s(FULL.mailDot),
  img: s(FULL.image),
  conv: s(FULL.chat),
  day: s(FULL.calendar),
  sort: s(<path strokeWidth="2.4" d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3" />),
  sender: s(FULL.person),
  compose: s(FULL.pencil),
  reply: s(FULL.reply),
  replyAll: s(FULL.replyAll),
  forward: s(FULL.forward),
  move: s(FULL.folderMove),
  block: s(FULL.ban),
  read: s(FULL.mailOpen),
  x: s(<path d="M6 6l12 12M18 6L6 18" />),
  plus: s(<path strokeWidth="2.4" d="M12 5v14M5 12h14" />),
  tick: s(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  more: s(<><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></>),
  grip: s(<path d="M5 9h14M5 15h14" />),
  select: s(FULL.tick),
  send: s(<><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></>),
}
// the gold word, as PROJECTS: ROAR bold in gold, MAIL thin in the words' colour
export const MailWord = () => <span className="tab-gold"><b>ROAR</b><i>MAIL</i></span>
// every head inside ROARMAIL is one capsule, as wide and as tall as the folder bar: back at the left, a small picture
// and the name on one line in the middle, anything else at the right (Alex, 25 Nov: "make the menus alike")
// The capsule went (Alex, 25 Nov: "this bar goes; the arrow goes left and the dots right of it"): back lives in the
// app's head at the left, before the ⋯. Each step that can go back registers here; the newest one answers the head's
// back (roarme-mail-cmd 'back'), and the head is told whether there is one (roarme-mail-canback)
export const backs = []
export const mailCanBack = () => backs.length > 0
export const mailBackNow = () => { const h = backs[backs.length - 1]; if (h) h() }
// a tap on Mail in the bar at the foot always opens the mail's home (Alex, 26 Nov: "when I tap Mail, always to the
// mail's start"); a pull to refresh still comes back to the same step
// what the mail does when it opens: at its start, or straight on a mail
export const nextStep = { home: false, open: null, contacts: false, compose: null } // compose: { to } opens New Message
export const mailHomeNext = () => { nextStep.home = true; window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'home' } })) }
// a mail tapped in Unread opens in the ROARMAIL folder, at its own Inbox
export const openMailFromUnread = (m) => { nextStep.open = m; window.dispatchEvent(new CustomEvent('roarme-mail-open', { detail: m })) }
// a phone whose switch was turned off makes sure the server is not watching (an older build never told it)
export function syncMailWatch() {
  let off = false; try { off = localStorage.getItem(KEY) === '0' } catch { /* private window */ }
  if (off && mailHere()) import('./mail.jsx').then((m) => m.tellMailOff()).catch(() => {})
}
// every account's unread mail, for the app's own Unread
export function useMailUnread(on) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) { setN(0); return undefined }
    let stop = null, gone = false
    import('./mail.jsx').then((m) => { if (!gone) stop = m.watchUnread(setN) }).catch(() => {})
    return () => { gone = true; stop?.() }
  }, [on])
  return on ? n : 0
}
