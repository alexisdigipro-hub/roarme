// roar-unfurl: the card under a link in a chat (Alex, 5 Dec 2026). A signed-in person asks { url }; the page is read
// (only http(s), public addresses only, at most 3 redirects, 512 KB, 6 s) and its title, description, picture and site
// name come back, kept 7 days in roar_link_cache for everyone. Nothing about who asked is stored.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } })
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const privateV4 = (ip: string) => {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((x) => isNaN(x))) return true
  return p[0] === 10 || p[0] === 127 || p[0] === 0 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || p[0] >= 224
}
const privateV6 = (ip: string) => { const s = ip.toLowerCase(); return s === '::1' || s === '::' || s.startsWith('fc') || s.startsWith('fd') || s.startsWith('fe80') || s.startsWith('::ffff:') }
async function safeHost(host: string) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) return false
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return !privateV4(h)
  if (h.includes(':')) return !privateV6(h)
  try {
    const a = await Deno.resolveDns(h, 'A').catch(() => [] as string[])
    const aaaa = await Deno.resolveDns(h, 'AAAA').catch(() => [] as string[])
    if (!a.length && !aaaa.length) return false
    return a.every((x) => !privateV4(x)) && aaaa.every((x) => !privateV6(x))
  } catch { return false }
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/\s+/g, ' ').trim()
function meta(html: string, keys: string[]) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i')
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i')
    const m = html.match(re1) || html.match(re2)
    if (m && m[1].trim()) return decode(m[1])
  }
  return ''
}

async function read(start: string) {
  let url = start
  for (let hop = 0; hop < 4; hop++) {
    const u = new URL(url)
    if (!/^https?:$/.test(u.protocol) || !(await safeHost(u.hostname))) throw new Error('not allowed')
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 6000)
    const r = await fetch(url, { redirect: 'manual', signal: ac.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; RoarMeBot/1.0; +https://roarme.app)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'el,en;q=0.8' } }).finally(() => clearTimeout(t))
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location')!, url).toString(); await r.body?.cancel(); continue }
    if (!r.ok) throw new Error(`status ${r.status}`)
    const type = r.headers.get('content-type') || ''
    if (/^image\//.test(type)) { await r.body?.cancel(); return { url, final: url, image: url, title: '', desc: '', site: u.hostname.replace(/^www\./, '') } }
    if (!/html/.test(type)) { await r.body?.cancel(); throw new Error('not a page') }
    const reader = r.body!.getReader(); const chunks: Uint8Array[] = []; let n = 0
    while (n < 512 * 1024) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; if (new TextDecoder().decode(value).includes('</head>')) break }
    await reader.cancel().catch(() => {})
    const buf = new Uint8Array(n); let o = 0; for (const c of chunks) { buf.set(c.subarray(0, Math.min(c.length, n - o)), o); o += c.length; if (o >= n) break }
    const html = new TextDecoder().decode(buf)
    const title = meta(html, ['og:title', 'twitter:title']) || decode((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '')
    const desc = meta(html, ['og:description', 'twitter:description', 'description'])
    let image = meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src'])
    if (image) { try { image = new URL(image, url).toString(); if (!/^https:/.test(image)) image = '' } catch { image = '' } }
    const site = meta(html, ['og:site_name']) || u.hostname.replace(/^www\./, '')
    return { url: start, final: url, title: title.slice(0, 200), desc: desc.slice(0, 300), image, site: site.slice(0, 80) }
  }
  throw new Error('too many redirects')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const auth = req.headers.get('authorization') || ''
  const { data: who } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  if (!who?.user) return json({ error: 'sign in' }, 401)
  let url = ''
  try { url = String((await req.json()).url || '').trim().slice(0, 2000) } catch { return json({ error: 'bad body' }, 400) }
  if (!/^https?:\/\//i.test(url)) url = url.startsWith('www.') ? `https://${url}` : ''
  if (!url) return json({ error: 'no url' }, 400)
  const { data: kept } = await sb.from('roar_link_cache').select('data, at').eq('url', url).maybeSingle()
  // a RoarTransfer link with only the site's plain picture is asked again after two minutes: its own picture is made a
  // little after the link (Alex, 7 Dec: the link kept the plain picture for a week)
  const plain = /^https?:\/\/(www\.)?roartransfer\.com\//i.test(url) && /\/og\.jpg$/.test(String(kept?.data?.image || ''))
  if (kept && Date.now() - new Date(kept.at).getTime() < (plain ? 12e4 : 7 * 864e5)) return json(kept.data)
  try {
    const card = await read(url)
    await sb.from('roar_link_cache').upsert({ url, data: card, at: new Date().toISOString() })
    return json(card)
  } catch (e) {
    const empty = { url, title: '', desc: '', image: '', site: '', none: true }
    await sb.from('roar_link_cache').upsert({ url, data: empty, at: new Date(Date.now() - 6 * 864e5).toISOString() })
    return json(empty)
  }
})
