import { Suspense, useEffect, useRef, useState } from 'react'
import { accounts, addingAccount, cancelAdd } from './accounts.js'
import { USERNAME_RE, appUrl, cleanUsername, errText, supabase } from './lib.js'
import { Wordmark } from './ui.jsx'
import { pendingInvite } from './invite.jsx'
import { COUNTRIES, PhoneField, authProviders, smsErr, toE164, usePhoneAuth } from './phone.jsx'
import { useAuthBg } from './authBg.js'
import { legalTitle } from './legalTitle.js'
import { part } from './part.js'
import { QrSignIn } from './qrLogin.jsx'
import { inApp, onPhone } from './push.js'
import { FULL } from './fullIcons.jsx'
import { appConf, useAppConf } from './appConf.js'
import { MAIL_APP } from './mailOnly.js'

const LegalDoc = part(() => import('./legal.jsx').then((m) => ({ default: m.LegalDoc })))

// the signs inside the fields (Alex, 21 Nov): an envelope, and the eye that shows or hides the password
const MAIL_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.mail}</svg>
const EYE_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.eye}</svg>
const EYE_OFF_I = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.eyeOff}</svg>
function PwField({ label, value, onChange, autoComplete, placeholder = 'Password' }) {
  const [shown, setShown] = useState(false)
  return (
    <label className="field">
      <span>{label}</span>
      <input className="input" type={shown ? 'text' : 'password'} autoComplete={autoComplete} required value={value} onChange={onChange} placeholder={placeholder} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      <button type="button" className="lgx-ico" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown((v) => !v)}>{shown ? EYE_I : EYE_OFF_I}</button>
    </label>
  )
}

function Brand() {
  return (
    <div className="brand">
      <Wordmark by />
    </div>
  )
}

/* Sign in with a phone number (Alex, 14 Nov: "the main way, with email only an option for some"): the number, then the
   6-digit code from the SMS; the same two steps sign in and sign up. Shown first only while Supabase's phone sign-in is on. */
