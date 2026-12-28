/* A photo that moves, of a person or a group (Alex, 28 Dec 2026: "to be like a GIF and show in the group's photo", 51 and 52).
   avatar_url stays a plain jpg, so an older app, a notification and the group's link show the still; what moves is said at
   the end of the address:
   - ?mv=glide: our own slow motion, made here by CSS from that same jpg, nothing more is kept;
   - ?mv=mp4 | webm | gif: a file of the same name beside it in roar-avatars (supabase/live-pics.sql): one's own video, cut
     square, six seconds at most and with no sound, or one's own GIF as it is, with its crop in mc=width_height_x_y (%).
   It moves from LIVE_MIN up, only in sight and while RoarMe is in front, eight videos at a time; never with Power Saving,
   reduced motion or Auto-Play GIFs off. The window where one is made: CropModal (ui.jsx) and livePick.jsx. */
import { useEffect, useRef, useState } from 'react'
import { inFront } from './here.js'
import { supabase } from './lib.js'
import { usePrefs } from './prefs.js'

export const LIVE_MIN = 40 // px: smaller faces stand still
export const LIVE_MAX = 6 // seconds of a video
export const LIVE_GIF_MB = 3
export const isMoving = (f) => /^video\/|^image\/gif$/.test(f?.type || '') || /\.(mov|mp4|m4v|webm|gif)$/i.test(f?.name || '')

const BUCKET = 'roar-avatars'
export function motionOf(url) {
  const m = /^([^?#]+)\.jpg\?mv=(glide|mp4|webm|gif)(?:&mc=([\d.]+)_([\d.]+)_([\d.]+)_([\d.]+))?$/.exec(url || '')
  return m && { k: m[2], still: `${m[1]}.jpg`, file: `${m[1]}.${m[2]}`, crop: m[3] ? m.slice(3).map(Number) : null }
}

/* puts a photo up, with what moves beside it (first, so an address never points at nothing), and gives back its address.
   base: the path without its ending. motion: null, { k: 'glide' } or { k, file, crop } */
export async function putPic(base, file, motion) {
  const up = async (path, f, type) => {
    const r = await supabase.storage.from(BUCKET).upload(path, f, { contentType: type, cacheControl: '31536000' })
    if (r.error) throw r.error
  }
  if (motion?.file) await up(`${base}.${motion.k}`, motion.file, motion.k === 'gif' ? 'image/gif' : `video/${motion.k}`)
  await up(`${base}.jpg`, file, 'image/jpeg')
  const url = supabase.storage.from(BUCKET).getPublicUrl(`${base}.jpg`).data.publicUrl
  return motion ? `${url}?mv=${motion.k}${motion.crop ? `&mc=${motion.crop.map((n) => Math.round(n * 10) / 10).join('_')}` : ''}` : url
}

/* ---------- when it moves ---------- */
const subs = new Set()
const still = () => { const d = document.documentElement.dataset; return !!d.lite || !!d.still || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches }
const tell = () => subs.forEach((fn) => fn())
const slots = new Set() // the videos in sight, in the order they came: the first eight play
const SLOTS = 8
let watching = null
function join(fn) {
  subs.add(fn)
  if (!watching) {
    watching = new MutationObserver(tell)
    watching.observe(document.documentElement, { attributes: true, attributeFilter: ['data-lite', 'data-still'] })
    for (const k of ['focus', 'blur']) window.addEventListener(k, tell)
    document.addEventListener('visibilitychange', tell)
  }
  return () => {
    subs.delete(fn)
    if (subs.size) return
    watching.disconnect(); watching = null
    for (const k of ['focus', 'blur']) window.removeEventListener(k, tell)
    document.removeEventListener('visibilitychange', tell)
  }
}

export function LivePic({ src, hero = false }) {
  const m = motionOf(src)
  const video = m?.k === 'mp4' || m?.k === 'webm'
  const p = usePrefs()
  const box = useRef(null), vid = useRef(null)
  const [sight, setSight] = useState(false)
  const [, again] = useState(0)
  const [shown, setShown] = useState(false) // the still stays until the first frame is there
  const [gone, setGone] = useState(false)
  const me = useRef({})
  useEffect(() => join(() => again((n) => n + 1)), [])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => setSight(e.isIntersecting), { threshold: 0.2 })
    io.observe(box.current)
    return () => io.disconnect()
  }, [])
  useEffect(() => { setGone(false); setShown(false) }, [src])
  const may = !!m && sight && !gone && p.autoplayGifs !== false && !still()
  useEffect(() => {
    if (!may || !video) return undefined
    const t = me.current
    slots.add(t); tell()
    return () => { slots.delete(t); setShown(false); tell() }
  }, [may, video])
  const on = may && (!video || [...slots].indexOf(me.current) < SLOTS && slots.has(me.current))
  const go = on && inFront()
  useEffect(() => {
    const v = vid.current
    if (!v) return
    if (go) v.play?.().catch(() => {}); else v.pause()
  }, [go, on, src])
  const pic = m?.k === 'gif'
    ? { backgroundImage: `url("${m.file}")`, ...(m.crop ? { backgroundSize: `${m.crop[0]}% ${m.crop[1]}%`, backgroundPosition: `${m.crop[2]}% ${m.crop[3]}%` } : {}) }
    : { backgroundImage: `url("${src}")` }
  return (
    <span className={`lvp${hero ? ' lvp-hero' : ''}`} ref={box} aria-hidden="true">
      {on && (video
        ? <video ref={(el) => { vid.current = el; if (el) { el.muted = true; el.defaultMuted = true; el.setAttribute('muted', '') } }} className={shown ? 'on' : ''} src={m.file} muted loop playsInline preload="auto" tabIndex={-1} disablePictureInPicture onPlaying={() => setShown(true)} onError={() => setGone(true)} />
        : (m.k !== 'gif' || go) && <i className={`lvp-in${m.k === 'glide' ? ' lvp-glide' : ''}${go ? '' : ' lvp-wait'}`} style={pic} />)}
    </span>
  )
}

// the large picture at the head of a profile; where it is only a blur behind the page it stands still
export function LiveHero({ src }) {
  const ref = useRef(null)
  const [clear, setClear] = useState(false)
  useEffect(() => {
    const see = () => setClear(!!ref.current && !/blur/.test(getComputedStyle(ref.current).filter))
    see()
    window.addEventListener('resize', see)
    return () => window.removeEventListener('resize', see)
  }, [])
  return <i className="pf-hero" ref={ref} aria-hidden="true" style={{ backgroundImage: `url("${src}")` }}>{clear && motionOf(src) && <LivePic src={src} hero />}</i>
}
