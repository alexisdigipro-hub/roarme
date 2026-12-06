/* Sign in on a computer with the phone (Alex, 30 Nov: "Devices as Telegram's, with the QR"; supabase/qr-login.sql,
   Edge Function roar-qr). The computer's sign-in shows a QR code (QrSignIn): a fresh code every two minutes, asked about
   every 2 s. On the phone Settings > Devices > Link a Device opens the camera (QrScan), reads the code with jsQR
   (public/vendor/jsQR.js, loaded only then, nothing from another site), shows which computer it is and, on Sign In,
   approves it for this account; the computer then gets a one-time sign-in and opens RoarMe. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL, errText, haptic, supabase } from './lib.js'
import { qrPath } from './qr.js'
import { takeInviteUrl } from './invite.jsx'

// a person's QR (contactQr.jsx) holds their link on RoarMe's own address
const PERSON_HOSTS = ['roarme.app', 'www.roarme.app', 'alexisdigipro-hub.github.io']

const FN = `${SUPABASE_URL}/functions/v1/roar-qr`
const PREFIX = 'RM-QR:'
async function qrCall(body, signedIn) {
  let auth = SUPABASE_KEY
  if (signedIn) { const { data } = await supabase.auth.getSession(); auth = data.session?.access_token || SUPABASE_KEY }
  const r = await fetch(FN, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Something went wrong')
  return j
}

// a readable name for the computer from its browser's own description
export function deviceName(ua = '') {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Computer'
  const app = /Electron/.test(ua) ? 'RoarMe app' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  return `${app} on ${os}`
}

/* the computer: the code, renewed before it runs out, and the sign-in once the phone says yes */
export function QrSignIn({ onBack }) {
  const [code, setCode] = useState(null) // { id, secret }
  const [state, setState] = useState('load') // load | show | ok | err
  const [err, setErr] = useState('')
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  useEffect(() => {
    let timer = 0
    let made = 0
    let cur = null
    const fresh = async () => {
      try {
        cur = await qrCall({ action: 'new' })
        made = Date.now()
        if (!alive.current) return
        setCode(cur); setState('show'); setErr('')
      } catch (e) { if (alive.current) { setState('err'); setErr(errText(e)) } }
    }
    const tick = async () => {
      if (!alive.current) return
      if (!cur || Date.now() - made > 110000) await fresh()
      else {
        try {
          const r = await qrCall({ action: 'poll', id: cur.id, secret: cur.secret })
          if (r.state === 'ok') {
            setState('ok')
            let { error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' })
            if (error) ({ error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'email' }))
            if (error && alive.current) { setState('err'); setErr(errText(error)) }
            return
          }
          if (r.state === 'gone') await fresh()
        } catch { /* a missed beat: the next one asks again */ }
      }
      timer = setTimeout(tick, 2000)
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  const qr = useMemo(() => (code ? qrPath(`${PREFIX}${code.id}.${code.secret}`) : null), [code])
  return (
    <div className="auth-card qrl">
      <h1>Sign in with your phone</h1>
      <div className="qrl-code">
        {qr ? (
          <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR code to sign in" shapeRendering="crispEdges">
            <rect width={qr.size} height={qr.size} fill="#fff" /><path d={qr.d} fill="#111" />
          </svg>
        ) : <span className="qrl-wait" />}
        {state === 'ok' && <span className="qrl-ok">✓</span>}
      </div>
      <ol className="qrl-steps">
        <li>Open RoarMe on your phone</li>
        <li>Go to Settings, then Devices</li>
        <li>Tap Link a Device and point the phone at this code</li>
      </ol>
      {err && <p className="auth-err">{err}</p>}
      <div className="auth-links"><button type="button" onClick={onBack}>Sign in with Email Instead</button></div>
    </div>
  )
}

let jsqr = null
const loadJsQR = () => jsqr || (jsqr = new Promise((ok, no) => {
  if (window.jsQR) { ok(window.jsQR); return }
  const s = document.createElement('script')
  s.src = new URL('vendor/jsQR.js', document.baseURI).href
  s.onload = () => (window.jsQR ? ok(window.jsQR) : no(new Error('The code reader did not load')))
  s.onerror = () => { jsqr = null; no(new Error('The code reader did not load')) }
  document.head.appendChild(s)
}))

/* the phone: the camera, the code read, which computer, and Sign In */
/* any: Contacts > + > Scan QR Code (Alex, 6 Dec 2026): a person's QR opens the chat with them; a computer's sign-in
   code still asks Sign In; anything else says it is not a RoarMe code */
export function QrScan({ onClose, toast, any = false }) {
  const video = useRef(null)
  const [stage, setStage] = useState('scan') // scan | ask | busy | done | err
  const [found, setFound] = useState(null) // { id, secret, ua }
  const [err, setErr] = useState('')
  useEffect(() => {
    let stream = null
    let raf = 0
    let stop = false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ;(async () => {
      try {
        const read = await loadJsQR()
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        if (stop) { stream.getTracks().forEach((t) => t.stop()); return }
        const v = video.current
        v.srcObject = stream
        await v.play().catch(() => {})
        let last = 0
        const look = async (t) => {
          if (stop) return
          raf = requestAnimationFrame(look)
          if (t - last < 220 || !v.videoWidth) return
          last = t
          const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w)
          canvas.width = w; canvas.height = h
          ctx.drawImage(v, 0, 0, w, h)
          const hit = read(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
          const text = hit?.data || ''
          if (any && text && !text.startsWith(PREFIX)) {
            let host = ''
            try { host = new URL(text).hostname } catch { /* not a link */ }
            stop = true
            cancelAnimationFrame(raf)
            haptic(14)
            if (PERSON_HOSTS.includes(host) && takeInviteUrl(text)) { onClose(); return }
            setErr('This is not a RoarMe QR code.'); setStage('err')
            return
          }
          if (!text.startsWith(PREFIX)) return
          const [id, secret] = text.slice(PREFIX.length).split('.')
          stop = true
          cancelAnimationFrame(raf)
          haptic(14)
          try {
            const p = await qrCall({ action: 'peek', id, secret }, true)
            setFound({ id, secret, ua: p.ua }); setStage('ask')
          } catch (e) { setErr(errText(e)); setStage('err') }
        }
        raf = requestAnimationFrame(look)
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? 'RoarMe needs the camera to read the code. Allow it in Settings.' : errText(e))
        setStage('err')
      }
    })()
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])
  const approve = async () => {
    setStage('busy')
    try {
      await qrCall({ action: 'approve', id: found.id, secret: found.secret }, true)
      haptic(14); setStage('done')
      setTimeout(() => { onClose(); toast?.('Signed in on your computer') }, 1400)
    } catch (e) { setErr(errText(e)); setStage('err') }
  }
  return (
    <div className="qrs" role="dialog" aria-label={any ? 'Scan QR Code' : 'Link a device'}>
      <video ref={video} className="qrs-video" playsInline muted />
      <div className="qrs-veil" />
      <button type="button" className="round qrs-x" aria-label="Close" onClick={onClose}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      {stage === 'scan' && <><div className="qrs-frame" /><p className="qrs-hint">{any ? 'Point the camera at a RoarMe QR code' : 'Point the camera at the QR code on your computer'}</p></>}
      {stage !== 'scan' && (
        <div className="qrs-card">
          {(stage === 'ask' || stage === 'busy') && found && <>
            <b>Sign in on this device?</b>
            <span>{deviceName(found.ua)}</span>
            <small>It will be signed in to your account, as this phone is.</small>
            <div className="qrs-acts">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-main" disabled={stage === 'busy'} onClick={approve}>{stage === 'busy' ? '…' : 'Sign In'}</button>
            </div>
          </>}
          {stage === 'done' && <><b className="qrs-done">✓ Signed in</b><span>RoarMe is open on your computer.</span></>}
          {stage === 'err' && <><b>{any ? 'Could not read it' : 'Could not link'}</b><span>{err}</span><div className="qrs-acts"><button type="button" className="btn btn-main" onClick={onClose}>Close</button></div></>}
        </div>
      )}
    </div>
  )
}
