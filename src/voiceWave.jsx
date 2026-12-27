import { useEffect, useRef, useState } from 'react'
import { calm } from './ui.jsx'

/* Silk (Alex, 27 Dec 2026, from three samples): a voice message's shape is one soft wave in three clear layers that comes
   out of the play button and takes the message's height. While it plays the light walks along it and it swells with the
   voice. The colour is the canvas's own CSS colour (.vsilk in styles.css), so every look, bubble colour and B&W reach it. */

/* What has been listened to, on this device (localStorage roarme-heard, follows its account): the newest 600, by file.
   Whatever was sent before this device first kept it counts as heard, so an old chat does not fill with dots. */
const KEY = 'roarme-heard'
const book = () => {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (b && b.since && Array.isArray(b.l)) return b
    const n = { since: Date.now(), l: [] }
    localStorage.setItem(KEY, JSON.stringify(n))
    return n
  } catch { return { since: Date.now(), l: [] } }
}
const isHeard = (path, sentAt) => { const b = book(); return !path || !(new Date(sentAt).getTime() > b.since) || b.l.includes(path) }
const keepHeard = (path) => { try { const b = book(); if (!b.l.includes(path)) { b.l = [...b.l, path].slice(-600); localStorage.setItem(KEY, JSON.stringify(b)) } } catch { /* full or private */ } }
/* [new, heard()]: another's message not listened to yet. No sentAt (a list that does not say): never new. */
export function useHeard(path, sentAt, mine) {
  const was = () => mine || !sentAt || isHeard(path, sentAt)
  const [heard, setHeard] = useState(was)
  useEffect(() => {
    setHeard(was())
    const on = (e) => { if (e.detail === path) setHeard(true) }
    window.addEventListener('roarme-heard', on)
    return () => window.removeEventListener('roarme-heard', on)
  }, [path, sentAt, mine]) // eslint-disable-line react-hooks/exhaustive-deps
  return [!heard, () => { if (!heard) { keepHeard(path); window.dispatchEvent(new CustomEvent('roarme-heard', { detail: path })) } }]
}

