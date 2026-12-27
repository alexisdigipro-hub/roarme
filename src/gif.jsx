/* GIFs in a chat (Alex, 27 Dec 2026, version 2 "Πιο RoarMe" of https://claude.ai/artifact/5b5fg5QJTYrrVrS7ccokig, after
   Telegram's). Two kinds, both marked file.gif in the message:
   - from KLIPY: a text message whose words are "GIF <its address>" (an app without GIFs shows the link), with
     file.gif = { src: 'klipy', id, u: the moving picture, s: its still, w, h, t: title }. Their rules: it loads straight
     from them to each device, never through us and never copied.
   - one's own, made from a small video (photoSend.jsx, GIF): a small mp4 with no sound, kind 'file', file.gif = { src: 'own' };
     an app without GIFs shows it as a video. A copy stays in My GIFs (supabase/gifs.sql).
   Here is what a chat needs of them; the window they are picked from is gifPick.jsx, fetched when opened. */
import { useEffect, useRef, useState } from 'react'
import { picNow, supabase, thumbOf, vidLink, vidNow } from './lib.js'
import { boxOf, keepShape, picShaped, shapeOf } from './shapes.js'
import { I } from './ui.jsx'

export const GIF_MAX = 6 // seconds, the most a GIF of one's own lasts
export const GIF_I = <svg viewBox="0 0 26 24" width="24" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="22" height="16" rx="5" /><path d="M10.2 10.2a2.3 2.3 0 1 0 .3 2.3H9M13.6 9.5v5M20 9.5h-3.2v5M16.8 12.2h2.6" /></svg>

// only KLIPY's own addresses: a message made by hand cannot make a chat fetch a picture from anywhere else
const KLIPY = /^https:\/\/static\d*\.klipy\.com\/[\w./-]+$/
export const klipyOf = (m) => { const g = m?.file?.gif; return g?.src === 'klipy' && KLIPY.test(g.u || '') && !m.sealed && !m.deleted_at ? g : null }
export const ownGif = (m) => m?.kind === 'file' && !!m.file?.gif && /^video\//.test(m.file?.type || '')
export const isGifMsg = (m) => !!klipyOf(m) || ownGif(m)
export const gifRow = (g) => ({ kind: 'text', body: `GIF ${g.u}`, no_preview: true, file: { gif: { src: 'klipy', id: g.id, u: g.u, s: g.s, w: g.w, h: g.h, t: g.t } } })

/* a GIF in a message: round and round with no sound; with Settings > GIFs off (or nothing loading by itself) its still,
   until it is tapped */
export function GifTile({ m, still }) {
  const [go, setGo] = useState(!still)
  useEffect(() => { setGo(!still) }, [still])
  const g = klipyOf(m)
  const tap = still ? (e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) > 800) setGo((v) => !v) } : undefined
  return (
    <span className="vid-box gfx-box" onClick={tap} role={still ? 'button' : 'img'} tabIndex={still ? 0 : undefined} aria-label={g?.t ? `GIF: ${g.t}` : 'GIF'}>
      {g ? <KlipyPic g={g} go={go} /> : <OwnGif file={m.file} go={go} />}
      <i className="gfx-tag">GIF</i>
      {!go && <i className="vid-play">{I.play}</i>}
    </span>
  )
}

function KlipyPic({ g, go }) {
  const box = boxOf(g.w > 0 && g.h > 0 ? [g.w, g.h] : [4, 3])
  const [gone, setGone] = useState(false)
  const still = KLIPY.test(g.s || '') ? g.s : ''
  const src = go ? g.u : still
  useEffect(() => setGone(false), [src])
  if (!src || gone) return <span className="gfx-none-box" style={box} />
  return <img className="pic-img ready" src={src} style={box} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer" onError={() => setGone(true)} />
}

