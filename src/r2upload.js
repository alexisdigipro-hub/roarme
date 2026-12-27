import { SUPABASE_KEY, SUPABASE_URL, supabase, videoPoster } from './lib.js'
import { PRO_OPEN, proOn } from './mePro.js'

/* RoarTransfer on Cloudflare R2, as on roartransfer.com (Alex, 22 Oct: "the RoarTransfer in RoarMe the same as
   roartransfer.com"). The files go straight from here to R2 in 16 MB pieces, three at a time; the Edge Function
   roartransfer-r2 signs each piece and makes the links (supabase/functions/roartransfer-r2), so no key is ever here.
   Then one link for the whole upload (a bundle) with its title, message, password and an email when it is downloaded. */

const GB = 1024 ** 3
const PART = 16 * 1024 * 1024
const FN = `${SUPABASE_URL}/functions/v1/roartransfer-r2`
const VIA = `${SUPABASE_URL}/functions/v1/roartransfer-put` // a piece the long way round (supabase/functions/roartransfer-put)
export const PAGE = 'https://roartransfer.com/'
// the free choices, the same as roartransfer.com: 1 day up to 5 GB, 3 days up to 3 GB, 7 days up to 1 GB (Alex, 23 Oct);
// 1 day is the first, chosen and recommended one (eco)
export const PLANS = [{ days: 1, max: 5 * GB, eco: true }, { days: 3, max: 3 * GB }, { days: 7, max: 1 * GB }]
export const planOf = (days) => PLANS.find((p) => p.days === days) || PLANS[1]
// RoarTransfer Pro (Alex, 26 Dec 2026): one space of 500 GB, one transfer up to 200 GB or what is left of it, for 1, 3 or 7 days or
// the days left, with a yearly plan 30 days and 3 months too, no download limit. The server says which (roartransfer-r2, space)
const SEND_MAX = 200e9
const proPlans = ({ left = SEND_MAX, days, until } = {}) => {
  const max = Math.max(0, Math.min(left ?? SEND_MAX, SEND_MAX))
  const gb = Math.floor(max / (max < 1e10 ? 1e8 : 1e9)) / (max < 1e10 ? 10 : 1)
  return (days?.length ? days : [1, 3, 7]).map((d) => ({ days: d, max, gb, eco: d === 1, end: d > 7 && until ? new Date(until).getTime() : 0 }))
}
/** how many GB a choice takes, as it is written; when its link ends; its own name */
export const gbOf = (p) => p.gb ?? p.max / GB
export const endOf = (p) => { const e = Date.now() + p.days * 864e5; return p.end ? Math.min(e, p.end) : e }
export const daysWord = (d) => (d === 1 ? '1 day' : d === 90 ? '3 months' : `${d} days`)
// RoarMe's own (Alex, 26 Dec 2026): Free 1 GB for 1 or 3 days, RoarMe Pro 20 GB for 1, 3 or 7. The server holds the same
const ME_PLANS = [{ days: 1, max: 1 * GB, eco: true }, { days: 3, max: 1 * GB }]
const ME_PRO_PLANS = [{ days: 1, max: 20 * GB, eco: true }, { days: 3, max: 20 * GB }, { days: 7, max: 20 * GB }]
/** the choices of the one who sends: RoarTransfer's Pro first, then RoarMe's own */
export const plansFor = (rtPro) => (rtPro ? proPlans(rtPro) : proOn() ? ME_PRO_PLANS : PRO_OPEN ? ME_PLANS : PLANS)
const APP = () => (PRO_OPEN || proOn() ? { app: 'roarme' } : {})
export const PRICING = 'https://roartransfer.com/pricing/'
/* Is this RoarMe account Pro on RoarTransfer (the same account; Alex, 21 Nov: "it should know my account has Pro")?
   Asked of roartransfer-r2 once a visit, and again after a transfer; { pro, space: { left, days, until } } */
