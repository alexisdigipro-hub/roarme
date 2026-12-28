/* One's own video or GIF as a photo (Alex, 28 Dec 2026): placed in the same round frame as a photo, a video cut to six
   seconds at most, square and with no sound. Fetched when one is picked (CropModal, ui.jsx). Gives onDone(still, motion). */
import { useEffect, useRef, useState } from 'react'
import { CROP_FRAME, CropModal, CropZoom, Modal, useCropBox } from './ui.jsx'
import { LIVE_GIF_MB, LIVE_MAX } from './livePic.jsx'
import { Trim } from './trim.jsx'
import { canEditVideo, exportEdited } from './videoEdit.js'
import { prepareVideo } from './videoCompress.js'

const OUT = 480

export default function LivePick({ file, title, onDone, onClose }) {
  const gif = /gif$/i.test(file.type || file.name)
  const [url, setUrl] = useState('')
  const [size, setSize] = useState([0, 0])
  const [dur, setDur] = useState(0)
  const [trim, setTrim] = useState(null)
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(null) // 0 to 1 while it is made
  const [err, setErr] = useState('')
  const el = useRef(null)
  const stop = useRef(false)
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u) }, [file])
  useEffect(() => { stop.current = false; return () => { stop.current = true } }, [])
  const box = useCropBox(size[0], size[1])
  const { pos, dw, dh } = box
  // round and round inside the part that is kept
  useEffect(() => {
    if (gif || !trim || busy !== null) return undefined
    const v = el.current
    v.play?.().catch(() => {})
    let raf = 0
    const step = () => {
      if (v.currentTime >= trim[1] - 0.03 || v.currentTime < trim[0] - 0.1 || v.ended) { v.currentTime = trim[0]; v.play?.().catch(() => {}) }
      setAt(v.currentTime)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); v.pause() }
  }, [gif, trim, busy])
  // a GIF too heavy for everyone who will see it: it stays a photo
  if (gif && file.size > LIVE_GIF_MB * 1048576) return <CropModal file={file} title={title} onDone={onDone} onClose={onClose} moves note={`This GIF is over ${LIVE_GIF_MB} MB, so it stays still.`} />

  const saveGif = () => {
    const c = document.createElement('canvas'), r = 400 / CROP_FRAME
    c.width = 400; c.height = 400
    const g = c.getContext('2d')
    g.fillStyle = '#111'; g.fillRect(0, 0, 400, 400)
    g.drawImage(el.current, 200 + pos.x * r - (dw * r) / 2, 200 + pos.y * r - (dh * r) / 2, dw * r, dh * r)
    const place = (d, x) => (d - CROP_FRAME > 0.5 ? (((d - CROP_FRAME) / 2 - x) / (d - CROP_FRAME)) * 100 : 50)
    const crop = [(dw / CROP_FRAME) * 100, (dh / CROP_FRAME) * 100, place(dw, pos.x), place(dh, pos.y)]
    c.toBlob((b) => b && onDone(new File([b], 'photo.jpg', { type: 'image/jpeg' }), { k: 'gif', file, crop }), 'image/jpeg', 0.9)
  }
  const saveVideo = async () => {
    const h = prepareVideo(file) // inside the tap, before anything waits (Safari)
    setErr(''); setBusy(0)
    const w = CROP_FRAME / dw, t = CROP_FRAME / dh
    const crop = { x: 0.5 - w / 2 - pos.x / dw, y: 0.5 - t / 2 - pos.y / dh, w, h: t }
    const long = Math.max(size[0], size[1])
    const nf = await exportEdited(h, { steps: [{ t: 'crop', rot: 0, flip: false, deg: 0, crop }], trim }, {
      gif: true, from: Math.min(1920, Math.ceil(long * Math.min(1, OUT / (size[0] * w)))),
      stopped: () => stop.current, onProgress: (p) => { if (!stop.current) setBusy(p) },
    })
    if (stop.current) return
    setBusy(null)
    if (!nf?.poster) { setErr('This video did not work here. Try another one.'); return }
    onDone(nf.poster, { k: /webm/.test(nf.type) ? 'webm' : 'mp4', file: nf })
  }
  const ready = size[0] > 0 && (gif || !!trim)
  return (
    <Modal title={title} onClose={onClose} foot={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn btn-main" onClick={gif ? saveGif : saveVideo} disabled={!ready || busy !== null}>{busy !== null ? `${Math.round(busy * 100)}%` : 'Save'}</button></>}>
      <div className="crop">
        <div className="crop-frame" {...(busy === null ? box.grab : { style: box.grab.style })}>
          {url && (gif
            ? <img ref={el} src={url} alt="" draggable={false} style={box.inner} onLoad={(e) => setSize([e.target.naturalWidth, e.target.naturalHeight])} />
            : <video ref={(v) => { el.current = v; if (v) { v.muted = true; v.defaultMuted = true; v.setAttribute('muted', '') } }} src={url} muted playsInline preload="auto" style={box.inner} onError={() => setErr('This video cannot be opened here.')}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget
                if (!v.videoWidth || !Number.isFinite(v.duration) || v.duration < 0.4 || !canEditVideo()) { setErr('This video cannot be opened here.'); return }
                setSize([v.videoWidth, v.videoHeight]); setDur(v.duration); setTrim([0, Math.min(LIVE_MAX, v.duration)])
              }} />)}
          <span className="crop-ring" />
        </div>
        {trim && <div className="lvp-trim"><Trim url={url} dur={dur} trim={trim} max={LIVE_MAX} at={at} onSeek={(t) => { el.current.currentTime = t }} onChange={(t) => { if (busy === null) setTrim(t) }} /></div>}
        <CropZoom {...box} />
        {err ? <p className="auth-err">{err}</p> : <small className="muted">{gif ? 'Drag to place it, slide or scroll to zoom' : `Up to ${LIVE_MAX} seconds, with no sound`}</small>}
      </div>
    </Modal>
  )
}