// Sign in with Apple and Google (Alex, 2 Dec, B of https://claude.ai/artifact/C9UspjfDywhr6NucRN7pbb): under Sign in,
// side by side; each shows only while Supabase has that way in turned on
export const APPLE_I = <svg width="18" height="20" viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.4c-1.8 3.2-.5 7.9 1.3 10.5.9 1.3 1.9 2.7 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.6 1-1.4 1.4-2.9 1.4-3-.1 0-2.7-1-2.7-4.3zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" /></svg>
export const GOOGLE_I = <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
// in the apps too (Alex, 2 Dec: "both everywhere, the app too"): the iPhone app asks Apple natively and opens Google in
// the system's browser sheet (mobile/ios-app/RoarAuth.swift); the computer apps open both in the computer's browser
// (desktop/main.js roar:oauth); either way Supabase comes back to roarme://auth-callback with the session
const QR_I = <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{FULL.qr}</svg>
const CALLBACK = 'roarme://auth-callback'
const iosAuth = (m, args) => { const C = window.Capacitor; return C?.Plugins?.RoarAuth?.[m]?.(args) || C?.nativePromise?.('RoarAuth', m, args) }
const iosAuthOn = () => !!window.Capacitor?.isPluginAvailable?.('RoarAuth')
const ssoHere = () => typeof window !== 'undefined' && (inApp() ? iosAuthOn() : (!window.roarDesktop || !!window.roarDesktop.oauth))
// the session out of the address Supabase came back to (#access_token… for the implicit flow, ?code= for PKCE)
async function takeCallback(url) {
  const u = new URL(url.replace(/^roarme:\/\//, 'https://x/'))
  const q = new URLSearchParams(u.hash.slice(1))
  u.searchParams.forEach((v, k) => { if (!q.has(k)) q.set(k, v) })
  if (q.get('error')) throw new Error(q.get('error_description') || q.get('error'))
  if (q.get('code')) { const { error } = await supabase.auth.exchangeCodeForSession(q.get('code')); if (error) throw error; return }
  const access_token = q.get('access_token'), refresh_token = q.get('refresh_token')
  if (!access_token || !refresh_token) throw new Error('Sign-in did not finish. Try again.')
  const { error } = await supabase.auth.setSession({ access_token, refresh_token })
  if (error) throw error
}
// true when signed in, false when the person stopped it
async function appSso(provider) {
  // (RoarMail's app asks Apple through the sheet as Google: its bundle id is not one of the Apple provider's Client IDs)
  if (inApp() && provider === 'apple' && !MAIL_APP) {
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
    const r = await iosAuth('apple', { nonce: raw })
    if (!r || r.cancelled) return false
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: r.token, nonce: raw })
    if (error) throw error
    // Apple gives the name only the first time: keep it as the account's name for Onboarding
    const name = [r.given, r.family].filter(Boolean).join(' ')
    if (name) supabase.auth.updateUser({ data: { full_name: name } }).catch(() => {})
    return true
  }
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: CALLBACK, skipBrowserRedirect: true } })
  if (error) throw error
  let back = null
  if (inApp()) { const r = await iosAuth('web', { url: data.url, scheme: 'roarme' }); back = r?.url || null }
  else back = await window.roarDesktop.oauth(data.url)
  if (!back) return false
  await takeCallback(back)
  return true
}
export function useSso() {
  const [on, setOn] = useState({ apple: false, google: false })
  useEffect(() => {
    if (!ssoHere()) return
    let live = true
    authProviders().then((x) => { if (live) setOn({ apple: !!x.apple, google: !!x.google }) })
    return () => { live = false }
  }, [])
  return on
}
// true when signed in at once (the apps); on the web the page goes to Apple or Google and comes back to this very page, where
// supabase-js reads the answer from the address (detectSessionInUrl)
export async function startSso(provider) {
  if (inApp() || window.roarDesktop) return appSso(provider)
  const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } })
  if (error) throw error
  return true
}
function SsoRow({ on, before, onErr }) {
  const [busy, setBusy] = useState('')
  if (!on.apple && !on.google) return null
  const go = async (provider) => {
    if (busy || (before && !before())) return
    setBusy(provider)
    onErr('')
    try { await startSso(provider); if (inApp() || window.roarDesktop) setBusy('') } catch (e) { setBusy(''); onErr(errText(e)) }
  }
  return (
    <>
      <div className="ax-or">or</div>
      <div className="ax-sso">
        {on.apple && <button type="button" className="ax-sso-b ax-apple" disabled={!!busy} onClick={() => go('apple')}>{APPLE_I}{busy === 'apple' ? '…' : 'Apple'}</button>}
        {on.google && <button type="button" className="ax-sso-b ax-google" disabled={!!busy} onClick={() => go('google')}>{GOOGLE_I}{busy === 'google' ? '…' : 'Google'}</button>}
      </div>
    </>
  )
}

