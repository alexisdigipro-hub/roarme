import { useCallback, useEffect, useRef, useState } from 'react'
import { OnTop, I } from './ui.jsx'
import { haptic, supabase } from './lib.js'
import { fetchRoary, ROARY_SECS } from './roary.jsx'

/* The camera of a Roary: full screen on a phone, a tall card on a computer. A tap takes a photo, a hold records (15
   seconds at most); then X takes another and Send sends it. */
const FLIP = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.500-4L4 8.500M4 4v4.500h4.500M4 13a8 8 0 0 0 14.500 4l1.500-1.500M20 20v-4.500h-4.500" /></svg>
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
const stop = (s) => s?.getTracks().forEach((t) => t.stop())
// the camera asked for by name first (an iPhone may answer a mere wish with the other one), then whichever there is
const see = async (facing) => {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } }
  try { return await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: facing }, ...size } }) }
  catch (e) { if (e?.name === 'NotAllowedError') throw e; return navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, ...size } }) }
}

export function RoaryCam({ onClose, onSend }) {
  const [cam, setCam] = useState(null)
  const [facing, setFacing] = useState('user')
  const [err, setErr] = useState('')
  const [rec, setRec] = useState(false)
  const [shot, setShot] = useState(null) // { blob, video, flip, url }
  const vid = useRef(null), stage = useRef(null), live = useRef(null), mic = useRef(null), press = useRef(null), dead = useRef(false)
  const start = useCallback(async (f) => {
    try {
      stop(live.current)
      window.dispatchEvent(new CustomEvent('roarme-play', { detail: null }))
      const s = await see(f)
      if (dead.current) { stop(s); return }
      live.current = s
      // the sound has its own line, so turning the camera never touches it; no microphone: a video with no sound
      if (!mic.current?.active) {
        const a = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(() => null)
        if (dead.current) { stop(a); stop(s); return }
        mic.current = a
      }
      setFacing(s.getVideoTracks()[0]?.getSettings?.().facingMode === 'environment' ? 'environment' : f)
      setCam(s); setErr('')
    } catch { if (!dead.current) setErr('The camera is not allowed. Allow the camera to send a Roary.') }
  }, [])
  useEffect(() => { dead.current = false; start('user'); return () => { dead.current = true; clearTimeout(press.current?.t); clearTimeout(press.current?.max); stop(live.current); stop(mic.current) } }, [start])
  useEffect(() => { const v = vid.current; if (v && cam && !shot) { v.srcObject = cam; v.play().catch(() => {}) } }, [cam, shot])
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url) }, [shot])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  const keep = (blob, video, flip) => { if (!dead.current && blob?.size) setShot({ blob, video, flip, url: URL.createObjectURL(blob) }) }
  // the photo is what the screen shows: the same cut, the front camera as a mirror
  const photo = () => {
    const v = vid.current, box = stage.current
    if (!v?.videoWidth || !box) return
    haptic(12)
    const want = box.clientWidth / box.clientHeight, has = v.videoWidth / v.videoHeight
    const w = has > want ? v.videoHeight * want : v.videoWidth, h = has > want ? v.videoHeight : v.videoWidth / want
    const k = Math.min(1, 1920 / Math.max(w, h)), c = document.createElement('canvas')
    c.width = Math.round(w * k); c.height = Math.round(h * k)
    const g = c.getContext('2d')
    if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1) }
    g.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height)
    c.toBlob((b) => keep(b, false, false), 'image/jpeg', 0.88)
  }
  const film = () => {
    const p = press.current
    if (!p || !live.current || typeof MediaRecorder === 'undefined') return
    const type = TYPES.find((t) => MediaRecorder.isTypeSupported?.(t)) || '', parts = [], flip = facing === 'user'
    try { p.mr = new MediaRecorder(new MediaStream([...live.current.getVideoTracks(), ...(mic.current?.getAudioTracks() || [])]), { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 4000000 }) } catch { return }
    p.mr.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    p.mr.onstop = () => { setRec(false); keep(new Blob(parts, { type: (p.mr.mimeType || type || 'video/mp4').split(';')[0] }), true, flip) }
    p.mr.start(250)
    haptic(12); setRec(true)
    p.max = setTimeout(() => lift(), ROARY_SECS * 1000)
  }
  const down = (e) => {
    if (e.button || !cam || press.current) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ }
    press.current = { t: setTimeout(film, 280) }
  }
  const lift = (gone) => {
    const p = press.current
    if (!p) return
    press.current = null
    clearTimeout(p.t); clearTimeout(p.max)
    if (p.mr) { if (p.mr.state !== 'inactive') p.mr.stop() } else if (gone !== true) photo()
  }
  const again = () => { setShot(null); if (!live.current?.active) start(facing) }
  return (
    <OnTop>
      <div className="ry-full ry-cam" role="dialog" aria-modal="true" aria-label="Roary">
        <div className="ry-stage" ref={stage}>
          {!shot && <video ref={vid} className={facing === 'user' ? 'flip' : ''} muted playsInline autoPlay />}
          {shot && (shot.video ? <video className={shot.flip ? 'flip' : ''} src={shot.url} playsInline autoPlay loop /> : <img src={shot.url} alt="" />)}
          {err && <p className="ry-err">{err}</p>}
          <button type="button" className="ry-x" onClick={shot ? again : onClose} aria-label={shot ? 'Take Another' : 'Close'}>{I.x}</button>
        </div>
        <div className="ry-foot">
          {shot ? (
            <><span className="ry-say">Opens once for 15 sec</span><button type="button" className="ry-send" onClick={() => { haptic(12); onSend({ blob: shot.blob, video: shot.video, flip: shot.flip }) }}>Send</button></>
          ) : (
            <>
              <span className="ry-say">{rec ? 'Recording…' : 'Tap for photo, hold for video'}</span>
              <button type="button" className={`ry-shut${rec ? ' on' : ''}`} disabled={!cam} aria-label="Take a photo" onPointerDown={down} onPointerUp={() => lift()} onPointerCancel={() => lift(true)} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) photo() }}>
                <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1" /></svg><i />
              </button>
              <button type="button" className="ry-flip" disabled={!cam || rec} onClick={() => start(facing === 'user' ? 'environment' : 'user')} aria-label="Turn the camera">{FLIP}</button>
            </>
          )}
        </div>
      </div>
    </OnTop>
  )
}

