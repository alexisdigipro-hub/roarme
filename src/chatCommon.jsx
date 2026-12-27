// Small things the chat list, an open chat and their windows share.
// (out of Chat.jsx, 22 Dec 2026)
import { svg } from './ui.jsx'
import { supabase } from './lib.js'
import { copySongMeta } from './songMeta.js'
import { TRANSFER_DAYS } from './transfer.jsx'
import { createPortal } from 'react-dom'
import { useLayoutEffect, useRef, useState } from 'react'
import { hasMark } from './format.jsx'
import { nameHas } from './fancy.jsx'
import { klipyOf } from './gif.jsx'
import { tmlWord } from './tml.jsx'
import { FULL } from './fullIcons.jsx'

// Settings and a profile load only when opened (Alex, 21 Oct: RoarMe lighter at start)
// a part that comes only when opened (Settings, the profile, Tasks) is a file of the version the app started with; once a
// newer version is out that file is gone, and the part opened to nothing (Alex, 12 Nov: "where did the settings go?").
// So a part that cannot be fetched starts RoarMe again on the new version, once, instead of leaving a hole
// Saved Messages (Alex, 5 Dec 2026, "3"): one's chat with oneself, a direct chat whose only member is me (roar_open_saved)
export const isSavedRoom = (r, meId) => !!r && r.kind === 'direct' && (r.members || []).length === 1 && r.members[0] === meId

// Leaving a group (Alex, 27 Dec 2026): its last admin takes it away for everyone, with its messages (roar_leave,
// supabase/leave-last-admin.sql), so the question says so first. If the other admins cannot be read, it says the heavier thing
export async function leaveWords(room, title, meId, plain) {
  if (room.role !== 'admin') return plain
  const { data } = await supabase.from('roar_members').select('user_id').eq('room_id', room.room_id).eq('role', 'admin').neq('user_id', meId).limit(1)
  return data?.length ? plain : `Leave ${title}? You are its admin, so the group and all its messages are deleted for everyone.`
}

/* ---------- the app ---------- */
// Bring a folder's tab whole into sight in the folder bar (Alex, 23 Nov): clear of the bar's left edge and of
// Archived, which is held over the bar's right end, so a tab chosen by a tap or a slide is never half hidden
// a chat opened by the keyboard's arrows keeps the focus off its writing box, so the next arrow moves on (26 Nov)
export const arrowOpen = { at: 0 }
// PRO in letters of our own, for Settings and Pro's own page
const PRO_LETTERS = <g fill="none" stroke="currentColor" strokeWidth="2.1"><path d="M8.05 15.2V5.85h3.3a2.75 2.75 0 0 1 0 5.5h-3.3M18.35 15.2V5.85h3.5a2.7 2.7 0 0 1 0 5.4h-3.5M21.7 11.2l3 4" /><ellipse cx="33" cy="10" rx="4.25" ry="4.25" /></g>
// Settings' row of RoarMe Pro: a gold letter, for Pro is a name in gold (Alex, 27 Dec 2026). The PRO mark stands on the gift's card alone (giftPro.jsx)
export const PRO_A = <svg className="rp-word" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20 12 4l7 16M7.6 14h8.8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
export const PRO_PILL = <svg className="rp-pill" viewBox="0 0 45 20" aria-hidden="true">{PRO_LETTERS}</svg>
// Who has RoarMe Pro wears no mark: the name itself is gold and a light passes over it (Alex, 27 Dec 2026, "3" of five ideas; before
// it a paw, then a gold PRO). An emoji in a name keeps its own colours: gold is cut to the letters, so it gets a span that is painted
const EMO = /((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|[\u200d\ufe0f\u20e3])+)/u
export function goldName(on, text) {
  if (!on) return tmlWord(text)
  return <span className="gname" title="RoarMe Pro">{tmlWord(text, false, (t) => (typeof t !== 'string' || !EMO.test(t) ? t : t.split(EMO).map((x, i) => (i % 2 ? <span key={i} className="gname-emo">{x}</span> : x))))}</span>
}
export const OFFICIAL = <i className="official" title="Official RoarMe account" aria-label="Official">{svg(<><path d="M12 2.5l2.4 1.8 3-.1.9 2.8 2.4 1.8-.9 2.8.9 2.8-2.4 1.8-.9 2.8-3-.1L12 21.5l-2.4-1.8-3 .1-.9-2.8L3.3 15.2l.9-2.8-.9-2.8 2.4-1.8.9-2.8 3 .1z" fill="currentColor" stroke="none" /><path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke="#fff" strokeWidth="2.2" /></>, 15)}</i>

