import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, Component } from 'react'
import { pickPhoto } from './photoPick.jsx'
import { openCamera, pickAudio, shrinkNative } from './camera.js'
import { TransferMark } from './transfer.jsx'
import { transferPro, transferProNow } from './r2upload.js'
import { createPortal, flushSync } from 'react-dom'
import { CHAT_MAX, errText, haptic, fileLink, fold, foldHas, lastSeenText, thumbOf, fmtBytes, shrinkImage, supabase, timeOf, picLink, picNow, vidLink, vidNow, SITE_URL } from './lib.js'
import { EMOJIS, haloish, setPrefs, usePrefs } from './prefs.js'
import { MojiPick } from './moji.jsx'
import { ownColor, ownPhoto, photoValue, useWalls, wallUrl } from './walls.js'
import { ColorPick } from './themeEditor.jsx'
import { Avatar, I, calm, Modal, Slide, useLens, useSeen, useTabSwipe } from './ui.jsx'
import { AUDIO_EXT, isAudioFile, mmss, player, usePlayer } from './player.jsx'
import { useSongMeta } from './songMeta.js'
import { locale } from './i18n.js'
// the photo editor and the map load only when they are opened (lighter start, 15 Nov)
const PollEditor = lazy(() => import('./poll.jsx').then((m) => ({ default: m.PollEditor })))
const PhotoEdit = lazy(() => import('./photoEdit.jsx').then((m) => ({ default: m.PhotoEdit })))
const PhotoSend = lazy(() => import('./photoSend.jsx').then((m) => ({ default: m.PhotoSend })))
// if the full-screen editor ever fails, the sheet's own list of picked photos comes back instead of a white page
class PsGuard extends Component {
  constructor(p) { super(p); this.state = { bad: false } }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.bad ? null : this.props.children }
}
const LocationPicker = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationPicker })))

/* ---------- emoji grid ---------- */
export function EmojiPicker({ onPick, onClose }) {
  // a press anywhere outside it closes it (Alex, 16 Oct), also on the messages, which sit above the scrim
  const ref = useRef(null)
  useEffect(() => {
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('.emoji-btn')) onClose() }
    document.addEventListener('pointerdown', down, true)
    return () => document.removeEventListener('pointerdown', down, true)
  }, [onClose])
  return (
    <>
      <button type="button" className="scrim" aria-label="Close" onClick={onClose} />
      <div ref={ref} className="emoji-pick">{EMOJIS.map((e) => <button key={e} type="button" onClick={() => onPick(e)}>{e}</button>)}</div>
    </>
  )
}

/* ---------- a photo or video full screen (Alex, 12 Nov: "as the iPhone's Photos"): the whole screen, black; on top
   back, who sent it and when, ⋯ (Save, Share, Open); at the foot Share, the count, Save. Pinch or double tap to zoom,
   drag to move it when zoomed; slide sideways for the next, down to close; a tap hides and shows the bars. ---------- */
const SHOW_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16h-.5A2.5 2.5 0 0 1 4 13.5z" /><path d="M9 10h6M12.5 7.5 15 10l-2.5 2.5" /></svg>
export function MediaViewer({ items, index, onClose, onDelete, onShow, onReply, onEdit }) {
  const [i, setI] = useState(index)
  // a video opens with nothing over it; a tap brings the bars (Alex, 6 Dec 2026)
  const [bars, setBars] = useState(() => !/^video\//.test(items[index]?.type || ''))
  const [menu, setMenu] = useState(false)
  const [t, setT] = useState({ s: 1, x: 0, y: 0 }) // zoom and pan
  const [d, setD] = useState({ x: 0, y: 0 }) // a slide while not zoomed
  const [live, setLive] = useState(false) // a finger is moving it: no easing
  const pts = useRef(new Map())
  const g = useRef(null)
  const tap = useRef({ at: 0, timer: 0 })
  const it = items[i]
  const isVid = /^video\//.test(it?.type || '')
  // a photo not yet on the device shows its small picture at once and the whole one takes its place when it has
  // come (Alex, 17 Dec 2026: opened from a collage, only the top strip of a loading photo showed on black)
  const [whole, setWhole] = useState({})
  useEffect(() => {
    if (isVid || !it?.url || !it.thumb || it.thumb === it.url || whole[it.url]) return undefined
    const im = new Image()
    let alive = true
    im.onload = () => { if (alive) setWhole((w) => ({ ...w, [it.url]: 1 })) }
    im.src = it.url
    return () => { alive = false }
  }, [it?.url]) // eslint-disable-line react-hooks/exhaustive-deps
  const picSrc = it && !isVid && it.thumb && !whole[it.url] ? it.thumb : it?.url
  const go = (n) => { if (n < 0 || n >= items.length) return; setI(n); setT({ s: 1, x: 0, y: 0 }); setD({ x: 0, y: 0 }) }
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') go(i - 1)
      if (e.key === 'ArrowRight') go(i + 1)
    }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [i, items.length, onClose]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(tap.current.timer), [])
  // a video full screen as Telegram's (Alex, 21 Nov): a tap shows or hides the bars, the big play / pause in the middle,
  // the line with both times in a glass capsule, and at the foot PiP and the speed between Share and the bin
  const vref = useRef(null)
  const [vt, setVt] = useState(0)
  const [vd, setVd] = useState(0)
  const [vOn, setVOn] = useState(false)
  const [rate, setRate] = useState(1)
  const vdrag = useRef(false)
  if (!it) return null
  const clampS = (s) => Math.min(5, Math.max(1, s))
  const mid = () => { const [a, b] = [...pts.current.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } }
  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setLive(true)
    if (isVid) { if (pts.current.size === 1) g.current = { mode: 'slide', sx: e.clientX, sy: e.clientY, x0: 0, y0: 0, moved: false, axis: '' }; return }
    if (pts.current.size === 2) { const m = mid(); g.current = { mode: 'pinch', d0: m.d || 1, s0: t.s, x0: t.x, y0: t.y, mx: m.x, my: m.y }; setD({ x: 0, y: 0 }) }
    else if (pts.current.size === 1) g.current = { mode: t.s > 1.01 ? 'pan' : 'slide', sx: e.clientX, sy: e.clientY, x0: t.x, y0: t.y, moved: false, axis: '' }
  }
  const move = (e) => {
    if (!pts.current.has(e.pointerId) || !g.current) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const G = g.current
    if (G.mode === 'pinch' && pts.current.size === 2) {
      const m = mid(); const s = clampS(G.s0 * (m.d / G.d0)); const k = s / G.s0
      setT({ s, x: G.x0 * k + (m.x - G.mx), y: G.y0 * k + (m.y - G.my) })
      return
    }
    const dx = e.clientX - G.sx, dy = e.clientY - G.sy
    if (Math.hypot(dx, dy) > 6) G.moved = true
    if (G.mode === 'pan') setT((v) => ({ ...v, x: G.x0 + dx, y: G.y0 + dy }))
    else if (G.mode === 'slide' && G.moved) {
      if (!G.axis) G.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      setD(G.axis === 'x' ? { x: dx, y: 0 } : { x: 0, y: Math.max(0, dy) })
    }
  }
  const up = (e) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.delete(e.pointerId)
    const G = g.current
    if (pts.current.size > 0) { if (G?.mode === 'pinch') { const [p] = [...pts.current.values()]; g.current = { mode: 'pan', sx: p.x, sy: p.y, x0: t.x, y0: t.y, moved: true } } return }
    g.current = null
    setLive(false)
    if (!G) return
    if (G.mode === 'pinch') { if (t.s < 1.05) setT({ s: 1, x: 0, y: 0 }); return }
    if (G.mode === 'slide' && G.moved) {
      if (d.y > 110) { haptic(8); onClose(); return }
      if (d.x < -70 && i < items.length - 1) { haptic(8); go(i + 1) }
      else if (d.x > 70 && i > 0) { haptic(8); go(i - 1) }
      setD({ x: 0, y: 0 })
      return
    }
    if (G.moved) return
    // on a computer a click beside the photo or video closes it (Alex, 19 Dec 2026)
    if (e.pointerType === 'mouse') {
      const r = e.currentTarget.querySelector('img, video')?.getBoundingClientRect()
      if (r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) { onClose(); return }
    }
    // a video: one tap shows or hides the bars, at once
    if (isVid) { setBars((b) => !b); setMenu(false); return }
    // a tap: a second one soon after zooms in or out where it fell, a single one hides or shows the bars
    const now = Date.now()
    if (now - tap.current.at < 300) {
      clearTimeout(tap.current.timer); tap.current.at = 0
      if (t.s > 1.01) setT({ s: 1, x: 0, y: 0 })
      else { const r = e.currentTarget.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; setT({ s: 2.5, x: (cx - e.clientX) * 1.5, y: (cy - e.clientY) * 1.5 }) }
    } else {
      tap.current.at = now
      tap.current.timer = setTimeout(() => { setBars((b) => !b); setMenu(false) }, 300)
    }
  }
  const wheel = (e) => { if (isVid) return; const s = clampS(t.s * (1 - e.deltaY * 0.0025)); setT(s <= 1 ? { s: 1, x: 0, y: 0 } : { ...t, s }) }
  const when = it.at ? new Date(it.at) : null
  const whenText = when ? `${when.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: '2-digit' })} · ${when.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}` : ''
  const share = async () => {
    setMenu(false)
    try {
      const blob = await (await fetch(it.url)).blob()
      const file = new File([blob], it.name || (isVid ? 'video.mp4' : 'photo.jpg'), { type: blob.type || it.type })
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return }
    } catch { /* fall back to the link */ }
    try { if (navigator.share) { await navigator.share({ url: it.url }); return } } catch { return }
    window.open(it.url, '_blank', 'noopener')
  }
  const fade = Math.max(0.25, 1 - d.y / 420)
  // save: on a phone through its share sheet (Save Image / Save to Files), on a computer as a download with its name
  const saveIt = async () => {
    try {
      const blob = await (await fetch(it.url)).blob()
      const f = new File([blob], it.name || (/^video\//.test(it.type || '') ? 'video.mp4' : 'photo.jpg'), { type: it.type || blob.type })
      if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) { await navigator.share({ files: [f] }); return }
      const u = URL.createObjectURL(f)
      const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(u), 4000)
    } catch (e) { if (e?.name !== 'AbortError') window.open(it.url, '_blank', 'noopener') }
  }
  return (
    <div className={`viewer v2${bars ? '' : ' bare'}`} style={{ '--vw-fade': fade }}>
      <div className="vw-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
        {isVid
          ? <video ref={vref} key={it.url} className="vw-video" src={it.url} autoPlay playsInline
            style={{ transform: `translate(${d.x}px, ${d.y}px) scale(${d.y ? 1 - d.y / 1600 : 1})`, transition: live ? 'none' : undefined }}
            onLoadedMetadata={(e) => { const v = e.currentTarget; setVd(Number.isFinite(v.duration) ? v.duration : 0); setVt(0); v.playbackRate = rate }}
            onTimeUpdate={(e) => setVt(e.currentTarget.currentTime)} onPlay={() => setVOn(true)} onPause={() => setVOn(false)} onEnded={() => { setVOn(false); setBars(true) }} />
          : <img key={it.url} src={picSrc} alt="" draggable={false} className={t.s > 1.01 ? 'zoomed' : ''}
            style={{ transform: `translate(${t.x + d.x}px, ${t.y + d.y}px) scale(${t.s * (d.y ? 1 - d.y / 1600 : 1)})`, transition: live ? 'none' : undefined }} />}
      </div>
      {isVid && (
        <>
          <button type="button" className="vw-pp" onClick={() => { const v = vref.current; if (v) { if (v.paused) v.play().catch(() => {}); else v.pause() } }} aria-label={vOn ? 'Pause' : 'Play'}>{vOn ? I.pause : I.play}</button>
          <div className="vw-seek">
            <small>{mmssOf(vt)}</small>
            <span className="vw-line" role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(vd)} aria-valuenow={Math.round(vt)}
              onPointerDown={(e) => { vdrag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); const r = e.currentTarget.getBoundingClientRect(), v = vref.current; if (v && vd) v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * vd }}
              onPointerMove={(e) => { if (!vdrag.current) return; const r = e.currentTarget.getBoundingClientRect(), v = vref.current; if (v && vd) v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * vd }}
              onPointerUp={() => { vdrag.current = false }} onPointerCancel={() => { vdrag.current = false }}>
              <i style={{ width: `${vd ? Math.min(100, (vt / vd) * 100) : 0}%` }} />
            </span>
            <small>{mmssOf(vd)}</small>
          </div>
        </>
      )}
      <div className="vw-top">
        <button type="button" className="round" onClick={onClose} aria-label="Back">{I.left}</button>
        <div className="vw-title">{(it.who || it.name) && <b>{it.who || it.name}</b>}{whenText && <small>{whenText}</small>}</div>
        <span className="vw-more">
          <button type="button" className={`round${menu ? ' on' : ''}`} onClick={() => setMenu((m) => !m)} aria-label="More">{I.more}</button>
          {menu && (
            <div className="vw-menu">
              {/* as Telegram's (Alex, 15 Nov): Show in Chat, Save, Reply, Delete; nothing that shows the file's address */}
              {onShow && it.m && <button type="button" onClick={() => { setMenu(false); onShow(it.m) }}>{SHOW_I}<span>Show in Chat</span></button>}
              <button type="button" onClick={() => { setMenu(false); saveIt() }}>{I.download}<span>{/^video\//.test(it.type || '') ? 'Save Video' : 'Save Image'}</span></button>
              {onReply && it.m && <button type="button" onClick={() => { setMenu(false); onReply(it.m) }}>{I.reply}<span>Reply</span></button>}
              {onEdit && it.m && <button type="button" onClick={() => { setMenu(false); onEdit(it.m) }}>{I.edit}<span>Edit</span></button>}
              {onDelete && it.m && <button type="button" className="danger" onClick={() => { setMenu(false); onDelete(it) }}>{I.trash}<span>Delete</span></button>}
            </div>
          )}
        </span>
      </div>
      <div className="vw-foot">
        <span className="vw-fl">
          <button type="button" className="round" onClick={share} aria-label="Share" title="Share">{I.forward}</button>
          {onEdit && it.m && <button type="button" className="round vw-edit" onClick={() => onEdit(it.m)} aria-label="Edit" title="Edit">{I.edit}</button>}
        </span>
        {isVid
          ? (
            <span className="vw-vtools">
              <button type="button" onClick={() => { const v = vref.current; if (!v) return; try { if (v.webkitSetPresentationMode) v.webkitSetPresentationMode('picture-in-picture'); else v.requestPictureInPicture?.() } catch { /* none */ } }} aria-label="Picture in Picture" title="Picture in Picture">{PIP_I}</button>
              <button type="button" className="vw-rate" onClick={() => { const r = { 1: 1.5, 1.5: 2, 2: 0.5, 0.5: 1 }[rate] || 1; setRate(r); if (vref.current) vref.current.playbackRate = r }} aria-label={`Speed ${rate}x`} title="Speed">{rate}x</button>
            </span>
          )
          : items.length > 1 ? <span className="vw-count">{i + 1} / {items.length}</span> : <span />}
        {/* the bin where Save was (Alex, 12 Nov); Save is in ⋯. Where nothing can be deleted (the profile's grid), Save stays */}
        {onDelete && it.m
          ? <button type="button" className="round vw-bin" onClick={() => onDelete(it)} aria-label="Delete" title="Delete">{I.trash}</button>
          : <a className="round" href={it.url} download={it.name || true} target="_blank" rel="noreferrer" aria-label="Save" title="Save">{I.download}</a>}
      </div>
      {i > 0 && <button type="button" className="round vw-prev" onClick={() => go(i - 1)} aria-label="Previous">{I.left}</button>}
      {i < items.length - 1 && <button type="button" className="round vw-next" onClick={() => go(i + 1)} aria-label="Next">{I.right}</button>}
    </div>
  )
}

