import { useEffect, useRef, useState } from 'react'
import { Mark, Wordmark, calm } from './ui.jsx'
import { inApp } from './push.js'
import { callIsOn } from './onCall.js'
import { sure } from './sure.jsx'

/* Passcode Lock (Alex, 16 Oct): a code kept on this device that closes RoarMe after a while away.
   Only a salted SHA-256 of the code is stored, in this browser or app, never the code itself. */
const KEY = 'roarme-lock'
export const getLock = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null } }
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const hashOf = async (code, salt) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${code}`)))

export async function setLockCode(code, after) {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)))
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hashOf(code, salt), after: after || 5, len: code.length }))
  window.dispatchEvent(new Event('roarme-lock'))
}
export function setLockAfter(after) {
  const l = getLock()
  if (!l) return
  localStorage.setItem(KEY, JSON.stringify({ ...l, after }))
  window.dispatchEvent(new Event('roarme-lock'))
}
export async function checkCode(code) {
  const l = getLock()
  const ok = !!l && (await hashOf(code, l.salt)) === l.hash
  // a lock made before its length was kept learns it the first time it opens, so the next time opens on the last digit
  if (ok && !l.len) try { localStorage.setItem(KEY, JSON.stringify({ ...l, len: code.length })) } catch { /* private */ }
  return ok
}
export function clearLock() {
  localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('roarme-lock'))
}
/* Wrong codes (Alex, 28 Dec 2026): five in a row and the keys wait half a minute. Kept with the lock, so opening the app
   again does not start the count anew; Face ID still opens it meanwhile. */
const TRIES = 5
const WAIT = 30
const waitLeft = () => { const t = getLock()?.until || 0; return Math.max(0, Math.min(WAIT, Math.ceil((t - Date.now()) / 1000))) }
function setMiss(n) {
  const l = getLock()
  if (!l) return
  const { miss: _m, until: _u, ...rest } = l
  const more = n >= TRIES ? { until: Date.now() + WAIT * 1000 } : n ? { miss: n } : {}
  try { localStorage.setItem(KEY, JSON.stringify({ ...rest, ...more })) } catch { /* private */ }
}
export const lockNow = () => window.dispatchEvent(new Event('roarme-lock-now'))

/* Face ID / Touch ID (Alex, 19 Nov 2026): the phone's or computer's own unlock opens the lock instead of the code.
   A passkey made on this device only to ask for the face or the finger; nothing is sent anywhere, and the passcode
   stays as the way in when it does not work. */
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
// inside the iPhone app a passkey cannot be made (the app's page has no web address of its own), so there the phone's own
// Face ID is asked through the native plugin @capgo/capacitor-native-biometric (mobile/; plugin NativeBiometric), reached
// as Capacitor.Plugins or over the native bridge; the lock then keeps bio 'native' instead of a passkey's id
const native = () => {
  const C = typeof window !== 'undefined' ? window.Capacitor : null
  if (!inApp() || !C) return null
  const P = C.Plugins?.NativeBiometric
  if (P?.verifyIdentity) return P
  if (!C.nativePromise) return null
  return { isAvailable: (o = {}) => C.nativePromise('NativeBiometric', 'isAvailable', o), verifyIdentity: (o = {}) => C.nativePromise('NativeBiometric', 'verifyIdentity', o) }
}
/* The iPhone's app switcher shows the last thing on the screen: with a passcode on, the phone lays our mark over it as RoarMe
   steps back (mobile/ios-app/RoarShield.swift, "cover"; Alex, 28 Dec 2026). Not on the lock itself, nor while the phone asks
   for the face, which steps the app back too. Never waited for: an app without it does not answer. */
let coverOn = false
const cover = (on) => {
  const C = typeof window !== 'undefined' ? window.Capacitor : null
  if (!inApp() || !C?.nativePromise || !C.isPluginAvailable?.('RoarShield')) return
  C.nativePromise('RoarShield', 'cover', { on, dark: document.documentElement.dataset.mode === 'dark' }).catch(() => {})
}
const setCover = (on) => { coverOn = on; cover(on) }
const uncovered = async (ask) => { cover(false); try { return await ask() } finally { cover(coverOn) } }
const nativeAsk = () => uncovered(async () => { try { await native().verifyIdentity({ reason: 'Unlock RoarMe', title: 'Unlock RoarMe', useFallback: false }); return true } catch { return false } })
// the Mac app (desktop/, Electron) asks the Mac's own Touch ID; the lock then keeps bio 'mac' (Alex, 26 Nov)
const macTouch = () => (typeof window !== 'undefined' ? window.roarDesktop?.touchId : null)
const macAsk = async () => { try { return !!(await macTouch()?.ask()) } catch { return false } }
// the device's own check with no Passcode Lock behind it (a Locked Message with Face ID, src/capsule.jsx): the face, or the
// phone's passcode where the face does not work; Touch ID in the Mac app. false where there is none of these, or it did not pass
export const deviceName = () => (inApp() ? bioName() : macTouch() ? 'Touch ID' : '')
export async function deviceAsk(reason) {
  if (macTouch()) return macAsk()
  const P = native()
  if (!P) return false
  return uncovered(async () => { try { await P.verifyIdentity({ reason, title: reason, useFallback: true }); return true } catch { return false } })
}
export async function bioAvailable() {
  if (macTouch()) { try { return !!(await macTouch().can()) } catch { return false } }
  if (inApp()) { try { return !!(await native()?.isAvailable({ useFallback: false }))?.isAvailable } catch { return false } }
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable() } catch { return false }
}
export const bioName = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'Face ID' : /Mac/.test(navigator.userAgent) ? 'Touch ID' : 'Face or fingerprint')
export async function bioOn() {
  const l = getLock()
  if (!l) return false
  if (macTouch()) {
    if (!(await macAsk())) return false
    localStorage.setItem(KEY, JSON.stringify({ ...l, bio: 'mac' }))
    window.dispatchEvent(new Event('roarme-lock'))
    return true
  }
  if (inApp()) {
    if (!(await nativeAsk())) return false
    localStorage.setItem(KEY, JSON.stringify({ ...l, bio: 'native' }))
    window.dispatchEvent(new Event('roarme-lock'))
    return true
  }
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: 'RoarMe' },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'RoarMe lock', displayName: 'RoarMe lock' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000,
  } })
  if (!cred) return false
  localStorage.setItem(KEY, JSON.stringify({ ...l, bio: b64(cred.rawId) }))
  window.dispatchEvent(new Event('roarme-lock'))
  return true
}
export function bioOff() {
  const l = getLock()
  if (!l) return
  const { bio: _b, ...rest } = l
  localStorage.setItem(KEY, JSON.stringify(rest))
  window.dispatchEvent(new Event('roarme-lock'))
}
export async function bioCheck() {
  const l = getLock()
  if (!l?.bio) return false
  if (l.bio === 'native') return inApp() ? nativeAsk() : false
  if (l.bio === 'mac') return macTouch() ? macAsk() : false
  try {
    const got = await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: unb64(l.bio), transports: ['internal'] }],
      userVerification: 'required', timeout: 60000,
    } })
    return !!got
  } catch { return false }
}

/* locked when the app opens, after the chosen minutes away or idle, or by Lock Now */
// a reload (the pull to refresh, a new version) is not opening the app (Alex, 26 Nov: "when I refresh it asks for Face
// ID again, why, it is not needed"): while unlocked the app keeps the time in sessionStorage, which a reload keeps and a
// fresh start of the app does not, and a reload inside the lock's own minutes stays open
const SEEN = 'roarme-unlocked-at'
const stamp = () => { try { sessionStorage.setItem(SEEN, String(Date.now())) } catch { /* private window */ } }
const fresh = (l) => { try { const t = Number(sessionStorage.getItem(SEEN)); return t > 0 && Date.now() - t < Math.max(1, l.after || 0) * 60000 } catch { return false } }
export function useAutoLock() {
  const [locked, setLocked] = useState(() => { const l = getLock(); return !!l && !fresh(l) })
  const away = useRef(Date.now())
  // never in the middle of a call (Alex, 28 Dec 2026: the lock took the chats off the screen and the call with them): what
  // was due waits, and it locks as the call ends
  const owed = useRef(false)
  // the time is kept only while open: a touch or a reload on the lock itself wrote it too, and the reload then opened (28 Dec 2026)
  const shut = useRef(locked)
  shut.current = locked
  useEffect(() => {
    const late = (l) => Date.now() - away.current >= l.after * 60000
    const lock = () => { if (callIsOn()) owed.current = true; else { owed.current = false; setLocked(true) } }
    const touch = () => { away.current = Date.now(); if (!document.hidden && !shut.current) stamp() }
    const vis = () => {
      const l = getLock()
      if (document.hidden) { away.current = Date.now(); return }
      if (l && late(l)) lock()
      away.current = Date.now()
    }
    const look = () => {
      const l = getLock()
      if (l && !document.hidden && late(l) && !callIsOn()) lock()
    }
    const tick = setInterval(look, 15000)
    const over = () => { if (owed.current && getLock()) lock(); else look() }
    window.addEventListener('beforeunload', () => { if (!document.hidden && !shut.current) stamp() })
    const now = () => { if (getLock()) lock() }
    const changed = () => { if (!getLock()) { owed.current = false; setLocked(false) } }
    window.addEventListener('roarme-call-over', over)
    ;['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.addEventListener(ev, touch, { passive: true }))
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('roarme-lock-now', now)
    window.addEventListener('roarme-lock', changed)
    return () => {
      clearInterval(tick)
      ;['pointerdown', 'keydown', 'wheel'].forEach((ev) => window.removeEventListener(ev, touch))
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('roarme-lock-now', now)
      window.removeEventListener('roarme-lock', changed)
      window.removeEventListener('roarme-call-over', over)
    }
  }, [])
  useEffect(() => { if (locked) { try { sessionStorage.removeItem(SEEN) } catch { /* private window */ } } else stamp() }, [locked])
  // the cover for the app switcher follows the lock, and Day and Night
  useEffect(() => {
    const set = () => setCover(!!getLock() && !locked)
    set()
    const mode = new MutationObserver(set)
    mode.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
    window.addEventListener('roarme-lock', set)
    return () => { mode.disconnect(); window.removeEventListener('roarme-lock', set) }
  }, [locked])
  return [locked, () => { away.current = Date.now(); setLocked(false) }]
}

const line = (d) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const FACE = line('M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M8 8.5v1.6M16 8.5v1.6M12.2 8.5v4c0 .6-.4 1-1 1M8.4 15.8c2 1.7 5.2 1.7 7.2 0')
const FINGER = line('M5 8.5a8 8 0 0 1 14 0M4 13a8 8 0 0 1 16 0v2M7.5 18.5c.6-1.7.5-3.5.5-5.5a4 4 0 0 1 8 0c0 2.5 0 4.5-.8 7M12 13c0 3 0 5.5-1.2 8')
const DEL = line('M8.5 5H19a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 19 19H8.5L2.5 12zM11.5 9.5l5 5M16.5 9.5l-5 5')

/* The lock (Alex, 28 Dec 2026, no. 25 of https://claude.ai/artifact/DFfKanuNcy4whRq1hVFPj6): our mark under where the iPhone
   shows Face ID, the keys in glass, Face ID beside the 0 and Delete across from it. As it opens, the mark's five bars part
   like a gate: a copy of the screen does that over the chats (lkn-out), as they are already there. */
function part(el) {
  if (!el || calm()) return
  const g = el.cloneNode(true)
  g.classList.add('lkn-out')
  g.setAttribute('aria-hidden', 'true')
  g.inert = true
  document.body.appendChild(g)
  void g.offsetWidth
  g.classList.add('lkn-gone')
  setTimeout(() => g.remove(), 640)
}

export function LockScreen({ onUnlock, onSignOut }) {
  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  const [say, setSay] = useState('')
  const [left, setLeft] = useState(waitLeft)
  const box = useRef(null)
  const busy = useRef(false)
  const bio = !!getLock()?.bio
  const open = () => { setMiss(0); part(box.current); onUnlock() }
  const face = async () => { if (await bioCheck()) open() }
  // asked at once when the lock shows; the button asks again (some browsers want a tap first)
  useEffect(() => {
    if (!bio) return
    if (document.hidden) document.addEventListener('visibilitychange', () => face(), { once: true }); else face()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = left > 0
  useEffect(() => {
    if (!waiting) return undefined
    const t = setInterval(() => { const n = waitLeft(); setLeft(n); if (!n) setSay('') }, 500)
    return () => clearInterval(t)
  }, [waiting])
  const codeRef = useRef('')
  const put = (c) => { codeRef.current = c; setCode(c) }
  const miss = () => {
    const n = (getLock()?.miss || 0) + 1
    setMiss(n)
    setLeft(waitLeft())
    setSay(n >= TRIES - 2 && n < TRIES ? `Wrong passcode, ${TRIES - n} ${TRIES - n === 1 ? 'try' : 'tries'} left` : 'Wrong passcode')
    setBad(true)
    busy.current = true
    setTimeout(() => { busy.current = false; setBad(false); put('') }, 480)
  }
  // opens on the last digit, no OK (Alex, 23 Nov): with the code's length known, the full length is tried at once
  // (a wrong one shakes); without it (a lock from before), any 4 or more digits that are right open it
  const len = getLock()?.len || 0
  const try1 = async (c, sure1) => {
    busy.current = true
    const ok = await checkCode(c)
    busy.current = false
    if (ok) open(); else if (sure1) miss()
  }
  const press = (d) => {
    if (busy.current || waitLeft() > 0) return
    if (!codeRef.current) setSay('')
    const c = (codeRef.current + d).slice(0, 8)
    put(c)
    if (len ? c.length === len : c.length >= 4) try1(c, !!len || c.length === 8)
  }
  const del = () => { if (!busy.current) put(codeRef.current.slice(0, -1)) }
  // no field of its own (Alex, 19 Nov: "no need for two keyboards"): a phone's own keyboard no longer comes up under
  // the keypad; a computer's keys still type, Backspace takes one off and Enter tries a code of unknown length
  const keyRef = useRef(null)
  keyRef.current = (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.sure-back, .cx, .gc-screen:not(.small)')) return
    if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key) }
    else if (e.key === 'Backspace') { e.preventDefault(); del() }
    else if (e.key === 'Enter' && !len && codeRef.current.length >= 4 && !busy.current && !waitLeft()) { e.preventDefault(); try1(codeRef.current, true) }
  }
  useEffect(() => {
    const k = (e) => keyRef.current(e)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const forgot = async () => { if (await sure('Sign out? You sign in again and set a new passcode. Your chats stay.')) onSignOut() }
  return (
    <div className={`lkn${bad ? ' lkn-bad' : ''}${waiting ? ' lkn-wait' : ''}`} ref={box}>
      <div className="lkn-in">
        <div className="lkn-id">
          <div className="lkn-hero"><Mark size={104} /><Wordmark /></div>
          <p className={`lkn-say${say || waiting ? ' lkn-no' : ''}`} aria-live="polite">{waiting ? `Try again in ${left} sec` : say || 'Enter Passcode'}</p>
          <div className="lkn-dots">{Array.from({ length: len || Math.max(4, code.length) }).map((_, i) => <i key={i} className={i < code.length ? 'lkn-on' : ''} />)}</div>
        </div>
        <div className="lkn-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button key={d} type="button" className="lkn-n" onClick={() => press(d)}>{d}</button>)}
          {bio ? <button type="button" className="lkn-k" onClick={face} aria-label={bioName()}>{bioName() === 'Face ID' ? FACE : FINGER}</button> : <span aria-hidden="true" />}
          <button type="button" className="lkn-n" onClick={() => press('0')}>0</button>
          <button type="button" className={`lkn-k${code ? '' : ' lkn-off'}`} onClick={del} aria-label="Delete" disabled={!code}>{DEL}</button>
        </div>
        <button type="button" className="lkn-forgot" onClick={forgot}>Forgot Passcode</button>
      </div>
    </div>
  )
}
