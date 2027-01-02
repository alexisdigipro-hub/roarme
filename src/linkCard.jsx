// The card under a link in a message (Alex, 5 Dec 2026, "1" of the comparison with other chats): the page's picture,
// site, title and a line, asked of the Edge Function roar-unfurl once it comes into sight, kept on the device.
import { useEffect, useRef, useState } from 'react'
import { supabase } from './lib.js'
import { keepShape, shapeAt } from './shapes.js'

const KEY = 'roarme-unfurl'
const MAX = 300
const mem = new Map()
const flying = new Map()
const shapes = new Map()
let loaded = false

function load() {
  if (loaded) return
  loaded = true
  try { for (const [u, d] of JSON.parse(localStorage.getItem(KEY) || '[]')) if (!plainRt(u, d)) mem.set(u, d) } catch { /* nothing kept */ }
}
window.addEventListener('roarme-owner', () => { mem.clear(); loaded = false }) // another account signed in (acctLocal.js)
// a RoarTransfer link that still shows the site's plain picture is not kept: its own picture comes a little later
const plainRt = (u, d) => /^https?:\/\/(www\.)?roartransfer\.com\//i.test(u) && /\/og\.jpg$/.test((d && d.image) || '')
function keep(u, d) {
  mem.delete(u); mem.set(u, d)
  while (mem.size > MAX) mem.delete(mem.keys().next().value)
  try { localStorage.setItem(KEY, JSON.stringify([...mem])) } catch { /* full or blocked */ }
}

export function unfurl(url) {
  load()
  if (mem.has(url)) return Promise.resolve(mem.get(url))
  if (flying.has(url)) return flying.get(url)
  const p = supabase.functions.invoke('roar-unfurl', { body: { url } })
    .then(({ data, error }) => {
      if (error || !data) return null
      const d = data.none ? { none: true } : { title: data.title || '', desc: data.desc || '', image: data.image || '', site: data.site || '', final: data.final || url }
      if (!plainRt(url, d)) keep(url, d)
      return d
    })
    .catch(() => null)
    .finally(() => flying.delete(url))
  flying.set(url, p)
  return p
}

// what the chat's search reads of a link's preview, if it is already on the device (Alex, 6 Dec: "search the links too")
export function linkWords(url) {
  load()
  const d = url && mem.get(url)
  return d && !d.none ? `${d.title || ''} ${d.desc || ''} ${d.site || ''}` : null
}

// the first web address in a text, without the punctuation that ends a sentence
export function firstUrl(s) {
  if (typeof s !== 'string') return ''
  const m = s.match(/\bhttps?:\/\/[^\s<>"')\]]+/i) || s.match(/(?:^|\s)(www\.[^\s<>"')\]]+)/i)
  if (!m) return ''
  const u = (m[1] || m[0]).replace(/[.,;:!?]+$/, '')
  return /^www\./i.test(u) ? `https://${u}` : u
}

// what each preview looks like, told to every card of the same link (the one in the bubble and the one under it)
const subs = new Set()
const tell = () => subs.forEach((f) => f())
const shapeOf = (d) => (d?.image && shapes.get(d.image)) || (d?.sq === true ? 'sq' : d?.sq === false ? 'wide' : '')

// part 'in' stands inside the bubble: a square picture as a slim row (Alex, 5 Dec, A: nothing round it).
// part 'out' stands under the bubble: a wide picture that closes the bubble's frame at its foot (Alex, 5 Dec 2026, A of
// the one-frame sample). Only 'out' asks for the preview and reads the
// picture's shape; 'in' follows it.
export function LinkCard({ url, part = 'out' }) {
  load()
  const [, bump] = useState(0)
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  const d = mem.get(url) || null
  const ref = useRef(null)
  useEffect(() => {
    if (part !== 'out' || d || !url) return
    const el = ref.current
    if (!el) return
    let gone = false
    const go = () => unfurl(url).then((x) => { if (!gone && x) tell() })
    if (!('IntersectionObserver' in window)) { go(); return () => { gone = true } }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go() } }, { rootMargin: '300px' })
    io.observe(el)
    return () => { gone = true; io.disconnect() }
  }, [url, d, part])
  if (d?.none || (d && !d.image)) return null
  if (!d) return part === 'out' ? <span ref={ref} className="unf-wait" aria-hidden="true" /> : null
  const shape = shapeOf(d)
  const href = d.final || url
  const open = (e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800) e.preventDefault() }
  const hide = (e) => { e.currentTarget.closest('a').style.display = 'none' }
  if (part === 'in') {
    if (shape !== 'sq') return null
    let site = d.site
    if (!site) { try { site = new URL(href).hostname.replace(/^www\./, '') } catch { site = '' } }
    return (
      <a className="unf-row" href={href} target="_blank" rel="noreferrer noopener" onClick={open} aria-label={d.title || 'Open link'}>
        <img src={d.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} />
        <span className="unf-rt"><b>{d.title || site}</b>{site && <small>{site}</small>}</span>
      </a>
    )
  }
  if (shape === 'sq') return null
  const own = shapeAt(d.image) // its size, known from the last time: the box is there before the picture
  const onLoad = (e) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
    if (!w || !h) return
    const sh = w / h < 1.3 ? 'sq' : 'wide'
    shapes.set(d.image, sh)
    keepShape(d.image, w, h)
    if (d.sq === undefined) keep(url, { ...d, sq: sh === 'sq' })
    tell()
  }
  if (!shape) return <a className="unf-pic unf-sizing" aria-hidden="true" tabIndex={-1}><img src={d.image} alt="" referrerPolicy="no-referrer" onLoad={onLoad} onError={hide} /></a>
  return (
    <>
      <a className="unf-pic unf-out" href={href} target="_blank" rel="noreferrer noopener" onClick={open} aria-label={d.title || 'Open link'}>
        <img src={d.image} alt="" style={own ? { aspectRatio: `${own[0]} / ${own[1]}` } : undefined} onLoad={own ? undefined : (e) => keepShape(d.image, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.closest('a').style.display = 'none' }} />
      </a>
    </>
  )
}
