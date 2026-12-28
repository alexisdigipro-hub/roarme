import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { I, calm, burst } from './ui.jsx'
import { REACTIONS, getPrefs, rxSix } from './prefs.js'
import { haptic } from './lib.js'
import star from './assets/roary/star.webp'

/* The reactions' own pictures and motion (Alex, 27 Dec 2026: "take the cup out, put the dynamite in, and make them all like
   the dynamite"; then, with a film of Telegram's: "they should have an animation"). What is kept stays the plain emoji, so an
   older app and the notifications show it as before. The row opens one by one and each plays its own motion; the one picked
   leaps, falls on the message and throws small ones of its kind. All of it off with calm(). */
/* The packs (Alex, 27 Dec 2026: "20 to 30 of the most used, whose design we change ourselves"): the same thirty in each folder
   of assets/rx, drawn by Seedream 5.5 from that pack's dynamite. A new pack is a folder with the same names and a line here.
   One sees one's own pack on everyone's reactions. */
export const PACKS = [['puffy', 'Puffy'], ['chrome', 'Chrome'], ['graffiti', 'Graffiti'], ['tattoo', 'Tattoo'], ['punk', 'Punk'], ['bling', 'Bling'], ['lava', 'Lava'], ['rag', 'Rag Doll'], ['scrap', 'Scrap Metal'], ['slime', 'Slime']]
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

/* The motion of the drawing itself (Alex, 27 Dec 2026, on Telegram's: "they move all the time, like GIFs, and it must be a
   beautiful motion"; of two ways he chose the second, the parts of the pictures we have). One film for each picture in
   public/rx/<pack>, made by scripts/roarmoji from that very picture: it begins and ends on the still one, and its canvas is
   1.28 of it, for what flies out. A pack without films keeps the whole picture's motion above, and so does a phone too old
   for them. [data-live] in styles.css gives the size. */
const FILMS = new Set(['puffy', 'chrome', 'graffiti', 'tattoo', 'punk', 'bling', 'lava', 'rag', 'scrap', 'slime'])
const LONG = { sad: 84, think: 90, cool: 84, pray: 84, wow: 78, love: 78, kiss: 72, angry: 78, party: 78, eyes: 78, rocket: 84, crown: 72, lion: 78, check: 66, ok: 78, strong: 78 } // frames of 33 ms, else 60
const film = (e, p) => (FILMS.has(p) && nameOf(e) ? new URL(`${import.meta.env.BASE_URL}rx/${p}/${nameOf(e)}.avif?2`, document.baseURI).href : null)
// the same film with all its frames in one small picture, for the window that shows thirty at once (rxGrid.js)
export const sheetOf = (e, p) => (FILMS.has(p) && nameOf(e) ? new URL(`${import.meta.env.BASE_URL}rx/${p}/s/${nameOf(e)}.avif?1`, document.baseURI).href : null)
export const filmFrames = (e) => LONG[nameOf(e)] || 60
const ready = new Map() // address: a promise of its blob, or null when this device cannot show it
const fetched = (url) => {
  if (!ready.has(url)) {
    ready.set(url, fetch(url).then((r) => (r.ok ? r.blob() : null)).then(async (b) => {
      if (!b) return null
      const u = URL.createObjectURL(b), i = new Image()
      i.src = u
      try { await i.decode(); return b } catch { return null } finally { URL.revokeObjectURL(u) }
    }).catch(() => { ready.delete(url); return null }))
  }
  return ready.get(url)
}
const still = (el) => {
  if (!el.dataset.live) return
  clearTimeout(el.rxT); delete el.dataset.live
  if (el.src === el.rxNow) el.src = el.rxStill // else it has been given another picture meanwhile
  if (el.rxUrl) { URL.revokeObjectURL(el.rxUrl); el.rxUrl = null }
}
const show = (el, src, own) => { still(el); el.rxStill = el.src; el.rxUrl = own; el.src = src; el.rxNow = el.src; el.dataset.live = '1' }

/* once, from its beginning: a picture of the row, the one pointed at, the one that has just landed on a message */
export async function rxPlay(el, e, delay = 0, p = pack) {
  if (!el || calm()) return
  const url = film(e, p), turn = (el.rxTurn || 0) + 1
  el.rxTurn = turn
  if (!url) { rxOwn(el, e, delay); return }
  const from = Date.now(), blob = await fetched(url), wait = delay - (Date.now() - from)
  if (wait > 0) await new Promise((r) => { setTimeout(r, wait) })
  if (el.rxTurn !== turn || !el.isConnected) return
  if (!blob) { rxOwn(el, e); return }
  const u = URL.createObjectURL(blob), i = new Image()
  i.src = u // a film of its own address starts at its own beginning
  try { await i.decode() } catch { URL.revokeObjectURL(u); return }
  if (el.rxTurn !== turn || !el.isConnected) { URL.revokeObjectURL(u); return }
  show(el, u, u)
  el.rxT = setTimeout(() => still(el), filmFrames(e) * 33)
}

