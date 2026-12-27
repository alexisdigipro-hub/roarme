import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { I, calm, burst } from './ui.jsx'
import { REACTIONS, getPrefs, rxSix } from './prefs.js'
import star from './assets/roary/star.webp'

/* The reactions' own pictures and motion (Alex, 27 Dec 2026: "take the cup out, put the dynamite in, and make them all like
   the dynamite"; then, with a film of Telegram's: "they should have an animation"). What is kept stays the plain emoji, so an
   older app and the notifications show it as before. The row opens one by one and each plays its own motion; the one picked
   leaps, falls on the message and throws small ones of its kind. All of it off with calm(). */
/* The packs (Alex, 27 Dec 2026: "20 to 30 of the most used, whose design we change ourselves"): the same thirty in each folder
   of assets/rx, drawn by Seedream 5.5 from that pack's dynamite. A new pack is a folder with the same names and a line here.
   One sees one's own pack on everyone's reactions. */
export const PACKS = [['puffy', 'Puffy'], ['chrome', 'Chrome']]
const NAMES = ['heart', 'like', 'joy', 'fire', 'clap', 'dynamite', 'hearteyes', 'love', 'kiss', 'wow', 'sad', 'cry', 'pray', 'ok', 'strong', 'down', 'tada', 'hundred', 'cool', 'think', 'angry', 'party', 'eyes', 'camera', 'mind', 'skull', 'check', 'rocket', 'crown', 'lion']
const FILES = import.meta.glob('./assets/rx/*/*.webp', { eager: true, query: '?url', import: 'default' })
const nameOf = (e) => NAMES[REACTIONS.indexOf(e)]
const packNow = () => { const k = getPrefs().rxPack; return PACKS.some(([p]) => p === k) ? k : 'puffy' }
let pack = packNow()
const hear = (fn) => {
  const on = () => { pack = packNow(); fn() }
  window.addEventListener('roarme-prefs', on); window.addEventListener('storage', on)
  return () => { window.removeEventListener('roarme-prefs', on); window.removeEventListener('storage', on) }
}
export const rxPic = (e, p = pack) => FILES[`./assets/rx/${p}/${nameOf(e)}.webp`] || null
export function RxPic({ e, pack: p }) {
  const now = useSyncExternalStore(hear, () => pack)
  return <img className="rxp" src={rxPic(e, p || now)} alt={e} draggable="false" />
}

// the row's own on the device before the first long press, once the start is over; the rest as a menu opens
const warm = (list) => list.forEach((e) => { new Image().src = rxPic(e) })
if (typeof window !== 'undefined') setTimeout(() => { warm(rxSix(getPrefs())); new Image().src = star }, 5000)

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
const LIKE = {
  '❤️': '😍🥰😘', '👍': '👎👌💪🙏', '😂': '🥳🦁🤯💀', '🔥': '🎉💯✅',
  sob: '😢😭😡', look: '😮🤔😎👀👑', up: '🚀',
}
Object.assign(OWN, {
  sob: [t('translateY(0)', 'translate(-2px, 2px)', 'translate(2px, 0)', 'translate(-2px, 2px)', 'translate(2px, 0)', 'translateY(0)'), 900],
  look: [t('none', 'translateX(-3px) rotate(-7deg)', 'translateX(-3px) rotate(-7deg)', 'translateX(3px) rotate(7deg)', 'translateX(3px) rotate(7deg)', 'none'), 1100],
  up: [t('none', 'translate(-2px, 3px)', 'translate(-3px, 4px) scale(.94)', 'translate(5px, -8px) scale(1.1)', 'none'), 900],
})
for (const [k, l] of Object.entries(LIKE)) for (const e of REACTIONS) if (l.includes(e)) OWN[e] = OWN[k]
export const rxOwn = (el, e, delay = 0) => { if (el && OWN[e] && !calm()) el.animate(OWN[e][0], { duration: OWN[e][1], delay, easing: 'ease-in-out' }) }

// a layer over everything for what flies, gone when the last piece is
const sky = () => { const d = document.createElement('div'); d.className = 'rx-sky'; document.body.appendChild(d); return d }
const piece = (layer, src, w) => { const i = document.createElement('img'); i.src = src; i.alt = ''; i.style.width = i.style.height = `${w}px`; layer.appendChild(i); return i }
const some = (a, b) => a + Math.random() * (b - a)
const DROP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 26"><path d="M13 1c5 8 8 11 8 16a8 8 0 0 1-16 0C5 12 8 9 13 1z" fill="#4db4f2"/><path d="M9 16a4 4 0 0 0 3 5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>')}`
// small ones of its kind; a tear for the ones that cry, hearts for the ones in love, else its own picture and a star
const thrown = (e) => ('😂😢😭'.includes(e) ? [DROP] : '❤️😍🥰😘'.includes(e) ? [rxPic('❤️')] : e === '🔥' ? [rxPic(e)] : '🧨🎥👑🎉'.includes(e) ? [star] : [rxPic(e) || star, star])

