import { MAIL_APP } from './mailOnly.js'
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { haptic, initialsOf } from './lib.js'
import phoneFill from './icons/phone-fill.png' // the handset, full, everywhere (Alex, 24 and 27 Dec 2026)
import videoFill from './icons/video-fill.png' // and the camera, full
import { FULL } from './fullIcons.jsx'
import { part } from './part.js'
import { LIVE_MIN, LivePic, isMoving, motionOf } from './livePic.jsx'

const LivePick = part(() => import('./livePick.jsx'))

/* ---------- small pieces ---------- */
export const svg = (d, w = 20) => <svg viewBox="0 0 24 24" width={w} height={w} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
/* the bar at the foot, in solid geometric shapes (Alex, 19 Oct: style H): each one a single filled form, the cut-outs
   (the tick, the hole of the ring) left empty so they show the bar behind them in every theme */
const solid = (d) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={d} /></svg>
// the bar's own icons, full in every colour (Alex, 27 Dec 2026; since 24 Dec they were so in B&W alone)
const full = (d) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillRule="evenodd" aria-hidden="true"><g className="fi-full">{d}</g></svg>
export const FOOT_I = {
  contacts: full(<path d="M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21zM12 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 15.1c-3 0-5.4 1.1-6.6 2.8a8.8 8.8 0 0 0 13.2 0c-1.2-1.700-3.600-2.800-6.600-2.800z" />),
  // the same handset as the profile's Call (Alex, 19 Nov: "this design on the icon in the main bar"; the handset with two
  // waves of 13 Nov is gone); it rings when Calls is chosen (themes-glass.css gi-ring on .fi-phone)
  calls: <i className="ic-mask fi-phone" style={{ '--m': `url(${phoneFill})` }} aria-hidden="true" />,
  messages: full(<>
    <mask id="fi-two" maskUnits="userSpaceOnUse" x="-2" y="-2" width="30" height="30"><rect x="-2" y="-2" width="30" height="30" fill="#fff" /><ellipse cx="9" cy="9.700" rx="10.100" ry="8.800" fill="#000" /></mask>
    <path mask="url(#fi-two)" d="M15.500 6.500c4.800 0 8.500 2.900 8.500 6.700 0 2.100-1.100 3.900-2.900 5.100.1 1.300.7 2.500 1.700 3.500-2.100-.1-3.900-.8-5.200-2-.7.100-1.400.200-2.100.200-4.800 0-8.500-3-8.500-6.800s3.700-6.700 8.500-6.700z" />
    <path d="M9 2.200c4.900 0 8.800 3.300 8.800 7.500s-3.900 7.500-8.800 7.500c-.8 0-1.600-.1-2.300-.3-1.300 1.300-3.100 2-5.200 2.100 1-1 1.600-2.200 1.700-3.500C1.300 14.100.2 12 .2 9.700.200 5.500 4.100 2.200 9 2.200z" />
  </>),
  tasks: full(<path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM6.900 12.400l3.900 3.900 6.700-6.700-1.700-1.700-5 5-2.200-2.200z" />),
  // Mail, RoarMail's home in the bar: an envelope, its fold cut out
  mail: full(<path d="M4.500 4.500h15a2.500 2.500 0 0 1 2.200 1.300L12 12.700 2.300 5.800a2.500 2.500 0 0 1 2.200-1.300zM2 7.800l10 7.100 10-7.100V17a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 17z" />),
  // New Message in RoarMail's bar: the sheet with a pen over its corner, RoarMail's own sign of it on the computer
  // (Alex, 2 Jan 2027, on the bare pencil: "a disgrace"), full as the rest, a clear line round the pen
  newmail: full(<>
    <mask id="fi-new" maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28"><rect x="-2" y="-2" width="28" height="28" fill="#fff" /><path d="M18.700 1.900a2.500 2.500 0 0 1 3.500 3.500l-8.600 8.600-4.700 1.200 1.200-4.700z" fill="#000" stroke="#000" strokeWidth="3" strokeLinejoin="round" /></mask>
    <path mask="url(#fi-new)" d="M6.500 4h10A4.500 4.500 0 0 1 21 8.500v9a4.500 4.500 0 0 1-4.500 4.500h-10A4.500 4.500 0 0 1 2 17.500v-9A4.500 4.500 0 0 1 6.500 4z" />
    <path d="M18.700 1.900a2.500 2.500 0 0 1 3.500 3.500l-8.600 8.600-4.700 1.200 1.200-4.700z" />
  </>),
  // Pro (Alex, 22 Nov): a briefcase, its handle and the band across it cut out
  pro: solid('M9 3.5h6A1.5 1.5 0 0 1 16.5 5v1.5H20a2 2 0 0 1 2 2V18a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18V8.5a2 2 0 0 1 2-2h3.5V5A1.5 1.5 0 0 1 9 3.5zM9.5 5.5v1h5v-1zM2 12.2v1.6h8.5V15h3v-1.2H22v-1.6z'),
  // a toothed gear with three spokes (Alex, 12 Nov)
  settings: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <g className="fi-full"><path fillRule="evenodd" d="M10.95 3.36 L11.39 1.42 L12.61 1.42 L13.05 3.36 L15.41 4.00 L16.76 2.53 L17.82 3.14 L17.22 5.04 L18.96 6.78 L20.86 6.18 L21.47 7.24 L20.00 8.59 L20.64 10.95 L22.58 11.39 L22.58 12.61 L20.64 13.05 L20.00 15.41 L21.47 16.76 L20.86 17.82 L18.96 17.22 L17.22 18.96 L17.82 20.86 L16.76 21.47 L15.41 20.00 L13.05 20.64 L12.61 22.58 L11.39 22.58 L10.95 20.64 L8.59 20.00 L7.24 21.47 L6.18 20.86 L6.78 18.96 L5.04 17.22 L3.14 17.82 L2.53 16.76 L4.00 15.41 L3.36 13.05 L1.42 12.61 L1.42 11.39 L3.36 10.95 L4.00 8.59 L2.53 7.24 L3.14 6.18 L5.04 6.78 L6.78 5.04 L6.18 3.14 L7.24 2.53 L8.59 4.00ZM5.8 12a6.2 6.2 0 1 0 12.4 0a6.2 6.2 0 1 0 -12.4 0z" /><path d="M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM12.75 12.00 L12.75 5.60 L11.25 5.60 L11.25 12.00ZM11.62 12.65 L17.17 15.85 L17.92 14.55 L12.38 11.35ZM11.62 11.35 L6.08 14.55 L6.83 15.85 L12.38 12.65Z" /></g>
    </svg>
  ),
}