/* The open one: it grows from its message, stays 15 seconds with a line running out round it and the last three counted,
   and closes by itself. Inside the iPhone app the phone itself shows it (mobile/ios-app/RoarShield.swift): a screenshot or a
   screen recording comes out black, and is told to both with a line in the chat. Going away closes it. */
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob) })
const shield = () => { const C = window.Capacitor; return C?.isNativePlatform?.() && C.nativePromise && C.isPluginAvailable?.('RoarShield') ? C : null }
const WHY = { seen: 'It was opened, so it is gone.', opened: 'You have opened this Roary.', gone: 'This Roary is gone.', wait: 'Still on its way. Try again in a moment.', no: 'This Roary is not for you.' }

export function RoaryView({ m, from, onClose, onSay }) {
  const [it, setIt] = useState(null) // { url, video, flip }
  const [left, setLeft] = useState(ROARY_SECS)
  const [fit, setFit] = useState('cover')
  const [out, setOut] = useState(false)
  const end = useRef(onClose), say = useRef(onSay), began = useRef(false)
  end.current = onClose; say.current = onSay
  useEffect(() => {
    let on = true, url = ''
    ;(async () => {
      const C = shield()
      try {
        const got = await fetchRoary(m.id)
        if (!on) return
        if (got.why) { say.current(WHY[got.why] || WHY.gone); end.current(); return }
        const seen = () => supabase.rpc('roar_roary_seen', { msg: m.id }).then(() => {}, () => {})
        if (C && !/webm/.test(got.blob.type)) {
          const data = await b64(got.blob)
          await seen()
          if (!on) return
          C.nativePromise('RoarShield', 'shot', {}).then((r) => { if (r?.what) supabase.rpc('roar_roary_shot', { msg: m.id, rec: r.what === 'rec' }).then(() => {}, () => {}) }).catch(() => {})
          await C.nativePromise('RoarShield', 'show', { data, video: !!got.video, flip: !!got.flip, secs: ROARY_SECS })
          if (on) end.current()
          return
        }
        url = URL.createObjectURL(got.blob)
        setIt({ url, video: got.video, flip: got.flip, seen })
      } catch { if (on) { say.current('It did not open. Check the connection and try again.'); end.current() } }
    })()
    return () => { on = false; if (url) URL.revokeObjectURL(url) }
  }, [m.id])
  const shut = useCallback(() => setOut(true), [])
  useEffect(() => { if (!out) return undefined; const t = setTimeout(() => end.current(), 220); return () => clearTimeout(t) }, [out])
  const [t0, setT0] = useState(0)
  const ready = (w, h) => {
    if (began.current) return
    began.current = true
    const r = (w / h) / (window.innerWidth / window.innerHeight)
    setFit(window.innerWidth < 761 && Math.abs(Math.log(r)) < 0.4 ? 'cover' : 'contain')
    it.seen(); setT0(Date.now())
  }
  useEffect(() => {
    if (!t0) return undefined
    const id = setInterval(() => { const l = ROARY_SECS - (Date.now() - t0) / 1000; setLeft(l); if (l <= 0) { clearInterval(id); shut() } }, 100)
    const away = () => { if (document.hidden) shut() }
    document.addEventListener('visibilitychange', away)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', away) }
  }, [t0, shut])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [shut])
  const at = from ? { '--ry-x': `${from.left + from.width / 2}px`, '--ry-y': `${from.top + from.height / 2}px` } : undefined
  const n = Math.ceil(left)
  return (
    <OnTop>
      <div className={`ry-full ry-view${t0 ? ' on' : ''}${out ? ' out' : ''}`} style={at} role="dialog" aria-modal="true" aria-label="Roary" onContextMenu={(e) => e.preventDefault()}>
        {!t0 && <span className="ry-wait" aria-label="Opening…" />}
        {it && (it.video
          ? <video className={it.flip ? 'flip' : ''} style={{ objectFit: fit }} src={it.url} playsInline loop autoPlay disablePictureInPicture controlsList="nodownload" ref={(v) => { if (v && !v.dataset.go) { v.dataset.go = '1'; v.play().catch(() => { v.muted = true; v.play().catch(() => {}) }) } }} onLoadedData={(e) => ready(e.currentTarget.videoWidth, e.currentTarget.videoHeight)} />
          : <img style={{ objectFit: fit }} src={it.url} alt="" draggable="false" onLoad={(e) => ready(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} />)}
        {!!t0 && <svg className="ry-rim" aria-hidden="true"><rect className="ry-rim-b" /><rect className="ry-rim-l" pathLength="1" style={{ animationDuration: `${ROARY_SECS}s` }} /></svg>}
        {!!t0 && n <= 3 && n > 0 && <b key={n} className="ry-count" aria-hidden="true">{n}</b>}
        <button type="button" className="ry-x" onClick={shut} aria-label="Close">{I.x}</button>
      </div>
    </OnTop>
  )
}
