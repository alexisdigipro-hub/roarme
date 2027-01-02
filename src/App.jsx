import { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import { bindLocal } from './acctLocal.js'
import { supabase } from './lib.js'
import { rememberAccount } from './accounts.js'
import { watchEmailLinks } from './emailLink.js'
import { oneIn } from './oneIn.js'
import { lang } from './i18n.js'
import { applyLook, applyMode, haloish, setPrefs, themeFor, usePrefs, wearTheme, dressTheme } from './prefs.js'
import { Auth, MfaGate, NewPassword, Onboarding } from './Auth.jsx'
// the app itself comes in its own file, fetched at once beside the sign-in check (2 Dec: the sign-in page no longer
// waits for the whole app's 1.3 MB of code before it can show)
// (in the RoarMail app the same frame round the mail alone: mailApp.jsx, mailOnly.js)
const chatFile = import.meta.env.MODE === 'mail' ? import('./mailApp.jsx') : import('./callHost.jsx')
const Chat = lazy(() => chatFile)
const CALLS = import.meta.env.MODE !== 'mail' // the chats come with the calls, which go on over the lock (callHost.jsx)
import { LockScreen, clearLock, useAutoLock } from './lock.jsx'
import { useWalls, wallLook } from './walls.js'
import { wearStart } from './appConf.js'
import { LinkIn, linkWork } from './groupLink.jsx'
import { onLook } from './here.js'

// Starting with no connection (Alex, 13 Dec 2026, from a colleague on a plane: "it stays on this screen and says nothing").
// The sign-in kept on the device and the profile kept from last time open RoarMe at once, with the chats kept on the
// device; nothing here waits for the network. Where there is nothing kept to show, the first screen says so after a moment.
const RECOVERY = /type=recovery/.test(window.location.href) // came by the link for a new password: the page must not start again
const keptSession = () => { try { const v = JSON.parse(localStorage.getItem('roarme-auth-2') || 'null'); return v?.access_token && v?.user?.id ? v : null } catch { return null } }
const meKey = (uid) => `rm-me-${uid}`
const keptMe = (uid) => { try { return JSON.parse(localStorage.getItem(meKey(uid)) || 'null') || undefined } catch { return undefined } }
const keepMe = (p) => { try { if (p?.id) localStorage.setItem(meKey(p.id), JSON.stringify(p)) } catch { /* full or private: fine */ } }
// whether this sign-in still owes its 6-digit code, read from the sign-in itself (no network)
const owesCode = (ses) => {
  try {
    const has = (ses?.user?.factors || []).some((f) => f.status === 'verified')
    const claims = JSON.parse(atob(String(ses?.access_token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return has && claims.aal !== 'aal2'
  } catch { return false }
}
function Splash() {
  const [late, setLate] = useState(false)
  useEffect(() => { const t = setTimeout(() => setLate(true), 7000); return () => clearTimeout(t) }, [])
  return (
    <div className={`splash${late ? ' splash-late' : ''}`}>
      <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
      {late && <div className="splash-net"><b>No connection</b><p>Check your internet and try again.</p><button type="button" className="btn" onClick={() => window.location.reload()}>Try Again</button></div>}
    </div>
  )
}

// The order of things: sign in (or sign up) with email, then pick a @username once, then the chat.
export default function App() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(undefined)
  const [recovering, setRecovering] = useState(false)
  const prefs = usePrefs()
  const { lite, theme } = prefs
  const mode = prefs.mode
  // on the page before it is seen: no first frame in another look
  useLayoutEffect(() => applyLook(prefs), [prefs.theme, prefs.accent, prefs.accentHex, prefs.myBubble, prefs.theirBubble, prefs.bubbleR, prefs.font, prefs.density, prefs.radius, prefs.motion, prefs.focusRings, prefs.glassBubbles, prefs.mode, prefs.accentOpacity, prefs.uiText, prefs.listPanel, prefs.listPanelOp, prefs.listPanelFill, prefs.listPanelGrain, prefs.contactShape, prefs.listShape, prefs.frost, prefs.footWords, prefs.oneHand]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => applyMode(mode), [mode])
  // in Halo the whole app sits on the wallpaper chosen for the chats (Alex, 12 Nov: "the overall background follows the
  // one we chose", then: chosen apart in Settings, prefs.appBackground): the body wears what a chat wears (class app-wall, data-bg and the rest), themes-halo.css draws it
  const walls = useWalls(true)
  const appStrength = prefs.appBackground ? prefs.appWallStrength ?? prefs.wallStrength : prefs.wallStrength
  useLayoutEffect(() => {
    const b = document.body
    // Frost draws its own taupe wall (themes-frost.css, data-bg 'frost'); the chosen wallpapers wait for Glass
    const look = prefs.frost ? { 'data-bg': 'frost', style: {} } : haloish(theme) ? wallLook(prefs.appBackground || prefs.background, walls, appStrength) : null
    b.classList.toggle('app-wall', !!look)
    ;['bg', 'img', 'own', 'wop'].forEach((k) => { delete b.dataset[k] })
    ;['--wall', '--wall-op', '--wall-color', '--wop'].forEach((v) => b.style.removeProperty(v))
    if (!look) return
    if (look['data-bg']) b.dataset.bg = look['data-bg']
    ;[['img', 'data-img'], ['own', 'data-own'], ['wop', 'data-wop']].forEach(([k, a]) => { if (look[a] !== undefined) b.dataset[k] = '' })
    Object.entries(look.style || {}).forEach(([k, v]) => b.style.setProperty(k, String(v)))
  }, [theme, prefs.background, prefs.appBackground, appStrength, walls, prefs.frost])
  // the colour of the band under the clock on a phone follows day and night (Alex, 19 Oct: no black at the top)
  useEffect(() => {
    const m = document.querySelector('meta[name="theme-color"]')
    // Stone is grey stone in either mode (21 Oct)
    const set = () => { const d = document.documentElement.dataset; m?.setAttribute('content', d.frost ? (d.mode === 'light' ? '#b3a79a' : '#2a2521') : d.mode === 'light' ? '#ecedf2' : '#15151b') }
    set()
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    mq?.addEventListener?.('change', set)
    return () => mq?.removeEventListener?.('change', set)
  }, [mode, theme, prefs.frost])
  useEffect(() => { if (lite) document.documentElement.dataset.lite = '1'; else delete document.documentElement.dataset.lite }, [lite])

  useEffect(() => {
    watchEmailLinks()
    // with no connection the kept sign-in cannot be renewed: it is used as it is (a real sign-out removes it first)
    // opened from the Roar Account's home: "nobody" waits until that sign-in has had its chance (oneIn.js)
    let wait = !!oneIn
    // the device's things are this account's before anything of it is drawn (acctLocal.js); the words of the page are put
    // in a language once, as it loads, so an account that reads RoarMe in another starts it again
    const come = (v) => {
      if (bindLocal(v?.user?.id) && lang() !== document.documentElement.lang && keptSession() && !RECOVERY) { window.location.reload(); return }
      setSession(v)
    }
    const settle = (s) => { const v = s || keptSession() || null; if (v || !wait) come(v) }
    ;(oneIn || Promise.resolve()).then(() => { wait = false; return supabase.auth.getSession() }).then(({ data }) => settle(data.session), () => settle(null))
    const slow = setTimeout(() => setSession((cur) => (cur === undefined ? keptSession() || undefined : cur)), 1500)
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') { try { Object.keys(localStorage).filter((k) => k.startsWith('rm-me-')).forEach((k) => { if (!keptSession() || k !== meKey(keptSession().user.id)) localStorage.removeItem(k) }) } catch { /* fine */ } }
      settle(s)
    })
    return () => { clearTimeout(slow); data.subscription.unsubscribe() }
  }, [])

  // Two-Step Verification: an account with an authenticator app needs its 6-digit code after the password
  const [aal, setAal] = useState('')
  const token = session?.access_token
  useEffect(() => {
    if (!token) { setAal(''); return undefined }
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => setAal(data ? (data.nextLevel === 'aal2' && data.currentLevel !== 'aal2' ? 'need' : 'ok') : (owesCode(session) ? 'need' : 'ok')), () => setAal(owesCode(session) ? 'need' : 'ok'))
    const slow = setTimeout(() => setAal((cur) => cur || (owesCode(session) ? 'need' : 'ok')), 800)
    return () => clearTimeout(slow)
  }, [token])
  const [locked, unlock] = useAutoLock()
  // signing in on an iPhone can leave the page scrolled up under the clock by the keyboard: back to the top once in
  useEffect(() => { if (token) window.scrollTo(0, 0) }, [token])

  // someone who came by a group's link (groupLink.jsx): what is left to do is done before the chats come up
  const [linked, setLinked] = useState(() => !linkWork())
  useEffect(() => { if (profile?.guest) document.documentElement.dataset.guest = '1'; else delete document.documentElement.dataset.guest }, [profile?.guest])
  const uid = session?.user?.id
  useEffect(() => {
    if (!uid) { setProfile(undefined); return undefined }
    let alive = true
    const kept = keptMe(uid)
    setProfile(kept) // last time's profile at once; the cloud's replaces it when it answers
    let n = 0
    const ask = () => supabase.from('roar_people').select('*').eq('id', uid).maybeSingle().then(({ data, error }) => {
      if (!alive) return
      // no answer is not "no profile": never the first-time steps because the network is away
      if (error) { if (n++ < 40) setTimeout(() => { if (alive) ask() }, kept ? 15000 : 4000); return }
      setProfile((cur) => (data ? (cur && cur.id === data.id ? { ...cur, ...data } : data) : null))
      if (data) { keepMe(data); supabase.auth.getSession().then(({ data: d }) => rememberAccount(d.session, data)) }
    }, () => { if (alive && n++ < 40) setTimeout(() => { if (alive) ask() }, kept ? 15000 : 4000) })
    ask()
    // one profile for every Roar app: changed on the account page or in another app, it is here when someone looks again
    let asked = Date.now()
    const off = onLook(() => {
      if (Date.now() - asked < 20000) return
      asked = Date.now()
      supabase.from('roar_people').select('*').eq('id', uid).maybeSingle().then(({ data }) => {
        if (alive && data) setProfile((cur) => (cur && cur.id === data.id && ['display_name', 'username', 'bio', 'avatar_url', 'birth_day', 'birth_month', 'birth_year', 'birthday_vis'].some((k) => (cur[k] ?? '') !== (data[k] ?? '')) ? { ...cur, ...data } : cur))
      }, () => {})
    })
    return () => { alive = false; off() }
  }, [uid])
  useEffect(() => { if (profile?.id && profile.id === uid) keepMe(profile) }, [profile, uid])
  // an account an admin blocked (supabase/suspend.sql) sees why RoarMe is empty, and can only sign out
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    if (!uid) { setBlocked(false); return }
    supabase.rpc('roar_am_blocked').then(({ data }) => setBlocked(data === true))
  }, [uid])
  // a theme still in Alex's lab shows only for him; anyone else sees Stone
  useEffect(() => {
    const t = themeFor(theme)
    wearTheme(t)
    dressTheme(t)
    // once signed in, someone left on a lab theme moves to Stone for good
    if (profile && t !== (theme || 'glass')) setPrefs({ theme: t })
  }, [theme, profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (session !== undefined) wearStart(session?.user) // whose starting look and switches (appConf.js)
  if (session === undefined || (uid && profile === undefined)) return <Splash />
  if (!session) return <Auth />
  if (!aal) return <Splash />
  if (aal === 'need') return <MfaGate onDone={() => setAal('ok')} />
  if (!linked && !locked && !recovering && !blocked) return <><Splash /><LinkIn user={session.user} profile={profile} onDone={(p) => { if (p) setProfile(p); setLinked(true) }} /></>
  // locked or not, the same two places: the lock over the calls, which stay as the chats come and go
  const ready = !!profile && !recovering && !blocked
  const home = ready && (CALLS || !locked) ? <Suspense fallback={locked ? null : <Splash />}><Chat me={profile} setMe={setProfile} locked={locked} /></Suspense> : null
  if (locked || ready) {
    return (
      <>
        {locked && <LockScreen onUnlock={unlock} onSignOut={() => { clearLock(); supabase.auth.signOut({ scope: 'local' }) }} />}
        {home}
      </>
    )
  }
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />
  if (blocked) {
    return (
      <div className="splash blocked-screen">
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
        <b>This account is blocked</b>
        <p>It can no longer use RoarMe. If you think this is a mistake, write to info@themadlions.com.</p>
        <button type="button" className="btn" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign Out</button>
      </div>
    )
  }
  return <Onboarding user={session.user} onDone={setProfile} />
}
