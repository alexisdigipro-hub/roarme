import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Modal } from './ui.jsx'
import { supabase, SUPABASE_URL, SUPABASE_KEY, errText } from './lib.js'

/* A Locked Message sent with Face ID, on a device that has none (Windows, the web, a Mac without Touch ID) or where it did not
   pass (Alex, 27 Dec 2026): the RoarMe password opens it, or a six-digit number sent to one's own email, since who signs in
   with Apple or Google may have no password. So such a message is never stuck shut. */
export const FACE = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M8.300 9v1.500M15.700 9v1.500M12.300 9v4.200h-1.200M8.800 16c1.800 1.500 4.600 1.500 6.400 0" /></svg>

// the password is tried on a client of its own that keeps nothing, so the open sign-in (and its two-step) stays as it is
const passOk = async (password) => {
  const { data } = await supabase.auth.getUser()
  const email = data?.user?.email
  if (!email) return 'Check your connection.'
  const c = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'roar-key-try', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { error } = await c.auth.signInWithPassword({ email, password })
  if (error) return error.code === 'invalid_credentials' || /invalid login/i.test(error.message) ? 'That is not your password.' : errText(error)
  await c.auth.signOut({ scope: 'local' }).catch(() => {})
  return ''
}

export function CapsuleKey({ onClose, onOk }) {
  const [way, setWay] = useState(null) // 'pass' | 'mail'
  const [has, setHas] = useState(false)
  const [to, setTo] = useState('')
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { supabase.rpc('roar_has_password').then(({ data }) => { setHas(!!data); setWay(data ? 'pass' : 'mail') }, () => setWay('mail')) }, [])
  const mail = async () => {
    setBusy(true); setErr('')
    const { data, error } = await supabase.functions.invoke('roar-code', { body: {} })
    setBusy(false)
    if (error || !data?.to) { setErr(data?.error || 'The email could not be sent.'); return }
    setTo(data.to); setV('')
  }
  const go = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setErr('')
    let bad
    if (way === 'pass') bad = await passOk(v)
    else {
      const { data, error } = await supabase.rpc('roar_code_ok', { code: v })
      bad = error ? errText(error) : data ? '' : 'That number is not right.'
    }
    setBusy(false)
    if (bad) { setErr(bad); setV(''); return }
    onOk()
  }
  const swap = (w) => { setWay(w); setV(''); setErr('') }
  const typing = way === 'pass' || to
  return (
    <Modal title="Locked Message" onClose={onClose}>
      <form className="cap-new cap-key" onSubmit={go}>
        <p className="cap-hint">{way === null ? '\u00a0' : way === 'pass' ? 'Type your RoarMe password to open it.' : to ? <>Type the number we sent to <span data-raw="">{to}</span></> : 'We send a number to your email and it opens with that.'}</p>
        {way === 'pass' && <input key="p" className="input" type="password" autoComplete="current-password" value={v} onChange={(e) => setV(e.target.value)} placeholder="Password" aria-label="Password" autoFocus />}
        {way === 'mail' && to && <input key="m" className="input cap-num" inputMode="numeric" autoComplete="one-time-code" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" aria-label="Number" autoFocus />}
        {err && <p className="auth-err">{err}</p>}
        {typing ? <button type="submit" className="pill-btn cap-go" disabled={busy || (way === 'pass' ? !v : v.length < 6)}><span>{busy ? 'Checking…' : 'Open'}</span></button>
          : way === 'mail' && <button type="button" className="pill-btn cap-go" disabled={busy} onClick={mail}><span>Send Number</span></button>}
        {way === 'pass' && <button type="button" className="pill-btn cap-other" onClick={() => swap('mail')}><span>Use Email</span></button>}
        {way === 'mail' && has && <button type="button" className="pill-btn cap-other" onClick={() => swap('pass')}><span>Use Password</span></button>}
      </form>
    </Modal>
  )
}