function OwnGif({ file, go }) {
  const shape = shapeOf(file), box = boxOf(shape)
  const [url, setUrl] = useState(() => vidNow(file))
  const [poster, setPoster] = useState(() => (file?.thumb ? picNow(thumbOf(file)) : ''))
  const [, learned] = useState(0)
  const ref = useRef(null)
  useEffect(() => { let alive = true; if (go) vidLink(file).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [file?.path, go]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!file?.thumb) return undefined; let alive = true; picShaped(thumbOf(file)).then((u) => { if (alive) { setPoster(u); learned(1) } }); return () => { alive = false } }, [file?.thumb]) // eslint-disable-line react-hooks/exhaustive-deps
  useInView(ref, go && url)
  if (go && url) return <video ref={(el) => { ref.current = el; quiet(el) }} className="pic-img ready" src={url} poster={poster || undefined} style={box} muted loop playsInline autoPlay preload="auto" tabIndex={-1} onLoadedMetadata={(e) => { if (!shape) { keepShape(file?.path, e.currentTarget.videoWidth, e.currentTarget.videoHeight); learned(2) } }} />
  return poster ? <img className="pic-img ready" src={poster} style={box} alt="" draggable={false} onError={() => setPoster('')} /> : <span className="pic-wait" style={box ? { ...box, width: '100%', maxHeight: '125cqw' } : undefined} />
}
export const quiet = (el) => { if (el) { el.muted = true; el.defaultMuted = true; el.setAttribute('muted', '') } }
// plays only while it is in sight
export function useInView(ref, on) {
  useEffect(() => {
    const v = ref.current
    if (!on || !v || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play?.().catch(() => {}); else v.pause() }, { threshold: 0.2 })
    io.observe(v)
    return () => io.disconnect()
  }, [ref, on])
}

/* ---------- My GIFs: a folder of one's own, its files named with their size ---------- */
const BUCKET = 'roar-gifs'
let mine = null // { uid, list }
export const myGifsNow = (uid) => (mine?.uid === uid ? mine.list : null)
const forget = () => { mine = null; window.dispatchEvent(new Event('roarme-my-gifs')) }
export async function myGifs(uid) {
  const { data, error } = await supabase.storage.from(BUCKET).list(uid, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  const files = (data || []).filter((f) => f.id && /\.(mp4|webm)$/.test(f.name))
  if (!files.length) { mine = { uid, list: [] }; return [] }
  const { data: links, error: e2 } = await supabase.storage.from(BUCKET).createSignedUrls(files.map((f) => `${uid}/${f.name}`), 6 * 3600)
  if (e2) throw e2
  const list = files.map((f, i) => {
    const s = /-(\d+)x(\d+)\.\w+$/.exec(f.name)
    return { path: `${uid}/${f.name}`, url: links[i]?.signedUrl || '', w: s ? +s[1] : 1, h: s ? +s[2] : 1, size: f.metadata?.size || 0, type: f.name.endsWith('webm') ? 'video/webm' : 'video/mp4' }
  }).filter((x) => x.url)
  mine = { uid, list }
  return list
}
// after a GIF has gone into the chat; if this fails the message is there all the same
export async function keepMyGif(uid, file, w, h) {
  const type = /webm/.test(file.type) ? 'video/webm' : 'video/mp4'
  const { error } = await supabase.storage.from(BUCKET).upload(`${uid}/${crypto.randomUUID()}-${Math.round(w) || 1}x${Math.round(h) || 1}.${type.slice(6)}`, file, { contentType: type })
  if (!error) forget()
  return !error
}
export async function dropMyGif(x) {
  const { error } = await supabase.storage.from(BUCKET).remove([x.path])
  if (error) throw error
  forget()
}
// one of My GIFs into a chat: the message has its own copy, so deleting one leaves the other
export async function myGifRow(x, roomId) {
  const ext = x.type.slice(6), path = `${roomId}/${crypto.randomUUID()}-gif.${ext}`
  const { error } = await supabase.storage.from(BUCKET).copy(x.path, path, { destinationBucket: 'roar-files' })
  if (error) {
    const blob = await (await fetch(x.url)).blob()
    const up = await supabase.storage.from('roar-files').upload(path, blob, { contentType: x.type })
    if (up.error) throw up.error
  }
  return { kind: 'file', body: '', file: { path, name: `GIF.${ext}`, size: x.size, type: x.type, gif: { src: 'own' }, tw: x.w, th: x.h } }
}
