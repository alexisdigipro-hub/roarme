/* Message Everyone (Alex, 2 Jan 2027: "one message to all, not one by one"), in RoarMe Inbox: written once as the chosen
   official account, it comes to everybody in their own chat with that account and their answers to this inbox. The
   database sends it, 20 people every 10 seconds (supabase/message-everyone.sql), so it goes on with the app closed.
   A send's id is made here and stays while the words stay, so a second press, or one after the connection was cut,
   sends nothing twice. Classes msa-. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { Avatar, I } from './ui.jsx'
import { errText, listTime, supabase } from './lib.js'

// what is written and not sent yet, and the id of its press, for each account while RoarMe is open
const kept = {}

const people = (n) => (n === 1 ? '1 person' : `${n} people`)

export function MessageAll({ acc, as, onBack, onSent }) {
  const mine = (kept[acc.user_id] ||= { text: '', turn: null }) // turn: { id, body } of the press that may have left already
  const [text, setWords] = useState(mine.text)
  const setText = (t) => { mine.text = t; setWords(t) }
  const [info, setInfo] = useState(null) // { people, last: { id, body, at, total, sent, skipped, done } }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const now = useRef(false) // the question is open, or it is on its way
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('roar_official_all', { acc: acc.user_id })
    if (error) setErr(errText(error)); else if (data) setInfo(data)
  }, [acc.user_id])
  useEffect(() => { load() }, [load])
  const last = info?.last
  const going = !!last && !last.done
  // how far it is, only while one is going out
  useEffect(() => {
    if (!going) return undefined
    const id = setInterval(() => { if (!document.hidden) load() }, 5e3)
    return () => clearInterval(id)
  }, [going, load])
  const wasGoing = useRef(false)
  useEffect(() => { if (wasGoing.current && !going) onSent(); wasGoing.current = going }, [going, onSent])

  const body = text.trim()
  const ready = !!body && !!info?.people && !going && !busy
  const send = async () => {
    if (!ready || now.current) return
    now.current = true
    setErr('')
    try {
      const n = info.people
      if (!(await sure(`Send this to ${people(n)}? It goes out as ${as} and can't be stopped.`, 'Send'))) return
      setBusy(true)
      if (mine.turn?.body !== body) mine.turn = { id: crypto.randomUUID(), body }
      const { data, error } = await supabase.rpc('roar_official_all_send', { send: mine.turn.id, acc: acc.user_id, body })
      if (error) { setErr(errText(error)); return }
      mine.turn = null
      setText('')
      if (data) setInfo(data)
    } finally { now.current = false; setBusy(false) }
  }
  return (
    <>
      <div className="inbox-head">
        <button type="button" className="round msa-back" onClick={onBack} aria-label="Back" title="Back" data-back="">{I.left}</button>
        <Avatar src={acc.avatar_url} name={as} size={34} />
        <span><b>Message Everyone</b><small>{`As ${as}`}</small></span>
      </div>
      <div className="msa-body">
        <textarea className="msa-text" value={text} maxLength={8000} disabled={busy} onChange={(e) => { setText(e.target.value); setErr('') }} placeholder="Write the message" aria-label="Message to everyone" />
        {err && <p className="sch-err">{err}</p>}
        {last && (
          <div className="msa-last" role="status">
            <b>{going ? `Going out · ${last.sent} of ${last.total}` : `Last one · ${listTime(last.at)} · sent to ${people(last.sent)}`}</b>
            <span>{last.body}</span>
          </div>
        )}
        <p className="msa-who">Each gets it in their own chat. Their answers come to this inbox.</p>
        <button type="button" className="msa-send" disabled={!ready} onClick={send}>{I.send}<span>{busy ? 'Sending…' : info ? `Send to ${people(info.people)}` : 'Counting…'}</span></button>
      </div>
    </>
  )
}
