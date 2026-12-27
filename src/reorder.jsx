import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { haptic } from './lib.js'
import { calm } from './ui.jsx'

/* Reorder (Alex, 27 Dec 2026): Reorder in the menu of one of my last five messages, the five tremble, each is dragged as it
   is, up or down among themselves, and a tap anywhere else settles them. Another's messages never move. What is kept:
   roar_messages.ord_at (the place) and reordered (dragged, told to everyone beside the time); created_at is never touched
   (supabase/reorder.sql). Classes rdr-*, at the end of styles.css. */
export const RDR_I = <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path strokeWidth="2.4" d="M8 20V4M4.500 7.500 8 4l3.500 3.500M16 4v16M12.500 16.500 16 20l3.500-3.500" /></svg>
export const placeOf = (m) => m.ord_at || m.created_at
const rowOf = (id) => document.getElementById(`m-${id}`)
const byPlace = (a, b) => { const x = placeOf(a), y = placeOf(b); return x < y ? -1 : x > y ? 1 : a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0 }

// the messages as they stand in the chat; reo: the order in hand, not saved yet
export function inPlace(list, reo) {
  if (reo) list = list.map((m) => { const i = reo.ids.indexOf(m.id); return i < 0 ? m : { ...m, ord_at: reo.slots[i], reordered: m.reordered || reo.hands.includes(m.id) } })
  return list.some((m) => m.ord_at) ? [...list].sort(byPlace) : list
}

// my last five that may change places with m, top to bottom ([] when m is not one of them, or stands alone)
export function lastFive(msgs, shown, m, me) {
  if (m.user_id !== me || m.pending) return []
  const five = msgs.filter((x) => x.user_id === me && !x.deleted_at && !x.pending && x.kind !== 'system' && !x.only_for && !x.file?.imported && (x.channel || null) === (m.channel || null))
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).slice(-5)
  const seen = new Set(shown.map((x) => x.id))
  const l = five.filter((x) => seen.has(x.id) && !x.file?.notice && rowOf(x.id)).sort(byPlace)
  return l.length > 1 && l.some((x) => x.id === m.id) ? l : []
}

const shift = (l, i, to) => { const a = [...l]; a.splice(to, 0, a.splice(i, 1)[0]); return a }