/* on and on while it is in sight: the ones in a message. Returns what stops it. */
let eye = null
const seen = new WeakMap()
export function rxLive(el, e, p) {
  const url = film(e, p)
  if (!url || typeof IntersectionObserver === 'undefined') return undefined
  let here = false, gone = false
  const go = async () => {
    if (!here || calm()) { still(el); return }
    if (el.dataset.live) return
    const blob = await fetched(url)
    if (!blob || gone || !here || calm() || el.dataset.live) return
    show(el, url)
  }
  eye ||= new IntersectionObserver((l) => l.forEach((x) => seen.get(x.target)?.(x.isIntersecting)), { rootMargin: '60px' })
  seen.set(el, (on) => { here = on; go() }); eye.observe(el)
  window.addEventListener('roarme-prefs', go)
  return () => { gone = true; eye.unobserve(el); seen.delete(el); window.removeEventListener('roarme-prefs', go); still(el) }
}
export const rxMoves = (p) => FILMS.has(p)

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
      rxPlay(pic, e)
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
  useEffect(() => { warm(rest); box.current?.querySelectorAll('.rxp').forEach((el, i) => rxPlay(el, list[i], 380 + i * 60)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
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
  const one = (e) => <button key={e} type="button" className={mine?.[e]?.mine ? 'on' : ''} onPointerEnter={(ev) => { if (ev.pointerType === 'mouse') rxPlay(ev.currentTarget.firstChild, e) }}
    onClick={(ev) => { const b = ev.currentTarget.getBoundingClientRect(); onPick(e, b.left + b.width / 2, b.top + b.height / 2) }}><RxPic e={e} /></button>
  return (
    <div className={`rx-pick rx-six${open ? ' rx-all' : ''}`} ref={box}>
      {list.map(one)}
      <button type="button" className="rx-down" aria-label="More" aria-expanded={open} onClick={flip}><i>{I.down}</i></button>
      <div className="rx-more" inert={open ? undefined : ''}>{rest.map(one)}</div>
    </div>
  )
}

/* Dragging a reaction to its place (Alex, 27 Dec 2026: "you should drag them into the chosen list"). With the mouse it is lifted
   as it moves; with a finger after a short hold, so a quick swipe still scrolls the page. The place under the lifted one is
   marked; let go anywhere else it goes back. With the six out of sight the page moves to them. */
function useDrag(box, drop) {
  const last = useRef(drop); last.current = drop
  useEffect(() => {
    const root = box.current
    let hand = null, eat = 0
    const places = () => [...root.querySelectorAll('.rx-places button')]
    const lift = () => {
      const h = hand, pic = h.el.querySelector('.rxp'), b = pic.getBoundingClientRect()
      h.up = true; h.w = b.width; h.home = [b.left + b.width / 2, b.top + b.height / 2]
      h.ghost = document.createElement('img'); h.ghost.className = 'rx-ghost'; h.ghost.src = pic.src; h.ghost.alt = ''
      h.ghost.style.width = h.ghost.style.height = `${h.w}px`
      document.body.appendChild(h.ghost); h.el.classList.add('rx-lifted'); root.classList.add('rx-dragging')
      h.sc = root.parentElement
      while (h.sc && !(h.sc.scrollHeight > h.sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(h.sc).overflowY))) h.sc = h.sc.parentElement
      if (h.touch) haptic(12)
      const tick = () => {
        if (hand !== h) return
        if (h.sc) {
          // only as far as brings the six wholly in sight, or it would run away from under the finger
          const r = h.sc.getBoundingClientRect(), row = root.querySelector('.rx-places').getBoundingClientRect()
          const up = Math.min(r.top + 110 - h.y, r.top + 74 - row.top), dn = Math.min(h.y - (r.bottom - 50), row.bottom - r.bottom + 10)
          if (up > 0 || dn > 0) { h.sc.scrollTop += up > 0 ? -Math.max(1, Math.min(10, up / 5)) : Math.max(1, Math.min(10, dn / 5)); aim() }
        }
        h.raf = requestAnimationFrame(tick)
      }
      aim(); tick()
    }
    const aim = () => {
      // over a finger it stands a little higher, so it is seen
      const h = hand, x = h.x, y = h.y - (h.touch ? 30 : 0)
      h.at = [x, y]
      h.ghost.style.transform = `translate(${x - h.w / 2}px, ${y - h.w / 2}px) scale(1.4)`
      let to = -1
      places().forEach((el, i) => {
        const r = el.getBoundingClientRect(), on = x >= r.left - 3 && x < r.right + 3 && y >= r.top - 18 && y <= r.bottom + 14 && el !== h.el
        if (on) to = i
        el.classList.toggle('rx-over', on)
      })
      if (to >= 0 && to !== h.to && h.touch) haptic(8)
      h.to = to
    }
    const end = (keep) => {
      const h = hand; hand = null
      if (!h) return
      clearTimeout(h.timer)
      if (!h.up) return
      cancelAnimationFrame(h.raf); eat = Date.now() + 350
      const all = places(), to = keep ? h.to : -1, r = to >= 0 ? all[to].getBoundingClientRect() : null
      all.forEach((el) => el.classList.remove('rx-over')); root.classList.remove('rx-dragging')
      const now = h.el.isConnected ? h.el.getBoundingClientRect() : null
      const [x, y] = r ? [r.left + r.width / 2, r.top + r.height / 2] : now ? [now.left + now.width / 2, now.top + now.height / 2] : h.home
      const done = () => { h.ghost.remove(); h.el.classList.remove('rx-lifted') }
      if (to >= 0) { if (h.touch) haptic(8); last.current(h.e, to) }
      if (calm()) { done(); return }
      const fly = h.ghost.animate([{ transform: h.ghost.style.transform }, { transform: `translate(${x - h.w / 2}px, ${y - h.w / 2}px) scale(1)` }], { duration: 170, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'forwards' })
      fly.onfinish = done; fly.oncancel = done
    }
    const down = (e) => {
      const el = e.target.closest('button[data-e]')
      if (hand || !el || e.button) return
      const touch = e.pointerType !== 'mouse'
      hand = { el, e: el.dataset.e, id: e.pointerId, touch, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, to: -1 }
      if (touch) hand.timer = setTimeout(() => { if (hand) lift() }, 160)
    }
    const move = (e) => {
      if (!hand || e.pointerId !== hand.id) return
      hand.x = e.clientX; hand.y = e.clientY
      if (!hand.up) {
        const far = Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0)
        if (hand.touch) { if (far > 10) end(false); return }
        if (far < 5) return
        lift()
      }
      aim()
    }
    const up = (e) => { if (hand && e.pointerId === hand.id) end(true) }
    const off = (e) => { if (hand && e.pointerId === hand.id) end(false) }
    // one in hand: the page does not scroll, slide back or close under it
    const still = (e) => { if (hand?.up) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation() } }
    // nor does the lift that lets it go count as a slide back
    const lifted = (e) => { if (hand?.up || Date.now() < eat) e.stopImmediatePropagation() }
    const click = (e) => { if (Date.now() < eat) { e.preventDefault(); e.stopPropagation() } }
    const menu = (e) => { if (hand?.touch) e.preventDefault() }
    const hold = { passive: false, capture: true }
    root.addEventListener('pointerdown', down); root.addEventListener('click', click, true); root.addEventListener('contextmenu', menu)
    window.addEventListener('touchmove', still, hold); window.addEventListener('touchend', lifted, true)
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', off)
    return () => {
      const h = hand; hand = null
      if (h) { clearTimeout(h.timer); cancelAnimationFrame(h.raf); h.ghost?.remove() }
      root.removeEventListener('pointerdown', down); root.removeEventListener('click', click, true); root.removeEventListener('contextmenu', menu)
      window.removeEventListener('touchmove', still, hold); window.removeEventListener('touchend', lifted, true)
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', off)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}

/* Settings > Chats > Reactions: the pack, and the six of the row: dragged there, or a tap on the one and then on the other */
export function RxSet({ p, set, Box }) {
  const [sel, setSel] = useState(null) // { at } a place, or { e } one of the thirty
  const box = useRef(null)
  const six = rxSix(p), now = packNow()
  const put = (e, at) => { setSel(null); const n = [...six], was = n.indexOf(e); if (was === at) return; if (was >= 0) n[was] = n[at]; n[at] = e; set({ rxSix: n }) }
  useDrag(box, put)
  const place = (i) => (sel?.e ? put(sel.e, i) : setSel(sel?.at === i ? null : { at: i }))
  const one = (e) => (sel?.at >= 0 ? put(e, sel.at) : setSel(sel?.e === e ? null : { e }))
  return (
    <>
      <Box title="Reactions" note="The pack is how you see them, in every chat.">
        <div className="rx-packs">{PACKS.map(([k, l]) => <button key={k} type="button" className={now === k ? 'on' : ''} aria-pressed={now === k} onClick={() => set({ rxPack: k })}><span>{['❤️', '😂', '🧨'].map((e) => <RxPic key={e} e={e} pack={k} />)}</span><b>{l}</b></button>)}</div>
      </Box>
      <Box title="Your six" note="Hold a reaction and drag it to the place you want.">
        <div className="rx-set" ref={box}>
          <div className="rx-places">{six.map((e, i) => <button key={i} type="button" data-e={e} className={sel?.at === i ? 'on' : ''} aria-pressed={sel?.at === i} onClick={() => place(i)}><RxPic e={e} /></button>)}</div>
          <div className="rx-pool">{REACTIONS.map((e) => <button key={e} type="button" data-e={e} className={`${six.includes(e) ? 'in' : ''}${sel?.e === e ? ' on' : ''}`} aria-pressed={sel?.e === e} onClick={() => one(e)}><RxPic e={e} /></button>)}</div>
        </div>
      </Box>
    </>
  )
}
