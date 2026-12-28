/* The window's other two tabs (gifPick.jsx): the ordinary emoji, and our own, in every pack.
   The list and its words are Unicode's own (CLDR 49, emojibase's order), up to Emoji 15.1, which every phone we run on
   draws: assets/emoji/all.json in nine groups, and one file of words for each language, fetched at the first search. */
import { memo, useEffect, useRef, useState } from 'react'
import { haptic } from './lib.js'
import { REACTIONS, getPrefs, setPrefs } from './prefs.js'
import { lang } from './i18n.js'
import { PACKS, rxPic } from './rx.jsx'
import { rxGrid } from './rxGrid.js'
import { ourWord } from './ours.jsx'
import ALL from './assets/emoji/all.json'

const GROUPS = ['Smileys', 'People', 'Animals', 'Food', 'Travel', 'Activities', 'Objects', 'Symbols', 'Flags']
const KEPT = 'roarme-emoji' // the last ones picked, on the device
const FIRST = ['😂', '❤️', '🔥', '👏', '😍', '🎬', '🙏', '😎']
const recents = () => { try { const l = JSON.parse(localStorage.getItem(KEPT)); return Array.isArray(l) && l.length ? l : FIRST } catch { return FIRST } }
const keep = (e) => { try { localStorage.setItem(KEPT, JSON.stringify([e, ...recents().filter((x) => x !== e)].slice(0, 24))) } catch { /* private window */ } }
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/ς/g, 'σ').trim()

const WORDS = { en: () => import('./assets/emoji/en.json'), el: () => import('./assets/emoji/el.json'), ru: () => import('./assets/emoji/ru.json'), de: () => import('./assets/emoji/de.json') }
let words = null
const theWords = () => { words ||= Promise.all([...new Set(['en', lang(), 'el'])].map((k) => WORDS[k]().then((m) => m.default))); words.catch(() => { words = null }); return words }
const FLAT = ALL.flat()
const find = (packs, q) => {
  const asked = plain(q).split(/\s+/), out = []
  FLAT.forEach((e, i) => { const l = packs.flatMap((p) => p[i].split(' ')); if (asked.every((a) => l.some((w) => w.startsWith(a)))) out.push([e, asked.every((a) => l.includes(a)) ? 0 : 1]) })
  return out.sort((a, b) => a[1] - b[1]).map(([e]) => e)
}

const Cells = memo(function Cells({ list }) { return <div className="emo-g" data-raw="">{list.map((e) => <button key={e} type="button" data-e={e}>{e}</button>)}</div> })

export function EmojiTab({ q, body, jump, onAt, onPick }) {
  const [rec] = useState(recents) // as it was when opened: nothing moves under the finger
  const [all, setAll] = useState(false) // the first two groups at once, the rest right after
  const [got, setGot] = useState(null)
  const asked = q.trim()
  useEffect(() => { const t = setTimeout(() => setAll(true), 80); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (!asked) { setGot(null); return undefined }
    let alive = true
    theWords().then((p) => { if (alive) setGot(find(p, asked)) }, () => { if (alive) setGot([]) })
    return () => { alive = false }
  }, [asked])
  const box = useRef(null)
  useEffect(() => {
    if (!jump) return
    const s = box.current?.querySelector(`[data-s="${jump.to}"]`), b = body.current
    if (s && b) b.scrollTop += s.getBoundingClientRect().top - b.getBoundingClientRect().top
  }, [jump, body, all])
  // the group on top lights its chip
  useEffect(() => {
    const b = body.current
    if (!b || asked) return undefined
    let raf = 0
    const see = () => { raf = 0; const y = b.getBoundingClientRect().top + 24; let at = 'Recent'; box.current?.querySelectorAll('[data-s]').forEach((s) => { if (s.getBoundingClientRect().top <= y) at = s.dataset.s }); onAt(at) }
    const on = () => { raf ||= requestAnimationFrame(see) }
    b.addEventListener('scroll', on, { passive: true })
    return () => { b.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [body, asked, onAt])
  const tap = (ev) => { const e = ev.target.closest('[data-e]')?.dataset.e; if (e) { haptic(6); keep(e); onPick(e) } }
  if (asked) return !got ? null : got.length ? <div onClick={tap}><Cells list={got} /></div> : <div className="gfx-none"><p>No emoji found</p></div>
  return (
    <div ref={box} onClick={tap}>
      <section data-s="Recent"><p className="emo-h">Recent</p><Cells list={rec} /></section>
      {ALL.slice(0, all ? undefined : 1).map((l, i) => <section key={GROUPS[i]} data-s={GROUPS[i]}><p className="emo-h">{GROUPS[i]}</p><Cells list={l} /></section>)}
    </div>
  )
}
export const EMO_CHIPS = ['Recent', ...GROUPS]

/* ours: thirty in each pack; the pack last looked at opens next time (one's reactions keep their own) */
export const PACK_CHIPS = PACKS.map(([, l]) => l)
export const packAt = () => { const p = getPrefs(); return PACKS.some(([k]) => k === p.emoPack) ? p.emoPack : PACKS.some(([k]) => k === p.rxPack) ? p.rxPack : PACKS[0][0] }
export const packSet = (l) => { const k = PACKS.find(([, x]) => x === l)?.[0]; if (k) setPrefs({ emoPack: k }); return k }
export const packName = (k) => PACKS.find(([x]) => x === k)?.[1]
// each one moves as it will in a message (Alex, 27 Dec 2026), all of them drawn on the one canvas over them (rxGrid.js)
export function OursTab({ pack, onPick }) {
  const box = useRef(null)
  useEffect(() => rxGrid(box.current, REACTIONS, pack), [pack])
  return (
    <div ref={box} className="emo-r" key={pack}>
      {REACTIONS.map((e) => <button key={e} type="button" aria-label={e} onClick={() => { haptic(6); onPick(ourWord(e, pack)) }}><img src={rxPic(e, pack)} alt="" draggable="false" /></button>)}
      <canvas aria-hidden="true" />
    </div>
  )
}
