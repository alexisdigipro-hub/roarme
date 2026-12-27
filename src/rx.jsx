import { useEffect, useRef } from 'react'
import { calm, burst } from './ui.jsx'
import heart from './assets/rx/heart.webp'
import camera from './assets/rx/camera.webp'
import like from './assets/rx/like.webp'
import fire from './assets/rx/fire.webp'
import dynamite from './assets/rx/dynamite.webp'
import clap from './assets/rx/clap.webp'
import joy from './assets/rx/joy.webp'
import star from './assets/roary/star.webp'

/* The reactions' own pictures and motion (Alex, 27 Dec 2026: "take the cup out, put the dynamite in, and make them all like
   the dynamite"; then, with a film of Telegram's: "they should have an animation"). What is kept stays the plain emoji, so an
   older app and the notifications show it as before. The row opens one by one and each plays its own motion; the one picked
   leaps, falls on the message and throws small ones of its kind. All of it off with calm(). */
const PICS = { '❤️': heart, '🎥': camera, '👍': like, '🔥': fire, '🧨': dynamite, '👏': clap, '😂': joy }
export const rxPic = (e) => PICS[e] || null
export const RxPic = ({ e }) => <img className="rxp" src={PICS[e]} alt={e} draggable="false" />

// on the device before the first long press, once the start is over
if (typeof window !== 'undefined') setTimeout(() => [...Object.values(PICS), star].forEach((src) => { new Image().src = src }), 5000)

const t = (...l) => l.map((transform) => ({ transform }))
const OWN = {
  '❤️': [t('scale(1)', 'scale(1.22)', 'scale(.96)', 'scale(1.18)', 'scale(1)'), 900],
  '🎥': [t('rotate(0)', 'rotate(-14deg) translateY(-2px)', 'rotate(8deg)', 'rotate(-8deg)', 'rotate(0)'), 1000],
  '👍': [t('rotate(0)', 'rotate(16deg) translateY(3px)', 'rotate(-18deg) translateY(-6px) scale(1.12)', 'rotate(5deg)', 'rotate(0)'), 900],
  '🔥': [t('scale(1)', 'scale(.94, 1.14) skewX(5deg)', 'scale(1.06, .93) skewX(-5deg)', 'scale(.94, 1.16) skewX(4deg)', 'scale(1)'), 1000],
  '🧨': [t('rotate(0)', 'rotate(-9deg)', 'rotate(9deg)', 'rotate(-11deg) scale(1.06)', 'rotate(11deg) scale(1.1)', 'rotate(-9deg) scale(1.16)', 'scale(1.3)', 'scale(1)'), 1000],
  '👏': [t('scale(1)', 'rotate(-8deg) scale(1.14)', 'scale(.92)', 'rotate(-8deg) scale(1.14)', 'scale(.92)', 'rotate(-6deg) scale(1.1)', 'scale(1)'), 1000],
  '😂': [t('rotate(0)', 'rotate(-14deg) translateY(-3px)', 'rotate(12deg)', 'rotate(-12deg) translateY(-3px)', 'rotate(10deg)', 'rotate(0)'), 1100],
}
const own = (el, e, delay = 0) => { if (el && OWN[e] && !calm()) el.animate(OWN[e][0], { duration: OWN[e][1], delay, easing: 'ease-in-out' }) }

// a layer over everything for what flies, gone when the last piece is
const sky = () => { const d = document.createElement('div'); d.className = 'rx-sky'; document.body.appendChild(d); return d }
const piece = (layer, src, w) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.style.width = i.style.height = `${w}px`; layer.appendChild(i); return i }
const some = (a, b) => a + Math.random() * (b - a)
const DROP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 26"><path d="M13 1c5 8 8 11 8 16a8 8 0 0 1-16 0C5 12 8 9 13 1z" fill="#4db4f2"/><path d="M9 16a4 4 0 0 0 3 5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>')}`
const THROWN = { '❤️': [heart], '🎥': [star], '👍': [like, star], '🔥': [fire], '🧨': [star], '👏': [clap, star], '😂': [DROP] }