// a change of look (Day, Night, a colour) draws them all again; one watcher for every wave on the page
const all = new Set()
let eye = null
let due = 0
const again = () => { clearTimeout(due); due = setTimeout(() => all.forEach((f) => f()), 60) }
const join = (f) => {
  all.add(f)
  if (!eye) { eye = new MutationObserver(again); eye.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-mode', 'data-theme', 'data-skin', 'data-bw', 'data-toy', 'data-bubbles', 'data-my-bubble', 'data-their-bubble', 'data-halo-accent'] }) }
  return () => { all.delete(f); if (!all.size && eye) { eye.disconnect(); eye = null } }
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
// between two levels in a soft curve
const at = (l, f) => { const x = clamp(f) * (l.length - 1), i = Math.floor(x), k = (1 - Math.cos((x - i) * Math.PI)) / 2; return l[i] + ((l[i + 1] ?? l[i]) - l[i]) * k }
const LAYERS = [[1.18, 0.3, 4.2], [0.72, 0.55, 2.1], [1, 0.92, 0]] // how tall, how strong, where its sway begins

// a light shows on a colour, on black ink it would look like a hole
const pale = (c) => { const m = c.match(/\d+(\.\d+)?/g); return !m || !c.startsWith('rgb') || (+m[0] + +m[1] + +m[2]) / 3 > 90 }

function draw(cv, s) {
  const { W, H, dpr, x0, x1, lead, ink, lv, p, live, t, full, on } = s
  const g = cv.getContext('2d'), w = x1 - x0, mid = H / 2, head = x0 + lead + (w - lead) * p
  if (w < 12) return
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.clearRect(0, 0, W, H)
  const n = Math.max(8, Math.round(w / 3)), q = clamp((head - x0) / w)
  for (const [k, a, ph] of LAYERS) {
    const top = [], low = []
    for (let i = 0; i <= n; i++) {
      const f = i / n, x = x0 + w * f
      const near = live ? Math.exp(-(((x - head) / 26) ** 2)) * live : 0
      const edge = Math.sin(Math.min(1, f * 5) * Math.PI / 2) * Math.sin(Math.min(1, (1 - f) * 6) * Math.PI / 2)
      const sway = Math.sin(f * 9 + ph + t * 1.6) * 3.4 * edge * (k === 1 ? 0.35 : 1)
      const h = Math.min(mid - 1 - Math.abs(sway), (1.2 + at(lv, (x - x0 - lead) / (w - lead)) * mid * 0.72 * k * (1 + near * 0.5)) * edge + 0.6)
      top.push([x, mid + sway - h]); low.push([x, mid + sway + h])
    }
    g.beginPath()
    top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    low.reverse().forEach(([x, y]) => g.lineTo(x, y))
    g.closePath()
    const off = a * (0.4 + 0.6 * full), lit = p > 0 ? a : off, c = g.createLinearGradient(x0, 0, x1, 0)
    c.addColorStop(0, `rgba(0,0,0,${lit})`); c.addColorStop(clamp(q - 0.02), `rgba(0,0,0,${lit})`); c.addColorStop(clamp(q + 0.03), `rgba(0,0,0,${off})`); c.addColorStop(1, `rgba(0,0,0,${off})`)
    g.fillStyle = c; g.fill()
  }
  g.globalCompositeOperation = 'source-in' // the shape takes the look's own ink
  g.fillStyle = ink; g.fillRect(0, 0, W, H)
  if (on && pale(ink)) {
    g.globalCompositeOperation = 'source-atop' // the light where the voice is now, on the wave alone
    const r = (4 + 6 * live) * 2.6, c = g.createRadialGradient(head, mid, 0, head, mid, r)
    c.addColorStop(0, `rgba(255,255,255,${0.45 + 0.4 * live})`); c.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = c; g.fillRect(head - r, mid - r, 2 * r, 2 * r)
  }
}

/* The loudness while it plays, about 25 a second, read once from the sound itself; until then, or where it cannot be read
   (a long one, over 5 minutes, is left alone), the shape's own levels stand in. */
async function fine(url) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!Ctx) return null
  const data = await (await fetch(url)).arrayBuffer()
  const ac = new Ctx(1, 1, 22050)
  const buf = await new Promise((ok, bad) => { const x = ac.decodeAudioData(data, ok, bad); if (x?.then) x.then(ok, bad) })
  const ch = buf.getChannelData(0), step = Math.max(1, Math.round(buf.sampleRate / 25)), l = []
  for (let i = 0; i < ch.length; i += step) { let sum = 0, c = 0; for (let j = i; j < Math.min(ch.length, i + step); j += 8) { sum += ch[j] * ch[j]; c++ } l.push(Math.sqrt(sum / c)) }
  const top = Math.max(...l, 1e-4)
  return l.map((v) => Math.min(1, (v / top) * 1.3) ** 0.75)
}

