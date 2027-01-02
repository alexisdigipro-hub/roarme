/* Two-Step Verification, Settings > Account: an authenticator app gives a 6-digit code after the password.
   Turning it on is a window with one thing at a time (Alex, 2 Jan 2027, "65"): first the key goes into the phone's own
   Passwords with one button, then the six digits, and it turns on with the last one. Classes tfs-. */
import { useEffect, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, supabase } from './lib.js'
import { I, Modal, svg } from './ui.jsx'
import { isIOS } from './push.js'
import { FULL } from './fullIcons.jsx'

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const android = /Android/i.test(ua)
const phone = isIOS() || android
const mac = !phone && /Mac OS X/.test(ua)
// Apple's own address puts the key straight into Passwords; on Android any authenticator app answers the usual one.
// The Mac app opens it from the version whose preload says so (passwords); older ones would do nothing
const canOpen = phone || (mac && (!window.roarDesktop || !!window.roarDesktop.passwords))
const openUrl = (uri) => (android ? uri : uri.replace(/^otpauth:/i, 'apple-otpauth:'))

// A setup not finished stays for ten minutes, in memory only: the trip to Passwords can lock RoarMe or close this page,
// and a new key would make the one just saved there useless. Cancel forgets it, so the next start brings a new key
let kept = null
const KEEP = 10 * 60 * 1000

export function TwoStep({ toast }) {
  const [state, setState] = useState(null) // null loading · { on, factorId }
  const [setup, setSetup] = useState(null) // { id, qr, secret, uri, step, at }
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async () => {
    const { data } = await supabase.auth.mfa.listFactors()
    const f = (data?.totp || []).find((x) => x.status === 'verified')
    setState(f ? { on: true, factorId: f.id } : { on: false })
  }
  useEffect(() => { load() }, [])
  const put = (s) => { kept = s; setSetup(s) }
  const start = async () => {
    if (busy) return
    setErr(''); setBusy(true)
    try {
      const { data: all, error: no } = await supabase.auth.mfa.listFactors()
      if (no) { setErr(errText(no)); return }
      if (kept && Date.now() - kept.at < KEEP && (all?.all || []).some((x) => x.id === kept.id)) { setSetup(kept); return }
      // leftovers from a setup that was not finished
      for (const f of (all?.all || []).filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
      // the issuer is our address: Passwords uses it to find the account it belongs to
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'roarme.app', friendlyName: `RoarMe ${new Date().toISOString().slice(0, 16)}` })
      if (error) { setErr(errText(error)); return }
      put({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri, step: 1, at: Date.now() })
    } finally { setBusy(false) }
  }
  const turnOff = async () => {
    if (!(await sure('Turn off two-step verification? Signing in will need only your password.'))) return
    const { error } = await supabase.auth.mfa.unenroll({ factorId: state.factorId })
    if (error) { toast(errText(error)); return }
    await supabase.auth.refreshSession()
    toast('Two-step verification is off'); load()
  }
  return (
    <section className="set-sec">
      <h4>Two-step verification</h4>
      <div className="set-box">
        {state === null && <div className="set-row"><span className="set-text muted">Loading…</span></div>}
        {state?.on === true && (
          <div className="set-row">
            <span className="set-text">Two-Step Verification<small>On · an authenticator app is linked</small></span>
            <button type="button" className="btn btn-sm btn-danger" onClick={turnOff}>Turn off</button>
          </div>
        )}
        {state?.on === false && <button type="button" className="set-row set-pick" onClick={start}><span className="set-text">Two-Step Verification</span><small className="set-val">Off</small><i className="set-chev">{I.right}</i></button>}
        {err && <div className="set-row"><p className="auth-err">{err}</p></div>}
      </div>
      <p className="set-note">After your password, RoarMe also asks for a 6-digit code.</p>
      {setup && <Setup s={setup} toast={toast} step={(n) => put({ ...setup, step: n })} onClose={() => setSetup(null)} onCancel={() => put(null)}
        onDone={() => { put(null); toast('Two-step verification is on'); load() }} />}
    </section>
  )
}

