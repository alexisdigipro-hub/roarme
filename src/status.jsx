import { Suspense, lazy, useRef, useState } from 'react'
import { Avatar, Lens, Modal, OnTop } from './ui.jsx'
import { featOn } from './appConf.js'
import { drawOurs } from './ours.jsx'
import { haptic, supabase } from './lib.js'

/* Status (Alex, 20 Nov, from Discord's "Change online status"): how I show to others.
   presence: Online, Away (a moon on my picture), Do Not Disturb (a red sign; my notifications come with no sound and
   no banner on every device), Invisible (I look offline: no dot, no last seen). A custom status: an emoji and a few words,
   cleared after a while or never. Kept in roar_profiles (supabase/status.sql); others read it through roar_people.
   The window (Alex, 26 Dec 2026, version 1 of three samples): my own picture as others see it, the custom status as a
   thought above it, written right there, the four signs under it, Clear after and Save.
   The face opens the window emoji are picked from (gifPick.jsx, Emoji and RoarMoji, no GIFs), the words beside it the
   keyboard (Alex, 2 Jan 2027). On a phone it lies where the keyboard does, over the foot of this window, which stays still. */
const GifPick = lazy(() => import('./gifPick.jsx'))
export const PRESENCE = [
  ['online', 'Online', 'Others see you as usual'],
  ['away', 'Away', 'A moon on your picture'],
  ['dnd', 'Do Not Disturb', 'No sound or banner for new messages'],
  ['invisible', 'Invisible', 'You look offline, with no last seen'],
]
const CLEAR = [['never', 'Never'], ['1h', '1 hour'], ['4h', '4 hours'], ['today', 'Today']]
const untilOf = (k) => {
  if (k === '1h') return new Date(Date.now() + 3600e3).toISOString()
  if (k === '4h') return new Date(Date.now() + 4 * 3600e3).toISOString()
  if (k === 'today') { const d = new Date(); d.setHours(23, 59, 59, 0); return d.toISOString() }
  return null
}

/* the little sign for a presence, the same one the picture wears (ui.jsx Avatar, .av-on) */
export const PresenceDot = ({ k }) => <i className={`st-dot st-${k}`} aria-hidden="true" />

const X_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>

export function StatusSheet({ me, setMe, onClose }) {
  const [emoji, setEmoji] = useState(me.status_emoji || '')
  const [text, setText] = useState(me.status_text || '')
  const [clear, setClear] = useState('never')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [picking, setPicking] = useState(false)
  const face = useRef(null)
  const shutAt = useRef(0)
  const shut = () => { shutAt.current = Date.now(); setPicking(false) }
  // a press beside both closes the emoji alone, not the Status window with them
  const leave = () => { if (picking) shut(); else if (window.event?.type !== 'mousedown' || Date.now() - shutAt.current > 400) onClose() }
  const open = () => { if (picking) { shut(); return } if (window.innerWidth <= 760) document.activeElement?.blur?.(); setPicking(true) }
  const pick = (e) => { setEmoji(e === emoji ? '' : e); shut() } // the same one again takes it away
  const save = async (patch, close) => {
    setBusy(true); setErr('')
    const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id)
    setBusy(false)
    if (error) { setErr(/presence|status_/.test(error.message) ? 'Status is not ready yet (supabase/status.sql).' : error.message); return }
    setMe({ ...me, ...patch })
    if (close) onClose()
  }
  const now = me.presence || 'online'
  const [, label, hint] = PRESENCE.find(([k]) => k === now) || PRESENCE[0]
  const was = !!(me.status_emoji || me.status_text)
  const any = !!(emoji.trim() || text.trim())
  const wipe = () => { setEmoji(''); setText(''); if (was) save({ status_emoji: '', status_text: '', status_until: null }) }
  const put = () => save({ status_emoji: emoji.trim(), status_text: text.trim(), status_until: any ? untilOf(clear) : null }, true)
  return (
    <>
    <Modal title="Status" onClose={leave}>
      <form className="sn" onSubmit={(e) => { e.preventDefault(); if ((any || was) && !busy) put() }}>
        <div className="sn-bub">
          <button type="button" ref={face} className="sn-em" aria-label="Emoji" title="Emoji" aria-expanded={picking} data-raw="" onClick={open}>{emoji ? drawOurs(emoji) : '🙂'}</button>
          <span className="sn-tx">
            <i aria-hidden="true">{text ? <span key="t" data-raw="">{text}</span> : <span key="p">What are you up to?</span>}</i>
            <input value={text} maxLength={80} placeholder="What are you up to?" aria-label="Custom Status" enterKeyHint="done" onChange={(e) => setText(e.target.value)} />
          </span>
          {(any || was) && <button type="button" className="sn-x" aria-label="Clear Status" title="Clear Status" disabled={busy} onClick={wipe}>{X_I}</button>}
        </div>
        <div className="sn-face">
          <Avatar src={me.avatar_url} name={me.display_name || me.username} size={104} />
          <span className="sn-badge"><i key={now} className={`sn-sign sn-${now} mo-pop`} aria-hidden="true" /></span>
        </div>
        <p className="sn-now" key={now}><b>{label}</b><span>{hint}</span></p>
        <div className="sn-row" role="radiogroup" aria-label="Status">
          {PRESENCE.map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={now === k} aria-label={l} title={l} className={`sn-tile sn-t-${k}${now === k ? ' on' : ''}`} disabled={busy}
              onClick={() => { if (k !== now) { haptic(8); save({ presence: k }) } }}><i className={`sn-sign sn-${k}`} aria-hidden="true" /></button>
          ))}
        </div>
        <p className="sn-cap">Clear after</p>
        <Lens className="seg sn-seg" dep={clear}>{CLEAR.map(([k, l]) => <button key={k} type="button" className={clear === k ? 'on' : ''} onClick={() => setClear(k)}>{l}</button>)}</Lens>
        <button type="submit" className="sn-go" disabled={busy || !(any || was)}>Save</button>
        {err && <p className="auth-err">{err}</p>}
      </form>
    </Modal>
    {picking && <OnTop><div className="sn-kb"><Suspense fallback={null}><GifPick me={me} btn={face} under gifs={false} ours={featOn('moji')} onEmoji={pick} onClose={shut} onError={setErr} /></Suspense></div></OnTop>}
    </>
  )
}
