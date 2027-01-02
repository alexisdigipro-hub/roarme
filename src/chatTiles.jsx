// What a message shows besides words: photos, collages, files, transfers, contacts, the round video while it records, the day line.
// (out of Chat.jsx, 22 Dec 2026)
import { useEffect, useRef, useState } from 'react'
import { boxOf, keepShape, picShaped, shapeOf } from './shapes.js'
import { fileLink, fmtBytes, nameOf, picLink, picNow, thumbOf, vidLink, vidNow } from './lib.js'
import { Veil, useBlur } from './blurMedia.jsx'
import { Avatar, I } from './ui.jsx'
import { inApp } from './push.js'
import { getLink } from './saveFile.js'
import { lightPath } from './light.js'
import { createPortal } from 'react-dom'
import { CHEV_L, CHEV_U, VNOTE_I } from './chatCommon.jsx'
import { CopyLink, TRANSFER_DAYS, TransferMark } from './transfer.jsx'
import { FULL } from './fullIcons.jsx'

export function DayLine({ label, onCal }) {
  const [on, setOn] = useState(false)
  const t = useRef(0)
  const wRef = useRef(null)
  const [gap, setGap] = useState(0)
  useEffect(() => () => clearTimeout(t.current), [])
  const tap = () => {
    if (on) { clearTimeout(t.current); setOn(false); onCal(); return }
    setGap((wRef.current?.offsetWidth || 60) + 18)
    setOn(true); clearTimeout(t.current); t.current = setTimeout(() => setOn(false), 2500)
  }
  return (
    <div className={`day dl${on ? ' show' : ''}`} style={{ '--g': `${on ? gap : 0}px` }}>
      <div role="button" tabIndex={0} className="dl-hit" aria-label={label} title={label} onClick={tap} onKeyDown={(e) => { if (e.key === 'Enter') tap() }}>
        <i className="dl-l" /><i className="dl-r" /><b ref={wRef} className="dl-w">{label}</b>
      </div>
    </div>
  )
}