export function VoiceWave({ audio, url, peaks, dur, now, playing, fresh, mine, far }) {
  const box = useRef(null)
  const cv = useRef(null)
  const s = useRef({ at: 0, live: 0, full: 1, t: 0, on: false })
  const loud = useRef(null)
  const drag = useRef(false)
  const paint = useRef(() => {})
  const begun = playing || now > 0
  const rest = !begun && (fresh || mine) ? 1 : 0 // whole and bright until it is heard; one's own always
  s.current.want = rest
  s.current.on = playing
  if (!playing) s.current.at = now
  paint.current = () => {
    const c = cv.current, k = s.current
    if (!c || !k.W) return
    draw(c, { ...k, ink: getComputedStyle(c).color, p: dur ? clamp(k.at / dur) : 0 })
  }
  // its size: the message's own height, about the middle of the play button; beside a quote or in a list, the row's
  useEffect(() => {
    const el = box.current, c = cv.current, row = el?.closest('.voice'), btn = row?.querySelector('.voice-btn'), b = el?.closest('.bubble.aud-b.solo') || row
    if (!el || !row || !btn) return undefined
    const size = () => {
      const r = el.getBoundingClientRect(), o = b.getBoundingClientRect(), q = btn.getBoundingClientRect()
      if (!r.width) return
      const z = r.width / (el.offsetWidth || r.width) // a message that is popping in is drawn at its real size
      const mid = (q.top + q.bottom) / 2, half = Math.max(12, Math.min(mid - o.top, o.bottom - mid) / z), back = (r.left - q.right) / z
      const from = mine ? back + 14 : back - 3 // from under one's own white button, or from beside a clear one
      const W = r.width / z + from + 4, H = half * 2, dpr = Math.max(2, Math.min(3, window.devicePixelRatio || 1)), k = s.current
      c.style.cssText = `width:${W}px;height:${H}px;left:${-from}px;top:${(mid - r.top) / z - half}px`
      const cw = Math.round(W * dpr), chh = Math.round(H * dpr)
      if (c.width !== cw || c.height !== chh) { c.width = cw; c.height = chh }
      const n = clamp(Math.round(W / 9), 12, PTS)
      k.W = W; k.H = H; k.dpr = dpr; k.x0 = 0; k.x1 = W; k.lead = mine ? 16 : 2
      k.lv = shape(peaks, n)
      paint.current()
    }
    const ro = new ResizeObserver(size)
    ro.observe(el); if (b !== row) ro.observe(b)
    size()
    const out = join(() => paint.current())
    return () => { ro.disconnect(); out() }
  }, [peaks, mine])
  // it moves only while it plays and for the moment after; then nothing runs
  useEffect(() => {
    const k = s.current
    let raf = 0, last = 0
    const step = (ts) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0, still = calm()
      last = ts
      if (k.on && audio.current) k.at = audio.current.currentTime
      const l = loud.current || k.lv
      const want = k.on && !still && l && dur ? at(l, k.at / dur) : 0
      k.live += (want - k.live) * (want > k.live ? 0.45 : 0.16)
      k.full = still ? k.want : k.full + (k.want - k.full) * 0.14
      if (k.on && !still) k.t += dt
      paint.current()
      if (k.on || k.live > 0.01 || Math.abs(k.want - k.full) > 0.01) raf = requestAnimationFrame(step)
      else { k.live = 0; k.full = k.want; paint.current() }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, rest, now > 0, dur]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!playing) paint.current() }, [now, playing])
  useEffect(() => {
    if (!playing || loud.current || !url || far || dur > 300) return undefined
    let alive = true
    fine(url).then((l) => { if (alive && l) loud.current = l }).catch(() => { /* the shape's own levels */ })
    return () => { alive = false }
  }, [playing, url]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (e) => {
    const a = audio.current
    if (!a || !dur) return
    const r = box.current.getBoundingClientRect()
    a.currentTime = clamp((e.clientX - r.left) / r.width, 0, 0.995) * dur
    s.current.at = a.currentTime
    paint.current()
  }
  // a tap goes there; once it has started it is also dragged (Room.jsx leaves the slide that answers out of .seekable)
  return (
    <span ref={box} className={`voice-wave${begun ? ' seekable' : ''}`} role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(now)}
      onClick={(e) => { e.stopPropagation(); go(e) }}
      onPointerDown={(e) => { if (!begun || e.button) return; drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId) }}
      onPointerMove={(e) => { if (drag.current) go(e) }} onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}>
      <canvas ref={cv} className="vsilk" aria-hidden="true" />
    </span>
  )
}
const PTS = 40
// the message keeps 40 levels, the square root of the loudness (peaksOf): back to the loudness, as many as the width takes
const shape = (peaks, n) => {
  const l = Array.from({ length: n }, (_, i) => { const a = Math.floor((i * peaks.length) / n), b = Math.max(a + 1, Math.floor(((i + 1) * peaks.length) / n)); return Math.max(...peaks.slice(a, b)) ** 2.2 })
  const top = Math.max(...l, 0.05)
  return l.map((v) => v / top)
}