/* small ones thrown up and falling, as in the air */
export function rxBoom(e, x, y) {
  if (calm()) return
  const layer = sky(), big = e === '🧨', kinds = THROWN[e] || [star]
  setTimeout(() => layer.remove(), 1500)
  if (big) {
    const ring = document.createElement('i')
    layer.appendChild(ring)
    ring.animate([{ transform: `translate(${x - 70}px, ${y - 70}px) scale(.1)`, opacity: 1 }, { transform: `translate(${x - 70}px, ${y - 70}px) scale(1)`, opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.1, .7, .3, 1)', fill: 'forwards' })
  }
  for (let i = 0; i < (big ? 18 : 12); i += 1) {
    const w = some(9, big ? 26 : 19), el = piece(layer, kinds[i % kinds.length], w)
    const a = some(-Math.PI * 0.95, -Math.PI * 0.05), v = some(big ? 60 : 35, big ? 150 : 85), r = some(-260, 260), frames = []
    for (let s = 0; s <= 12; s += 1) {
      const at = (s / 12) * 1.3, out = 1 - Math.exp(-3 * at)
      frames.push({ transform: `translate(${x + Math.cos(a) * v * out * 1.1 - w / 2}px, ${y + Math.sin(a) * v * out * 1.2 + 95 * at * at - w / 2}px) rotate(${r * at}deg) scale(${s === 0 ? 0.2 : at > 0.9 ? Math.max(0, (1.3 - at) / 0.4) : 1})` })
    }
    el.animate(frames, { duration: 1300, delay: some(0, 70), fill: 'both' })
  }
}

/* from where it was picked, up, and down onto the message, where the reaction has just been drawn */
export function rxFly(e, x, y, id) {
  if (calm() || x == null) return
  if (!PICS[e]) { burst(e, x, y); return }
  const layer = sky(), el = piece(layer, PICS[e], 60)
  const pose = (px, py, z, r = 0) => ({ transform: `translate(${px - 30}px, ${py - 30}px) scale(${z}) rotate(${r}deg)` })
  el.animate([pose(x, y, 0.45), pose(x, y - 16, 1)], { duration: 130, easing: 'ease-out', fill: 'both' })
  setTimeout(() => {
    const chip = document.getElementById(`m-${id}`)?.querySelector(`.rx button[data-rx="${e}"]`), pic = chip?.querySelector('.rxp')
    if (!pic) { layer.remove(); rxBoom(e, x, y); return }
    const hidden = chip.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 2000 })
    const mid = () => { const b = pic.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width] }
    const [x1, y1, w] = mid(), y0 = y - 16, frames = []
    for (let i = 0; i <= 16; i += 1) {
      const k = i / 16
      frames.push(pose(x + (x1 - x) * k, y0 + (y1 - y0) * k - Math.sin(Math.PI * k) * 44 * (1 - k * 0.5), k < 0.3 ? 1 + k * 0.5 : 1.15 - (1.15 - w / 60) * ((k - 0.3) / 0.7), Math.sin(k * Math.PI) * -16))
    }
    const fall = el.animate(frames, { duration: 340, easing: 'cubic-bezier(.4, .1, .7, 1)', fill: 'both' })
    const land = () => {
      layer.remove(); hidden.cancel()
      if (!chip.isConnected) return
      chip.animate(t('scale(1.3, .7)', 'scale(.9, 1.16)', 'scale(1)'), { duration: 260, easing: 'ease-out' })
      own(pic, e)
      setTimeout(() => {
        if (!chip.isConnected) return
        const [bx, by] = mid()
        rxBoom(e, bx, by)
        if (e === '🧨') chip.closest('.bubble')?.animate(t('none', 'translate(-3px, 1px)', 'translate(3px, -2px)', 'translate(-2px, 1px)', 'none'), { duration: 240 })
      }, e === '🧨' ? 620 : 60)
    }
    fall.onfinish = land
  }, 130)
}

/* the row over a message's menu */
export function RxPick({ list, mine, onPick }) {
  const box = useRef(null)
  useEffect(() => { box.current?.querySelectorAll('.rxp').forEach((el, i) => own(el, list[i], 380 + i * 60)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rx-pick" ref={box}>
      {list.map((e) => <button key={e} type="button" className={mine?.[e]?.mine ? 'on' : ''} onPointerEnter={(ev) => { if (ev.pointerType === 'mouse') own(ev.currentTarget.firstChild, e) }}
        onClick={(ev) => { const b = ev.currentTarget.getBoundingClientRect(); onPick(e, b.left + b.width / 2, b.top + b.height / 2) }}><RxPic e={e} /></button>)}
    </div>
  )
}
