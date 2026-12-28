import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { inApp, isIOS, isStandalone, onPhone, pushFirstTap } from './push.js'
import { getPrefs } from './prefs.js'
import { FULL } from './fullIcons.jsx'

/* RoarMe opened in a phone's browser: a card in the middle of the screen asks to put it on the Home Screen (Alex, 21 Oct).
   Android (Chrome, Edge, Samsung) hands the page its own install window: one tap on Install App opens it.
   An iPhone lets no page do that, so the card shows the two taps in Safari's Share menu instead.
   "Not Now" keeps it away for three days; it never shows inside a frame, in the desktop app or once installed. */

const LATER_KEY = 'roarme-install-later'
const LATER_MS = 3 * 24 * 3600 * 1000

let deferred = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('roar-installable')) })
  window.addEventListener('appinstalled', () => { deferred = null })
}

const wanted = () => {
  if (typeof window === 'undefined' || !onPhone() || isStandalone() || window.roarDesktop) return false
  if (window.parent !== window) return false
  try { return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) > LATER_MS } catch { return true }
}

const shareIco = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.share}</svg>
const addIco = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.boxPlus}</svg>
const doorIco = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.person}</svg>
const menuIco = <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>

// RoarMe's page in each phone's store: empty until it is there, and then the card opens it in place of the Home Screen steps
const STORES = { ios: '', android: '' }

// inside another app's own small browser (Viber, Instagram, Facebook): nothing can be put on the Home Screen from there
export const insideOther = () => {
  const ua = navigator.userAgent
  return !inApp() && !window.roarDesktop && (/; wv\)|FBAN|FBAV|FB_IAB|Instagram|Viber|Line\/|MicroMessenger|TikTok|musical_ly|Snapchat/i.test(ua) || (isIOS() && !isStandalone() && !/Safari\//.test(ua)))
}

/* The same card for whoever just came into a group by its link (Alex, 28 Dec 2026: "a message that for notifications they have
   to get the app", "and show the icon"; event roarme-get-app, groupLink.jsx), on a computer too. A guest on an iPhone keeps
   their place first: what is on the Home Screen starts signed out, and only a full account can sign in there. */
export function InstallPrompt() {
  const [open, setOpen] = useState('') // '' | app (by itself) | bell (just came by a link)
  const [steps, setSteps] = useState(false)
  useEffect(() => {
    const came = () => { if (!isStandalone() && !window.roarDesktop && window.parent === window) { setSteps(false); setOpen('bell') } }
    window.addEventListener('roarme-get-app', came)
    let new_ = false
    try { new_ = !!(localStorage.getItem('rm-gnew') || localStorage.getItem('rm-glink')) } catch { /* private window */ }
    const t = wanted() && !new_ ? setTimeout(() => setOpen((v) => v || 'app'), 1500) : 0 // after the first paint, not over the splash
    return () => { clearTimeout(t); window.removeEventListener('roarme-get-app', came) }
  }, [])
  if (!open) return null
  const later = () => { try { localStorage.setItem(LATER_KEY, String(Date.now())) } catch { /* private mode */ } setOpen('') }
  const install = async () => {
    if (deferred) {
      const e = deferred
      deferred = null
      try { e.prompt(); const r = await e.userChoice; if (r?.outcome === 'accepted') { setOpen(''); return } } catch { /* falls back to the steps */ }
    }
    setSteps(true)
  }
  const ios = isIOS(), phone = onPhone(), inside = insideOther()
  const store = phone && STORES[ios ? 'ios' : 'android']
  const first = !store && phone && (ios || inside) && !!document.documentElement.dataset.guest // keep the place first
  const bell = open === 'bell'
  const keep = () => { later(); window.dispatchEvent(new Event('roarme-keep')) }
  const allow = async () => { later(); await pushFirstTap(getPrefs().notifyPreview) }
  const ask = !phone && typeof Notification !== 'undefined' && Notification.permission === 'default'
  return createPortal(
    <div className="modal-back install-back" onMouseDown={(e) => { if (e.target === e.currentTarget) later() }}>
      <div className="install-card" role="dialog" aria-label={bell ? 'Get Notifications' : 'Install RoarMe'}>
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
        <h2>{bell ? 'Get Notifications' : 'Get the RoarMe App'}</h2>
        {!steps
          ? <p>{store ? 'To know when someone writes to you, get the RoarMe app.'
            : first ? 'To know when someone writes to you, you need RoarMe on your phone. Keep your place first, so the group is there when you open it.'
              : !phone ? 'To know when someone writes to you, allow notifications here, or get RoarMe for Mac and Windows.'
                : bell ? 'To know when someone writes to you, add RoarMe to your phone. It opens full screen, like an app.'
                  : 'Add RoarMe to your Home Screen: it opens full screen, like an app, with notifications when it is closed.'}</p>
          : <ol className="install-steps">
              {inside && <li><span className="install-ico">{menuIco}</span><span>Open <b translate="no">roarme.app/app</b> in <b>{ios ? 'Safari' : 'Chrome'}</b></span></li>}
              <li><span className="install-ico">{ios ? shareIco : menuIco}</span>{ios ? <span>Tap <b>Share</b> in Safari's bar</span> : <span>Open the browser's <b>menu</b></span>}</li>
              <li><span className="install-ico">{addIco}</span>{ios ? <span>Tap <b>Add to Home Screen</b></span> : <span>Tap <b>Add to Home Screen</b> or <b>Install App</b></span>}</li>
              {bell && ios && <li><span className="install-ico">{doorIco}</span><span>Open it from there and sign in the same way</span></li>}
            </ol>}
        {!steps && (store ? <a className="btn btn-main install-go" href={store} onClick={later}>Get the App</a>
          : first ? <button type="button" className="btn btn-main install-go" onClick={keep}>Keep My Place</button>
            : phone ? <button type="button" className="btn btn-main install-go" onClick={install}>Install App</button>
              : ask ? <button type="button" className="btn btn-main install-go" onClick={allow}>Allow Notifications</button> : null)}
        {!phone && <a className={`btn${ask ? '' : ' btn-main install-go'}`} href="/download/" target="_blank" rel="noopener" onClick={later}>Mac and Windows</a>}
        <button type="button" className="btn install-later" onClick={steps ? () => setOpen('') : later}>{steps ? 'Done' : 'Not Now'}</button>
      </div>
    </div>,
    document.body,
  )
}