/* ---------- the attach sheet (Alex, 12 Nov, after Telegram's): a sheet from the foot with a bar of tabs at its foot (Gallery,
   File, Location, Audio, Article, Transfer). Gallery and File open the phone's own pickers (a web app cannot list the
   phone's photos itself); File and Audio also list what was sent before, to send again with a tap. Once files are picked
   they show as tiles with the quality, a caption and Send in place of the tabs. ---------- */
const extOf = (name = '') => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || '').toLowerCase()
const EXT_TINT = { pdf: '#ff3b30', doc: '#2f7cf6', docx: '#2f7cf6', xls: '#34c759', xlsx: '#34c759', csv: '#34c759', ppt: '#ff9500', pptx: '#ff9500', zip: '#8e8e93', mov: '#5856d6', mp4: '#5856d6', png: '#af52de', jpg: '#af52de', jpeg: '#af52de', heic: '#af52de', mp3: '#ff2d55', wav: '#ff2d55', m4a: '#ff2d55', drp: '#00a1e4' }
const whenSent = (at) => { const d = new Date(at); return `${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}` }
function RecentRow({ m, onPick }) {
  const f = m.file || {}
  const ext = extOf(f.name) || (m.kind === 'image' ? 'jpg' : '')
  return (
    <button type="button" className="as-row as-recent" onClick={() => onPick(m)}>
      <i className="as-ext" style={{ '--tint': EXT_TINT[ext] || '#8e8e93' }}>{isAudioFile(f) ? I.play : ext ? <b>{ext.slice(0, 4)}</b> : I.file}</i>
      <span className="as-text"><b>{f.name || (m.kind === 'image' ? 'Photo' : 'File')}</b><small>{fmtBytes(f.size)} · {whenSent(m.created_at)}</small></span>
    </button>
  )
}
// a big choice in the sheet: its sign in a coloured circle, a title and a line under it
const AsTile = ({ icon, title, sub, onClick, wide = false }) => (
  <button type="button" className={`as-tile${wide ? ' wide' : ''}`} onClick={onClick}><i>{icon}</i><b>{title}</b><small>{sub}</small></button>
)
// a photo or video sent before, as a little square
function AsThumb({ m, busy, onPick }) {
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  const vid = /^video\//.test(m.file?.type || '')
  useEffect(() => { if (!seen) return undefined; let alive = true; picLink(thumbOf(m.file)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [m.file?.path, seen])
  return (
    <button ref={ref} type="button" className={`as-thumb${busy ? ' busy' : ''}`} onClick={() => onPick(m)} aria-label={m.file?.name || 'Photo'}>
      {url && (vid && !m.file?.thumb ? <video src={url} muted playsInline preload="metadata" /> : <img src={url} alt="" loading="lazy" />)}
      {vid && <i className="as-thumb-play">{I.play}</i>}
    </button>
  )
}
// Transfer and Contact stand inside the sheet as tabs too (Alex, 15 Nov, as Telegram's; Article was taken out of the
// app the same night): transferSlot (a ref callback: RoarTransfer's window stands in it), onContact(person) with contacts
// the sheet's tabs in the same hand as the chat's own foot menu (Alex, 15 Nov: "make them beautiful, like our chat"):
// filled shapes, the holes cut out (even-odd), 22px
const asSolid = (d) => <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" fillRule="evenodd" clipRule="evenodd" aria-hidden="true"><path d={d} /></svg>
const AS_I = {
  moji: asSolid('M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM8.8 8.4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM15.2 8.4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM7.2 13.5c.6 2.3 2.5 3.9 4.8 3.9s4.2-1.6 4.8-3.9z'),
  gallery: asSolid('M6.5 3.5h11a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3zM15.6 7a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM5.5 17.2l3.9-4.6a1.2 1.2 0 0 1 1.8 0l2.4 2.7 1.3-1.4a1.2 1.2 0 0 1 1.8 0l2.8 3.1V17.5a1 1 0 0 1-1 1h-12a1 1 0 0 1-1-1z'),
  file: asSolid('M7 2.5h6.4c.5 0 1 .2 1.4.6l4.6 4.6c.4.4.6.9.6 1.4V19a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 19V5A2.5 2.5 0 0 1 7 2.5zM13.5 4v3.6c0 .6.5 1.1 1.1 1.1h3.6zM8 13h8v1.6H8zM8 16.4h5.5V18H8z'),
  location: asSolid('M12 2.2a7.6 7.6 0 0 1 7.6 7.6c0 5.3-6.1 11.2-6.9 11.9a1 1 0 0 1-1.4 0c-.8-.7-6.9-6.6-6.9-11.9A7.6 7.6 0 0 1 12 2.2zM12 6.9a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8z'),
  audio: asSolid('M19.5 3.2v12.3a3.2 3.2 0 1 1-1.8-2.9V7.4l-8.4 1.9v8.3a3.2 3.2 0 1 1-1.8-2.9V6.3c0-.6.4-1.1 1-1.2l9.8-2.3c.6-.1 1.2.3 1.2.9z'),
  contact: asSolid('M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3 21a9 9 0 0 1 18 0z'),
  topic: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="3" /><path d="M6 8V6.500A2.500 2.500 0 0 1 8.500 4h3A2.500 2.500 0 0 1 14 6.500V8" /><path d="M12 12v4M10 14h4" /></svg>,
  divider: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 12h5M16 12h5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><path d="M7 6h10M7 18h10" opacity=".45" /></svg>,
  notice: asSolid('M14.500 4.300a1 1 0 0 1 1.500.900v13.600a1 1 0 0 1-1.500.900L8.200 16H5.500A2.500 2.500 0 0 1 3 13.500v-3A2.500 2.500 0 0 1 5.500 8h2.700zM18.300 8.600a1 1 0 0 1 1.400.200 5.300 5.300 0 0 1 0 6.400 1 1 0 0 1-1.600-1.200 3.300 3.300 0 0 0 0-4 1 1 0 0 1 .2-1.400z'),
  poll: asSolid('M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5zM7.6 11.2a1.1 1.1 0 0 0-1.1 1.1v4.2a1.1 1.1 0 0 0 2.2 0v-4.2a1.1 1.1 0 0 0-1.1-1.1zM12 6.8a1.1 1.1 0 0 0-1.1 1.1v8.6a1.1 1.1 0 0 0 2.2 0V7.9A1.1 1.1 0 0 0 12 6.8zM16.4 13.4a1.1 1.1 0 0 0-1.1 1.1v2a1.1 1.1 0 0 0 2.2 0v-2a1.1 1.1 0 0 0-1.1-1.1z'),
  more: asSolid('M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM12 7a1 1 0 0 0-1 1v3H8a1 1 0 0 0 0 2h3v3a1 1 0 0 0 2 0v-3h3a1 1 0 0 0 0-2h-3V8a1 1 0 0 0-1-1z'),
  camera: asSolid('M9.2 4h5.6c.5 0 1 .3 1.3.7l1 1.6H19a2.5 2.5 0 0 1 2.5 2.5v8.7A2.5 2.5 0 0 1 19 20H5a2.5 2.5 0 0 1-2.5-2.5V8.8A2.5 2.5 0 0 1 5 6.3h1.9l1-1.6c.3-.4.8-.7 1.3-.7zM12 8.6a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 0 0 0-8.6zm0 2a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z'),
  transfer: asSolid('M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM11.2 7.2l-4 4a1.1 1.1 0 0 0 1.6 1.6l2.1-2.1V16a1.1 1.1 0 0 0 2.2 0v-5.3l2.1 2.1a1.1 1.1 0 0 0 1.6-1.6l-4-4a1.1 1.1 0 0 0-1.6 0z'),
}

/* ---------- the phone's own photo library inside the sheet (Alex, 15 Nov, as Telegram's: the paperclip opens the
   photos at once, the camera first; picked ones go lighter). Only inside the iPhone app, through the native plugin
   @capacitor-community/media (mobile/package.json), reached over Capacitor's bridge since the site does not carry
   @capacitor/core. A web page cannot read the photo library, so the web keeps the tiles that open the system picker. */
const mediaCall = () => {
  const C = typeof window !== 'undefined' && window.Capacitor
  if (!C?.isNativePlatform?.() || !C.nativePromise) return null
  return (m, o = {}) => C.nativePromise('Media', m, o)
}
const LIB_STEP = 60
const mmssOf = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.round(s || 0) % 60).padStart(2, '0')}`
const EXT_TYPE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', webp: 'image/webp', mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/x-m4v' }
// the whole photo or video, as a File the sheet can send (a HEIC photo becomes a JPEG on the way)
async function libWhole(asset, n, raw = false) {
  const call = mediaCall()
  const C = window.Capacitor
  const r = await call('getMediaByIdentifier', { identifier: asset.identifier })
  const src = C.convertFileSrc ? C.convertFileSrc(r.path) : r.path
  const blob = await (await fetch(src)).blob()
  const ext = (/\.([a-z0-9]+)(?:\?|$)/i.exec(r.path)?.[1] || (asset.duration ? 'mov' : 'jpg')).toLowerCase()
  const type = EXT_TYPE[ext] || blob.type || (asset.duration ? 'video/quicktime' : 'image/jpeg')
  let file = new File([blob], `${asset.duration ? 'VID' : 'IMG'}_${Date.now()}_${n}.${ext}`, { type })
  // the phone's own copy, so a video can be made smaller by the iPhone itself (camera.js shrinkNative)
  if (asset.duration) file.nativePath = r.path
  if (!raw && /^image\/hei[cf]$/.test(type)) file = await shrinkImage(file, 2048, 0.85)
  return file
}
// A video of the library that will go lighter is never read into the page (Alex, 6 Dec 2026: "why is it slow, the
// others are much faster": a 327 MB clip was copied whole twice before anything began). mode 'stub': an empty File
// that only names the video (libId), so the sheet closes at once and the chat's ring shows the iPhone making it
// smaller; mode 'small': made smaller here, for the editor, which needs something to play. file.whole() fetches the
// whole video after all (sent in HD, or a phone that cannot make it smaller).
const canShrinkLib = () => { const C = typeof window !== 'undefined' && window.Capacitor; return !!C?.isPluginAvailable?.('RoarFiles') }
async function libFile(asset, n, raw = false, mode = '') {
  if (!asset.duration || raw || !mode || !canShrinkLib()) return libWhole(asset, n, raw)
  const stub = new File([], `VID_${Date.now()}_${n}.mov`, { type: 'video/quicktime' })
  stub.libId = asset.identifier
  stub.whole = () => libWhole(asset, n, true)
  if (mode === 'stub') return stub
  const r = await shrinkNative(stub)
  if (!r?.file) return libWhole(asset, n, raw)
  r.file.libId = asset.identifier
  r.file.whole = stub.whole
  return r.file
}
// the library in kinds (Alex, 21 Nov: "no camera here, more organised to find your files, with categories"): All, Photos,
// Videos, then the phone's own smart albums that have something (Favourites, Screenshots, Selfies…), then one's albums
const SMART = [
  ['fav', /^(favou?rites?|αγαπημένα)$/i],
  ['shots', /^(screenshots?|στιγμιότυπα οθόνης)$/i],
  ['selfies', /^(selfies?|σέλφι)$/i],
  ['recs', /^(screen recordings?|εγγραφές οθόνης)$/i],
  ['live', /^(live photos?)$/i],
  ['portrait', /^(portraits?|πορτρέτο)$/i],
  ['pano', /^(panoramas?|πανοράματα)$/i],
]
// pinch to zoom the library (Alex, 21 Nov, Telegram's "Zoom in the Media Picker"): two fingers apart for fewer and
// larger, together for many and small, 2 to 13 across; the photo under the fingers stays under them; from 6 across a
// month chip shows where one is, the rings and times step aside
const LIB_COLS = [2, 3, 4, 5, 6, 8, 10, 13]
const libColsKept = () => { try { const n = +localStorage.getItem('roarme-lib-cols'); return LIB_COLS.includes(n) ? n : 3 } catch { return 3 } }
const thumbFor = (c) => (c <= 2 ? 480 : c <= 5 ? 300 : 150)
const scrollerOf = (el) => { for (let n = el?.parentElement; n; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n } return null }
/* The camera as the library's first square (Alex, 24 Nov, as Telegram's: "the camera inside, Media is camera and media
   together"): a live picture when the camera is already allowed (never asks for it here), else a dark square with the
   camera's sign; a tap opens RoarMe's own camera, the live picture let go first so the two never hold it at once. */
function CamCell({ onOpen }) {
  const vid = useRef(null)
  const stream = useRef(null)
  const alive = useRef(true)
  const [live, setLive] = useState(false)
  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setLive(false) }
  const start = async () => {
    try {
      const st = await navigator.permissions?.query?.({ name: 'camera' })
      if (!alive.current || st?.state !== 'granted' || !navigator.mediaDevices?.getUserMedia) return
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 480 }, height: { ideal: 480 } }, audio: false })
      if (!alive.current) { s.getTracks().forEach((t) => t.stop()); return }
      stream.current = s
      if (vid.current) { vid.current.srcObject = s; vid.current.play().catch(() => {}) }
      setLive(true)
    } catch { /* no live picture: the sign alone */ }
  }
  useEffect(() => { alive.current = true; start(); return () => { alive.current = false; stop() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const open = async () => { stop(); await onOpen(); if (alive.current) start() }
  return (
    <button type="button" className={`lib-cell lib-cam${live ? ' live' : ''}`} onClick={open} aria-label="Camera">
      <video ref={vid} muted playsInline autoPlay aria-hidden="true" />
      <i className="lib-cam-ico">{AS_I.camera}</i>
    </button>
  )
}

function LibraryGrid({ picked, onPick, onOpen, onFail, onCamera, cat: catIn, onCat, onAlbums }) {
  const [items, setItems] = useState(null)
  const [want, setWant] = useState(LIB_STEP)
  // the album may be chosen by the sheet's head (Recents ⌄, Alex 24 Nov), else by the row of chips here
  const [catOwn, setCatOwn] = useState('all')
  const cat = catIn ?? catOwn
  const setCat = onCat || setCatOwn
  const catWas = useRef(cat)
  useEffect(() => { if (catWas.current === cat) return; catWas.current = cat; setItems(null); setWant(LIB_STEP) }, [cat])
  const [albums, setAlbums] = useState([])
  const [cols, setCols] = useState(libColsKept)
  const [month, setMonth] = useState('')
  const end = useRef(null)
  const grid = useRef(null)
  const anchor = useRef(null)
  const pinch = useRef(null)
  const monthT = useRef(0)
  const tw = thumbFor(cols)
  // the albums once: the smart ones we know, only if not empty, then the person's own
  useEffect(() => {
    const call = mediaCall()
    if (!call) return undefined
    let alive = true
    call('getAlbums', {}).then(async (r) => {
      const all = r?.albums || []
      const smart = []
      for (const [, rx] of SMART) {
        const a = all.find((x) => x.type === 'smart' && rx.test((x.name || '').trim()))
        if (a) smart.push(a)
      }
      const has = await Promise.all(smart.map((a) => call('getMedias', { quantity: 1, albumIdentifier: a.identifier, types: 'all', thumbnailWidth: 8, thumbnailHeight: 8 }).then((m) => (m?.medias || []).length > 0).catch(() => false)))
      const own = all.filter((x) => x.type !== 'smart' && x.name).sort((x, y) => x.name.localeCompare(y.name))
      if (alive) { const got = [...smart.filter((_, i) => has[i]), ...own]; setAlbums(got); onAlbums?.(got) }
    }).catch(() => {})
    return () => { alive = false }
  }, [])
  useEffect(() => {
    const call = mediaCall()
    if (!call) { onFail(); return undefined }
    let alive = true
    const kind = cat === 'photos' ? 'photos' : cat === 'videos' ? 'videos' : 'all'
    const album = cat === 'all' || cat === 'photos' || cat === 'videos' ? undefined : cat
    call('getMedias', { quantity: want, thumbnailWidth: tw, thumbnailHeight: tw, thumbnailQuality: 65, types: kind, ...(album ? { albumIdentifier: album } : {}) })
      .then((r) => { if (alive) setItems(r?.medias || []) })
      .catch(() => { if (alive) { if (album) setItems([]); else onFail() } })
    return () => { alive = false }
  }, [want, cat, tw]) // eslint-disable-line react-hooks/exhaustive-deps
  // many across need many loaded: about 30 rows' worth
  useEffect(() => { const need = Math.ceil((cols * 30) / LIB_STEP) * LIB_STEP; setWant((w) => Math.max(w, need)) }, [cols])
  // the photo that was under the fingers comes back under them after the columns change
  useLayoutEffect(() => {
    const a = anchor.current
    const g = grid.current
    anchor.current = null
    if (g) { g.classList.remove('lbz-in'); void g.offsetWidth; g.classList.add('lbz-in') }
    if (!a || !g) return
    const sc = scrollerOf(g)
    if (!sc) return
    const cell = g.children[Math.min(a.idx, g.children.length - 1)]
    if (!cell || !cell.classList.contains('lib-cell')) return
    sc.scrollTop += cell.getBoundingClientRect().top - a.y
  }, [cols])
  // two fingers: the grid follows the pinch a little, and steps through LIB_COLS as it passes each one
  useEffect(() => {
    const g = grid.current
    if (!g) return undefined
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 })
    const cellAt = (p) => {
      const r = g.getBoundingClientRect()
      const n = +g.dataset.cols
      const size = r.width / n
      const row = Math.max(0, Math.floor((p.y - r.top) / size))
      const col = Math.min(n - 1, Math.max(0, Math.floor((p.x - r.left) / size)))
      return { idx: row * n + col, y: r.top + row * size }
    }
    const start = (e) => {
      if (e.touches.length !== 2) return
      const m = mid(e.touches)
      const r = g.getBoundingClientRect()
      pinch.current = { d0: dist(e.touches), at: LIB_COLS.indexOf(+g.dataset.cols), ox: m.x - r.left, oy: m.y - r.top }
      g.classList.add('lbz-live')
    }
    const move = (e) => {
      const p = pinch.current
      if (!p || e.touches.length !== 2) return
      e.preventDefault()
      e.stopPropagation()
      const s = dist(e.touches) / p.d0
      const r = g.getBoundingClientRect()
      const m = mid(e.touches)
      g.style.transformOrigin = `${m.x - r.left}px ${m.y - r.top}px`
      // a step each time the fingers open or close by a quarter
      const step = s > 1 ? -Math.floor(Math.log(s) / Math.log(1.25)) : Math.floor(Math.log(1 / s) / Math.log(1.25))
      const at = Math.min(LIB_COLS.length - 1, Math.max(0, p.at + step))
      const n = LIB_COLS[at]
      // what is left of the pinch after the steps: the grid swells or shrinks by that much, never far
      g.style.transform = `scale(${Math.min(1.12, Math.max(0.9, s * 1.25 ** step))})`
      if (n !== +g.dataset.cols) {
        anchor.current = cellAt(m)
        try { navigator.vibrate?.(4) } catch { /* no buzz */ }
        setCols(n)
      }
    }
    const stop = (e) => {
      if (!pinch.current || e.touches.length >= 2) return
      pinch.current = null
      g.classList.remove('lbz-live')
      g.style.transform = ''
      try { localStorage.setItem('roarme-lib-cols', g.dataset.cols) } catch { /* private */ }
    }
    g.addEventListener('touchstart', start, { passive: true })
    g.addEventListener('touchmove', move, { passive: false })
    g.addEventListener('touchend', stop)
    g.addEventListener('touchcancel', stop)
    return () => { g.removeEventListener('touchstart', start); g.removeEventListener('touchmove', move); g.removeEventListener('touchend', stop); g.removeEventListener('touchcancel', stop) }
  }, [])
  // the month chip while dense: the month of the row at the top of the view, shown while scrolling or pinching
  useEffect(() => {
    const g = grid.current
    if (!g || cols < 6 || !items?.length) { setMonth(''); return undefined }
    const sc = scrollerOf(g)
    if (!sc) return undefined
    const fmt = new Intl.DateTimeFormat(locale?.() || undefined, { month: 'long', year: 'numeric' })
    const show = () => {
      const r = g.getBoundingClientRect()
      const top = sc.getBoundingClientRect().top + 60
      const row = Math.max(0, Math.floor((top - r.top) / (r.width / cols)))
      const a = items[Math.min(items.length - 1, row * cols)]
      const d = a?.creationDate ? new Date(a.creationDate) : null
      if (d && !isNaN(d)) setMonth(fmt.format(d))
      clearTimeout(monthT.current)
      monthT.current = setTimeout(() => setMonth(''), 1200)
    }
    show()
    sc.addEventListener('scroll', show, { passive: true })
    return () => { sc.removeEventListener('scroll', show); clearTimeout(monthT.current) }
  }, [cols, items])
  // more as the end comes into sight
  useEffect(() => {
    const el = end.current
    if (!el || !items || items.length < want || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setWant((w) => w + LIB_STEP) }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [items, want])
  const pick = (c) => { if (c === cat) return; setCat(c) }
  const chips = [['all', 'All'], ['photos', 'Photos'], ['videos', 'Videos'], ...albums.map((a) => [a.identifier, a.name])]
  return (
    <>
      {!onCat && (
        <div className="lbc-row" role="tablist">
          {chips.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={cat === k} className={`lbc-chip${cat === k ? ' on' : ''}`} onClick={() => pick(k)}>{label}</button>)}
        </div>
      )}
      {month && <div className="lbz-month" aria-hidden="true">{month}</div>}
      <div ref={grid} data-cols={cols} className={`lib-grid lbz${cols >= 6 ? ' lbz-dense' : ''}`} style={{ '--lbz': cols }}>
        {onCamera && <CamCell onOpen={onCamera} />}
        {(items || []).map((a) => {
          const n = picked.findIndex((p) => p.identifier === a.identifier)
          return (
            <button key={a.identifier} type="button" className={`lib-cell${n >= 0 ? ' on' : ''}`} onClick={() => (onOpen ? onOpen(a) : onPick(a))} aria-label={a.duration ? 'Video' : 'Photo'}>
              <img src={`data:image/jpeg;base64,${a.data}`} alt="" loading="lazy" decoding="async" draggable={false} />
              {a.duration ? <small className="lib-dur">{mmssOf(a.duration)}</small> : null}
              <i className="lib-ring" role="button" aria-label={n >= 0 ? 'Unselect' : 'Select'} onClick={(e) => { e.stopPropagation(); onPick(a) }}>{n >= 0 ? n + 1 : ''}</i>
            </button>
          )
        })}
        {!items && Array.from({ length: 12 }, (_, k) => <span key={k} className="lib-cell lib-ghost" />)}
        {items && !items.length && <p className="lbc-empty">Nothing here yet</p>}
        <span ref={end} className="lib-end" />
      </div>
    </>
  )
}

// a file sent before, as Telegram's list: its picture (or its kind), the name, the size and when
function RecentFile({ m, onPick, on }) {
  const f = m.file || {}
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  const ext = extOf(f.name) || ''
  useEffect(() => { if (!seen || !f.thumb) return undefined; let alive = true; picLink(thumbOf(f)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [seen, f.thumb])
  return (
    <button ref={ref} type="button" className={`as-row as-recent${on ? ' on' : ''}`} onClick={() => onPick(m)}>
      {url ? <i className="as-ext as-rthumb"><img src={url} alt="" loading="lazy" /></i>
        : <i className="as-ext" style={{ '--tint': EXT_TINT[ext] || '#8e8e93' }}>{ext ? <b>{ext.slice(0, 4)}</b> : I.file}</i>}
      <span className="as-text"><b>{f.name || 'File'}</b><small>{fmtBytes(f.size)} · {whenSent(m.created_at)}</small></span>
      {on !== undefined && <i className="asf-ring" aria-hidden="true">{on && I.check}</i>}
    </button>
  )
}
// the File tab's three ways in, as Telegram's: line signs and words in the accent
const FT_I = {
  gallery: <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="15.5" cy="9.5" r="1.6" /><path d="M4 17l4.6-4.6a1.4 1.4 0 0 1 2 0L16 17.8M13.5 15.3l1.6-1.6a1.4 1.4 0 0 1 2 0L20 16.6" /></svg>,
  files: <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.6 9.1 4.7 4.7 0 0 0 7 18.5z" /></svg>,
  scan: <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16" /><path d="M9 7.5h4l2.5 2.5v6.5H9z" /><path d="M13 7.5V10h2.5" /></svg>,
}

function ContactPick({ contacts, who, setWho, searching, onContact }) {
  const box = useRef(null)
  const name = (p) => p.display_name || `@${p.username}`
  const q = who.trim()
  const list = (contacts || []).filter((p) => !q || foldHas(`${p.display_name || ''} ${p.username || ''}`, q))
  const groups = []
  list.forEach((p) => {
    const l = (fold(name(p).replace(/^@/, '')).charAt(0) || '#').toUpperCase()
    const g = groups[groups.length - 1]
    if (g && g.l === l) g.list.push(p); else groups.push({ l, list: [p] })
  })
  const jump = (l) => box.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`)?.scrollIntoView({ block: 'start' })
  return (
    <div className="cp" ref={box}>
      {searching && <label className="search as-search">{I.search}<input autoFocus value={who} onChange={(e) => setWho(e.target.value)} placeholder="Search contacts" /></label>}
      {!q && groups.length > 1 && <div className="cp-index"><div>{groups.map((g) => <button key={g.l} type="button" onClick={() => jump(g.l)}>{g.l}</button>)}</div></div>}
      {!list.length && <p className="as-empty"><span>{q ? 'No one by that name.' : 'No contacts yet.'}</span></p>}
      {groups.map((g) => (
        <div key={g.l} className="cp-group">
          <small className="cp-letter" data-letter={g.l}>{g.l}</small>
          <div className="as-card cp-card">
            {g.list.map((p) => (
              <button key={p.id} type="button" className="cp-row" onClick={() => onContact(p)}>
                <Avatar src={p.avatar_url} name={name(p)} size={40} />
                <span className="cp-text"><span className="cp-name">{name(p)}</span><small>{lastSeenText(p) || `@${p.username}`}</small></span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* Files, made for work (Alex, 24 Nov: "a much nicer media management, more detailed, more professional"): the ways in,
   then everything sent as a file, with a search, its kinds as chips (only those there are), a sort (newest, name,
   largest, kind) and a list or grid; a tap picks (several), Send sends the picked ones again. */
const FKIND = [
  ['pdf', 'PDF', '#e5483f', /^pdf$/],
  ['doc', 'Documents', '#2f6fe0', /^(docx?|pages|txt|rtf|odt|md|xlsx?|csv|numbers|key|pptx?|fdx|fountain)$/],
  ['vid', 'Video', '#0f6e7a', /^(mov|mp4|m4v|avi|mkv|webm|braw|r3d|mxf)$/],
  ['img', 'Photos', '#d6338a', /^(jpe?g|png|heic|heif|webp|gif|dng|arw|cr2|cr3|nef|raf|orf|tiff?|psd|raw|exr)$/],
  ['zip', 'Archives', '#8a6a2c', /^(zip|rar|7z|gz|tar|tgz)$/],
  ['aud', 'Audio', '#7b4dff', /^(mp3|wav|m4a|aac|flac|aiff?|ogg|opus)$/],
]
const kindOf = (f) => { const e = extOf(f?.name) || ''; const k = FKIND.find((x) => x[3].test(e)); if (k) return k[0]; const t = f?.type || ''; return /^video\//.test(t) ? 'vid' : /^image\//.test(t) ? 'img' : /^audio\//.test(t) ? 'aud' : 'oth' }
const KIND_TINT = Object.fromEntries([...FKIND.map((k) => [k[0], k[2]]), ['oth', '#8e8e93']])
const FSORT = [['date', 'Newest First'], ['name', 'Name A to Z'], ['size', 'Largest First'], ['kind', 'Kind']]
const FVIEW_I = {
  list: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg>,
  grid: <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></svg>,
}
const kept = (k, d) => { try { return localStorage.getItem(k) || d } catch { return d } }
const keep = (k, v) => { try { localStorage.setItem(k, v) } catch { /* private */ } }
function FilesPane({ list, sel, setSel, children }) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [sort, setSort] = useState(() => kept('roarme-files-sort', 'date'))
  const [view, setView] = useState(() => kept('roarme-files-view', 'list'))
  const [sortOpen, setSortOpen] = useState(false)
  const all = list || []
  const kinds = [...FKIND.map((k) => k[0]), 'oth'].filter((k) => all.some((m) => kindOf(m.file) === k))
  const shown = all.filter((m) => (kind === 'all' || kindOf(m.file) === kind) && (!q.trim() || foldHas(m.file?.name || '', q)))
  shown.sort((a, b) => (sort === 'name' ? (a.file?.name || '').localeCompare(b.file?.name || '') : sort === 'size' ? (b.file?.size || 0) - (a.file?.size || 0) : sort === 'kind' ? kindOf(a.file).localeCompare(kindOf(b.file)) || new Date(b.created_at) - new Date(a.created_at) : new Date(b.created_at) - new Date(a.created_at)))
  const on = (m) => sel.some((x) => x.id === m.id)
  const toggle = (m) => setSel((l) => (l.some((x) => x.id === m.id) ? l.filter((x) => x.id !== m.id) : [...l, m]))
  const label = (k) => (k === 'oth' ? 'Other' : FKIND.find((x) => x[0] === k)?.[1])
  return (
    <div className="asf">
      <label className="search as-search asf-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files" />{q && <button type="button" className="asf-qx" onClick={() => setQ('')} aria-label="Clear">{I.x}</button>}</label>
      {kinds.length > 1 && (
        <div className="asf-chips" role="tablist">
          <button type="button" role="tab" aria-selected={kind === 'all'} className={kind === 'all' ? 'on' : ''} onClick={() => setKind('all')}>All</button>
          {kinds.map((k) => <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}><i style={{ background: KIND_TINT[k] }} />{label(k)}</button>)}
        </div>
      )}
      {children}
      <div className="asf-bar">
        <small className="as-label">Sent Files{list ? ` · ${shown.length}` : ''}</small>
        <span className="asf-tools">
          <span className="asf-sortw">
            <button type="button" className="pill-btn asf-sort" onClick={() => setSortOpen((v) => !v)} aria-haspopup="menu">{FSORT.find(([k]) => k === sort)?.[1]}<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            {sortOpen && (
              <>
                <button type="button" className="scrim" aria-label="Close" onClick={() => setSortOpen(false)} />
                <div className="menu asf-sortm" role="menu">
                  {FSORT.map(([k, l]) => <button key={k} type="button" role="menuitem" className={sort === k ? 'on' : ''} onClick={() => { setSort(k); keep('roarme-files-sort', k); setSortOpen(false) }}><span>{l}</span>{sort === k && <i className="sub-check">{I.check}</i>}</button>)}
                </div>
              </>
            )}
          </span>
          <span className="asf-view" role="tablist">
            {['list', 'grid'].map((v) => <button key={v} type="button" role="tab" aria-selected={view === v} aria-label={v === 'list' ? 'List' : 'Grid'} className={view === v ? 'on' : ''} onClick={() => { setView(v); keep('roarme-files-view', v) }}>{FVIEW_I[v]}</button>)}
          </span>
        </span>
      </div>
      {!list && <div className="as-card"><span className="as-row as-wait">Loading…</span></div>}
      {list && !shown.length && <div className="as-card"><span className="as-row as-wait">{all.length ? 'No files match.' : 'Files you send from here will wait here, to send again with a tap.'}</span></div>}
      {shown.length > 0 && (view === 'grid'
        ? <div className="asf-grid">{shown.map((m) => <FileCard key={m.id} m={m} on={on(m)} onPick={toggle} />)}</div>
        : <div className="as-card">{shown.map((m) => <RecentFile key={m.id} m={m} on={on(m)} onPick={toggle} />)}</div>)}
    </div>
  )
}
function FileCard({ m, on, onPick }) {
  const f = m.file || {}
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  const ext = extOf(f.name) || ''
  useEffect(() => { if (!seen || !f.thumb) return undefined; let alive = true; picLink(thumbOf(f)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [seen, f.thumb])
  return (
    <button ref={ref} type="button" className={`asf-card${on ? ' on' : ''}`} onClick={() => onPick(m)}>
      <span className="asf-pic" style={{ '--tint': KIND_TINT[kindOf(f)] }}>{url ? <img src={url} alt="" loading="lazy" /> : <b>{ext ? ext.slice(0, 4).toUpperCase() : 'FILE'}</b>}</span>
      <span className="asf-name">{f.name || 'File'}</span>
      <small>{fmtBytes(f.size)} · {whenSent(m.created_at)}</small>
      <i className="asf-ring" aria-hidden="true">{on && I.check}</i>
    </button>
  )
}

/* The + sheet on a phone (Alex, 24 Nov, as Telegram's): it opens at two thirds of the screen, every tab the same; pulled
   up by its head (or by the list while it is at two thirds) it fills the screen under the clock, pulled down it goes back
   to two thirds, and on down it closes. The list pulled down from its top does the same as the head. Its height moves,
   so the bar, the caption and Send at its foot always stay in sight. A field that takes the focus fills the screen. */
const topInset = () => { const p = document.createElement('i'); p.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden'; document.body.appendChild(p); const h = p.offsetHeight; p.remove(); return h }
function useSnapSheet(sheetRef, bodyRef, onClose, on) {
  const [snap, setSnap] = useState('half')
  const st = useRef('half')
  const go = useRef(() => {})
  useEffect(() => {
    const el = sheetRef.current
    if (!el || !on) return undefined
    const safe = topInset()
    const full = () => Math.round((window.visualViewport?.height || window.innerHeight) - safe - 8)
    const half = () => Math.round(full() * 0.68)
    const put = (h, anim) => { el.classList.toggle('asn-drag', !anim); el.style.setProperty('--ash', `${h}px`) }
    go.current = (s) => { st.current = s; put(s === 'full' ? full() : half(), true); setSnap(s) }
    go.current(st.current)
    let d = null
    const skip = (t) => t.closest('input, textarea, select, canvas, video, .loc-map, .leaflet-container, .lbc-row, .cp-index, .pl-grip, .asf-chips, [data-nodrag]')
    const start = (e) => {
      d = null
      if (e.touches.length !== 1) return
      const t = e.target
      const grab = !!t.closest('[data-grab]')
      if (!grab && (!bodyRef.current?.contains(t) || skip(t))) return
      d = { y0: e.touches[0].clientY, x0: e.touches[0].clientX, h0: el.offsetHeight, h: el.offsetHeight, t0: Date.now(), grab, active: false }
    }
    const move = (e) => {
      if (!d || e.touches.length !== 1) return
      const dy = e.touches[0].clientY - d.y0
      const dx = e.touches[0].clientX - d.x0
      if (!d.active) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { d = null; return }
        if (Math.abs(dy) < 7) return
        const top = (bodyRef.current?.scrollTop || 0) <= 0
        if (!d.grab && !((dy > 0 && top) || (dy < 0 && st.current === 'half'))) { d = null; return }
        d.active = true
        d.y0 = e.touches[0].clientY
        d.t0 = Date.now()
      }
      e.preventDefault()
      d.h = Math.max(120, Math.min(full(), d.h0 - (e.touches[0].clientY - d.y0)))
      put(d.h, false)
    }
    const end = () => {
      const w = d
      d = null
      if (!w?.active) return
      const v = (w.h - w.h0) / Math.max(1, Date.now() - w.t0) // up (taller) is positive
      const hh = half()
      if (w.h < hh - 90 || (v < -0.6 && w.h0 <= hh + 4)) { haptic(8); put(0, true); el.classList.add('asn-out'); setTimeout(onClose, 200); return }
      if (v > 0.4) go.current('full')
      else if (v < -0.4) go.current('half')
      else go.current(w.h > (hh + full()) / 2 ? 'full' : 'half')
    }
    const focus = (e) => { if (e.target.matches?.('input, textarea') && st.current !== 'full') go.current('full') }
    const fit = () => go.current(st.current)
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('focusin', focus)
    window.addEventListener('resize', fit)
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end); el.removeEventListener('focusin', focus); window.removeEventListener('resize', fit)
    }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return [snap, (s) => go.current(s)]
}

export function AttachSheet({ initial = [], cameraFirst = false, meId, onResend, onClose, onSend, onFull, onTransfer, onLocation, onLive, onPoll, onMoji, onNotice, onDivider, onTopic, transferSlot, contacts, onContact }) {
  const [files, setFiles] = useState(initial)
  const [caption, setCaption] = useState('')
  // the Gallery tab (and the camera) sends photos and videos made lighter; the File tab sends anything exactly as it is,
  // shown in the chat as a file to download (Alex, 15 Nov). asFile is set by where the first ones were picked
  const [pickedRaw, setAsFile] = useState(false)
  const [tab, setTab] = useState('gallery')
  const [moreOpen, setMoreOpen] = useState(false) // the + at the end of the bar: Contact and Poll (Alex, 21 Nov)
  const [recent, setRecent] = useState(null)
  const [sending, setSending] = useState('')
  const [edit, setEdit] = useState(-1) // the photo being touched up before it is sent
  const [lib, setLib] = useState(() => !!mediaCall()) // the photo library inside the sheet (iPhone app)
  const [libPicked, setLibPicked] = useState([])
  const [libBusy, setLibBusy] = useState(false)
  // Files > Select from Gallery inside the iPhone app (Alex, 21 Nov: a video picked there came compressed): the phone's own
  // picker shrinks every video it hands to a page, so the app's library is shown instead and the pick goes as it is
  const [libRaw, setLibRaw] = useState(false)
  const [fileQ, setFileQ] = useState(null) // the File tab's search, null while closed
  const [pollOut, setPollOut] = useState(null) // the poll editor's finished poll, null while it is not complete
  const [pollBusy, setPollBusy] = useState(false)
  const sendPoll = async () => { if (!pollOut || pollBusy) return; setPollBusy(true); const ok = await onPoll(pollOut()); setPollBusy(false); if (ok !== false) onClose() }
  const pickLib = (a) => setLibPicked((l) => (l.some((x) => x.identifier === a.identifier) ? l.filter((x) => x.identifier !== a.identifier) : [...l, a]))
  const sendLib = async () => {
    if (libBusy || !libPicked.length) return
    setLibBusy(true)
    try {
      const got = []
      const raw = libRaw && tab === 'file'
      for (let k = 0; k < libPicked.length; k++) got.push(await libFile(libPicked[k], k, raw, 'stub')) // eslint-disable-line no-await-in-loop
      onSend(got, caption.trim(), !raw, raw)
    } catch { setLibBusy(false); setLib(false) }
  }
  // a tap on a photo of the library opens it full screen with the ones picked (Alex, 21 Nov: the editor as Telegram's)
  const [psStart, setPsStart] = useState(0)
  const [psOff, setPsOff] = useState(false)
  const openLib = async (a) => {
    if (libBusy) return
    const list = libPicked.some((x) => x.identifier === a.identifier) ? libPicked : [...libPicked, a]
    setLibBusy(true)
    try {
      const got = []
      for (let k = 0; k < list.length; k++) got.push(await libFile(list[k], k, false, 'small'))
      setAsFile(false); setPsStart(list.findIndex((x) => x.identifier === a.identifier)); setFiles(got)
    } catch { setLib(false) }
    setLibBusy(false)
  }
  // the sheet is pulled down by its top to close, and a slide left or right goes from Gallery to File to Audio
  const sheetRef = useRef(null)
  const bodyRef = useRef(null)
  // Media's album, chosen from the head's "Recents ⌄" (Alex, 24 Nov), and the files picked in Files to send again
  const [alb, setAlb] = useState('all')
  const [albums, setAlbums] = useState([])
  const [albOpen, setAlbOpen] = useState(false)
  const [fsel, setFsel] = useState([])
  const [fBusy, setFBusy] = useState(false)
  const [who, setWho] = useState('')
  const [whoOpen, setWhoOpen] = useState(false)
  // the tab bar is the chat's own menu at the foot: its glass, icon over word, the lens in GLASS TRAVEL (Alex, 15 Nov)
  const tabsLens = useLens(`${tab}|${files.length > 0}`)
  useTabSwipe(bodyRef, ['gallery', 'file', onTransfer && 'transfer', onLocation && 'location', 'audio', onContact && 'contact', onPoll && 'poll', onMoji && 'moji'].filter(Boolean), tab, setTab, `${edit}|${files.length > 0}`)
  const gal = useRef(null)
  const cam = useRef(null)
  // RoarMe's own camera in the iPhone app (camera.js), else the system's through the file input
  // the bar's tabs, shown at the foot of the camera too (Alex, 21 Nov), and where a tap there leads back in the sheet
  const camTabs = () => ['camera', 'gallery', onTransfer && 'transfer', onLocation && 'location', 'audio', (onContact || onPoll) && 'more'].filter(Boolean)
  const goTab = (k) => { if (k === 'more') setMoreOpen(true); else setTab(k) }
  const camera = async (asScan = false) => {
    const r = await openCamera(asScan ? { only: 'photo' } : {})
    if (r === undefined) { (asScan ? scan : cam).current?.click(); return }
    if (r === 'gallery') { if (lib) setTab('gallery'); else gal.current?.click(); return }
    if (r?.tab) { goTab(r.tab); return }
    if (r?.files?.length) add(r.files, asScan || r.raw)
  }
  // the Files tab's Camera (Alex, 5 Dec 2026): a photo or a video, sent exactly as taken
  const cameraRaw = async () => {
    const r = await openCamera({})
    if (r === undefined) { camRaw.current?.click(); return }
    if (r === 'gallery') { if (lib) { setLibPicked([]); setLibRaw(true) } else galRaw.current?.click(); return }
    if (r?.tab) { goTab(r.tab); return }
    if (r?.files?.length) add(r.files, true)
  }
  // the chat's + opens the camera first (Alex, 21 Nov): the sheet waits unseen behind it; the camera's library picture
  // brings the Gallery, its X the whole sheet, a photo or video goes on to the editor as any picked one
  const [proHead, setProHead] = useState(transferProNow) // PRO beside the mark in the Transfer tab's head
  useEffect(() => { let alive = true; transferPro().then((r) => { if (alive) setProHead(!!r.pro) }).catch(() => {}); return () => { alive = false } }, []) // asked as the sheet opens, so Transfer knows before it is tapped
  const [camFirst, setCamFirst] = useState(false) // the + opens the sheet on Media now, the camera its first square (Alex, 24 Nov)
  useEffect(() => {
    if (!camFirst) return
    (async () => {
      const r = await openCamera({ tabs: camTabs() }).catch(() => null)
      if (r === 'gallery') setTab('gallery')
      else if (r?.tab) goTab(r.tab)
      else if (r?.files?.length) add(r.files, r.raw)
      setCamFirst(false)
    })()
  }, [])
  const doc = useRef(null)
  const galRaw = useRef(null)
  const camRaw = useRef(null) // the Files tab's Camera where RoarMe's own is not there
  const scan = useRef(null) // Scan Document: the camera, the picture sent as a file, untouched
  const aud = useRef(null)
  const touchOnly = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches
  const add = (list, raw) => { if (!files.length) setAsFile(!!raw); setFiles((f) => [...f, ...list]) }
  const urls = useRef(new Map())
  const thumb = (f) => {
    if (!/^(image|video)\//.test(f.type)) return ''
    if (!urls.current.has(f)) urls.current.set(f, URL.createObjectURL(f))
    return urls.current.get(f)
  }
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [onClose])
  // what was sent before, in the chats one is in (the database gives only those): one's own files, and every sound file
  useEffect(() => {
    if (recent) return
    supabase.from('roar_messages').select('id, room_id, user_id, kind, body, file, created_at').in('kind', ['file', 'image']).is('deleted_at', null)
      .order('created_at', { ascending: false }).limit(300)
      .then(({ data }) => {
        const live = (data || []).filter((m) => m.file?.path && !(m.file?.expires && new Date(m.file.expires) < new Date()))
        const seen = new Set()
        const once = (m) => { const k = `${m.file.name}|${m.file.size}`; if (seen.has(k)) return false; seen.add(k); return true }
        const audio = live.filter((m) => isAudioFile(m.file)).filter(once)
        seen.clear()
        // files sent as files (Alex, 15 Nov: "the recents do not show"): anything from the File tab, raw photos and
        // videos too, but not the Gallery's photos and videos, which wait in the Gallery tab
        const asFileMsg = (m) => m.kind === 'file' && !m.file?.round && !isAudioFile(m.file) && (m.file?.asFile || !/^(image|video)\//.test(m.file?.type || ''))
        const mine = live.filter((m) => m.user_id === meId && asFileMsg(m)).filter(once).slice(0, 40)
        const photos = live.filter((m) => m.user_id === meId && (m.kind === 'image' || /^(image|video)\//.test(m.file?.type || '')) && !m.file?.round).filter(once).slice(0, 30)
        setRecent({ mine, audio: audio.slice(0, 40), photos })
      })
  }, [tab, recent, meId])
  const pick = async (m) => { if (!onResend || sending) return; setSending(m.id); const ok = await onResend(m); setSending(''); if (ok !== false) onClose() }
  // Camera first, then Gallery, Transfer, Location, Audio, and a + at the end that holds Contact and Poll (Alex, 21 Nov)
  const wideBar = !touchOnly && typeof window !== 'undefined' && window.innerWidth >= 761
  // Media (the camera is its first square) · Files · Transfer · Location · Audio · More (Alex, 24 Nov)
  const TABS = [
    ['gallery', 'Media', AS_I.gallery],
    ['file', 'Files', AS_I.file],
    onTransfer && ['transfer', 'Transfer', AS_I.transfer],
    onLocation && ['location', 'Location', AS_I.location],
    ['audio', 'Audio', AS_I.audio],
    // on a computer Contact and Poll are tabs of their own, no More (Alex, 21 Nov); the sheet is wider for them
    ...(wideBar ? [onContact && ['contact', 'Contact', AS_I.contact], onPoll && ['poll', 'Poll', AS_I.poll], onNotice && ['notice', 'Notice', AS_I.notice], onDivider && ['divider', 'Divider', AS_I.divider], onMoji && ['moji', 'RoarMoji', AS_I.moji]] : []),
  ].filter(Boolean)
  const MORE = wideBar ? [] : [onContact && ['contact', 'Contact', AS_I.contact], onPoll && ['poll', 'Poll', AS_I.poll], onNotice && ['notice', 'Notice', AS_I.notice], onDivider && ['divider', 'Divider', AS_I.divider], onMoji && ['moji', 'RoarMoji', AS_I.moji]].filter(Boolean)
  const NAMES = [...TABS, ...MORE]
  const go = (k) => { if (k === 'notice') { onNotice(); return } if (k === 'divider') { onDivider(); return } if (k === 'topic') { onTopic(); return } if (k === 'camera') { camera(); return } setLibRaw(false); setLibPicked([]); setFsel([]); setTab(k) }
  // RoarTransfer opens in the sheet's body when its tab is chosen
  useEffect(() => { if (tab === 'transfer' && !files.length) onTransfer?.() }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const title = files.length ? `${files.length} selected` : tab === 'poll' ? 'New Poll' : NAMES.find(([k]) => k === tab)?.[1] || 'Send'
  const libOn = lib && (tab === 'gallery' || (tab === 'file' && libRaw)) // the app's own library: Photos, or Files > Select from Gallery
  const asFile = pickedRaw || (tab === 'file' && files.length > 0) // anything picked while on the File tab goes raw
  const big = files.filter((f) => f.size > CHAT_MAX && !(!asFile && /^video\//.test(f.type)) && !(isAudioFile(f) && f.size <= 500 * 1024 * 1024))
  const list = recent ? (tab === 'audio' ? recent.audio : recent.mine) : null
  const psShown = !psOff && files.length > 0 && !asFile && files.every((f) => /^(image|video)\//.test(f.type || ''))
  const [, snapTo] = useSnapSheet(sheetRef, bodyRef, onClose, !wideBar && !camFirst && !psShown && !(edit >= 0 && files[edit]))
  const ALB_NAMES = [['all', 'Recents'], ['photos', 'Photos'], ['videos', 'Videos'], ...albums.map((a) => [a.identifier, a.name])]
  const albName = ALB_NAMES.find(([k]) => k === alb)?.[1] || 'Recents'
  const sendFiles = async () => {
    if (fBusy || !fsel.length || !onResend) return
    setFBusy(true)
    for (const m of fsel) await onResend(m) // eslint-disable-line no-await-in-loop
    setFBusy(false)
    onClose()
  }
  // photos and videos from the Gallery (or the library) go through the full-screen editor before they are sent
  if (!psOff && files.length > 0 && !asFile && files.every((f) => /^(image|video)\//.test(f.type || ''))) {
    return <PsGuard onFail={() => setPsOff(true)}><Suspense fallback={null}><PhotoSend files={files} start={psStart} caption={caption} setCaption={setCaption}
      onBack={() => { setFiles([]); setPsStart(0) }}
      onReplace={(i, nf) => setFiles((l) => l.map((x, k) => (k === i ? nf : x)))}
      onSend={(kept, compress) => onSend(kept, caption.trim(), compress, false)}
      onFull={onFull && ((kept, days) => onFull(kept, caption.trim(), days))} /></Suspense></PsGuard>
  }
  if (edit >= 0 && files[edit]) return <Suspense fallback={null}><PhotoEdit file={files[edit]} onClose={() => setEdit(-1)} onDone={(nf) => { setFiles((l) => l.map((x, k) => (k === edit ? nf : x))); setEdit(-1) }} /></Suspense>
  return createPortal(
    <div className={`as-back${camFirst ? ' asx-hide' : ''}`} onClick={onClose}>
      <div ref={sheetRef} className={`as-sheet${wideBar ? ' as-wide' : ''}${tab === 'location' && !files.length ? ' as-loc' : ''}${(tab === 'transfer' || tab === 'poll' || tab === 'moji' || libOn) && !files.length ? ' as-tall' : ''}${libOn && !files.length ? ' as-lib' : ''}${tab === 'transfer' && !files.length ? ' as-tr' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <i className="as-grab" data-grab="" aria-hidden="true" />
        <div className={`as-head${tab === 'poll' && !files.length ? ' pl-head' : ''}`} data-grab="">
          <button type="button" className="round" onClick={onClose} aria-label="Close">{I.x}</button>
          {tab === 'gallery' && libOn && !files.length
            ? <button type="button" className={`asx-alb${albOpen ? ' open' : ''}`} onClick={() => setAlbOpen((v) => !v)} aria-haspopup="menu" aria-expanded={albOpen}><b>{albName}</b><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
            : tab === 'transfer' && !files.length ? <span className="as-trmark"><TransferMark />{proHead && <span className="rt-pro">PRO</span>}</span>
            : <b>{title}</b>}
          {tab === 'poll' && !files.length
            ? <button type="button" className={`pill-btn pl-send${pollOut ? ' on' : ''}`} disabled={!pollOut || pollBusy} onClick={sendPoll}>Send</button>
            : tab === 'contact' && !files.length
            ? <button type="button" className="round" onClick={() => { setWhoOpen((v) => !v); setWho('') }} aria-label="Search contacts">{whoOpen ? I.x : I.search}</button>
            : tab === 'file' && libRaw && !files.length
            ? <button type="button" className="pill-btn asf-done" onClick={() => { setLibRaw(false); setLibPicked([]) }}>Files</button>
            : <span className="as-head-pad" />}
        </div>
        <div className="as-body" ref={bodyRef}>
          {files.length > 0 ? (
            <>
              <div className="attach-grid">
                {files.map((f, n) => (
                  <span key={n} className="attach-item">
                    {/^image\//.test(f.type) ? <img src={thumb(f)} alt="" onClick={() => !asFile && !/gif/.test(f.type) && setEdit(n)} /> : /^video\//.test(f.type) ? <video src={thumb(f)} muted /> : <span className="attach-doc">{I.file}<small>{f.name}</small></span>}
                    {/^video\//.test(f.type) && <i className="attach-play">{I.play}</i>}
                    <small className="attach-size">{fmtBytes(f.size)}</small>
                    {/^image\//.test(f.type) && !/gif/.test(f.type) && !asFile && <i className="attach-edit" onClick={() => setEdit(n)} role="button" aria-label="Edit Photo">{I.edit}</i>}
                    <button type="button" onClick={() => setFiles((l) => l.filter((_, k) => k !== n))} aria-label="Remove">{I.x}</button>
                  </span>
                ))}
                <button type="button" className="attach-more" onClick={() => (asFile ? doc : gal).current?.click()} aria-label="Add more">{I.plus}</button>
              </div>
              {asFile && <small className="muted attach-raw">Sent as files, exactly as they are.</small>}
              {big.length > 0 && <small className="attach-transfer">{big.length === 1 ? 'Over 100 MB: it goes by RoarTransfer, up to 3 GB, kept 3 days.' : `${big.length} files over 100 MB go by RoarTransfer, kept 3 days.`}</small>}
            </>
          ) : tab === 'transfer' && onTransfer ? (
            <div className="as-transfer" ref={transferSlot} />
          ) : tab === 'contact' && onContact ? (
            // as Telegram's (Alex, 15 Nov: "thin, small letters, not chunky"): people under their letter, each group a
            // card of slim rows (picture, name, last seen), the letters down the right side to jump; a tap sends
            <ContactPick contacts={contacts} who={who} setWho={setWho} searching={whoOpen} onContact={onContact} />
          ) : tab === 'location' && onLocation ? (
            // Location is a tab of the sheet like the others (Alex, 14 Nov: it popped a window of its own and the sheet was gone)
            <Suspense fallback={<div className="loc loc-inline" />}><LocationPicker inline onSend={onLocation} onLive={onLive} onClose={onClose} /></Suspense>
          ) : tab === 'moji' && onMoji ? (
            <MojiPick onPick={onMoji} />
          ) : tab === 'poll' && onPoll ? (
            <Suspense fallback={null}><PollEditor onReady={(fn) => setPollOut(() => fn)} /></Suspense>
          ) : libOn ? (
            tab === 'file'
              ? <LibraryGrid picked={libPicked} onPick={pickLib} onOpen={pickLib} onFail={() => setLib(false)} />
              : <LibraryGrid picked={libPicked} onPick={pickLib} onOpen={openLib} onFail={() => setLib(false)} onCamera={() => camera()} cat={alb} onCat={setAlb} onAlbums={setAlbums} />
          ) : tab === 'gallery' ? (
            <>
              <div className="as-tiles">
                <AsTile icon={I.image} title="Photos and Videos" sub="From your library" onClick={() => gal.current?.click()} />
                {touchOnly
                  ? <AsTile icon={I.camera} title="Camera" sub="Take one now" onClick={() => camera()} />
                  : <AsTile icon={I.file} title="Files" sub="From this computer" onClick={() => doc.current?.click()} />}
              </div>
              {recent?.photos?.length > 0 && (
                <>
                  <small className="as-label">Sent lately · tap to send again</small>
                  <div className="as-grid">{recent.photos.map((m) => <AsThumb key={m.id} m={m} busy={sending === m.id} onPick={pick} />)}</div>
                </>
              )}
              {recent && !recent.photos.length && <p className="as-empty">{I.image}<span>The photos and videos you send will wait here, to send again with a tap.</span></p>}
            </>
          ) : tab === 'file' ? (
            <FilesPane list={recent?.mine} sel={fsel} setSel={setFsel}>
              {/* everything here goes exactly as it is (Alex, 5 Dec 2026, B: "only files, raw, organised"): three ways in and the limit */}
              <p className="asf-raw"><i />Sent as they are, full quality</p>
              <div className="asf-tiles">
                <button type="button" className="asf-tile" onClick={() => doc.current?.click()}><span className="asf-ic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg></span><b>Files</b><small>Any file</small></button>
                <button type="button" className="asf-tile" onClick={() => { if (lib) { setLibPicked([]); setLibRaw(true) } else galRaw.current?.click() }}><span className="asf-ic">{FT_I.gallery}</span><b>Library</b><small>Photos, videos</small></button>
                {touchOnly && <button type="button" className="asf-tile" onClick={cameraRaw}><span className="asf-ic">{I.camera}</span><b>Camera</b><small>Photo or video</small></button>}
              </div>
              <div className="asf-limit"><span><b>Up to 100 MB in the chat</b><small>Bigger? RoarTransfer sends up to 3 GB.</small></span>{onTransfer && <button type="button" className="asf-go" onClick={() => setTab('transfer')}>Transfer</button>}</div>
            </FilesPane>
          ) : (
            <>
              {tab === 'audio' ? (
                <div className="as-tiles"><AsTile wide icon={I.play} title="Choose a Sound File" sub="MP3, WAV, M4A, FLAC and the rest" onClick={async () => { const got = await pickAudio(); if (got === undefined) aud.current?.click(); else if (got.length) add(got) }} /></div>
              ) : fileQ !== null ? (
                <label className="search as-search">{I.search}<input autoFocus value={fileQ} onChange={(e) => setFileQ(e.target.value)} placeholder="Search sent files" /></label>
              ) : (
                // as Telegram's (Alex, 15 Nov): three ways in, each sent exactly as it is
                <div className="as-card as-ways">
                  <button type="button" className="as-row as-way" onClick={() => { if (lib) { setLibPicked([]); setLibRaw(true) } else galRaw.current?.click() }}>{FT_I.gallery}<span>Select from Gallery</span></button>
                  <button type="button" className="as-row as-way" onClick={() => doc.current?.click()}>{FT_I.files}<span>Select from Files</span></button>
                  {touchOnly && <button type="button" className="as-row as-way" onClick={() => camera(true)}>{FT_I.scan}<span>Scan Document</span></button>}
                </div>
              )}
              <small className="as-label">{tab === 'audio' ? 'Sound in your chats' : 'Recently sent files'}</small>
              <div className="as-card">
                {!list && <span className="as-row as-wait">Loading…</span>}
                {list && !list.length && <span className="as-row as-wait">{tab === 'audio' ? 'No sound files in your chats yet.' : 'Files you send from here will wait here, to send again with a tap.'}</span>}
                {tab === 'audio'
                  ? list?.map((m) => <RecentRow key={m.id} m={m} onPick={pick} />)
                  : list?.filter((m) => !fileQ || foldHas(m.file?.name || "", fileQ)).map((m) => <RecentFile key={m.id} m={m} onPick={pick} />)}
              </div>
            </>
          )}
        </div>
        {!files.length && libOn && libPicked.length > 0 ? (
          <div className="as-send">
            <input className="input attach-caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add a caption…" />
            <button type="button" className={`round send ready attach-send${libBusy ? ' busy' : ''}`} disabled={libBusy} onClick={sendLib} aria-label={`Send ${libPicked.length}`} title="Send">{I.send}<b className="lib-count">{libPicked.length}</b></button>
          </div>
        ) : tab === 'file' && !libOn && fsel.length > 0 ? (
          <div className="as-send asf-send">
            <button type="button" className="pill-btn asf-clear" onClick={() => setFsel([])}>Clear</button>
            <button type="button" className={`pill-btn asf-go${fBusy ? ' busy' : ''}`} disabled={fBusy} onClick={sendFiles}>{fBusy ? 'Sending…' : `Send ${fsel.length === 1 ? '1 File' : `${fsel.length} Files`}`}</button>
          </div>
        ) : files.length > 0 ? (
          <div className="as-send">
            <input className="input attach-caption" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Add a caption…" />
            <button type="button" className="round send ready attach-send" onClick={() => onSend(files, caption.trim(), !asFile, asFile)} aria-label="Send" title="Send">{I.send}</button>
          </div>
        ) : (
          <nav ref={tabsLens} className="as-tabs lens" data-travel="">
            {TABS.map(([k, label, ico]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => go(k)}>{ico}<span>{label}</span></button>)}
            {MORE.length > 0 && <button type="button" className={MORE.some(([k]) => k === tab) ? 'on' : ''} onClick={() => setMoreOpen(true)} aria-label="More">{AS_I.more}<span>{MORE.find(([k]) => k === tab)?.[1] || 'More'}</span></button>}
          </nav>
        )}
        {albOpen && (
          <>
            <button type="button" className="scrim" aria-label="Close" onClick={() => setAlbOpen(false)} />
            <div className="menu asx-albs" role="menu">
              {ALB_NAMES.map(([k, label]) => <button key={k} type="button" role="menuitem" className={alb === k ? 'on' : ''} onClick={() => { setAlb(k); setAlbOpen(false) }}><span>{label}</span>{alb === k && <i className="sub-check">{I.check}</i>}</button>)}
            </div>
          </>
        )}
        {moreOpen && (
          <>
            <button type="button" className="scrim" aria-label="Close" onClick={() => setMoreOpen(false)} />
            <div className="menu asx-more">
              {MORE.map(([k, label, ico]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => { setMoreOpen(false); if (k === 'notice') onNotice(); else if (k === 'divider') onDivider(); else if (k === 'topic') onTopic(); else setTab(k) }}>{ico}<span>{label}</span></button>)}
            </div>
          </>
        )}
        <input ref={gal} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add([...(e.target.files || [])]); e.target.value = '' }} />
        <input ref={camRaw} type="file" accept="image/*,video/*" capture="environment" hidden onChange={(e) => { add([...(e.target.files || [])], true); e.target.value = '' }} />
        <input ref={cam} type="file" accept="image/*,video/*" capture="environment" hidden onChange={(e) => { add([...(e.target.files || [])]); e.target.value = '' }} />
        <input ref={doc} type="file" multiple hidden onChange={(e) => { add([...(e.target.files || [])], tab === 'file' || asFile); e.target.value = '' }} />
        <input ref={scan} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add([...(e.target.files || [])], true); e.target.value = '' }} />
        <input ref={galRaw} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add([...(e.target.files || [])], true); e.target.value = '' }} />
        <input ref={aud} type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.aif,.aiff,.ogg,.opus" multiple hidden onChange={(e) => { add([...(e.target.files || [])]); e.target.value = '' }} />
      </div>
    </div>,
    document.body,
  )
}

/* ---------- a song or any sound file (mp3, wav, m4a…): a small player in the message (Alex, 16 Oct) ---------- */
export { AUDIO_EXT, isAudioFile }
/* a song in a chat plays in the app's one player (player.jsx), so it goes on when you change chat */
export function MusicTile({ file, from = '', roomId = '' }) {
  // the download sign hands the song to the phone's share sheet (Save to Files, AirDrop, another app), or downloads it
  // with its name on a computer; it never opens the file's address in the browser (Alex, 19 Dec 2026)
  const [saving, setSaving] = useState(false)
  const saveSong = async () => {
    if (saving) return
    setSaving(true)
    try {
      const blob = await (await fetch(url)).blob()
      const f = new File([blob], file?.name || 'song.mp3', { type: file?.type || blob.type || 'audio/mpeg' })
      if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) { await navigator.share({ files: [f] }); return }
      const u = URL.createObjectURL(f)
      const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(u), 4000)
    } catch { /* the share sheet was closed, or the network failed */ } finally { setSaving(false) }
  }
  const [url, setUrl] = useState('')
  const p = usePlayer()
  useEffect(() => { let alive = true; fileLink(file).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [file?.path])
  const key = file?.path || file?.name || ''
  const mine = p.key === key
  const playing = mine && p.playing
  const at = mine ? p.at : 0
  const dur = mine ? p.dur : 0
  const bad = mine && p.bad
  const sm = useSongMeta(roomId, file?.path || '')
  const title = (file?.name || 'Audio').replace(AUDIO_EXT, '')
  const ext = ((file?.name || '').match(AUDIO_EXT) || [])[1]?.toUpperCase() || 'AUDIO'
  const toggle = (e) => { e.stopPropagation(); if (url) player.toggle({ key, url, title, from, roomId, file }) }
  const seek = (e) => {
    e.stopPropagation()
    if (!mine || !dur || dragAt.current > Date.now() - 350) return
    const r = e.currentTarget.getBoundingClientRect()
    player.seek((e.clientX - r.left) / r.width)
  }
  // the whole card is the line to drag through the song (Alex, 19 Dec 2026, "1" of the song tile sample): a finger
  // anywhere on the name, the line or the times, moved sideways, moves the song with it; a vertical move scrolls
  const [drag, setDrag] = useState(null) // the fraction shown while dragging
  const dragG = useRef(null)
  const dragAt = useRef(0)
  const barRef = useRef(null)
  // a song not playing yet starts as soon as it is dragged, at the place the finger takes it to
  const canDrag = !!url && !bad
  const dDown = (e) => {
    if (!canDrag || (e.pointerType === 'mouse' && e.button !== 0)) return
    dragG.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, f: mine && dur ? at / dur : 0, on: false, sent: 0 }
  }
  const dMove = (e) => {
    const g = dragG.current
    if (!g || e.pointerId !== g.id) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.on) {
      if (Math.abs(dx) < 6 || Math.abs(dy) > Math.abs(dx)) { if (Math.abs(dy) > 10) dragG.current = null; return }
      g.on = true
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* gone */ }
      haptic(6)
      if (!mine) player.toggle({ key, url, title, from, roomId, file })
    }
    const w = barRef.current?.getBoundingClientRect().width || 200
    g.f = Math.max(0, Math.min(1, g.f + (e.clientX - g.lx) / w))
    g.lx = e.clientX
    setDrag(g.f)
    const now = Date.now()
    if (now - g.sent > 150) { g.sent = now; player.seek(g.f) }
  }
  const dEnd = (e) => {
    const g = dragG.current
    if (!g || e.pointerId !== g.id) return
    dragG.current = null
    if (g.on) { dragAt.current = Date.now(); player.seek(g.f); setDrag(null) }
  }
  const shownAt = drag != null ? drag * (dur || 0) : at
  return (
    <span className="music" onClick={(e) => e.stopPropagation()}>
      <button type="button" className={`music-btn${playing ? ' on' : ''}${sm?.cover ? ' cov' : ''}`} style={sm?.cover ? { '--mcov': `url("${sm.cover}")` } : undefined} disabled={!url} onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? I.pause : I.play}</button>
      <span className={`music-main${canDrag ? ' seekable' : ''}${drag != null ? ' dragging' : ''}`} onPointerDown={dDown} onPointerMove={dMove} onPointerUp={dEnd} onPointerCancel={dEnd}>
        <span className="music-top"><b title={file?.name}>{sm?.title || title}</b><small>{bad ? 'Cannot play here' : sm?.artist || `${ext} · ${fmtBytes(file?.size)}`}</small></span>
        <span className="music-bar" ref={barRef} onClick={seek}><i style={{ width: `${drag != null ? drag * 100 : dur ? Math.min(100, (shownAt / dur) * 100) : 0}%` }} /></span>
        <span className="music-time"><small>{mmss(shownAt)}</small><small>{dur ? mmss(dur) : '–:––'}</small></span>
      </span>
      {url && <button type="button" className="music-dl music-open" onClick={(e) => { e.stopPropagation(); if (!mine) player.toggle({ key, url, title, from, roomId, file }); player.open() }} title="Open Player" aria-label="Open Player"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 14.5 12 8.5l6 6" /></svg></button>}
      {url && <button type="button" className={`music-dl${saving ? ' busy' : ''}`} disabled={saving} onClick={(e) => { e.stopPropagation(); saveSong() }} title="Save" aria-label="Save">{I.download}</button>}
    </span>
  )
}

/* ---------- a voice message ---------- */
/* The voice message's waveform (Alex, 8 Nov: "minimal and beautiful"): 40 levels, from the recording itself when it is
   sent (file.peaks), else worked out once from the sound and kept on the device. If the sound cannot be read here,
   a calm shape of its own, the same every time for the same file. */
export const PEAKS = 40
export async function peaksOf(data, n = PEAKS) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!Ctx) return null
  const ac = new Ctx(1, 1, 44100)
  const buf = await new Promise((ok, bad) => { const p = ac.decodeAudioData(data, ok, bad); if (p?.then) p.then(ok, bad) })
  const ch = buf.getChannelData(0)
  const step = Math.max(1, Math.floor(ch.length / n))
  const out = []
  for (let i = 0; i < n; i++) {
    let sum = 0, cnt = 0
    for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 16) { sum += ch[j] * ch[j]; cnt++ }
    out.push(cnt ? Math.sqrt(sum / cnt) : 0)
  }
  const top = Math.max(...out, 1e-4)
  return out.map((v) => Math.round(Math.max(0.1, Math.sqrt(v / top)) * 100) / 100)
}
const PEAKS_KEY = 'roarme-peaks'
const peakCache = (() => { try { return JSON.parse(localStorage.getItem(PEAKS_KEY) || '{}') } catch { return {} } })()
const keepPeaks = (k, v) => {
  peakCache[k] = v
  try {
    const keys = Object.keys(peakCache)
    if (keys.length > 300) keys.slice(0, keys.length - 300).forEach((x) => delete peakCache[x])
    localStorage.setItem(PEAKS_KEY, JSON.stringify(peakCache))
  } catch { /* full or private */ }
}
const calmPeaks = (seed = '') => {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return Array.from({ length: PEAKS }, (_, i) => { h = Math.imul(h ^ i, 16777619); const r = ((h >>> 0) % 1000) / 1000; return Math.round((0.25 + 0.55 * Math.abs(Math.sin(i / 3.2)) * (0.6 + 0.4 * r)) * 100) / 100 })
}
function usePeaks(file, url) {
  const key = file?.path || ''
  const [peaks, setPeaks] = useState(() => (Array.isArray(file?.peaks) && file.peaks.length ? file.peaks : peakCache[key] || null))
  useEffect(() => {
    if (peaks || !url) return undefined
    let alive = true
    fetch(url).then((r) => r.arrayBuffer()).then((b) => peaksOf(b)).then((p) => {
      const v = p || calmPeaks(key)
      if (p) keepPeaks(key, v)
      if (alive) setPeaks(v)
    }).catch(() => { if (alive) setPeaks(calmPeaks(key)) })
    return () => { alive = false }
  }, [url]) // eslint-disable-line react-hooks/exhaustive-deps
  return peaks || calmPeaks(key)
}

/* A voice message's speed (Alex, 18 Dec 2026, from Instagram's: "1.5x, 2x, for whoever wants to hear it faster"):
   1x, 1.5x, 2x round again, kept on the device for every voice message (localStorage roarme-voice-rate), the
   voice's own pitch kept. The pill shows while one plays or has been started, and always once it is not 1x. */
const VOICE_RATES = [1, 1.5, 2]
const voiceRate = () => { try { const r = Number(localStorage.getItem('roarme-voice-rate')); return VOICE_RATES.includes(r) ? r : 1 } catch { return 1 } }
export function AudioNote({ file }) {
  const [url, setUrl] = useState(() => vidNow(file)) // a voice message kept on the device (lib.js vidLink), at once
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(voiceRate)
  useEffect(() => {
    const on = (e) => setRate(e.detail)
    window.addEventListener('roarme-voice-rate', on)
    return () => window.removeEventListener('roarme-voice-rate', on)
  }, [])
  const nextRate = (e) => {
    e.stopPropagation()
    const r = VOICE_RATES[(VOICE_RATES.indexOf(rate) + 1) % VOICE_RATES.length]
    try { localStorage.setItem('roarme-voice-rate', String(r)) } catch { /* private window */ }
    window.dispatchEvent(new CustomEvent('roarme-voice-rate', { detail: r }))
  }
  const [at, setAt] = useState(0)
  const a = useRef(null)
  useEffect(() => { let alive = true; vidLink(file).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [file?.path])
  // one sound at a time: a song or another voice message starting pauses this one
  useEffect(() => {
    const stop = (e) => { if (e.detail !== a.current && a.current && !a.current.paused) a.current.pause() }
    window.addEventListener('roarme-play', stop)
    return () => window.removeEventListener('roarme-play', stop)
  }, [])
  useEffect(() => { const el = a.current; if (el) { el.playbackRate = rate; el.preservesPitch = true } }, [rate, url])
  const dur = file?.dur || a.current?.duration || 0
  const peaks = usePeaks(file, url)
  return (
    <span className="voice">
      <button type="button" className="voice-btn" disabled={!url} onClick={(e) => { e.stopPropagation(); const el = a.current; if (!el) return; if (el.paused) { window.dispatchEvent(new CustomEvent('roarme-play', { detail: el })); el.play() } else el.pause() }}>{playing ? I.pause : I.play}</button>
      <span className="voice-wave" role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(at)} onClick={(e) => { e.stopPropagation(); const el = a.current; if (!el || !dur) return; const r = e.currentTarget.getBoundingClientRect(); el.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur }}>
        {peaks.map((v, i) => <i key={i} className={dur && (i + 0.5) / peaks.length <= at / dur ? 'on' : ''} style={{ height: `${Math.round(v * 100)}%` }} />)}
      </span>
      <small>{mmss(playing || at ? at : dur)}</small>
      {(playing || at > 0 || rate !== 1) && <button type="button" className={`voice-rate${rate !== 1 ? ' on' : ''}`} onClick={nextRate} title="Playback speed" aria-label={`Playback speed ${rate}x`}>{rate}x</button>}
      {url && <audio ref={a} src={url} preload="metadata" onPlay={(e) => { e.currentTarget.playbackRate = rate; setPlaying(true) }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setAt(0) }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />}
    </span>
  )
}

/* ---------- a video in a bubble ---------- */
/* Every video, sent or linked, has two buttons on it (Alex, 16 Oct): ⇔ widens it across the whole chat, and
   lights off puts it alone on black over the whole screen. */
const wideIco = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" /></svg>
const narrowIco = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h7M21 12h-7M7 8l4 4-4 4M17 8l-4 4 4 4" /></svg>
const lightsIco = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
/* RoarMe's own small video player (Alex, 21 Nov: "take all the icons off, leave only play / pause and the bar at the
   foot, and the right double tap"): a tap plays or pauses, the play sign shows in the middle while paused, a thin line
   at the foot with the time moves through it, a double tap opens it full screen (onDouble). No phone controls, so a
   long press reaches the message's menu. */
export function MiniPlayer({ src, poster, autoPlay = false, muted = false, loop = false, at = 0, onDouble, className = '', vref }) {
  const own = useRef(null)
  const ref = vref || own
  const [on, setOn] = useState(false)
  const [t, setT] = useState(0)
  const [d, setD] = useState(0)
  const [show, setShow] = useState(true)
  const tap = useRef(null)
  const hide = useRef(null)
  const drag = useRef(false)
  const peek = () => { setShow(true); clearTimeout(hide.current); hide.current = setTimeout(() => setShow(false), 1800) }
  useEffect(() => () => { clearTimeout(tap.current); clearTimeout(hide.current) }, [])
  const toggle = () => { const v = ref.current; if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause() }
  const click = (e) => {
    e.stopPropagation()
    if (tap.current) { clearTimeout(tap.current); tap.current = null; onDouble?.(ref.current?.currentTime || 0); return }
    tap.current = setTimeout(() => { tap.current = null; toggle(); peek() }, onDouble ? 240 : 0)
  }
  const seekAt = (e) => { const v = ref.current, r = e.currentTarget.getBoundingClientRect(); if (v && d) { v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d; setT(v.currentTime) } }
  const mm = (x) => `${Math.floor((x || 0) / 60)}:${String(Math.floor((x || 0) % 60)).padStart(2, '0')}`
  return (
    <span className={`mini-vid${on ? ' on' : ''}${show || !on ? ' show' : ''} ${className}`} onClick={click} onDoubleClick={(e) => e.stopPropagation()}>
      <video ref={ref} className="pic-img ready" src={src} poster={poster || undefined} autoPlay={autoPlay} muted={muted} loop={loop} playsInline preload={autoPlay ? 'auto' : 'metadata'}
        onLoadedMetadata={(e) => { setD(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0); if (at) e.currentTarget.currentTime = at }}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onPlay={() => { setOn(true); peek() }} onPause={() => { setOn(false); setShow(true) }} onEnded={() => setShow(true)} />
      <i className="mini-pp" aria-hidden="true">{on ? I.pause : I.play}</i>
      <span className="mini-foot" onClick={(e) => e.stopPropagation()}>
        <small>{mm(t)}</small>
        <span className="mini-bar" role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(d)} aria-valuenow={Math.round(t)}
          onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); seekAt(e); peek() }}
          onPointerMove={(e) => { if (drag.current) seekAt(e) }} onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}>
          <i style={{ width: `${d ? Math.min(100, (t / d) * 100) : 0}%` }} />
        </span>
        <small>{d ? `-${mm(d - t)}` : ''}</small>
      </span>
    </span>
  )
}

const PIP_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><rect x="12" y="12" width="7" height="5" rx="1.4" fill="currentColor" stroke="none" /></svg>
const MUTED_I = <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z" /><path d="M15 9.5l5 5M20 9.5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" /></svg>
export function VideoTools({ wide, onWide, onCinema }) {
  return (
    <span className="vid-tools" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      {onWide && <button type="button" onClick={onWide} title={wide ? 'Back to size' : 'Across the chat'} aria-label={wide ? 'Back to size' : 'Across the chat'}>{wide ? narrowIco : wideIco}</button>}
      {onCinema && <button type="button" onClick={onCinema} title="Lights off" aria-label="Lights off">{lightsIco}</button>}
    </span>
  )
}

export function VideoTile({ file, auto = true, play = false, wide, onWide, onCinema, onOpen, stillAt = 0 }) {
  const [go, setGo] = useState(auto)
  const [url, setUrl] = useState(() => vidNow(file)) // a video kept on the device is there in the first frame (lib.js vidLink)
  const ref = useRef(null)
  const [left, setLeft] = useState(0) // seconds left, on the chip of a video that plays by itself
  useEffect(() => { if (!go) return undefined; let alive = true; vidLink(file).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [file?.path, go])
  // playing by itself, a video plays only while it is on the screen: a chat with many videos no longer plays them
  // all at once out of sight (Alex, 21 Oct: RoarMe lighter)
  useEffect(() => {
    const v = ref.current
    if (!(play || onOpen) || !v || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause() }, { threshold: 0.25 })
    io.observe(v)
    return () => io.disconnect()
  }, [play, url])
  // nothing heavy in the chat (Alex, 15 Nov): a video with a still frame shows only that small picture and a play sign;
  // the video itself is fetched when it is tapped (unless videos are set to play by themselves)
  const [poster, setPoster] = useState(() => (file?.thumb ? picNow(thumbOf(file)) : ''))
  const [tapped, setTapped] = useState(false)
  useEffect(() => { if (!file?.thumb) return undefined; let alive = true; picLink(thumbOf(file)).then((u) => { if (alive) setPoster(u) }); return () => { alive = false } }, [file?.thumb])
  // a video with no still of its own: a quiet frame of it (half a second in, past a black start) under the same play sign,
  // with no player controls, so a long press opens the message's menu as on anything else (Alex, 21 Nov)
  /* As Telegram's (Alex, 21 Nov): in the chat a video plays by itself while in sight, muted and round again, no taller
     than 4:5, with only a small chip of the time left and a muted sign; a tap opens it full screen, whole, with its sound
     (the viewer, onOpen); a long press opens the message's menu. With Auto-Download off it waits for a tap as before. */
  if (onOpen && go) {
    return (
      <span className="vid-box vid-auto" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); onOpen() }} onDoubleClick={(e) => e.stopPropagation()}>
        {url
          ? <video ref={(el) => { ref.current = el; if (el) { el.muted = true; el.defaultMuted = true; el.setAttribute('muted', '') } }} className="pic-img ready" src={url} poster={poster || undefined}
            muted loop playsInline autoPlay preload="auto" tabIndex={-1}
            onTimeUpdate={(e) => { const v = e.currentTarget; if (Number.isFinite(v.duration)) setLeft(Math.max(0, v.duration - v.currentTime)) }}
            onLoadedMetadata={(e) => { const v = e.currentTarget; if (Number.isFinite(v.duration)) setLeft(v.duration) }} />
          : poster ? <img className="pic-img ready" src={poster} alt="" draggable={false} /> : <span className="pic-wait" />}
        <span className="vid-chip">{`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`}<i>{MUTED_I}</i></span>
      </span>
    )
  }
  if (!file?.thumb && go && !play && !tapped) {
    return (
      <span className="vid-box vid-poster" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setGo(true); setTapped(true) }}>
        {url ? <video className="pic-img ready vid-still" src={url} muted playsInline preload="metadata" tabIndex={-1} onLoadedMetadata={(e) => { try { const d = e.currentTarget.duration || 1; e.currentTarget.currentTime = stillAt ? d * stillAt : Math.min(0.5, d / 2) } catch { /* none */ } }} /> : <span className="pic-wait" />}
        <i className="vid-play">{I.play}</i>
        <small className="vid-size">{fmtBytes(file?.size)}</small>
      </span>
    )
  }
  if (file?.thumb && !play && !tapped) {
    return (
      <span className="vid-box vid-poster" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); if (onOpen) onOpen(); else { setGo(true); setTapped(true) } }}>
        {poster ? <img className="pic-img ready" src={poster} alt="" loading="lazy" decoding="async" draggable={false} /> : <span className="pic-wait" />}
        <i className="vid-play">{I.play}</i>
        <small className="vid-size">{fmtBytes(file?.size)}</small>
      </span>
    )
  }
  if (!go) return <button type="button" className="load-tap" onClick={(e) => { e.stopPropagation(); setGo(true) }}>{I.play}<span>Video · {fmtBytes(file?.size)}</span><small>Tap to load</small></button>
  // videos can play by themselves, silent and on a loop (Settings > Data and Storage)
  if (!url) return poster ? <span className="vid-box vid-poster"><img className="pic-img ready" src={poster} alt="" draggable={false} /><i className="vid-play spin" /></span> : <span className="pic-wait" />
  return (
    <span className="vid-box">
      <MiniPlayer vref={ref} src={poster || play || url.startsWith('blob:') ? url : `${url}#t=0.1`} poster={poster} autoPlay={tapped || play} muted={play} loop={play}
        onDouble={onCinema && ((at) => { document.querySelectorAll('.vid-box video').forEach((v) => v.pause()); onCinema({ kind: 'file', src: url, at }) })} />
    </span>
  )
}

/* a round video message (Alex, 12 Nov, from Telegram): it plays silent and on a loop while in sight; a tap plays it from
   the start with its sound, a ring going round, and another tap pauses */
// A round video message (Alex, 13 Dec 2026, B of the round video sample): small in the chat, one's own at the right. A tap
// grows it into the middle of the screen at full size and plays it with its sound; a tap anywhere else, or its end, makes
// it small again. Both ways with a small bounce. The big one is a copy laid over the page (the chat clips and masks its rows).
export function NoteTile({ file }) {
  const [url, setUrl] = useState(() => vidNow(file))
  const [big, setBig] = useState(null) // { l, t, w, from, on }
  const [p, setP] = useState(0)
  const [held, setHeld] = useState(false)
  const ref = useRef(null)
  const box = useRef(null)
  const bigRef = useRef(null)
  const shut = useRef(0)
  useEffect(() => { let alive = true; vidLink(file).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [file?.path])
  useEffect(() => {
    const v = ref.current
    if (!v || typeof IntersectionObserver === 'undefined') return undefined
    if (big) { v.pause(); return undefined }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause() }, { threshold: 0.4 })
    io.observe(v)
    return () => io.disconnect()
  }, [url, !!big])
  useEffect(() => () => clearTimeout(shut.current), [])
  // where the small one stands, as a move and a scale of the big one
  const fromOf = (l, t, w) => {
    const r = box.current?.getBoundingClientRect()
    if (!r || !r.width) return 'scale(.6)'
    return `translate(${r.left + r.width / 2 - (l + w / 2)}px, ${r.top + r.height / 2 - (t + w / 2)}px) scale(${r.width / w})`
  }
  const open = () => {
    const vv = window.visualViewport
    const W = vv?.width || window.innerWidth
    const H = vv?.height || window.innerHeight
    const w = Math.round(Math.min(240, W * 0.62))
    const l = Math.round((W - w) / 2)
    const t = Math.round((vv?.offsetTop || 0) + (H - w) / 2)
    clearTimeout(shut.current)
    setP(0); setHeld(false)
    flushSync(() => setBig({ l, t, w, from: fromOf(l, t, w), on: false })) // drawn now, so play() below is still inside the tap
    const v = bigRef.current
    if (v) { v.muted = false; try { v.currentTime = 0 } catch { /* not ready yet */ } v.play().catch(() => {}) }
    haptic(6)
    requestAnimationFrame(() => requestAnimationFrame(() => setBig((b) => (b ? { ...b, on: true } : b))))
  }
  const close = () => {
    setBig((b) => (b && b.on !== 'out' ? { ...b, from: fromOf(b.l, b.t, b.w), on: 'out' } : b))
    bigRef.current?.pause()
    clearTimeout(shut.current)
    shut.current = setTimeout(() => setBig(null), calm() ? 0 : 380)
  }
  useEffect(() => {
    if (!big) return undefined
    const key = (e) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [!!big])
  const tap = (e) => {
    e.stopPropagation()
    if (Date.now() - (window.roarHeldAt || 0) < 800) return // the finger lifting from a long press, which opened the menu
    if (!big && url) open()
  }
  const bigTap = (e) => {
    e.stopPropagation()
    const v = bigRef.current
    if (!v) return
    if (v.paused) { v.play().catch(() => {}); setHeld(false) } else { v.pause(); setHeld(true) }
  }
  const R = 49
  const C = 2 * Math.PI * R
  const d = file?.dur || 0
  return (
    <span ref={box} className={`note${big ? ' away' : ''}`} onClick={tap} role="button" aria-label="Video message">
      {url ? <video ref={ref} src={url} muted loop playsInline autoPlay preload="metadata" /> : <span className="pic-wait" />}
      <small className="note-dur"><svg className="note-mute" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l4 6M21 9l-4 6" /></svg>{Math.floor(d / 60)}:{String(d % 60).padStart(2, '0')}</small>
      {big && createPortal(
        <div className={`rvx${big.on === true ? ' on' : ''}${big.on === 'out' ? ' out' : ''}`} onClick={(e) => { e.stopPropagation(); close() }}>
          <span className="note rvx-note" style={{ left: big.l, top: big.t, width: big.w, '--rvx-from': big.from }} onClick={bigTap} role="button" aria-label="Video message">
            <video ref={bigRef} src={url} playsInline preload="auto" onEnded={close}
              onTimeUpdate={(e) => { const v = e.currentTarget; setP(v.currentTime / (v.duration && isFinite(v.duration) ? v.duration : d || 1)) }} />
            <svg className="note-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - p)} /></svg>
            {held && <span className="rvx-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg></span>}
          </span>
        </div>, document.body)}
    </span>
  )
}

/* a YouTube or Vimeo link in a message plays right there, from its picture */
export function videoLinkOf(text) {
  const m = (text || '').match(/https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?\S*?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})|https?:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d+)/)
  if (!m) return null
  // YouTube refuses a page that has no web address of its own (Error 153); the iPhone app's page is capacitor://localhost,
  // so there the player is framed through roarme.app/app/yt.html, which YouTube accepts (Alex, 5 Dec 2026: "as Telegram")
  const web = /^https?:$/.test(window.location.protocol)
  const relay = (q) => `${SITE_URL}app/yt.html?${q}`
  return m[1]
    ? { kind: 'YouTube', id: m[1], url: m[0], thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, src: web ? `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}` : relay(`y=${m[1]}`) }
    : { kind: 'Vimeo', thumb: '', src: web ? `https://player.vimeo.com/video/${m[2]}?autoplay=1` : relay(`v=${m[2]}`) }
}
// only the play sign in the middle; a tap opens it over the whole screen, the lights-off view (Alex, 5 Dec 2026: "nothing else")
export function LinkVideo({ link, onCinema }) {
  return (
    <span className="vid-box link-vid" onClick={(e) => e.stopPropagation()}>
      <button type="button" className="vid-poster" style={link.thumb ? { backgroundImage: `url(${link.thumb})` } : undefined} onClick={() => { if (Date.now() - (window.roarHeldAt || 0) < 800) return; onCinema?.(link.id ? { kind: 'yt', id: link.id, url: link.url, thumb: link.thumb } : { kind: 'embed', src: link.src }) }} aria-label={`Play on ${link.kind}`}><i>{I.play}</i></button>
    </span>
  )
}

/* a YouTube link full screen with RoarMe's own controls (Alex, 5 Dec 2026: "none of YouTube's things; a tap brings these",
   from Telegram's player): YouTube's player with its controls off, talked to through its postMessage API (directly on the
   web, through roarme.app/app/yt.html in the iPhone app). Nothing over it while it plays; a tap shows the bars: back, who
   and when, ⋯; 15 s back, play / pause, 15 s on; the title over the line with both times; Share, speed, full screen, the
   bin. YouTube's own pause and end screens and its start are covered by the video's picture. */
const YT_Q = 'autoplay=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&rel=0&playsinline=1&modestbranding=1&enablejsapi=1'
const SKIP_I = (fwd) => (
  <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={fwd ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M4.6 9.5A8 8 0 1 1 4 12.5" /><path d="M4.2 4.8v4.9h4.9" />
    <text x="12.2" y="15.6" textAnchor="middle" fontSize="7.4" fontWeight="700" fill="currentColor" stroke="none" fontFamily="system-ui, sans-serif" style={fwd ? { transform: 'scaleX(-1)', transformOrigin: '12.2px 12px' } : undefined}>15</text>
  </svg>
)
const FULL_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" /></svg>
const LINK_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></svg>
export function YtViewer({ item, onClose, onShow, onReply, onDelete }) {
  const fref = useRef(null)
  const wrap = useRef(null)
  const [bars, setBars] = useState(false)
  const [menu, setMenu] = useState(false)
  const [p, setP] = useState({ t: 0, d: 0, s: -1 }) // YouTube's playerState: -1 not started, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
  const [title, setTitle] = useState('')
  const [rate, setRate] = useState(1)
  const [shown, setShown] = useState(false) // the video has really begun: the cover may go
  const drag = useRef(false)
  const web = /^https?:$/.test(window.location.protocol)
  const src = web ? `https://www.youtube-nocookie.com/embed/${item.id}?${YT_Q}&origin=${encodeURIComponent(window.location.origin)}` : `${SITE_URL}app/yt.html?y=${item.id}&c=0`
  const post = (o) => { try { fref.current?.contentWindow?.postMessage(JSON.stringify({ ...o, id: 1, channel: 'widget' }), '*') } catch { /* gone */ } }
  const cmd = (func, args = []) => post({ event: 'command', func, args })
  useEffect(() => {
    let heard = false
    const on = (e) => {
      if (e.source !== fref.current?.contentWindow) return
      let d = e.data
      if (typeof d === 'string') { try { d = JSON.parse(d) } catch { return } }
      if (!d || typeof d !== 'object') return
      heard = true
      const info = d.info
      if (d.event === 'onStateChange' && typeof info === 'number') setP((v) => ({ ...v, s: info }))
      else if (info && typeof info === 'object') {
        setP((v) => ({ t: Number.isFinite(info.currentTime) ? info.currentTime : v.t, d: info.duration > 0 ? info.duration : v.d, s: typeof info.playerState === 'number' ? info.playerState : v.s }))
        if (info.videoData?.title) setTitle(info.videoData.title)
      }
    }
    window.addEventListener('message', on)
    // the player speaks only once it has been told someone listens; tell it until it answers
    const ask = setInterval(() => { if (heard) clearInterval(ask); else post({ event: 'listening' }) }, 400)
    return () => { window.removeEventListener('message', on); clearInterval(ask) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.s === 1 && p.t > 0.8) setShown(true) }, [p.s, p.t])
  useEffect(() => { if (p.s === 2 || p.s === 0) setBars(true) }, [p.s])
  // a player that did not start by itself (autoplay refused) shows its controls
  useEffect(() => { const k = setTimeout(() => setP((v) => { if (v.s !== 1 && v.s !== 3) setBars(true); return v }), 2500); return () => clearTimeout(k) }, [])
  // while it plays the bars go by themselves after a while; paused or ended they stay
  useEffect(() => {
    if (!bars || menu || p.s !== 1) return
    const k = setTimeout(() => setBars(false), 3500)
    return () => clearTimeout(k)
  }, [bars, menu, p.s, p.t > 0]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === ' ') { e.preventDefault(); toggle() } }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const playing = p.s === 1 || p.s === 3
  const toggle = () => { if (playing) cmd('pauseVideo'); else { if (p.s === 0) cmd('seekTo', [0, true]); cmd('playVideo') } }
  const seek = (t) => { const x = Math.max(0, Math.min(p.d || t, t)); cmd('seekTo', [x, true]); setP((v) => ({ ...v, t: x })) }
  const fromLine = (e) => { const r = e.currentTarget.getBoundingClientRect(); if (p.d) seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * p.d) }
  // a slide down or to the right closes it, as the other full-screen views
  const touch = useRef(null)
  const [off, setOff] = useState({ x: 0, y: 0 })
  const tStart = (e) => { const q = e.touches[0]; touch.current = { x: q.clientX, y: q.clientY } }
  const tMove = (e) => { if (!touch.current) return; const q = e.touches[0], dx = q.clientX - touch.current.x, dy = q.clientY - touch.current.y; if (dy > 0 && dy > Math.abs(dx)) setOff({ x: 0, y: dy }); else if (dx > 0 && dx > Math.abs(dy)) setOff({ x: dx, y: 0 }); else setOff({ x: 0, y: 0 }) }
  const tEnd = () => { if (!touch.current) return; touch.current = null; if (off.y > 110 || off.x > 110) { haptic(8); onClose() } else setOff({ x: 0, y: 0 }) }
  const far = Math.max(off.x, off.y)
  const when = item.at ? new Date(item.at) : null
  const whenText = when ? `${when.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: '2-digit' })} · ${when.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}` : ''
  const share = async () => {
    setMenu(false)
    try { if (navigator.share) { await navigator.share({ url: item.url }); return } } catch { return }
    try { await navigator.clipboard.writeText(item.url) } catch { /* none */ }
  }
  const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled)
  const full = () => { const el = wrap.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen?.(); else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el) }
  const covered = !shown || p.s === 2 || p.s === 0
  return (
    <div ref={wrap} className={`viewer v2 ytv${bars ? '' : ' bare'}`} style={far ? { background: `rgba(0,0,0,${Math.max(0.3, 1 - far / 400)})` } : undefined}
      onTouchStart={tStart} onTouchMove={tMove} onTouchEnd={tEnd} onTouchCancel={tEnd}>
      <div className="ytv-box" style={far ? { transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px)) scale(${Math.max(0.8, 1 - far / 1200)})` } : undefined}>
        <iframe ref={fref} src={src} title={title || 'Video'} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" />
        <span className={`ytv-cover${covered ? ' on' : ''}`} style={{ backgroundImage: `url(https://i.ytimg.com/vi/${item.id}/hq720.jpg), url(${item.thumb})` }} aria-hidden="true" />
      </div>
      {/* every touch lands here, never on YouTube's player, so none of its own things come up */}
      <div className="ytv-tap" onClick={() => { if (menu) { setMenu(false); return } setBars((b) => !b) }} />
      {(p.s === 3 || p.s === -1) && <span className="ytv-spin" aria-hidden="true" />}
      <button type="button" className="ytv-skip back" onClick={() => seek(p.t - 15)} aria-label="Back 15 seconds">{SKIP_I(false)}</button>
      <button type="button" className="vw-pp" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? I.pause : I.play}</button>
      <button type="button" className="ytv-skip fwd" onClick={() => seek(p.t + 15)} aria-label="Forward 15 seconds">{SKIP_I(true)}</button>
      <div className="vw-seek ytv-seek">
        {title && <b className="ytv-title">{title}</b>}
        <span className="ytv-row">
          <small>{mmssOf(p.t)}</small>
          <span className="vw-line" role="slider" aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(p.d)} aria-valuenow={Math.round(p.t)}
            onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); fromLine(e) }}
            onPointerMove={(e) => { if (drag.current) fromLine(e) }}
            onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}>
            <i style={{ width: `${p.d ? Math.min(100, (p.t / p.d) * 100) : 0}%` }} />
          </span>
          <small>{mmssOf(p.d)}</small>
        </span>
      </div>
      <div className="vw-top">
        <button type="button" className="round" onClick={onClose} aria-label="Back">{I.left}</button>
        <div className="vw-title">{item.who && <b>{item.who}</b>}{whenText && <small>{whenText}</small>}</div>
        <span className="vw-more">
          <button type="button" className={`round${menu ? ' on' : ''}`} onClick={() => setMenu((m) => !m)} aria-label="More">{I.more}</button>
          {menu && (
            <div className="vw-menu">
              {onShow && item.m && <button type="button" onClick={() => { setMenu(false); onShow(item.m) }}>{SHOW_I}<span>Show in Chat</span></button>}
              <button type="button" onClick={async () => { setMenu(false); try { await navigator.clipboard.writeText(item.url) } catch { /* none */ } }}>{LINK_I}<span>Copy Link</span></button>
              <button type="button" onClick={() => { setMenu(false); window.open(item.url, '_blank', 'noopener') }}>{I.forward}<span>Open in YouTube</span></button>
              {onReply && item.m && <button type="button" onClick={() => { setMenu(false); onReply(item.m) }}>{I.reply}<span>Reply</span></button>}
              {onDelete && item.m && <button type="button" className="danger" onClick={() => { setMenu(false); onDelete(item.m) }}>{I.trash}<span>Delete</span></button>}
            </div>
          )}
        </span>
      </div>
      <div className="vw-foot">
        <button type="button" className="round" onClick={share} aria-label="Share" title="Share">{I.forward}</button>
        <span className="vw-vtools">
          <button type="button" className="vw-rate" onClick={() => { const r = { 1: 1.5, 1.5: 2, 2: 0.5, 0.5: 1 }[rate] || 1; setRate(r); cmd('setPlaybackRate', [r]) }} aria-label={`Speed ${rate}x`} title="Speed">{rate}x</button>
          {canFull && <button type="button" onClick={full} aria-label="Full Screen" title="Full Screen">{FULL_I}</button>}
        </span>
        {onDelete && item.m ? <button type="button" className="round vw-bin" onClick={() => onDelete(item.m)} aria-label="Delete" title="Delete">{I.trash}</button> : <span />}
      </div>
    </div>
  )
}

/* lights off: the video alone on black over the whole screen; Esc, the × or a click on the black closes it */
export function Cinema({ item, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  // a slide down or to the right closes it, as every window (Alex, 21 Nov: "swipe down or right does not get me out");
  // a touch near the foot is left to the video's own line
  const touch = useRef(null)
  const [off, setOff] = useState({ x: 0, y: 0 })
  const tStart = (e) => { const p = e.touches[0]; touch.current = p.clientY > window.innerHeight - 120 ? null : { x: p.clientX, y: p.clientY } }
  const tMove = (e) => {
    if (!touch.current) return
    const p = e.touches[0], dx = p.clientX - touch.current.x, dy = p.clientY - touch.current.y
    if (dy > 0 && dy > Math.abs(dx)) setOff({ x: 0, y: dy }); else if (dx > 0 && dx > Math.abs(dy)) setOff({ x: dx, y: 0 }); else setOff({ x: 0, y: 0 })
  }
  const tEnd = () => { if (!touch.current) return; touch.current = null; if (off.y > 110 || off.x > 110) { haptic(8); onClose() } else setOff({ x: 0, y: 0 }) }
  const far = Math.max(off.x, off.y)
  return (
    <div className="cinema" style={far ? { background: `rgba(0,0,0,${Math.max(0.3, 1 - far / 400)})` } : undefined} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      onTouchStart={tStart} onTouchMove={tMove} onTouchEnd={tEnd} onTouchCancel={tEnd}>
      {item.kind === 'file'
        ? <span className="cinema-vid" style={far ? { transform: `translate(${off.x}px, ${off.y}px) scale(${Math.max(0.8, 1 - far / 1200)})`, transition: 'none' } : undefined}><MiniPlayer src={item.src} autoPlay at={item.at} onDouble={onClose} /></span>
        : <iframe src={item.src} title="Video" referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />}
      <button type="button" className="cinema-x" onClick={onClose} aria-label="Lights on" title="Lights on (Esc)">{I.x}</button>
    </div>
  )
}

/* ---------- your own folders (kept on this device) ---------- */
export function FoldersModal({ folders, rooms, titleOf, startNew, onSave, onClose }) {
  const [list, setList] = useState(() => (startNew ? [...folders, { id: crypto.randomUUID(), name: '', rooms: [] }] : folders.map((f) => ({ ...f }))))
  const set = (id, patch) => setList((l) => l.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  return (
    <Modal title="Your folders" onClose={onClose} foot={<><button type="button" className="btn" onClick={() => setList((l) => [...l, { id: crypto.randomUUID(), name: '', rooms: [] }])}>{I.plus} Add folder</button><button type="button" className="btn btn-main" onClick={() => onSave(list.filter((f) => f.name.trim()).map((f) => ({ ...f, name: f.name.trim() })))}>Save</button></>}>
      {!list.length && <p className="muted">No folders yet. Add one, give it a name and pick its chats.</p>}
      {list.map((f) => (
        <div key={f.id} className="folder-edit">
          <div className="folder-edit-head">
            <input className="input" value={f.name} onChange={(e) => set(f.id, { name: e.target.value })} placeholder="Folder name" autoFocus={!f.name} />
            <button type="button" className="round danger" onClick={() => setList((l) => l.filter((x) => x.id !== f.id))} aria-label="Remove folder" title="Remove folder">{I.trash}</button>
          </div>
          <div className="chips">
            {rooms.map((r) => {
              const on = f.rooms.includes(r.room_id)
              return <button key={r.room_id} type="button" className={`chip${on ? ' on' : ' off'}`} onClick={() => set(f.id, { rooms: on ? f.rooms.filter((x) => x !== r.room_id) : [...f.rooms, r.room_id] })}>{titleOf(r)}</button>
            })}
          </div>
        </div>
      ))}
    </Modal>
  )
}

/* ---------- photos, videos and files of one chat ---------- */
export function SharedMedia({ roomId, onOpen, onClose }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    supabase.from('roar_messages').select('id, kind, file, created_at').eq('room_id', roomId).in('kind', ['image', 'file', 'voice']).is('deleted_at', null).order('created_at', { ascending: false }).limit(300)
      .then(({ data, error }) => { if (error) setErr(errText(error)); setList(data || []) })
  }, [roomId])
  const media = (list || []).filter((m) => m.kind === 'image' || /^video\//.test(m.file?.type || ''))
  const docs = (list || []).filter((m) => !media.includes(m))
  return (
    <Modal title="Photos, videos & files" onClose={onClose} wide>
      {err && <p className="auth-err">{err}</p>}
      {list && !list.length && <p className="muted">Nothing shared in this chat yet.</p>}
      {media.length > 0 && <div className="media-grid">{media.map((m, n) => <MediaThumb key={m.id} m={m} onClick={() => onOpen(media, n)} />)}</div>}
      {docs.length > 0 && (
        <div className="people">
          {docs.map((m) => (
            <button key={m.id} type="button" className="person" onClick={async () => { const u = await fileLink(m.file); if (u) window.open(u, '_blank', 'noopener') }}>
              <span className="file-ico">{I.file}</span>
              <span className="person-text"><b>{m.kind === 'voice' ? 'Voice message' : m.file?.name}</b><small>{fmtBytes(m.file?.size)} · {new Date(m.created_at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })} {timeOf(m.created_at)}</small></span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
function MediaThumb({ m, onClick }) {
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  useEffect(() => { if (!seen) return undefined; let alive = true; picLink(thumbOf(m.file)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [m.file?.path, seen])
  return (
    <button ref={ref} type="button" className="media-thumb" onClick={onClick}>
      {url && (/^video\//.test(m.file?.type || '') ? <video src={url} muted preload="metadata" /> : <img src={url} alt="" loading="lazy" decoding="async" />)}
      {/^video\//.test(m.file?.type || '') && <i className="attach-play">{I.play}</i>}
    </button>
  )
}

/* the chat wallpapers as small tiles to pick from */
/* in Halo the built-in washes wear its own palette (Alex, 12 Nov): Night, Ocean, Dusk, Forest and Ember are drawn in
   Navy, Blue, Lilac, Pink and Rose by themes-halo.css and named so here */
const HALO_WALLS = { night: 'Navy', ocean: 'Blue', dusk: 'Lilac', forest: 'Pink', ember: 'Rose' }
// Pattern and Grid are not offered in Halo (Alex, 12 Nov); nor, since 18 Nov ("take the similar colours out"), the
// blends that look like another one: Blue and Lilac (as Navy), Rose, Twilight and Candy (as Pink). Whoever wears one of
// them keeps it and still sees its tile.
const HALO_HIDE = ['dots', 'grid', 'ocean', 'dusk', 'ember', 'halo-twilight', 'halo-candy']
// Halo's own orange as a wallpaper too (Alex, 12 Nov), before the other colours; drawn by themes-halo.css, plain elsewhere
// three more blends of the palette (Alex, 12 Nov) go after its colours
const HALO_MORE = [{ key: 'halo-sunset', name: 'Sunset', path: null }, { key: 'halo-twilight', name: 'Twilight', path: null }, { key: 'halo-candy', name: 'Candy', path: null }, { key: 'halo-sky', name: 'Sky', path: null }]
// plain white, right after Plain (Alex, 18 Nov); black by Night, where white would blind
const WHITE = { key: 'white', name: 'White', path: null }
const withOrange = (walls) => {
  if (!walls.some((w) => w.key === 'white')) { const s = walls.findIndex((w) => w.key === 'soft'); walls = [...walls.slice(0, s + 1), WHITE, ...walls.slice(s + 1)] }
  const i = walls.findIndex((w) => HALO_WALLS[w.key])
  const o = { key: 'halo-orange', name: 'Orange', path: null }
  if (i < 0) return [...walls, o, ...HALO_MORE]
  let j = i
  while (j < walls.length && HALO_WALLS[walls[j].key]) j += 1
  return [...walls.slice(0, i), o, ...walls.slice(i, j), ...HALO_MORE, ...walls.slice(j)]
}
// strength / onStrength: the App background keeps a strength of its own (prefs.appWallStrength; Alex, 13 Nov)
export function WallTiles({ value, onPick, toast, strength: own, onStrength }) {
  const prefsNow = usePrefs()
  const halo = haloish(prefsNow.theme)
  const strength = Math.min(100, Math.max(10, Number(own ?? prefsNow.wallStrength) || 100))
  const walls = useWalls()
  const color = ownColor(value)
  const photo = ownPhoto(value)
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  // one's own photo (Alex, 8 Nov): made lighter, kept in one's own folder of roar-avatars, chosen at once at full strength
  const upload = async (f) => {
    if (!f) return
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast?.('Pick a JPEG, PNG or WebP photo'); return }
    setBusy(true)
    try {
      const file = await shrinkImage(f, 2400, 0.86)
      const { data: { user } } = await supabase.auth.getUser()
      const path = `${user.id}/wall-${Date.now()}.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`
      const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: file.type })
      if (up.error) throw up.error
      onPick(photoValue(supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl, photo?.opacity ?? 1))
    } catch (e) { toast?.(errText(e)) }
    setBusy(false)
  }
  return (
    <>
      <div className="walls">
        {(halo ? withOrange(walls) : walls).filter(({ key: k }) => !halo || k === value || !HALO_HIDE.includes(k)).map(({ key: k, name: l, path }) => (
          <button key={k} type="button" className={`wall-tile${value === k ? ' on' : ''}${path ? ' img' : ''}`} data-bg={k} style={path ? { backgroundImage: `url("${wallUrl(path)}")` } : undefined} onClick={() => onPick(k)}>
            <i className="wall-b">Hi!</i><i className="wall-b mine">Hello 👋</i><small>{(halo && HALO_WALLS[k]) || l}</small>
          </button>
        ))}
        {/* any colour: the tile itself opens the colour picker */}
        <button type="button" className={`wall-tile wall-own${color ? ' on' : ''}`} style={color ? { background: color } : undefined} onClick={() => setPicking(true)}>
          {!color && <span className="wall-own-ico">{I.brush}</span>}
          <small>Colour</small>
        </button>
        <button type="button" className={`wall-tile wall-own${photo ? ' on img' : ''}`} style={photo ? { backgroundImage: `url("${photo.url}")` } : undefined} onClick={() => pickPhoto(fileRef)} disabled={busy}>
          {!photo && <span className="wall-own-ico">{busy ? '…' : I.image}</span>}
          <small>{busy ? 'Uploading…' : photo ? 'Change Photo' : 'Your Photo'}</small>
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {picking && <ColorPick title="Wallpaper Colour" value={color ? color.toUpperCase() : '#BFE6FA'} onSet={(h) => onPick(`color:${h.toLowerCase()}`)} onClose={() => setPicking(false)} />}
      {/* one strength for every wallpaper (Alex, 12 Nov): a photo of one's own keeps it in its value, the rest in prefs */}
      {(photo || (value && value !== 'soft')) && (
        <div className="wall-op">
          <span className="set-text">Wallpaper Strength<small>{`${photo ? Math.round(photo.opacity * 100) : strength}%`}</small><small>Lower lets the theme's own colour through</small></span>
          {photo
            ? <Slide min={10} max={100} step={1} value={Math.round(photo.opacity * 100)} onChange={(n) => onPick(photoValue(photo.url, n / 100))} aria-label="Wallpaper Strength" />
            : <Slide min={10} max={100} step={1} value={strength} onChange={(n) => (onStrength ? onStrength(n) : setPrefs({ wallStrength: n }))} aria-label="Wallpaper Strength" />}
        </div>
      )}
    </>
  )
}
