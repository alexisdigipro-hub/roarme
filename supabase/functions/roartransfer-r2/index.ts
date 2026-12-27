// RoarTransfer on Cloudflare R2 (Alex, 21 Oct 2026: its own domain roartransfer.com and its own storage, so
// RoarMe keeps its room). The page never holds a key: it asks here, signed in with its RoarMe account, and gets
// short-lived signed addresses for each 16 MB piece of a file, which it sends straight to R2 (bucket roartransfer).
// When every piece is up, this puts the file together and makes its download link (roar_transfer_links, store 'r2').
// Files go to free/<account id>/… (7-day ones to week/<account id>/…); the hourly sweep below deletes each one as soon as its link has ended (R2's own
// lifecycle rule, free/ after 6 days (3 past the longest Free link, Alex 26 Oct), pro/ after 30, stays as a backstop).
// Secrets (Supabase > Edge Functions > Secrets): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY; RESEND_API_KEY for email.
// Pro (26 Dec 2026, supabase/transfer-space.sql): one space of 500 GB shared by the Studio, what they sent and what they
// received; a transfer may be as big as what is left of it, for 1, 3, 7 days or the days left of what they paid for
// (a yearly one: 30 days and 3 months too). No download limit, under pro/<id>/.
// Free (Alex, 21 Oct): 1 day up to 5 GB, or 3 days up to 3 GB. One link per upload (bundle) with an optional title,
// message, password, emails to the people it is for, and an email to the sender when someone downloads.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const BUCKET = 'roartransfer'
const GB = 1024 ** 3
// 7 days up to 1 GB (Alex, 23 Oct); those go under week/, which R2's 6-day rule on free/ does not touch: the hourly sweep
// deletes them when their link ends
const plan = (days: unknown) => (Number(days) === 1 ? { days: 1, max: 5 * GB } : Number(days) === 7 ? { days: 7, max: 1 * GB } : { days: 3, max: 3 * GB })
// Pro (Alex, 26 Dec 2026): roar_transfer_space says how much of the 500 GB is left and how long a link may last. R2's own
// rule on pro/ (125 days) only backs up the hourly sweep, which follows the link as for everyone.
type Space = { pro: boolean, admin: boolean, until: string | null, billing: string, limit: number | null, used: number, left: number,
  studio: number, sent: number, received: number, bin: number, daysLeft: number | null, days: number[], most: number }
async function spaceOf(id: string): Promise<Space> {
  const { data, error } = await sb.rpc('roar_transfer_space', { u: id })
  if (error || !data) throw new Error(error?.message || 'no space')
  return data as Space
}
// an app that asks for longer than they may (30 days with 12 left) gets the longest they may
const proDays = (days: unknown, s: Space) => Math.min(Math.max(1, Math.round(Number(days)) || 7), s.most)
// past a week a link ends with what they paid for, not some hours after it
const proEnd = (d: number, s: Space) => { const t = Date.now() + d * 864e5; return d > 7 && s.until ? Math.min(t, Math.max(Date.now() + 7 * 864e5, new Date(s.until).getTime())) : t }
// in GB as a Mac counts them, like the space itself
const gb = (n: number) => { const g = n / 1e9; return g >= 10 ? String(Math.floor(g)) : (Math.floor(g * 10) / 10).toString() }
// one transfer, however much space there is (Alex, 26 Dec 2026)
const SEND = 200e9
const room = (s: Space) => Math.min(s.left, SEND)
const full = (s: Space, size = 0) => size > SEND && s.left >= SEND ? json({ error: `One transfer can be up to ${gb(SEND)} GB.`, space: s }, 400) : json({ error: s.left < 1e8 ? `Your ${gb(s.limit || 0)} GB are full. Delete something from the Studio or your transfers to make room.` : `You have ${gb(s.left)} GB left of your ${gb(s.limit || 0)} GB.`, space: s }, 400)
const dayText = (d: number) => (d === 1 ? '1 day' : `${d} days`)
// without an account (Alex, 21 Oct: a way to get to know us): link only, 24 hours, up to 1 GB, 3 transfers a day
const GUEST = { days: 1, max: 1 * GB, perDay: 3, downloads: 1 }
// downloads per file with an account (Alex, 23 Oct: something for Pro to lift later)
const FREE_DOWNLOADS = 5
// a Free account sends up to 15 GB in 24 hours (Alex, 26 Oct); Pro and the admins without a daily limit
const FREE_PER_DAY = 15 * GB
// emails to the people a transfer is for, in 24 hours (security check, Alex 26 Oct: so nobody uses us to send spam)
const MAILS_PER_DAY = { free: 50, pro: 200, fresh: 10 }
// an account younger than this sends at most MAILS_PER_DAY.fresh (security check, 15 Nov 2026: no spam or phishing from
// noreply@themadlions.com through new accounts)
const FRESH_DAYS = 7
// RoarMe Pro (Alex, 26 Dec 2026; supabase/roarme-pro.sql): the app says app: 'roarme'. Free there sends up to 1 GB for 1 or
// 3 days (roartransfer.com keeps its own 5 GB); Pro up to 20 GB for 1, 3 or 7, under me/<id>/, and puts files up to 2 GB in
// its chats, under chat/<id>/, which have no link and no end: a message shows them. Both count in its 50 GB.
const ME = { max: 20 * GB, chat: 2 * GB, free: 1 * GB }
type MeSpace = { pro: boolean, limit: number, used: number, left: number, chat: number, transfers: number }
// the page sends files in 16 MB pieces; a file is never more pieces than its largest allowed size needs
const PART = 16 * 1024 * 1024
// R2 takes at most 10,000 pieces, so a file past 128 GB goes in pieces of 64 MB ('create' says which)
const BIG_PART = 64 * 1024 * 1024
const partOf = (size: number) => (size > 128 * GB ? BIG_PART : PART)
// Pro "Receive files" (Alex, 23 Oct; supabase/transfer-pro.sql): roartransfer.com/u/<slug> takes files for a Pro from
// anyone, without an account: up to 20 GB a file, kept 30 days, with limits per sender's address so it cannot be flooded
const INBOX = { max: 20 * GB, days: 30, perDayFiles: 200, perDayBytes: 100 * GB, perDaySends: 30 }
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/
const FROM = 'RoarTransfer <noreply@themadlions.com>'
const PAGE = 'https://roartransfer.com/'
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// the account id alone, even when the secret holds the whole S3 address (https://<id>.r2.cloudflarestorage.com)
const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const base = `https://${account}.r2.cloudflarestorage.com/${BUCKET}`
// never a path that climbs out of its folder (security check, 8 Nov 2026)
const at = (key: string) => { if (key.split('/').some((p) => p === '..' || p === '.')) throw new Error('bad key'); return `${base}/${key.split('/').map(encodeURIComponent).join('/')}` }
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function presign(method: string, key: string, query: Record<string, string> = {}, expires = 3600) {
  const u = new URL(at(key))
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v)
  u.searchParams.set('X-Amz-Expires', String(expires))
  return (await r2.sign(new Request(u, { method }), { aws: { signQuery: true } })).url
}
const tag = (xml: string, name: string) => (xml.match(new RegExp(`<${name}>([^<]*)</${name}>`)) || [])[1] || ''
// a file's own token is 12 characters; the link people share (the upload's) only 6, as short as it can be and still not
// guessable (Alex, 21 Oct): roartransfer.com/<token>. 56^6 is about 3 * 10^10, and a link lives a few days.
const newToken = (n = 12) => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => abc[x % abc.length]).join('')
}
const safeName = (n: string) => (n || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'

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
  // anything unexpected still answers with CORS, so the page shows the reason instead of "Load failed"
  try { return await handle(req) } catch (e) {
    console.error(e)
    return json({ error: 'RoarTransfer could not reach its storage. Try again in a minute.' }, 502)
  }
})

