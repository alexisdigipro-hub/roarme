import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react'
import { Modal, I, calm } from './ui.jsx'
import lockShut from './assets/cap/lock.webp'
import lockOpen from './assets/cap/lock-open.webp'
import { supabase, errText } from './lib.js'
import { locale, tr } from './i18n.js'
import { deviceAsk, deviceName } from './lock.jsx'
import { FACE, CapsuleKey } from './capsuleKey.jsx'

const LocationPicker = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationPicker })))

/* Locked Message (Alex, 20 Nov: "a message that opens when it should: locked until a time, or until you reach a place").
   The message carries only '🔒 Locked message' and file.capsule { at } or { place: { name, lat, lng, r } }; the words go to
   roar_capsules (supabase/capsules.sql) and come back through roar_capsule_open only when the time has come or the phone
   is inside the place's circle. The sender always reads their own.
   With { face: true } it also asks for the reader's Face ID, every time the chat is opened (Alex, 27 Dec 2026, version 2 of the
   sample https://claude.ai/artifact/FFtqgNwhJnUsaWwbYzpXQk; supabase/capsule-face.sql, capsuleKey.jsx where there is none). */
export const CAPSULE_BODY = '🔒 Locked message'
const FACE_WHY = 'Update RoarMe to open it.' // roar_capsule_open's answer when only the face is missing; an app from before shows it
const RADII = [[100, '100 m'], [300, '300 m'], [1000, '1 km'], [5000, '5 km']]
const pad = (n) => String(n).padStart(2, '0')
const localValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
const whenOf = (iso) => new Date(iso).toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const left = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000))
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`
}

export function CapsuleWindow({ text, onClose, onSend }) {
  const [words, setWords] = useState(text || '')
  const [how, setHow] = useState('time')
  const [at, setAt] = useState(() => localValue(new Date(Date.now() + 3600e3)))
  const [place, setPlace] = useState(null)
  const [r, setR] = useState(300)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [face, setFace] = useState(false)
  const when = new Date(at)
  const ok = words.trim() && (how === 'time' ? when > new Date() : !!place)
  const go = async () => {
    setBusy(true); setErr('')
    const e = await onSend({ words: words.trim(), at: how === 'time' ? when.toISOString() : null, place: how === 'place' ? { ...place, r } : null, face })
    setBusy(false)
    if (e) setErr(e)
  }
  return (
    <Modal title="Locked Message" onClose={onClose}>
      <div className="cap-new">
        <p className="cap-hint">The message stays locked until the time comes or they reach the place you choose.</p>
        <textarea className="cap-words" rows={4} maxLength={4000} value={words} onChange={(e) => setWords(e.target.value)} placeholder="Write the message…" autoFocus={!text} />
        <div className="seg cap-seg">
          <button type="button" className={how === 'time' ? 'on' : ''} onClick={() => setHow('time')}>{I.timer}<span>At a Time</span></button>
          <button type="button" className={how === 'place' ? 'on' : ''} onClick={() => setHow('place')}>{I.place}<span>At a Place</span></button>
        </div>
        {how === 'time' ? (
          <label className="cap-field"><span>Opens</span><input type="datetime-local" value={at} min={localValue(new Date())} onChange={(e) => setAt(e.target.value)} /></label>
        ) : (
          <>
            <button type="button" className="pill-btn cap-place" onClick={() => setPicking(true)}>{I.place}<span>{place ? (place.name || 'Chosen place') : 'Choose a Place'}</span></button>
            <div className="cap-radius"><span>Opens within</span><div className="st-pills">{RADII.map(([v, l]) => <button key={v} type="button" className={`pill-btn${r === v ? ' on' : ''}`} onClick={() => setR(v)}>{l}</button>)}</div></div>
          </>
        )}
        {err && <p className="auth-err">{err}</p>}
        <div className="cap-two">
          <button type="button" className={`cap-fbtn${face ? ' on' : ''}`} aria-label="Face ID" title="Opens with Face ID" aria-pressed={face} onClick={() => setFace(!face)}>{FACE}</button>
          <button type="button" className="pill-btn cap-go" disabled={!ok || busy} onClick={go}>{I.lock}<span>{face ? 'Send with Face ID' : 'Send Locked Message'}</span></button>
        </div>
      </div>
      {picking && <Suspense fallback={null}><LocationPicker title="Where It Opens" sendLabel="Choose This Place" onClose={() => setPicking(false)} onSend={(loc) => { setPlace(loc); setPicking(false) }} /></Suspense>}
    </Modal>
  )
}

/* The card in the chat (Alex, 27 Dec 2026: "no symmetry, no graphics; it should look more expensive", version 2 of the sample
   https://claude.ai/artifact/2Fk8Nvr9PpATBCfHEYDFno): a chrome padlock with a watch in it, everything centred. The hands stand at
   the hour it opens, the thin arc is what is left (of the last minute, or of twelve hours) and the second hand reaches twelve as
   it opens. Then the shackle comes up, the padlock goes small on the card's top edge and the words stand under it. */
const arc = (f) => { const a = Math.min(.9999, f) * 2 * Math.PI; return f > 0 ? `M50 4A46 46 0 ${f > .5 ? 1 : 0} 1 ${50 + 46 * Math.sin(a)} ${50 - 46 * Math.cos(a)}` : '' }
const hand = (len, w) => `M${50 - w / 2} 55L${50 - w / 2 + .5} ${50 - len}L50 ${50 - len - 2.5}L${50 + w / 2 - .5} ${50 - len}L${50 + w / 2} 55Z`
function CapLock({ at, sec, open, hop, face }) {
  const steel = `cap${useId().replace(/:/g, '')}`
  const d = at && new Date(at), m = d ? d.getMinutes() : 0, h = d ? (d.getHours() % 12) + m / 60 : 0
  return (
    <span className={`cap-lock${open ? ' un' : ''}${hop ? ' hop' : ''}`} aria-hidden="true">
      <img src={lockShut} alt="" draggable="false" /><img src={lockOpen} alt="" draggable="false" />
      <svg viewBox="0 0 100 100">
        {face ? <>
          <circle cx="50" cy="50" r="40" fill="#141417" /><g className="cap-fg" transform="translate(23 23) scale(2.25)">{FACE.props.children}</g>
        </> : d ? <>
          <defs><linearGradient id={steel} x1="0" x2="1"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#eceef2" /><stop offset=".52" stopColor="#a7abb4" /><stop offset="1" stopColor="#d9dce2" /></linearGradient></defs>
          <path className="cap-arc" d={arc(sec < 60 ? sec / 60 : sec / 43200)} />
          <path d={hand(23, 5.5)} fill={`url(#${steel})`} transform={`rotate(${h * 30} 50 50)`} />
          <path d={hand(36, 4)} fill={`url(#${steel})`} transform={`rotate(${m * 6} 50 50)`} />
          <g className="cap-sec" style={{ transform: `rotate(${-sec * 6}deg)` }}><path d="M50 61V11" /></g>
          <circle cx="50" cy="50" r="3.2" fill="#e9ebef" /><circle cx="50" cy="50" r="1.3" fill="#1a1b1f" />
        </> : <>
          <circle cx="50" cy="50" r="27" fill="#141417" />
          <path className="cap-pin" d="M50 74S68 57 68 43.5a18 18 0 0 0-36 0C32 57 50 74 50 74z" /><circle cx="50" cy="43.5" r="6.5" fill="#141417" />
        </>}
      </svg>
    </span>
  )
}
const When = ({ at }) => {
  const d = new Date(at)
  return d.toDateString() === new Date().toDateString() ? <><span>today</span>{`, ${pad(d.getHours())}:${pad(d.getMinutes())}`}</> : whenOf(at)
}
// words already opened here, so a chat that is opened again shows them at once (never the sender's own before their time)
const read = new Map()
// one's own words, kept as they are sent: the message reaches the chat a moment before its words are in the cloud
const own = new Map()
export const keepWords = (id, words) => own.set(id, words)