function Setup({ s, step, onClose, onCancel, onDone, toast }) {
  const [qr, setQr] = useState(!phone)
  const copy = async () => { try { await navigator.clipboard.writeText(s.secret); toast('Key copied') } catch { toast('Copy did not work here') } }
  // the page goes on a moment later: a link taken off the page at once would not open
  const went = () => { if (phone) setTimeout(() => step(2), 500) }
  const open = canOpen && <a className={`btn${phone ? ' btn-main tfs-big' : ''}`} href={openUrl(s.uri)} onClick={went}>{android ? 'Open Authenticator' : 'Add to Passwords'}</a>
  const first = (
    <>
      {phone && <span className="tfs-hero">{svg(FULL.lock, 30)}</span>}
      <h5>{!phone ? 'Scan with your phone' : android ? 'Save the key in your authenticator' : 'Save RoarMe in Passwords'}</h5>
      <p>{phone ? 'The key goes in by itself.' : 'Point its camera here and save the code.'}</p>
      {phone && open}
      {qr && <img className="tfs-qr" src={s.qr} alt="QR code for your authenticator app" />}
      <div className={`tfs-two${!phone && !open ? ' one' : ''}`}>
        <button type="button" className="btn" onClick={copy}>Copy Key</button>
        {phone ? <button type="button" className="btn" onClick={() => setQr(!qr)}>{qr ? 'Hide QR' : 'QR Code'}</button> : open}
      </div>
      <div className="tfs-two">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="button" className={`btn${phone ? '' : ' btn-main'}`} onClick={() => step(2)}>Next</button>
      </div>
    </>
  )
  return (
    <Modal title="Two-Step Verification" onClose={onClose}>
      <div className="tfs">
        {s.step === 1 ? first : <Digits id={s.id} back={() => step(1)} onDone={onDone} toast={toast} />}
        <div className="tfs-dots" aria-hidden="true"><b className={s.step === 1 ? 'on' : ''} /><b className={s.step === 2 ? 'on' : ''} /></div>
      </div>
    </Modal>
  )
}

/* six boxes over one field, so the phone can fill the whole code in at once */
function Digits({ id, back, onDone, toast }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const on = useRef(false) // asked already: one code goes up once
  const field = useRef(null)
  const put = async (v) => {
    if (on.current) return
    const c = v.replace(/\D/g, '').slice(0, 6)
    setCode(c); setErr('')
    if (c.length !== 6) return
    on.current = true; setBusy(true)
    let error
    try { ({ error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: c })) } catch (e) { error = e }
    on.current = false; setBusy(false)
    if (!error) { onDone(); return }
    setErr(/invalid totp/i.test(error.message || '') ? 'That code is not right. Try the new one.' : errText(error)); setCode('')
    field.current?.focus()
  }
  const paste = async () => {
    try { put(await navigator.clipboard.readText()) } catch { toast('Paste did not work here') }
  }
  return (
    <>
      <span className="tfs-hero">{svg(FULL.lock, 30)}</span>
      <h5>Type the 6 digits</h5>
      <p>It turns on with the last one.</p>
      <div className={`tfs-cells${busy ? ' busy' : ''}`} data-raw="">
        {[0, 1, 2, 3, 4, 5].map((k) => <i key={k} className={k === Math.min(code.length, 5) ? 'at' : ''}>{code[k] || ''}</i>)}
        <input ref={field} inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => put(e.target.value)} aria-label="Code" />
      </div>
      {err && <p className="auth-err">{err}</p>}
      <div className="tfs-two">
        <button type="button" className="btn" onClick={back} disabled={busy}>Back</button>
        <button type="button" className="btn" onClick={paste} disabled={busy}>Paste</button>
      </div>
    </>
  )
}
