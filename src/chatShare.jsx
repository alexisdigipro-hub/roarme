// The sheets that pick chats: Share with, Forward, Add Person to a call.
// (out of Chat.jsx, 22 Dec 2026)
import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import { tmlWord } from './tml.jsx'
import { errText, fileLink, foldHas, supabase } from './lib.js'
import { getLink, saveSong } from './saveFile.js'
import { Avatar, I } from './ui.jsx'
import { klipyOf } from './gif.jsx'
import { TOPIC_GENERAL, copyMessageTo, isSavedRoom } from './chatCommon.jsx'
import { copySongMeta } from './songMeta.js'
import { TRANSFER_DAYS } from './transfer.jsx'
import { isAudioFile } from './player.jsx'
import { FULL } from './fullIcons.jsx'


/* Share a song from the big player (Alex, 18 Nov, from Telegram's Share with): a sheet over the player with the chats
   as round pictures to tick (a search over them), Send puts a copy of the song in each ticked chat, and the round
   button at the top hands the file to the phone's own share sheet (Mail, Messages, AirDrop, Save to Files); on a
   computer it downloads it. */
const RPS_OUT = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.share}</svg>
const RPS_CHAT = <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.chatTail}</svg>
const RPS_TICK = <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
/* Add Person in a call (Alex, 6 Dec 2026): the share list of chats, people only; ticked people are called into a group
   call (supabase/group-calls.sql roar_call_link_create), each gets it in our chat with Join and a notification, and the
   call I am in moves there with the person I was talking to (calls.jsx 'roarme-call-move'). */
export function AddToCall({ me, rooms, titleOf, otherOf, peer, video, toast, onClose }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const list = rooms.filter((r) => !q.trim() || foldHas(titleOf(r), q.trim()))
  const tick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const go = async () => {
    if (!picked.length || busy) return
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: !!video })
    if (error || !data) { setBusy(false); setErr(errText(error) || "Couldn't start the group call. Try again."); return }
    const people = picked.map((rid) => otherOf(rooms.find((r) => r.room_id === rid))?.id).filter(Boolean)
    await Promise.all([...people, peer].map(async (pid) => {
      const { data: rid } = await supabase.rpc('roar_open_direct', { other: pid })
      if (rid) await supabase.from('roar_messages').insert({ room_id: rid, user_id: me.id, kind: 'text', body: video ? 'Video call' : 'Call', file: { groupcall: { id: data.id, video: !!video, link: data.token } } })
    }))
    setBusy(false)
    onClose()
    toast(people.length > 1 ? `Calling ${people.length} more people` : 'Calling one more person')
    window.dispatchEvent(new CustomEvent('roarme-call-move', { detail: { gid: data.id, video: !!video } }))
  }
  return createPortal(
    <div className="rps-back rps-over" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="rps" role="dialog" aria-label="Add to Call">
        <div className="rps-head">
          <button type="button" className="round" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
          <span className="rps-title"><b>Add to Call</b><small>{picked.length ? `${picked.length} selected` : 'Select people'}</small></span>
          <span style={{ width: 44 }} />
        </div>
        <label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>
        {err && <p className="auth-err">{err}</p>}
        <div className="rps-grid">
          {list.map((r) => {
            const on = picked.includes(r.room_id)
            return (
              <button key={r.room_id} type="button" className={`rps-chat${on ? ' on' : ''}`} aria-pressed={on} onClick={() => tick(r.room_id)}>
                <span className="rps-face"><Avatar src={r.avatar_url} name={titleOf(r)} size={58} />{on && <i className="rps-tick">{RPS_TICK}</i>}</span>
                <small>{tmlWord(titleOf(r))}</small>
              </button>
            )
          })}
          {!list.length && <p className="rps-none">No people found</p>}
        </div>
        <button type="button" className="rps-send" disabled={!picked.length || busy} onClick={go}>{busy ? 'Calling…' : picked.length > 1 ? `Call ${picked.length} People` : 'Call'}</button>
      </div>
    </div>,
    document.body,
  )
}

