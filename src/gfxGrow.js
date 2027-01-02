/* The emoji window on a phone grows under the finger (Alex, 2 Jan 2027: "with a slide up it should get bigger, like image 2"):
   from the keyboard's height up to the line every bar stands at, with the writing box still over it.
   The chat behind never changes size: the footer keeps its place in the page, a margin of the same size takes back what the
   window gained, and only transforms follow the finger (styles.css, gfx-up). From the small size a slide up grows it wherever
   it starts, and what is left of it scrolls the list; from the big one a slide down with the list at its top brings it back. */
import { haptic } from './lib.js'
import { calm } from './ui.jsx'

const EASE = 'transform .32s cubic-bezier(.22, .9, .3, 1)'

export function gfxGrow(panel, foot, body, back) {
  const room = foot.parentElement, seg = panel.querySelector('.gfx-seg')
  let up = false, max = 0, at = 0, timer = 0, aim = 0, over = 0
  const px = (el, k) => parseFloat(getComputedStyle(el)[k]) || 0

  const put = () => {
    const y = max - at, p = max ? at / max : 0
    foot.style.transform = y ? `translateY(${y}px)` : ''
    seg.style.transform = y ? `translateY(${-y}px)` : ''
    back.style.transform = p < 1 ? `translateY(${(1 - p) * over}px)` : ''
    back.style.opacity = Math.min(1, at / 70)
  }
  // how much there is to gain: the writing box may hold one line or six, a reply over it, the keyboard may be up
  const fit = () => {
    if (!up) return
    const bar = foot.querySelector('.fmt-bar')
    const top = px(panel, 'scrollMarginTop') - px(foot, 'paddingTop') + (bar ? bar.offsetHeight + 8 : 0) // --topin + --bargap
    const m = Math.max(0, Math.round(room.clientHeight - (foot.offsetHeight - max) - top))
    if (m === max) return
    const full = (max > 0 && at === max) || (timer && aim === 1)
    max = m
    over = -back.offsetTop
    foot.style.setProperty('--gfx-max', `${m}px`)
    at = full && !drag ? m : Math.min(at, m)
    put()
  }
  const ease = (v) => [foot, seg, back].forEach((el) => { el.style.transition = v })
  const lift = () => { if (!up) { up = true; foot.classList.add('gfx-up'); fit(); put() } }
  const lay = () => { up = false; max = at = 0; foot.classList.remove('gfx-up', 'gfx-full'); foot.style.removeProperty('--gfx-max'); [foot, seg, back].forEach((el) => { el.style.transform = el.style.transition = '' }); back.style.opacity = '' }
  const settle = (big) => {
    clearTimeout(timer)
    aim = big ? 1 : 0
    const end = () => { timer = 0; ease(''); if (big) foot.classList.add('gfx-full'); else lay() }
    if (calm()) { at = big ? max : 0; put(); end(); return }
    ease(`${EASE}, opacity .32s`)
    void foot.offsetHeight
    at = big ? max : 0
    put()
    timer = setTimeout(end, 340)
  }
  // a finger that comes down while it is still moving takes it from where it is
  const grab = () => {
    if (timer) { const y = new DOMMatrix(getComputedStyle(foot).transform).m42; clearTimeout(timer); timer = 0; at = Math.max(0, Math.min(max, max - y)) }
    ease('')
    foot.classList.remove('gfx-full')
    lift(); put()
  }

  let drag = null, t0 = null
  const start = (e) => {
    drag = null
    if (e.touches.length !== 1) { t0 = null; return }
    const t = e.touches[0]
    t0 = { x: t.clientX, y: t.clientY, list: body.contains(e.target) }
  }
  const move = (e) => {
    const t = e.touches[0]
    if (!t0 && !drag) return
    if (t0) {
      const dx = t.clientX - t0.x, dy = t.clientY - t0.y
      if (Math.hypot(dx, dy) < 7) return // under what the phone itself takes for a scroll
      const s = t0
      t0 = null
      const big = timer ? aim === 1 : up
      if (Math.abs(dx) > Math.abs(dy) || !e.cancelable) return
      if (dy < 0 ? big && !timer : !big || (s.list && body.scrollTop > 0)) return // the list's own, or nothing to do
      grab()
      if (!max) { lay(); return }
      drag = { y: t.clientY, from: at, was: big, list: body.scrollTop, last: t.clientY, when: e.timeStamp, v: 0 }
    }
    if (e.cancelable) e.preventDefault()
    const want = drag.from + drag.y - t.clientY, dt = e.timeStamp - drag.when
    if (dt > 0) { drag.v = drag.v * 0.4 + ((drag.last - t.clientY) / dt) * 0.6; drag.last = t.clientY; drag.when = e.timeStamp }
    at = Math.max(0, Math.min(max, want))
    put()
    if (want > max || body.scrollTop > drag.list) body.scrollTop = drag.list + Math.max(0, want - max) // all open: the same finger goes on through the list
  }
  const end = (e) => {
    t0 = null
    if (!drag) return
    const d = drag, v = e.timeStamp - d.when > 90 ? 0 : d.v
    drag = null
    const big = Math.abs(v) > 0.3 ? v > 0 : d.was ? at > max - 70 : at > 70
    if (big !== d.was) haptic(8)
    settle(big)
  }
  const o = { capture: true, passive: true }, hard = { capture: true, passive: false }
  panel.addEventListener('touchstart', start, o)
  panel.addEventListener('touchmove', move, hard)
  panel.addEventListener('touchend', end, o)
  panel.addEventListener('touchcancel', end, o)
  const shrink = () => { if (up && !drag && !(timer && !aim)) { grab(); settle(false) } }
  const sent = (e) => { if (e.target.closest?.('.send')) shrink() } // to see it arrive
  foot.addEventListener('click', sent)
  const ro = new ResizeObserver(fit)
  ro.observe(foot); ro.observe(room)
  return {
    shrink,
    off: () => {
      clearTimeout(timer); ro.disconnect(); foot.removeEventListener('click', sent)
      panel.removeEventListener('touchstart', start, o); panel.removeEventListener('touchmove', move, hard)
      panel.removeEventListener('touchend', end, o); panel.removeEventListener('touchcancel', end, o)
      lay()
    },
  }
}