async function handle(req: Request): Promise<Response> {
  let b: Record<string, any> = {}
  try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
  // whether the keys are in place, without showing them
  if (b.action === 'health') {
    let reach = 0
    if (account) { try { reach = (await r2.fetch(`${base}?max-keys=1`)).status } catch { reach = -1 } }
    return json({ ok: !!(account && Deno.env.get('R2_ACCESS_KEY_ID') && Deno.env.get('R2_SECRET_ACCESS_KEY')), account: !!account, reach })
  }

  // "Report abuse" on the download page: anyone, no account; the admins hear of it by email
  if (b.action === 'report') {
    const t = String(b.token || '')
    if (!/^[A-Za-z0-9]{6,32}$/.test(t)) return json({ error: 'bad request' }, 400)
    const ip = clientIp(req)
    const { count } = await sb.from('roar_transfer_reports').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', new Date(Date.now() - 864e5).toISOString())
    if ((count || 0) >= 20) return json({ ok: true })
    const reason = String(b.reason || '').trim().slice(0, 1000)
    await sb.from('roar_transfer_reports').insert({ token: t, reason, ip })
    const { data: admins } = await sb.from('roar_admins').select('user_id')
    for (const a of admins || []) {
      const { data: u } = await sb.auth.admin.getUserById(a.user_id)
      if (u?.user?.email) await sendMail({ to: u.user.email, subject: 'RoarTransfer: a link was reported', html: frame(`<tr><td style="color:#ff8f86;font-size:13px;font-weight:700;padding-bottom:8px">A link was reported</td></tr><tr><td style="color:#ffffff;font-size:18px;font-weight:700;padding-bottom:14px;word-break:break-all">${PAGE}${t}</td></tr><tr><td style="padding-bottom:22px"><div style="color:#d9dde2;font-size:14px;line-height:1.55;padding:14px 18px;background:rgba(255,255,255,.06);border-radius:18px;white-space:pre-wrap">${esc(reason || '(no reason given)')}</div></td></tr><tr><td align="center" style="padding-bottom:10px">${button(PAGE + t, 'Open it', '#ffffff', '#111317')}</td></tr><tr><td align="center" style="color:#8b929b;font-size:12px">Check it in Admin, and delete it there if it breaks the rules.</td></tr>`), text: `A RoarTransfer link was reported: ${PAGE}${t}\n\n${reason || '(no reason given)'}` })
    }
    return json({ ok: true })
  }

  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: who } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } }
  const uid = who?.user?.id && (await fullIn(jwt)) ? who.user.id : undefined
  // Admin > Storage (Alex, 22 Oct: "how much room is left"): what is in the bucket right now, by kind, and the uploads
  // that never finished (they take room too until R2's 7-day rule clears them). Cloudflare gives 10 GB free.
  if (b.action === 'usage') {
    const { data: admin } = uid ? await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle() : { data: null }
    if (!admin) return json({ error: 'not allowed' }, 403)
    const u = { bytes: 0, files: 0, guest: 0, free: 0, pro: 0, other: 0, open: 0 }
    let next = ''
    for (let i = 0; i < 50; i++) {
      const r = await r2.fetch(`${base}?list-type=2&max-keys=1000${next ? '&continuation-token=' + encodeURIComponent(next) : ''}`)
      const xml = await r.text()
      if (!r.ok) return json({ error: `Could not read the storage (${r.status})` }, 502)
      for (const c of xml.split('<Contents>').slice(1)) {
        const key = tag(c, 'Key'), size = Number(tag(c, 'Size')) || 0
        u.bytes += size; u.files++
        if (key.startsWith('free/guest/')) u.guest += size; else if (key.startsWith('free/') || key.startsWith('week/')) u.free += size; else if (key.startsWith('pro/')) u.pro += size; else u.other += size
      }
      next = tag(xml, 'NextContinuationToken')
      if (tag(xml, 'IsTruncated') !== 'true' || !next) break
    }
    const up = await r2.fetch(`${base}?uploads`)
    if (up.ok) u.open = ((await up.text()).match(/<Upload>/g) || []).length
    return json({ ...u, included: 10 * GB })
  }

  // Sweep (Alex, 23 Oct: "the links have expired but the room has not emptied"): every file in the bucket that no live
  // link points at any more (expired, stopped, or a link that was never made) goes at once, not when R2's 6-day rule gets
  // to it, and uploads left half done for a day are aborted. A file gets 6 hours before it counts as without a link, so
  // one being put together right now is never touched. roar-transfer-sweep calls this every hour with the service key;
  // an admin may call it too.
  if (b.action === 'sweep') {
    const service = !!jwt && jwt === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const { data: admin } = !service && uid ? await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle() : { data: null }
    if (!service && !admin) return json({ error: 'not allowed' }, 403)
    // a Free account's file (free/<id>/, week/<id>/) is kept 3 days after its link ends, quietly, for the one last
    // download of someone who signs up then (Alex, 26 Oct; roar-transfer-get); the rest go when their link ends, and
    // stopped links at once
    // read page by page, each from the last token on, until one comes back empty (22 Dec 2026: one answer holds at most
    // 1,000 rows, and a live link past them would have lost its file here); any error stops the sweep before it deletes
    const everyRow = async (ask: () => any) => {
      const rows: any[] = []
      for (let last = ''; ;) {
        const { data, error } = await ask().gt('token', last).order('token').limit(1000)
        if (error || !data) throw new Error(error?.message || 'Could not read the links')
        if (!data.length) return rows
        rows.push(...data); last = data[data.length - 1].token
      }
    }
    let live: any[], bundles: any[]
    const projects = new Set<string>()
    const chats = new Set<string>()
    try {
      const nowIso = new Date().toISOString(), graceIso = new Date(Date.now() - 3 * 864e5).toISOString()
      live = await everyRow(() => sb.from('roar_transfer_links').select('token, path, expires_at').eq('store', 'r2').gt('expires_at', graceIso).is('stopped_at', null))
      bundles = await everyRow(() => sb.from('roar_transfer_bundles').select('token, tokens, folder').gt('expires_at', nowIso))
      // the Studio's projects there are now: the files of one that is gone (its account was deleted) go too (28 Dec 2026)
      for (let last = '00000000-0000-0000-0000-000000000000'; ;) {
        const { data, error } = await sb.from('roarstudio_projects').select('id').gt('id', last).order('id').limit(1000)
        if (error || !data) throw new Error(error?.message || 'Could not read the projects')
        if (!data.length) break
        data.forEach((p: any) => projects.add(p.id)); last = data[data.length - 1].id
      }
      // the chats' big files (RoarMe Pro) that a message still shows; asked page by page as the links
      for (let after = ''; ;) {
        const { data, error } = await sb.rpc('roar_me_pro_keep', { after })
        if (error || !data) throw new Error(error?.message || 'Could not read the chat files')
        const keys = (data as any[]).map((x) => (typeof x === 'string' ? x : x.roar_me_pro_keep))
        if (!keys.length) break
        keys.forEach((k) => chats.add(k)); after = keys[keys.length - 1]
      }
    } catch (e) { return json({ error: (e as Error).message }, 500) }
    const freeAcc = (p: string) => /^(free|week)\//.test(p) && !/^free\/guest\//.test(p)
    const keep = new Set(live.filter((r: any) => freeAcc(r.path) || new Date(r.expires_at).getTime() > Date.now()).map((r: any) => r.path))
    // each live link's preview picture (og/<token>.jpg) stays as long as its link
    // and goes with it when it is stopped
    const alive = new Set(live.map((r: any) => r.token))
    for (const r of bundles) if (r.folder || (r.tokens || []).some((x: string) => alive.has(x))) keep.add(`og/${r.token}.jpg`)
    const old = Date.now() - 6 * 36e5
    const out = { removed: 0, bytes: 0, kept: 0, aborted: 0 }
    // the wrong-password tries are needed for 15 minutes only (roar-transfer-get)
    const day = new Date(Date.now() - 864e5).toISOString()
    await sb.from('roar_transfer_pw_fails').delete().lt('at', day)
    await sb.from('roarstudio_pw_fails').delete().lt('at', day)
    await sb.from('roar_transfer_starts').delete().lt('at', day)
    let next = ''
    for (let i = 0; i < 50; i++) {
      const r = await r2.fetch(`${base}?list-type=2&max-keys=1000${next ? '&continuation-token=' + encodeURIComponent(next) : ''}`)
      const xml = await r.text()
      if (!r.ok) return json({ error: `Could not read the storage (${r.status})` }, 502)
      for (const c of xml.split('<Contents>').slice(1)) {
        const key = tag(c, 'Key'), size = Number(tag(c, 'Size')) || 0
        // RoarTransfer Studio's files (studio/<project>/…) live as long as their project, never by link (Alex, 8 Nov 2026:
        // this sweep was deleting them six hours after they went up); roarstudio deletes them with their version or project.
        // Only a project that is not there any more lets its files go: a full list was read, and the file is a day old
        if (key.startsWith('studio/')) {
          const pid = key.split('/')[1] || ''
          const lost = projects.size > 0 && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(pid) && !projects.has(pid) && new Date(tag(c, 'LastModified')).getTime() < Date.now() - 864e5
          if (!lost) { out.kept++; continue }
        } else if (keep.has(key) || chats.has(key) || new Date(tag(c, 'LastModified')).getTime() > old) { out.kept++; continue }
        const d = await r2.fetch(at(key), { method: 'DELETE' })
        if (d.ok || d.status === 404) { out.removed++; out.bytes += size; if (key.startsWith('chat/')) await sb.from('roar_me_pro_files').delete().eq('key', key) }
      }
      next = tag(xml, 'NextContinuationToken')
      if (tag(xml, 'IsTruncated') !== 'true' || !next) break
    }
    const up = await r2.fetch(`${base}?uploads`)
    if (up.ok) {
      for (const u of (await up.text()).split('<Upload>').slice(1)) {
        const key = tag(u, 'Key'), id = tag(u, 'UploadId')
        // a Pro's big file may take days to go up and goes on where it stopped (26 Dec 2026): six days, the rest one
        if (key && id && new Date(tag(u, 'Initiated')).getTime() < Date.now() - (key.startsWith('pro/') && !key.includes('/inbox/') ? 6 : 1) * 864e5) {
          const d = await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(id)}`, { method: 'DELETE' })
          if (d.ok || d.status === 404) out.aborted++
        }
      }
    }
    // RoarMe Pro ended with big files still in their chats: a word at once, and one more three days before they go
    const { data: ending } = await sb.rpc('roar_me_pro_ending')
    for (const p of ending || []) if (p.email) {
      const m = meEnding(p)
      const sent = await sendMail({ to: p.email, ...m })
      if (sent !== true) console.error('roarme pro ending', sent)
    }
    return json(out)
  }

  // ---- Pro (Alex, 23 Oct): the admins always, and whoever has a live row in roar_transfer_pro ----
  const isPro = async (id: string | undefined) => {
    if (!id) return false
    const { data: a } = await sb.from('roar_admins').select('user_id').eq('user_id', id).maybeSingle()
    if (a) return true
    const { data: p } = await sb.from('roar_transfer_pro').select('until').eq('user_id', id).maybeSingle()
    return !!p && (!p.until || new Date(p.until).getTime() > Date.now())
  }
  const dayAgo = new Date(Date.now() - 864e5).toISOString()
  // a Receive-files page: whose it is, if its owner is Pro
  const box = b.inbox ? await (async () => {
    const slug = String(b.inbox || '').toLowerCase()
    if (!SLUG.test(slug)) return null
    const { data } = await sb.from('roar_transfer_pro').select('user_id, name, slug').eq('slug', slug).maybeSingle()
    return data && (await isPro(data.user_id)) ? data : null
  })() : null
  if (b.inbox && !box) return json({ error: 'This page does not take files.', gone: true }, 404)
  if (b.action === 'inbox-info') {
    if (!box) return json({ error: 'not found', gone: true }, 404)
    // the Pro's own name, logo and backgrounds on their page (Alex, 25 Oct)
    const { data: br } = await sb.from('roar_transfer_pro').select('brand_name, brand_logo, brand_bgs').eq('user_id', box.user_id).maybeSingle()
    const brand = br && (br.brand_name || br.brand_logo || (br.brand_bgs || []).length) ? { name: br.brand_name || '', logo: br.brand_logo || '', bgs: br.brand_bgs || [] } : null
    return json({ name: br?.brand_name || box.name || box.slug, max: INBOX.max, days: INBOX.days, brand })
  }

  // the Pro's own: are they Pro, their page's name, and every drop they received in the last 30 days
  if (b.action === 'pro') {
    if (!uid) return json({ error: 'signed-out' }, 401)
    if (!(await isPro(uid))) return json({ pro: false })
    const { data: me } = await sb.from('roar_transfer_pro').select('slug, name').eq('user_id', uid).maybeSingle()
    const { data: got } = await sb.from('roar_transfer_inbox').select('id, bundle, sender_name, sender_email, message, files, bytes, created_at')
      .eq('owner', uid).gte('created_at', new Date(Date.now() - INBOX.days * 864e5).toISOString()).order('created_at', { ascending: false }).limit(200)
    return json({ pro: true, slug: me?.slug || '', name: me?.name || '', received: got || [], days: INBOX.days, max: INBOX.max, space: await spaceOf(uid) })
  }
  if (b.action === 'pro-set') {
    if (!uid || !(await isPro(uid))) return json({ error: 'not allowed' }, 403)
    const slug = String(b.slug || '').toLowerCase().trim()
    if (!SLUG.test(slug)) return json({ error: 'Use 3 to 30 letters, numbers or dashes.' }, 400)
    const name = String(b.name || '').trim().slice(0, 80)
    const { error } = await sb.from('roar_transfer_pro').upsert({ user_id: uid, slug, name }, { onConflict: 'user_id' })
    if (error) return json({ error: error.code === '23505' ? 'That name is taken. Try another.' : error.message }, 400)
    return json({ ok: true, slug, name })
  }

  // a drop on a Receive-files page is sent: one link for its files, a row in the owner's Received, and an email to them
  if (b.action === 'inbox-send') {
    if (!box) return json({ error: 'not found', gone: true }, 404)
    const ip = clientIp(req)
    const sender = String(b.name || '').trim().slice(0, 80)
    if (!sender) return json({ error: 'Write your name, so they know who sent it.' }, 400)
    const { count: sends } = await sb.from('roar_transfer_inbox').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', dayAgo)
    if ((sends || 0) >= INBOX.perDaySends) return json({ error: 'limit', limit: true }, 429)
    const tokens = (Array.isArray(b.tokens) ? b.tokens : []).map(String).filter((t: string) => /^[A-Za-z0-9]{10,32}$/.test(t)).slice(0, 200)
    const { data: rows } = tokens.length ? await sb.from('roar_transfer_links').select('token, name, size, expires_at').in('token', tokens)
      .eq('created_by', box.user_id).eq('ip', ip).like('path', `pro/${box.user_id}/inbox/%`).gte('created_at', new Date(Date.now() - 6 * 36e5).toISOString()) : { data: [] }
    if (!rows || !rows.length || rows.length !== new Set(tokens).size) return json({ error: 'not allowed' }, 403)
    const email = String(b.email || '').trim().toLowerCase().slice(0, 200)
    const from = /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(email) ? email : ''
    const message = String(b.message || '').trim().slice(0, 2000)
    const expires = rows.reduce((a: string, r: any) => (r.expires_at > a ? r.expires_at : a), rows[0].expires_at)
    let token = newToken(6)
    let error: { message: string, code?: string } | null = null
    for (let i = 0; i < 4; i++) {
      if (i) token = newToken(6)
      ;({ error } = await sb.from('roar_transfer_bundles').insert({ token, tokens, created_by: null, ip: null, expires_at: expires, title: `From ${sender}`, message, recipients: [], notify: false }))
      if (!error || error.code !== '23505') break
    }
    if (error) return json({ error: error.message }, 500)
    const bytes = rows.reduce((a: number, r: any) => a + Number(r.size || 0), 0)
    await sb.from('roar_transfer_inbox').insert({ owner: box.user_id, bundle: token, sender_name: sender, sender_email: from, message, files: rows.length, bytes, ip })
    const { data: o } = await sb.auth.admin.getUserById(box.user_id)
    // the Pro can turn this email off (My transfers > Emails from RoarTransfer, Alex 3 Nov); what came in still shows in Received
    const { data: mp } = await sb.from('roar_transfer_mail_prefs').select('received').eq('user_id', box.user_id).maybeSingle()
    if (o?.user?.email && mp?.received !== false) {
      const ordered = rows.sort((a: any, z: any) => tokens.indexOf(a.token) - tokens.indexOf(z.token))
      const what = rows.length === 1 ? '1 file' : `${rows.length} files`
      const list = ordered.slice(0, 8).map((f: any) => `<tr><td style="padding:11px 0;border-top:1px solid rgba(255,255,255,.08);color:#e9ebee;font-size:14px;word-break:break-all">${esc(f.name)}</td><td style="padding:11px 0 11px 12px;border-top:1px solid rgba(255,255,255,.08);color:#8b929b;font-size:12px;text-align:right;white-space:nowrap">${fmtSize(Number(f.size || 0))}</td></tr>`).join('')
      await sendMail({
        to: o.user.email, reply_to: from || undefined,
        subject: `${sender} sent you ${what} on RoarTransfer`,
        html: frame(`<tr><td style="color:#8b929b;font-size:14px;padding-bottom:6px">Received on your page roartransfer.com/u/${esc(box.slug)}</td></tr>
<tr><td style="color:#ffffff;font-size:24px;font-weight:700;line-height:1.25;padding-bottom:18px;word-break:break-word">${esc(sender)} sent you ${what} · ${fmtSize(bytes)}</td></tr>
${message ? `<tr><td style="padding-bottom:18px"><div style="color:#d9dde2;font-size:15px;line-height:1.55;padding:14px 18px;background:rgba(255,255,255,.06);border-radius:18px;white-space:pre-wrap">${esc(message)}</div></td></tr>` : ''}
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table></td></tr>
<tr><td align="center" style="padding:28px 0 12px">${button(PAGE + token, 'Open', '#2b2f36', '#ffffff')}&nbsp;&nbsp;${button(PAGE + token + '#dl', rows.length > 1 ? 'Download all' : 'Download')}</td></tr>
<tr><td align="center" style="color:#8b929b;font-size:12px">${from ? `Reply to this email to answer ${esc(sender)}. ` : ''}Kept until ${fmtDate(expires)}.</td></tr>`),
        text: `${sender}${from ? ` (${from})` : ''} sent you ${what} on RoarTransfer.\n\n${message ? message + '\n\n' : ''}${ordered.map((f: any) => `- ${f.name} (${fmtSize(Number(f.size || 0))})`).join('\n')}\n\nOpen: ${PAGE}${token}\nKept until ${fmtDate(expires)}.`,
      })
    }
    return json({ ok: true, name: box.name || box.slug })
  }

  // without an account: only uploads, their link and abort, within GUEST; the files go to free/guest/<random>/…
  const guest = !uid
  if (guest && !box && !['create', 'sign', 'complete', 'bundle', 'abort', 'guest'].includes(b.action)) return json({ error: 'signed-out' }, 401)
  const ip = clientIp(req)
  const guestLeft = async () => {
    const { count } = await sb.from('roar_transfer_bundles').select('token', { count: 'exact', head: true }).is('created_by', null).eq('ip', ip).gte('created_at', new Date(Date.now() - 864e5).toISOString())
    return Math.max(0, GUEST.perDay - (count || 0))
  }
  if (b.action === 'guest') return json({ left: await guestLeft(), ...GUEST })
  const mine = (key: string) => typeof key === 'string' && !key.includes('..') && (box ? key.startsWith(`pro/${box.user_id}/inbox/`) : guest ? /^free\/guest\/[0-9a-f-]{36}\//.test(key) : (key.startsWith(`free/${uid}/`) || key.startsWith(`week/${uid}/`) || key.startsWith(`pro/${uid}/`) || key.startsWith(`me/${uid}/`) || key.startsWith(`chat/${uid}/`)))
  // the caller is Pro (their own uploads, not someone's Receive-files page)
  // an admin's "View as Free user" (Alex, 26 Oct) sends as: 'free': the upload is a real Free one. It can only lower.
  const asFree = b.as === 'free'
  const proMe = !guest && !box && !asFree && ['create', 'complete'].includes(b.action) ? await isPro(uid) : false
  // what a Free account has sent in the last 24 hours (its Free files only)
  const freeToday = async () => {
    const { data } = await sb.from('roar_transfer_links').select('size, path').eq('created_by', uid).gte('created_at', dayAgo)
    return (data || []).filter((r: any) => /^(free|week)\//.test(r.path || '')).reduce((a: number, r: any) => a + Number(r.size || 0), 0)
  }
  // RoarMe's own rules, for an upload from the app by someone who is not a RoarTransfer Pro; a file for a chat always
  const chat = !guest && !box && (b.to === 'chat' || String(b.key || '').startsWith('chat/'))
  const fromMe = !guest && !box && !asFree && ['create', 'sign', 'complete'].includes(b.action) && (chat || String(b.key || '').startsWith('me/') || (b.app === 'roarme' && !proMe))
  const me: MeSpace | null = fromMe ? await (async () => {
    const { data, error } = await sb.rpc('roar_me_pro_space', { u: uid })
    if (error || !data) throw new Error(error?.message || 'no space')
    return data as MeSpace
  })() : null
  const mePro = !!me?.pro
  const meMax = () => Math.min(me!.left, chat ? ME.chat : ME.max)
  const meFull = (size: number) => size > (chat ? ME.chat : ME.max) ? json({ error: `Files ${chat ? 'in a chat ' : ''}can be up to ${chat ? 2 : 20} GB.` }, 400) : json({ error: `You have ${gb(me!.left)} GB left of your ${gb(me!.limit)} GB.`, space: me }, 400)
  const freeAccount = !guest && !box && !proMe && !mePro

  // the Pro's own space, or that of the one whose Receive-files page this is
  const space = (proMe || (box && ['create', 'complete'].includes(b.action))) ? await spaceOf(box ? box.user_id : uid as string) : null
  const boxFull = () => json({ error: `${box?.name || box?.slug || 'This page'} has no room for this file right now. Tell them, so they can make some.` }, 400)
  const planNow = () => (box ? INBOX : guest ? GUEST : mePro ? { days: Number(b.days) === 7 ? 7 : Number(b.days) === 1 ? 1 : 3, max: meMax() } : me ? { days: Number(b.days) === 1 ? 1 : 3, max: ME.free } : proMe && space ? { days: proDays(b.days, space), max: room(space) } : plan(b.days))

  if (b.action === 'create') {
    const size = Number(b.size) || 0
    const { days, max } = planNow()
    // a file for someone's Receive-files page: its own size and the sender's limits for the day
    if (box) {
      if (size <= 0 || size > max) return json({ error: `Files can be up to ${max / GB} GB.` }, 400)
      const { data: today } = await sb.from('roar_transfer_links').select('size').like('path', 'pro/%/inbox/%').eq('ip', ip).gte('created_at', dayAgo)
      if ((today || []).length >= INBOX.perDayFiles || (today || []).reduce((a: number, r: any) => a + Number(r.size || 0), 0) + size > INBOX.perDayBytes) return json({ error: 'limit', limit: true }, 429)
      if (space && size > space.left) return boxFull()
    } else if (chat && !mePro) return json({ error: 'Files over 150 MB in a chat need RoarMe Pro.' }, 403)
    else if (mePro) {
      if (size <= 0) return json({ error: 'This file is empty.' }, 400)
      if (size > meMax()) return meFull(size)
    } else if (proMe && space) {
      if (size <= 0) return json({ error: 'This file is empty.' }, 400)
      if (size > room(space)) return full(space, size)
    } else if (size <= 0 || size > max) return json({ error: guest ? 'Without an account, files can be up to 1 GB. Sign up free for up to 5 GB.' : `Files kept ${dayText(days)} can be up to ${max / GB} GB.` }, 400)
    if (freeAccount && (await freeToday()) + size > FREE_PER_DAY) return json({ error: 'daily', daily: true }, 429)
    if (guest && !box) {
      if ((await guestLeft()) <= 0) return json({ error: 'limit', limit: true }, 429)
      // and no more than 3 GB of files a day from one address, links made or not
      const { data: today } = await sb.from('roar_transfer_links').select('size').is('created_by', null).eq('ip', ip).gte('created_at', new Date(Date.now() - 864e5).toISOString())
      if ((today || []).reduce((a: number, r: any) => a + Number(r.size || 0), 0) + size > GUEST.max * GUEST.perDay) return json({ error: 'limit', limit: true }, 429)
    }
    const key = box ? `pro/${box.user_id}/inbox/${crypto.randomUUID()}-${safeName(b.name)}` : guest ? `free/guest/${crypto.randomUUID()}/${safeName(b.name)}` : mePro ? `${chat ? 'chat' : 'me'}/${uid}/${crypto.randomUUID()}-${safeName(b.name)}` : proMe ? `pro/${uid}/${crypto.randomUUID()}-${safeName(b.name)}` : `${days === 7 ? 'week' : 'free'}/${uid}/${crypto.randomUUID()}-${safeName(b.name)}`
    // uploads begun and never finished count for a guest too (28 Dec 2026): twice what a day's transfers may hold, so a
    // real sender who starts again is not stopped
    if (guest && !box) {
      const { data: begun } = await sb.from('roar_transfer_starts').select('size').eq('kind', 'guest').eq('ip', ip).gte('at', dayAgo)
      if ((begun || []).length >= 1000 || (begun || []).reduce((a: number, r: any) => a + Number(r.size || 0), 0) + size > 2 * GUEST.max * GUEST.perDay) return json({ error: 'limit', limit: true }, 429)
    }
    const r = await r2.fetch(`${at(key)}?uploads`, { method: 'POST', headers: { 'Content-Type': b.type || 'application/octet-stream' } })
    const uploadId = tag(await r.text(), 'UploadId')
    if (!r.ok || !uploadId) return json({ error: `Could not start the upload (${r.status})` }, 502)
    if (guest && !box) await sb.from('roar_transfer_starts').insert({ kind: 'guest', ref: key, ip, size })
    return json({ key, uploadId, part: proMe ? partOf(size) : PART })
  }

  if (b.action === 'sign') {
    if (!mine(b.key) || !b.uploadId) return json({ error: 'not allowed' }, 403)
    // what has gone up so far can never pass the largest size this kind of sender may send (security check, Alex
    // 26 Oct): else the upload is aborted, so nobody can fill the storage with pieces of a file they never finish
    const meUp = /^(me|chat)\//.test(b.key)
    const proUp = !box && !guest && !asFree && !meUp && (await isPro(uid))
    // a guest's file may be as big as it said when it began, not more
    const said = guest && !box ? Number((await sb.from('roar_transfer_starts').select('size').eq('kind', 'guest').eq('ref', b.key).maybeSingle()).data?.size) || 0 : 0
    const cap = box ? INBOX.max : guest ? said || GUEST.max : meUp ? (mePro ? meMax() : 0) : proUp ? room(await spaceOf(uid as string)) : 5 * GB
    const most = proUp ? 10000 : Math.ceil(cap / PART)
    let up = 0, marker = ''
    for (let i = 0; i < 10; i++) {
      const lr = await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(b.uploadId)}&max-parts=1000${marker ? '&part-number-marker=' + marker : ''}`)
      if (!lr.ok) break
      const lx = await lr.text()
      for (const pp of lx.split('<Part>').slice(1)) up += Number(tag(pp, 'Size')) || 0
      marker = tag(lx, 'NextPartNumberMarker')
      if (tag(lx, 'IsTruncated') !== 'true' || !marker) break
    }
    if (up > cap + (proUp ? BIG_PART : PART)) {
      await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(b.uploadId)}`, { method: 'DELETE' })
      return json({ error: proUp || meUp ? 'There is no room left for this file.' : `Files can be up to ${cap / GB} GB.` }, 400)
    }
    const parts = (Array.isArray(b.parts) ? b.parts : []).map(Number).filter((n: number) => n >= 1 && n <= most).slice(0, 50)
    const urls: Record<number, string> = {}
    for (const n of parts) urls[n] = await presign('PUT', b.key, { partNumber: String(n), uploadId: b.uploadId })
    return json({ urls })
  }

  if (b.action === 'complete') {
    if (!mine(b.key) || !b.uploadId || !Array.isArray(b.parts) || !b.parts.length) return json({ error: 'not allowed' }, 403)
    const xml = '<CompleteMultipartUpload>' + b.parts
      .sort((x: any, y: any) => x.n - y.n)
      .map((p: any) => `<Part><PartNumber>${Number(p.n)}</PartNumber><ETag>${String(p.etag).replace(/[<>&]/g, '')}</ETag></Part>`).join('') + '</CompleteMultipartUpload>'
    const r = await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(b.uploadId)}`, { method: 'POST', body: xml, headers: { 'Content-Type': 'application/xml' } })
    const text = await r.text()
    if (!r.ok || text.includes('<Error>')) return json({ error: `Could not finish the upload (${tag(text, 'Code') || r.status})` }, 502)
    // the real size, from R2 itself
    const head = await r2.fetch(at(b.key), { method: 'HEAD' })
    const size = Number(head.headers.get('content-length')) || Number(b.size) || 0
    const { days, max } = planNow()
    if (/^(me|chat)\//.test(b.key) && (!mePro || size > meMax())) { await r2.fetch(at(b.key), { method: 'DELETE' }); return mePro ? meFull(size) : json({ error: 'This needs RoarMe Pro.' }, 403) }
    // a chat's file: no link, no end; the message that shows it keeps it
    if (chat) {
      const { error } = await sb.from('roar_me_pro_files').insert({ key: b.key, user_id: uid, size })
      if (error) { await r2.fetch(at(b.key), { method: 'DELETE' }); return json({ error: error.message }, 500) }
      return json({ key: b.key, size })
    }
    // files sent side by side: the room is looked at again when each one is up
    if (space && !mePro && size > (box ? space.left : room(space))) { await r2.fetch(at(b.key), { method: 'DELETE' }); return box ? boxFull() : full(space, size) }
    if (size > max) { await r2.fetch(at(b.key), { method: 'DELETE' }); return json({ error: `Files can be up to ${max / GB} GB.` }, 400) }
    // the day's 15 GB again, for files started side by side
    if (freeAccount && (await freeToday()) + size > FREE_PER_DAY) { await r2.fetch(at(b.key), { method: 'DELETE' }); return json({ error: 'daily', daily: true }, 429) }
    const token = newToken()
    const expires = new Date(proMe && space && !mePro ? proEnd(days, space) : Date.now() + days * 864e5).toISOString()
    // how many times each file can be downloaded (Alex, 23 Oct): FastTransfer once, an account 5 times, the admins without limit
    const { data: admin } = guest || box ? { data: null } : await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()
    const maxDownloads = box ? null : guest ? GUEST.downloads : (admin && !asFree) || proMe || mePro ? null : FREE_DOWNLOADS
    const { error } = await sb.from('roar_transfer_links').insert({ token, path: b.key, name: String(b.name || 'file').slice(0, 300), size, type: String(b.type || ''), expires_at: expires, created_by: box ? box.user_id : uid || null, ip: guest || box ? ip : null, store: 'r2', max_downloads: maxDownloads })
    if (error) return json({ error: error.message }, 500)
    return json({ token, expires, size, downloads: maxDownloads })
  }

  // one link for the whole upload (Alex, 21 Oct): the file links it holds must all be the caller's own
  if (b.action === 'bundle') {
    const tokens = (Array.isArray(b.tokens) ? b.tokens : []).map(String).filter((t: string) => /^[A-Za-z0-9]{10,32}$/.test(t)).slice(0, 200)
    if (!tokens.length) return json({ error: 'nothing to link' }, 400)
    // one's own file links; without an account, links with no account made in the last hour, 1 GB in all
    const q = sb.from('roar_transfer_links').select('token, expires_at, size, created_at').in('token', tokens)
    const { data: rows } = await (guest ? q.is('created_by', null).gte('created_at', new Date(Date.now() - 36e5).toISOString()) : q.eq('created_by', uid))
    if (!rows || rows.length !== new Set(tokens).size) return json({ error: 'not allowed' }, 403)
    if (guest) {
      if (rows.reduce((a: number, r: any) => a + Number(r.size || 0), 0) > GUEST.max) return json({ error: 'Without an account, a transfer can be up to 1 GB.' }, 400)
      if ((await guestLeft()) <= 0) return json({ error: 'limit', limit: true }, 429)
      b.recipients = []; b.notify = false
    }
    let token = newToken(6)
    const expires = rows.reduce((a: string, r: any) => (r.expires_at > a ? r.expires_at : a), rows[0].expires_at)
    const title = String(b.title || '').trim().slice(0, 120)
    const message = String(b.message || '').trim().slice(0, 2000)
    const recipients = [...new Set((Array.isArray(b.recipients) ? b.recipients : []).map((e: unknown) => String(e).trim().toLowerCase())
      .filter((e: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(e)))].slice(0, 20) as string[]
    const password = String(b.password || '').slice(0, 100)
    // no more than MAILS_PER_DAY emails in 24 hours from one account; the rest are not sent and the page says so
    const mailErrors: string[] = []
    if (recipients.length) {
      const { data: sentToday } = await sb.from('roar_transfer_bundles').select('recipients').eq('created_by', uid).gte('created_at', dayAgo)
      const used = (sentToday || []).reduce((a: number, r: any) => a + ((r.recipients || []).length), 0)
      const young = Date.now() - new Date(who?.user?.created_at || 0).getTime() < FRESH_DAYS * 864e5
      const capMail = (await isPro(uid)) ? MAILS_PER_DAY.pro : young ? MAILS_PER_DAY.fresh : MAILS_PER_DAY.free
      const left = Math.max(0, capMail - used)
      if (recipients.length > left) {
        mailErrors.push(`daily limit of ${capMail} emails reached, not sent to ${recipients.slice(left).join(', ')}`)
        recipients.splice(left)
      }
    }
    // a short token can already be taken: try another
    let error: { message: string, code?: string } | null = null
    for (let i = 0; i < 4; i++) {
      if (i) token = newToken(6)
      ;({ error } = await sb.from('roar_transfer_bundles').insert({
        token, tokens, created_by: uid || null, ip: guest ? ip : null, expires_at: expires, title, message, recipients,
        password_hash: password ? await sha(`${token}:${password}`) : null, notify: !!b.notify,
      }))
      if (!error || error.code !== '23505') break
    }
    if (error) return json({ error: error.message }, 500)
    // Awaiting payment from the start (Alex, 10 Nov 2026; Pro, supabase/transfer-paylock.sql): the link and its files
    // open nothing until the sender turns it off in Details (roar-transfer-get)
    let payLock = false
    if (b.payLock === true && !guest && (await isPro(uid))) {
      const { error: e1 } = await sb.from('roar_transfer_links').update({ pay_lock: true }).in('token', tokens).eq('created_by', uid)
      const { error: e2 } = e1 ? { error: e1 } : await sb.from('roar_transfer_bundles').update({ pay_lock: true }).eq('token', token)
      payLock = !e1 && !e2
    }
    // the link's preview picture (Alex, 25 Oct): a frame of the first video or the first picture, made 1200x630 by the
    // page, shown when the link is pasted in WhatsApp, Messenger, iMessage, Slack… (roar-transfer-get ?og=). Never for a
    // transfer with a password: its preview says only who sent it.
    const cover = typeof b.cover === 'string' && !password ? b.cover.replace(/^data:image\/jpeg;base64,/, '') : ''
    if (cover && cover.length < 600000 && cover.startsWith('/9j/')) {
      try {
        const bytes = Uint8Array.from(atob(cover), (c) => c.charCodeAt(0))
        await r2.fetch(at(`og/${token}.jpg`), { method: 'PUT', body: bytes, headers: { 'Content-Type': 'image/jpeg' } })
      } catch (e) { console.error('cover', e) }
    }
    // the email to the people it is for: who sent it, the title, the message, the files, until when, Download
    let mailed = 0
    if (recipients.length) {
      const { data: files } = await sb.from('roar_transfer_links').select('token, name, size').in('token', tokens)
      const ordered = (files || []).sort((a: any, z: any) => tokens.indexOf(a.token) - tokens.indexOf(z.token))
      const from = await senderName(uid as string, who?.user?.user_metadata?.name || who?.user?.email || '')
      const mail = invite({ from, email: who?.user?.email || '', title, message, files: ordered, expires, url: PAGE + token, locked: !!password })
      for (const to of recipients) {
        const r = await sendMail({ to, subject: mail.subject, html: mail.html, text: mail.text, reply_to: who?.user?.email || undefined })
        if (r === true) mailed++; else mailErrors.push(`${to}: ${r}`)
      }
    }
    return json({ token, expires, mailed, mailErrors, payLock })
  }

  // the address of a chat's big file, for an hour: whoever can read a message that shows it (the question is asked as them,
  // so the chat's own rules answer: members, topics, history)
  if (b.action === 'chat-link') {
    const key = String(b.key || '')
    if (!/^chat\/[0-9a-f-]{36}\/[^/]+$/.test(key)) return json({ error: 'not allowed' }, 403)
    const asThem = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: `Bearer ${jwt}` } }, auth: { persistSession: false } })
    const { data: m } = await asThem.from('roar_messages').select('id, file').eq('file->>path', key).is('deleted_at', null).limit(1)
    if (!m?.length) return json({ error: 'This file is not there any more.', gone: true }, 404)
    const name = String(b.download || '').slice(0, 200)
    return json({ url: await presign('GET', key, name ? { 'response-content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16))}` } : {}) })
  }

  if (b.action === 'abort') {
    if (!mine(b.key) || !b.uploadId) return json({ error: 'not allowed' }, 403)
    await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(b.uploadId)}`, { method: 'DELETE' })
    return json({ ok: true })
  }

  // Stop: the link ends (roar_transfer_stop, as the caller) and the file goes from R2 at once
  if (b.action === 'delete') {
    const key = String(b.key || '')
    const { data: admin } = await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()
    // one's own file (free|week|pro/<id>/<file>, a Pro's inbox/<file>) or, for an admin, any of these and the guests' ones; never with ..
    const own = /^(free|week|pro|me)\/[0-9a-f-]{36}\/(inbox\/)?[^/]+$/.test(key) && key.split('/')[1] === uid
    const any = /^((free|week|pro|me)\/[0-9a-f-]{36}\/(inbox\/)?[^/]+|free\/guest\/[0-9a-f-]{36}\/[^/]+)$/.test(key)
    if (key.includes('..') || !(own || (admin && any))) return json({ error: 'not allowed' }, 403)
    await sb.from('roar_transfer_links').update({ stopped_at: new Date().toISOString(), expires_at: new Date().toISOString() }).eq('path', key)
    await r2.fetch(at(key), { method: 'DELETE' })
    return json({ ok: true })
  }

  return json({ error: 'unknown action' }, 400)
}

// the caller's address, for the limits without an account
const clientIp = (req: Request) => (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'

// ---- email (Resend, as RoarMe's own emails) ----
async function sendMail(m: { to: string, subject: string, html: string, text: string, reply_to?: string }): Promise<true | string> {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return 'email is not set up'
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text, ...(m.reply_to ? { reply_to: m.reply_to } : {}) }),
  })
  if (r.ok) return true
  try { return (await r.json()).message || `error ${r.status}` } catch { return `error ${r.status}` }
}
async function sha(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('')
}
async function senderName(uid: string, email: string) {
  const { data: p } = await sb.from('roar_profiles').select('display_name, username').eq('id', uid).maybeSingle()
  return p?.display_name || (p?.username ? '@' + p.username : '') || email || 'Someone'
}
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c])
const fmtSize = (n: number) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB')
const fmtDate = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Athens' })
// the look of every RoarTransfer email (Alex, 21 Oct): white page, one dark glassy card, the ROARTRANSFER wordmark
// (ROAR thin, TRANSFER bold, as on the site), little else
const FONT = "Jost,Futura,'Trebuchet MS',Helvetica,Arial,sans-serif"
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
function frame(rows: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only">
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@200;800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:${SANS}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="background:#ffffff;padding:40px 14px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#15171b" style="max-width:500px;background:#15171b;background-image:linear-gradient(155deg,#2a2d33 0%,#15171b 45%,#0d0e11 100%);border:1px solid #2c2f35;border-radius:28px;box-shadow:0 24px 60px rgba(15,17,21,.22)">
<tr><td style="padding:34px 32px 30px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="padding-bottom:30px;font-family:${FONT};font-size:21px;letter-spacing:.05em;color:#ffffff;line-height:1"><span style="font-weight:200">ROAR</span><span style="font-weight:800">TRANSFER</span></td></tr>
${rows}
</table></td></tr></table>
<p style="margin:22px 0 0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#a3a8b0">Powered by <a href="https://www.themadlions.com" style="color:#5f6570;text-decoration:none;font-weight:600">The Mad Lions</a></p>
</td></tr></table></body></html>`
}
// the two emails after RoarMe Pro ends
function meEnding(p: { step: string, goes: string, files: number, bytes: number }) {
  const what = p.files === 1 ? '1 big file' : `${p.files} big files`, day = fmtDate(p.goes)
  const subject = p.step === 'last' ? `Your ${what} in RoarMe will be deleted in 3 days` : 'Your RoarMe Pro has ended'
  const say = `You have ${what} (${fmtSize(Number(p.bytes))}) in your chats. They stay until ${day}, then they are deleted. Download what you want to keep, or get Pro again and they stay. Your chats, photos and every other file stay as they are.`
  return { subject, html: frame(`<tr><td style="color:#ffffff;font-size:24px;font-weight:700;line-height:1.25;padding-bottom:16px">${subject}</td></tr>
<tr><td style="color:#d9dde2;font-size:15px;line-height:1.55;padding-bottom:26px">${say}</td></tr>
<tr><td align="center">${button('https://roarme.app/app/', 'Open RoarMe', '#2b2f36', '#ffffff')}</td></tr>`).replace('<span style="font-weight:200">ROAR</span><span style="font-weight:800">TRANSFER</span>', '<span style="font-weight:200">ROAR</span><span style="font-weight:800">ME</span>'), text: `${subject}\n\n${say}\n\nhttps://roarme.app/app/` }
}
const button = (href: string, label: string, bg = '#d40000', fg = '#ffffff') =>
  `<a href="${href}" style="display:inline-block;background:${bg};color:${fg};text-decoration:none;font-weight:700;font-size:15px;padding:14px 34px;border-radius:999px">${label}</a>`
function invite(v: { from: string, email?: string, title: string, message: string, files: any[], expires: string, url: string, locked: boolean }) {
  const n = v.files.length
  const total = v.files.reduce((a, f) => a + Number(f.size || 0), 0)
  // no title: the heading is just how many files (Alex, 21 Oct: a long file name is not a heading); the names are in the list
  const what = n === 1 ? '1 file' : `${n} files`
  const subject = v.title ? `${v.from} sent you ${v.title}` : `${v.from} sent you ${what} with RoarTransfer`
  const list = v.files.slice(0, 8).map((f) => `<tr><td style="padding:11px 0;border-top:1px solid rgba(255,255,255,.08);color:#e9ebee;font-size:14px;word-break:break-all">${esc(f.name)}</td><td style="padding:11px 0 11px 12px;border-top:1px solid rgba(255,255,255,.08);color:#8b929b;font-size:12px;text-align:right;white-space:nowrap">${fmtSize(Number(f.size || 0))}</td></tr>`).join('')
    + (n > 8 ? `<tr><td colspan="2" style="padding:11px 0;border-top:1px solid rgba(255,255,255,.08);color:#8b929b;font-size:12px">and ${n - 8} more</td></tr>` : '')
  const html = frame(`
<tr><td style="color:#8b929b;font-size:14px;padding-bottom:6px">${esc(v.from)}${v.email && v.email.toLowerCase() !== v.from.toLowerCase() ? ` <span style="color:#6b717a">(${esc(v.email)})</span>` : ''} sent you</td></tr>
<tr><td style="color:#ffffff;font-size:26px;font-weight:700;line-height:1.2;padding-bottom:20px;word-break:break-word">${v.title ? esc(v.title) : `${what} · ${fmtSize(total)}`}</td></tr>
${v.message ? `<tr><td style="padding-bottom:20px"><div style="color:#d9dde2;font-size:15px;line-height:1.55;padding:14px 18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.07);border-radius:18px;white-space:pre-wrap">${esc(v.message)}</div></td></tr>` : ''}
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table></td></tr>
${v.title ? `<tr><td style="color:#8b929b;font-size:12px;padding-top:8px;border-top:1px solid rgba(255,255,255,.08)">${what} · ${fmtSize(total)}</td></tr>` : '<tr><td style="border-top:1px solid rgba(255,255,255,.08)"></td></tr>'}
<tr><td align="center" style="padding:30px 0 14px">${button(v.url, 'Open', '#2b2f36', '#ffffff')}&nbsp;&nbsp;${button(v.url + '#dl', n > 1 ? 'Download all' : 'Download')}</td></tr>
<tr><td align="center"><span style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(126,226,160,.12);color:#7ee2a0;font-size:12.5px;font-weight:700">Available until ${fmtDate(v.expires)}</span></td></tr>
${v.locked ? `<tr><td align="center" style="color:#8b929b;font-size:12px;padding-top:12px">Protected with a password: ask ${esc(v.from)} for it.</td></tr>` : ''}
<tr><td align="center" style="padding-top:26px"><div style="border-top:1px solid rgba(255,255,255,.08);padding-top:18px;color:#8b929b;font-size:12.5px">Sent with RoarTransfer · <a href="${PAGE}" style="color:#ffffff;text-decoration:none;font-weight:700">send yours free, up to 5 GB &rarr;</a></div></td></tr>
<tr><td align="center" style="padding-top:12px;color:#6b717a;font-size:11.5px">Not expecting this${v.email ? ` from ${esc(v.email)}` : ''}? You can <a href="${v.url}" style="color:#8b929b">report it</a> from its page.</td></tr>`)
  const text = `${v.from}${v.email && v.email.toLowerCase() !== v.from.toLowerCase() ? ` (${v.email})` : ''} sent you ${v.title || what}\n\n${v.message ? v.message + '\n\n' : ''}${v.files.map((f) => `- ${f.name} (${fmtSize(Number(f.size || 0))})`).join('\n')}\n\nOpen: ${v.url}\nDownload: ${v.url}#dl\nAvailable until ${fmtDate(v.expires)}${v.locked ? '\nIt is protected with a password: ask the sender for it.' : ''}\n\nSent with RoarTransfer. Send yours free, up to 5 GB: ${PAGE}\nPowered by The Mad Lions`
  return { subject, html, text }
}