export function ShareSong({ file, srcRoom, pre, me, rooms, titleOf, toast, onClose, onNewGroup, onShowChat, sendOne, onOut, title, onSent, topicsOf, here, hereChan }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState(pre || [])
  /* Forward into a topic (Alex, 19 Dec 2026, from the sample): this chat's own topics stand on top as targets of their own
     ('<room>#<topic>', General is ''), and a ticked chat that has topics gets a row to pick which one (General to start) */
  const tps = (id) => (topicsOf && topicsOf[id]) || []
  const hereTabs = here && tps(here).length ? [['', 'General'], ...tps(here).map((t) => [`t:${t.id}`, t.title])] : null
  const [tpPick, setTpPick] = useState({})
  const [busy, setBusy] = useState('') // 'send' | 'out'
  const [err, setErr] = useState('')
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  const list = rooms.filter((r) => (!hereTabs || r.room_id !== here) && (!q.trim() || foldHas(titleOf(r), q.trim())))
  const tick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const send = async () => {
    if (!picked.length || busy) return
    setBusy('send'); setErr('')
    let n = 0
    for (const key of picked) {
      const [id, hch] = key.split('#')
      const ch = hch !== undefined ? hch : tps(id).length ? (tpPick[id] || '') : undefined
      const { error } = sendOne ? await sendOne(id, ch) : await copyMessageTo({ kind: 'file', body: '', file, room_id: srcRoom }, id, me.id)
      if (error) setErr(errText(error)); else n += 1
    }
    setBusy('')
    if (n) { if (onSent) onSent(n); else { toast?.(n > 1 ? `Sent to ${n} chats` : 'Sent'); onClose() } }
  }
  // to another app: the file itself through the phone's share sheet; a computer saves it
  const out = async () => {
    if (busy) return
    if (!onOut && isAudioFile(file)) { setBusy('out'); setErr(''); try { await saveSong(file, srcRoom) } catch { setErr("Couldn't share the file. Try again.") } setBusy(''); return }
    if (file?.store === 'pro') { const l = await fileLink(file, file.name || 'file'); if (l) getLink(l); return } // up to 2 GB: never through memory
    setBusy('out'); setErr('')
    if (onOut) { try { await onOut() } catch (e) { if (e?.name !== 'AbortError') setErr("Couldn't share it. Try again.") } setBusy(''); return }
    try {
      const url = await fileLink(file)
      const blob = await (await fetch(url)).blob()
      const f = new File([blob], file?.name || 'audio', { type: file?.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }) } else {
        const u = URL.createObjectURL(f)
        const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
        setTimeout(() => URL.revokeObjectURL(u), 4000)
      }
    } catch (e) { if (e?.name !== 'AbortError') setErr("Couldn't share the file. Try again.") }
    setBusy('')
  }
  return createPortal(
    <div className="rps-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="rps" role="dialog" aria-label={title || 'Share with'}>
        <div className="rps-head">
          <button type="button" className="round" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
          <span className="rps-title"><b>{title || 'Share with'}</b><small>{picked.length ? `${picked.length} selected` : 'Select chats'}</small></span>
          <button type="button" className={`round${busy === 'out' ? ' rps-wait' : ''}`} onClick={out} disabled={!!busy} aria-label="Share to Another App" title="Share to Another App">{RPS_OUT}</button>
        </div>
        {onShowChat === undefined
          ? <div className="rps-srow"><label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>
            {onNewGroup && <button type="button" className="round rps-ng" onClick={onNewGroup} disabled={!!busy} aria-label="New Group" title="New Group">{I.people}</button>}</div>
          : <label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>}
        {onShowChat !== undefined && <div className="rps-acts">
          <button type="button" className="rps-act" onClick={onNewGroup} disabled={!!busy}>{I.people}<span>New Group</span></button>
          <button type="button" className="rps-act" onClick={onShowChat} disabled={!onShowChat || !!busy}>{RPS_CHAT}<span>Show in Chat</span></button>
        </div>}
        {err && <p className="auth-err">{err}</p>}
        {hereTabs && !q.trim() && (
          <div className="rps-tps">
            <small className="rps-sec">This Chat</small>
            <div className="rps-tprow">{hereTabs.map(([k, l]) => { const key = `${here}#${k}`, on = picked.includes(key); return <button key={key} type="button" className={`rps-tp${on ? ' on' : ''}`} disabled={k === (hereChan || '')} aria-pressed={on} onClick={() => tick(key)}>{l}</button> })}</div>
          </div>
        )}
        <div className="rps-grid">
          {list.map((r) => {
            const on = picked.includes(r.room_id)
            return (
              <button key={r.room_id} type="button" className={`rps-chat${on ? ' on' : ''}`} aria-pressed={on} onClick={() => tick(r.room_id)}>
                <span className="rps-face"><Avatar src={r.avatar_url} name={titleOf(r)} size={58} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />{on && <i className="rps-tick">{RPS_TICK}</i>}</span>
                <small>{tmlWord(titleOf(r))}</small>
              </button>
            )
          })}
          {!list.length && <p className="rps-none">No chats found</p>}
        </div>
        {picked.filter((k) => !k.includes('#') && tps(k).length).map((id) => {
          const r = rooms.find((x) => x.room_id === id)
          return (
            <div key={id} className="rps-tps rps-tpfor">
              <small className="rps-sec">Topic in {r ? titleOf(r) : 'chat'}</small>
              <div className="rps-tprow">{[['', 'General'], ...tps(id).map((t) => [`t:${t.id}`, t.title])].map(([k, l]) => <button key={k || 'g'} type="button" className={`rps-tp${(tpPick[id] || '') === k ? ' on' : ''}`} onClick={() => setTpPick((p) => ({ ...p, [id]: k }))}>{l}</button>)}</div>
            </div>
          )
        })}
        <button type="button" className="rps-send" disabled={!picked.length || !!busy} onClick={send}>{busy === 'send' ? 'Sending…' : picked.length > 1 ? `Send to ${picked.length} Chats` : 'Send'}</button>
      </div>
    </div>,
    document.body,
  )
}