export function Auth() {
  const conf = useAppConf()
  const bg = useAuthBg()
  const invitedBy = pendingInvite()
  const [mode, setMode] = useState('in') // in | up | forgot (the password form)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  // the two boxes on sign-up (Alex, 24 Nov: "with ticks, to be sure"): the Terms must be ticked, the emails may be
  const [agree, setAgree] = useState(false)
  const [news, setNews] = useState(false)
  const [nudge, setNudge] = useState(false)
  const sso = useSso()
  // the first screen is the photo with ROARME and two buttons; Sign in or Sign up slides the panel up (Alex, 26 Nov)
  const [shown, setShown] = useState(() => (invitedBy ? 'up' : null))
  const show = (m) => { setMode(m); setErr(''); setNote(''); setShown(m) }
  // the mobile number on sign-up, optional (Alex, 26 Nov); kept on the account and checked by SMS at the first entry
  const [cc, setCc] = useState(COUNTRIES[0][0])
  const [num, setNum] = useState('')
  const swipe = useRef(null)
  // the Terms and the Privacy Policy open over the page and close back to it (Alex, 26 Nov: "it throws you somewhere you cannot come back from")
  const [legal, setLegal] = useState(null)
  // a Confirm link from the email that could not be used (emailLink.js)
  useEffect(() => {
    const on = () => { setShown('in'); setMode('in'); setErr('This link has expired or was used already. Sign in, or ask for a new email.') }
    window.addEventListener('roarme-email-link', on)
    return () => window.removeEventListener('roarme-email-link', on)
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setNote(''); setBusy(true)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'up') {
        if (appConf().signup === false) throw new Error(CLOSED)
        if (password.length < 8) throw new Error('The password needs at least 8 characters.')
        const phone = num.trim() ? toE164(cc, num) : ''
        if (num.trim() && (!phone || phone.replace(/\D/g, '').length < 8)) throw new Error('Check the mobile number, or leave it empty.')
        if (!agree) { setNudge(true); setTimeout(() => setNudge(false), 700); throw new Error('Please agree to the Terms of Service and the Privacy Policy to continue.') }
        // when the person agreed, and whether they want the emails, kept on the account itself
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl(), data: { terms_at: new Date().toISOString(), news, ...(phone ? { phone_pending: { cc, num: num.trim() } } : {}) } } })
        if (error) throw error
        if (!data.session) setNote('Almost there: open the link we sent to your email, then sign in here.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() })
        if (error) throw error
        setNote('If there is an account with that email, a link to set a new password is on its way.')
      }
    } catch (x) {
      setErr(errText(x))
    } finally {
      setBusy(false)
    }
  }

  // Admin > Controls > New Sign-ups is off: said at once, before anything is typed (the database refuses it too)
  const shut = mode === 'up' && conf.signup === false
  // email and password, as RoarMe began (Alex, 14 Nov: the sign-in by a 6-digit email code is gone again)
  return (
    <div className={`auth ax${bg.tall ? ' auth-own' : ''}${bg.wide ? ' auth-wide' : ''}${shown ? ' open' : ''}`} style={{ ...(bg.tall && { '--auth-img': `url("${bg.tall}")` }), ...(bg.wide && { '--auth-wide': `url("${bg.wide}")` }) }}>
      <div className="ax-intro" aria-hidden={shown ? 'true' : undefined}>
        <div className="ax-wm"><Wordmark /></div>
        <div className="ax-acts">
          <button type="button" className="ax-b ax-in" tabIndex={shown ? -1 : 0} onClick={() => show('in')}>Sign in</button>
          <button type="button" className="ax-b ax-up" tabIndex={shown ? -1 : 0} onClick={() => show('up')}>Sign up</button>
        </div>
        {addingAccount() && accounts().length > 0 && <button type="button" className="ax-b ax-up ax-back" onClick={cancelAdd}>Back to Your Account</button>}
      </div>
      <div className="ax-sheet" onTouchStart={(e) => { swipe.current = { y: e.touches[0].clientY, top: e.currentTarget.scrollTop } }}
        onTouchEnd={(e) => { const s0 = swipe.current; swipe.current = null; if (s0 && s0.top <= 0 && e.changedTouches[0].clientY - s0.y > 90 && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) setShown(null) }}>
        <button type="button" className="ax-close" aria-label="Back" onClick={() => setShown(null)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg></button>
      {/* on a computer: sign in by scanning a QR code with the phone (qrLogin.jsx, Alex, 30 Nov) */}
      {mode === 'qr' ? <QrSignIn onBack={() => setMode('in')} /> : (
      <form className="auth-card" onSubmit={submit} onFocus={(e) => { const f = e.currentTarget; if (e.target.tagName === 'INPUT') setTimeout(() => f.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 380) }}>
        <Brand />
        {invitedBy && mode !== 'forgot' && <p className="auth-invite"><b>@{invitedBy}</b> invited you to RoarMe. {mode === 'up' ? 'Create your account and your chat opens.' : 'Sign in and your chat opens.'}</p>}
        {/* the sign-in screen is only the fields and the buttons (Alex, 14 Nov: "take out Welcome back and the words under it") */}
        {mode !== 'in' && <h1>{mode === 'up' ? 'Create your RoarAccount' : 'Forgot your password?'}</h1>}
        {shut && <p className="auth-sub">{CLOSED}</p>}
        {mode === 'forgot' && <p className="auth-sub">Type your email and we will send you a link.</p>}
        <label className="field">
          <span>Email</span>
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <i className="lgx-ico" aria-hidden="true">{MAIL_I}</i>
        </label>
        {mode !== 'forgot' && <PwField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} placeholder={mode === 'up' ? 'Password, 8 or more' : 'Password'} />}
        {mode === 'up' && !MAIL_APP && (
          <div className="ax-phone">
            <span className="ax-ptitle">OPTIONAL</span>
            <div className="phone-field">
              {/* the country as its code only (+30), the list keeps the names */}
              <label className="input ax-cc"><span>{`+${cc}`}</span><i aria-hidden="true">⌄</i>
                <select value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country">{COUNTRIES.map(([c, n]) => <option key={c + n} value={c}>{`+${c} ${n}`}</option>)}</select>
              </label>
              <input className="input" type="tel" inputMode="tel" autoComplete="tel-national" value={num} onChange={(e) => setNum(e.target.value.replace(/[^\d\s+()-]/g, ''))} placeholder="Mobile number" />
            </div>
            <small className="ax-pnote">So friends can find you, confirmed by SMS.</small>
          </div>
        )}
        {err && <p className="auth-err">{err}</p>}
        {note && <p className="auth-note">{note}</p>}
        {mode === 'up' && (
          <div className="auth-checks">
            <label className={`auth-check${nudge ? ' nudge' : ''}`}>
              <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); if (e.target.checked) setErr('') }} />
              <span className="auth-box" aria-hidden="true" />
              <span className="auth-check-t">I agree to the <a href={`${appUrl()}?legal=terms`} onClick={(e) => { e.preventDefault(); setLegal('terms') }}>Terms</a> and the <a href={`${appUrl()}?legal=privacy`} onClick={(e) => { e.preventDefault(); setLegal('privacy') }}>Privacy Policy</a>. No abuse tolerated.</span>
            </label>
            {!MAIL_APP && <label className="auth-check">
              <input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} />
              <span className="auth-box" aria-hidden="true" />
              <span className="auth-check-t">Send me RoarMe news by email.</span>
            </label>}
          </div>
        )}
        <button className="btn btn-main" disabled={busy || shut}>{busy ? '…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Sign up' : 'Send the link'}</button>
        {(mode === 'in' || mode === 'up') && <SsoRow on={sso} onErr={setErr} before={mode === 'up' ? () => { if (agree) return true; setNudge(true); setTimeout(() => setNudge(false), 700); setErr('Please agree to the Terms of Service and the Privacy Policy to continue.'); return false } : null} />}
        <div className="auth-links">
          {mode === 'in' && <><button type="button" onClick={() => { setMode('up'); setErr('') }}>Create an account</button><button type="button" onClick={() => setMode('forgot')}>Forgot password?</button></>}
          {/* adding one more account (accounts.js): the way back to the accounts already here */}
          {addingAccount() && accounts().length > 0 && <button type="button" className="auth-back" onClick={cancelAdd}>Back to Your Account</button>}
          {mode !== 'in' && <button type="button" onClick={() => setMode('in')}>I have an account, sign in</button>}
          {mode === 'in' && !onPhone() && <button type="button" className="qrl-go" onClick={() => { setMode('qr'); setErr('') }}>{QR_I}Sign in with QR Code</button>}
        </div>
      </form>
      )}
      </div>
      {legal && (
        <div className="ax-legal" role="dialog" aria-label={legalTitle(legal)}>
          <div className="ax-legal-head">
            <strong>{legalTitle(legal)}</strong>
            <button type="button" className="ax-close" aria-label="Close" onClick={() => setLegal(null)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          </div>
          <div className="ax-legal-body"><Suspense fallback={null}><LegalDoc doc={legal} /></Suspense></div>
        </div>
      )}
    </div>
  )
}

