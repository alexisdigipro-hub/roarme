import { winButtons } from './winButtons.js'
import { Component, StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { TransferPage } from './transfer.jsx'
import { InstallPrompt } from './install.jsx'
import { takeInvite } from './invite.jsx'
import './styles.css'
import './themes-halo.css'
import './themes-glass.css'
import { startI18n } from './i18n.js'
import { dressTheme } from './prefs.js'
import { hasMenuTap, menuTap, nativeTap, swAt, warmKept } from './lib.js'
import { reportError, startErrLog } from './errlog.js'
import { startHasFlags } from './hasFlags.js'
import { startExits } from './exits.js'
import { startTips } from './tips.js'
import { MAIL_APP } from './mailOnly.js'

// the Privacy Policy and the Terms come only when opened, not with every start of RoarMe
const LegalPage = lazy(() => import('./legal.jsx').then((m) => ({ default: m.LegalPage })))

startI18n()
// what breaks on people's devices is sent to Settings > Admin > Errors (Alex, 27 Nov; src/errlog.js)
startErrLog()
startHasFlags()
startExits()
startTips()
warmKept() // the pictures and videos kept on the device, ready before the first chat opens (lib.js)
// Glass, the one theme, is on <html> before the first paint (prefs.js dressTheme)
dressTheme()

// Jost for the wordmark, from the site itself (fetched at build time into public/fonts); Futura is the fallback
try {
  const jost = new window.FontFace('Jost RoarMe', `url(${import.meta.env.BASE_URL}fonts/jost.woff2) format('woff2')`, { weight: '100 900' })
  jost.load().then((f) => document.fonts.add(f)).catch(() => {})
} catch { /* an old browser keeps the fallback */ }

// inside the RoarMe app (Mac/Windows) with no title bar: the page keeps a band for the window buttons
if (window.roarDesktop?.platform) document.documentElement.dataset.desktop = window.roarDesktop.platform
if (window.roarDesktop?.tallBar) document.documentElement.dataset.tallbar = '1'
winButtons()

// while the window is dragged bigger or smaller, the heavy glass effects pause so the new part paints at once
// (styles.css html.win-resizing; Alex, 16 Oct: black empty space while resizing)
let resizeT = 0
window.addEventListener('resize', () => {
  document.documentElement.classList.add('win-resizing')
  clearTimeout(resizeT)
  resizeT = setTimeout(() => document.documentElement.classList.remove('win-resizing'), 180)
})

// scroll bars show only while something scrolls, then fade (Alex, 17 Oct): the scrolling box gets .is-scrolling
// a phone draws its own thin bars over the content, so there it is left alone and the list is not restyled on every scroll
const scrollTimers = new WeakMap()
if (!window.matchMedia?.('(pointer: coarse)').matches) document.addEventListener('scroll', (e) => {
  const el = e.target === document ? document.documentElement : e.target
  if (!el?.classList) return
  if (!el.classList.contains('is-scrolling')) el.classList.add('is-scrolling')
  clearTimeout(scrollTimers.get(el))
  scrollTimers.set(el, setTimeout(() => el.classList.remove('is-scrolling'), 900))
}, true)

// on a phone, while the keyboard is up (a text field has the focus), the room kept for the home bar goes, so the
// writing box sits right on the keyboard with no gap (Alex, 21 Oct; styles.css html.kb)
if (window.matchMedia?.('(pointer: coarse)').matches) {
  const typing = (el) => el?.matches?.('textarea, [contenteditable="true"], input:not([type]), input[type=text], input[type=search], input[type=email], input[type=password], input[type=url], input[type=tel], input[type=number]')
  // the strip behind iOS's bar over the keyboard (^ v Done) shows the page's own dark background: it takes the
  // app's colour instead (the band under the clock, theme-color, set in App.jsx)
  document.addEventListener('focusin', (e) => {
    if (!typing(e.target)) return
    const c = document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
    if (c) document.documentElement.style.setProperty('--kb-bg', c)
    document.documentElement.classList.add('kb')
  })
  const down = () => { if (!typing(document.activeElement) || !document.activeElement.isConnected) { document.documentElement.classList.remove('kb'); if (window.scrollY) window.scrollTo(0, 0) } }
  document.addEventListener('focusout', () => setTimeout(down, 60))
  // a field given the focus by the page itself brings no keyboard on an iPhone: if the visible area has not shrunk a
  // moment later, the keyboard is not up and the room for the home bar comes back
  // inside the iPhone app the page itself shrinks above the keyboard, so this test would always say "no keyboard" and
  // bring back the room for the home bar, a gap over the keyboard (Alex, 14 Nov, TestFlight): there it is skipped
  const shell = !!window.Capacitor?.isNativePlatform?.()
  const noKeys = () => { const vv = window.visualViewport; if (!shell && /iPhone|iPad|iPod/.test(navigator.userAgent) && vv && vv.height > window.innerHeight - 120 && document.documentElement.classList.contains('kb')) document.documentElement.classList.remove('kb') }
  document.addEventListener('focusin', () => setTimeout(noKeys, 700))
  // the iPhone's bar of arrows and Done over the keyboard does not belong in a chat app: off inside the iPhone app
  // (Capacitor's Keyboard plugin, mobile/package.json; reached through the native bridge, as push.js does)
  // inside the iPhone app a light tap of the Taptic Engine on every button, tab and switch a finger presses (Alex, 14 Nov)
  if (shell) {
    // controls only: rows of lists (chats, people, messages) are touched to scroll too, so they tick only on a long press
    const TAP = '.round, .send, .btn, .switch, .tick, .foot button, .tabs button, .seg button, .lens button, .as-tabs button, .pf-acts > button, .menu > button, .menu-list > button, .head-card, .chip, .call-minus, .call-del-go'
    // another page of the bar at the foot or another folder: RoarTransfer's tap, once, as it changes and not as the finger
    // comes down (Alex, 2 Jan 2027). What the bar itself stops (the click after a drag of the lens) never gets here
    const MENU = '.foot.lens > button:not(.on), .tabs-scroll:not(.editing) > button:not(.on)'
    const turns = (e) => hasMenuTap() && !!e.target.closest?.(MENU)
    let turning = false
    document.addEventListener('click', (e) => { turning = turns(e) }, { capture: true, passive: true })
    document.addEventListener('click', () => { if (turning) menuTap(); turning = false }, { passive: true })
    document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !turns(e) && e.target.closest?.(TAP) && !e.target.closest('[disabled]')) nativeTap('LIGHT') }, { capture: true, passive: true })
    // more of them (Alex, 30 Nov: "haptics in many places"): a row of a list, a Settings row, a sound or a choice in a list
    // ticks when it is really tapped (a click, which a scrolling finger never makes), the rest of the buttons and links too
    const ROW = '.room, .contact, .call-row, .set-row, .set-pick, .ns-row, .rmx .room, .pill-btn, .bk-row, .cp-row, .lib-tile, button, a[href]'
    document.addEventListener('click', (e) => { const t = e.target.closest?.(ROW); if (t && !t.closest(TAP) && !t.closest('[disabled]')) nativeTap('LIGHT') }, { capture: true, passive: true })
    // a slider ticks as it moves, one tick each 5 % of its way
    let lastTick = -1
    document.addEventListener('input', (e) => {
      const r = e.target
      if (r?.type !== 'range') return
      const step = Math.round(((r.value - (r.min || 0)) / ((r.max || 100) - (r.min || 0))) * 20)
      if (step !== lastTick) { lastTick = step; nativeTap('LIGHT') }
    }, { capture: true, passive: true })
  }
  if (shell) {
    const C = window.Capacitor
    const K = C.Plugins?.Keyboard
    const off = { isVisible: false }
    try { if (K?.setAccessoryBarVisible) K.setAccessoryBarVisible(off).catch(() => {}); else C.nativePromise?.('Keyboard', 'setAccessoryBarVisible', off)?.catch?.(() => {}) } catch { /* an older shell */ }
    // the keyboard rides up with the writing box, and the page stays whole behind it (Alex, 15 Nov: the box came up
    // late, and black showed at the keyboard's round corners, where the shrunk page left the iPhone's own black):
    // the shell no longer shrinks the page (mobile/capacitor.config.json Keyboard resize none); as the keyboard starts
    // to rise, iOS says how tall it will be, and the app takes that much off its own height (#root, --kbh) on the
    // keyboard's own curve, so both move together and the page's colour stays under the keyboard's corners
    const root = document.documentElement
    // the page takes the keyboard's height at once (a height that moved with the keyboard re-laid the whole chat every
    // frame and came up late: Alex, 5 Dec, the box stayed under the keyboard for a moment); the writing box alone then
    // rides from where it was to its place on the keyboard's curve, by translate only (styles.css kb-rise / kb-fall)
    let rideT = 0
    const ride = (cls, h) => {
      root.style.setProperty('--kbride', `${h}px`)
      root.classList.remove('kb-rise', 'kb-fall')
      void root.offsetWidth
      root.classList.add(cls)
      clearTimeout(rideT)
      rideT = setTimeout(() => root.classList.remove(cls), 340)
    }
    let lastH = 0
    const kbOn = (info) => {
      const h = Math.round(info?.keyboardHeight || 0)
      if (!h) return
      window.dispatchEvent(new Event('roarme-kb-move')) // the open chat keeps its last message in sight (Chat.jsx)
      lastH = h
      root.style.setProperty('--kbh', `${h}px`)
      root.style.setProperty('--vvh', `${window.innerHeight - h}px`)
      root.style.setProperty('--vvt', '0px')
      root.classList.add('kb', 'kb-native')
      ride('kb-rise', h)
      if (window.scrollY) window.scrollTo(0, 0)
    }
    const kbOff = () => {
      window.dispatchEvent(new Event('roarme-kb-move'))
      root.style.setProperty('--kbh', '0px')
      root.style.setProperty('--vvh', `${window.innerHeight}px`)
      root.classList.remove('kb-native')
      if (lastH) ride('kb-fall', lastH)
      lastH = 0
      setTimeout(down, 60)
    }
    const listen = (ev, fn) => { try { if (K?.addListener) K.addListener(ev, fn); else C.addListener?.('Keyboard', ev, fn) } catch { /* an older shell */ } }
    listen('keyboardWillShow', kbOn)
    listen('keyboardWillHide', kbOff)
    // iOS still tries to scroll a focused field into sight: the app does that itself, so the page stays put
    window.addEventListener('scroll', () => { if (root.classList.contains('kb-native') && window.scrollY) window.scrollTo(0, 0) }, { passive: true })
    root.classList.add('in-shell')
  }
  // a field taken off the page while it had the keyboard (closing a chat) never says focusout: the keyboard going
  // down still shrinks or grows the visible area, and that is checked too (Alex, 21 Oct: the bar at the foot hung low)
  window.visualViewport?.addEventListener('resize', () => setTimeout(down, 60))
  // the part of the screen the keyboard leaves free, for windows that must fit above it (the article editor; Alex, 12 Nov:
  // "when you write you see nothing")
  const vv = window.visualViewport
  if (vv) {
    const fit = () => { if (document.documentElement.classList.contains('kb-native')) return; window.dispatchEvent(new Event('roarme-kb-move')); const r = document.documentElement.style; r.setProperty('--vvh', `${Math.round(vv.height)}px`); r.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`) }
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    fit()
  }
}

// the service worker keeps the app's built files on the device, so RoarMe starts faster (public/sw.js); the desktop
// app has its own; inside Roardino none, so the framed copy always loads fresh
if ('serviceWorker' in navigator && !window.roarDesktop && !MAIL_APP && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(...swAt()).catch(() => {}))
}

// a RoarTransfer download link (?t=…) opens its own page, no account needed
const params = new window.URLSearchParams(window.location.search)
const transferToken = params.get('t')
// the Privacy Policy and the Terms (?legal=privacy | terms) are public pages too
const legalDoc = params.get('legal')
// a personal invite link (?u=username): kept until the person is signed in, then their chat opens
if (!transferToken && !legalDoc) takeInvite()

// a screen that falls over no longer leaves a white page (Alex, 27 Nov): the error is sent (errlog.js) and a short
// line with Reload stands in its place
class RootGuard extends Component {
  constructor(p) { super(p); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err, info) { reportError(err, info?.componentStack?.slice(0, 1500) || '') }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="root-fail">
        <b>Something went wrong.</b>
        <span>We have been told about it. Reload to carry on.</span>
        <button type="button" className="pill-btn" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootGuard>
      {transferToken ? <TransferPage token={transferToken} /> : legalDoc ? <Suspense fallback={null}><LegalPage doc={legalDoc} /></Suspense> : <><App />{!MAIL_APP && <InstallPrompt />}</>}
    </RootGuard>
  </StrictMode>,
)