export const I = {
  plus: svg(<path strokeWidth="2.4" d="M12 5v14M5 12h14" />),
  search: svg(<><circle strokeWidth="2.4" cx="11" cy="11" r="7" /><path strokeWidth="2.4" d="m20 20-3.5-3.5" /></>, 18),
  transfer: svg(FULL.cloudUp),
  clip: svg(<path strokeWidth="2.4" d="M21 11.5 12.6 20a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8" />),
  send: <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.4-7.5c.8-.4.8-1.5 0-1.8L3.4 3.6c-.7-.3-1.4.3-1.3 1l1.2 5.7c.1.4.4.7.8.7l9.4 1-9.4 1c-.4 0-.7.3-.8.7L2.1 19.4c-.1.7.6 1.3 1.3 1z" /></svg>,
  info: svg(FULL.info),
  reply: svg(FULL.reply, 16),
  qmark: svg(FULL.quote, 16),
  edit: svg(FULL.pencil, 16),
  trash: svg(FULL.bin, 16),
  copy: svg(FULL.copy, 16),
  x: svg(<path d="M6 6l12 12M18 6 6 18" />, 18),
  person: svg(FULL.person, 18),
  people: svg(FULL.people, 18),
  file: svg(FULL.file, 22),
  bell: svg(FULL.bell, 16),
  archive: svg(FULL.archive, 16),
  // masks, so they take the colour of the words around them
  phone: <i className="ic-mask" style={{ '--m': `url(${phoneFill})` }} aria-hidden="true" />,
  video: <i className="ic-mask" style={{ '--m': `url(${videoFill})` }} aria-hidden="true" />,
  more: svg(<><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></>),
  mic: svg(FULL.mic),
  translate: svg(<><path strokeWidth="2.4" d="M4 5h8M8 3v2M6 5c0 4 2.5 7 5 8M10 5c-.5 3-2.5 6-6 8" /><path strokeWidth="2.4" d="m13 21 4-9 4 9M14.5 18h5" /></>, 16),
  link: svg(<><path strokeWidth="2.4" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path strokeWidth="2.4" d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>, 16),
  // the pin (Alex, 18 Dec 2026, 6 of the pin sample: a tack with a flat head, tilted in the drawing itself)
  pin: svg(FULL.pin, 16),
  forward: svg(FULL.forward, 16),
  select: svg(FULL.tick, 16),
  tick1: <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 8.5 3 3 7-7" /></svg>,
  ticks: <svg viewBox="0 0 20 16" width="17" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1.5 8.5 3 3 7-7M8.5 11.5l7-7" /></svg>,
  chats: svg(FULL.chat, 22),
  calls: svg(FULL.handset, 22),
  gear: svg(FULL.gear, 22),
  smile: svg(FULL.smile),
  camera: svg(FULL.camera, 22),
  media: svg(FULL.media, 22),
  image: svg(FULL.image, 22),
  folder: svg(FULL.folder, 18),
  play: <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>,
  pause: <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>,
  left: svg(<path strokeWidth="2.4" d="M15 5l-7 7 7 7" />, 22),
  right: svg(<path d="M9 5l7 7-7 7" />, 22),
  up: svg(<path d="M5 15l7-7 7 7" />, 18),
  down: svg(<path d="M5 9l7 7 7-7" />, 18),
  download: svg(<><path strokeWidth="2.4" d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path strokeWidth="2.4" d="M5 20h14" /></>, 18),
  check: svg(<path d="m5 12.5 4.5 4.5L19 7.5" />, 18),
  flag: svg(FULL.flag, 18),
  read: svg(<path d="m2 12.5 4.5 4.5L16 7.5M10 16.5l1 .5L21 7.5" />, 22),
  popout: svg(FULL.popout, 16),
  addPerson: svg(FULL.addPerson, 18),
  brush: svg(FULL.brush, 16),
  calendar: svg(FULL.calendarPlus, 16),
  place: svg(FULL.place),
  locate: svg(FULL.locate, 18),
  minus: svg(<path d="M5 12h14" />),
  article: svg(FULL.article),
  tasks: svg(FULL.tasks),
  // a film camera with a tick on it: planning a shoot (Alex, 18 Oct)
  heading: svg(<path d="M6 5v14M18 5v14M6 12h12" />, 18),
  bullets: svg(<><path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10" /><circle cx="5" cy="6.5" r=".9" fill="currentColor" /><circle cx="5" cy="12" r=".9" fill="currentColor" /><circle cx="5" cy="17.5" r=".9" fill="currentColor" /></>, 18),
  numbers: svg(<><path d="M10 6.5h10M10 12h10M10 17.5h10" /><path d="M4.5 5.2 5.8 4.5v4M4.3 11.2a1.3 1.3 0 0 1 2.5.4c0 .9-2.6 1.9-2.6 2.9h2.7" /></>, 18),
  checklist: svg(<><rect x="3.5" y="4.5" width="5" height="5" rx="1.4" /><path d="m4.8 16.8 1.4 1.4 2.6-2.8M11.5 7h9M11.5 17h9" /></>, 18),
  quote: svg(FULL.quote, 18),
  divider: svg(<><path d="M4 12h16" /><path d="M8 6.5h8M8 17.5h8" opacity=".45" /></>, 18),
  timer: svg(FULL.timer, 16),
  bellOff: svg(FULL.bellOff, 16),
  unread: svg(FULL.unread, 16),
  eye: svg(FULL.eye, 16),
  clear: svg(FULL.cross, 16),
  lock: svg(FULL.lock, 16),
  unlock: svg(FULL.unlock, 16),
  devices: svg(FULL.devices, 16),
}

// each person's name in a group in a colour of their own, as in the hub's chat
export const NAME_COLORS = ['#ff8a65', '#7cc4ff', '#81c784', '#ffb74d', '#ba68c8', '#4dd0e1', '#f06292', '#aed581']
const ownColors = {}
export const setNameColor = (id, c) => { if (c) ownColors[id] = c; else delete ownColors[id] }
export const colorOf = (id) => ownColors[id] || NAME_COLORS[[...String(id || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % NAME_COLORS.length]

// a picture made of initials wears one of these pairs, always the same for the same name (Alex, 12 Nov: the contacts in
// glass, each with a colour of its own); Glass draws them with its grain, themes-glass.css .av-init
const INIT_PAIRS = [['#3ccf86', '#11734a'], ['#ff9a3c', '#fb7b8e'], ['#aab6fb', '#2a3aa8'], ['#f48fa6', '#5a8cf5'], ['#4fd3ee', '#0e86c0'], ['#f3d27a', '#b8811a'], ['#ff5a5f', '#b3122b'], ['#b4befc', '#6f9cfd']]
export const inkOf = (name) => { const [a, b] = INIT_PAIRS[[...String(name || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % INIT_PAIRS.length]; return { '--ia': a, '--ib': b } }
/* A group with no photo wears the same round as a person with no photo (Alex, 24 Nov: "keep the design of the users'
   button, only put the groups' sign in it"): the pair of colours of its name with the grain, the people sign in white */
const AURA_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.people}</svg>

const SAVED_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{FULL.saved}</svg>
export function Avatar({ src, name, size = 44, online = false, group = false, saved = false }) {
  // Saved Messages wears a bookmark on the messages' own colour pair (Alex, 5 Dec 2026)
  if (saved) return <span className="av av-saved" style={{ width: size, height: size }}><i style={{ width: Math.round(size * 0.5), height: Math.round(size * 0.5) }}>{SAVED_I}</i></span>
  if (group && !src) {
    return (
      <span className="av av-group av-init av-gico" style={{ width: size, height: size, ...inkOf(name) }}>
        <i className="av-gi" style={{ width: Math.round(size * 0.48), height: Math.round(size * 0.48) }}>{AURA_I}</i>
        {online && <i className={`av-on${online === 'dnd' ? ' dnd' : online === 'away' ? ' away' : ''}`} />}
      </span>
    )
  }
  return (
    <span className={`av${group ? ' av-group' : ''}${src ? '' : ' av-init'}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ...(src ? null : inkOf(name)) }}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <span>{initialsOf(name)}</span>}
      {src && size >= LIVE_MIN && motionOf(src) && <LivePic src={src} />}
      {online && <i className={`av-on${online === 'dnd' ? ' dnd' : online === 'away' ? ' away' : ''}`} />}
    </span>
  )
}

/* Sliding with a finger (Alex, 12 Nov: "every window slides right and left to get about, wherever it can").
   useSwipeClose: a window follows a finger that slides it to the right and closes when let go past 90 px or flicked, as a
   page does (Chat.jsx). It keeps out of the way of anything that itself moves sideways (fields, sliders, maps, rows of
   tabs, a canvas, anything that scrolls sideways) and of a tab view that is not on its first tab.
   useTabSwipe: a slide to the left or right inside a tab view goes to the next or the one before. */
const SIDEWAYS = 'input, textarea, select, [contenteditable="true"], canvas, .map, .seg, .tabs, .pf-tabs, .as-tabs, .walls, .themes, .accents, .attach-grid, .rx-pick, .crop, .te-field, [data-tabs-swipe="mid"], .bpx-line'
const scrollsSideways = (el, stop) => { for (let n = el; n && n !== stop; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true } return false }
export function useSwipeClose(ref, onClose, axis = 'x', dep = 0) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let s = null
    const start = (e) => {
      s = null
      if (e.touches.length !== 1 || e.target.closest(SIDEWAYS) || (axis === 'x' && scrollsSideways(e.target, el))) return
      if (axis === 'y') {
        const g = e.target.closest('[data-grab]')
        // a grab that scrolls (the big player's page) closes only from its top
        if (!g || g.scrollTop > 2) return
        // nor does a list that scrolls by itself inside it (the player's songs on a computer)
        if (e.target.closest('[data-roll]')?.scrollTop > 2) return
      }
      s = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false }
    }
    const move = (e) => {
      if (!s) return
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y
      const a = axis === 'x' ? dx : dy, b = axis === 'x' ? dy : dx
      if (!s.on) {
        if (Math.abs(b) > 12 && Math.abs(b) > Math.abs(a)) { s = null; return }
        if (a < 12 || a < Math.abs(b) * 1.5) return
        s.on = true
        el.style.transition = 'none'
      }
      const d = Math.max(0, a)
      el.style.transform = axis === 'x' ? `translate3d(${d}px,0,0)` : `translate3d(0,${d}px,0)`
      el.style.opacity = String(1 - Math.min(0.4, d / 600))
    }
    const end = (e) => {
      if (!s) return
      const { x, y, t, on } = s
      s = null
      if (!on) return
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y
      const a = axis === 'x' ? dx : dy
      const go = a > 90 || (a > 40 && Date.now() - t < 280)
      el.style.transition = 'transform .18s ease-out, opacity .18s'
      if (!go) { el.style.transform = ''; el.style.opacity = ''; setTimeout(() => { el.style.transition = '' }, 200); return }
      el.style.transform = axis === 'x' ? 'translate3d(100%,0,0)' : 'translate3d(0,100%,0)'
      el.style.opacity = '0'
      haptic(8)
      setTimeout(() => close.current(), 170)
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end) }
  }, [ref, axis, dep])
}
export function useTabSwipe(ref, keys, current, setCurrent, dep = 0) {
  const st = useRef({})
  st.current = { keys, current, setCurrent }
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let s = null
    const start = (e) => { s = e.touches.length === 1 && !e.target.closest('input, textarea, canvas, .map, .seg, input[type="range"]') && !scrollsSideways(e.target, el) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null }
    const end = (e) => {
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y
      const quick = Date.now() - s.t < 500
      s = null
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return
      const { keys: k, current: c, setCurrent: set } = st.current
      const i = k.indexOf(c)
      const n = dx < 0 ? i + 1 : i - 1
      if (i < 0 || n < 0 || n >= k.length) return
      haptic(8)
      set(k[n])
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchend', end)
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end) }
  }, [ref, dep])
}

export function Modal({ title, onClose, children, foot, wide = false, page = false, inline = false, back = false, tone = null }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  const box = useRef(null)
  useSwipeClose(box, onClose)
  // on the page itself, not inside a glass panel (a panel's blur would hold it inside the panel)
  // page: the window takes the chat's own pane and slides in from the right, as a page, not a small window over it
  // (Alex, 18 Nov, the profile); with no pane in sight it is the usual window
  const pane = page && !inline ? [...document.querySelectorAll('.app > .main')].find((m) => m.offsetWidth > 0) : null
  // on a phone with no chat pane in sight a page fills the whole screen and slides in from the right (Alex, 30 Nov, the contact)
  const full = page && !inline && !pane && typeof window !== 'undefined' && window.innerWidth < 761
  // inline: the same page drawn where it stands, in a panel (Pro's profile beside a chat with one person)
  if (inline) {
    return (
      <div className="modal-back as-page as-inline">
        <div ref={box} className={`modal${wide ? ' modal-wide' : ''}`} role="region" aria-label={title}>
          <div className="modal-body">{children}</div>
        </div>
      </div>
    )
  }
  return createPortal(
    <div className={`modal-back${pane ? ' as-page' : full ? ' as-page as-full' : ''}${tone ? ` has-look${tone.img ? ' has-look-img' : ''}` : ''}`} style={tone ? { '--pg-bg': tone.bg, '--pg-img': tone.img ? `url("${tone.img}")` : 'none' } : undefined} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-label={title}>
        <div className={`modal-head${back && (pane || full) ? ' pg-head' : ''}`}><h2>{title}</h2>{back && (pane || full)
          ? <button type="button" className="round pg-back" onClick={onClose} aria-label="Back"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path strokeWidth="2.4" d="M15 5l-7 7 7 7" /></svg></button>
          : <button type="button" className="round" onClick={onClose} aria-label="Close">{I.x}</button>}</div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>,
    pane || document.body,
  )
}


/* on the page itself: menus and full-screen views that must sit where the pointer is */
export const OnTop = ({ children }) => createPortal(children, document.body)

/* motion is off in power saving and when the computer asks for less motion */
export const calm = () => !!document.documentElement.dataset.lite || !!document.documentElement.dataset.still || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/* the glass lens that slides to the chosen tab (tabs, the foot bar, segmented choices) */
export function useLens(dep) {
  const ref = useRef(null)
  const was = useRef({})
  const go = useRef([0, 0, false])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const put = () => {
      const on = el.querySelector(':scope > .on')
      if (!on) { el.classList.remove('lens-on'); return }
      const to = { x: on.offsetLeft, w: on.offsetWidth }
      const from = was.current
      const moved = from.el && from.el !== on && from.el.isConnected
      was.current = { el: on, ...to }
      el.style.setProperty('--ly', `${on.offsetTop}px`)
      el.style.setProperty('--lh', `${on.offsetHeight}px`)
      el.classList.add('lens-on')
      // a bar that asks for it ([data-travel], the menu at the foot: Alex, 12 Nov, as the glass bar of iOS): the lens
      // lifts and stretches from the old tab over to the new one, then draws in onto it and settles. While it travels,
      // a call that changes nothing (a resize, an unread count) leaves it alone; it lands on where the tab is by then
      if (moved && el.dataset.travel !== undefined && !calm()) {
        clearTimeout(go.current[0]); clearTimeout(go.current[1])
        const x0 = Math.min(from.x, to.x)
        const x1 = Math.max(from.x + from.w, to.x + to.w)
        go.current[2] = true
        el.classList.remove('lens-land')
        el.classList.add('lens-go')
        el.style.setProperty('--lx', `${x0}px`)
        el.style.setProperty('--lw', `${x1 - x0}px`)
        const land = () => { el.style.setProperty('--lx', `${was.current.x}px`); el.style.setProperty('--lw', `${was.current.w}px`) }
        go.current[0] = setTimeout(() => { land(); el.classList.add('lens-land') }, 150)
        go.current[1] = setTimeout(() => { go.current[2] = false; land(); el.classList.remove('lens-go', 'lens-land') }, 470)
        return
      }
      if (go.current[2]) return
      el.classList.remove('lens-go', 'lens-land')
      el.style.setProperty('--lx', `${to.x}px`)
      el.style.setProperty('--lw', `${to.w}px`)
    }
    put()
    // follow size changes of the bar and of each tab, and a change of theme or text size
    const ro = new ResizeObserver(put)
    ro.observe(el)
    ;[...el.children].forEach((c) => ro.observe(c))
    const later = () => requestAnimationFrame(() => requestAnimationFrame(put))
    window.addEventListener('roarme-prefs', later)
    return () => { ro.disconnect(); window.removeEventListener('roarme-prefs', later) }
  }, [dep])
  return ref
}
/* Liquid glass on a bar of tabs (Alex, 12 Nov, from WhatsApp's): a finger pressed on the bar swells the chosen lens into
   clear glass with a rainbow rim that follows the finger; letting go picks the tab under it. A bar that scrolls sideways
   keeps its scrolling instead. Only in Halo, and not with Power Saving or reduced motion. */
export function useLiquid(ref, dep) {
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const on = () => document.documentElement.dataset.skin === 'halo' && !calm()
    const fits = () => el.scrollWidth <= el.clientWidth + 2
    // pan-y (the finger drives the lens) only while every choice fits; once they do not, the bar scrolls sideways with
    // its own elastic. Asked again whenever a choice comes, goes or changes size (Alex, 25 Nov: "with many folders the bar
    // hardly moves": it was asked once, before all the folders were there, and stayed locked)
    const fix = () => { el.style.touchAction = on() && fits() ? 'pan-y' : '' }
    fix()
    const ro = new ResizeObserver(fix)
    ro.observe(el)
    const watch = () => { for (const c of el.children) ro.observe(c) }
    watch()
    const mo = new MutationObserver(() => { watch(); fix() })
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    el.addEventListener('touchstart', fix, { passive: true })
    let g = null
    const childAt = (x, y) => { const t = document.elementFromPoint(x, y); const c = t && t.closest('button'); return c && c.parentElement === el && !c.disabled ? c : null }
    const put = (x) => { const r = el.getBoundingClientRect(); el.style.setProperty('--fx', `${Math.max(0, Math.min(r.width, x - r.left))}px`) }
    const down = (e) => {
      fix()
      if (e.button || !on() || !fits() || !el.querySelector(':scope > .on')) return
      g = { x: e.clientX, moved: false, id: e.pointerId }
      put(e.clientX)
      el.classList.add('liquid')
    }
    const move = (e) => {
      if (!g || e.pointerId !== g.id) return
      if (!g.moved && Math.abs(e.clientX - g.x) > 8) { g.moved = true; el.classList.add('liquid-drag') }
      if (g.moved) {
        put(e.clientX)
        const c = childAt(e.clientX, e.clientY)
        el.querySelectorAll(':scope > .liquid-at').forEach((b) => { if (b !== c) b.classList.remove('liquid-at') })
        if (c) c.classList.add('liquid-at')
      }
    }
    const end = (e, pick) => {
      if (!g || (e.pointerId != null && e.pointerId !== g.id)) return
      const moved = g.moved
      g = null
      el.classList.remove('liquid', 'liquid-drag')
      el.querySelectorAll(':scope > .liquid-at').forEach((b) => b.classList.remove('liquid-at'))
      if (!moved || !pick) return
      const c = childAt(e.clientX, e.clientY)
      // the finger's own click lands where it began: keep it from choosing that one too
      const stop = (ev) => { ev.stopPropagation(); ev.preventDefault() }
      el.addEventListener('click', stop, { capture: true, once: true })
      setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 400)
      if (c) setTimeout(() => c.click(), 0)
    }
    const up = (e) => end(e, true)
    const cancel = (e) => end(e, false)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => { ro.disconnect(); mo.disconnect(); el.removeEventListener('touchstart', fix); el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel) }
  }, [ref, dep])
}
/* A slider that follows the finger at once (Alex, 12 Nov: "smoother, a better answer, easy to catch"): the knob moves on
   its own state, what it changes is told at most once a frame, and the filled part of the line is drawn from --p */
// onDone, when given, is told the value once, as the hand lets go (for a change too heavy to make on every step)
export function Slide({ value, onChange, onDone, min = 0, max = 100, step = 1, ...rest }) {
  const [v, setV] = useState(value)
  const live = useRef(false)
  const raf = useRef(0)
  const last = useRef(value)
  useEffect(() => { if (!live.current) setV(value) }, [value])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const tell = (n) => { last.current = n; if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; onChange?.(last.current) }) }
  const done = () => { if (live.current && onDone) onDone(last.current); live.current = false }
  return (
    <input type="range" className="slide" min={min} max={max} step={step} value={v} style={{ '--p': `${((v - min) / (max - min || 1)) * 100}%` }}
      onChange={(e) => { const n = Number(e.target.value); live.current = true; setV(n); tell(n) }}
      onPointerUp={done} onPointerCancel={done} onBlur={done} onTouchEnd={done} {...rest} />
  )
}
export function Lens({ as: Tag = 'span', className = '', dep, children }) {
  const ref = useLens(dep)
  // every lens bar moves in Glass Travel (see useLens): the lens lifts, stretches across and lands
  return <Tag ref={ref} className={`${className} lens`} data-travel="">{children}</Tag>
}

/* a little burst of the emoji where you reacted */
export function burst(emoji, x, y) {
  if (calm() || x == null) return
  for (let i = 0; i < 7; i += 1) {
    const s = document.createElement('span')
    s.className = 'burst'
    s.textContent = emoji
    const a = ((-90 + (i - 3) * 24) * Math.PI) / 180
    const d = 46 + Math.random() * 42
    s.style.cssText = `left:${x}px;top:${y}px;--bx:${Math.cos(a) * d}px;--by:${Math.sin(a) * d - 18}px;--br:${(Math.random() - 0.5) * 70}deg;animation-delay:${Math.abs(i - 3) * 30}ms;font-size:${i === 3 ? 34 : 17 + Math.random() * 9}px`
    document.body.appendChild(s)
    setTimeout(() => s.remove(), 1200)
  }
}

/* dark to light (and back) as a circle that opens from where you clicked */
export function revealFrom(e, change) {
  if (calm() || !document.startViewTransition) { change(); return }
  const r = document.documentElement
  r.style.setProperty('--vx', `${e?.clientX ?? window.innerWidth / 2}px`)
  r.style.setProperty('--vy', `${e?.clientY ?? 0}px`)
  r.classList.add('vt-reveal')
  const t = document.startViewTransition(change)
  t.finished.finally(() => r.classList.remove('vt-reveal'))
}

/* RoarMe's mark (Alex, 16 Oct): a lion cub's paw, in the theme's accent colour */
export function Paw({ size = 22 }) {
  return (
    <svg className="paw" width={size} height={size} viewBox="14 16 36 37" aria-hidden="true" fill="currentColor">
      <path d="M32 33.5c-7.4 0-13.5 6.4-13.5 12.2 0 4 3 6.3 6.6 6.3 2.7 0 4.3-1.4 6.9-1.4s4.2 1.4 6.9 1.4c3.6 0 6.6-2.3 6.6-6.3 0-5.8-6.1-12.2-13.5-12.2z" />
      <ellipse cx="18.6" cy="30.6" rx="3.9" ry="5" transform="rotate(-22 18.6 30.6)" />
      <ellipse cx="26.3" cy="21.4" rx="4.1" ry="5.4" transform="rotate(-8 26.3 21.4)" />
      <ellipse cx="37.7" cy="21.4" rx="4.1" ry="5.4" transform="rotate(8 37.7 21.4)" />
      <ellipse cx="45.4" cy="30.6" rx="3.9" ry="5" transform="rotate(22 45.4 30.6)" />
    </svg>
  )
}
// the name as THE MAD LIONS writes its own (Alex, 17 Oct): capitals in Jost, ROAR hairline-thin, ME heavy, in white;
// (the "beta" tag beside it is gone: Alex, 12 Nov)
// "by THEMADLIONS", the studio's name as its own logo writes it: THE and LIONS thin, MAD heavy (Alex, 17 Oct)
/* the RoarMe mark (Alex, 17 Oct): five bars, leaning, drawn from his logo; white in the app like the wordmark (the
   app icon outside keeps it red) */
const MARK_BARS = [[-489, -279], [-289, -488], [-92, -349], [104, -272], [304, -481]]
export const Mark = ({ size = 28, className = '' }) => (
  <svg className={`rm-mark ${className}`} viewBox="320 320 1290 1290" width={size} height={size} aria-hidden="true">
    <g fill="currentColor" transform="translate(964 966) rotate(-23.6)">{MARK_BARS.map(([x, y]) => <rect key={x} x={x} y={y} width="192" height="754" rx="18" />)}</g>
  </svg>
)
export const ByTML = () => <span className="by-tml" data-raw="1">by <b>THE<strong>MAD</strong>LIONS</b></span>
export const Wordmark = ({ by = false, b = MAIL_APP ? 'MAIL' : 'ME' }) => (
  <span className={`wordmark${by ? ' with-by' : ''}`}>
    {by && <Mark size={72} />}
    <b className="wm"><span className="wm-a">ROAR</span><span className="wm-b">{b}</span></b>
    {by && <ByTML />}
  </span>
)

/* Adjust a new picture before it is saved (Alex, 16 Oct): drag to place it, slide or scroll to zoom,
   inside the round frame it will be shown in. Gives back a square JPEG, 400 px (Alex, 21 Oct: RoarMe lighter; the biggest circle it fills is 132 px, so 400 is sharp on any phone). */
const FRAME = 280
/* the frame a picture (or a video, livePick.jsx) is placed in: dragged about, zoomed by the wheel or the line under it.
   w, h: the picture's own size, 0 until it is known. */
export const CROP_FRAME = FRAME
export function useCropBox(w, h, FW = FRAME, FH = FRAME) {
  const [z, setZ] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [held, setHeld] = useState(false)
  const drag = useRef(null)
  const base = w && h ? Math.max(FW / w, FH / h) : 1
  const dw = w ? w * base * z : FW
  const dh = h ? h * base * z : FH
  const clamp = (p, cw = dw, ch = dh) => ({ x: Math.max(-(cw - FW) / 2, Math.min((cw - FW) / 2, p.x)), y: Math.max(-(ch - FH) / 2, Math.min((ch - FH) / 2, p.y)) })
  const zoomTo = (nz) => {
    const v = Math.max(1, Math.min(4, nz))
    setZ(v)
    if (w) setPos((p) => clamp(p, w * base * v, h * base * v))
  }
  const up = () => { drag.current = null; setHeld(false) }
  const grab = {
    style: { width: FW, height: FH },
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { sx: e.clientX, sy: e.clientY, ...pos }; setHeld(true) },
    onPointerMove: (e) => { if (drag.current) setPos(clamp({ x: drag.current.x + e.clientX - drag.current.sx, y: drag.current.y + e.clientY - drag.current.sy })) },
    onPointerUp: up,
    onPointerCancel: up,
    onWheel: (e) => zoomTo(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)),
  }
  return { z, zoomTo, pos, dw, dh, held, grab, inner: { width: dw, height: dh, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` } }
}
export const CropZoom = ({ z, zoomTo }) => (
  <label className="crop-zoom">
    {svg(<><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5M8.5 11h5" /></>, 18)}
    <input type="range" min="1" max="4" step="0.01" value={z} onChange={(e) => zoomTo(Number(e.target.value))} aria-label="Zoom" />
    {svg(<><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5M8.5 11h5M11 8.5v5" /></>, 18)}
  </label>
)

/* moves (a person's or a group's photo, livePic.jsx): a GIF or a video goes to its own window, and a photo may get our
   own slow motion. onDone(file, motion): the still as a jpg, and what moves, or null. */
export function CropModal(p) {
  if (p.moves && !p.note && isMoving(p.file)) return <Suspense fallback={null}><LivePick {...p} /></Suspense>
  return <CropStill {...p} />
}
function CropStill({ file, title = 'Adjust photo', onDone, onClose, wide = 0, moves = false, note = '' }) {
  // wide: a frame of that width to height (a project's cover, Alex, 22 Nov), with no round ring and a larger picture out
  const FW = wide ? 360 : FRAME
  const FH = wide ? Math.round(360 / wide) : FRAME
  const [img, setImg] = useState(null)
  const [glide, setGlide] = useState(false)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  const box = useCropBox(img?.naturalWidth || 0, img?.naturalHeight || 0, FW, FH)
  const { pos, dw, dh } = box
  const save = () => {
    if (!img) return
    const OW = wide ? 1600 : 400
    const OH = wide ? Math.round(1600 / wide) : 400
    const r = OW / FW
    const c = document.createElement('canvas')
    c.width = OW
    c.height = OH
    const g = c.getContext('2d')
    g.fillStyle = '#111'
    g.fillRect(0, 0, OW, OH)
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, OW / 2 + pos.x * r - (dw * r) / 2, OH / 2 + pos.y * r - (dh * r) / 2, dw * r, dh * r)
    c.toBlob((b) => b && onDone(new File([b], 'photo.jpg', { type: 'image/jpeg' }), glide ? { k: 'glide' } : null), 'image/jpeg', wide ? 0.86 : 0.9)
  }
  return (
    <Modal title={title} onClose={onClose} foot={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn btn-main" onClick={save} disabled={!img}>Save</button></>}>
      <div className={`crop${wide ? ' crop-wide' : ''}`}>
        <div className="crop-frame" {...box.grab}>
          {/* while a finger places it, it stands still */}
          <div className={`lvp-in${glide && !box.held ? ' lvp-glide' : ''}`}>{img && <img src={img.src} alt="" draggable={false} style={box.inner} />}</div>
          {!wide && <span className="crop-ring" />}
        </div>
        {moves && <Lens className="seg lvp-seg" dep={glide}>{[[false, 'Still'], [true, 'Moving']].map(([v, l]) => <button key={l} type="button" className={glide === v ? 'on' : ''} aria-pressed={glide === v} onClick={() => setGlide(v)}>{l}</button>)}</Lens>}
        <CropZoom {...box} />
        <small className="muted">{note || 'Drag to place it, slide or scroll to zoom'}</small>
      </div>
    </Modal>
  )
}

// true once the element has come near the screen: a grid of hundreds of tiles asks for each picture only then
export function useSeen() {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return undefined
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen]
}
