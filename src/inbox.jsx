import { useCallback, useEffect, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { Avatar, I, Modal } from './ui.jsx'
import { errText, listTime, nameOf, supabase, timeOf } from './lib.js'
import { formatText } from './format.jsx'
import { FULL } from './fullIcons.jsx'
import { MessageAll } from './messageAll.jsx'

const HORN = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" aria-hidden="true">{FULL.megaphone}</svg>

/* RoarMe Inbox (Alex, 19 Oct: "where do I see who writes to the RoarMe chat"): for the admins only, every chat of the
   official RoarMe account. Pick one, read it, answer: the answer goes as RoarMe, from your own login
   (supabase/official-inbox.sql). Opening a chat marks it read for RoarMe. */

export function useInboxCount(on) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) return undefined
    let alive = true
    // every official account's unread together (Alex, 7 Dec: @cleopatra, @santa, @hermes beside @roarme)
    const load = () => supabase.rpc('roar_official_accounts').then(({ data }) => { if (alive) setN((data || []).reduce((a, x) => a + (x.unread || 0), 0)) })
    load()
    const id = setInterval(() => { if (!document.hidden) load() }, 60e3)
    return () => { alive = false; clearInterval(id) }
  }, [on])
  return n
}

export function RoarMeInbox({ onClose }) {
  // which official account is answered for (supabase/official-more.sql): RoarMe first, then the others
  const [accs, setAccs] = useState([])
  const [acc, setAcc] = useState(null)
  const loadAccs = useCallback(async () => {
    const { data } = await supabase.rpc('roar_official_accounts')
    if (data) { setAccs(data); setAcc((a) => a || data[0] || null) }
  }, [])
  useEffect(() => { loadAccs() }, [loadAccs])
  const as = acc ? (acc.display_name || acc.label || `@${acc.username}`) : 'RoarMe'
  const [list, setList] = useState(null)
  const [room, setRoom] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [editId, setEditId] = useState('') // a RoarMe message being corrected (Alex, 8 Nov): no "edited" mark, they are RoarMe's own words
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [all, setAll] = useState(false) // every chat of RoarMe's, or only the ones where somebody wrote and waits
  const [toAll, setToAll] = useState(false) // writing one message to everyone (messageAll.jsx)
  const end = useRef(null)
  // a new chat as the chosen account, with anyone (Alex, 7 Dec: "a button for a new chat, so I can send to whoever I want")
  const [finding, setFinding] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '')
    if (!finding || t.length < 2) { setHits([]); return undefined }
    let alive = true
    const id = setTimeout(async () => {
      const { data } = await supabase.from('roar_people').select('id, username, display_name, avatar_url')
        .or(`username.ilike.${t.toLowerCase()}%,display_name.ilike.%${t}%`).limit(20)
      if (alive) setHits((data || []).filter((x) => !accs.some((a) => a.user_id === x.id)))
    }, 250)
    return () => { alive = false; clearTimeout(id) }
  }, [q, finding, accs])
  const startWith = async (p) => {
    if (!acc || busy) return
    setBusy(true); setErr('')
    const { data: r, error } = await supabase.rpc('roar_official_open', { acc: acc.user_id, person: p.id })
    setBusy(false)
    if (error) { setErr(errText(error)); return }
    setFinding(false); setQ(''); setHits([]); setAll(true)
    open({ room_id: r, person: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url })
  }
  const loadList = useCallback(async () => {
    if (!acc) return
    const { data, error } = await supabase.rpc('roar_official_inbox', { acc: acc.user_id })
    if (error) setErr(errText(error)); else setList(data || [])
  }, [acc])
  const loadRoom = useCallback(async (r) => {
    const { data, error } = await supabase.rpc('roar_official_messages', { r })
    if (error) setErr(errText(error)); else setMsgs(data || [])
  }, [])
  useEffect(() => { loadList() }, [loadList])
  // what comes in while it is open
  useEffect(() => {
    const id = setInterval(() => { if (document.hidden) return; loadList(); loadAccs(); if (room) loadRoom(room.room_id) }, 15e3)
    return () => clearInterval(id)
  }, [room, loadList, loadRoom, loadAccs])
  const pick = (a) => { if (a.user_id === acc?.user_id) return; setAcc(a); setToAll(false); setHits([]); setList(null); setRoom(null); setMsgs([]); setText(''); setEditId(''); setErr('') }
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])
  const open = async (x) => { setToAll(false); setRoom(x); setMsgs([]); setErr(''); setEditId(''); setText(''); await loadRoom(x.room_id); loadList(); loadAccs() }
  const send = async () => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true); setErr('')
    const { error } = editId
      ? await supabase.rpc('roar_official_edit', { m: editId, body })
      : await supabase.rpc('roar_official_send', { r: room.room_id, body })
    setBusy(false)
    if (error) { setErr(errText(error)); return }
    setText(''); setEditId('')
    loadRoom(room.room_id); loadList()
  }
  // any message in a RoarMe chat can be deleted for everyone (spam, insults)
  const drop = async (m) => {
    if (!(await sure('Delete this message for everyone?'))) return
    const { error } = await supabase.rpc('roar_admin_delete_message', { m: m.id })
    if (error) { setErr(errText(error)); return }
    if (editId === m.id) { setEditId(''); setText('') }
    loadRoom(room.room_id); loadList()
  }
  const allSent = useCallback(() => { loadList() }, [loadList])
  const name = (x) => x.display_name || `@${x.username}`
  const what = (x) => (x.last_kind === 'image' ? 'Photo' : x.last_kind === 'voice' ? 'Voice message' : x.last_kind === 'file' ? 'File' : x.last_body || '')

  const waiting = (list || []).filter((x) => x.last_from_them || x.unread > 0)
  const shown = all ? (list || []) : waiting.concat(room && !waiting.some((x) => x.room_id === room.room_id) ? (list || []).filter((x) => x.room_id === room.room_id) : [])
  return (
    <Modal title="RoarMe Inbox" onClose={onClose} wide>
      <div className={`inbox${room || toAll ? ' has-room' : ''}`}>
        <div className="inbox-list">
          {accs.length > 1 && (
            <div className="inbox-accs">
              {accs.map((a) => (
                <button key={a.user_id} type="button" className={`inbox-acc${a.user_id === acc?.user_id ? ' on' : ''}`} onClick={() => pick(a)} title={`@${a.username}`}>
                  <Avatar src={a.avatar_url} name={a.display_name || a.label} size={44} />
                  <span>{a.display_name || a.label}</span>
                  {a.unread > 0 && <i className="inbox-n">{a.unread}</i>}
                </button>
              ))}
            </div>
          )}
          {list === null && <p className="muted pf-empty">Loading…</p>}
          {/* only the ones that want an answer (Alex, 12 Nov: "empty it, so that I notice when somebody writes"): a chat
              whose last word is RoarMe's own (the welcome, an answer already given) is under Everyone; nothing is deleted */}
          {list && (
            <div className="inbox-new">
              {finding ? (
                <label className="search inbox-find">
                  {I.search}
                  <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or @username" autoComplete="off" autoCorrect="off" spellCheck={false} />
                  <button type="button" className="round tiny" onClick={() => { setFinding(false); setQ('') }} aria-label="Cancel" title="Cancel">{I.x}</button>
                </label>
              ) : (
                <>
                  <button type="button" className="pill-btn inbox-newbtn" onClick={() => setFinding(true)} title={`New Message as ${as}`}>{I.edit}<span>New Message</span></button>
                  <button type="button" className="pill-btn inbox-newbtn" onClick={() => { setRoom(null); setToAll(true) }} title={`Message Everyone as ${as}`}>{HORN}<span>Message Everyone</span></button>
                </>
              )}
            </div>
          )}
          {finding && err && <p className="sch-err">{err}</p>}
          {finding && q.trim().length >= 2 && !hits.length && <p className="muted pf-empty">Nobody found yet.</p>}
          {finding && hits.map((p) => (
            <button key={p.id} type="button" className="inbox-row" onClick={() => startWith(p)} disabled={busy}>
              <Avatar src={p.avatar_url} name={p.display_name || p.username} size={40} />
              <span className="inbox-text">
                <span className="inbox-top"><b>{p.display_name || `@${p.username}`}</b></span>
                <span className="inbox-prev">@{p.username}</span>
              </span>
            </button>
          ))}
          {!finding && list && (
            <span className="seg inbox-seg">
              <button type="button" className={!all ? 'on' : ''} onClick={() => setAll(false)}>Waiting{waiting.length > 0 ? ` · ${waiting.length}` : ''}</button>
              <button type="button" className={all ? 'on' : ''} onClick={() => setAll(true)}>Everyone</button>
            </span>
          )}
          {!finding && list && !shown.length && <p className="muted pf-empty">{all ? `Nobody has written to ${as} yet.` : 'Nobody is waiting for an answer.'}</p>}
          {!finding && shown.map((x) => (
            <button key={x.room_id} type="button" className={`inbox-row${room?.room_id === x.room_id ? ' on' : ''}${x.unread ? ' new' : ''}`} onClick={() => open(x)}>
              <Avatar src={x.avatar_url} name={name(x)} size={40} />
              <span className="inbox-text">
                <span className="inbox-top"><b>{name(x)}</b><small>{listTime(x.last_at)}</small></span>
                <span className="inbox-prev">{x.last_from_them ? '' : `${as}: `}{what(x)}</span>
              </span>
              {x.unread > 0 && <i className="inbox-n">{x.unread}</i>}
            </button>
          ))}
        </div>
        <div className="inbox-room">
          {toAll && acc && <MessageAll key={acc.user_id} acc={acc} as={as} onBack={() => setToAll(false)} onSent={allSent} />}
          {!room && !toAll && <p className="muted pf-empty">{`Pick a chat to read and answer as ${as}.`}</p>}
          {room && (
            <>
              <div className="inbox-head">
                <button type="button" className="round inbox-back" onClick={() => setRoom(null)} aria-label="Back" data-back="">{I.left}</button>
                <Avatar src={room.avatar_url} name={name(room)} size={34} />
                <span><b>{name(room)}</b><small>@{room.username}</small></span>
              </div>
              <div className="inbox-msgs">
                {msgs.map((m) => {
                  const mine = m.user_id !== room.person
                  return (
                    <div key={m.id} className={`inbox-msg${mine ? ' mine' : ''}`}>
                      <span className="inbox-bubble">
                        {m.kind === 'text' ? formatText(m.body || '') : <i>{m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? `File: ${m.file?.name || ''}` : m.body}</i>}
                        <small>{mine ? `${as} · ` : ''}{timeOf(m.created_at)}</small>
                      </span>
                      <span className="inbox-acts">
                        {mine && m.kind === 'text' && <button type="button" className="round tiny" onClick={() => { setEditId(m.id); setText(m.body || '') }} aria-label="Correct" title="Correct (no edited mark)">{I.edit}</button>}
                        <button type="button" className="round tiny danger" onClick={() => drop(m)} aria-label="Delete for everyone" title="Delete for everyone">{I.trash}</button>
                      </span>
                    </div>
                  )
                })}
                <span ref={end} />
              </div>
              {err && <p className="sch-err">{err}</p>}
              {editId && <div className="inbox-editing"><span>{I.edit}<b>{`Correcting a message of ${as}`}</b></span><button type="button" className="round tiny" onClick={() => { setEditId(''); setText('') }} aria-label="Cancel" title="Cancel">{I.x}</button></div>}
              <div className="inbox-compose">
                <textarea rows={1} value={text} onChange={(e) => setText(e.target.value.slice(0, 8000))} placeholder={`Answer as ${as}…`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
                <button type="button" className={`round send${text.trim() ? ' ready' : ''}`} disabled={busy || !text.trim()} onClick={send} aria-label="Send" title={`Send as ${as}`}>{I.send}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
