import { createPortal } from 'react-dom'
import { sure } from './sure.jsx'
import { Fragment, useEffect, useRef, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL, fileLink, fmtBytes, picLink, picNow, supabase, withName } from './lib.js'
import { Veil } from './blurMedia.jsx'
import { dropLight, lightPath, readyLight } from './light.js'
import { locale } from './i18n.js'
import { I, Modal } from './ui.jsx'
import { PRICING, daysText, gbText, plansFor, r2Transfer, transferPro, transferProNow } from './r2upload.js'
import { inApp } from './push.js'
import { chatMax, proOn } from './mePro.js'
import { MiniPlayer, MusicTile } from './extras.jsx'
import { isAudioFile } from './player.jsx'
import { FULL } from './fullIcons.jsx'

/* RoarTransfer (Alex, 16 Oct): its own window, as on WeTransfer. Pick or drop files, see how big they are against
   the 3 GB, send. The window shows the upload; "Keep chatting" closes it and the upload goes on in the
   chat. When it is done, each file has a small link anyone can download it from, for 3 days. */

// a phone has nothing to drop files from, so it is asked to tap instead
const touchOnly = typeof window !== 'undefined' && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches

export const TRANSFER_MAX = 3 * 1024 ** 3
export const TRANSFER_DAYS = 3
export const untilDate = (ms = Date.now() + TRANSFER_DAYS * 864e5) => new Date(ms).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' })
// the leaf on the recommended durations (Alex, 23 Oct)
const LEAF = <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.leaf}</svg>
const untilTime = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })

export function TransferMark({ big = false }) {
  return (
    <span className={`rt-mark${big ? ' big' : ''}`}>
      <i>{I.transfer}</i>
      <b data-raw="">Roar<span>Transfer</span></b>
    </span>
  )
}

/* the small download link of a transfer: made once per file and kept for this visit */
const links = new Map()
export async function transferLink(file) {
  if (!file?.path) return ''
  if (links.has(file.path)) return links.get(file.path)
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => abc[n % abc.length]).join('')
  const expires = file.expires || new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString()
  const { error } = await supabase.from('roar_transfer_links').insert({ token, path: file.path, name: file.name || 'file', size: file.size || 0, type: file.type || '', expires_at: expires })
  if (error) throw error
  // RoarTransfer's own address since 21 Oct (Alex: roartransfer.com), as short as it can be: roartransfer.com/<token>
  // (older ?t= links keep working)
  const url = `https://roartransfer.com/${token}`
  links.set(file.path, url)
  return url
}

export function CopyLink({ file, className = '', round = false }) {
  const [state, setState] = useState('')
  const copy = async (e) => {
    e.stopPropagation()
    setState('busy')
    try {
      const url = await transferLink(file)
      await navigator.clipboard.writeText(url)
      setState('done')
      setTimeout(() => setState(''), 1800)
    } catch {
      setState('fail')
      setTimeout(() => setState(''), 2200)
    }
  }
  const word = state === 'done' ? 'Link copied' : state === 'fail' ? 'Could not copy' : 'Copy download link'
  if (round) return <button type="button" className={`trx-round${state === 'done' ? ' ok' : ''}`} onClick={copy} disabled={state === 'busy'} title={word} aria-label={word}>{state === 'done' ? I.check : I.link}</button>
  return (
    <button type="button" className={`rt-link ${className}`} onClick={copy} disabled={state === 'busy'}>
      {state === 'done' ? I.check : I.link}<span>{state === 'done' ? 'Link copied' : state === 'fail' ? 'Could not copy' : 'Copy download link'}</span>
    </button>
  )
}

/* The RoarTransfer window (Alex, 22 Oct: "the same as roartransfer.com"): the files go to Cloudflare R2 through
   src/r2upload.js, 1 day up to 5 GB or 3 days up to 3 GB, and come back as ONE link for all of them, with a title,
   a message, a password and an email to you when someone downloads. The chat gets one card for the whole transfer
   (BundleCard). Closing the window while it uploads only hides it: the upload goes on and the card comes when done. */
