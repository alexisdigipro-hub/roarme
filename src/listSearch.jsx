import { Fragment, useEffect, useMemo, useState } from 'react'
import { dayLabel, fmtBytes, fold, nameOf, picLink, thumbOf } from './lib.js'
import { I, Lens, useSeen } from './ui.jsx'
import { Veil } from './blurMedia.jsx'

/* The chat list's search as a page of its own (Alex, 2 Jan 2027, number 94 of https://claude.ai/artifact/6RFtVjahSJgTPByQFxycZQ,
   after Telegram's): once one goes in to write, the head, the folders and the bar at the foot leave; the box stays with
   an X beside it, Recent with Clear under it, and four filters stand over the keyboard (under the box on a computer). */
const KEY = 'roarme-recent-search' // follows its account, stays on the device
const MOST = 20
const SET = [['chats', 'Chats'], ['media', 'Media'], ['files', 'Files'], ['links', 'Links']]
const isVideo = (m) => /^video\//.test(m.file?.type || '')
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
const keep = (e) => e.preventDefault() // a press on a button leaves the keyboard up

const kept = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : [] } catch { return [] } }

/* the chats opened from the search, newest first */
export function useRecentSearch() {
  const [ids, setIds] = useState(kept)
  useEffect(() => { const f = () => setIds(kept()); window.addEventListener('roarme-owner', f); return () => window.removeEventListener('roarme-owner', f) }, []) // another account signed in (acctLocal.js)
  const save = (f) => setIds((l) => { const n = f(l); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* private window */ } return n })
  return [ids, (id) => save((l) => [id, ...l.filter((x) => x !== id)].slice(0, MOST)), () => save(() => [])]
}

/* with words in the box it empties it, with none it closes the search */
export function SearchX({ q, onClear, onClose }) {
  const t = q ? 'Clear' : 'Close'
  return <button type="button" className="round lsr-x" title={t} aria-label={t} onMouseDown={q ? keep : undefined} onClick={q ? onClear : onClose}>{I.x}</button>
}

function Pic({ m, label, onOpen }) {
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  const bare = isVideo(m) && !m.file?.thumb
  useEffect(() => { if (!seen) return undefined; let on = true; picLink(thumbOf(m.file)).then((u) => { if (on) setUrl(u) }); return () => { on = false } }, [seen, m.file])
  return (
    <button ref={ref} type="button" className="lsr-pic" aria-label={label} onClick={onOpen}>
      {url && (bare ? <video src={url} muted playsInline preload="metadata" /> : <img src={url} alt="" />)}
      <Veil k={m.file?.path} room={m.room_id} />
      {isVideo(m) && <i>{I.play}</i>}
    </button>
  )
}

const None = ({ text }) => <div className={`lsr-none${text ? ' late' : ''}`}><i>{I.search}</i><b>{text ? 'Nothing found.' : 'No recent searches'}</b></div>

export function ListSearch({ q, kind, setKind, recent, onClear, face, subOf, titleOf, openRoom, chats, hits, lib, people, me, rooms, onChat, onAgain }) {
  const t = fold(q.trim())
  const titles = useMemo(() => Object.fromEntries(rooms.map((r) => [r.room_id, titleOf(r)])), [rooms, titleOf])
  const who = (m) => (m.user_id === me.id ? 'You' : nameOf(people[m.user_id]))
  const list = useMemo(() => {
    if (!lib || kind === 'chats') return []
    const l = kind === 'links' ? lib.links : kind === 'media' ? lib.media : [...lib.docs, ...lib.music, ...lib.transfers].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    return l.filter((m) => titles[m.room_id] !== undefined && (!t || [m.file?.name, m.url, who(m), titles[m.room_id]].some((s) => fold(s || '').includes(t))))
  }, [lib, kind, t, titles, people]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lsr-page">
      <div className="lsr-list">
        {kind === 'chats' && !t && (recent.length > 0 ? (
          <>
            <div className="lsr-head"><b>Recent</b><button type="button" onMouseDown={keep} onClick={onClear}>Clear</button></div>
            <div>{recent.map((r) => (
              <button key={r.room_id} type="button" className="lsr-row" onClick={() => openRoom(r.room_id)}>
                {face(r)}<span><b>{titleOf(r)}</b><small>{subOf(r)}</small></span>
              </button>
            ))}</div>
          </>
        ) : <None />)}
        {kind === 'chats' && t && (chats.length > 0 || hits ? (
          <div className="rooms lsr-rooms" onClick={(e) => onAgain(e.target.closest('[data-rid]')?.dataset.rid)}>
            {chats.length > 0 && <div className="lsr-head"><b>Chats</b></div>}
            {chats}
            {hits}
          </div>
        ) : <None text />)}
        {kind !== 'chats' && !lib && <span className="pic-wait lsr-wait" />}
        {kind !== 'chats' && lib && !list.length && <None text />}
        {kind === 'media' && list.length > 0 && <div className="lsr-grid">{list.map((m) => <Pic key={m.id} m={m} label={`${who(m)}, ${titles[m.room_id]}`} onOpen={() => onChat(m.room_id, m.id)} />)}</div>}
        {(kind === 'files' || kind === 'links') && list.length > 0 && (
          <div>{list.map((m) => (
            <button key={m.id} type="button" className="lsr-row" onClick={() => onChat(m.room_id, m.msgId || m.id)}>
              <i className="lsr-ico">{kind === 'links' ? I.link : I.file}</i>
              <span><b>{kind === 'links' ? host(m.url) : m.file?.name}</b><small>{[...new Set([kind === 'files' && fmtBytes(m.file?.size), who(m), titles[m.room_id], dayLabel(m.created_at)])].filter(Boolean).map((x, n) => <Fragment key={x}>{n > 0 && ' · '}{x}</Fragment>)}</small></span>
            </button>
          ))}</div>
        )}
      </div>
      <Lens as="nav" className="lsr-fil" dep={kind}>
        {SET.map(([k, l]) => <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onMouseDown={keep} onClick={() => setKind(k)}>{l}</button>)}
      </Lens>
    </div>
  )
}
