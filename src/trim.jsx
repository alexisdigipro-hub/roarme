import { useEffect, useRef, useState } from 'react'
import { libFrames } from './camera.js'
import { grabFrame } from './videoEdit.js'

const mmss = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`
const tick = () => { try { navigator.vibrate?.(4) } catch { /* none */ } }

/* Trim (Alex, 21 Nov): a strip of frames from the video, a handle at each end to keep only the part between them, the
   part's length over it, and a line where the video is; a tap on the strip goes there. max (a GIF): the part is never
   longer, a handle that would make it so brings the other along, and the part itself is dragged whole. */
export function Trim({ url, lib, dur, trim, max = 0, at, onChange, onSeek }) {
  const [thumbs, setThumbs] = useState([])
  const strip = useRef(null)
  const drag = useRef(null)
  const grip = useRef(0)
  const N = 9
  const [asked, setAsked] = useState(!lib) // a library video's stills come from the phone at once, no need to play it
  useEffect(() => {
    if (!lib) return undefined
    let alive = true
    setThumbs([]); setAsked(false)
    libFrames(lib, { count: N, max: 240 }).then((r) => { if (!alive) return; if (r) setThumbs(r.frames); else setAsked(true) })
    return () => { alive = false }
  }, [lib])
  useEffect(() => {
    if (!asked || !url || !dur) return undefined
    let alive = true
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url
    const out = []
    const next = (i) => {
      if (!alive || i >= N) return
      const go = () => { v.removeEventListener('seeked', go); const c = grabFrame(v, 140); if (c) out[i] = c.toDataURL('image/jpeg', 0.6); if (alive) setThumbs([...out]); next(i + 1) }
      v.addEventListener('seeked', go)
      v.currentTime = Math.min(dur - 0.05, ((i + 0.5) / N) * dur)
    }
    v.addEventListener('loadeddata', () => next(0), { once: true })
    return () => { alive = false; v.removeAttribute('src'); v.load() }
  }, [asked, url, dur])
  const a = trim ? trim[0] : 0, b = trim ? trim[1] : dur
  const frac = (e) => { const r = strip.current.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * dur }
  const down = (e) => {
    const h = e.target.dataset.h
    const t0 = frac(e)
    drag.current = h || (max && t0 > a && t0 < b ? 'box' : 'seek')
    grip.current = t0 - a
    e.currentTarget.setPointerCapture(e.pointerId)
    if (drag.current === 'seek') onSeek(Math.min(b, Math.max(a, t0)))
  }
  const move = (e) => {
    const h = drag.current
    if (!h) return
    const t = frac(e), min = Math.min(0.5, dur)
    if (h === 'a') { const na = Math.min(b - min, Math.max(0, t)); onChange([na, max ? Math.min(b, na + max) : b]); onSeek(na) }
    else if (h === 'b') { const nb = Math.max(a + min, Math.min(dur, t)); onChange([max ? Math.max(a, nb - max) : a, nb]); onSeek(nb) }
    else if (h === 'box') { const na = Math.min(dur - (b - a), Math.max(0, t - grip.current)); onChange([na, na + b - a]); onSeek(na) }
    else onSeek(Math.min(b, Math.max(a, t)))
  }
  const up = () => { if (drag.current && drag.current !== 'seek') tick(); drag.current = null }
  return (
    <div className="phx-trim">
      <div className="phx-trim-strip" ref={strip} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="phx-trim-frames">{Array.from({ length: N }, (_, i) => <span key={i} style={thumbs[i] ? { backgroundImage: `url(${thumbs[i]})` } : undefined} />)}</div>
        <i className="phx-trim-dim l" style={{ width: `${(a / dur) * 100}%` }} />
        <i className="phx-trim-dim r" style={{ width: `${(1 - b / dur) * 100}%` }} />
        <div className="phx-trim-box" style={{ left: `${(a / dur) * 100}%`, right: `${(1 - b / dur) * 100}%` }}>
          <b className="phx-trim-h l" data-h="a" /><b className="phx-trim-h r" data-h="b" />
        </div>
        <i className="phx-trim-at" style={{ left: `${(Math.min(b, Math.max(a, at)) / dur) * 100}%` }} />
      </div>
      <div className="phx-trim-times"><small>{mmss(a)}</small><b>{max ? `${(b - a).toFixed(1)} s` : mmss(b - a)}</b><small>{mmss(b)}</small></div>
    </div>
  )
}
