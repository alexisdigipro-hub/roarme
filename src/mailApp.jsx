// The RoarMail app for iPhone (Alex, 27 Dec 2026: "make RoarMail for the phone, exactly as the mail inside RoarMe"). The frame
// is the one Chat.jsx puts round ROARMAIL, piece by piece with the same classes, and inside it is the very same mail
// (mail.jsx), so both look and work alike and a change there is a change here. Only this frame is of its own: the bar at
// the foot has New Message, Mail, Contacts and Settings (Alex, 2 Jan 2027), since there are no chats and no calls. Built with `vite build --mode mail`
// (mailOnly.js, scripts/mail-app.mjs); RoarMe's own build never holds this file.
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { accounts, switchAccount } from './accounts.js'
import { keptBook, loadBook } from './book.jsx'
import { DOTS3 } from './chatCommon.jsx'
import { haptic, supabase } from './lib.js'
import { MailView } from './mail.jsx'
import { MAIL_I, mailBackNow, mailCanBack, mailHomeNext, nextStep, openMailFromUnread, useMailUnread } from './mailCore.jsx'
import { usePagePull } from './pagePull.jsx'
import { part } from './part.js'
import { useOneHand, usePrefs } from './prefs.js'
import { usePrefSync } from './prefSync.js'
import { onNotificationTap, pushFirstTap, pushSync, setBadge } from './push.js'
import { stayGet, staySet } from './stay.js'
import { FOOT_I, I, Wordmark, svg, useLens, useLiquid } from './ui.jsx'

const SettingsMenu = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsMenu })))
const SettingsPage = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsPage })))
const Profile = part(() => import('./myProfile.jsx').then((m) => ({ default: m.Settings })))
if (typeof window !== 'undefined') setTimeout(() => { import('./SettingsPages.jsx'); import('./myProfile.jsx') }, 2500)

const cmd = (what) => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what } }))
const HOLD = <i className="round" style={{ visibility: 'hidden' }} aria-hidden="true" /> // keeps the head as tall, and the name in the middle, where it has no button
const STOPS = ['mail', 'contacts', 'settings'] // in the bar's order; New Message, its first button, opens a window and is no screen

