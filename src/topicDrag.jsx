import { useEffect, useRef } from 'react'
import { haptic } from './lib.js'
import { calm } from './ui.jsx'

/* The topics' places in their bar (Alex, 2 Jan 2027: "I can not change the order of the topics"). A computer: press one and
   pull it sideways. A phone: hold one, then pull; held and let go where it was, it opens its window as before, and a slide
   before the hold has fired still scrolls the bar. General stands first and never moves. Everyone in the chat sees the same
   order (roar_topics.pos, supabase/topic-order.sql), changed by who may rename. Classes: [data-tpd], end of styles.css. */
const HOLD = 480

// ids: the topics as they stand (without General); edit(id): their window; order(ids): a new order has landed
export function useTopicDrag({ may, ids, edit, order }) {
  const now = useRef(null)
  now.current = { may, ids, edit, order }
  const bar = useRef(null) // the bar itself: a hold that has fired keeps the finger from scrolling it
  const g = useRef({ p: null, at: 0 })
  const key = ids.join()

  const end = (p) => {
    clearTimeout(p.t); cancelAnimationFrame(p.raf)
    window.removeEventListener('pointermove', p.move); window.removeEventListener('pointerup', p.up); window.removeEventListener('pointercancel', p.off)
    if (g.current.p === p) g.current.p = null
  }
  const clean = (p) => {
    clearTimeout(p.land)
    if (!p.els) return
    p.nav.removeAttribute('data-tpd')
    p.els.forEach((x) => { x.removeAttribute('data-tpd'); x.style.transform = '' })
    if (p.lens !== null) p.nav.style.setProperty('--lx', `${p.lens}px`)
  }
  // the order changed under the hand (another person's), or the bar went: what is held lets go
  useEffect(() => () => { const p = g.current.p; if (p) { end(p); clean(p) } }, [key])
  useEffect(() => {
    const el = bar.current
    if (!el) return undefined
    const stay = (e) => { if (g.current.p?.held && e.cancelable) e.preventDefault() }
    el.addEventListener('touchmove', stay, { passive: false })
    return () => el.removeEventListener('touchmove', stay)
  })

  const begin = (p) => {
    const els = [...p.nav.querySelectorAll(':scope > button')].slice(1)
    const i = els.indexOf(p.el)
    if (i < 0 || els.length < 2 || els.length !== now.current.ids.length) return false
    const left = els.map((x) => x.offsetLeft), wide = els.map((x) => x.offsetWidth)
    const gap = left[1] - left[0] - wide[0]
    // where each would stand, with the one in hand at each of the places
    p.lay = els.map((_, to) => {
      const o = els.map((_x, n) => n); o.splice(to, 0, o.splice(i, 1)[0])
      const out = []
      let x = left[0]
      o.forEach((n) => { out[n] = x - left[n]; x += wide[n] + gap })
      return out
    })
    Object.assign(p, { els, i, to: i, s0: p.nav.scrollLeft, lit: els.findIndex((x) => x.classList.contains('on')) })
    p.lens = p.lit < 0 ? null : left[p.lit]
    p.nav.setAttribute('data-tpd', p.lit === i ? 'lit' : '')
    els.forEach((x) => x.setAttribute('data-tpd', x === p.el ? 'hand' : ''))
    if (p.mouse) haptic(12)
    const step = () => {
      const b = p.nav.getBoundingClientRect()
      const v = p.x < b.left + 26 ? -5 : p.x > b.right - 26 ? 5 : 0
      if (v) { const s = p.nav.scrollLeft; p.nav.scrollLeft = s + v; if (p.nav.scrollLeft !== s) put(p) }
      p.raf = requestAnimationFrame(step)
    }
    p.raf = requestAnimationFrame(step)
    return true
  }
  const place = (p, d) => {
    p.els.forEach((x, n) => { const s = x === p.el ? d : p.lay[p.to][n]; x.style.transform = s ? `translateX(${s}px)` : '' })
    if (p.lens !== null) p.nav.style.setProperty('--lx', `${p.lens + (p.lit === p.i ? d : p.lay[p.to][p.lit])}px`) // the chosen one's glass goes with it
  }
  const put = (p) => {
    const spots = p.lay.map((l) => l[p.i])
    const d = Math.max(spots[0], Math.min(spots[spots.length - 1], p.x - p.x0 + p.nav.scrollLeft - p.s0))
    let to = p.to
    spots.forEach((s, n) => { if (Math.abs(s - d) < Math.abs(spots[to] - d) - 2) to = n })
    if (to !== p.to) { p.to = to; haptic(8) }
    place(p, d)
  }

  const down = (e, id) => {
    if (!now.current.may || !id || e.button > 0 || g.current.p) return
    const p = { id, el: e.currentTarget, nav: e.currentTarget.parentElement, pid: e.pointerId, mouse: e.pointerType === 'mouse', x0: e.clientX, y0: e.clientY, x: e.clientX, held: false, els: null, lens: null }
    g.current.p = p
    p.move = (v) => {
      if (v.pointerId !== p.pid) return
      p.x = v.clientX
      if (p.els) { put(p); return }
      const far = Math.abs(p.x - p.x0) > 8
      if (p.mouse) { if (far && !begin(p)) end(p); else if (far) put(p) } else if (p.held) { if (far && begin(p)) put(p) } else if (far || Math.abs(v.clientY - p.y0) > 8) end(p)
    }
    p.up = (v) => {
      if (v.pointerId !== p.pid) return
      end(p)
      if (!p.els) { if (p.held) { g.current.at = Date.now(); setTimeout(() => now.current.edit(id), 60) } return }
      g.current.at = Date.now()
      g.current.p = p // nothing else is taken in hand until it has landed
      p.nav.setAttribute('data-tpd', '') // the glass travels the last bit too
      p.el.setAttribute('data-tpd', 'land')
      place(p, p.lay[p.to][p.i])
      p.land = setTimeout(() => {
        g.current.p = null
        const l = [...now.current.ids]
        l.splice(p.to, 0, l.splice(p.i, 1)[0])
        if (p.to !== p.i) now.current.order(l) // drawn in its new place in the same breath as the moves are taken off
        else if (p.lens !== null) p.nav.style.setProperty('--lx', `${p.lens}px`)
        p.lens = null
        clean(p)
      }, calm() ? 0 : 180)
    }
    p.off = (v) => { if (v.pointerId === p.pid) { end(p); clean(p) } }
    window.addEventListener('pointermove', p.move); window.addEventListener('pointerup', p.up); window.addEventListener('pointercancel', p.off)
    if (!p.mouse) p.t = setTimeout(() => { p.held = true; haptic(12) }, HOLD)
  }
  return {
    bar,
    press: (id) => ({
      onPointerDown: (e) => down(e, id),
      onContextMenu: (e) => {
        e.preventDefault()
        const p = g.current.p
        if (!now.current.may || !id || p?.held || p?.els) return
        if (p) end(p)
        haptic(12); g.current.at = Date.now(); now.current.edit(id)
      }
    }),
    busy: () => Date.now() - g.current.at < 400 // the click that ends a pull or a hold opens nothing
  }
}