/* a photo or GIF in a message; with automatic download off (or a GIF set not to move) it waits for a tap */
const url0 = (go, file) => (go ? picNow(thumbOf(file)) : '')
const cgUp = new Map() // a photo's path -> it is upright, for this visit
function cgPlan(n, up) {
  if (up) {
    if (n === 2) return { show: 2, c: 2, r: 1, ar: '4 / 3', cells: [[1, 1], [1, 1]] }
    const side = Math.min(n - 1, 3)
    return { show: side + 1, c: 3, r: side, ar: side === 1 ? '1 / 1' : side === 2 ? '1 / 1.05' : '1 / 1.15', cells: [[2, side], ...Array(side).fill([1, 1])] }
  }
  if (n === 2) return { show: 2, c: 2, r: 1, ar: '2 / 1', cells: [[1, 1], [1, 1]] }
  if (n === 3) return { show: 3, c: 3, r: 2, ar: '3 / 2', cells: [[2, 2], [1, 1], [1, 1]] }
  if (n === 4) return { show: 4, c: 4, r: 3, ar: '4 / 3', cells: [[3, 3], [1, 1], [1, 1], [1, 1]] }
  return { show: 5, c: 4, r: 3, ar: '4 / 3', cells: [[4, 2], [1, 1], [1, 1], [1, 1], [1, 1]] }
}
function CgCell({ m, span, more, onOpen, onShape }) {
  const f = m.file
  const vid = /^video\//.test(f?.type || '')
  const src = f?.thumb ? thumbOf(f) : vid ? null : f
  const [url, setUrl] = useState(() => (src ? picNow(src) : '') || '')
  useEffect(() => { if (url || !src) return undefined; let alive = true; picShaped(src).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [f?.path]) // eslint-disable-line react-hooks/exhaustive-deps
  /* a video sent with no still of its own (Alex, 16 Dec 2026: grey squares in the collage): a quiet frame of the video itself */
  const bare = vid && !src
  const [vurl, setVurl] = useState(() => (bare ? vidNow(f) : '') || '')
  useEffect(() => { if (!bare || vurl) return undefined; let alive = true; vidLink(f).then((u) => { if (alive && u) setVurl(u) }, () => {}); return () => { alive = false } }, [f?.path]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <i data-cg={m.id} style={{ gridColumn: `span ${span[0]}`, gridRow: `span ${span[1]}` }} onClick={(e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800) return; onOpen(m) }}>
      {url && <img src={url} alt="" draggable={false} decoding="async" onLoad={onShape ? (e) => onShape(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 1.15) : undefined} />}
      {bare && vurl && <video src={/^blob:/.test(vurl) ? vurl : `${vurl}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} onLoadedMetadata={(e) => { const v = e.currentTarget; try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2) } catch { /* none */ } if (onShape && v.videoWidth) onShape(v.videoHeight > v.videoWidth * 1.15) }} />}
      {vid && !more && <em className="cgx-play">{I.play}</em>}
      <Veil k={f?.path} />
      {more > 0 && <b>+{more}</b>}
    </i>
  )
}
export function Collage({ items, onOpen }) {
  const key = items[0].file?.path || ''
  const [up, setUp] = useState(() => { if (cgUp.has(key)) return cgUp.get(key); const s = shapeOf(items[0].file); return !!s && s[1] > s[0] * 1.15 })
  const p = cgPlan(items.length, up)
  const more = items.length - p.show
  return (
    <div className={`cgx${up ? ' up' : ''}`} style={{ '--cg-c': p.c, '--cg-r': p.r, aspectRatio: p.ar }}>
      {p.cells.map((span, i) => <CgCell key={items[i].id} m={items[i]} span={span} more={i === p.show - 1 ? more : 0} onOpen={onOpen} onShape={i === 0 ? (v) => { cgUp.set(key, v); setUp(v) } : undefined} />)}
    </div>
  )
}

export function Pic({ file, onOpen, auto = true, still = false, gif = false }) {
  const [go, setGo] = useState(auto && !still)
  const blur = useBlur()
  const [url, setUrl] = useState(() => (auto && !still ? picNow(file) || picNow(thumbOf(file)) : ''))
  const [ready, setReady] = useState(() => !!url0(auto && !still, file))
  const shape = shapeOf(file)
  const [tall, setTall] = useState(() => !!shape && shape[1] > shape[0] * 1.25) // taller than 4:5: shown as 4:5, cut at top and bottom (Alex, 15 Nov)
  const [sharp, setSharp] = useState(false) // the thumb has shown: now the whole photo in its place
  useEffect(() => { if (!go) return undefined; let alive = true; picShaped(picNow(file) ? file : thumbOf(file)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [file?.path, go])
  // the thumb (640 px on photos sent before) is soft on an iPhone's screen (Alex, 21 Nov: "it almost pixelates"), so once
  // it has shown, the whole photo (at most 2048 px, kept on the device like the thumb) takes its place
  useEffect(() => {
    if (!sharp || !file?.thumb || file.size > 8e6 || picNow(file) === url) return undefined
    let alive = true
    picLink(file).then((u) => { if (alive && u) setUrl(u) })
    return () => { alive = false }
  }, [sharp, file?.path])
  if (!go) return <button type="button" className="load-tap" onClick={(e) => { e.stopPropagation(); setGo(true) }}>{gif ? I.play : I.image}<span>{gif ? 'GIF' : 'Photo'} · {fmtBytes(file?.size)}</span><small>Tap to {gif ? 'play' : 'load'}</small></button>
  const pic = url ? <img className={`pic-img${ready ? ' ready' : ''}${tall ? ' tall' : ''}`} src={url} style={boxOf(shape)} alt={file?.name || ''} loading="lazy" decoding="async" onLoad={(e) => { const t = e.currentTarget; if (!shape) keepShape(file?.path, t.naturalWidth, t.naturalHeight); setTall(t.naturalHeight > t.naturalWidth * 1.25); setReady(true); setSharp(true) }} draggable={false} onClick={(e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800) return; onOpen(url) }} /> : <span className="pic-wait" style={shape ? { ...boxOf(shape), ...(tall ? { maxHeight: 'none' } : {}) } : undefined} />
  return blur ? <span className="bmv-w">{pic}<Veil k={file?.path} /></span> : pic
}

/* a file in a message, as Telegram's (Alex, 15 Nov): a square with its picture (or its kind) and a round download
   sign, the name in the accent and the size; a tap downloads it first, with a ring that fills, then opens it (a photo
   or a video in the app's viewer; anything else in the browser, or saved on a computer) */
const FT_EXT = { pdf: '#ff3b30', doc: '#2f7cf6', docx: '#2f7cf6', xls: '#34c759', xlsx: '#34c759', csv: '#34c759', ppt: '#ff9500', pptx: '#ff9500', zip: '#8e8e93', rar: '#8e8e93', '7z': '#8e8e93', mov: '#5856d6', mp4: '#5856d6', png: '#af52de', jpg: '#af52de', jpeg: '#af52de', heic: '#af52de', tif: '#af52de', tiff: '#af52de', dng: '#af52de', mp3: '#ff2d55', wav: '#ff2d55', m4a: '#ff2d55', drp: '#00a1e4' }
const fileDone = new Map() // path -> a link to the downloaded copy, for this visit
const FT_DOWN = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v13M6 12.5l6 6 6-6" /></svg>
// a file's name on one line: what does not fit goes from its middle, so how it ends (.pdf, .mp4) always shows
const cutName = (name) => {
  const n = (name || '').normalize('NFC') // a Mac's file names keep the accents apart, and a cut could part them
  const dot = n.lastIndexOf('.')
  const end = dot > 0 && n.length - dot <= 6 ? n.length - dot + 4 : 4
  return n.length <= end + 4 || /[\u0590-\u08ff\ud800-\udfff]/.test(n) ? [n, ''] : [n.slice(0, -end), n.slice(-end)]
}
export function FileTile({ file, meta, onView, onPdf }) {
  const key = file?.path || ''
  const [thumb, setThumb] = useState('')
  const [p, setP] = useState(fileDone.has(key) ? 1 : -1) // -1 not downloaded, 0..1 downloading, 1 here
  const [got, setGot] = useState(0)
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(file?.name || '')?.[1] || '').toLowerCase()
  const media = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/)/.test(file?.type || '') || /^(jpe?g|png|webp|gif|heic|heif|mov|mp4|m4v)$/.test(ext)
  useEffect(() => { if (!file?.thumb) return undefined; let alive = true; picLink(thumbOf(file)).then((u) => { if (alive) setThumb(u) }); return () => { alive = false } }, [file?.thumb])
  const open = async (url) => {
    if (media && onView) { onView(url); return }
    if (onPdf && (ext === 'pdf' || file?.type === 'application/pdf')) { onPdf(url); return } // opens inside RoarMe (pdfview.jsx)
    // on a phone the file goes to the phone's own share sheet (Save to Files, AirDrop, another app) instead of a page
    // that shows the website's address (Alex, 15 Nov)
    try {
      const blob = await (await fetch(url)).blob()
      const f = new File([blob], file?.name || 'file', { type: file?.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) { await navigator.share({ files: [f] }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    if (inApp()) { const u = await fileLink(file); if (u) window.open(u, '_blank', 'noopener'); return }
    const a = document.createElement('a'); a.href = url; a.download = file?.name || 'file'; document.body.appendChild(a); a.click(); a.remove()
  }
  const [head, tail] = cutName(file?.name)
  const tap = async (e) => {
    e.stopPropagation()
    if (e.target.closest?.('.sq-no, .sq-wait')) return // the mark of a message not sent has its own tap
    if (Date.now() - (window.roarHeldAt || 0) < 800) return // the finger lifting from a long press, which opened the menu (Alex, 16 Dec 2026)
    if (p >= 0 && p < 1) return
    if (fileDone.has(key)) { open(fileDone.get(key)); return }
    // a big Pro file never goes through the page's memory: it plays from its address, or the browser saves it by its name
    if (file?.store === 'pro') {
      const l = await fileLink(file, media && onView ? '' : file.name || 'file')
      if (l && media && onView) onView(l)
      else if (l) getLink(l)
      return
    }
    const u = await fileLink(file)
    if (!u) return
    setP(0)
    try {
      const r = await fetch(u)
      if (!r.ok || !r.body) throw new Error('download')
      const total = Number(r.headers.get('content-length')) || file?.size || 0
      const reader = r.body.getReader()
      const parts = []
      let n = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value); n += value.length
        setGot(n); if (total) setP(Math.min(0.99, n / total))
      }
      const url = URL.createObjectURL(new Blob(parts, { type: file?.type || 'application/octet-stream' }))
      fileDone.set(key, url)
      setP(1)
      open(url)
    } catch { setP(-1); window.open(u, '_blank', 'noopener') }
  }
  const R = 20
  const C = 2 * Math.PI * R
  return (
    <button type="button" className={`file ft${p === 1 ? ' here' : ''}`} onClick={tap} title={p === 1 ? 'Open' : 'Download'}>
      <span className="ft-box" style={{ '--tint': FT_EXT[ext] || '#8e8e93' }}>
        {thumb ? <img src={thumb} alt="" loading="lazy" draggable={false} /> : <b className="ft-ext">{ext ? ext.slice(0, 4) : I.file}</b>}
        {thumb && <Veil k={file.path} still />}
      </span>
      <span className="file-text"><b className="ft-name"><i>{head}</i>{tail && <u>{tail}</u>}</b><small className="ft-line"><span>{p >= 0 && p < 1 ? (file?.size ? `${Math.round(p * 100)}% of ${fmtBytes(file.size)}` : fmtBytes(got)) : fmtBytes(file?.size)}</span>{meta}</small></span>
      {/* our own way, not Telegram's (Alex, 15 Nov): the download a round button of its own at the end */}
      <i className={`ft-go ft-end${p === 1 ? ' here' : ''}`}>
        {p >= 0 && p < 1 ? <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r={R} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" /><circle cx="24" cy="24" r={R} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.03, p))} transform="rotate(-90 24 24)" /></svg> : p === 1 ? I.right : FT_DOWN}
      </i>
    </button>
  )
}
const FLIP_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.cameraFlip}</svg>
const FLASH_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.bolt}</svg>
const FLASH_OFF_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.boltOff}</svg>
export function RecClock({ started }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 50); return () => clearInterval(id) }, [])
  const ms = Math.max(0, now - started)
  const s = Math.floor(ms / 1000)
  return <b className="rec-clock">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')},{String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}</b>
}
export function VideoRec({ vrec, holdDx, onFlip, onFlash, onCancel, onSend }) {
  const ref = useRef(null)
  useEffect(() => { const v = ref.current; if (v && vrec.cam) { v.srcObject = vrec.cam; v.play?.().catch(() => {}) } }, [vrec.cam])
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id) }, [])
  const R = 49
  const C = 2 * Math.PI * R
  const p = Math.min(1, (now - vrec.started) / 60000)
  return createPortal(
    <div className={`vrec${vrec.locked ? ' locked' : ''}${vrec.flash && vrec.facing === 'user' ? ' flash' : ''}`}>
      <div className={`vrec-circle${vrec.facing === 'user' ? ' mirror' : ''}`}>
        <video ref={ref} muted playsInline autoPlay />
        <svg className="vrec-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - p)} /></svg>
      </div>
      <div className="vrec-tools">{onFlip && <button type="button" className="round" onClick={onFlip} aria-label="Turn the camera">{FLIP_I}</button>}<button type="button" className={`round${vrec.flash ? ' on' : ''}`} onClick={onFlash} aria-label="Flash">{vrec.flash ? FLASH_I : FLASH_OFF_I}</button></div>
      <div className="vrec-bar">
        <span className="rec-dot" />
        <RecClock started={vrec.started} />
        {vrec.locked
          ? <button type="button" className="vrec-cancel" onClick={onCancel}>Cancel</button>
          : <span className="rec-slide" style={{ transform: `translateX(${holdDx}px)`, opacity: 1 + holdDx / 140 }}>{CHEV_L}<span>Slide to cancel</span></span>}
      </div>
      {vrec.locked
        ? <button type="button" className="vrec-hold vrec-send" onClick={onSend} aria-label="Send">{I.send}</button>
        : <span className="vrec-hold">{VNOTE_I}</span>}
      {!vrec.locked && <span className="rec-lock vrec-lock">{I.lock}{CHEV_U}</span>}
    </div>,
    document.body,
  )
}

/* the line while recording (Alex, 17 Oct: "can it really read the sound? and more minimal"): the microphone's real
   loudness, one thin bar every 80 ms sliding in from the right; silence is a row of dots */
export function LiveWave({ stream }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    const AC = window.AudioContext || window.webkitAudioContext
    if (!cv || !stream || !AC) return undefined
    const ac = new AC()
    const an = ac.createAnalyser()
    an.fftSize = 1024
    ac.createMediaStreamSource(stream).connect(an)
    const buf = new Uint8Array(an.fftSize)
    const levels = []
    let raf = 0
    let last = 0
    let peak = 0
    const draw = (t) => {
      raf = requestAnimationFrame(draw)
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x }
      peak = Math.max(peak, Math.sqrt(sum / buf.length))
      if (t - last < 80) return
      last = t
      levels.push(Math.min(1, Math.sqrt(peak) * 1.7))
      peak = 0
      const dpr = window.devicePixelRatio || 1
      const w = cv.clientWidth
      const h = cv.clientHeight
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
      const g = cv.getContext('2d')
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = getComputedStyle(cv).color
      const step = 5
      while (levels.length > Math.floor(w / step)) levels.shift()
      levels.forEach((l, i) => {
        const bh = Math.max(2, Math.round(l * h))
        const x = w - (levels.length - i) * step
        g.beginPath()
        g.roundRect ? g.roundRect(x, (h - bh) / 2, 2, bh, 1) : g.rect(x, (h - bh) / 2, 2, bh)
        g.fill()
      })
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ac.close().catch(() => {}) }
  }, [stream])
  return <canvas ref={ref} className="rec-wave" role="img" aria-label="Recording…" />
}

/* a contact shared from the attach sheet (Alex, 15 Nov, as Telegram's): the picture, name and @username; a tap opens
   their card (Message, Call), which the app's window event roarme-card answers */
export function SharedContact({ c, person }) {
  const name = person ? nameOf(person) : c.name
  return (
    // a contact card as a card (Alex, 15 Nov: "ugly, cramped against the lines"): the picture and the name with room
    // around them, a fine line, then View Contact across the card
    <span className="sc-card sc3" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: c.id } })) }}>
      <Avatar src={person?.avatar_url || c.avatar} name={name} size={48} />
      <span className="sc2-text"><b>{name}</b><small>@{person?.username || c.username}</small></span>
      <i className="sc3-go">{I.right}</i>
    </span>
  )
}
export function TransferTile({ file, onCinema }) {
  // a fresher card (Alex, 17 Oct): no file name; the RoarTransfer mark big on top with the time left, the size as the
  // headline with the file's kind, a thin line that empties as the 3 days run out, then Download, link and Play
  const left = new Date(file?.expires || 0).getTime() - Date.now()
  const gone = left <= 0
  const short = gone ? 'Expired' : left > 864e5 ? `${Math.ceil(left / 864e5)} days left` : left > 36e5 ? `${Math.ceil(left / 36e5)} h left` : 'Last hour'
  const share = gone ? 0 : Math.min(1, left / (TRANSFER_DAYS * 864e5))
  const type = file?.type || ''
  const isVid = /^video\//.test(type)
  const kind = isVid ? 'Video' : /^image\//.test(type) ? 'Image' : /^audio\//.test(type) ? 'Audio' : /pdf|word|document|text|sheet|presentation/.test(type) ? 'Document' : 'File'
  const ext = ((file?.name || '').match(/\.(\w{1,5})$/) || [])[1]?.toUpperCase()
  const [busy, setBusy] = useState(false)
  const get = async (e) => {
    e.stopPropagation(); setBusy(true)
    const u = await fileLink(file, file?.name || 'file')
    setBusy(false)
    if (u && window.roarDesktop) getLink(u)
    else if (u) { const a = document.createElement('a'); a.href = u; a.download = file?.name || ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove() }
  }
  // the light copy, not the original (light.js); none: Download only
  const light = lightPath(file?.light)
  const play = async (e) => { e.stopPropagation(); const u = await fileLink(light ? { path: light, type: 'video/mp4' } : file); if (u) onCinema({ kind: 'file', src: u, at: 0 }) }
  return (
    <span className={`file transfer trx${gone ? ' gone' : left < 864e5 ? ' soon' : ''}`} onClick={(e) => e.stopPropagation()}>
      {/* the mark centred on top (Alex, 17 Oct); the days left sit beside the line that empties */}
      <span className="trx-head"><TransferMark /></span>
      <span className="trx-hero">
        <i className="trx-type">{isVid ? I.play : kind === 'Image' ? I.image : I.file}</i>
        <span className="trx-size"><b>{fmtBytes(file?.size)}</b><small>{ext ? `${ext} · ${kind}` : kind}</small></span>
      </span>
      <span className="trx-timeline">
        <span className="trx-time" title={short}><i style={{ width: `${share * 100}%` }} /></span>
        <span className="trx-left">{I.timer}<span>{short}</span></span>
      </span>
      {!gone && (
        <span className="trx-acts">
          <button type="button" className="trx-get" disabled={busy} onClick={get}>{I.download}<span>{busy ? 'Opening…' : 'Download'}</span></button>
          <CopyLink file={file} round />
          {isVid && onCinema && file?.light !== false && <button type="button" className="trx-round" onClick={play} title="Play" aria-label="Play">{I.play}</button>}
        </span>
      )}
    </span>
  )
}