// slot (Alex, 15 Nov): a place in the attach sheet to stand in, as Telegram's, instead of a window of its own; when the
// sheet goes, an upload carries on hidden and an unstarted one closes
export function TransferWindow({ title, hidden = false, onHide, onClose, onSent, onProgress, slot, initial }) {
  // files dropped on the chat's "Send with RoarTransfer" come in already picked (Alex, 19 Dec 2026)
  const [files, setFiles] = useState(() => (initial?.files || []).slice(0, 1))
  const [phase, setPhase] = useState('pick')
  const [days, setDays] = useState(1)
  const [name, setName] = useState('')
  const [pw, setPw] = useState('')
  const [notify, setNotify] = useState(true)
  const [done, setDone] = useState(0)
  const [res, setRes] = useState(null)
  const [over, setOver] = useState(false)
  const [copied, setCopied] = useState(false)
  const job = useRef(null)
  const pick = useRef(null)
  // a Pro account gets Pro's choices (r2upload.js plansFor, no download limit); the server checks it again
  const [pro, setPro] = useState(transferProNow)
  useEffect(() => { let alive = true; transferPro().then((r) => { if (alive) setPro(r) }); return () => { alive = false } }, [])
  const plans = plansFor(pro)
  const free = !pro && !proOn()
  const { max } = plans.find((x) => x.days === days) || plans[0]
  useEffect(() => { if (!plans.some((x) => x.days === days)) setDays(plans[0].days) }) // Pro ended, or fewer days are left of it
  // the call to Pro is not shown inside the App Store apps (Apple 3.1.1: no buying outside the store from inside them)
  const sell = free && !inApp() && !(typeof window !== 'undefined' && window.roarDesktop?.store)
  const total = files.reduce((n, f) => n + f.size, 0)
  const tooBig = total > max
  // one file at a time (Alex, 24 Dec 2026): it plays in the chat as its own card; of many dropped, the first is kept and said so
  const [many, setMany] = useState(() => (initial?.files || []).length > 1)
  const add = (list) => { if (!list.length) return; setFiles(list.slice(0, 1)); setMany(list.length > 1) }
  const seenInit = useRef(initial)
  useEffect(() => { if (initial && initial !== seenInit.current) { seenInit.current = initial; if (phase === 'pick') add(initial.files) } }, [initial]) // eslint-disable-line react-hooks/exhaustive-deps
  // the ring moves on its own while the phone reports nothing (inside the iPhone app the upload says how far it is
  // only now and then; Alex, 24 Nov: it stood at 0%), creeping toward 95% and never ahead of the truth once it speaks
  const [creep, setCreep] = useState(0)
  useEffect(() => {
    if (phase !== 'up') { setCreep(0); return }
    const t = setInterval(() => setCreep((c) => c + (0.95 - c) * 0.04), 300)
    return () => clearInterval(t)
  }, [phase])
  const real = total ? Math.min(1, done / total) : 0
  const p = phase === 'up' ? Math.max(real, Math.min(creep, real + 0.6)) : real
  useEffect(() => { if (phase === 'up') onProgress?.(p) }, [p, phase]) // eslint-disable-line react-hooks/exhaustive-deps
  const until = (iso) => `${untilDate(new Date(iso).getTime())} ${untilTime(new Date(iso).getTime())}`

  const start = async () => {
    if (!pw) readyLight(files)
    setPhase('up'); setDone(0)
    const opts = { days, title: name.trim(), message: '', password: pw, notify }
    job.current = r2Transfer({ onProgress: setDone })
    const r = await job.current.start(files, opts)
    setRes(r); setPhase('done')
    if (!r.url) dropLight(files)
    if (r.url) onSent?.({ ...r, title: opts.title, message: opts.message, locked: !!pw })
  }
  const cancel = () => { job.current?.stop() }
  // while it uploads, closing only hides the window
  const close = phase === 'up' ? onHide : onClose
  const hadSlot = useRef(false)
  useEffect(() => {
    if (slot) { hadSlot.current = true; return }
    if (slot === null && hadSlot.current) { hadSlot.current = false; (phase === 'up' ? onHide : onClose)?.() }
  }, [slot]) // eslint-disable-line react-hooks/exhaustive-deps
  if (hidden && !slot) return null

  const picking = phase === 'pick' && (
          <>
            {!files.length && (
              <button type="button" className={`rt-drop${over ? ' over' : ''}`} onClick={() => pick.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); add([...(e.dataTransfer?.files || [])]) }}>
                <i>{I.transfer}</i>
                <span className="rt-drop-text"><b>{touchOnly ? 'Choose your file' : 'Drop your file here'}</b><small>One file at a time</small></span>
              </button>
            )}
            <input ref={pick} type="file" hidden onChange={(e) => { add([...(e.target.files || [])]); e.target.value = '' }} />
            {files.length > 0 && (
              <ul className="rt-files">
                {files.map((f, n) => (
                  <li key={`${f.name}-${n}`}>
                    <span className="rt-file-ico">{/^video\//.test(f.type) ? I.play : /^image\//.test(f.type) ? I.image : I.file}</span>
                    <span className="rt-file-text"><b>{f.name}</b><small>{fmtBytes(f.size)}</small></span>
                    <button type="button" className="rt-x" onClick={() => { setFiles([]); setMany(false) }} aria-label="Remove">{I.x}</button>
                  </li>
                ))}
              </ul>
            )}
            {files.length > 0 && (
              <div className={`rt-meter${tooBig ? ' over' : ''}`}>
                <span className="rt-bar"><i style={{ width: `${Math.min(100, (total / max) * 100)}%` }} /></span>
                <small><b>{fmtBytes(total)}</b>{` of ${gbText(max)}`}<span>{' · '}</span><span>{many ? 'Only the first file was kept' : 'One file at a time'}</span></small>
              </div>
            )}
            {/* how long it stays, in one low row, with one line for the day picked (Alex, 24 Dec 2026: "the Transfer button is out of
                sight, the days much lower, title and the rest much smaller, no message") */}
            <div className="rtc-days" role="radiogroup" aria-label="How long the link lasts">
              {plans.map((x) => (
                <button key={x.days} type="button" role="radio" aria-checked={days === x.days} className={days === x.days ? 'on' : ''} onClick={() => setDays(x.days)}>
                  {daysText(x.days)}{x.eco && <span className="rt-leaf" title="Recommended">{LEAF}</span>}
                </button>
              ))}
            </div>
            <p className="rtc-line"><span>{`until ${untilDate(Date.now() + days * 864e5)}`}</span><span>{`up to ${gbText(max)}`}</span><span>{!free ? 'No download limit' : 'Up to 5 downloads'}</span></p>
            {!files.length && <p className="rt-eco">{LEAF}<span>{plans[0].max === plans[1].max ? 'The greener choice: most files are picked up the same day, so a 1-day link spends less time on our servers.' : 'The greener choice is also the bigger one: most files are picked up the same day, so a 1-day link spends less time on our servers and carries up to 5 GB.'}</span></p>}
            {sell && !files.length && (
              <div className="rt-upsell">
                <span className="rt-pro">PRO</span>
                <b>Send bigger, keep longer</b>
                <ul><li>Up to 200 GB a transfer</li><li>Links up to 3 months with a yearly plan</li><li>No download limit</li><li>Your own page to receive files</li></ul>
                <a className="rt-upsell-go" href={PRICING} target="_blank" rel="noreferrer noopener">See RoarTransfer Pro</a>
              </div>
            )}
            {files.length > 0 && (
              <div className="rtc-opts">
                <input value={name} onChange={(e) => setName(e.target.value.slice(0, 120))} placeholder="Title" aria-label="Title (optional)" />
                <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value.slice(0, 100))} placeholder="Password" aria-label="Password (optional)" />
                <label className="rt-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /><span>Email me when it is downloaded</span></label>
              </div>
            )}
            {files.length > 0 && <button type="button" className="rt-send" disabled={tooBig} onClick={start}>{tooBig ? `Over ${gbText(max)}` : 'Transfer'}{!tooBig && I.send}</button>}
          </>
  )
  const R = 54
  const C = 2 * Math.PI * R
  return (
    slot ? createPortal(<div className="rt-slot">
      <div className={`rt is-${phase}${phase === 'pick' && files.length ? ' rtc-has' : ''}`}>
        <div className="rt-top"><TransferMark />{pro && <span className="rt-pro">PRO</span>}</div>
        {picking}
        {phase === 'up' && (
          <>
            <span className="rt-ring">
              <svg viewBox="0 0 128 128" width="160" height="160" aria-hidden="true">
                <circle cx="64" cy="64" r={R} className="ring-track" />
                <circle cx="64" cy="64" r={R} className="rt-ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
              </svg>
              <b>{Math.round(p * 100)}%</b>
            </span>
            <p className="rt-sub">{fmtBytes(Math.min(Math.round(p * total), total))} of {fmtBytes(total)}</p>
            <p className="rt-hint">You can keep chatting: it goes on uploading, and the link comes into the chat when it is done.</p>
            <div className="rt-acts rt-up-acts">
              <button type="button" className="btn" onClick={cancel}>{I.x}<span>Stop</span></button>
              <button type="button" className="btn btn-main" onClick={onHide}>{I.check}<span>Keep Chatting</span></button>
            </div>
          </>
        )}
        {phase === 'done' && res && (
          <>
            <span className={`rt-done${res.url ? '' : ' fail'}`}>{res.url ? I.check : I.x}</span>
            <p className="rt-title">{res.url ? 'Sent!' : 'Nothing was sent'}</p>
            {res.url && <p className="rt-sub">{`In ${title}, and anyone with the link can download until ${until(res.expires)}.`}</p>}
            {res.url && pw && <p className="rt-sub">It asks for the password.</p>}
            {res.errs.length > 0 && <p className="auth-err">{res.errs.join(' · ')}</p>}
            {res.url && (
              <button type="button" className={`rt-link${copied ? ' ok' : ''}`} onClick={async () => { try { await navigator.clipboard.writeText(res.url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* not allowed */ } }}>
                {copied ? I.check : I.link}<span>{copied ? 'Link copied' : res.url.replace('https://', '')}</span>
              </button>
            )}
            <button type="button" className="btn btn-main rt-go" onClick={onClose}><span>Done</span></button>
          </>
        )}
      </div>
</div>, slot) : (
    <Modal title="RoarTransfer" onClose={close}>
      <div className={`rt is-${phase}${phase === 'pick' && files.length ? ' rtc-has' : ''}`}>
        <div className="rt-top"><TransferMark />{pro && <span className="rt-pro">PRO</span>}</div>
        {picking}
        {phase === 'up' && (
          <>
            <span className="rt-ring">
              <svg viewBox="0 0 128 128" width="160" height="160" aria-hidden="true">
                <circle cx="64" cy="64" r={R} className="ring-track" />
                <circle cx="64" cy="64" r={R} className="rt-ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - p)} />
              </svg>
              <b>{Math.round(p * 100)}%</b>
            </span>
            <p className="rt-sub">{fmtBytes(Math.min(Math.round(p * total), total))} of {fmtBytes(total)}</p>
            <p className="rt-hint">You can keep chatting: it goes on uploading, and the link comes into the chat when it is done.</p>
            <div className="rt-acts rt-up-acts">
              <button type="button" className="btn" onClick={cancel}>{I.x}<span>Stop</span></button>
              <button type="button" className="btn btn-main" onClick={onHide}>{I.check}<span>Keep Chatting</span></button>
            </div>
          </>
        )}
        {phase === 'done' && res && (
          <>
            <span className={`rt-done${res.url ? '' : ' fail'}`}>{res.url ? I.check : I.x}</span>
            <p className="rt-title">{res.url ? 'Sent!' : 'Nothing was sent'}</p>
            {res.url && <p className="rt-sub">{`In ${title}, and anyone with the link can download until ${until(res.expires)}.`}</p>}
            {res.url && pw && <p className="rt-sub">It asks for the password.</p>}
            {res.errs.length > 0 && <p className="auth-err">{res.errs.join(' · ')}</p>}
            {res.url && (
              <button type="button" className={`rt-link${copied ? ' ok' : ''}`} onClick={async () => { try { await navigator.clipboard.writeText(res.url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* not allowed */ } }}>
                {copied ? I.check : I.link}<span>{copied ? 'Link copied' : res.url.replace('https://', '')}</span>
              </button>
            )}
            <button type="button" className="btn btn-main rt-go" onClick={onClose}><span>Done</span></button>
          </>
        )}
      </div>
    </Modal>
    )
  )
}

/* one transfer in the chat: its title, its files, until when, Open and Copy link (the files live on roartransfer.com) */
/* What a card's videos, songs and pictures are played from (Alex, 24 Dec 2026: "when it is a video let it play straight
   away, as on RoarTransfer, and sound and pictures too"): the addresses the link's own page plays from, good for an
   hour; asking for them counts as no open and no download. A link with a password, or one with a download limit (a
   free sender's), gives none, and its files stay as rows. */
const plays = new Map() // the link's token -> { at, job }
const playable = (f) => /^(video|image)\//.test(f.type || '') || isAudioFile(f)
function playLinks(token) {
  const had = plays.get(token)
  if (had && Date.now() - had.at < 50 * 6e4) return had.job
  const job = fetch(`${SUPABASE_URL}/functions/v1/roar-transfer-get?t=${encodeURIComponent(token)}`).then((r) => r.json())
    .then((d) => Object.fromEntries((d.files || [d]).map((f) => [f.token || token, f.view || '']))).catch(() => { plays.delete(token); return {} })
  plays.set(token, { at: Date.now(), job })
  return job
}
const viewIn = (v, f) => v[f.token] || (Object.keys(v).length === 1 ? Object.values(v)[0] : '') || ''
/* A video or a picture on a card: only its small still is read when the chat opens (light.js; one sent before it shows the
   link's own preview picture). A tap plays the light copy, or the original of a small video; a picture opens whole. */
function CardStill({ f, t, first, onView, onCinema }) {
  const vid = /^video\//.test(f.type || '')
  const [still, setStill] = useState(() => (f.thumb ? picNow(f.thumb) : first ? `${SUPABASE_URL}/functions/v1/roar-transfer-get?t=${encodeURIComponent(t.token)}&og=1` : ''))
  useEffect(() => { if (!f.thumb || still) return undefined; let alive = true; picLink(f.thumb).then((u) => { if (alive && u) setStill(u) }); return () => { alive = false } }, [f.thumb]) // eslint-disable-line react-hooks/exhaustive-deps
  const [src, setSrc] = useState('')
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState(false) // no address to play from, or this device cannot
  const can = vid ? f.light !== false && !no : !no
  const tap = async (e) => {
    e.stopPropagation()
    if (busy || !can || Date.now() - (window.roarHeldAt || 0) < 800) return
    setBusy(true)
    const light = lightPath(f.light)
    const v = light ? {} : await playLinks(t.token)
    const u = light ? await fileLink({ path: light, type: 'video/mp4' }) : viewIn(v, f)
    setBusy(false)
    if (vid) { if (u) setSrc(u); else if (Object.keys(v).length) setNo(true) } else if (u || still) onView?.({ url: u || still, type: f.type, name: f.name })
  }
  const big = (at, full) => { document.querySelectorAll('.vid-box video').forEach((v) => v.pause()); onCinema({ kind: 'file', src, at, full }) }
  const box = { aspectRatio: f.thumb && f.tw && f.th ? `${f.tw} / ${f.th}` : '1200 / 630' }
  if (vid && (no || (!can && !still))) return <li><span>{I.play}</span><b>{f.name}</b><small>{fmtBytes(f.size)}</small></li>
  if (src) {
    return (
      <li className="rtp"><span className="rtp-media" onErrorCapture={() => { setSrc(''); setNo(true) }}>
        <span className="vid-box"><MiniPlayer src={src} poster={still || undefined} autoPlay onDouble={onCinema && ((at) => big(at))} onFull={onCinema && ((at) => big(at, true))} /></span>
      </span></li>
    )
  }
  return (
    <li className="rtp"><span className="rtp-media rtp-still" style={box} role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} aria-label={can ? (vid ? 'Play' : f.name) : undefined} onClick={tap}>
      {still && <img className="pic-img ready" src={still} alt="" decoding="async" draggable={false} onError={() => setStill('')} />}
      {still && <Veil k={f.thumb || t.token} />}
      {vid && can && <i className={`vid-play${busy ? ' spin' : ''}`}>{I.play}</i>}
    </span></li>
  )
}
function CardMedia({ f, url, from, onView, onBad }) {
  const file = { url, name: f.name, size: f.size, type: f.type }
  if (isAudioFile(f)) return <MusicTile file={file} from={from} />
  return (
    <span className="rtp-media" onErrorCapture={onBad}>
      <img className="pic-img ready" src={url} alt={f.name} loading="lazy" decoding="async" draggable={false} onClick={(e) => { e.stopPropagation(); onView?.(file) }} />
      <Veil k={url} />
    </span>
  )
}

