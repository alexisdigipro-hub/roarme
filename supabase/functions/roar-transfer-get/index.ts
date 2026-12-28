// RoarTransfer's download link (Alex, 16 Oct): whoever has the link (?t=token) gets the file's name, size and expiry,
// and a download address good for one hour. Nothing else is reachable: the token must be in roar_transfer_links, and
// it stops working when its days are up. Files are in Supabase Storage (roar-transfers, from the chats) or, since
// 21 Oct, in Cloudflare R2 (store 'r2', roartransfer.com, Edge Function roartransfer-r2), or since 22 Oct only in the
// hub's pCloud (store 'pcloud', Alex's own transfers, Edge Function roar-pcloud).
// The download address carries the file's own name encoded exactly once, so Greek names come down as they are.
// Download limits (Alex, 23 Oct; supabase/transfer-limits.sql): a file on R2 is not handed out directly any more. Its
// download address is this function again with &dl=1, which counts the download here (roar_transfer_hit, which also
// sends the "downloaded" email) and only then sends the browser on to R2; once max_downloads is reached the file is
// shown as used and its address goes back to its own page.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-rt-password', 'Access-Control-Allow-Methods': 'GET, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// the account id alone, even when the secret holds the whole S3 address (https://<id>.r2.cloudflarestorage.com)
const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const r2At = (key: string) => /(^|\/)\.\.?(\/|$)/.test(key) ? 'https://invalid.invalid/' : `https://${account}.r2.cloudflarestorage.com/roartransfer/${key.split('/').map(encodeURIComponent).join('/')}`
async function r2Url(key: string, query: Record<string, string>, expires = 3600) {
  const u = new URL(r2At(key))
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v)
  u.searchParams.set('X-Amz-Expires', String(expires))
  return (await r2.sign(new Request(u), { aws: { signQuery: true } })).url
}
const PAGE = 'https://roartransfer.com/'
const SELF = `${Deno.env.get('SUPABASE_URL')}/functions/v1/roar-transfer-get`
// a Pro's brand (Alex, 25 Oct; supabase/transfer-pro-plus.sql): their name, logo and backgrounds on their links' pages,
// while they are Pro (an admin, or a row in roar_transfer_pro still running)
// deno-lint-ignore no-explicit-any
async function brandOf(sb: any, id: string | null) {
  if (!id) return null
  const { data: p } = await sb.from('roar_transfer_pro').select('*').eq('user_id', id).maybeSingle()
  const st = p?.brand_style || {}
  if (!p || !(p.brand_name || p.brand_logo || (p.brand_bgs || []).length || st.accent)) return null
  const { data: a } = await sb.from('roar_admins').select('user_id').eq('user_id', id).maybeSingle()
  if (!a && p.until && new Date(p.until).getTime() <= Date.now()) return null
  // their look (supabase/transfer-brand-style.sql): colour, how solid the card is, the face; not whether they wear it
  const style = { accent: st.accent || '', glass: st.glass ?? null, font: st.font || '' }
  return { name: p.brand_name || '', logo: p.brand_logo || '', bgs: p.brand_bgs || [], style }
}
// One last time (Alex, 26 Oct; supabase/transfer-grace.sql): a link sent from a Free account (its files under free/<id>/
// or week/<id>/; not Pro, not FastTransfer) is kept GRACE past its end, quietly, and someone who makes a NEW account in
// that time (created after the link ended) can take each file once. An account that already existed gets nothing.
// roartransfer-r2's sweep keeps those files that long. The page never says how long.
const GRACE = 3 * 864e5
// deno-lint-ignore no-explicit-any
const inGrace = (f: any) => f.store === 'r2' && !!f.created_by && !f.stopped_at && /^(free|week)\//.test(f.path || '') && !/^free\/guest\//.test(f.path || '')
  && new Date(f.expires_at).getTime() <= Date.now() && new Date(f.expires_at).getTime() > Date.now() - GRACE