// while reo stands: the trembling, the drag, and the tap that ends it
export function useReorder(scrollRef, reo, setReo, onEnd) {
  const now = useRef(null)
  now.current = { reo, setReo, onEnd }
  const on = !!reo
  useEffect(() => {
    const sc = scrollRef.current
    if (!on || !sc) return undefined
    const ids = now.current.reo.ids
    ids.forEach((id, n) => { const r = rowOf(id); if (r) { r.classList.add('rdr-can'); r.style.setProperty('--rdr-n', n) } })
    sc.toggleAttribute('data-rdr-calm', calm())
    let ride = null, tap = null, eat = 0
    const inHand = (t) => t?.closest?.('.rdr-can') && t.closest('.bubble, .bubble-col > .link-vid, .bubble-col > .unf-out') ? t.closest('.rdr-can') : null
    const begin = (row, e) => {
      const list = now.current.reo.ids, id = row.id.slice(2), i = list.indexOf(id)
      const all = [...sc.children].filter((c) => c.id?.startsWith('m-'))
      const nth = list.map((x) => all.indexOf(rowOf(x)))
      if (i < 0 || nth.includes(-1)) return
      const a = Math.min(...nth), els = all.slice(a, Math.max(...nth) + 1)
      els.forEach((x) => { x.classList.remove('rdr-glide'); x.style.transform = '' })
      const tops = els.map((x) => x.getBoundingClientRect().top)
      const tall = els.map((x, n) => (n + 1 < els.length ? tops[n + 1] - tops[n] : x.offsetHeight))
      const at = new Map(els.map((x, n) => [x, n]))
      // where everything would stand with the one in hand at each of the places
      const lay = list.map((_, to) => {
        const order = shift(list, i, to).map((x) => at.get(rowOf(x)))
        const mine = new Set(order)
        let k = 0, y = tops[0]
        const out = []
        els.forEach((_x, n) => { const w = mine.has(n) ? order[k++] : n; out[w] = y - tops[w]; y += tall[w] })
        return out
      })
      const me = at.get(row)
      ride = { row, els, lay, me, i, to: i, pid: e.pointerId, x: e.clientX, y0: e.clientY, y: e.clientY, s0: sc.scrollTop, raf: 0 }
      row.classList.add('rdr-ride')
      els.forEach((x) => { if (x !== row) x.classList.add('rdr-glide') })
      haptic(12)
      const under = parseFloat(getComputedStyle(sc.parentElement).getPropertyValue('--under')) || 0 // the chat runs on under its head
      const step = () => {
        if (!ride) return
        const b = sc.getBoundingClientRect()
        const v = ride.y < b.top + under + 40 ? -7 : ride.y > b.bottom - 70 ? 7 : 0
        if (v && Math.abs(ride.y - ride.y0) > 10) { const s = sc.scrollTop; sc.scrollTop = s + v; if (sc.scrollTop !== s) put() }
        ride.raf = requestAnimationFrame(step)
      }
      ride.raf = requestAnimationFrame(step)
    }
    const put = () => {
      const r = ride, spots = r.lay.map((l) => l[r.me])
      const d = Math.max(Math.min(...spots) - 14, Math.min(Math.max(...spots) + 14, r.y - r.y0 + sc.scrollTop - r.s0))
      r.row.style.transform = `translateY(${d}px)`
      let to = r.to
      spots.forEach((s, n) => { if (Math.abs(s - d) < Math.abs(spots[to] - d) - 2) to = n })
      if (to === r.to) return
      r.to = to
      haptic(8)
      r.els.forEach((x, n) => { if (x !== r.row) x.style.transform = r.lay[to][n] ? `translateY(${r.lay[to][n]}px)` : '' })
    }
    const drop = (keep) => {
      const r = ride
      if (!r) return
      ride = null
      cancelAnimationFrame(r.raf)
      const { reo: o, setReo: set } = now.current
      if (keep && r.to !== r.i && o) { set({ ...o, ids: shift(o.ids, r.i, r.to), hands: [...new Set([...o.hands, o.ids[r.i]])] }); return } // useGlide takes them home from where they are
      r.row.classList.remove('rdr-ride')
      r.els.forEach((x) => { x.classList.add('rdr-glide'); x.style.transform = '' })
    }
    const stop = (e) => { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation() }
    const down = (e) => {
      if (ride) { stop(e); return }
      const row = inHand(e.target)
      if (row) { stop(e); if (!e.button) begin(row, e); return }
      tap = { pid: e.pointerId, x: e.clientX, y: e.clientY, in: sc.contains(e.target) }
      if (tap.in) e.stopImmediatePropagation()
    }
    const move = (e) => {
      if (ride && e.pointerId === ride.pid) { stop(e); ride.y = e.clientY; put() }
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null // a scroll, not a tap
    }
    const up = (e) => {
      if (ride && e.pointerId === ride.pid) { stop(e); eat = Date.now() + 400; drop(true); return }
      if (!tap || e.pointerId !== tap.pid) return
      if (tap.in) eat = Date.now() + 400
      tap = null
      now.current.onEnd()
    }
    const off = () => { tap = null; drop(false) }
    // the chat's own touches (reply by sliding, the menu, back) and the page's scroll leave a message in hand alone
    const touch = (e) => { if (inHand(e.target)) stop(e); else if (sc.contains(e.target)) e.stopImmediatePropagation() }
    const quiet = (e) => { if (inHand(e.target) || (sc.contains(e.target) && Date.now() < eat)) stop(e) }
    const key = (e) => { if (e.key === 'Escape') { stop(e); drop(false); now.current.onEnd() } }
    const L = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', off], ['touchstart', touch], ['mousedown', quiet], ['click', quiet], ['dblclick', quiet], ['contextmenu', quiet], ['dragstart', quiet], ['keydown', key], ['blur', off]]
    const how = { capture: true, passive: false }
    L.forEach(([n, f]) => window.addEventListener(n, f, how))
    return () => {
      L.forEach(([n, f]) => window.removeEventListener(n, f, how))
      if (ride) { cancelAnimationFrame(ride.raf); ride = null }
      // the click of the very tap that ended it comes after this: it must not open a photo
      const late = (e) => { if (sc.contains(e.target)) stop(e) }
      if (Date.now() < eat) { window.addEventListener('click', late, true); setTimeout(() => window.removeEventListener('click', late, true), 400) }
      sc.removeAttribute('data-rdr-calm')
      sc.querySelectorAll('.rdr-can').forEach((r) => { r.classList.remove('rdr-can', 'rdr-ride'); r.style.removeProperty('--rdr-n'); r.classList.add('rdr-set'); setTimeout(() => r.classList.remove('rdr-set'), 320) })
      haptic(8)
    }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
}

// messages that change places glide there, on every device: measured just before the change is drawn, then taken home
export function useGlide(shown) {
  const was = useRef({ sig: null, ids: [] })
  const sig = useMemo(() => shown.filter((m) => m.ord_at).map((m) => `${m.id}${m.ord_at}`).join(), [shown])
  const from = useRef(null)
  if (was.current.sig !== null && was.current.sig !== sig && !from.current) {
    const now = shown.map((m) => m.id), old = was.current.ids, has = new Set(now), had = new Set(old)
    const a = old.filter((x) => has.has(x)), b = now.filter((x) => had.has(x))
    let i = 0, j = a.length - 1
    while (i <= j && a[i] === b[i]) i++
    while (j > i && a[j] === b[j]) j--
    if (i < j) from.current = a.slice(i, j + 1).map((id) => [id, rowOf(id)?.getBoundingClientRect().top]).filter((x) => x[1] !== undefined)
  }
  useLayoutEffect(() => {
    was.current = { sig, ids: shown.map((m) => m.id) }
    const l = from.current
    from.current = null
    if (!l) return
    const still = calm()
    const rows = l.map(([id, top]) => [rowOf(id), top]).filter(([r]) => r)
    rows.forEach(([r]) => { r.classList.remove('rdr-glide', 'rdr-ride'); r.style.transform = '' })
    if (still) return
    const go = rows.map(([r, top]) => [r, top - r.getBoundingClientRect().top]).filter(([, d]) => Math.abs(d) > 1 && Math.abs(d) < 3000)
    go.forEach(([r, d]) => { r.style.transform = `translateY(${d}px)` })
    if (go.length) void go[0][0].offsetHeight
    go.forEach(([r]) => { r.classList.add('rdr-glide'); r.style.transform = '' })
    const t = setTimeout(() => go.forEach(([r]) => { if (!r.style.transform) r.classList.remove('rdr-glide') }), 340)
    return () => clearTimeout(t)
  }, [shown, sig])
}