export default function MailApp({ me, setMe }) {
  const prefs = usePrefs()
  usePrefSync(me.id) // the same settings as in RoarMe, on every device
  const [tab, setTab] = useState(() => { const t = stayGet('mailtab', 'mail'); return t === 'settings' ? t : 'mail' }) // mail | settings; Contacts is a step of the mail
  useEffect(() => { staySet('mailtab', tab) }, [tab])
  const [setPage, setSetPage] = useState(() => stayGet('mailset', ''))
  useEffect(() => { staySet('mailset', setPage) }, [setPage])

  // where the mail stands, as it tells it (mail.jsx)
  const [step, setStep] = useState('')
  const [back, setBack] = useState(mailCanBack)
  const [edit, setEdit] = useState(false)
  useEffect(() => {
    const on = [['roarme-mail-step', setStep], ['roarme-mail-canback', (v) => setBack(!!v)], ['roarme-mail-edit', (v) => setEdit(!!v)]].map(([k, f]) => [k, (e) => f(e.detail)])
    on.forEach(([k, f]) => window.addEventListener(k, f))
    return () => on.forEach(([k, f]) => window.removeEventListener(k, f))
  }, [])
  const at = tab === 'settings' ? 'settings' : step === 'contacts' ? 'contacts' : 'mail'

  // the names and pictures of the address book, and of the people on RoarMe its contacts are linked to
  const [book, setBook] = useState(() => keptBook(me.id))
  const [people, setPeople] = useState({})
  useEffect(() => {
    let gone = false
    loadBook(me.id).then((b) => {
      if (gone) return
      setBook(b)
      const ids = [...new Set((b || []).map((x) => x.person).filter(Boolean))].slice(0, 100)
      if (ids.length) supabase.from('roar_people').select('id, display_name, username, avatar_url').in('id', ids).then(({ data }) => { if (!gone && data) setPeople(Object.fromEntries(data.map((p) => [p.id, p]))) })
    }).catch(() => {})
    return () => { gone = true }
  }, [me.id])

  const [note, setNote] = useState('')
  const noteT = useRef(0)
  const toast = useCallback((s) => { if (s) haptic(6); setNote(s); clearTimeout(noteT.current); noteT.current = setTimeout(() => setNote(''), 2200) }, [])
  useEffect(() => { const f = (e) => toast(e.detail); window.addEventListener('roarme-notice', f); return () => window.removeEventListener('roarme-notice', f) }, [toast])

  // unread mail: on Mail in the bar and on the app's icon
  const unread = useMailUnread(true)
  useEffect(() => { setBadge(prefs.badge === false ? 0 : unread) }, [unread, prefs.badge])

  // notifications: asked on the first tap, kept fresh at every start, and a tapped one opens its very mail
  useEffect(() => { pushSync(true) }, [])
  useEffect(() => {
    const ask = () => { pushFirstTap(true) }
    window.addEventListener('click', ask, { once: true })
    return () => window.removeEventListener('click', ask)
  }, [])
  useEffect(() => onNotificationTap((room, to) => {
    const m = String(room || '').match(/^mail:([^|]+)\|(.+)\|(\d+)$/)
    if (!m) return
    if (to && to !== me.id && accounts().some((a) => a.id === to)) { switchAccount(to); return }
    setTab('mail')
    openMailFromUnread({ account: m[1], path: m[2], uid: Number(m[3]) })
  }), [me.id])

  // the bar at the foot, and a slide sideways from one of its screens to the next, as in RoarMe
  const go = (to) => {
    if (to === 'settings') { setTab('settings'); return }
    if (to === 'contacts') { if (tab === 'mail') cmd('contacts'); else { nextStep.contacts = true; setTab('mail') } return }
    mailHomeNext(); setTab('mail')
  }
  // New Message opens over the mail, from Settings too
  const write = () => { if (tab === 'mail') cmd('new'); else { nextStep.compose = true; setTab('mail') } }
  const goStop = (dir) => { const next = STOPS[STOPS.indexOf(at) + dir]; if (next) { haptic(8); go(next) } }
  const stopRef = useRef(goStop)
  stopRef.current = goStop
  useEffect(() => { const f = (e) => stopRef.current(e.detail > 0 ? 1 : -1); window.addEventListener('roarme-stop', f); return () => window.removeEventListener('roarme-stop', f) }, [])
  const slide = useRef(null)
  const slideEnd = (x, y) => {
    const s = slide.current; slide.current = null
    if (!s || x == null) return
    const dx = x - s.x, dy = y - s.y
    if (Math.abs(dx) >= 60 && Math.abs(dx) >= Math.abs(dy) * 1.5) goStop(dx < 0 ? 1 : -1)
  }
  const onSlide = {
    // inside the mail past its home a slide goes back or on (mail.jsx), never to another screen
    onTouchStart: (e) => { const t = e.touches[0]; slide.current = e.touches.length === 1 && (at !== 'mail' || e.target.closest('.rmx-accl')) && !e.target.closest('input, .seg, .foot, .modal-back') ? { x: t.clientX, y: t.clientY } : null },
    onTouchMove: (e) => { const s = slide.current; if (s) { s.lx = e.touches[0].clientX; s.ly = e.touches[0].clientY } },
    onTouchEnd: (e) => slideEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY),
    onTouchCancel: () => slideEnd(slide.current?.lx, slide.current?.ly),
  }
  const lens = useLens(`${at}|${prefs.footWords}`)
  useLiquid(lens, at)
  const pagePull = usePagePull(true)
  const ohm = useOneHand() && tab === 'settings'
  const [slot, setSlot] = useState(null) // One-Hand Mode: where Settings puts its search

  return (
    <div className="app">
      <aside className={`side${ohm ? ' ohm' : ''}${tab === 'mail' ? ' mail-env' : ''}`}>
        <div className="side-col" {...onSlide}>
          {ohm && <div className="ohm-top"><Wordmark /></div>}
          <div className="side-head">
            {tab === 'mail' && at !== 'contacts' ? (
              <span className="mail-hl">
                {(back || (step && step !== 'accs')) && <button type="button" className="round mail-hback" aria-label="Back" title="Back" data-back="" onClick={() => (mailCanBack() ? mailBackNow() : cmd('up'))}>{MAIL_I.back}</button>}
                <button type="button" className={`pill-btn head-edit${edit ? ' on' : ''}`} aria-label={edit ? 'Done' : 'Edit Mailboxes'} title={edit ? 'Done' : 'Edit Mailboxes'} onClick={() => cmd('edit')}><span className="he-word">{edit ? 'Done' : 'Edit'}</span><span className="he-ico">{edit ? I.check : DOTS3}</span></button>
              </span>
            ) : <span className="mail-hl">{HOLD}</span>}
            <span className="side-brand">{ohm ? <span className="ohm-slot" ref={setSlot} /> : <Wordmark />}</span>
            <span className="side-acts"><span className="plus-wrap">
              {tab === 'mail' && <>
                <button type="button" className="round head-mailsearch" aria-label="Search Mail" title="Search Mail" onClick={() => cmd('search')}>{I.search}</button>
              </>}
              {tab !== 'mail' && HOLD}
            </span></span>
          </div>
          {tab === 'mail' && (
            <div className="rooms-area">
              <i className="top-haze" aria-hidden="true"><b /><b /><b /></i>
              <div className="rooms-pager"><div className="rooms-track"><div className="rooms">
                <MailView me={me} people={people} book={book} />
              </div></div></div>
            </div>
          )}
          {tab === 'settings' && <Suspense fallback={<div className="side-scroll" />}><SettingsMenu findAt={ohm ? slot : null} me={me} setMe={setMe} page={setPage || 'general'} onPage={setSetPage} /></Suspense>}
          {tab === 'settings' && <a className="foot-bar-empty" href="https://www.themadlions.com" target="_blank" rel="noopener noreferrer" aria-label="THEMADLIONS website"><span>THE<b>MAD</b>LIONS</span></a>}
        </div>
        <nav ref={lens} className="foot lens" data-travel="">
          <button type="button" className="foot-newmail" onClick={write}>{MAIL_I.compose}<span>New Message</span></button>
          <button type="button" className={`foot-mail${at === 'mail' ? ' on' : ''}`} onClick={() => go('mail')}><span className="foot-ico">{FOOT_I.mail}{unread > 0 && <i>{unread > 99 ? '99+' : unread}</i>}</span><span>Mail</span></button>
          <button type="button" className={`foot-contacts${at === 'contacts' ? ' on' : ''}`} onClick={() => go('contacts')}>{FOOT_I.contacts}<span>Contacts</span></button>
          <button type="button" className={`foot-settings${at === 'settings' ? ' on' : ''}`} onClick={() => go('settings')}>{FOOT_I.settings}<span>Settings</span></button>
        </nav>
      </aside>
      {pagePull}
      <main className="main">
        {tab === 'settings' && <Suspense fallback={<div className="set-body" />}><SettingsPage page={setPage || 'general'} chosen={!!setPage} onPage={setSetPage} onBack={() => setSetPage('')} toast={toast} me={me} setMe={setMe} profile={<Profile me={me} setMe={setMe} inline />} /></Suspense>}
      </main>
      {note && <div className="toast" role="status">{note}</div>}
    </div>
  )
}