// deno-lint-ignore no-explicit-any
const used = (f: any) => f.max_downloads != null && (f.downloads || 0) >= f.max_downloads
// The admins open every link while its time runs (Alex, 2 Nov: "as admin I want to open any link users send, even past
// its download limit, as long as it has not expired; above all the Free ones"): no password, no download limit, their own
// downloads not counted. A file's address then carries an admin ticket in &c= (shaped like a claim id, so roartransfer.com's
// Worker passes it on for Download all): an HMAC of the token and a 6-hour slot under the service key, good for that slot
// and the next, and only ever for a link that has not ended.
const SLOT = 6 * 36e5
async function adminTicket(t: string, slot = Math.floor(Date.now() / SLOT)) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const h = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`admin-dl:${t}:${slot}`))), (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}
// A password covers every file of the upload (security check, 15 Nov 2026): a file's own link, a resend of it and its
// download address all need it. Once the password is right, each file's address carries a password ticket in &c= (as
// the admin's, an HMAC of the token and a 6-hour slot), so the file's token alone downloads nothing.
async function pwTicket(t: string, slot = Math.floor(Date.now() / SLOT)) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const h = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`pw-dl:${t}:${slot}`))), (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}
async function isPwTicket(t: string, c: string) {
  const now = Math.floor(Date.now() / SLOT)
  return c === await pwTicket(t, now) || c === await pwTicket(t, now - 1)
}
// the upload with a password that holds any of these files (its token and hash), or null
// deno-lint-ignore no-explicit-any
async function pwGuard(sb: any, tokens: string[]): Promise<{ token: string, password_hash: string } | null> {
  if (!tokens.length) return null
  const { data } = await sb.from('roar_transfer_bundles').select('token, password_hash').overlaps('tokens', tokens).not('password_hash', 'is', null).order('created_at', { ascending: true }).limit(1)
  return data && data[0] ? data[0] : null
}
// the password check with its limits: 10 wrong tries from one address, or 300 from anywhere (so nobody can lock the
// real recipient out with a few tries), in 15 minutes
// (supabase/transfer-security.sql); null when it is right, else the answer to give
// deno-lint-ignore no-explicit-any
async function pwCheck(sb: any, req: Request, q: URLSearchParams, g: { token: string, password_hash: string }, head: any, expires: string) {
  // in the header x-rt-password (15 Nov 2026: kept out of addresses and their logs); ?p= still works for older pages
  const given = req.headers.get('x-rt-password') || q.get('p') || ''
  if (!given) return json({ ...head, expires, error: 'password' }, 401)
  const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  const since = new Date(Date.now() - 15 * 6e4).toISOString()
  const { count: mineWrong } = await sb.from('roar_transfer_pw_fails').select('id', { count: 'exact', head: true }).eq('token', g.token).eq('ip', ip).gte('at', since)
  const { count: allWrong } = await sb.from('roar_transfer_pw_fails').select('id', { count: 'exact', head: true }).eq('token', g.token).gte('at', since)
  if ((mineWrong || 0) >= 10 || (allWrong || 0) >= 300) return json({ ...head, expires, error: 'password', slow: true }, 429)
  if ((await sha(`${g.token}:${given}`)) !== g.password_hash) {
    await sb.from('roar_transfer_pw_fails').insert({ token: g.token, ip })
    return json({ ...head, expires, error: 'password', wrong: true }, 401)
  }
  return null
}
async function isTicket(t: string, c: string) {
  const now = Math.floor(Date.now() / SLOT)
  return c === await adminTicket(t, now) || c === await adminTicket(t, now - 1)
}
// Awaiting payment (Alex, 10 Nov 2026; supabase/transfer-paylock.sql): a sender locks a link until the client has paid.
// While pay_lock is on, nobody but an admin gets a file's address or preview: the page gets who sent it, the title and
// the file names (error 'payment', locked_payment), ?dl=1 goes back to the page, and an ended link gives no last
// download. Turning it off works at once. Before that SQL has run there is no column, so nothing is locked; any other
// error counts as locked.
// deno-lint-ignore no-explicit-any
async function payLocked(sb: any, table: string, tokens: string[]): Promise<Set<string>> {
  if (!tokens.length) return new Set()
  const { data, error } = await sb.from(table).select('token').in('token', tokens).eq('pay_lock', true)
  if (error) return error.code === '42703' ? new Set() : new Set(tokens)
  return new Set((data || []).map((r: { token: string }) => r.token))
}
// attachment with the real name: a plain ASCII one for old browsers, the UTF-8 one for the rest
const disposition = (name: string) => `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`
// R2's answer for a download; ?o=1 (the page on an iPhone or iPad, Alex 14 Nov) also says it is plain bytes, since Safari
// opens a video in its player even with "attachment"; plain bytes it can only save, to Files, under the file's own name
const dlHead = (q: URLSearchParams, name: string) => {
  const h: Record<string, string> = { 'response-content-disposition': disposition(name) }
  if (q.get('o') === '1') h['response-content-type'] = 'application/octet-stream'
  return h
}

