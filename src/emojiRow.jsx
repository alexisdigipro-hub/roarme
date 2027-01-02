/* Ours over the writing box (Alex, 2 Jan 2027, on Telegram's: "when you tap the ordinary emoji it brings up its own ones on
   that"; "one row", 61 of https://claude.ai/artifact/DSHdEFXgb3RfQVPjH6TqnJ). With an ordinary emoji right before the caret,
   the same one in our ten packs stands in a row over the box, its tip on the emoji; the one tapped takes its place. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { calm } from './ui.jsx'
import { haptic } from './lib.js'
import { REACTIONS } from './prefs.js'
import { PACKS, rxPic, rxPlay } from './rx.jsx'
import { ourWord, packIn, packOfSign } from './ours.jsx'

// the ones we have not drawn bring the closest we have; what is in neither brings nothing
const NEAR = {
  '❤️': '♥️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 💕 💞 💓 💗 💖 💝 💘 ❤️‍🔥', '👍': '🤝 🤙', '😂': '😀 😃 😄 😁 😆 😅 🤣 😸 😹', '🔥': '🌶️', '👏': '🙌', '🧨': '💣 💥',
  '😍': '🤩 😻', '🥰': '😊 ☺️ 🤗 🫶', '😘': '😗 😙 😚 💋 😽', '😮': '😯 😲 😳 😱 🙀', '😢': '🥺 😔 😞 😟 🙁 ☹️ 🥲 😿', '😭': '😩 😫', '🙏': '🙇', '👌': '🤌 🆗', '💪': '🦾 🏋️',
  '🎉': '🎊 🎈', '💯': '🎯', '😎': '🕶️ 😏', '🤔': '🧐 🤨', '😡': '😠 😤 🤬 👿', '🥳': '🎂', '👀': '👁️', '🎥': '🎬 📽️ 📹 🎞️', '🤯': '😵 😵‍💫', '💀': '☠️', '✅': '✔️ ☑️', '👑': '🤴 👸 🫅', '🦁': '🐯',
}
const bare = (e) => e.replace(/[\ufe0f\u{1f3fb}-\u{1f3ff}]/gu, '') // a skin colour changes nothing
const OURS = new Map([...Object.entries(NEAR).flatMap(([k, l]) => l.split(' ').map((e) => [bare(e), k])), ...REACTIONS.map((e) => [bare(e), e])])
const cut = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null

/* the ordinary emoji that ends at `at`: { e: ours, from, to }, or null. One of ours ends in its unseen sign, so it is none. */
export function emojiAt(text, at) {
  if (!cut || !text || !at) return null
  const g = [...cut.segment(text.slice(Math.max(0, at - 24), at))].pop()?.segment, e = g && OURS.get(bare(g))
  return e ? { e, from: at - g.length, to: at } : null
}

/* One of ours chosen, the whole message goes to its pack (Alex, 2 Jan 2027: "from the moment I choose one of ours they should
   all become the same; if I delete them all, they are ordinary again, as they were"). Nothing is kept for it: the words
   themselves say it, while there is one of ours in them. Only what we have drawn changes; a close one stays as typed, unless
   it is the very one that was chosen for (`near`, a Set of them). */
export function allTo(text, pack, near, signs = true) {
  if (!cut || !text || !pack) return text
  const l = [...cut.segment(text)].map((x) => x.segment)
  return l.map((g, i) => {
    if (packOfSign(g)) return signs && i && OURS.has(bare(l[i - 1])) ? ourWord('', pack) : g
    const e = packOfSign(l[i + 1]) ? null : OURS.get(bare(g))
    return e && (bare(e) === bare(g) || near?.has(bare(g))) ? ourWord(e, pack) : g
  }).join('')
}
export const nearOf = (text, hit) => { const g = bare(text.slice(hit.from, hit.to)); return g === bare(hit.e) ? null : g }
/* what was just typed, while there is one of ours before it in the message: { t, at } when it changed, at = the caret */
export function typedTo(prev, next, at, near) {
  const pack = packIn(prev)
  if (!pack || at == null || !packIn(next)) return null
  const rest = next.length - at
  let a = 0
  while (a < at && a < prev.length - rest && prev[a] === next[a]) a++
  if (/[\udc00-\udfff]/.test(next[a] || '')) a-- // never half an emoji
  const old = next.slice(Math.max(0, a), at), now = allTo(old, pack, near, false)
  return now === old ? null : { t: next.slice(0, Math.max(0, a)) + now + next.slice(at), at: Math.max(0, a) + now.length }
}

