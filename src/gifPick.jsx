/* The window emoji and GIFs are picked from (Alex, 27 Dec 2026: https://claude.ai/artifact/5b5fg5QJTYrrVrS7ccokig, version 2,
   then https://claude.ai/artifact/LipZcJvuatQWVJjDZMQyKr): search on top, a row of chips, and RoarMoji | Emoji | GIFs at the
   foot (the first two are emojiPick.jsx). My GIFs is the first chip of GIFs, a grid of its own. On a phone it stands where the
   keyboard does, grows with a slide up (gfxGrow.js) and stays open for another; on a computer it is a small window over its button and closes once one is sent.

   Every question goes straight from the device to KLIPY (their rule), with the key roar-gif hands to someone signed in;
   nothing about the person goes with it. KLIPY's GIFs stand alone in their grid, in their order. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { haptic, supabase } from './lib.js'
import { I, calm, svg } from './ui.jsx'
import { sure } from './sure.jsx'
import { EMO_CHIPS, EmojiTab, OursTab, PACK_CHIPS, packAt, packName, packSet } from './emojiPick.jsx'
import { gfxGrow } from './gfxGrow.js'
import { dropMyGif, myGifs, myGifsNow, quiet, useInView } from './gif.jsx'

const API = 'https://api.klipy.com/api/v1'
const KEPT = 'roarme-gifs' // the last ones sent, on the device
const CHIPS = [['My GIFs'], ['Recent'], ['Trending', ''], ['LOL', 'lol'], ['Love', 'love'], ['Yes', 'yes'], ['No', 'no'], ['Wow', 'wow'], ['Sad', 'sad'], ['Party', 'party'], ['Thanks', 'thank you']]
const PLUS = svg(<path strokeWidth="2.4" d="M12 5v14M5 12h14" />, 22)

/* ---------- asking KLIPY ---------- */
let key = null
const theKey = () => {
  key ||= supabase.functions.invoke('roar-gif', { body: {} }).then(({ data, error }) => { if (error || !data?.key) throw new Error('no key'); return data.key })
  key.catch(() => { key = null })
  return key
}
const slim = (x) => {
  const f = x?.file || {}
  const at = (k, t) => (f[k]?.[t]?.url ? f[k][t] : null)
  const big = [at('hd', 'webp'), at('md', 'webp')].filter(Boolean).sort((a, b) => (a.size || 0) - (b.size || 0))[0] || at('hd', 'gif') || at('md', 'gif')
  const small = at('sm', 'webp') || at('sm', 'gif') || big
  if (!big) return null
  return { id: x.slug || String(x.id), t: String(x.title || '').slice(0, 120), u: big.url, p: small.url, s: (at('md', 'jpg') || at('sm', 'jpg') || at('hd', 'jpg'))?.url || '', w: big.width, h: big.height }
}
const answers = new Map() // "words|page" -> { list, more }, for this visit
async function ask(q, page) {
  const at = `${q}|${page}`
  if (answers.has(at)) return answers.get(at)
  const go = async (again) => {
    const u = new URL(`${API}/${encodeURIComponent(await theKey())}/gifs/${q ? 'search' : 'trending'}`)
    u.search = new URLSearchParams({ ...(q ? { q } : {}), page, per_page: 24, content_filter: 'high', format_filter: 'webp,gif,jpg' })
    const r = await fetch(u, { referrerPolicy: 'no-referrer' })
    if (again && (r.status === 401 || r.status === 404)) { key = null; return go(false) } // the key was changed meanwhile
    const d = await r.json()
    if (!r.ok || !d?.result) throw new Error(`KLIPY ${r.status}`)
    return { list: (d.data?.data || []).map(slim).filter(Boolean), more: !!d.data?.has_next }
  }
  const got = await go(true)
  if (answers.size > 60) answers.clear()
  answers.set(at, got)
  return got
}
const recents = () => { try { const l = JSON.parse(localStorage.getItem(KEPT)); return Array.isArray(l) ? l : [] } catch { return [] } }
const keep = (g) => { try { localStorage.setItem(KEPT, JSON.stringify([g, ...recents().filter((x) => x.id !== g.id)].slice(0, 30))) } catch { /* private window */ } }

const WIDE = () => window.innerWidth > 760

