// ROARMAIL, the small part the app's frame needs (24 Dec 2026, a lighter start): the word, the icons, the switch, the way
// back and the count of unread mail. The mail itself is mail.jsx, fetched only where ROARMAIL is on.
import { useEffect, useState } from 'react'
import { onPhone } from './push.js'

export const KEY = 'roarme-mail-on'
// only on a phone (Alex, 24 Nov: "the mail in our chat is only for the phone; on the desktop there is the app itself")
export const mailHere = () => onPhone()
export const mailSwitchNow = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const s = (d, f) => <svg viewBox="0 0 24 24" width="20" height="20" fill={f ? 'currentColor' : 'none'} stroke={f ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
export const MAIL_I = {
  mail: s(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7l8 6 8-6" /></>),
  inbox: s(<><path d="M4 13l2.5-7h11L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M4 13h5l1 2h4l1-2h5" /></>),
  drafts: s(<><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /></>),
  sent: s(<><path d="M21 3L3 10.5l7 3 3 7z" /><path d="M10 13.5L21 3" /></>),
  spam: s(<><circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" /></>),
  trash: s(<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />),
  archive: s(<><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v10h14V9M10 13h4" /></>),
  flagged: s(<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />),
  folder: s(<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />),
  back: s(<path d="M15 5l-7 7 7 7" />),
  chev: s(<path d="M9 5l7 7-7 7" />),
  search: s(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></>),
  unread: s(<circle cx="12" cy="12" r="5" />, 1),
  star: s(<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />),
  starF: s(<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />, 1),
  clip: s(<path d="M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8" />),
  markUnread: s(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7l8 6 8-6" /><circle cx="19" cy="6" r="3" fill="currentColor" stroke="none" /></>),
  img: s(<><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M21 16l-5-5-8 8" /></>),
  conv: s(<path d="M5 17V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H8.5z" />),
  day: s(<><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>),
  sort: s(<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3" />),
  sender: s(<><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" /></>),
  compose: s(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>),
  reply: s(<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4" />),
  replyAll: s(<><path d="M12 14 7 9l5-5M7 9h7a6 6 0 0 1 6 6v4" /><path d="M7 14 2 9l5-5" /></>),
  forward: s(<path d="M15 14l5-5-5-5M20 9H10a6 6 0 0 0-6 6v4" />),
  move: s(<><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><path d="M10 13.5h6M13.5 11l2.5 2.5-2.5 2.5" /></>),
  block: s(<><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>),
  read: s(<><path d="M3 10l9-6 9 6v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3.5 10.5L12 16l8.5-5.5" /></>),
  x: s(<path d="M6 6l12 12M18 6L6 18" />),
  plus: s(<path d="M12 5v14M5 12h14" />),
  tick: s(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  more: s(<><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></>),
  grip: s(<path d="M5 9h14M5 15h14" />),
  select: s(<><circle cx="12" cy="12" r="9" /><path d="M8 12.3l2.8 2.8L16.2 9.5" /></>),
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
export const nextStep = { home: false, open: null }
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