// what the last answer was, kept on the device so the Transfer tab opens right at once (Alex, 5 Dec 2026: the free choices showed first, then Pro's)
// false, or the space of the one who has Pro
export const transferProNow = () => {
  try { return localStorage.getItem('roarme-rt-pro') === '1' && (JSON.parse(localStorage.getItem('roarme-rt-space') || 'null') || {}) } catch { return false }
}
let proAsk = null
export function transferPro() {
  if (!proAsk) {
    proAsk = (async () => {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return { pro: false }
      const d = await bridge({ action: 'pro' })
      const { left, days, until } = d.space || {}
      const space = d.pro ? { left, days, until } : null
      try { localStorage.setItem('roarme-rt-pro', d.pro ? '1' : '0'); localStorage.setItem('roarme-rt-space', JSON.stringify(space)) } catch { /* fine */ }
      return { pro: space || false }
    })().catch(() => { proAsk = null; return { pro: transferProNow() } })
  }
  return proAsk
}

async function bridge(body, note = '') {
  const { data } = await supabase.auth.getSession()
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`
  const r = await fetch(note ? `${FN}?${note}` : FN, { method: 'POST', headers, body: JSON.stringify(body) }) // note: how the upload went, readable in the function's own log (Alex, 24 Nov)
  let d = {}
  try { d = await r.json() } catch { /* not JSON */ }
  if (!r.ok) throw Object.assign(new Error(d.error === 'signed-out' ? 'Sign in again to send.' : d.error || `Error ${r.status}`), { fatal: r.status < 500 })
  return d
}

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

/* an upload that can be followed and stopped: start(files, options) gives the bundle's link */
export function r2Transfer({ onProgress = () => {} } = {}) {
  let stopped = false
  let xhrs = []
  // a piece that has said nothing at all for a while is started again (Alex, 24 Nov: a 580 KB photo hung 13 s before
  // its first try gave up): 6 s, or longer for a big piece on a slow line (100 KB a second); any sign of life resets it
  const put = (url, body, onUp, headers = null) => new Promise((ok, no) => {
    if (stopped) { no(new Error('cancelled')); return }
    const x = new XMLHttpRequest()
    xhrs.push(x)
    const quiet = Math.max(6000, (body.size || body.byteLength || 0) / 100)
    let dog = 0
    const watch = () => { clearTimeout(dog); dog = setTimeout(() => { x.stalled = true; x.abort() }, quiet) }
    const drop = () => { clearTimeout(dog); xhrs = xhrs.filter((y) => y !== x) }
    x.open(headers ? 'POST' : 'PUT', url)
    if (headers) for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v)
    x.upload.onprogress = (e) => { watch(); onUp(e.loaded) }
    // every byte is out: now only the answer is awaited (R2 itself 15 s; through the Edge Function, which then sends the
    // piece on to R2, 90 s)
    x.upload.onload = () => { clearTimeout(dog); dog = setTimeout(() => { x.stalled = true; x.abort() }, headers ? 90000 : 15000) }
    x.onload = () => { drop(); ok(x) }
    x.onerror = () => { drop(); no(new Error('The connection dropped.')) }
    x.onabort = () => { drop(); no(new Error(x.stalled ? 'stalled' : 'cancelled')) }
    watch()
    x.send(body)
  })

  // to: { to: 'chat' } puts it in the chats' own place (RoarMe Pro), with no link and no end
  async function upOne(f, days, before, to = APP()) {
    const made = await bridge({ action: 'create', name: f.name || 'file', size: f.size, type: f.type || '', days, ...to })
    const part = made.part || PART // past 128 GB the server asks for bigger pieces: R2 takes 10,000 at most
    const n = Math.max(1, Math.ceil(f.size / part))
    const around = part <= PART // the long way round takes no bigger piece
    let next = 1
    const urls = {}, etags = {}, loaded = {}
    const t0 = Date.now()
    let retries = 0
    let why = '' // what went wrong last, for the function's log when the upload gives up
    const sum = () => Object.values(loaded).reduce((a, x) => a + x, 0)
    let signing = null // one signing request at a time, for the next 20 pieces
    // through the Edge Function instead of straight to R2, once a piece fails or hangs on the way there (Alex, 25 Nov:
    // from the iPhone's Safari a 277 KB photo reached R2 but R2's answer never came back and it hung at 100%)
    let via = false
    const viaPut = async (i, piece, onUp) => {
      const { data } = await supabase.auth.getSession()
      const h = { apikey: SUPABASE_KEY, 'Content-Type': 'application/octet-stream' }
      if (data.session) h.Authorization = `Bearer ${data.session.access_token}`
      const x = await put(`${VIA}?key=${encodeURIComponent(made.key)}&uploadId=${encodeURIComponent(made.uploadId)}&part=${i}`, piece, onUp, h)
      let d = {}
      try { d = JSON.parse(x.responseText || '{}') } catch { /* not JSON */ }
      return { status: x.status, etag: d.etag || '', error: d.error }
    }
    const urlFor = async (i) => {
      while (!urls[i]) {
        if (!signing) {
          const want = []
          for (let k = i; k <= Math.min(n, i + 19); k++) if (!urls[k] && !etags[k]) want.push(k)
          signing = bridge({ action: 'sign', key: made.key, uploadId: made.uploadId, parts: want })
            .then((got) => { Object.assign(urls, got.urls) })
            .finally(() => { signing = null })
        }
        await signing
      }
      return urls[i]
    }
    const worker = async () => {
      for (;;) {
        if (stopped) throw new Error('cancelled')
        const i = next++
        if (i > n) return
        const from = (i - 1) * part
        // the piece is read into memory first and its bytes are sent (Alex, 24 Nov: on the iPhone a picked file the
        // system no longer lets us read failed six times as "The connection dropped"); a file that cannot be read says so
        let piece
        try { piece = await f.slice(from, Math.min(from + part, f.size)).arrayBuffer() } catch {
          why = 'read'
          throw Object.assign(new Error("Couldn't read the file. Pick it again."), { fatal: true })
        }
        const size = piece.byteLength
        let tries = 0
        for (;;) {
          try {
            const onUp = (x) => { loaded[i] = x; onProgress(before + sum()) }
            if (via) {
              const r = await viaPut(i, piece, onUp)
              if (r.status >= 200 && r.status < 300 && r.etag) { etags[i] = r.etag; loaded[i] = size; onProgress(before + sum()); break }
              if (r.status === 400 || r.status === 403) throw Object.assign(new Error(r.error || `Upload failed (${r.status})`), { fatal: true })
              throw new Error(`Upload failed (${r.status})`)
            }
            const r = await put(await urlFor(i), piece, onUp)
            if (r.status >= 200 && r.status < 300 && r.getResponseHeader('ETag')) { etags[i] = r.getResponseHeader('ETag'); loaded[i] = size; onProgress(before + sum()); break }
            if (r.status === 403) delete urls[i] // its signature ran out: sign it again
            if (around && r.status >= 200 && r.status < 300) via = true // R2 took it but its ETag cannot be read here: the way round
            throw new Error(`Upload failed (${r.status})`)
          } catch (e) {
            if (stopped || e.message === 'cancelled' || e.fatal) throw e
            why = e.message === 'stalled' ? 'stall' : e.message === 'The connection dropped.' ? 'net' : e.message.replace(/\D+/g, '') ? `http${e.message.replace(/\D+/g, '')}` : 'other'
            loaded[i] = 0
            retries++
            if (around && !via && why !== 'other') { via = true; tries = 0; continue } // straight to R2 failed: the way round, at once
            if (++tries > 6) throw e
            await wait(e.message === 'stalled' ? 300 : Math.min(30000, 1000 * 2 ** tries))
          }
        }
      }
    }
    try { await Promise.all([worker(), worker(), worker()]) } catch (e) {
      if (!stopped) why ||= 'other'
      bridge({ action: 'abort', key: made.key, uploadId: made.uploadId }, why ? `fail=${why}${via ? '&via=1' : ''}&kb=${Math.round(f.size / 1024)}&ms=${Date.now() - t0}&retries=${retries}` : '').catch(() => {})
      throw e
    }
    const parts = Object.keys(etags).map((k) => ({ n: +k, etag: etags[k] }))
    const fin = await bridge({ action: 'complete', key: made.key, uploadId: made.uploadId, parts, name: f.name || 'file', size: f.size, type: f.type || '', days, ...to }, `kb=${Math.round(f.size / 1024)}&ms=${Date.now() - t0}&retries=${retries}${via ? '&via=1' : ''}`)
    if (to.to === 'chat') return { path: made.key, size: fin.size || f.size }
    return { name: f.name, size: fin.size || f.size, type: f.type || '', token: fin.token, expires: fin.expires }
  }

  // the link's preview picture for chats (7 Dec 2026: a link sent from RoarMe showed the general RoarTransfer card):
  // a frame of the first video or the first picture, 1200 x 630, sent after the link is made (roartransfer-cover)
  const coverFor = async (files, token) => {
    try {
      const f = files.find((x) => /^video\//.test(x.type || '')) || files.find((x) => /^image\/(jpeg|png|webp|gif|heic|avif)$/.test(x.type || ''))
      if (!f || !token) return
      const still = /^video\//.test(f.type) ? await videoPoster(f, 1200, 0.85) : f
      if (!still) return
      const bmp = await createImageBitmap(still)
      const W = 1200, H = 630, c = document.createElement('canvas'), g = c.getContext('2d'), k = Math.max(W / bmp.width, H / bmp.height)
      c.width = W; c.height = H
      g.fillStyle = '#111'; g.fillRect(0, 0, W, H)
      g.drawImage(bmp, (W - bmp.width * k) / 2, (H - bmp.height * k) / 2, bmp.width * k, bmp.height * k)
      if (/^video\//.test(f.type)) {
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(W / 2, H / 2, 64, 0, Math.PI * 2); g.fill()
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.stroke()
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2 - 18, H / 2 - 28); g.lineTo(W / 2 + 30, H / 2); g.lineTo(W / 2 - 18, H / 2 + 28); g.closePath(); g.fill()
      }
      const pic = c.toDataURL('image/jpeg', 0.82)
      const { data } = await supabase.auth.getSession()
      if (!data.session) return
      await fetch(`${SUPABASE_URL}/functions/v1/roartransfer-cover`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ token, cover: pic }) })
    } catch {}
  }

  // every file, one after the other, then one link for all that went up
  const start = async (files, { days = 3, title = '', message = '', password = '', notify = false } = {}) => {
    const sent = [], errs = []
    let before = 0
    for (const f of files) {
      if (stopped) break
      try { sent.push({ ...(await upOne(f, days, before)), src: f }) } catch (e) {
        if (stopped || e.message === 'cancelled') break
        errs.push(`${f.name}: ${e.message}`)
      }
      before += f.size
      onProgress(before)
    }
    proAsk = null // what is left of a Pro's space changed: asked again next time
    if (!sent.length) return { sent, errs, url: '', token: '', expires: '' }
    try {
      const b = await bridge({ action: 'bundle', tokens: sent.map((m) => m.token), title, message, recipients: [], password, notify })
      if (!password) coverFor(files.filter((f) => sent.some((m) => m.name === f.name)), b.token)
      return { sent, errs, token: b.token, url: PAGE + b.token, expires: b.expires }
    } catch (e) {
      // the files are up; with one file its own link still works
      if (sent.length === 1 && !password) coverFor(files, sent[0].token)
      if (sent.length === 1) return { sent, errs, token: sent[0].token, url: PAGE + sent[0].token, expires: sent[0].expires }
      return { sent, errs: [...errs, e.message], url: '', token: '', expires: '' }
    }
  }
  const stop = () => { stopped = true; xhrs.forEach((x) => x.abort()) }
  const chat = (f) => upOne(f, 0, 0, { to: 'chat' })
  return { start, stop, chat }
}

/** a big file of a chat, with RoarMe Pro: { path, size }; holder.abort() stops it, onProgress hears 0..1 */
export async function chatUpload(file, onProgress, holder = {}) {
  const job = r2Transfer({ onProgress: (n) => onProgress?.(Math.min(1, n / file.size)) })
  let cut = false
  holder.abort = () => { cut = true; job.stop() }
  try { return await job.chat(file) } catch (e) {
    if (cut) e.cancelled = true
    throw e
  }
}