/* After the link in the "new password" email. */
export function NewPassword({ onDone }) {
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (password.length < 8) { setErr('The password needs at least 8 characters.'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setErr(errText(error))
    else onDone()
  }
  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <h1>Set a new password</h1>
        <PwField label="New password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="New password, at least 8 characters" />
        {err && <p className="auth-err">{err}</p>}
        <button className="btn btn-main" disabled={busy}>{busy ? '…' : 'Save'}</button>
      </form>
    </div>
  )
}

/* The first time (Alex, 14 Nov, after Wire's): two quiet steps, one field each, the arrow inside the field.
   First the @username people find you by (checked as you type), then the name they see. */
const GO = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>

const CLOSED = 'RoarMe is not taking new people right now. Try again another day.'

export function Onboarding({ user, onDone }) {
  const [step, setStep] = useState('user') // user | name | phone | code
  // a third step, optional (Alex, 15 Nov, as WhatsApp's): the mobile number, so friends find you from their contacts;
  // shown while Supabase's phone sign-in is on (Twilio Verify), checked with an SMS code, skippable
  const phoneOn = usePhoneAuth() && !MAIL_APP // no friends to find in the RoarMail app
  const [made, setMade] = useState(null) // the profile, once written
  // the number given on sign-up waits here, ready for its SMS code (Alex, 26 Nov)
  const pending = user.user_metadata?.phone_pending
  const [cc, setCc] = useState(() => (pending?.cc && COUNTRIES.some(([c]) => c === pending.cc) ? pending.cc : COUNTRIES[0][0]))
  const [num, setNum] = useState(() => pending?.num || '')
  const [code, setCode] = useState('')
  const [username, setUsername] = useState(() => cleanUsername((user.email || '').split('@')[0]))
  const [free, setFree] = useState(null) // null not checked · true · false (taken)
  // the name Google or Apple gave, ready in the field (it may still be changed or left empty)
  const [name, setName] = useState(() => String(user.user_metadata?.full_name || user.user_metadata?.name || '').slice(0, 64))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const okShape = USERNAME_RE.test(username)
  // is it free? asked a moment after typing stops
  useEffect(() => {
    setFree(null)
    if (!okShape) return undefined
    const t = setTimeout(async () => {
      const { data } = await supabase.from('roar_people').select('id').eq('username', username).maybeSingle()
      setFree(!data)
    }, 350)
    return () => clearTimeout(t)
  }, [username, okShape])
  const next = (e) => {
    e.preventDefault()
    setErr('')
    if (!okShape) { setErr('3 to 32 characters: small letters, numbers and _.'); return }
    if (free === false) { setErr('That username is taken. Try another.'); return }
    setStep('name')
  }
  const finish = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { error } = await supabase.from('roar_profiles').insert({ id: user.id, username, display_name: name.trim() })
    const { data } = error ? {} : await supabase.from('roar_people').select('*').eq('id', user.id).single()
    setBusy(false)
    if (error) { setErr(/duplicate|unique/i.test(error.message || '') ? 'That username was just taken. Pick another.' : errText(error)); if (/duplicate|unique/i.test(error.message || '')) setStep('user') }
    else if (phoneOn) { setMade(data); setStep('phone') }
    else onDone(data)
  }
  const sendCode = async (e) => {
    e.preventDefault()
    const phone = toE164(cc, num)
    if (!phone) { setErr('Check the number.'); return }
    setErr(''); setBusy(true)
    const { error } = await supabase.auth.updateUser({ phone })
    setBusy(false)
    if (error) setErr(smsErr(error))
    else setStep('code')
  }
  const checkCode = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ phone: toE164(cc, num), token: code.trim(), type: 'phone_change' })
    setBusy(false)
    if (error) setErr('That code is not right. Check the SMS and try again.')
    else onDone(made)
  }
  return (
    <div className="auth ob">
      {step === 'user' ? (
        <form className="ob-step" onSubmit={next}>
          <h1>Your username</h1>
          <p className="ob-sub">{MAIL_APP ? 'The name of your Roar Account, the same in every Roar app.' : 'Pick your username. It helps others find you on RoarMe and start a chat with you.'}</p>
          <div className={`ob-field${free === false ? ' bad' : ''}`}>
            <i>@</i>
            <input value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} placeholder="username" autoFocus autoCapitalize="none" autoCorrect="off" spellCheck="false" aria-label="Username" />
            <button type="submit" className={`ob-go${okShape && free !== false ? ' on' : ''}`} aria-label="Continue">{GO}</button>
          </div>
          <p className={`ob-hint${free === false || err ? ' bad' : free ? ' good' : ''}`}>{err || (free === false ? 'That username is taken. Try another.' : free && okShape ? 'Free ✓' : '3 to 32 characters. a to z, 0 to 9 and _ only.')}</p>
          <div className="ob-links"><button type="button" className="btn btn-sm" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button></div>
        </form>
      ) : step === 'phone' ? (
        <form className="ob-step" onSubmit={sendCode}>
          <h1>Your phone number</h1>
          <p className="ob-sub">Add your number and you will find more of your friends on RoarMe, and they will find you. It stays private: only people who already have your number can find you by it.</p>
          <div className="ob-field ob-phone">
            <PhoneField cc={cc} setCc={setCc} num={num} setNum={setNum} autoFocus />
            <button type="submit" className={`ob-go${num.replace(/\D/g, '').length >= 6 ? ' on' : ''}`} disabled={busy} aria-label="Send code">{busy ? '…' : GO}</button>
          </div>
          <p className={`ob-hint${err ? ' bad' : ''}`}>{err || 'We send a 6-digit code by SMS.'}</p>
          <div className="ob-links"><button type="button" className="btn btn-sm" onClick={() => onDone(made)}>Not now</button></div>
        </form>
      ) : step === 'code' ? (
        <form className="ob-step" onSubmit={checkCode}>
          <h1>The code</h1>
          <p className="ob-sub">Type the 6 digits we sent by SMS to <b>{toE164(cc, num)}</b>.</p>
          <div className="ob-field">
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" autoFocus aria-label="Code" />
            <button type="submit" className={`ob-go${code.length === 6 ? ' on' : ''}`} disabled={busy || code.length < 6} aria-label="Continue">{busy ? '…' : GO}</button>
          </div>
          <p className={`ob-hint${err ? ' bad' : ''}`}>{err || ' '}</p>
          <div className="ob-links">
            <button type="button" className="btn btn-sm" onClick={() => { setErr(''); setCode(''); setStep('phone') }}>Change Number</button>
            <button type="button" className="btn btn-sm" onClick={() => onDone(made)}>Not now</button>
          </div>
        </form>
      ) : (
        <form className="ob-step" onSubmit={finish}>
          <h1>Your name</h1>
          <p className="ob-sub">Shown on your messages, next to <b>@{username}</b>. You can change it later.</p>
          <div className="ob-field">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoFocus aria-label="Your name" />
            <button type="submit" className="ob-go on" disabled={busy} aria-label="Continue">{busy ? '…' : GO}</button>
          </div>
          <p className={`ob-hint${err ? ' bad' : ''}`}>{err || 'You can leave it empty and your @username shows instead.'}</p>
          <div className="ob-links"><button type="button" className="btn btn-sm" onClick={() => { setErr(''); setStep('user') }}>Back</button></div>
        </form>
      )}
    </div>
  )
}

/* the second step: the 6-digit code from the authenticator app (Settings > Account) */
export function MfaGate({ onDone }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { data } = await supabase.auth.mfa.listFactors()
    const f = (data?.totp || []).find((x) => x.status === 'verified')
    const { error } = f ? await supabase.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.trim() }) : { error: { message: 'No authenticator found for this account.' } }
    setBusy(false)
    if (error) { setErr(errText(error)); setCode('') } else onDone()
  }
  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <h1>Two-step verification</h1>
        <p className="auth-sub">Type the 6-digit code from your authenticator app.</p>
        <label className="field"><span>Code</span><input className="input mfa-code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" /></label>
        {err && <p className="auth-err">{err}</p>}
        <button type="submit" className="btn btn-main" disabled={busy || code.length !== 6}>{busy ? '…' : 'Continue'}</button>
        <div className="auth-links"><button type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button></div>
      </form>
    </div>
  )
}
