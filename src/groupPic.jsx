// Create with AI (Alex, 28 Dec 2026): a group's picture made from its name, or from one's own words, by the worker roarme-ai
// (cloudflare/roarme-ai.js, do=pic; how many a day: supabase/group-pic.sql). Asks before anything is sent (App Review 5.1.2).
import { useEffect, useRef, useState } from 'react'
import { supabase } from './lib.js'
import { Modal } from './ui.jsx'

const AI = 'https://roarme-ai.alexisdigipro.workers.dev/?do=pic'
const OK = 'roarme-aipic-ok'
const said = () => { try { return !!localStorage.getItem(OK) } catch { return false } }

async function make(text) {
  let r
  const { data } = await supabase.auth.getSession()
  try { r = await fetch(AI, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify({ text }) }) } catch { throw new Error('Try again in a minute.') } // no line
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.image) throw new Error(d.error || 'Try again in a minute.')
  const img = new Image()
  img.src = `data:image/${d.image.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,${d.image}`
  await img.decode()
  return img
}

// the size every group photo has (CropModal)
const toFile = (img) => new Promise((ok) => {
  const c = document.createElement('canvas')
  c.width = c.height = 400
  const g = c.getContext('2d')
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, 0, 0, 400, 400)
  c.toBlob((b) => ok(b && new File([b], 'photo.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.9)
})

export function GroupPic({ title, onDone, onClose }) {
  const [ok, setOk] = useState(said)
  const [words, setWords] = useState(title || '')
  const [img, setImg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const live = useRef(true), going = useRef(false)
  const go = async () => {
    const t = words.trim()
    if (!t || going.current) return
    going.current = true
    setBusy(true); setErr('')
    try { const i = await make(t); if (live.current) setImg(i) } catch (e) { if (live.current) setErr(e.message) }
    going.current = false
    if (live.current) setBusy(false)
  }
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  useEffect(() => { if (ok) go() }, [ok]) // eslint-disable-line react-hooks/exhaustive-deps
  const use = async () => { const f = await toFile(img); if (f && live.current) onDone(f) }
  if (!ok) {
    return (
      <Modal title="Create with AI" onClose={onClose} foot={<><button type="button" className="btn" onClick={onClose}>Not Now</button><button type="button" className="btn btn-main" onClick={() => { try { localStorage.setItem(OK, '1') } catch { /* private */ } setOk(true) }}>Continue</button></>}>
        <p className="gpa-ask">To make the picture, RoarMe sends the group's name, or the words you type, to Cloudflare's AI. They are not kept and train no AI.</p>
      </Modal>
    )
  }
  return (
    <Modal title="Create with AI" onClose={onClose} foot={<><button type="button" className="btn" onClick={go} disabled={busy || !words.trim()}>New Picture</button><button type="button" className="btn btn-main" onClick={use} disabled={busy || !img}>Use</button></>}>
      <div className="gpa">
        <div className={`gpa-pic${busy ? ' busy' : ''}`} aria-busy={busy}>
          {img && <img src={img.src} alt="" draggable={false} />}
          {busy && <span>Making it…</span>}
        </div>
        <input className="gpa-in" value={words} maxLength={200} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); go() } }} placeholder="What should it show?" aria-label="What should it show?" enterKeyHint="go" />
        {err && <p className="auth-err">{err}</p>}
      </div>
    </Modal>
  )
}