// where the emoji is drawn in the box: the same words in the same letters, out of sight
const LIKE = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign']
function middleOf(el, text, hit) {
  const c = getComputedStyle(el), d = document.createElement('div'), s = document.createElement('span')
  for (const k of LIKE) d.style[k] = c[k]
  Object.assign(d.style, { position: 'absolute', visibility: 'hidden', boxSizing: 'border-box', width: `${el.clientWidth}px`, left: 0, top: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' })
  s.textContent = text.slice(hit.from, hit.to)
  d.append(text.slice(0, hit.from), s, text.slice(hit.to))
  el.parentElement.append(d)
  const x = s.getBoundingClientRect().left - d.getBoundingClientRect().left + s.offsetWidth / 2
  d.remove()
  return el.getBoundingClientRect().left + el.clientLeft + x
}

export function EmojiRow({ box, text, hit, high, onPick }) {
  const me = useRef(null), row = useRef(null), { e, from } = hit
  useLayoutEffect(() => {
    const lay = () => {
      const el = box.current, o = me.current
      if (!el || !o) return
      const b = o.offsetParent.getBoundingClientRect(), c = el.closest('.compose').getBoundingClientRect(), all = row.current.scrollWidth
      // as wide as the whole line on a phone or in a narrow window, else only as wide as the ten
      const small = b.width < all, lo = small ? c.left : b.left, room = small ? c.width : b.width, w = Math.min(all, room), x = middleOf(el, text, hit)
      const left = Math.max(lo, Math.min(lo + room - w, x - w / 2))
      o.style.width = `${w}px`; o.style.left = `${left - b.left}px`
      o.style.setProperty('--tip', `${Math.max(26, Math.min(w - 26, x - left))}px`)
    }
    lay()
    const ro = new ResizeObserver(lay)
    ro.observe(box.current.closest('.compose'))
    return () => ro.disconnect()
  }, [box, text, from, e]) // eslint-disable-line react-hooks/exhaustive-deps
  // each plays once as it comes in sight; not at once, so what is typed past brings no films
  useEffect(() => {
    row.current.scrollLeft = 0
    if (calm() || typeof IntersectionObserver === 'undefined') return undefined
    let eye = null
    const t = setTimeout(() => {
      eye = new IntersectionObserver((l) => l.filter((x) => x.isIntersecting).forEach((x, i) => { eye.unobserve(x.target); const p = x.target.dataset.p; rxPlay(x.target.firstChild, e, i * 50, p) }), { root: row.current, threshold: 0.5 })
      row.current?.querySelectorAll('button').forEach((x) => eye.observe(x))
    }, 300)
    return () => { clearTimeout(t); eye?.disconnect() }
  }, [e])
  return (
    <span className={`esg${high ? ' esg-high' : ''}`} ref={me} role="toolbar" aria-label="RoarMoji" onMouseDown={(ev) => ev.preventDefault()}>
      <span className="esg-in" ref={row} key={e} onWheel={(ev) => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) ev.currentTarget.scrollLeft += ev.deltaY }}>
        {PACKS.map(([p, name]) => <button key={p} type="button" data-p={p} title={name} aria-label={`${e} ${name}`} onClick={() => { haptic(6); onPick(ourWord(e, p), hit) }}><img className="rxp" src={rxPic(e, p)} alt="" draggable="false" /></button>)}
      </span>
    </span>
  )
}