// Forward wears the Share with sheet (Alex, 13 Dec 2026: "this window is old, make it as Share with"): the chats as round
// pictures to tick, several at once, Send; the round share at the top right hands the first message to the phone's share sheet
export function Forward({ msgs, me, rooms, titleOf, onClose, onDone, here, hereChan }) {
  const live = msgs.filter((x) => !x.deleted_at)
  const [topicsOf, setTopicsOf] = useState(null)
  useEffect(() => {
    let alive = true
    supabase.from('roar_topics').select('id, room_id, title, pos').order('pos').order('created_at').limit(800).then(({ data }) => {
      if (!alive || !data) return
      const m = {}
      for (const t of data) (m[t.room_id] ||= []).push(t)
      setTopicsOf(m)
    })
    return () => { alive = false }
  }, [])
  const sendOne = async (roomId, ch) => {
    let bad = null
    for (const m of live) {
      let file = m.file || null
      if (file?.path && file.store !== 'pro') {
        const to = `${roomId}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
        const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to)
        if (error) { bad = error; continue }
        file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) }
        // the photo's small copy goes along too; without it the chat simply shows the whole photo
        if (file.thumb) {
          const tTo = `${roomId}/${crypto.randomUUID()}-thumb.jpg`
          const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo)
          file = { ...file, thumb: tErr ? undefined : tTo }
        }
      }
      const { error } = await supabase.from('roar_messages').insert({ room_id: roomId, user_id: me.id, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file, ...(klipyOf(m) ? { no_preview: true } : {}), ...(ch !== undefined ? { channel: ch || TOPIC_GENERAL } : {}) })
      if (error) bad = error
      else if (m.file?.path && file?.path && file.path !== m.file.path) await copySongMeta(m.room_id, m.file.path, roomId, file.path)
    }
    return { error: bad }
  }
  const onOut = async () => {
    const m = live[0]
    if (!m) return
    if (isAudioFile(m.file) && !m.file.round) { await saveSong(m.file, m.room_id, m.body); return }
    if (m.file?.store === 'pro') { const l = await fileLink(m.file, m.file.name || 'file'); if (l) getLink(l); return }
    if (m.file?.path) {
      const blob = await (await fetch(await fileLink(m.file))).blob()
      const f = new File([blob], m.file.name || 'file', { type: m.file.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], ...(m.body ? { text: m.body } : {}) }); return }
      const u = URL.createObjectURL(f)
      const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(u), 4000)
      return
    }
    const text = live.map((x) => x.body).filter(Boolean).join('\n\n')
    if (navigator.share) await navigator.share({ text }); else await navigator.clipboard?.writeText(text)
  }
  return <ShareSong title="Forward to…" me={me} rooms={rooms} titleOf={titleOf} onClose={onClose} sendOne={sendOne} onOut={onOut} onSent={() => onDone(live.length)} topicsOf={topicsOf} here={here} hereChan={hereChan} />
}
