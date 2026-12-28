import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { usePrefs } from './prefs.js'
import { calm } from './ui.jsx'
import { FULL } from './fullIcons.jsx'

/* Blur Media (Alex, 27 Dec 2026, look 1 "Θολό" of https://claude.ai/artifact/DDbUD3Skxvvia978TexHjY): photos, videos and GIFs
   stay blurred until they are tapped, and blur again when one leaves the chat. Off at first: Settings > Privacy and Security
   (prefs.blurMedia), and a chat can have its own choice in its profile, More (prefs.blurRooms, { room id: 'on' | 'off' }).
   The real picture is not painted at all until the tap (data-bmv on its box): over it stands a canvas of 48 dots, drawn once,
   so nothing is blurred while a chat scrolls. */
export const blurOn = (p, room) => { const own = p.blurRooms?.[room]; return own ? own === 'on' : !!p.blurMedia }
export const blurRooms = (p, room, v) => { const all = { ...p.blurRooms }; if (v) all[room] = v; else delete all[room]; return { blurRooms: all } }

const Zone = createContext(null)
// what one has opened is remembered as long as the chat (or the page) stands, and forgotten with it
export function BlurZone({ room = '', children }) {
  const prefs = usePrefs()
  const seen = useRef(null)
  if (!seen.current) seen.current = new Set()
  const v = useMemo(() => ({ prefs, room, seen: seen.current }), [prefs.blurMedia, prefs.blurRooms, room]) // eslint-disable-line react-hooks/exhaustive-deps
  return <Zone.Provider value={v}>{children}</Zone.Provider>
}
export function useBlur(room) {
  const z = useContext(Zone)
  return !!z && blurOn(z.prefs, room || z.room)
}

// 48 dots across, then the picture laid over itself a few times each way; nothing is read back, so any address will do
const pass = (g, c, dx, dy) => { for (let i = 1; i <= 6; i++) { const d = (i % 2 ? 1 : -1) * Math.ceil(i / 2); g.globalAlpha = 1 / (i + 1); g.drawImage(c, dx * d, dy * d) } g.globalAlpha = 1 }
function smear(to, from, w, h) {
  if (!to || !(w > 0) || !(h > 0)) return
  let a = document.createElement('canvas'), b = document.createElement('canvas')
  a.width = b.width = 48; a.height = b.height = Math.max(8, Math.min(120, Math.round((48 * h) / w)))
  a.getContext('2d').drawImage(from, 0, 0, a.width, a.height)
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const g = b.getContext('2d'); g.drawImage(a, 0, 0); pass(g, a, dx, dy); [a, b] = [b, a] }
  to.width = a.width; to.height = a.height
  to.getContext('2d').drawImage(a, 0, 0)
  to.dataset.drawn = '1'
}
// a copied canvas is empty: the copy of a message or a page takes what the first one shows
export function copyDrawn(from, to) {
  const ALL = '.bmv canvas, canvas.vsilk' // the blur over a picture, a voice message's wave
  const a = from.querySelectorAll(ALL), b = to.querySelectorAll(ALL)
  a.forEach((c, n) => { if (b[n] && c.width) { b[n].width = c.width; b[n].height = c.height; b[n].getContext('2d').drawImage(c, 0, 0) } })
}

/* Laid over a picture's own box, after the picture. still: only the blur, with no sign and no tap of its own (small pictures
   in rows that do something else when tapped) */
export function Veil({ k, room, still = false }) {
  const z = useContext(Zone), on = useBlur(room)
  const [, turn] = useState(0)
  const [going, setGoing] = useState(false)
  const el = useRef(null), can = useRef(null)
  const shut = on && !z.seen.has(k)
  useLayoutEffect(() => {
    const box = el.current?.parentElement
    if (!shut || !box) return undefined
    box.dataset.bmv = ''
    const held = new Set()
    const take = (t) => {
      try {
        if (t.tagName === 'IMG' && t.naturalWidth) smear(can.current, t, t.naturalWidth, t.naturalHeight)
        else if (t.tagName === 'VIDEO' && t.readyState > 1 && t.videoWidth && !can.current?.dataset.drawn) smear(can.current, t, t.videoWidth, t.videoHeight)
      } catch { /* not ready: the plain ground stays */ }
    }
    const onEv = (e) => { const t = e.target; take(t); if (e.type === 'playing') { t.pause(); held.add(t) } }
    const evs = ['load', 'loadeddata', 'seeked', 'playing']
    evs.forEach((n) => box.addEventListener(n, onEv, true))
    box.querySelectorAll('img, video').forEach((t) => {
      take(t)
      if (t.tagName !== 'VIDEO') return
      if (!t.paused) { t.pause(); held.add(t) }
      if (t.poster) { const i = new Image(); i.onload = () => { if (!can.current?.dataset.drawn) take(i) }; i.src = t.poster }
    })
    return () => {
      evs.forEach((n) => box.removeEventListener(n, onEv, true))
      delete box.dataset.bmv
      held.forEach((v) => { if (v.isConnected) v.play().catch(() => {}) })
    }
  }, [shut, k])
  if (!shut && !going) return null
  const open = (e) => {
    e.preventDefault(); e.stopPropagation()
    if (!shut || Date.now() - (window.roarHeldAt || 0) < 800) return // the finger lifting from a long press
    z.seen.add(k)
    if (calm()) turn((n) => n + 1)
    else { setGoing(true); setTimeout(() => setGoing(false), 400) }
  }
  const tap = still ? { 'aria-hidden': true } : { role: 'button', tabIndex: 0, 'aria-label': 'Tap to view', onClick: open, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') open(e) } }
  return (
    <span ref={el} className={`bmv${still ? ' bmv-still' : ''}${shut ? '' : ' bmv-go'}`} {...tap}>
      <canvas ref={can} width="1" height="1" />
      {!still && <i className="bmv-eye"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{FULL.eyeOff}</svg></i>}
    </span>
  )
}