export function BundleCard({ t, from = '', onView, onCinema }) {
  const [copied, setCopied] = useState(false)
  const files = t.files || []
  const size = files.reduce((n, f) => n + (f.size || 0), 0)
  const gone = t.expires && new Date(t.expires).getTime() < Date.now()
  const [views, setViews] = useState({})
  const open = !gone && !t.locked && !!t.token
  // shown by its still; an older card's first video or picture by the link's own preview picture
  const lead = files.find((f) => /^video\//.test(f.type || '')) || files.find((f) => /^image\//.test(f.type || ''))
  const stillOf = (f) => open && (/^video\//.test(f.type || '') || (!!f.thumb && /^image\//.test(f.type || '')))
  const live = open && files.slice(0, 5).some((f) => playable(f) && !stillOf(f))
  useEffect(() => { if (!live) return undefined; let alive = true; playLinks(t.token).then((v) => { if (alive) setViews(v) }); return () => { alive = false } }, [t.token, live])
  const [bad, setBad] = useState({}) // a kind this device cannot show: its row, as before
  const viewOf = (f) => (live && playable(f) && !bad[f.token] ? views[f.token] || (files.length === 1 ? Object.values(views)[0] : '') || '' : '')
  const copy = async (e) => { e.stopPropagation(); try { await navigator.clipboard.writeText(t.url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* not allowed */ } }
  // ended, it is one line: what it was and Expired, with the message's time beside it (Alex, 24 Dec 2026)
  if (gone) return <div className="rt-card gone"><span className="rt-gone-i">{I.transfer}</span><b className="rt-gone-name">{t.title || (files.length === 1 ? files[0].name : `${files.length} files`)}</b><small className="rt-gone-x">Expired</small></div>
  return (
    <div className="rt-card">
      <div className="rt-card-head"><TransferMark /><small>{`${files.length === 1 ? '1 file' : `${files.length} files`} · ${fmtBytes(size)}`}</small></div>
      {t.title && <b className="rt-card-title">{t.title}</b>}
      {t.message && <p className="rt-card-msg">{t.message}</p>}
      <ul className="rt-card-files">
        {files.slice(0, 5).map((f) => {
          if (stillOf(f)) return <CardStill key={f.token || f.name} f={f} t={t} first={f === lead} onView={onView} onCinema={onCinema} />
          const url = viewOf(f)
          return (
            <Fragment key={f.token || f.name}>
              {url && <li className={`rtp${isAudioFile(f) ? ' rtp-song' : ''}`}><CardMedia f={f} url={url} from={from} onView={onView} onBad={() => setBad((b) => ({ ...b, [f.token]: true }))} /></li>}
              {!url && <li><span>{/^video\//.test(f.type) ? I.play : /^image\//.test(f.type) ? I.image : I.file}</span><b>{f.name}</b><small>{fmtBytes(f.size)}</small></li>}
            </Fragment>
          )
        })}
        {files.length > 5 && <li className="more"><small>{`and ${files.length - 5} more`}</small></li>}
      </ul>
      <p className="rt-card-until">{t.locked && <>{I.lock}<span>Password</span><span>·</span></>}<span>{`Until ${untilDate(new Date(t.expires).getTime())} ${untilTime(new Date(t.expires).getTime())}`}</span></p>
      <div className="rt-card-acts">
        <a className="btn btn-main" href={t.url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>{I.download}<span>Open</span></a>
        <button type="button" className="btn btn-main" onClick={copy}>{copied ? I.check : I.link}<span>{copied ? 'Copied' : 'Copy link'}</span></button>
      </div>
    </div>
  )
}

/* one open or one download for the sender's panel (roar_transfer_hit). keepalive: a click on Download starts the file
   at once and the browser drops an ordinary request on the way, so downloads stayed at 0 (Alex, 21 Oct) */
const countHit = (t, dl) => fetch(`${SUPABASE_URL}/rest/v1/rpc/roar_transfer_hit`, {
  method: 'POST', keepalive: true,
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ t, dl }),
}).catch(() => {})

/* the page a download link opens (?t=…): no account needed, the file's name, size, expiry and a Download button */
// one of Alex's stills behind the card, a new one each visit, as on RoarTransfer's own page (public/transfer/stills)
const STILLS = ['salon', 'shoes', 'tartan', 'corridor', 'sunflower', 'silhouette']
export function TransferPage({ token }) {
  const [info, setInfo] = useState(null)
  const [still] = useState(() => `${import.meta.env.BASE_URL}transfer/stills/${STILLS[Math.floor(Math.random() * STILLS.length)]}.webp`)
  const [bgOn, setBgOn] = useState(false)
  useEffect(() => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme || 'glass'
    fetch(`${SUPABASE_URL}/functions/v1/roar-transfer-get?t=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((d) => { setInfo(d?.used ? { ...d, error: 'used' } : d); if (!d?.error) countHit(token, false) })
      .catch(() => setInfo({ error: 'offline' }))
  }, [token])
  const left = info?.expires ? new Date(info.expires).getTime() - Date.now() : 0
  const isVid = /^video\//.test(info?.type || '')
  const isImg = /^image\//.test(info?.type || '')
  return (
    <div className="rt-page">
      {/* Alex, 21 Oct: the changing pictures and the same frosted glass as RoarTransfer's own page */}
      <div className={`rt-bg${bgOn ? ' on' : ''}`} aria-hidden="true"><img src={still} alt="" onLoad={() => setBgOn(true)} /></div>
      <div className="rt-card">
        <TransferMark big />
        {!info && <span className="pic-wait rt-wait" />}
        {info?.error && (
          <>
            <span className="rt-done fail">{info.error === 'offline' ? I.x : I.timer}</span>
            <p className="rt-title">{info.error === 'expired' ? 'This transfer has expired' : info.error === 'used' ? 'Download limit reached' : info.error === 'offline' ? 'Could not reach RoarTransfer' : 'This link does not work'}</p>
            <p className="rt-sub">{info.error === 'expired' ? 'Files on RoarTransfer are kept 1 to 7 days. Ask for it to be sent again.' : info.error === 'used' ? 'This file has been downloaded as many times as it can be. Ask for it to be sent again.' : info.error === 'offline' ? 'Check the connection and try again.' : 'Check that the whole link was copied.'}</p>
          </>
        )}
        {info && !info.error && (
          <>
            <p className="rt-sub">Someone sent you a file with RoarMe.</p>
            {isVid && info.view && <video className="rt-preview" src={info.view} controls playsInline preload="metadata" />}
            {isImg && info.view && <img className="rt-preview" src={info.view} alt="" />}
            <ul className="rt-files">
              <li>
                <span className="rt-file-ico">{isVid ? I.play : isImg ? I.image : I.file}</span>
                <span className="rt-file-text"><b>{info.name}</b><small>{fmtBytes(info.size)}{info.left != null && ` · ${info.left === 1 ? '1 download left' : `${info.left} downloads left`}`}</small></span>
              </li>
            </ul>
            <div className="rt-facts"><span className={`tr-exp${left < 864e5 ? ' soon' : ''}`}>{I.timer}<span>Expires {untilDate(Date.now() + left)} {untilTime(Date.now() + left)}</span></span></div>
            <a className="btn btn-main rt-go" href={withName(info.url, info.name)} download={info.name} onClick={() => { if (!info.counted) countHit(token, true) }}>{I.download}<span>Download</span></a>
          </>
        )}
      </div>
    </div>
  )
}

/* Settings > RoarTransfer (Alex, 21 Oct): everything this person sent with RoarTransfer, newest first: where it went,
   how big, how long it stays, how many opened the link and downloaded it; Copy link while it lives, Stop on an emailed one.
   The data: roar_my_transfers (one row per file, from the chats and from RoarMail links). */
const dayOf = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
const leftOf = (iso) => {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return ''
  const h = Math.round(ms / 36e5)
  return h < 24 ? `${Math.max(1, h)} h left` : `${Math.round(h / 24)} days left`
}
export const transferIcon = (type = '') => (/^video\//.test(type) ? I.play : /^image\//.test(type) ? I.image : /^audio\//.test(type) ? I.mic : I.file)
export const transferAlive = (t) => !t.deleted && !t.stopped && new Date(t.expires).getTime() > Date.now()

export function MyTransfers({ toast }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [show, setShow] = useState('all')
  const load = () => supabase.rpc('roar_my_transfers').then(({ data, error }) => { if (error) setErr(error.message); else setList(data || []) })
  useEffect(() => { load() }, [])
  const stop = async (t) => {
    if (!(await sure(`Stop the link to ${t.name}? Nobody can download it any more.`))) return
    const { error } = await supabase.rpc('roar_transfer_stop', { p: t.path })
    if (error) { toast?.(error.message); return }
    toast?.('Link stopped'); load()
  }
  const all = list || []
  const live = all.filter(transferAlive)
  const shown = show === 'live' ? live : all
  const sum = (l, k) => l.reduce((a, t) => a + Number(t[k] || 0), 0)
  return (
    <div className="adm rt-panel">
      <div className="adm-stats rt-stats">
        <span><b>{list ? all.length : '…'}</b><small>Sent</small></span>
        <span><b>{list ? fmtBytes(sum(all, 'size')) : '…'}</b><small>In all</small></span>
        <span><b>{list ? live.length : '…'}</b><small>Live now</small></span>
        <span><b>{list ? sum(all, 'downloads') : '…'}</b><small>Downloads</small></span>
      </div>
      <div className="seg rt-seg">
        <button type="button" className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>All</button>
        <button type="button" className={show === 'live' ? 'on' : ''} onClick={() => setShow('live')}>Live</button>
      </div>
      {err && <p className="adm-err">{err}</p>}
      <div className="adm-list">
        {!list && !err && <p className="muted">Loading…</p>}
        {list && !shown.length && <p className="muted">{show === 'live' ? 'Nothing live right now.' : `You have not sent anything with RoarTransfer yet. Files over ${chatMax() / 1e6} MB in a chat go with it.`}</p>}
        {shown.map((t) => {
          const alive = transferAlive(t)
          return (
            <div key={t.path} className={`adm-row rt-row${alive ? '' : ' gone'}`}>
              <span className="adm-ico tr">{transferIcon(t.type)}</span>
              <span className="adm-main">
                <b title={t.name}>{t.name}</b>
                <small>{t.source === 'link' ? 'By email' : t.room_kind === 'group' ? (t.room_title || 'A group') : 'A private chat'} · {dayOf(t.created_at)}</small>
              </span>
              {alive && <span className="rt-acts"><CopyLink file={{ path: t.path, name: t.name, size: t.size, type: t.type, expires: t.expires }} round />{t.source === 'link' && <button type="button" className="trx-round" onClick={() => stop(t)} title="Stop the link" aria-label="Stop the link">{I.x}</button>}</span>}
              <span className="adm-chips">
                <i>{fmtBytes(Number(t.size || 0))}</i>
                <i className={alive ? 'tr' : 'gone'}>{t.deleted ? 'Deleted' : t.stopped ? 'Stopped' : alive ? leftOf(t.expires) : 'Expired'}</i>
                <i>{Number(t.opens || 0)} opened</i>
                <i>{Number(t.downloads || 0)} downloaded{t.last_download ? ` · last ${dayOf(t.last_download)}` : ''}</i>
              </span>
            </div>
          )
        })}
      </div>
      <p className="adm-note muted">Files stay 3 days, then they are removed; the list keeps them. Opens and downloads count the people who used a download link.</p>
    </div>
  )
}