export function CapsuleCard({ id, cap, mine }) {
  const due = cap?.at ? new Date(cap.at).getTime() : null
  const [body, setBody] = useState(() => (mine && own.get(id)) || read.get(id) || null)
  const [why, setWhy] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [turning, setTurning] = useState(false) // the shackle is coming up, the words are here
  const [popped, setPopped] = useState(false)
  const [held, setHeld] = useState(null) // its time or place has come, only the face is missing: where it was asked from
  const [keyOpen, setKeyOpen] = useState(false)
  const [late] = useState(() => !!due && due <= Date.now())
  const wait = useRef(0)
  const tries = useRef(0)
  useEffect(() => () => clearTimeout(wait.current), [])
  const ask = async (la = null, lo = null, live = false, face = false) => {
    const { data, error } = await supabase.rpc(face ? 'roar_capsule_face' : 'roar_capsule_open', { msg: id, la, lo })
    if (error) { setWhy(errText(error)); return }
    const row = Array.isArray(data) ? data[0] : data
    if (!row?.body) {
      // just sent: the words come a moment after the message, so ask again before saying they are not there
      if (mine && tries.current < 4) { const ms = [400, 1200, 3000, 6000][tries.current++]; wait.current = setTimeout(() => { const w = own.get(id); if (w) setBody(w); else ask() }, ms); return }
      if (cap?.face && row?.why === FACE_WHY) { setHeld([la, lo]); setWhy(''); return }
      setWhy(row?.why || ''); return
    }
    setWhy('')
    if (row.why !== 'mine' && !cap?.face) read.set(id, row.body)
    if (!live || row.why === 'mine' || calm()) { setBody(row.body); return }
    setTurning(true)
    wait.current = setTimeout(() => { setTurning(false); setPopped(true); setBody(row.body) }, 800)
  }
  useEffect(() => { if (body === null && (mine || (due && due <= Date.now()))) ask() }, [id])
  const past = !due || due <= now
  useEffect(() => {
    if (past) return
    let again = 0
    const t = setInterval(() => {
      const n = Date.now(); setNow(n)
      if (n < due) return
      clearInterval(t)
      // the server's clock may be a moment behind this one: ask once more if it still says locked
      if (!mine) { ask(null, null, true); again = setTimeout(() => { if (!read.has(id)) ask(null, null, true) }, 4000) }
    }, 1000)
    return () => { clearInterval(t); if (Date.now() < due) clearTimeout(again) }
  }, [due, past])
  const here = () => {
    if (!navigator.geolocation) { setWhy('Your location is not available here.'); return }
    setBusy(true); setWhy('')
    navigator.geolocation.getCurrentPosition(async (p) => { await ask(p.coords.latitude, p.coords.longitude, true); setBusy(false) },
      () => { setBusy(false); setWhy('Allow RoarMe to use your location to open it.') }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 })
  }
  // the padlock itself is the button: the face first, and where it is not there or did not pass, the password or a number by email
  const unlock = async () => {
    if (busy || turning) return
    setBusy(true); setWhy('')
    if (await deviceAsk(tr('Open the locked message'))) await ask(...held, true, true); else setKeyOpen(true)
    setBusy(false)
  }
  const far = /^far:(\d+)/.exec(why)
  const sec = due ? Math.max(0, Math.round((due - now) / 1000)) : 0
  const lit = body !== null || mine || (late && !why && !cap?.face) // the sender's own always shows its words; one already due is drawn open while they come
  const place = cap?.place?.name || ''
  const r = cap?.place ? (cap.place.r >= 1000 ? `${cap.place.r / 1000} km` : `${cap.place.r} m`) : ''
  const note = why && !['locked', 'gone', 'no'].includes(why) && (far ? <small className="cap-far">You are {Number(far[1]) >= 1000 ? `${(Number(far[1]) / 1000).toFixed(1)} km` : `${far[1]} m`} away.</small> : <small className="cap-far">{why}</small>)
  if (lit) return (
    <div className={`cap-card open${popped ? ' popped' : ''}${body?.length > 140 || /\n/.test(body || '') ? ' long' : ''}`}>
      <CapLock at={cap?.at} sec={sec} open={mine ? !!due && past : true} />
      {(body !== null || !why) && <><p className="cap-said" data-raw="">{body ?? '\u00a0'}</p><i className="cap-rule" /></>}
      <small className="cap-sub">{due ? <>{past ? 'Opened' : 'Opens'} <When at={cap.at} /></> : mine ? <>Opens within {r}{place && ` · ${place}`}</> : <>Opened{place && ` · ${place}`}</>}</small>
      {note}
    </div>
  )
  if (held) return (
    <div className={`cap-card cap-held${turning ? ' turning' : ''}`}>
      <button type="button" className="cap-tap" disabled={busy || turning} onClick={unlock} aria-label="Open Locked Message">
        <CapLock at={cap?.at} sec={0} face={!turning} open={turning} hop={turning} />
        <b className="cap-count cap-at">{deviceName() ? `Tap for ${deviceName()}` : 'Tap to Open'}</b>
      </button>
      <small className="cap-sub">{due ? <>Unlocked <When at={cap.at} /></> : place || 'Chosen place'}</small>
      {note}
      {keyOpen && <CapsuleKey onClose={() => setKeyOpen(false)} onOk={() => { setKeyOpen(false); ask(...held, true, true) }} />}
    </div>
  )
  return (
    <div className={`cap-card${turning ? ' turning' : ''}`}>
      <CapLock at={cap?.at} sec={sec} open={turning} hop={turning} />
      {due ? <b className="cap-count">{sec ? left(sec * 1000) : 'Now'}</b> : <b className="cap-count cap-at" data-raw={place ? '' : undefined}>{place || 'Chosen place'}</b>}
      <small className="cap-sub">{due ? <>Opens <When at={cap.at} /></> : <>Opens within {r}</>}</small>
      {cap?.face && <small className="cap-sub cap-wf">{FACE}<span>Face ID</span></small>}
      {!due && <button type="button" className="pill-btn cap-here" disabled={busy || turning} onClick={here}>{I.place}<span>{busy ? 'Checking…' : "I'm Here"}</span></button>}
      {note}
    </div>
  )
}