export async function copyMessageTo(m, roomId, meId) {
  let file = m.file || null
  const from = file?.path
  if (file?.path && file.store !== 'pro') { // a Pro file is shown again, not copied: any message that has it keeps it
    const to = `${roomId}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
    const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to)
    if (error) return { error }
    file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) }
    if (file.thumb) {
      const tTo = `${roomId}/${crypto.randomUUID()}-thumb.jpg`
      const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo)
      file = { ...file, thumb: tErr ? undefined : tTo }
    }
  }
  // what the card plays and shows of a RoarTransfer video (light.js) goes along, as files of that chat
  const along = async (p, name) => {
    if (typeof p !== 'string' || p === 'self') return p
    const to = `${roomId}/${crypto.randomUUID()}-${name}`
    const { error } = await supabase.storage.from('roar-files').copy(p, to)
    return error ? null : to
  }
  const withLight = async (f) => {
    const [light, thumb] = await Promise.all([along(f.light, 'light.mp4'), f.token ? along(f.thumb, 'still.jpg') : undefined])
    const out = { ...f }
    if ('light' in f) out.light = light || false
    if (f.token && f.thumb) { if (thumb) out.thumb = thumb; else delete out.thumb }
    return out
  }
  if (file && 'light' in file) file = await withLight(file)
  if (file?.roartransfer?.files) file = { ...file, roartransfer: { ...file.roartransfer, files: await Promise.all(file.roartransfer.files.map(withLight)) } }
  const res = await supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file, ...(klipyOf(m) ? { no_preview: true } : {}) }).select().single()
  if (!res.error && from && file?.path !== from) await copySongMeta(m.room_id, from, roomId, file.path)
  return res
}

export function SubFly({ at: at0, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    let at = at0
    if (!el || !at) return
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, gap = 6
    // sides from the whole menu (a row's own box may be narrower than the menu), the height from the row
    const mb = document.querySelector('.ctx .ctx-menu')?.getBoundingClientRect()
    at = mb ? { top: at.top, bottom: at.bottom, left: mb.left, right: mb.right } : at
    const right = at.right + gap + w <= vw - 8, leftSide = !right && at.left - gap - w >= 8
    if (right || leftSide) {
      const left = right ? at.right + gap : at.left - gap - w
      setPos({ left, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: `${right ? 'left' : 'right'} top` })
      return
    }
    // a phone: the menu stands at the left, so the choices come out at its right, as narrow as the room there (Alex, 19 Nov)
    const room = vw - 8 - (at.right + gap)
    if (room >= 120) {
      setPos({ left: at.right + gap, width: room, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: 'left top' })
      return
    }
    // no room at either side (a phone): it floats just under the row, its right edge on the row's arrow, so the row stays seen
    const below = at.bottom + 4 + h <= vh - 8
    setPos({ left: Math.max(8, Math.min(at.right - w, vw - 8 - w)), top: below ? at.bottom + 4 : Math.max(8, at.top - 4 - h), origin: `right ${below ? 'top' : 'bottom'}` })
  }, [at0?.top, at0?.left])
  return createPortal(
    <div ref={ref} className={`sub-menu menu-list sub-fly${pos ? ' on' : ''}`} style={pos ? { left: pos.left, top: pos.top, transformOrigin: pos.origin, ...(pos.width ? { width: pos.width, minWidth: 0 } : {}) } : undefined} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>,
    document.body,
  )
}
/* recording by holding (Alex, 12 Nov, from Telegram): the signs, the clock to the hundredth and the round video's window */
export const CHEV_L = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path strokeWidth="2.4" d="M15 5l-7 7 7 7" /></svg>
export const CHEV_U = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>
export const VNOTE_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.videoNote}</svg>
export const BW_UNDO = svg(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />, 22)
export const BW_NUM = svg(<><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 5h1.5v4M4 9h3" strokeWidth="1.4" /><path d="M4 14.5c.4-.6 2.6-.7 2.6.6 0 1-2.6 1.7-2.6 3h2.8" strokeWidth="1.4" /></>, 22)
export const BW_REDO = svg(<path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />, 22)
export const BW_LIST = svg(<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, 22)

/* B, I, U and S in the writing box show at once, with no ** or _ to see (Alex, 26 Nov: "not the asterisks, just make it
   bold where you write"): the chosen letters become Unicode's bold / italic letters or take its combining lines, as names
   do (fancy.jsx), so the message is plain text that reads styled everywhere. Code and spoiler keep their marks. */
export const UNI_MARK = { '**': 'b', _: 'i', __: 'u', '~~': 's' }
export const selHas = (text, a, b, mark) => (UNI_MARK[mark] ? nameHas(text.slice(a, b), UNI_MARK[mark]) : hasMark(text, a, b, mark))
export const TOPIC_GENERAL = 't:00000000-0000-0000-0000-000000000000' // names no topic, so the server files the message in General
// the three dots of a head's round button (Chat.jsx, mailApp.jsx)
export const DOTS3 = <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.8" /><circle cx="12" cy="12" r="2.8" /><circle cx="19" cy="12" r="2.8" /></svg>
