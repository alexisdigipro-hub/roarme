/* Our own emoji in the words of a message (Alex, 27 Dec 2026: "the emojis, and the ones we have made"; sample
   https://claude.ai/artifact/LipZcJvuatQWVJjDZMQyKr). They are the thirty pictures of the reactions, in every pack (rx.jsx).
   In the message each is the plain emoji with one sign after it that nobody sees, which says the pack: so drafts, edits,
   scheduled, forwarded and encrypted messages carry them with nothing more, and an app without them, a notification or
   another program shows the ordinary emoji. Unlike the reactions, everyone sees the pack the writer chose. */
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react'
import { REACTIONS } from './prefs.js'
import { rxLive, rxMoves, rxOwn, rxPic } from './rx.jsx'

// a pack keeps its sign for ever, messages already sent stand on it; a new pack takes a free one (all of them unseen by Unicode)
const SIGN = { puffy: '\u2063', chrome: '\u2064', graffiti: '\u2061', tattoo: '\u2062', punk: '\u206a', bling: '\u206b', lava: '\u206c', rag: '\u206d', scrap: '\u206e', slime: '\u206f' }
const PACK = Object.fromEntries(Object.entries(SIGN).map(([k, c]) => [c, k]))
const ANY = /[\u2061-\u2064\u206a-\u206f]/
const RX = new RegExp(`((?:${REACTIONS.join('|')})[\u2061-\u2064\u206a-\u206f])`, 'u')
export const ourWord = (e, pack) => e + SIGN[pack]
export const hasOurs = (s) => ANY.test(s || '') && RX.test(s)
export const oursCount = (s) => (ANY.test(s || '') ? Math.floor(String(s).split(RX).length / 2) : 0)
const parts = (s) => String(s).split(RX)
export const packOfSign = (c) => PACK[c]
// the pack of the last one of ours in the words, or null
export const packIn = (s) => { const l = hasOurs(s) ? parts(s) : []; return l.length > 1 ? PACK[l[l.length - 2].slice(-1)] : null }

/* one of them in a message: the size of a letter; alone in it, big. Its drawing moves all the time while it is in sight
   (rxLive), and a big one leaps when it is tapped; a pack without films yet leaps as it comes too. */
function One({ w }) {
  const ref = useRef(null), e = w.slice(0, -1), p = PACK[w.slice(-1)]
  useEffect(() => {
    const el = ref.current
    if (!rxMoves(p) && el.closest('.msg.fresh .big-emoji')) rxOwn(el, e, 250)
    return el.closest('.msg') ? rxLive(el, e, p) : undefined
  }, [e, p])
  return <img ref={ref} className="rme" src={rxPic(e, p)} alt={w} draggable="false" onClick={(ev) => { if (ev.currentTarget.closest('.big-emoji') && Date.now() - (window.roarHeldAt || 0) > 800) rxOwn(ev.currentTarget, e) }} />
}
/* words with ours drawn; rest() does the others */
export function drawOurs(s, rest = (t) => t) {
  if (typeof s !== 'string' || !ANY.test(s)) return rest(s)
  const l = parts(s)
  return l.length < 2 ? rest(s) : l.flatMap((p, i) => (!p ? [] : i % 2 ? [<One key={`o${i}`} w={p} />] : [<Fragment key={`t${i}`}>{rest(p)}</Fragment>]))
}

/* what is left after a letter was typed or deleted: one Backspace takes the whole of one, never only its unseen sign, and
   a sign that lost its emoji goes. Gives { t, at } when something had to change, at = where the caret goes. */
export function cleanOurs(prev, next, caret) {
  if (!ANY.test(prev) && !ANY.test(next)) return null
  let t = next, at = caret
  // the arrows can leave the caret between one of ours and its sign: what is typed there goes after both
  const from = caret - (next.length - prev.length)
  if (from > 0 && from < caret && ANY.test(next[caret] || '') && REACTIONS.some((x) => next.slice(0, from).endsWith(x))) {
    t = next.slice(0, from) + next[caret] + next.slice(from, caret) + next.slice(caret + 1); at = caret + 1
  }
  if (prev.length === next.length + 1) {
    let i = 0
    while (i < next.length && prev[i] === next[i]) i++
    const e = ANY.test(prev[i]) && REACTIONS.find((x) => prev.slice(0, i).endsWith(x))
    if (e) { t = next.slice(0, i - e.length) + next.slice(i); at = i - e.length }
  }
  let out = ''
  for (let i = 0; i < t.length; i++) {
    if (ANY.test(t[i]) && !REACTIONS.some((x) => out.endsWith(x))) { if (i < at) at--; continue }
    out += t[i]
  }
  return out === next ? null : { t: out, at }
}
/* where something new goes in: never between one of ours and its sign */
export const besideOurs = (s, at) => (ANY.test(s[at] || '') ? at + 1 : at)

/* a writing box holds only letters, so while there are ours in it the box's own words turn clear and the same words are
   drawn over them, letter for letter, with the pictures in place. box: the textarea's ref. */
export function OursOver({ box, text }) {
  const on = hasOurs(text), me = useRef(null)
  useLayoutEffect(() => {
    const el = box.current, o = me.current
    if (!on || !el || !o) return undefined
    el.classList.add('rme-on')
    const lay = () => {
      const c = getComputedStyle(el)
      for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign']) o.style[k] = c[k]
      o.style.left = `${el.offsetLeft + el.clientLeft}px`; o.style.top = `${el.offsetTop + el.clientTop}px`
      o.style.width = `${el.clientWidth}px`; o.style.height = `${el.clientHeight}px`
      o.scrollTop = el.scrollTop
    }
    const roll = () => { o.scrollTop = el.scrollTop }
    lay()
    const ro = new ResizeObserver(lay)
    ro.observe(el); el.addEventListener('scroll', roll)
    return () => { ro.disconnect(); el.removeEventListener('scroll', roll); el.classList.remove('rme-on') }
  }, [on, box])
  useLayoutEffect(() => { if (on && me.current && box.current) { me.current.style.textAlign = getComputedStyle(box.current).textAlign; me.current.style.paddingRight = getComputedStyle(box.current).paddingRight; me.current.scrollTop = box.current.scrollTop } })
  if (!on) return null
  return (
    <span ref={me} className="rme-over" data-raw="" aria-hidden="true">{parts(text).map((p, i) => (i % 2 ? <span key={i} className="rme-in"><i>{p}</i><img src={rxPic(p.slice(0, -1), PACK[p.slice(-1)])} alt="" draggable="false" /></span> : p))}{'\n'}</span>
  )
}