// how long a download's address holds: six hours, two days for a file past 50 GB (26 Dec 2026: Pro sends up to 500 GB)
const hold = (f: any) => (Number(f.size) > 50 * 1024 ** 3 ? 48 : 6) * 3600

// the same rule as the database (28 Dec 2026): an account with two-step verification counts as signed in only after its
// code, and a suspended one never; roar_aal_ok() answers for the caller's own token, and no answer is a no
async function fullIn(jwt: string): Promise<boolean> {
  try {
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/roar_aal_ok`, { method: 'POST', headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') || '', Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' }, body: '{}' })
    return r.ok && (await r.json()) === true
  } catch { return false }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const q = new URL(req.url).searchParams
  const t = q.get('t') || ''
  if (!/^[A-Za-z0-9]{6,32}$/.test(t)) return json({ error: 'not_found' }, 404)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  // the link's preview (Alex, 25 Oct): what roartransfer.com's Cloudflare Worker puts in the page's Open Graph tags when
  // the link is pasted in WhatsApp, Messenger, iMessage, Slack… (?meta=1), and its picture (?og=1, og/<token>.jpg in R2,
  // made by the page from the first video or picture; roartransfer-r2 never keeps one for a transfer with a password).
  // Nothing here counts as a download or a view.
  if (q.get('meta') === '1' || q.get('og') === '1') {
    const meta = await preview(sb, t)
    // coverKey names the upload's own link, which may hold more files: never sent out
    if (q.get('meta') === '1') return new Response(JSON.stringify({ ...meta, coverKey: undefined }), { status: meta.gone ? 410 : 200, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } })
    // the picture made when it was sent, else the sender's own background (a Pro's brand)
    const r = meta.cover ? await fetch(meta.coverUrl || await r2Url(meta.coverKey || `og/${t}.jpg`, {})) : null
    if (!r || !r.ok) return new Response('not found', { status: 404, headers: cors })
    return new Response(r.body, { headers: { ...cors, 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } })
  }
  // a download of one R2 file: count it, then on to R2 (six hours, so a big file can finish and resume)
  if (q.get('dl') === '1') {
    const { data: f } = await sb.from('roar_transfer_links').select('token, path, name, size, expires_at, store, downloads, max_downloads, created_by, stopped_at').eq('token', t).maybeSingle()
    const page = `${PAGE}${t}`
    const c = q.get('c') || ''
    // an admin's download: any live link, past its limit, not counted
    if (f && f.store === 'r2' && c && !f.stopped_at && new Date(f.expires_at).getTime() > Date.now() && await isTicket(t, c)) {
      const to = await r2Url(f.path, dlHead(q, f.name || 'file'), hold(f))
      return new Response(null, { status: 302, headers: { ...cors, Location: to, 'Cache-Control': 'no-store' } })
    }
    // awaiting payment: no file, back to the link's page (which says so)
    if (f && (await payLocked(sb, 'roar_transfer_links', [t])).has(t)) return Response.redirect(page, 302)
    // the one last download of an ended link: its claim, once
    if (f && c && inGrace(f) && /^[0-9a-f-]{36}$/.test(c)) {
      const { data: cl } = await sb.from('roar_transfer_claims').update({ used_at: new Date().toISOString() }).eq('id', c).eq('token', t).is('used_at', null).select('id').maybeSingle()
      if (!cl) return Response.redirect(page, 302)
      const to = await r2Url(f.path, dlHead(q, f.name || 'file'), hold(f))
      return new Response(null, { status: 302, headers: { ...cors, Location: to, 'Cache-Control': 'no-store' } })
    }
    if (!f || f.store !== 'r2' || new Date(f.expires_at).getTime() <= Date.now() || used(f)) return Response.redirect(page, 302)
    // a file of an upload with a password: only with the ticket its page got once the password was right
    if (!(c && await isPwTicket(t, c)) && await pwGuard(sb, [t])) return Response.redirect(page, 302)
    // counted with the country and device of whoever downloads (Cloudflare's header in front of Supabase)
    if (req.method === 'GET') await sb.rpc('roar_transfer_hit', { t, dl: true, country: req.headers.get('cf-ipcountry'), agent: req.headers.get('user-agent') })
    const to = await r2Url(f.path, dlHead(q, f.name || 'file'), hold(f))
    return new Response(null, { status: 302, headers: { ...cors, Location: to, 'Cache-Control': 'no-store' } })
  }
  // who is asking (signed in on the download page), for the one last download
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const me = jwt && jwt.split('.').length === 3 && (await fullIn(jwt)) ? (await sb.auth.getUser(jwt)).data?.user || null : null
  const admin = me ? !!(await sb.from('roar_admins').select('user_id').eq('user_id', me.id).maybeSingle()).data : false
  const { data: link } = await sb.from('roar_transfer_links').select('token, path, name, size, type, expires_at, store, downloads, max_downloads, created_by, stopped_at').eq('token', t).maybeSingle()
  if (link) {
    // who sent it, on a file's own link too (Alex, 25 Oct: it said "Someone" on a link copied from My transfers); a Pro
    // with a brand name sends as that name ("THEMADLIONS sent you")
    const { data: lp } = link.created_by ? await sb.from('roar_profiles').select('display_name, username').eq('id', link.created_by).maybeSingle() : { data: null }
    const lb = await brandOf(sb, link.created_by)
    const info = { name: link.name, size: link.size, type: link.type, expires: link.expires_at, from: lb?.name || lp?.display_name || (lp?.username ? '@' + lp.username : ''), brand: lb }
    // awaiting payment: what it is, never where it is (an ended one gives no last download either)
    if (!admin && (await payLocked(sb, 'roar_transfer_links', [t])).has(t)) {
      if (new Date(link.expires_at).getTime() <= Date.now()) return json({ ...info, error: 'expired', grace: false }, 410)
      return json({ ...info, error: 'payment', locked_payment: true, files: [{ token: link.token, name: link.name, size: link.size, type: link.type }] }, 423)
    }
    // a file of an upload with a password asks for that password on its own link too (its sender excepted)
    if (!admin && !(me && me.id === link.created_by)) {
      const g = await pwGuard(sb, [t])
      if (g) {
        const no = await pwCheck(sb, req, q, g, { from: info.from, brand: lb }, link.expires_at)
        if (no) return no
      }
    }
    if (new Date(link.expires_at).getTime() <= Date.now()) {
      const last = await lastOnes(sb, [link], me)
      if (last.files.length) return json({ ...info, ...last.files[0], last: true, expires: new Date(new Date(link.expires_at).getTime() + GRACE).toISOString() })
      return json({ ...info, error: 'expired', grace: last.grace }, 410)
    }
    const one = await addresses(sb, link, admin)
    if (!one) return json({ ...info, error: 'expired' }, 410)
    return json({ ...info, ...one })
  }
  // one link for a whole upload (roartransfer.com, Alex 21 Oct): every file still alive, each with its own address
  const { data: bundle } = await sb.from('roar_transfer_bundles').select('tokens, expires_at, title, message, password_hash, created_by, folder').eq('token', t).maybeSingle()
  if (!bundle) return json({ error: 'not_found' }, 404)
  // who sent it, the title and the message (roartransfer.com, Alex 21 Oct); with a password, nothing else until it is right
  const { data: p } = bundle.created_by ? await sb.from('roar_profiles').select('display_name, username').eq('id', bundle.created_by).maybeSingle() : { data: null }
  const bb = await brandOf(sb, bundle.created_by)
  const head = { bundle: true, folder: !!bundle.folder, title: bundle.title || '', from: bb?.name || p?.display_name || (p?.username ? '@' + p.username : ''), brand: bb }
  // its own password, or the password of the first upload of these files (a resend carries it on)
  const guard = bundle.password_hash ? { token: t, password_hash: bundle.password_hash } : await pwGuard(sb, bundle.tokens || [])
  if (guard && !admin && !(me && me.id === bundle.created_by)) {
    const no = await pwCheck(sb, req, q, guard, head, bundle.expires_at)
    if (no) return no
  }
  const { data: rows } = await sb.from('roar_transfer_links').select('token, path, name, size, type, expires_at, store, downloads, max_downloads, created_by, stopped_at').in('token', bundle.tokens)
  const live = (rows || []).filter((r: any) => new Date(r.expires_at).getTime() > Date.now())
    .sort((a: any, b: any) => bundle.tokens.indexOf(a.token) - bundle.tokens.indexOf(b.token))
  // awaiting payment (the upload's link, or any of its files): the names and sizes, no addresses, no last download
  if (!admin && ((await payLocked(sb, 'roar_transfer_bundles', [t])).size || (await payLocked(sb, 'roar_transfer_links', bundle.tokens || [])).size)) {
    if (!live.length) return json({ ...head, expires: bundle.expires_at, error: 'expired', grace: false }, 410)
    return json({ ...head, expires: bundle.expires_at, error: 'payment', locked_payment: true,
      files: live.map((r: any) => ({ token: r.token, name: r.name, size: r.size, type: r.type, expires: r.expires_at })) }, 423)
  }
  Object.assign(head, { message: bundle.message || '' })
  // a folder's link (Alex, 6 Dec: "it must show me the folder, whatever is in it"): always the folder, never an ended
  // transfer; what is in it now, and an empty folder when nothing in it is alive
  // its ended files stay in it, greyed, with no address
  // deno-lint-ignore no-explicit-any
  const ended = bundle.folder ? (rows || []).filter((r: any) => !r.stopped_at && new Date(r.expires_at).getTime() <= Date.now())
    .sort((a: any, b: any) => bundle.tokens.indexOf(a.token) - bundle.tokens.indexOf(b.token))
    .map((r: any) => ({ token: r.token, name: r.name, size: r.size, type: r.type, expires: r.expires_at, url: '', view: '', ended: true })) : []
  if (bundle.folder && !live.length) return json({ ...head, expires: null, files: ended })
  // stopped by its sender: its title and message stop with it (28 Dec 2026)
  if (!live.length && (rows || []).length && (rows || []).every((r: any) => r.stopped_at)) Object.assign(head, { title: '', message: '' })
  if (!live.length) {
    // ended: one last download for someone signed in, within GRACE, if the sender has an account
    const last = await lastOnes(sb, (rows || []).sort((a: any, b: any) => bundle.tokens.indexOf(a.token) - bundle.tokens.indexOf(b.token)), me)
    if (last.files.length) return json({ ...head, last: true, expires: new Date(Date.parse(bundle.expires_at) + GRACE).toISOString(), files: last.files })
    return json({ ...head, expires: bundle.expires_at, error: 'expired', grace: last.grace }, 410)
  }
  // deno-lint-ignore no-explicit-any
  const files: any[] = []
  for (const r of live) {
    const one = await addresses(sb, r, admin)
    if (one) files.push({ token: r.token, name: r.name, size: r.size, type: r.type, expires: r.expires_at, ...one })
  }
  if (!files.length && bundle.folder) return json({ ...head, expires: null, files: ended })
  if (!files.length) return json({ ...head, expires: bundle.expires_at, error: 'expired' }, 410)
  return json({ ...head, expires: files.reduce((a, f) => (f.expires > a ? f.expires : a), files[0].expires), files: files.concat(ended) })
})

// who sent it, what and until when, for a link's preview; a password-protected transfer shows only who sent it
// deno-lint-ignore no-explicit-any
async function preview(sb: any, t: string) {
  const now = Date.now()
  const kind = (types: string[]) => types.length && types.every((x) => /^video\//.test(x)) ? 'video' : types.length && types.every((x) => /^image\//.test(x)) ? 'image' : 'files'
  const { data: link } = await sb.from('roar_transfer_links').select('name, size, type, expires_at, created_by').eq('token', t).maybeSingle()
  if (link) {
    const gone = new Date(link.expires_at).getTime() <= now
    const { data: lp } = link.created_by ? await sb.from('roar_profiles').select('display_name, username').eq('id', link.created_by).maybeSingle() : { data: null }
    const lb = await brandOf(sb, link.created_by)
    if (await pwGuard(sb, [t])) return { title: '', from: lb?.name || lp?.display_name || (lp?.username ? '@' + lp.username : ''), names: [], count: 1, size: Number(link.size || 0), kind: kind([link.type || '']), expires: link.expires_at, locked: true, cover: false, gone }
    // a file's own link shows its picture too (Alex, 5 Dec: "why no picture from the video"), made by the page into
    // og/<token>.jpg (roartransfer-cover); none while it waits for payment
    const paid1 = !(await payLocked(sb, 'roar_transfer_links', [t])).size
    let h1 = paid1 && !gone ? await r2.fetch(r2At(`og/${t}.jpg`), { method: 'HEAD' }).catch(() => null) : null
    // none of its own: the picture of the upload it was sent in (Alex, 7 Dec: a file's own link pasted in a chat showed
    // the plain RoarTransfer picture, while its upload had one), when this file is that upload's first or only file
    let coverKey = ''
    if (paid1 && !gone && !h1?.ok) {
      const { data: bs } = await sb.from('roar_transfer_bundles').select('token, tokens').contains('tokens', [t]).is('password_hash', null).order('created_at', { ascending: true }).limit(8)
      // deno-lint-ignore no-explicit-any
      const mine = (bs || []).filter((x: any) => (x.tokens || [])[0] === t)
      // deno-lint-ignore no-explicit-any
      const locked = await payLocked(sb, 'roar_transfer_bundles', mine.map((x: any) => x.token))
      for (const x of mine) {
        if (locked.has(x.token)) continue
        const hb = await r2.fetch(r2At(`og/${x.token}.jpg`), { method: 'HEAD' }).catch(() => null)
        if (hb?.ok) { h1 = hb; coverKey = `og/${x.token}.jpg`; break }
      }
    }
    return { title: '', from: lb?.name || lp?.display_name || (lp?.username ? '@' + lp.username : ''), names: [link.name || 'file'], count: 1, size: Number(link.size || 0), kind: kind([link.type || '']), expires: link.expires_at, locked: false, cover: !!h1?.ok, coverKey, gone }
  }
  const { data: bundle } = await sb.from('roar_transfer_bundles').select('tokens, expires_at, title, password_hash, created_by, folder').eq('token', t).maybeSingle()
  if (!bundle) return { gone: true, cover: false }
  const { data: p } = bundle.created_by ? await sb.from('roar_profiles').select('display_name, username').eq('id', bundle.created_by).maybeSingle() : { data: null }
  const brand = await brandOf(sb, bundle.created_by)
  const from = brand?.name || p?.display_name || (p?.username ? '@' + p.username : '')
  const locked = !!bundle.password_hash || !!(await pwGuard(sb, bundle.tokens || []))
  // awaiting payment: no picture in the preview either
  const paid = !(await payLocked(sb, 'roar_transfer_bundles', [t])).size
  const { data: rows } = await sb.from('roar_transfer_links').select('token, name, size, type, expires_at').in('token', bundle.tokens)
  const live = (rows || []).filter((r: any) => new Date(r.expires_at).getTime() > now)
    .sort((a: any, b: any) => bundle.tokens.indexOf(a.token) - bundle.tokens.indexOf(b.token))
  // nothing alive in it: no title and no picture, whoever still has its address (28 Dec 2026)
  const over = !live.length && !bundle.folder
  const head = over ? null : await r2.fetch(r2At(`og/${t}.jpg`), { method: 'HEAD' }).catch(() => null)
  const own = !locked && paid && !over && !head?.ok && brand?.bgs?.length ? brand.bgs[0] : ''
  return {
    brand: brand?.name || '', coverUrl: own,
    title: locked || over ? '' : bundle.title || '', from, locked, gone: !live.length && !bundle.folder, folder: !!bundle.folder,
    names: locked ? [] : live.slice(0, 3).map((r: any) => r.name || 'file'), count: live.length,
    size: live.reduce((a: number, r: any) => a + Number(r.size || 0), 0), kind: kind(live.map((r: any) => r.type || '')),
    expires: bundle.expires_at, cover: !locked && paid && (!!head?.ok || !!own),
  }
}

// the files of an ended link that can still be taken once: `grace` says there are some (the page then offers to sign
// up); with someone signed in whose account is newer than the link's end, each gets a claim and an address good for one
// download (or `used` once taken); an older account gets neither the offer nor the files
// deno-lint-ignore no-explicit-any
async function lastOnes(sb: any, rows: any[], me: any): Promise<{ grace: boolean, files: any[] }> {
  const born = me?.created_at ? new Date(me.created_at).getTime() : 0
  const ok: any[] = []
  for (const r of rows) {
    if (!inGrace(r) || (me && born <= new Date(r.expires_at).getTime())) continue
    const h = await r2.fetch(r2At(r.path), { method: 'HEAD' }).catch(() => null)
    if (h?.ok) ok.push(r)
  }
  const uid = me?.id || ''
  if (!ok.length || !uid) return { grace: ok.length > 0, files: [] }
  const files: any[] = []
  for (const r of ok) {
    await sb.from('roar_transfer_claims').upsert({ token: r.token, user_id: uid }, { onConflict: 'token,user_id', ignoreDuplicates: true })
    const { data: cl } = await sb.from('roar_transfer_claims').select('id, used_at').eq('token', r.token).eq('user_id', uid).maybeSingle()
    const usedUp = !cl || !!cl.used_at
    files.push({ token: r.token, name: r.name, size: r.size, type: r.type, expires: r.expires_at,
      url: usedUp ? '' : `${SELF}?t=${encodeURIComponent(r.token)}&dl=1&c=${cl.id}`, view: '', used: usedUp, left: usedUp ? 0 : 1, counted: true })
  }
  return { grace: true, files }
}

// a file's download address (with its real name) and, for a video, a picture or audio, one to play it
// deno-lint-ignore no-explicit-any
async function addresses(sb: any, link: any, admin = false): Promise<{ url: string, view: string } | null> {
  // never SVG (it can carry code), and no full preview of a file with a download limit: the preview is the whole file,
  // so it would be a download that is not counted (security check, Alex 26 Oct); Pro and unlimited links keep it
  const media = /^(video|audio|image)\//.test(link.type) && !/svg/i.test(link.type)
  // kept only in the hub's pCloud (Alex, 22 Oct): pCloud's direct address works only for the browser that asks for it,
  // so the page gets the public link's code and asks pCloud itself (getpublinkdownload); url is pCloud's own page
  if (link.store === 'pcloud') {
    const [host, code] = String(link.path).split('|')
    if (!code) return null
    return { url: `https://${host === 'api.pcloud.com' ? 'u' : 'e'}.pcloud.link/publink/show?code=${encodeURIComponent(code)}`, view: '', pcloud: { host, code } } as any
  }
  if (link.store === 'r2' && admin) {
    const url = `${SELF}?t=${encodeURIComponent(link.token)}&dl=1&c=${await adminTicket(link.token)}`
    const view = media ? await r2Url(link.path, { 'response-content-type': link.type }) : ''
    return { url, view, counted: true, left: null, admin: true } as any
  }
  if (link.store === 'r2') {
    const left = link.max_downloads == null ? null : Math.max(0, link.max_downloads - (link.downloads || 0))
    if (left === 0) return { url: '', view: '', used: true, left } as any
    const url = `${SELF}?t=${encodeURIComponent(link.token)}&dl=1&c=${await pwTicket(link.token)}`
    const view = media && link.max_downloads == null ? await r2Url(link.path, { 'response-content-type': link.type }) : ''
    return { url, view, counted: true, left } as any
  }
  const { data: signed } = await sb.storage.from('roar-transfers').createSignedUrl(link.path, 3600)
  const { data: play } = media ? await sb.storage.from('roar-transfers').createSignedUrl(link.path, 3600) : { data: null }
  if (!signed?.signedUrl) return null
  const url = new URL(signed.signedUrl)
  url.searchParams.delete('download')
  return { url: `${url.toString()}&download=${encodeURIComponent(link.name || 'file')}`, view: play?.signedUrl || '' }
}

async function sha(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('')
}