// under its button and in the middle of the window that holds it, where there is more room below than above (status.jsx)
const belowOf = (r) => {
  const room = window.innerHeight - r.bottom - 26, height = Math.min(460, Math.max(320, room))
  return { left: Math.max(10, (window.innerWidth - 400) / 2), top: room < 320 ? window.innerHeight - 336 : r.bottom + 10, height, transformOrigin: '50% 0' }
}

let lastTab = 'emoji' // it opens where it was left

export default function GifPick({ me, btn, under = false, gifs = true, ours = true, onEmoji, onGif, onMine, onMake, onClose, onError }) {
  const [desk] = useState(WIDE)
  const [tabNow, setTab] = useState(lastTab)
  const tab = (tabNow === 'gifs' && !gifs) || (tabNow === 'roar' && !ours) ? 'emoji' : tabNow
  useEffect(() => { lastTab = tab }, [tab])
  const [emoAt, setEmoAt] = useState('Recent')
  const [jump, setJump] = useState(null)
  const [pack, setPack] = useState(packAt)
  const [chip, setChip] = useState('Trending')
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  const [rec, setRec] = useState(recents)
  const [got, setGot] = useState({ at: null, list: [], more: false, page: 0 }) // at: the words it answers
  const [bad, setBad] = useState(false)
  const box = useRef(null)
  const body = useRef(null)
  const back = useRef(null) // what lies under the writing box while the window is big
  const size = useRef(null)
  const asking = useRef('')
  const mine = tab === 'gifs' && !typed.trim() && chip === 'My GIFs'
  const want = tab !== 'gifs' || mine ? null : q || (CHIPS.find(([k]) => k === chip)?.[1] ?? null) // null: the recent ones, or not asked

  // typed words wait for a pause: each question counts in KLIPY's limit
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), typed.trim() ? (tab === 'gifs' ? 400 : 120) : 0); return () => clearTimeout(t) }, [typed, tab])
  const load = useCallback(async (w, page) => {
    const id = `${w}|${page}`
    if (asking.current === id) return
    asking.current = id
    setBad(false)
    try {
      const r = await ask(w, page)
      if (asking.current !== id) return
      setGot((g) => { const old = page > 1 && g.at === w ? g.list : [], have = new Set(old.map((x) => x.id)); return { at: w, page, more: r.more, list: [...old, ...r.list.filter((x) => !have.has(x.id) && have.add(x.id))] } })
    } catch { if (asking.current === id) setBad(true) }
    if (asking.current === id) asking.current = ''
  }, [])
  useEffect(() => { if (body.current) body.current.scrollTop = 0; if (want === null) { asking.current = ''; setBad(false) } else load(want, 1) }, [want, load])
  const onScroll = (e) => { const b = e.currentTarget; if (tab === 'gifs' && want !== null && got.at === want && got.more && !bad && b.scrollHeight - b.scrollTop - b.clientHeight < 500) load(want, got.page + 1) }

  // on a phone it takes the keyboard's place; the chat keeps its last message in sight, as when the keyboard moves
  useLayoutEffect(() => {
    const foot = box.current?.parentElement
    if (desk || !foot?.classList.contains('compose-wrap')) return undefined
    foot.style.setProperty('--gfx-x', getComputedStyle(foot).paddingLeft)
    foot.classList.add('gfx-on')
    window.dispatchEvent(new Event('roarme-kb-move'))
    size.current = gfxGrow(box.current, foot, body.current, back.current)
    return () => { size.current.off(); size.current = null; foot.classList.remove('gfx-on'); foot.style.removeProperty('--gfx-x'); window.dispatchEvent(new Event('roarme-kb-move')) }
  }, [desk])
  const [spot] = useState(() => { const r = desk && btn.current?.getBoundingClientRect(); return r ? under ? belowOf(r) : { right: Math.max(10, window.innerWidth - r.right - 100), bottom: window.innerHeight - r.top + 16, height: Math.min(460, r.top - 30) } : undefined })
  const shut = useRef(onClose)
  shut.current = onClose
  useEffect(() => {
    const down = (e) => { if (!box.current?.contains(e.target) && !btn.current?.contains(e.target) && !e.target.closest?.('.sure-back, .phx') && (desk || !e.target.closest?.('.compose-wrap'))) shut.current() }
    const wide = window.innerWidth
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('.sure-back')) { e.stopPropagation(); shut.current() } }
    // a swipe through the chat behind it is not a wish to close it, a tap there is
    document.addEventListener(desk ? 'pointerdown' : 'click', down, true) // before the button it was on may leave the page (Send)
    document.addEventListener('keydown', esc, true)
    window.addEventListener('resize', bye)
    function bye() { if (window.innerWidth !== wide) shut.current() }
    return () => { document.removeEventListener(desk ? 'pointerdown' : 'click', down, true); document.removeEventListener('keydown', esc, true); window.removeEventListener('resize', bye) }
  }, [desk, btn])

  const send = (g) => { haptic(8); keep(g); setRec(recents()); onGif(g); if (desk) onClose(); else size.current?.shrink() }
  // the row of chips: groups of emoji, packs of ours, feelings
  const ask_ = tab === 'gifs' ? 'Search KLIPY' : 'Search'
  const chips = tab === 'emoji' ? EMO_CHIPS : tab === 'roar' ? PACK_CHIPS : CHIPS.map(([k]) => k).filter((k) => k !== 'Recent' || rec.length > 0)
  const lit = tab === 'roar' ? packName(pack) : typed.trim() ? '' : tab === 'emoji' ? emoAt : chip
  const tapChip = (k) => {
    haptic(6)
    if (tab === 'roar') { setPack(packSet(k) || pack); return }
    setTyped(''); setQ('')
    if (tab === 'gifs') setChip(k); else { setEmoAt(k); setJump({ to: k }) }
  }
  const row = useRef(null)
  useEffect(() => { const r = row.current, b = r?.querySelector('.on'); if (b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' }) }, [lit, tab])
  const list = want === null ? rec : got.at === want ? got.list : null
  const panel = (
    <div ref={box} className={`gfx ${desk ? 'gfx-pop' : 'gfx-kb'}`} style={spot} role="dialog" aria-label="Emoji and GIFs">
        {tab !== 'roar' && <label className="search">{I.search}<input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={ask_} aria-label={ask_} enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} autoFocus={desk} onKeyDown={(e) => { if (e.key === 'Enter') { setQ(typed.trim()); e.currentTarget.blur() } }} />{typed && <button type="button" className="gfx-x" onClick={() => setTyped('')} aria-label="Clear" title="Clear">{I.x}</button>}</label>}
        <div className="gfx-chips" ref={row}>{chips.map((k) => <button key={k} type="button" className={k === lit ? 'on' : ''} aria-pressed={k === lit} onClick={() => tapChip(k)}>{k}</button>)}</div>
      <div ref={body} className="gfx-body" onScroll={onScroll}>
        {tab === 'emoji' ? <EmojiTab q={q} body={body} jump={jump} onAt={setEmoAt} onPick={onEmoji} />
          : tab === 'roar' ? <OursTab pack={pack} onPick={onEmoji} />
          : mine ? <Mine me={me} onPick={(x) => { haptic(8); onMine(x); if (desk) onClose(); else size.current?.shrink() }} onMake={onMake} onError={onError} />
          : bad && !list?.length ? <div className="gfx-none"><p>GIFs did not load.</p><button type="button" className="pill-btn" onClick={() => load(want, 1)}>Try Again</button></div>
            : !list ? <Grid cols={desk ? 3 : 2} list={GHOSTS} />
              : list.length ? <Grid cols={desk ? 3 : 2} list={list} onPick={send} />
                : <div className="gfx-none"><p>No GIFs found</p></div>}
      </div>
      <Seg tab={tab} gifs={gifs} ours={ours} setTab={(t) => { if (t === tab) return; setTab(t); setTyped(''); setQ(''); setEmoAt('Recent'); haptic(6); if (body.current) body.current.scrollTop = 0 }} />
    </div>
  )
  return desk ? createPortal(panel, document.body) : <><i ref={back} className="gfx-back" aria-hidden="true" />{panel}</>
}

// each goes to the shorter column; one more page never moves what is there
const GHOSTS = [1.3, 1, 0.8, 1.5, 1.2, 1, 0.9, 1.4, 1.1].map((r, i) => ({ id: `w${i}`, w: r * 100, h: 100 }))
function Grid({ cols, list, onPick }) {
  const rows = useMemo(() => {
    const c = Array.from({ length: cols }, () => ({ h: 0, l: [] }))
    for (const g of list) { const t = c.reduce((a, b) => (b.h < a.h - 0.01 ? b : a)); t.h += g.h / g.w || 1; t.l.push(g) }
    return c
  }, [cols, list])
  return (
    <div className="gfx-grid">{rows.map((c, i) => (
      <span key={i}>{c.l.map((g) => (g.p
        ? <button key={g.id} type="button" className="gfx-t" style={{ aspectRatio: `${g.w} / ${g.h}` }} aria-label={g.t ? `GIF: ${g.t}` : 'GIF'} onClick={() => onPick(g)}><img src={g.p} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer" /></button>
        : <i key={g.id} className="gfx-t" style={{ aspectRatio: `${g.w} / ${g.h}` }} />))}</span>
    ))}</div>
  )
}

function Seg({ tab, gifs, ours, setTab }) {
  const ref = useRef(null)
  const [at, setAt] = useState(null)
  useLayoutEffect(() => { const b = ref.current?.querySelector('.on'); if (b) setAt({ width: b.offsetWidth, transform: `translateX(${b.offsetLeft}px)` }) }, [tab, gifs, ours])
  return (
    <nav className="gfx-seg" ref={ref}>
      {at && <i style={at} />}
      {[...(ours ? [['roar', 'RoarMoji']] : []), ['emoji', 'Emoji'], ...(gifs ? [['gifs', 'GIFs']] : [])].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
    </nav>
  )
}

/* one's own: a + that makes a new one from a video, then each; held (or right-clicked), it can be deleted */
function Mine({ me, onPick, onMake, onError }) {
  const [list, setList] = useState(() => myGifsNow(me.id))
  const [bad, setBad] = useState(false)
  const pick = useRef(null)
  useEffect(() => {
    let alive = true
    const run = () => myGifs(me.id).then((l) => { if (alive) { setList(l); setBad(false) } }, () => { if (alive) setBad(true) })
    run()
    window.addEventListener('roarme-my-gifs', run)
    return () => { alive = false; window.removeEventListener('roarme-my-gifs', run) }
  }, [me.id])
  const del = async (x) => {
    if (!(await sure('Delete this GIF from My GIFs?'))) return
    try { await dropMyGif(x) } catch { onError('That did not work. Try again.') }
  }
  return (
    <>
      <div className="gfx-mine">
        <button type="button" className="gfx-t gfx-new" onClick={() => pick.current?.click()} aria-label="New GIF" title="New GIF"><i>{PLUS}</i></button>
        {(list || []).map((x) => <MineTile key={x.path} x={x} onPick={onPick} onDel={del} />)}
      </div>
      {list && !list.length && !bad && <p className="gfx-hint">Pick a small video and make it a GIF.</p>}
      {bad && !list && <p className="gfx-hint">Your GIFs did not load.</p>}
      <input ref={pick} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onMake(f) }} />
    </>
  )
}
function MineTile({ x, onPick, onDel }) {
  const v = useRef(null)
  const hold = useRef(null)
  const held = useRef(false)
  const off = () => clearTimeout(hold.current)
  useInView(v, true)
  useEffect(() => off, [])
  return (
    <button type="button" className="gfx-t" aria-label="My GIF" title="Hold to delete"
      onPointerDown={(e) => { held.current = false; off(); const { clientX: a, clientY: b, pointerType } = e; hold.current = pointerType === 'mouse' ? 0 : setTimeout(() => { held.current = true; haptic(12); onDel(x) }, 480); e.currentTarget.dataset.at = `${a},${b}` }}
      onPointerMove={(e) => { const [a, b] = (e.currentTarget.dataset.at || '0,0').split(','); if (Math.hypot(e.clientX - a, e.clientY - b) > 10) off() }}
      onPointerUp={off} onPointerCancel={off} onPointerLeave={off}
      onContextMenu={(e) => { e.preventDefault(); if (!held.current) { off(); held.current = true; onDel(x); setTimeout(() => { held.current = false }, 300) } }}
      onClick={() => { if (held.current) { held.current = false; return } onPick(x) }}>
      <video ref={(el) => { v.current = el; quiet(el) }} src={x.url} muted loop playsInline preload="metadata" tabIndex={-1} />
    </button>
  )
}
