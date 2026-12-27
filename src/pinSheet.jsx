// The pinned messages of a chat as a sheet that rises from the foot (Alex, 17 Dec 2026, from Telegram's, sample
// https://claude.ai/artifact/B1JsvJNaoLf6JwYc9aFubo): the pins as messages on the chat's own wallpaper, a day line
// between days, a round arrow beside each that goes to it in the chat, Unpin all at the foot, a search at the top.
import { createPortal } from 'react-dom'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayLabel, fold, nameOf, picLink, thumbOf, timeOf } from './lib.js'
import { Veil, useBlur } from './blurMedia.jsx'
import { I, calm, colorOf } from './ui.jsx'
import { formatText } from './format.jsx'
import { sure } from './sure.jsx'
import { FULL } from './fullIcons.jsx'

// a pin with a line through it: take this one pin off
const UNPIN = <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.unpin}</svg>
const GO = <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>

function PinPic({ file }) {
  const [url, setUrl] = useState('')
  useEffect(() => { let alive = true; picLink(thumbOf(file)).then((u) => { if (alive && u) setUrl(u) }, () => {}); return () => { alive = false } }, [file])
  const blur = useBlur()
  const pic = url ? <img className="pns-pic" src={url} alt="" draggable={false} /> : <span className="pns-pic pns-pic-wait" />
  return blur && url ? <span className="bmv-w bmv-pin">{pic}<Veil k={file.path} /></span> : pic
}

export function PinSheet({ list, me, people, group, look = {}, textOf, onClose, onGo, onUnpin, onUnpinAll }) {
  const [out, setOut] = useState(false)
  const [q, setQ] = useState(null) // null while the search is shut
  const [drag, setDrag] = useState(0)
  const box = useRef(null), d0 = useRef(null), gone = useRef(false)
  const close = (then) => {
    if (gone.current) return
    gone.current = true; setOut(true)
    setTimeout(() => { onClose(); then?.() }, calm() ? 0 : 240)
  }
  const sorted = useMemo(() => [...list].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)), [list])
  const shown = q ? sorted.filter((m) => fold(textOf(m)).includes(fold(q.trim()))) : sorted
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [])
  useEffect(() => { if (!list.length) close() }) // the last pin was taken off
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (q !== null) setQ(null); else close() } }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })
  // pulled down by its head
  // pulled down to close: by its head always, by the list while the list stands at its top (Alex, 17 Dec)
  const tStart = (e) => {
    if (e.target.closest('input')) return
    const inHead = !!e.target.closest('.pns-head')
    if (!inHead && box.current && box.current.scrollTop > 0) return
    d0.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, on: false, at: Date.now() }
  }
  const tMove = (e) => {
    const d = d0.current; if (!d) return
    const dy = e.touches[0].clientY - d.y, dx = e.touches[0].clientX - d.x
    if (!d.on) { if (dy < -6 || Math.abs(dx) > Math.abs(dy) + 6) { d0.current = null; return } if (dy < 10) return; d.on = true }
    setDrag(Math.max(0, dy))
  }
  const tEnd = () => { const d = d0.current; if (!d) return; d0.current = null; if (d.on && (drag > 90 || (drag > 30 && Date.now() - d.at < 260))) close(); else setDrag(0) }
  const n = list.length
  // the chat under the page is put away by a class on it (a :has() rule there made the browser work out every
  // message's style again at each step of a scroll)
  const pageRef = useRef(null)
  useLayoutEffect(() => { const host = pageRef.current?.parentElement; if (!host) return; host.classList.add('pns-on'); return () => host.classList.remove('pns-on') }, [])
  // on a computer: a page inside the chat's own pane, sliding in from the right, on the chat's own ground (Alex, 17 Dec 2026)
  const wide = useRef(typeof window !== 'undefined' && window.matchMedia('(min-width: 761px)').matches).current
  const BACK = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path strokeWidth="2.4" d="M15 5l-7 7 7 7" /></svg>
  const inside = (
    <>
          <div className="pns-head">
            <button type="button" className="pns-rb" onClick={() => close()} aria-label={wide ? 'Back' : 'Close'} title={wide ? 'Back' : 'Close'}>{wide ? BACK : I.x}</button>
            <span className="pns-mid">
              {q === null
                ? <span className="pns-title">{n === 1 ? '1 pinned message' : `${n} pinned messages`}</span>
                : <label className="pns-find">{I.search}<input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pinned" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Search pinned" /></label>}
            </span>
            <button type="button" className="pns-rb" onClick={() => setQ(q === null ? '' : null)} aria-label={q === null ? 'Search' : 'Close the search'} title={q === null ? 'Search' : 'Close the search'}>{q === null ? I.search : I.x}</button>
          </div>
          <div className="pns-list" ref={box}>
            {!shown.length && <p className="muted pns-none">Nothing found.</p>}
            {shown.map((m, i) => {
              const mine = m.user_id === me.id, day = dayLabel(m.created_at)
              const newDay = i === 0 || day !== dayLabel(shown[i - 1].created_at)
              return (
                <Fragment key={m.id}>
                  {newDay && <div className="pns-day"><span>{day}</span></div>}
                  <div className={`pns-row${mine ? ' mine' : ''}`}>
                    <div className={`peek-msg${mine ? ' mine' : ''}`}>
                      {group && !mine && <b style={{ color: colorOf(m.user_id) }}>{nameOf(people[m.user_id])}</b>}
                      {m.kind === 'image' && m.file && <PinPic file={m.file} />}
                      {(m.kind !== 'image' || m.body) && <span>{m.kind === 'text' ? formatText(m.body) : textOf(m)}</span>}
                      <small>{timeOf(m.created_at)}</small>
                    </div>
                    <span className="pns-acts">
                      <button type="button" className="pns-go" onClick={() => close(() => onGo(m))} aria-label="Show in Chat" title="Show in Chat">{GO}</button>
                      {onUnpin && <button type="button" className="pns-go pns-off" onClick={() => onUnpin(m)} aria-label="Unpin" title="Unpin">{UNPIN}</button>}
                    </span>
                  </div>
                </Fragment>
              )
            })}
          </div>
          {n > 1 && q === null && (
            <div className="pns-foot">
              <button type="button" className="pns-unpin" onClick={async () => { if (await sure('Unpin all the messages? They stay in the chat.', 'Unpin')) { close(); onUnpinAll() } }}>Unpin all</button>
            </div>
          )}
    </>
  )
  if (wide) return <div ref={pageRef} className={`pns pns-page${out ? ' out' : ''}`} role="dialog" aria-label="Pinned messages"><div className="pns-wall">{inside}</div></div>
  return createPortal(
    <div className={`pns-back${out ? ' out' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="pns" role="dialog" aria-label="Pinned messages" onTouchStart={tStart} onTouchMove={tMove} onTouchEnd={tEnd} onTouchCancel={tEnd} style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : undefined}>
        <div className="room-view ctx-wall pns-wall" data-bg={look['data-bg']} data-img={look['data-img']} data-own={look['data-own']} data-wop={look['data-wop']} style={look.style}>
          {inside}
        </div>
      </div>
    </div>,
    document.body,
  )
}
