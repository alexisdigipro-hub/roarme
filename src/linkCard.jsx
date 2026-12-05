// The card under a link in a message (Alex, 5 Dec 2026, "1" of the comparison with other chats): the page's picture,
// site, title and a line, asked of the Edge Function roar-unfurl once it comes into sight, kept on the device.
import { useEffect, useRef, useState } from 'react'
import { supabase } from './lib.js'

const KEY = 'roarme-unfurl'
const MAX = 300
const mem = new Map()
const flying = new Map()
const shapes = new Map()
let loaded = false

function load() {
  if (loaded) return
  loaded = true
  try { for (const [u, d] of JSON.parse(localStorage.getItem(KEY) || '[]')) mem.set(u, d) } catch { /* nothing kept */ }
}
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
      keep(url, d)
      return d
    })
    .catch(() => null)
    .finally(() => flying.delete(url))
  flying.set(url, p)
  return p
}

// the first web address in a text, without the punctuation that ends a sentence
export function firstUrl(s) {
  if (typeof s !== 'string') return ''
  const m = s.match(/\bhttps?:\/\/[^\s<>"')\]]+/i) || s.match(/(?:^|\s)(www\.[^\s<>"')\]]+)/i)
  if (!m) return ''
  const u = (m[1] || m[0]).replace(/[.,;:!?]+$/, '')
  return /^www\./i.test(u) ? `https://${u}` : u
}

export function LinkCard({ url }) {
  load()
  const [d, setD] = useState(() => mem.get(url) || null)
  const ref = useRef(null)
  useEffect(() => {
    if (d || !url) return
    const el = ref.current
    if (!el) return
    let gone = false
    const go = () => unfurl(url).then((x) => { if (!gone && x) setD(x) })
    if (!('IntersectionObserver' in window)) { go(); return () => { gone = true } }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go() } }, { rootMargin: '300px' })
    io.observe(el)
    return () => { gone = true; io.disconnect() }
  }, [url, d])
  // only the page's picture, rounded, straight in the message: no box, no site, title or line (Alex, 5 Dec: "C, only the image")
  // a square picture (a song's cover, a logo) is a slim row instead: a small square, the title and the site
  // in one soft box (Alex, 5 Dec, sample "B · Slim row")
  const [shape, setShape] = useState(() => (d?.image && shapes.get(d.image)) || (d?.sq === true ? 'sq' : d?.sq === false ? 'wide' : ''))
  if (d?.none || (d && !d.image)) return null
  if (!d) return <span ref={ref} className="unf-wait" aria-hidden="true" />
  const href = d.final || url
  const onLoad = (e) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget
    if (!w || !h) return
    const s = w / h < 1.3 ? 'sq' : 'wide'
    shapes.set(d.image, s)
    if (d.sq === undefined) keep(url, { ...d, sq: s === 'sq' })
    if (s !== shape) setShape(s)
  }
  const hide = (e) => { e.currentTarget.closest('a').style.display = 'none' }
  if (shape === 'sq') {
    let site = d.site
    if (!site) { try { site = new URL(href).hostname.replace(/^www\./, '') } catch { site = '' } }
    return (
      <a className="unf-row" href={href} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={d.title || 'Open link'}>
        <img src={d.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={hide} />
        <span className="unf-rt">
          <b>{d.title || site}</b>
          {site && <small>{site}</small>}
        </span>
      </a>
    )
  }
  return (
    <a className={`unf-pic${shape ? '' : ' unf-sizing'}`} href={href} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} aria-label={d.title || 'Open link'}>
      <img src={d.image} alt="" referrerPolicy="no-referrer" onLoad={onLoad} onError={hide} />
    </a>
  )
}