/* small ones thrown up and falling, as in the air */
export function rxBoom(e, x, y) {
  if (calm()) return
  const layer = sky(), big = e === '🧨', kinds = thrown(e)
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
  if (!rxPic(e)) { burst(e, x, y); return }
  const layer = sky(), el = piece(layer, rxPic(e), 60)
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
      rxOwn(pic, e)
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

/* the row over a message's menu: one's six and an arrow that lets the frame down over the menu with all the others (Alex,
   27 Dec 2026: "six, and the arrow that brings the rest down"). It lies over the menu, so nothing under it moves, and near
   the foot of the screen it goes up as much as it needs. */
export function RxPick({ list, mine, onPick }) {
  const box = useRef(null)
  const [open, setOpen] = useState(false)
  const rest = REACTIONS.filter((e) => !list.includes(e))
  useEffect(() => { warm(rest); box.current?.querySelectorAll('.rxp').forEach((el, i) => rxOwn(el, list[i], 380 + i * 60)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const flip = () => {
    const el = box.current, was = open, h = el.offsetHeight
    if (!was) {
      el.dataset.gap = parseFloat(getComputedStyle(el).marginBottom) || 0
      el.style.height = 'auto'
      const more = el.offsetHeight - h, foot = el.getBoundingClientRect().top + h + more - (window.innerHeight - 10)
      el.style.marginBottom = `${el.dataset.gap - more}px`
      el.style.translate = foot > 0 ? `0 ${-foot}px` : ''
      if (!calm()) {
        el.animate([{ clipPath: `inset(0 0 ${more}px 0 round 30px)` }, { clipPath: 'inset(0 0 0 0 round 30px)' }], { duration: 280, easing: 'cubic-bezier(.2, .9, .3, 1)' })
        if (foot > 0) el.animate([{ translate: '0 0' }, { translate: `0 ${-foot}px` }], { duration: 280, easing: 'cubic-bezier(.2, .9, .3, 1)' })
      }
    } else { el.style.height = ''; el.style.marginBottom = `${el.dataset.gap}px`; el.style.translate = '' }
    setOpen(!was)
  }
  useEffect(() => {
    if (open && !calm()) box.current?.querySelectorAll('.rx-more .rxp').forEach((el, i) => el.animate(t('scale(0)', 'scale(1.18)', 'scale(1)'), { duration: 280, delay: 40 + i * 12, fill: 'backwards', easing: 'ease-out' }))
  }, [open])
  const one = (e) => <button key={e} type="button" className={mine?.[e]?.mine ? 'on' : ''} onPointerEnter={(ev) => { if (ev.pointerType === 'mouse') rxOwn(ev.currentTarget.firstChild, e) }}
    onClick={(ev) => { const b = ev.currentTarget.getBoundingClientRect(); onPick(e, b.left + b.width / 2, b.top + b.height / 2) }}><RxPic e={e} /></button>
  return (
    <div className={`rx-pick rx-six${open ? ' rx-all' : ''}`} ref={box}>
      {list.map(one)}
      <button type="button" className="rx-down" aria-label="More" aria-expanded={open} onClick={flip}><i>{I.down}</i></button>
      <div className="rx-more" inert={open ? undefined : ''}>{rest.map(one)}</div>
    </div>
  )
}

/* Settings > Chats > Reactions: the pack, and the six of the row */
export function RxSet({ p, set, Box }) {
  const [at, setAt] = useState(0)
  const six = rxSix(p), now = packNow()
  const put = (e) => { const n = [...six], was = n.indexOf(e); if (was >= 0) n[was] = n[at]; n[at] = e; set({ rxSix: n }) }
  return (
    <>
      <Box title="Reactions" note="The pack is how you see them, in every chat.">
        <div className="rx-packs">{PACKS.map(([k, l]) => <button key={k} type="button" className={now === k ? 'on' : ''} aria-pressed={now === k} onClick={() => set({ rxPack: k })}><span>{['❤️', '😂', '🧨'].map((e) => <RxPic key={e} e={e} pack={k} />)}</span><b>{l}</b></button>)}</div>
      </Box>
      <Box title="Your six" note="Pick a place, then the reaction you want there.">
        <div className="rx-places">{six.map((e, i) => <button key={e} type="button" className={i === at ? 'on' : ''} aria-pressed={i === at} onClick={() => setAt(i)}><RxPic e={e} /></button>)}</div>
        <div className="rx-pool">{REACTIONS.map((e) => <button key={e} type="button" className={six.includes(e) ? 'in' : ''} onClick={() => put(e)}><RxPic e={e} /></button>)}</div>
      </Box>
    </>
  )
}
