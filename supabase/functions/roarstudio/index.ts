// RoarTransfer Studio (RoarStudio until 7 Nov 2026; Alex, 7 Nov 2026): the cloud for music at studio.roartransfer.com. Files go to the same R2 bucket
// as RoarTransfer (roartransfer), under studio/<project id>/…, which none of RoarTransfer's lifecycle rules touch.
// The page never holds a key: a member asks here with their Roar account and gets signed addresses for 16 MB pieces,
// then this puts the file together and writes the version (roarstudio_versions, supabase/studio.sql). People without an
// account come in through a share link (roarstudio_shares): they listen, comment and approve only through this function.
// Secrets (shared with roartransfer-r2): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const BUCKET = 'roartransfer'
const GB = 1024 ** 3
const MAX_FILE = 20 * GB
const PART = 16 * 1024 * 1024
const RANK = ['listener', 'commenter', 'editor', 'owner']
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-roarstudio-hook', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const PAGE = 'https://studio.roartransfer.com/'
const FROM = 'RoarTransfer Studio <noreply@themadlions.com>'
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const base = `https://${account}.r2.cloudflarestorage.com/${BUCKET}`
const at = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function presign(method: string, key: string, query: Record<string, string> = {}, expires = 3600) {
  const u = new URL(at(key))
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v)
  u.searchParams.set('X-Amz-Expires', String(expires))
  return (await r2.sign(new Request(u, { method }), { aws: { signQuery: true } })).url
}
const tag = (xml: string, name: string) => (xml.match(new RegExp(`<${name}>([^<]*)</${name}>`)) || [])[1] || ''
const safeName = (n: string) => (n || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'
const newToken = (n = 10) => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => abc[x % abc.length]).join('')
}
async function sha(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('')
}
const isId = (s: unknown) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s)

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
  try { return await handle(req) } catch (e) {
    console.error(e)
    return json({ error: 'RoarTransfer Studio could not reach its storage. Try again in a minute.' }, 502)
  }
})

const live = (until: string | null) => !until || new Date(until).getTime() > Date.now()
const sameTime = (a: string | null, b: string | null) => (a === null && b === null) || (!!a && !!b && new Date(a).getTime() === new Date(b).getTime())

async function roleOf(uid: string | null, project: string): Promise<string | null> {
  if (!uid || !isId(project)) return null
  const { data: p } = await sb.from('roarstudio_projects').select('owner').eq('id', project).maybeSingle()
  if (!p) return null
  if (p.owner === uid) return 'owner'
  const { data: m } = await sb.from('roarstudio_members').select('role').eq('project_id', project).eq('user_id', uid).maybeSingle()
  return m?.role || null
}
const can = (role: string | null, need: string) => !!role && RANK.indexOf(role) >= RANK.indexOf(need)

// a share link, checked: not ended, password right
async function openShare(b: Record<string, any>) {
  const token = String(b.token || '')
  if (!/^[A-Za-z0-9]{6,32}$/.test(token)) return { error: 'This link does not exist.', status: 404 }
  const { data: s } = await sb.from('roarstudio_shares').select('*').eq('token', token).maybeSingle()
  if (!s) return { error: 'This link does not exist.', status: 404 }
  if (s.expires_at && new Date(s.expires_at) < new Date()) return { error: 'This link has ended.', status: 410 }
  if (s.password_hash) {
    const since = new Date(Date.now() - 15 * 60e3).toISOString()
    const [{ count: byIp }, { count: all }] = await Promise.all([
      sb.from('roarstudio_pw_fails').select('id', { count: 'exact', head: true }).eq('token', token).eq('ip', b._ip || '').gte('at', since),
      sb.from('roarstudio_pw_fails').select('id', { count: 'exact', head: true }).eq('token', token).gte('at', since),
    ])
    if ((byIp || 0) >= 10 || (all || 0) >= 50) return { error: 'Too many wrong passwords. Try again in 15 minutes.', status: 429 }
    // the page asks once without a password to learn that there is one: not a wrong try
    if (!String(b.password || '')) return { error: 'password', status: 401, locked: true }
    if (s.password_hash !== (await sha(`${token}:${String(b.password || '')}`))) {
      await sb.from('roarstudio_pw_fails').insert({ token, ip: b._ip || null })
      return { error: 'password', status: 401, locked: true }
    }
  }
  return { share: s }
}

async function names(ids: string[]) {
  const out: Record<string, string> = {}
  const uniq = [...new Set(ids.filter(Boolean))]
  if (!uniq.length) return out
  const { data } = await sb.from('roar_profiles').select('id, display_name, username').in('id', uniq)
  for (const r of data || []) out[r.id] = r.display_name || r.username || 'Member'
  return out
}

// an owner's studio: name, logo, banner, whether v1, v2 are hidden from people on links
async function studioOf(owner: string | null | undefined) {
  if (!owner) return null
  const { data } = await sb.from('roarstudio_studios').select('name, logo, banner, backdrop, hide_versions, watermark, watermark_viewer').eq('owner', owner).maybeSingle()
  return data || null
}

// views, plays and downloads through links (and downloads by members) for the bell; one of each per hour and file is enough
async function logEvent(project: string, kind: string, v: any, who: string | null, actor: string | null = null) {
  try {
    const hourAgo = new Date(Date.now() - 3600e3).toISOString()
    let q = sb.from('roarstudio_events').select('id', { count: 'exact', head: true }).eq('project_id', project).eq('kind', kind).gte('created_at', hourAgo)
    q = v ? q.eq('version_id', v.id) : q.is('version_id', null)
    q = actor ? q.eq('actor', actor) : who ? q.eq('actor_name', who) : q.is('actor_name', null)
    const { count } = await q
    if (count) return
    await sb.from('roarstudio_events').insert({ project_id: project, kind, actor, actor_name: who, track_id: v?.track_id || null, version_id: v?.id || null })
  } catch (e) { console.error('log', e) }
}

// Stills (Alex, 7 Nov): frames grabbed from a video, with their time on them, kept for everyone to download
async function stillsOf(versionId: string, title: string) {
  const { data } = await sb.from('roarstudio_stills').select('id, version_id, at_sec, file_key, width, height, size, author, guest_name, created_at').eq('version_id', versionId).order('at_sec').order('created_at')
  const who = await names((data || []).map((r: any) => r.author))
  const out = []
  for (const r of data || []) {
    const t = Number(r.at_sec) || 0, hh = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = Math.floor(t % 60), ms = Math.round((t % 1) * 1000) % 1000
    const p2 = (n: number) => String(n).padStart(2, '0')
    const fname = `${safeName(title)}_${p2(hh)}-${p2(mm)}-${p2(ss)}.${String(ms).padStart(3, '0')}.jpg`
    out.push({ id: r.id, version_id: r.version_id, at_sec: r.at_sec, width: r.width, height: r.height, size: r.size, author: r.author, by: r.author ? (who[r.author] || 'Member') : (r.guest_name || 'Guest'), created_at: r.created_at,
      url: await presign('GET', r.file_key, {}, 6 * 3600), dl: await presign('GET', r.file_key, { 'response-content-disposition': `attachment; filename="${fname}"` }, 6 * 3600) })
  }
  return out
}
async function addStill(v: any, b: Record<string, any>, author: string | null, guest: string | null) {
  const id = crypto.randomUUID()
  const key = `studio/${v.project_id}/stills/${id}.jpg`
  const size = Math.max(0, Math.min(40 * 1024 * 1024, Number(b.size) || 0))
  const row = { id, version_id: v.id, project_id: v.project_id, at_sec: Math.max(0, Number(b.at_sec) || 0), file_key: key, width: Number(b.width) || null, height: Number(b.height) || null, size, author, guest_name: guest }
  const { error } = await sb.from('roarstudio_stills').insert(row)
  if (error) return json({ error: error.message }, 500)
  return json({ id, put: await presign('PUT', key, {}, 900) })
}
async function stillKeys(col: string, val: string) {
  const { data } = await sb.from('roarstudio_stills').select('file_key').eq(col, val)
  return (data || []).map((r: any) => r.file_key)
}

// a drawing on a video note: at most 40 strokes of at most 400 points, every number between 0 and 1
function cleanSketch(v: unknown) {
  if (!Array.isArray(v) || !v.length) return null
  const out = []
  for (const st of v.slice(0, 40)) {
    if (!st || !['pen', 'arrow', 'circle'].includes(st.t) || !Array.isArray(st.p)) continue
    const p = st.p.slice(0, 400).map((q: any) => [Math.max(0, Math.min(1, Math.round(Number(q?.[0]) * 1e4) / 1e4 || 0)), Math.max(0, Math.min(1, Math.round(Number(q?.[1]) * 1e4) / 1e4 || 0))])
    if (p.length >= 2) out.push({ t: st.t, p })
  }
  return out.length ? out : null
}

// Spoken notes and stems (Alex, 8 Nov)
async function voicePut(projectId: string, type: unknown) {
  const ext = /mp4|m4a|aac/.test(String(type)) ? 'm4a' : /ogg/.test(String(type)) ? 'ogg' : 'webm'
  const key = `studio/${projectId}/voice/${crypto.randomUUID()}.${ext}`
  return json({ key, put: await presign('PUT', key, {}, 900) })
}
async function voiceUrl(commentId: unknown, projectId: string | null) {
  if (!isId(commentId)) return json({ error: 'not found' }, 404)
  const { data: c } = await sb.from('roarstudio_comments').select('id, project_id, voice').eq('id', commentId).maybeSingle()
  if (!c || !c.voice || (projectId && c.project_id !== projectId) || !String(c.voice).startsWith(`studio/${c.project_id}/voice/`)) return json({ error: 'not found' }, 404)
  return json({ url: await presign('GET', c.voice, {}, 3 * 3600), project: c.project_id })
}
async function stemsOf(versionId: string) {
  const { data } = await sb.from('roarstudio_stems').select('id, version_id, name, file_key, size, mime, position, created_by, created_at').eq('version_id', versionId).order('position').order('created_at')
  const out = []
  for (const r of data || []) out.push({ id: r.id, version_id: r.version_id, name: r.name, size: r.size, mime: r.mime, created_by: r.created_by, url: await presign('GET', r.file_key, {}, 6 * 3600) })
  return out
}
const voiceOk = (key: unknown, projectId: string) => typeof key === 'string' && key.startsWith(`studio/${projectId}/voice/`) && !key.includes('..') && key.length < 200
async function extraKeys(col: string, val: string) {
  const { data: st } = await sb.from('roarstudio_stems').select('file_key').eq(col, val)
  const { data: vo } = await sb.from('roarstudio_comments').select('voice').eq(col, val).not('voice', 'is', null)
  const { data: at } = await sb.from('roarstudio_comments').select('attach').eq(col, val).not('attach', 'is', null)
  return [...(st || []).map((r: any) => r.file_key), ...(vo || []).map((r: any) => r.voice), ...(at || []).map((r: any) => r.attach)]
}

// a picture with a note (studio/<project>/att/…), reactions, @mentions and how much each person watched (Alex, 8 Nov, from Frame.io)
async function attPut(projectId: string) {
  const key = `studio/${projectId}/att/${crypto.randomUUID()}.jpg`
  return json({ key, put: await presign('PUT', key, {}, 900) })
}
const attOk = (key: unknown, projectId: string) => typeof key === 'string' && key.startsWith(`studio/${projectId}/att/`) && !key.includes('..') && key.length < 200
async function attUrl(commentId: unknown, projectId: string | null) {
  if (!isId(commentId)) return json({ error: 'not found' }, 404)
  const { data: c } = await sb.from('roarstudio_comments').select('id, project_id, attach').eq('id', commentId).maybeSingle()
  if (!c || !c.attach || (projectId && c.project_id !== projectId) || !attOk(c.attach, c.project_id)) return json({ error: 'not found' }, 404)
  return json({ url: await presign('GET', c.attach, {}, 6 * 3600), project: c.project_id })
}
const EMOJI = ['👍', '❤️', '🔥', '😂', '👀', '✅']
async function reactionsOf(projectId: string, commentId?: string) {
  let q = sb.from('roarstudio_reactions').select('comment_id, user_id, guest_name, emoji').eq('project_id', projectId)
  if (commentId) q = q.eq('comment_id', commentId)
  const { data } = await q
  return data || []
}
async function mentionMail(projectId: string, comment: any, users: unknown, byName: string, skip: string | null) {
  const ids = (Array.isArray(users) ? users : []).filter((u) => isId(u) && u !== skip).slice(0, 20)
  if (!ids.length) return 0
  const { data: people } = await sb.rpc('roarstudio_member_emails', { ps: [projectId] })
  const to = (people || []).filter((p: any) => ids.includes(p.user_id))
  if (!to.length) return 0
  const { data: pr } = await sb.from('roarstudio_projects').select('title').eq('id', projectId).maybeSingle()
  const { data: v } = await sb.from('roarstudio_versions').select('track_id, n').eq('id', comment.version_id).maybeSingle()
  const { data: t } = v ? await sb.from('roarstudio_tracks').select('title').eq('id', v.track_id).maybeSingle() : { data: null }
  const link = v ? `${PAGE}#t/${v.track_id}` : `${PAGE}#p/${projectId}`
  const what = `${byName} mentioned you on ${t?.title || 'a file'}${v ? ' v' + v.n : ''}`
  let sent = 0
  for (const p of to) {
    const r = await sendMail(p.email, what, mailHtml(p.name, [{ what, pt: pr?.title || '', body: comment.body, link }]), `${what} (${pr?.title || ''})\n"${comment.body}"\n${link}`)
    if (r === true) sent++
  }
  return sent
}
async function watchSave(v: any, viewer: string, name: string | null, userId: string | null, b: Record<string, any>) {
  const sec = Math.max(0, Math.min(24 * 3600, Number(b.sec) || 0)), seen = Math.max(0, Math.min(24 * 3600, Math.round(Number(b.seen) || 0)))
  const dur = Number(b.dur) > 0 ? Math.min(24 * 3600, Number(b.dur)) : (v.duration || null)
  const { data: had } = await sb.from('roarstudio_watch').select('furthest, seen, plays').eq('version_id', v.id).eq('viewer', viewer).maybeSingle()
  const now = new Date().toISOString()
  if (had) await sb.from('roarstudio_watch').update({ furthest: Math.max(had.furthest, sec), seen: Math.max(had.seen, seen), plays: had.plays + (b.start ? 1 : 0), duration: dur, name, updated_at: now }).eq('version_id', v.id).eq('viewer', viewer)
  else await sb.from('roarstudio_watch').insert({ version_id: v.id, project_id: v.project_id, viewer, name, user_id: userId, furthest: sec, seen, duration: dur, plays: 1 })
  return json({ ok: true })
}

// a point on a picture, both numbers between 0 and 1
function cleanPos(v: any) {
  if (!v || typeof v !== 'object') return null
  const x = Number(v.x), y = Number(v.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x: Math.max(0, Math.min(1, Math.round(x * 1e4) / 1e4)), y: Math.max(0, Math.min(1, Math.round(y * 1e4) / 1e4)) }
}
// picks (Alex, 8 Nov): a heart on a picture, one per person; the same call puts it on and takes it off
async function picksOf(projectId: string) {
  const { data } = await sb.from('roarstudio_picks').select('track_id, user_id, guest_name, created_at').eq('project_id', projectId)
  const who = await names((data || []).map((r: any) => r.user_id))
  return (data || []).map((r: any) => ({ track_id: r.track_id, user_id: r.user_id, by: r.user_id ? (who[r.user_id] || 'Member') : (r.guest_name || 'Guest'), created_at: r.created_at }))
}
async function togglePick(projectId: string, trackId: string, userId: string | null, guest: string | null) {
  let q = sb.from('roarstudio_picks').select('id').eq('track_id', trackId)
  q = userId ? q.eq('user_id', userId) : q.ilike('guest_name', String(guest).replace(/[%_\\]/g, (m) => '\\' + m))
  const { data: had } = await q.maybeSingle()
  if (had) await sb.from('roarstudio_picks').delete().eq('id', had.id)
  else await sb.from('roarstudio_picks').insert({ project_id: projectId, track_id: trackId, user_id: userId, guest_name: userId ? null : guest })
  return json({ picked: !had, picks: await picksOf(projectId) })
}

// an address to upload to, given to someone with a link, is counted even when no note follows (28 Dec 2026)
async function startOk(kind: string, project: string, ip: string, size: number) {
  const { count } = await sb.from('roar_transfer_starts').select('id', { count: 'exact', head: true }).eq('kind', kind).eq('ref', project).gte('at', new Date(Date.now() - 36e5).toISOString())
  if ((count || 0) >= 120) return false
  await sb.from('roar_transfer_starts').insert({ kind, ref: project, ip: ip || null, size })
  return true
}
async function guestBusy(projectId: string) {
  const { count } = await sb.from('roarstudio_comments').select('id', { count: 'exact', head: true }).eq('project_id', projectId).not('guest_name', 'is', null).gte('created_at', new Date(Date.now() - 36e5).toISOString())
  return (count || 0) >= 60
}
// a picture with a note is at most 25 MB; a bigger one is deleted and left off the note
async function attSmall(key: string, projectId: string) {
  const h = await r2.fetch(at(key), { method: 'HEAD' })
  if (!h.ok) return false
  if (Number(h.headers.get('content-length')) > 25 * 1024 * 1024) { await deleteKeys([key], projectId); return false }
  return true
}
async function deleteKeys(keys: string[], project: string) {
  // the light copy beside it goes too (28 Dec 2026); deleting one that is not there does nothing
  for (const k of keys) if (k && isId(project) && k.startsWith(`studio/${project}/`) && !k.includes('..')) { try { await Promise.all([k, lightKey(k)].map((x) => r2.fetch(at(x), { method: 'DELETE' }))) } catch (e) { console.error('delete', k, e) } }
}
// "No download" (Alex, 28 Dec 2026): someone with such a link plays and sees a light copy, never the original. The browser of
// whoever uploads or shares makes it (light-put, light-done); until there is one the original plays, as before.
const lightKey = (k: string) => `${k}.light`
// the most each kind may weigh: a film is 720p at 2.5 Mbps (light-video.js), so 3 GB is more than two hours
const LIGHT = { 'audio/mp4': 80 * 1024 ** 2, 'audio/wav': 80 * 1024 ** 2, 'image/jpeg': 80 * 1024 ** 2, 'video/mp4': 3 * GB } as Record<string, number>

async function handle(req: Request): Promise<Response> {
  let b: Record<string, any> = {}
  try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
  b._ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim().slice(0, 64)
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  let uid: string | null = null
  if (jwt && jwt.split('.').length === 3) {
    const { data } = await sb.auth.getUser(jwt)
    uid = data?.user?.id && (await fullIn(jwt)) ? data.user.id : null
  }

  if (b.action === 'health') return json({ ok: !!(account && Deno.env.get('R2_ACCESS_KEY_ID')) })

  if (b.action === 'notify-sweep' || b.action === 'ending-sweep') {
    const { data: conf } = await sb.from('roarstudio_conf').select('hook_token').eq('id', 1).maybeSingle()
    if (!conf || req.headers.get('x-roarstudio-hook') !== conf.hook_token) return json({ error: 'not allowed' }, 403)
    return json(b.action === 'ending-sweep' ? await endingSweep() : await notifySweep())
  }

  // the waiting list from the pricing pages (Alex, 8 Nov 2026: "pre-order, leave your name, next to Coming soon"); no account needed
  if (b.action === 'waitlist') {
    const email = String(b.email || '').trim().toLowerCase().slice(0, 200)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'bad email' }, 400)
    const plan = b.plan === 'transfer-pro' ? 'transfer-pro' : 'studio-pro'
    const billing = b.billing === 'year' ? 'year' : b.billing === 'month' ? 'month' : null
    const { count: lately } = await sb.from('roarstudio_waitlist').select('id', { count: 'exact', head: true }).eq('ip', b._ip || '').gte('created_at', new Date(Date.now() - 36e5).toISOString())
    if ((lately || 0) >= 5) return json({ ok: true })
    const { error } = await sb.from('roarstudio_waitlist').upsert({ email, plan, billing, lang: b.lang === 'el' ? 'el' : 'en', ip: b._ip || null }, { onConflict: 'email,plan' })
    if (error) return json({ error: 'Try again in a minute.' }, 500)
    return json({ ok: true })
  }

  // Studio Pro of the caller (Alex, 8 Nov 2026): the admins always, else a row whose `until` is empty or ahead
  if (b.action === 'pro-me') {
    if (!uid) return json({ pro: false })
    const { data: adm } = await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()
    const { data: me } = await sb.from('roarstudio_pro').select('until').eq('user_id', uid).maybeSingle()
    return json({ pro: !!adm || (!!me && live(me.until)), admin: !!adm, until: adm ? null : me?.until || null })
  }

  // ---------- people without an account, through a share link ----------
  if (typeof b.action === 'string' && b.action.startsWith('share-') && b.action !== 'share-create') {
    const o = await openShare(b)
    if (!o.share) return json({ error: o.error, locked: o.locked }, o.status)
    const s = o.share
    // a member of the project on its own link (signed in): their visits and plays are not counted as the link's (Alex, 9 Nov)
    const mine = !!uid && !!(await roleOf(uid, s.project_id))
    // Awaiting payment (Alex, 10 Nov 2026; supabase/transfer-paylock.sql): while the link's pay_lock is on, someone with it
    // gets only what it is (share-open: the project's name, who sent it, the files' names and sizes) and nothing that
    // plays, shows or downloads; members of the project and the admins still open it. Off again, it works at once.
    const payLock = !!s.pay_lock && !mine && !(uid && (await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()).data)
    if (payLock && b.action !== 'share-open') return json({ error: 'payment', locked_payment: true }, 423)
    const inShare = async (versionId: string) => {
      if (!isId(versionId)) return null
      const { data: v } = await sb.from('roarstudio_versions').select('*').eq('id', versionId).eq('project_id', s.project_id).maybeSingle()
      if (!v || (s.track_id && v.track_id !== s.track_id)) return null
      if (s.kind === 'finals' && !v.final_at) return null
      if (s.kind === 'select') {
        const { data: tf } = await sb.from('roarstudio_tracks').select('folder_id').eq('id', v.track_id).maybeSingle()
        if (!tf || !s.folder_id || tf.folder_id !== s.folder_id) return null
      }
      if (s.kind === 'playlist') {
        const { data: pl } = await sb.from('roarstudio_playlists').select('items').eq('id', s.playlist_id).maybeSingle()
        if (!pl || !(pl.items || []).includes(v.track_id)) return null
      }
      return v
    }
    if (b.action === 'share-open') {
      const { data: project } = await sb.from('roarstudio_projects').select('id, title, artist, color, owner, cover, credits').eq('id', s.project_id).maybeSingle()
      const finals = s.kind === 'finals'
      let playlist: any = null
      if (s.kind === 'playlist' && s.playlist_id) {
        const { data: pl } = await sb.from('roarstudio_playlists').select('id, title, items').eq('id', s.playlist_id).maybeSingle()
        playlist = pl
      }
      let tq = sb.from('roarstudio_tracks').select('id, title, position').eq('project_id', s.project_id).order('position').order('created_at')
      if (s.track_id) tq = tq.eq('id', s.track_id)
      if (s.kind === 'playlist') tq = tq.in('id', playlist?.items?.length ? playlist.items : ['00000000-0000-0000-0000-000000000000'])
      // Photo library (Alex, 2 Dec): a selection link shows only the pictures of its library
      let library: any = null
      if (s.kind === 'select') {
        tq = tq.eq('folder_id', s.folder_id || '00000000-0000-0000-0000-000000000000')
        const { data: fo } = await sb.from('roarstudio_folders').select('id, name, sel').eq('id', s.folder_id || '00000000-0000-0000-0000-000000000000').maybeSingle()
        // the PIN for downloads never goes to the page: only whether there is one
        if (fo) { const st = { ...(fo.sel || {}) }; const pin = !!st.pin; delete st.pin; library = { id: fo.id, name: fo.name, sel: { ...st, pin } } }
      }
      let { data: tracks } = await tq
      if (playlist) tracks = (playlist.items as string[]).map((id) => (tracks || []).find((t: any) => t.id === id)).filter(Boolean)
      const tids = (tracks || []).map((t: any) => t.id)
      let vq = sb.from('roarstudio_versions').select('id, track_id, n, label, file_name, size, mime, duration, lufs, peak_db, sample_rate, channels, peaks, approved_at, approved_by, final_at, final_by, thumb, width, height, created_at, uploaded_by, true_peak').in('track_id', tids).order('n')
      if (finals) vq = vq.not('final_at', 'is', null)
      const { data: versions } = tids.length ? await vq : { data: [] }
      if (finals) { const has = new Set((versions || []).map((v: any) => v.track_id)); tracks = (tracks || []).filter((t: any) => has.has(t.id)) }
      const vids = (versions || []).map((v: any) => v.id)
      const { data: comments } = vids.length && !finals ? await sb.from('roarstudio_comments').select('id, version_id, parent_id, at_sec, end_sec, body, author, guest_name, done, created_at, sketch, voice_sec, pos, attach').in('version_id', vids).order('created_at') : { data: [] }
      const who = await names([project?.owner, ...(comments || []).map((c: any) => c.author), ...(versions || []).map((v: any) => v.uploaded_by)])
      if (!mine) await logEvent(s.project_id, 'view', null, String(b.name || '').slice(0, 60) || 'Someone with the link')
      if (payLock) {
        // the newest version of each file (on a Finals link, its final one): its name, size and kind, no address, no picture
        const files = (tracks || []).map((t: any) => {
          const vs = (versions || []).filter((v: any) => v.track_id === t.id)
          const v = vs[vs.length - 1]
          return v ? { title: t.title, name: v.file_name, size: v.size, mime: v.mime } : null
        }).filter(Boolean)
        return json({ locked_payment: true, kind: s.kind || 'review', expires: s.expires_at, studio: await studioOf(project?.owner), files,
          project: { title: project?.title || '', artist: project?.artist || '', color: project?.color || null, owner_name: who[project?.owner] || '' },
          playlist: playlist ? { title: playlist.title } : null })
      }
      return json({ project: { ...project, owner_name: who[project?.owner] || '' }, tracks, versions, comments, names: who,
        picks: s.kind === 'finals' ? [] : await picksOf(s.project_id), reactions: s.kind === 'finals' ? [] : await reactionsOf(s.project_id), kind: s.kind || 'review', playlist: playlist ? { id: playlist.id, title: playlist.title } : null, library, studio: await studioOf(project?.owner),
        can: finals ? { comment: false, approve: false, download: true } : { comment: s.can_comment, approve: s.can_approve, download: s.can_download }, expires: s.expires_at })
    }
    if (b.action === 'share-pin') {
      if (s.kind !== 'select' || !s.folder_id) return json({ error: 'not allowed' }, 403)
      const { data: fo } = await sb.from('roarstudio_folders').select('sel').eq('id', s.folder_id).maybeSingle()
      const pin = String(fo?.sel?.pin || '')
      if (!pin) return json({ ok: true })
      const { count: fails } = await sb.from('roarstudio_pw_fails').select('id', { count: 'exact', head: true }).eq('token', s.token).gte('at', new Date(Date.now() - 15 * 60e3).toISOString())
      if ((fails || 0) >= 10) return json({ error: 'Too many tries. Try again in 15 minutes.' }, 429)
      if (String(b.pin || '') !== pin) { await sb.from('roarstudio_pw_fails').insert({ token: s.token, ip: b._ip || null }); return json({ error: 'That PIN is not right.' }, 401) }
      return json({ ok: true })
    }
    if (b.action === 'share-url') {
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      // may they have the original: the link says so; on a selection its folder does, with its PIN when it has one
      let orig = mine || s.can_download || s.kind === 'finals'
      if (s.kind === 'select' && !mine) {
        const { data: fo } = await sb.from('roarstudio_folders').select('sel').eq('id', s.folder_id).maybeSingle()
        const pin = String(fo?.sel?.pin || '')
        orig = !!fo?.sel?.dl
        if (orig && pin) {
          if (b.download && String(b.pin || '') !== pin) return json({ error: 'pin' }, 401)
          orig = !!b.download
        }
      }
      if (b.download && !orig) return json({ error: 'not allowed' }, 403)
      if (!mine) await logEvent(s.project_id, b.download ? 'download' : 'stream', v, String(b.name || '').slice(0, 60) || 'Someone with the link')
      const q: Record<string, string> = b.download ? { 'response-content-disposition': `attachment; filename="${safeName(v.file_name)}"` } : {}
      return json({ url: await presign('GET', !orig && v.light ? lightKey(v.file_key) : v.file_key, q, 6 * 3600) })
    }
    if (b.action === 'share-comment') {
      if (!s.can_comment || s.kind === 'finals') return json({ error: 'not allowed' }, 403)
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      if (await guestBusy(s.project_id)) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      const body = String(b.body || '').trim().slice(0, 4000)
      const name = String(b.name || '').trim().slice(0, 60) || 'Guest'
      const voice = voiceOk(b.voice, s.project_id) ? b.voice : null
      if (!body && !voice) return json({ error: 'empty' }, 400)
      const row: Record<string, unknown> = { version_id: v.id, project_id: s.project_id, body, guest_name: name, at_sec: Number.isFinite(Number(b.at_sec)) && b.at_sec !== null ? Number(b.at_sec) : null }
      if (isId(b.parent)) { const { data: pc } = await sb.from('roarstudio_comments').select('id').eq('id', b.parent).eq('version_id', v.id).maybeSingle(); if (pc) row.parent_id = pc.id }
      const sk = cleanSketch(b.sketch)
      if (sk) row.sketch = sk
      const ps = cleanPos(b.pos)
      if (ps) row.pos = ps
      if (voice) { row.voice = voice; row.voice_sec = Math.max(0, Math.min(600, Number(b.voice_sec) || 0)) }
      if (attOk(b.attach, s.project_id) && (await attSmall(b.attach, s.project_id))) row.attach = b.attach
      if (row.at_sec != null && Number.isFinite(Number(b.end_sec)) && b.end_sec !== null && Number(b.end_sec) > Number(row.at_sec)) row.end_sec = Number(b.end_sec)
      const { data, error } = await sb.from('roarstudio_comments').insert(row).select('id, version_id, parent_id, at_sec, end_sec, body, author, guest_name, done, created_at, sketch, voice_sec, pos, attach').single()
      if (error) return json({ error: error.message }, 500)
      if (Array.isArray(b.mentions) && b.mentions.length) {
        // at most 10 notes with @names from links an hour per project, 5 names a note
        const { count: lately } = await sb.from('roarstudio_comments').select('id', { count: 'exact', head: true }).eq('project_id', s.project_id).not('mentioned_at', 'is', null).not('guest_name', 'is', null).gte('mentioned_at', new Date(Date.now() - 36e5).toISOString())
        if ((lately || 0) < 10) { await mentionMail(s.project_id, data, b.mentions.slice(0, 5), `${name} (guest)`, null); await sb.from('roarstudio_comments').update({ mentioned_at: new Date().toISOString() }).eq('id', data.id) }
      }
      return json({ comment: data })
    }
    if (b.action === 'share-pick') {
      if (s.kind === 'finals' || !isId(b.track)) return json({ error: 'not allowed' }, 403)
      const { data: t } = await sb.from('roarstudio_tracks').select('id, project_id').eq('id', b.track).eq('project_id', s.project_id).maybeSingle()
      if (!t || (s.track_id && s.track_id !== t.id)) return json({ error: 'not found' }, 404)
      if (s.kind === 'playlist') { const { data: pl } = await sb.from('roarstudio_playlists').select('items').eq('id', s.playlist_id).maybeSingle(); if (!pl || !(pl.items || []).includes(t.id)) return json({ error: 'not found' }, 404) }
      if (s.kind === 'select') { const { data: tf } = await sb.from('roarstudio_tracks').select('folder_id').eq('id', t.id).maybeSingle(); if (!tf || !s.folder_id || tf.folder_id !== s.folder_id) return json({ error: 'not found' }, 404) }
      const name = String(b.name || '').trim().slice(0, 60)
      if (!name) return json({ error: 'name' }, 400)
      return await togglePick(s.project_id, t.id, null, name)
    }
    if (b.action === 'share-submit') {
      if (s.kind !== 'select' || !s.folder_id) return json({ error: 'not allowed' }, 403)
      const name = String(b.name || '').trim().slice(0, 60)
      if (!name) return json({ error: 'name' }, 400)
      const { count: lately } = await sb.from('roarstudio_selections').select('id', { count: 'exact', head: true }).eq('share_token', s.token).gte('created_at', new Date(Date.now() - 36e5).toISOString())
      if ((lately || 0) >= 10) return json({ error: 'Too many selections from this link in the last hour. Try again later.' }, 429)
      const { data: ts } = await sb.from('roarstudio_tracks').select('id, title, position').eq('folder_id', s.folder_id).order('position').order('created_at')
      const tids = (ts || []).map((t: any) => t.id)
      let pq = sb.from('roarstudio_picks').select('track_id').eq('project_id', s.project_id)
      pq = uid ? pq.eq('user_id', uid) : pq.ilike('guest_name', name.replace(/[%_\\]/g, (m) => '\\' + m))
      const { data: pk } = tids.length ? await pq.in('track_id', tids) : { data: [] }
      const picked = (ts || []).filter((t: any) => (pk || []).some((p: any) => p.track_id === t.id))
      if (!picked.length) return json({ error: 'Pick at least one photo first.' }, 400)
      const note = String(b.note || '').trim().slice(0, 4000) || null
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(b.email || '').trim()) ? String(b.email).trim().toLowerCase().slice(0, 200) : null
      const { data: fset } = await sb.from('roarstudio_folders').select('sel').eq('id', s.folder_id).maybeSingle()
      const most = Number(fset?.sel?.limit) || 0
      if (most > 0 && picked.length > most) return json({ error: `You can choose up to ${most} photos. Take some out first.` }, 400)
      const { data: sel, error } = await sb.from('roarstudio_selections').insert({ project_id: s.project_id, folder_id: s.folder_id, share_token: s.token, user_id: uid, guest_name: uid ? null : name, email, picked: picked.map((t: any) => t.id), note }).select('id, created_at').single()
      if (error) return json({ error: error.message }, 500)
      const { data: fo } = await sb.from('roarstudio_folders').select('name').eq('id', s.folder_id).maybeSingle()
      const { data: pr } = await sb.from('roarstudio_projects').select('id, title, owner').eq('id', s.project_id).maybeSingle()
      const lib = fo?.name || 'Photo library'
      await sb.from('roarstudio_events').insert({ project_id: s.project_id, kind: 'selection', actor: uid, actor_name: name, body: `${picked.length} · ${lib}${note ? ' · ' + note.slice(0, 300) : ''}`.slice(0, 400) })
      // the notes the client left on these pictures go into the email too
      const { data: vs } = await sb.from('roarstudio_versions').select('id, track_id').in('track_id', tids.length ? tids : ['00000000-0000-0000-0000-000000000000'])
      const vids = (vs || []).map((v: any) => v.id)
      const { data: cs } = vids.length ? await sb.from('roarstudio_comments').select('version_id, body').in('version_id', vids).ilike('guest_name', name.replace(/[%_\\]/g, (m) => '\\' + m)).order('created_at') : { data: [] }
      const notesOf = (tid: string) => (cs || []).filter((c: any) => (vs || []).some((v: any) => v.id === c.version_id && v.track_id === tid) && c.body).map((c: any) => c.body)
      const lines = picked.map((t: any) => ({ t: t.title, n: notesOf(t.id) }))
      const { data: people } = await sb.rpc('roarstudio_member_emails', { ps: [s.project_id] })
      const { data: ms } = await sb.from('roarstudio_members').select('user_id, role').eq('project_id', s.project_id)
      const editors = new Set((ms || []).filter((m: any) => m.role === 'editor' || m.role === 'owner').map((m: any) => m.user_id))
      if (pr?.owner) editors.add(pr.owner)
      const to = (people || []).filter((p: any) => editors.has(p.user_id))
      if (pr?.owner && !to.some((p: any) => p.user_id === pr.owner)) {
        const { data: ou } = await sb.auth.admin.getUserById(pr.owner)
        if (ou?.user?.email) to.push({ user_id: pr.owner, email: ou.user.email, name: '' })
      }
      const link = `${PAGE}#d/${s.folder_id}`
      const what = `${name}${email ? ' (' + email + ')' : ''} chose ${picked.length} photo${picked.length === 1 ? '' : 's'} from ${lib}`
      let sent = 0
      for (const p of to.slice(0, 10)) {
        const r = await sendMail(p.email, what, selectionMail(p.name, what, pr?.title || '', lines, note, link),
          `${what} (${pr?.title || ''})\n\n${lines.map((l: any) => '- ' + l.t + (l.n.length ? '\n    ' + l.n.join('\n    ') : '')).join('\n')}${note ? '\n\nNote: ' + note : ''}\n\n${link}`)
        if (r === true) sent++
      }
      return json({ ok: true, id: sel.id, count: picked.length, mailed: sent })
    }
    if (b.action === 'share-voice-add') {
      if (!s.can_comment || s.kind === 'finals') return json({ error: 'not allowed' }, 403)
      if (await guestBusy(s.project_id)) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      if (!(await startOk('studio', s.project_id, b._ip, 0))) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      return await voicePut(s.project_id, b.type)
    }
    const inLinkNote = async (cid: unknown) => {
      if (!isId(cid)) return false
      const { data: c } = await sb.from('roarstudio_comments').select('version_id').eq('id', cid).eq('project_id', s.project_id).maybeSingle()
      return !!c && !!(await inShare(c.version_id))
    }
    if (b.action === 'share-voice-url') { if (!(await inLinkNote(b.comment))) return json({ error: 'not found' }, 404); return await voiceUrl(b.comment, s.project_id) }
    if (b.action === 'share-att-add') {
      if (!s.can_comment || s.kind === 'finals') return json({ error: 'not allowed' }, 403)
      if (await guestBusy(s.project_id)) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      if (!(await startOk('studio', s.project_id, b._ip, 0))) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      return await attPut(s.project_id)
    }
    if (b.action === 'share-att-url') { if (!(await inLinkNote(b.comment))) return json({ error: 'not found' }, 404); return await attUrl(b.comment, s.project_id) }
    if (b.action === 'share-react') {
      if (s.kind === 'finals' || !isId(b.comment) || !EMOJI.includes(b.emoji)) return json({ error: 'not allowed' }, 403)
      const name = String(b.name || '').trim().slice(0, 60)
      if (!name) return json({ error: 'name' }, 400)
      const { data: c } = await sb.from('roarstudio_comments').select('id, project_id').eq('id', b.comment).eq('project_id', s.project_id).maybeSingle()
      if (!c) return json({ error: 'not found' }, 404)
      const { data: had } = await sb.from('roarstudio_reactions').select('id').eq('comment_id', c.id).is('user_id', null).ilike('guest_name', name.replace(/[%_\\]/g, (m) => '\\' + m)).eq('emoji', b.emoji).maybeSingle()
      if (had) await sb.from('roarstudio_reactions').delete().eq('id', had.id)
      else await sb.from('roarstudio_reactions').insert({ comment_id: c.id, project_id: s.project_id, guest_name: name, emoji: b.emoji })
      return json({ reactions: await reactionsOf(s.project_id, c.id) })
    }
    if (b.action === 'share-watch') {
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      if (mine) return await watchSave(v, uid, (await names([uid]))[uid] || null, uid, b)
      const name = String(b.name || '').trim().slice(0, 60) || 'Someone with the link'
      return await watchSave(v, 'g:' + name.toLowerCase(), name, null, b)
    }
    if (b.action === 'share-stems') {
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      // the stems are the originals themselves: only with a link that may download
      return json({ stems: mine || s.can_download || s.kind === 'finals' ? await stemsOf(v.id) : [] })
    }
    if (b.action === 'share-stills') {
      if (s.kind === 'finals') return json({ stills: [] })
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      const { data: t } = await sb.from('roarstudio_tracks').select('title').eq('id', v.track_id).maybeSingle()
      return json({ stills: await stillsOf(v.id, t?.title || v.file_name) })
    }
    if (b.action === 'share-still-add') {
      if (!s.can_comment || s.kind === 'finals') return json({ error: 'not allowed' }, 403)
      if (await guestBusy(s.project_id)) return json({ error: 'Too many notes from links in the last hour. Try again later.' }, 429)
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      return await addStill(v, b, null, String(b.name || '').trim().slice(0, 60) || 'Guest')
    }
    if (b.action === 'share-approve') {
      if (!s.can_approve || s.kind === 'finals') return json({ error: 'not allowed' }, 403)
      const v = await inShare(b.version)
      if (!v) return json({ error: 'not found' }, 404)
      const name = String(b.name || '').trim().slice(0, 60) || 'Guest'
      const { data } = await sb.from('roarstudio_versions').update({ approved_at: new Date().toISOString(), approved_by: name }).eq('id', v.id).select('approved_at, approved_by').single()
      return json(data || {})
    }
    return json({ error: 'unknown action' }, 400)
  }

  // ---------- members, with a Roar account ----------
  if (!uid) return json({ error: 'signed-out' }, 401)

  const project = String(b.project || '')
  const role = await roleOf(uid, project)
  // the space of whoever owns the project, shared with their transfers (Alex, 26 Dec 2026; supabase/transfer-space.sql).
  // New files go in only while the owner has Pro. Answers what is wrong, or null.
  const noRoom = async (size: number): Promise<string | null> => {
    const { data: p } = await sb.from('roarstudio_projects').select('owner').eq('id', project).maybeSingle()
    const { data: s, error } = p ? await sb.rpc('roar_transfer_space', { u: p.owner }) : { data: null, error: null }
    if (error || !s) return 'Could not check the space. Try again in a minute.'
    const own = p?.owner === uid
    if (!s.pro) return own ? 'Your RoarTransfer Pro has ended. Renew it to add files.' : 'The owner of this project no longer has RoarTransfer Pro, so no files can be added.'
    if (!s.admin && size > Number(s.left)) {
      const g = Math.floor(Number(s.left) / 1e8) / 10
      return own ? `You have ${g} GB left of your ${Math.floor(Number(s.limit) / 1e9)} GB. Delete a file or a transfer to make room.` : 'There is no room left for this file. Ask the owner of the project to make some.'
    }
    return null
  }

  if (b.action === 'upload-create') {
    if (!can(role, 'editor')) return json({ error: 'not allowed' }, 403)
    const size = Number(b.size) || 0
    if (size <= 0 || size > MAX_FILE) return json({ error: 'Files can be up to 20 GB.' }, 400)
    const no = await noRoom(size)
    if (no) return json({ error: no }, 400)
    const key = `studio/${project}/${crypto.randomUUID()}-${safeName(b.name)}`
    const r = await r2.fetch(`${at(key)}?uploads`, { method: 'POST', headers: { 'Content-Type': String(b.type || 'application/octet-stream') } })
    const uploadId = tag(await r.text(), 'UploadId')
    if (!r.ok || !uploadId) return json({ error: `Could not start the upload (${r.status})` }, 502)
    return json({ key, uploadId })
  }
  const ownKey = (key: unknown) => typeof key === 'string' && key.startsWith(`studio/${project}/`) && !key.includes('..')

  if (b.action === 'upload-sign') {
    if (!can(role, 'editor') || !ownKey(b.key) || !b.uploadId) return json({ error: 'not allowed' }, 403)
    const most = Math.ceil(MAX_FILE / PART)
    const parts = (Array.isArray(b.parts) ? b.parts : []).map(Number).filter((n: number) => n >= 1 && n <= most).slice(0, 50)
    const urls: Record<number, string> = {}
    for (const n of parts) urls[n] = await presign('PUT', b.key, { partNumber: String(n), uploadId: String(b.uploadId) })
    return json({ urls })
  }

  if (b.action === 'upload-abort') {
    if (!can(role, 'editor') || !ownKey(b.key) || !b.uploadId) return json({ error: 'not allowed' }, 403)
    await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(String(b.uploadId))}`, { method: 'DELETE' })
    return json({ ok: true })
  }

  if (b.action === 'upload-complete') {
    if (!can(role, 'editor') || !ownKey(b.key) || !b.uploadId || !Array.isArray(b.parts) || !b.parts.length) return json({ error: 'not allowed' }, 403)
    // asked a second time because the first answer was lost: the version or stem it made, never another (28 Dec 2026)
    const { data: done } = await sb.from('roarstudio_versions').select('*').eq('file_key', b.key).eq('project_id', project).maybeSingle()
    if (done) return json({ version: done })
    const { data: doneStem } = await sb.from('roarstudio_stems').select('*').eq('file_key', b.key).eq('project_id', project).maybeSingle()
    if (doneStem) return json({ stem: doneStem })
    const xml = '<CompleteMultipartUpload>' + b.parts.sort((x: any, y: any) => x.n - y.n)
      .map((p: any) => `<Part><PartNumber>${Number(p.n)}</PartNumber><ETag>${String(p.etag).replace(/[<>&]/g, '')}</ETag></Part>`).join('') + '</CompleteMultipartUpload>'
    const r = await r2.fetch(`${at(b.key)}?uploadId=${encodeURIComponent(String(b.uploadId))}`, { method: 'POST', body: xml, headers: { 'Content-Type': 'application/xml' } })
    const text = await r.text()
    const head = await r2.fetch(at(b.key), { method: 'HEAD' })
    // put together by the first ask, which stopped before it wrote the version: the file is there, so it goes on
    if ((!r.ok || text.includes('<Error>')) && !(tag(text, 'Code') === 'NoSuchUpload' && head.ok)) return json({ error: `Could not finish the upload (${tag(text, 'Code') || r.status})` }, 502)
    const size = Number(head.headers.get('content-length')) || Number(b.size) || 0
    if (size > MAX_FILE) { await deleteKeys([b.key], project); return json({ error: 'Files can be up to 20 GB.' }, 400) }
    // files sent side by side: the room is looked at again when each one is up
    const no = await noRoom(size)
    if (no) { await deleteKeys([b.key], project); return json({ error: no }, 400) }
    // a stem of a version (Alex, 8 Nov): kept beside the version, not as a new file
    if (isId(b.stem_of)) {
      const { data: pv } = await sb.from('roarstudio_versions').select('id').eq('id', b.stem_of).eq('project_id', project).maybeSingle()
      if (!pv) { await deleteKeys([b.key], project); return json({ error: 'not found' }, 404) }
      const { count: sc } = await sb.from('roarstudio_stems').select('id', { count: 'exact', head: true }).eq('version_id', pv.id)
      const { data: st, error: se } = await sb.from('roarstudio_stems').insert({ version_id: pv.id, project_id: project, name: String(b.title || b.name || 'Stem').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 120), file_key: b.key, size, mime: String(b.type || '').slice(0, 100), position: sc || 0, created_by: uid }).select('id, version_id, name, size, mime, created_by').single()
      if (se) { await deleteKeys([b.key], project); return json({ error: se.message }, 500) }
      return json({ stem: st })
    }
    // the track: the one given (in this project) or a new one
    let trackId = isId(b.track) ? b.track : null
    if (trackId) {
      const { data: t } = await sb.from('roarstudio_tracks').select('id').eq('id', trackId).eq('project_id', project).maybeSingle()
      if (!t) trackId = null
    }
    if (!trackId) {
      const { count } = await sb.from('roarstudio_tracks').select('id', { count: 'exact', head: true }).eq('project_id', project)
      let folder: string | null = null
      if (isId(b.folder)) { const { data: f } = await sb.from('roarstudio_folders').select('id').eq('id', b.folder).eq('project_id', project).maybeSingle(); folder = f?.id || null }
      const { data: t, error } = await sb.from('roarstudio_tracks').insert({ project_id: project, folder_id: folder, title: String(b.title || b.name || 'Untitled').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 200), position: count || 0, created_by: uid }).select('id').single()
      if (error) return json({ error: error.message }, 500)
      trackId = t.id
    }
    const m = b.meta || {}
    const num = (x: unknown) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : null)
    const peaks = Array.isArray(m.peaks) ? m.peaks.slice(0, 2000).map((x: unknown) => Math.max(0, Math.min(1, Math.round(Number(x) * 1000) / 1000 || 0))) : null
    const { data: v, error } = await sb.from('roarstudio_versions').insert({
      track_id: trackId, project_id: project, file_key: b.key, file_name: String(b.name || 'file').slice(0, 300), size,
      mime: String(b.type || '').slice(0, 100), label: String(b.label || '').trim().slice(0, 80), uploaded_by: uid,
      duration: num(m.duration), lufs: num(m.lufs), peak_db: num(m.peak_db), sample_rate: num(m.sample_rate), channels: num(m.channels), peaks,
      width: num(m.width), height: num(m.height), true_peak: num(m.true_peak),
      thumb: typeof m.thumb === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.thumb) && m.thumb.length < 120000 ? m.thumb : null,
    }).select().single()
    if (error) { await deleteKeys([b.key], project); return json({ error: error.message }, 500) }
    return json({ version: v })
  }

  if (b.action === 'url') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, track_id, file_key, file_name, project_id').eq('id', b.version).maybeSingle()
    if (!v || !can(await roleOf(uid, v.project_id), 'listener')) return json({ error: 'not found' }, 404)
    if (b.download) await logEvent(v.project_id, 'download', v, null, uid)
    const q: Record<string, string> = b.download ? { 'response-content-disposition': `attachment; filename="${safeName(v.file_name)}"` } : {}
    return json({ url: await presign('GET', v.file_key, q, 6 * 3600) })
  }

  // the light copy of a file, for links without download: an address to put it at, then a look at what came
  if (b.action === 'light-put' || b.action === 'light-done') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, file_key, project_id').eq('id', b.version).maybeSingle()
    if (!v || !can(await roleOf(uid, v.project_id), 'editor')) return json({ error: 'not found' }, 404)
    const type = String(b.type || '')
    if (!Object.hasOwn(LIGHT, type)) return json({ error: 'bad type' }, 400)
    if (b.action === 'light-put') {
      if (!(Number(b.size) > 0) || Number(b.size) > LIGHT[type]) return json({ error: 'too big' }, 400)
      return json({ url: await presign('PUT', lightKey(v.file_key), {}, 900) })
    }
    const h = await r2.fetch(at(lightKey(v.file_key)), { method: 'HEAD' })
    const n = Number(h.headers.get('content-length'))
    if (!h.ok || !n) return json({ error: 'not there' }, 404)
    if (n > LIGHT[type]) { await r2.fetch(at(lightKey(v.file_key)), { method: 'DELETE' }); return json({ error: 'too big' }, 400) }
    const { error } = await sb.from('roarstudio_versions').update({ light: type }).eq('id', v.id)
    return error ? json({ error: error.message }, 500) : json({ ok: true })
  }

  if (b.action === 'pick') {
    if (!isId(b.track)) return json({ error: 'not found' }, 404)
    const { data: t } = await sb.from('roarstudio_tracks').select('id, project_id').eq('id', b.track).maybeSingle()
    if (!t || !can(await roleOf(uid, t.project_id), 'listener')) return json({ error: 'not found' }, 404)
    return await togglePick(t.project_id, t.id, uid, null)
  }
  if (b.action === 'voice-add' || b.action === 'stems') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id').eq('id', b.version).maybeSingle()
    const r = v ? await roleOf(uid, v.project_id) : null
    if (!v || !can(r, 'listener')) return json({ error: 'not found' }, 404)
    if (b.action === 'voice-add') { if (!can(r, 'commenter')) return json({ error: 'not allowed' }, 403); return await voicePut(v.project_id, b.type) }
    return json({ stems: await stemsOf(v.id) })
  }
  if (b.action === 'att-add' || b.action === 'watch') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id, duration').eq('id', b.version).maybeSingle()
    const r = v ? await roleOf(uid, v.project_id) : null
    if (!v || !can(r, 'listener')) return json({ error: 'not found' }, 404)
    if (b.action === 'watch') return await watchSave(v, uid, (await names([uid]))[uid] || null, uid, b)
    if (!can(r, 'commenter')) return json({ error: 'not allowed' }, 403)
    return await attPut(v.project_id)
  }
  if (b.action === 'att-url') {
    const res = await attUrl(b.comment, null)
    const d = await res.clone().json()
    if (!d.project || !can(await roleOf(uid, d.project), 'listener')) return json({ error: 'not found' }, 404)
    return json({ url: d.url })
  }
  if (b.action === 'mention') {
    if (!isId(b.comment)) return json({ error: 'not found' }, 404)
    const { data: c } = await sb.from('roarstudio_comments').select('id, project_id, version_id, body, author, mentioned_at').eq('id', b.comment).maybeSingle()
    if (!c || c.author !== uid) return json({ error: 'not allowed' }, 403)
    if (c.mentioned_at) return json({ sent: 0 })
    await sb.from('roarstudio_comments').update({ mentioned_at: new Date().toISOString() }).eq('id', c.id)
    return json({ sent: await mentionMail(c.project_id, c, b.users, (await names([uid]))[uid] || 'Someone', uid) })
  }
  if (b.action === 'voice-url') {
    const res = await voiceUrl(b.comment, null)
    const d = await res.clone().json()
    if (!d.project || !can(await roleOf(uid, d.project), 'listener')) return json({ error: 'not found' }, 404)
    return json({ url: d.url })
  }
  if (b.action === 'stem-delete') {
    if (!isId(b.stem)) return json({ error: 'not found' }, 404)
    const { data: st } = await sb.from('roarstudio_stems').select('id, project_id, file_key').eq('id', b.stem).maybeSingle()
    if (!st) return json({ ok: true })
    if (!can(await roleOf(uid, st.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    await sb.from('roarstudio_stems').delete().eq('id', st.id)
    await deleteKeys([st.file_key], st.project_id)
    return json({ ok: true })
  }

  if (b.action === 'stills' || b.action === 'still-add') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id, track_id, file_name').eq('id', b.version).maybeSingle()
    const r = v ? await roleOf(uid, v.project_id) : null
    if (!v || !can(r, 'listener')) return json({ error: 'not found' }, 404)
    if (b.action === 'still-add') { if (!can(r, 'commenter')) return json({ error: 'not allowed' }, 403); return await addStill(v, b, uid, null) }
    const { data: t } = await sb.from('roarstudio_tracks').select('title').eq('id', v.track_id).maybeSingle()
    return json({ stills: await stillsOf(v.id, t?.title || v.file_name) })
  }
  if (b.action === 'still-delete') {
    if (!isId(b.still)) return json({ error: 'not found' }, 404)
    const { data: st } = await sb.from('roarstudio_stills').select('id, project_id, file_key, author').eq('id', b.still).maybeSingle()
    if (!st) return json({ ok: true })
    if (st.author !== uid && !can(await roleOf(uid, st.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    await sb.from('roarstudio_stills').delete().eq('id', st.id)
    await deleteKeys([st.file_key], st.project_id)
    return json({ ok: true })
  }

  if (b.action === 'approve') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id, approved_at').eq('id', b.version).maybeSingle()
    if (!v || !can(await roleOf(uid, v.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    const who = (await names([uid]))[uid] || 'Member'
    const upd = b.undo ? { approved_at: null, approved_by: null } : { approved_at: new Date().toISOString(), approved_by: who }
    const { data } = await sb.from('roarstudio_versions').update(upd).eq('id', v.id).select('approved_at, approved_by').single()
    return json(data || {})
  }

  // Make it final (Alex, 7 Nov): the version goes into the project's Finals folder, or leaves it with undo
  if (b.action === 'final') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id').eq('id', b.version).maybeSingle()
    if (!v || !can(await roleOf(uid, v.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    const who = (await names([uid]))[uid] || 'Member'
    const upd = b.undo ? { final_at: null, final_by: null } : { final_at: new Date().toISOString(), final_by: who }
    const { data } = await sb.from('roarstudio_versions').update(upd).eq('id', v.id).select('final_at, final_by').single()
    return json(data || {})
  }

  if (b.action === 'delete-version') {
    if (!isId(b.version)) return json({ error: 'not found' }, 404)
    const { data: v } = await sb.from('roarstudio_versions').select('id, project_id, file_key, track_id').eq('id', b.version).maybeSingle()
    if (!v || !can(await roleOf(uid, v.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    const sk = [...(await stillKeys('version_id', v.id)), ...(await extraKeys('version_id', v.id))]
    await sb.from('roarstudio_versions').delete().eq('id', v.id)
    await deleteKeys([v.file_key, ...sk], v.project_id)
    // a track with no version left goes too
    const { count } = await sb.from('roarstudio_versions').select('id', { count: 'exact', head: true }).eq('track_id', v.track_id)
    if (!count) await sb.from('roarstudio_tracks').delete().eq('id', v.track_id)
    return json({ ok: true, trackGone: !count })
  }

  if (b.action === 'delete-track') {
    if (!isId(b.track)) return json({ error: 'not found' }, 404)
    const { data: t } = await sb.from('roarstudio_tracks').select('id, project_id').eq('id', b.track).maybeSingle()
    if (!t || !can(await roleOf(uid, t.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    const { data: vs } = await sb.from('roarstudio_versions').select('id, file_key').eq('track_id', t.id)
    const sk: string[] = []
    for (const v of vs || []) sk.push(...(await stillKeys('version_id', v.id)), ...(await extraKeys('version_id', v.id)))
    await sb.from('roarstudio_tracks').delete().eq('id', t.id)
    await deleteKeys([...(vs || []).map((v: any) => v.file_key), ...sk], t.project_id)
    return json({ ok: true })
  }

  if (b.action === 'delete-project') {
    if (role !== 'owner') return json({ error: 'not allowed' }, 403)
    const { data: vs } = await sb.from('roarstudio_versions').select('file_key').eq('project_id', project)
    const sk = [...(await stillKeys('project_id', project)), ...(await extraKeys('project_id', project))]
    await sb.from('roarstudio_projects').delete().eq('id', project)
    await deleteKeys([...(vs || []).map((v: any) => v.file_key), ...sk], project)
    return json({ ok: true })
  }

  if (b.action === 'share-create') {
    if (!can(role, 'editor')) return json({ error: 'not allowed' }, 403)
    let track: string | null = null
    if (isId(b.track)) {
      const { data: t } = await sb.from('roarstudio_tracks').select('id').eq('id', b.track).eq('project_id', project).maybeSingle()
      track = t?.id || null
    }
    const finals = b.kind === 'finals'
    let playlist: string | null = null
    if (b.kind === 'playlist') {
      if (!isId(b.playlist)) return json({ error: 'not found' }, 404)
      const { data: pl } = await sb.from('roarstudio_playlists').select('id').eq('id', b.playlist).eq('project_id', project).maybeSingle()
      if (!pl) return json({ error: 'not found' }, 404)
      playlist = pl.id
    }
    let folder: string | null = null
    if (b.kind === 'select') {
      if (!isId(b.folder)) return json({ error: 'not found' }, 404)
      const { data: fo } = await sb.from('roarstudio_folders').select('id').eq('id', b.folder).eq('project_id', project).maybeSingle()
      if (!fo) return json({ error: 'not found' }, 404)
      folder = fo.id
    }
    if (finals || playlist || folder) track = null
    const days = [1, 7, 30].includes(Number(b.days)) ? Number(b.days) : null
    const password = String(b.password || '').slice(0, 100)
    let token = newToken(), error: any = null
    for (let i = 0; i < 4; i++) {
      if (i) token = newToken()
      ;({ error } = await sb.from('roarstudio_shares').insert({
        token, project_id: project, track_id: track, kind: finals ? 'finals' : playlist ? 'playlist' : folder ? 'select' : 'review', playlist_id: playlist, folder_id: folder,
        can_comment: finals ? false : b.comment !== false, can_approve: finals ? false : !!b.approve, can_download: finals ? true : !!b.download,
        password_hash: password ? await sha(`${token}:${password}`) : null, expires_at: days ? new Date(Date.now() + days * 864e5).toISOString() : null, created_by: uid,
      }))
      if (!error || error.code !== '23505') break
    }
    if (error) return json({ error: error.message }, 500)
    // Awaiting payment from the start (supabase/transfer-paylock.sql); before that SQL has run the link is made without it
    let payLock = false
    if (b.payLock === true) payLock = !(await sb.from('roarstudio_shares').update({ pay_lock: true }).eq('token', token)).error
    return json({ token, payLock })
  }

  // Awaiting payment on a link already made (Alex, 10 Nov 2026; supabase/transfer-paylock.sql): those who can make links
  if (b.action === 'link-paylock') {
    const token = String(b.token || '')
    if (!/^[A-Za-z0-9]{6,32}$/.test(token)) return json({ error: 'not found' }, 404)
    const { data: sh } = await sb.from('roarstudio_shares').select('token, project_id').eq('token', token).maybeSingle()
    if (!sh || !can(await roleOf(uid, sh.project_id), 'editor')) return json({ error: 'not allowed' }, 403)
    const { error } = await sb.from('roarstudio_shares').update({ pay_lock: b.on === true }).eq('token', token)
    if (error) return json({ error: error.code === '42703' ? 'Awaiting payment is not ready yet (supabase/transfer-paylock.sql).' : error.message }, 500)
    return json({ ok: true, pay_lock: b.on === true })
  }

  // ---------- Admin > Studio Pro (Alex, 8 Nov 2026: "let me make people Pro in the Studio, as in RoarTransfer") ----------
  // Studio Pro includes RoarTransfer Pro: giving it also gives roar_transfer_pro up to the same date, unless they already have
  // a longer one; taking it away ends only the RoarTransfer Pro this gave (supabase/studio-pro.sql)
  if (['pro-list', 'pro-grant', 'pro-revoke', 'waitlist-list'].includes(b.action)) {
    if (!uid) return json({ error: 'not allowed' }, 403)
    const { data: adm } = await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()
    if (!adm) return json({ error: 'not allowed' }, 403)
    if (b.action === 'waitlist-list') {
      const { data } = await sb.from('roarstudio_waitlist').select('email, plan, billing, lang, created_at').order('created_at', { ascending: false }).limit(2000)
      return json({ rows: data || [] })
    }
    if (b.action === 'pro-list') {
      const { data: rows } = await sb.from('roarstudio_pro').select('user_id, until, created_at, updated_at')
      const { data: admins } = await sb.from('roar_admins').select('user_id')
      const ids = [...new Set([...(rows || []).map((r: any) => r.user_id), ...(admins || []).map((a: any) => a.user_id)])]
      const nm = await names(ids)
      const people = await Promise.all(ids.map(async (id: string) => {
        const { data: u } = await sb.auth.admin.getUserById(id)
        const r = (rows || []).find((x: any) => x.user_id === id)
        const isAdmin = (admins || []).some((a: any) => a.user_id === id)
        return { id, email: u?.user?.email || '', name: nm[id] || u?.user?.user_metadata?.name || '', admin: isAdmin, until: r?.until || null, since: r?.created_at || null, given: !!r, pro: isAdmin || (!!r && live(r.until)) }
      }))
      people.sort((a, z) => Number(z.admin) - Number(a.admin) || Number(z.pro) - Number(a.pro) || (a.name || a.email).localeCompare(z.name || z.email))
      return json({ people })
    }
    if (b.action === 'pro-grant') {
      let id = String(b.id || '')
      const email = String(b.email || '').trim().toLowerCase()
      if (!id && email) {
        const { data: found } = await sb.rpc('roarstudio_user_by_email', { e: email })
        id = found || ''
        if (!id) return json({ error: 'There is no Roar account with this email. They need to sign up first.' }, 404)
      }
      if (!isId(id)) return json({ error: 'bad request' }, 400)
      const months = Number(b.months) || 0
      const until = months > 0 ? new Date(Date.now() + months * 30 * 864e5).toISOString() : null
      const billing = months === 0 || months >= 12 ? 'year' : 'month'
      const { data: had } = await sb.from('roarstudio_pro').select('transfer_until, gave_transfer').eq('user_id', id).maybeSingle()
      const { data: tp } = await sb.from('roar_transfer_pro').select('until').eq('user_id', id).maybeSingle()
      // the RoarTransfer Pro this grant gave before counts as ours; a longer one of their own stays as it is
      const ours = !!had?.gave_transfer && !!tp && sameTime(tp.until, had.transfer_until)
      const longer = !!tp && !ours && live(tp.until) && (tp.until === null || (until !== null && new Date(tp.until).getTime() >= new Date(until).getTime()))
      let gave = false
      if (!longer) {
        const { error: te } = tp ? await sb.from('roar_transfer_pro').update({ until, billing }).eq('user_id', id) : await sb.from('roar_transfer_pro').insert({ user_id: id, until, billing })
        if (te) return json({ error: te.message }, 500)
        gave = true
      }
      const row = { user_id: id, until, transfer_until: gave ? until : null, gave_transfer: gave, granted_by: uid, updated_at: new Date().toISOString() }
      const { error } = await sb.from('roarstudio_pro').upsert(row, { onConflict: 'user_id' })
      if (error) return json({ error: error.message }, 500)
      return json({ ok: true, id, until, transfer: gave ? 'given' : 'kept' })
    }
    if (b.action === 'pro-revoke') {
      const id = String(b.id || '')
      if (!isId(id)) return json({ error: 'bad request' }, 400)
      const now = new Date().toISOString()
      const { data: had } = await sb.from('roarstudio_pro').select('transfer_until, gave_transfer').eq('user_id', id).maybeSingle()
      if (!had) return json({ ok: true })
      if (had.gave_transfer) {
        const { data: tp } = await sb.from('roar_transfer_pro').select('until').eq('user_id', id).maybeSingle()
        if (tp && sameTime(tp.until, had.transfer_until)) await sb.from('roar_transfer_pro').update({ until: now }).eq('user_id', id)
      }
      const { error } = await sb.from('roarstudio_pro').update({ until: now, gave_transfer: false, transfer_until: null, updated_at: now }).eq('user_id', id)
      if (error) return json({ error: error.message }, 500)
      return json({ ok: true })
    }
  }

  // ---------- Admin (Alex, 7 Nov: "who made accounts, what they use and how, for every account") ----------
  // only for RoarMe's admins (roar_admins); everything read with the service role
  if (b.action === 'admin-check' || b.action === 'admin-stats') {
    const { data: adm } = await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()
    if (b.action === 'admin-check') return json({ admin: !!adm })
    if (!adm) return json({ error: 'not allowed' }, 403)
    const [pr, me, vr, cm, sh, pl, fd, ev] = await Promise.all([
      sb.from('roarstudio_projects').select('id, title, owner, created_at, updated_at'),
      sb.from('roarstudio_members').select('project_id, user_id, role, created_at'),
      sb.from('roarstudio_versions').select('id, project_id, size, mime, uploaded_by, created_at, final_at, approved_at'),
      sb.from('roarstudio_comments').select('id, project_id, author, guest_name, created_at'),
      sb.from('roarstudio_shares').select('token, project_id, kind, created_at'),
      sb.from('roarstudio_playlists').select('id'),
      sb.from('roarstudio_folders').select('id'),
      sb.from('roarstudio_events').select('kind, project_id, actor, actor_name, created_at').gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString()),
    ])
    const projects = pr.data || [], members = me.data || [], versions = vr.data || [], comments = cm.data || [], shares = sh.data || [], events = ev.data || []
    const kindOf = (m: string) => (/^video\//.test(m || '') ? 'video' : /^image\//.test(m || '') ? 'image' : 'audio')
    const ids = [...new Set([...projects.map((p: any) => p.owner), ...members.map((m: any) => m.user_id), ...versions.map((v: any) => v.uploaded_by)].filter(Boolean))]
    const users: Record<string, any> = {}
    await Promise.all(ids.map(async (id: string) => { const { data } = await sb.auth.admin.getUserById(id); if (data?.user) users[id] = data.user }))
    const nm = await names(ids)
    const accounts = ids.filter((id) => users[id]).map((id: string) => {
      const own = projects.filter((p: any) => p.owner === id), ownIds = new Set(own.map((p: any) => p.id))
      const mine = versions.filter((v: any) => v.uploaded_by === id), notes = comments.filter((c: any) => c.author === id)
      const last = [...mine.map((v: any) => v.created_at), ...notes.map((c: any) => c.created_at), ...own.map((p: any) => p.updated_at)].sort().pop() || null
      return { id, email: users[id].email, name: nm[id] || users[id].user_metadata?.name || '', joined: users[id].created_at, signed_in: users[id].last_sign_in_at,
        projects: own.length, member_of: members.filter((m: any) => m.user_id === id && m.role !== 'owner').length, uploads: mine.length,
        storage: versions.filter((v: any) => ownIds.has(v.project_id)).reduce((a: number, v: any) => a + Number(v.size || 0), 0), notes: notes.length, last }
    }).sort((a: any, z: any) => String(z.last || '').localeCompare(String(a.last || '')))
    const days: Record<string, any> = {}
    for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days[d] = { day: d, uploads: 0, notes: 0, projects: 0, views: 0 } }
    for (const v of versions) { const d = String(v.created_at).slice(0, 10); if (days[d]) days[d].uploads++ }
    for (const c of comments) { const d = String(c.created_at).slice(0, 10); if (days[d]) days[d].notes++ }
    for (const p of projects) { const d = String(p.created_at).slice(0, 10); if (days[d]) days[d].projects++ }
    for (const e of events) { const d = String(e.created_at).slice(0, 10); if (days[d] && (e.kind === 'view' || e.kind === 'stream' || e.kind === 'download')) days[d].views++ }
    const kinds: Record<string, { files: number, bytes: number }> = { audio: { files: 0, bytes: 0 }, video: { files: 0, bytes: 0 }, image: { files: 0, bytes: 0 } }
    for (const v of versions) { const k = kindOf(v.mime); kinds[k].files++; kinds[k].bytes += Number(v.size || 0) }
    const top = projects.map((p: any) => ({ id: p.id, title: p.title, owner: users[p.owner]?.email || '', files: versions.filter((v: any) => v.project_id === p.id).length, bytes: versions.filter((v: any) => v.project_id === p.id).reduce((a: number, v: any) => a + Number(v.size || 0), 0), updated: p.updated_at }))
      .sort((a: any, z: any) => z.bytes - a.bytes).slice(0, 12)
    const ev2 = { view: 0, stream: 0, download: 0 } as Record<string, number>
    for (const e of events) if (ev2[e.kind] !== undefined) ev2[e.kind]++
    return json({
      totals: { accounts: accounts.length, projects: projects.length, files: versions.length, storage: versions.reduce((a: number, v: any) => a + Number(v.size || 0), 0),
        notes: comments.length, guest_notes: comments.filter((c: any) => c.guest_name).length, links: shares.length, finals_links: shares.filter((s: any) => s.kind === 'finals').length,
        playlists: (pl.data || []).length, folders: (fd.data || []).length, finals: versions.filter((v: any) => v.final_at).length, approved: versions.filter((v: any) => v.approved_at).length,
        active7: accounts.filter((a: any) => a.last && Date.now() - new Date(a.last).getTime() < 7 * 864e5).length },
      accounts, days: Object.values(days), kinds, top, link_activity: ev2,
    })
  }

  // storage used by the caller's own projects
  if (b.action === 'usage') {
    const { data: ps } = await sb.from('roarstudio_projects').select('id, title').eq('owner', uid)
    const ids = (ps || []).map((p: any) => p.id)
    // the whole space, with their transfers, for the bar in Settings
    const { data: space } = await sb.rpc('roar_transfer_space', { u: uid })
    if (!ids.length) return json({ bytes: 0, projects: [], space })
    const { data: vs } = await sb.from('roarstudio_versions').select('size, project_id, mime, file_name, final_at').in('project_id', ids)
    const per: Record<string, { bytes: number, files: number, finals: number }> = {}
    const kinds: Record<string, number> = { audio: 0, video: 0, image: 0 }
    for (const v of vs || []) {
      const x = per[v.project_id] ||= { bytes: 0, files: 0, finals: 0 }
      x.bytes += Number(v.size || 0); x.files++; if (v.final_at) x.finals += Number(v.size || 0)
      const k = /^video\//.test(v.mime) ? 'video' : /^image\//.test(v.mime) ? 'image' : 'audio'
      kinds[k] += Number(v.size || 0)
    }
    const projects = (ps || []).map((p: any) => ({ id: p.id, title: p.title, ...(per[p.id] || { bytes: 0, files: 0, finals: 0 }) })).sort((a: any, z: any) => z.bytes - a.bytes)
    return json({ bytes: projects.reduce((a: number, p: any) => a + p.bytes, 0), projects, kinds, space })
  }

  return json({ error: 'unknown action' }, 400)
}

// ---------- the emails (Alex, 7 Nov: notifications as on mixup.media) ----------
// Every 5 minutes (pg_cron roarstudio-notify): what happened since a person's last email, older than 2 minutes so a burst
// of notes goes as one email; people on the daily digest get one email a day. Never to the one who did it.
const KIND_PREF: Record<string, string> = { note: 'notify_notes', version: 'notify_versions', approve: 'notify_approvals', final: 'notify_approvals', shared: 'notify_shared' }
async function notifySweep() {
  const until = new Date(Date.now() - 2 * 60e3)
  const { data: evs } = await sb.from('roarstudio_events').select('*').gte('created_at', new Date(Date.now() - 2 * 864e5).toISOString()).lte('created_at', until.toISOString()).order('created_at')
  if (!evs || !evs.length) return { sent: 0 }
  const pids = [...new Set(evs.map((e: any) => e.project_id))]
  const { data: people } = await sb.rpc('roarstudio_member_emails', { ps: pids })
  const { data: projects } = await sb.from('roarstudio_projects').select('id, title').in('id', pids)
  const tids = [...new Set(evs.map((e: any) => e.track_id).filter(Boolean))]
  const { data: tracks } = tids.length ? await sb.from('roarstudio_tracks').select('id, title').in('id', tids) : { data: [] }
  const vids = [...new Set(evs.map((e: any) => e.version_id).filter(Boolean))]
  const { data: versions } = vids.length ? await sb.from('roarstudio_versions').select('id, n, label').in('id', vids) : { data: [] }
  const uids = [...new Set((people || []).map((p: any) => p.user_id))]
  const { data: prefs } = uids.length ? await sb.from('roarstudio_prefs').select('*').in('user_id', uids) : { data: [] }
  const nameOf: Record<string, string> = {}
  for (const p of people || []) nameOf[p.user_id] = p.name
  const byUser: Record<string, { email: string, name: string, pids: Set<string> }> = {}
  for (const p of people || []) (byUser[p.user_id] ||= { email: p.email, name: p.name, pids: new Set() }).pids.add(p.project_id)
  let sent = 0
  for (const [user, who] of Object.entries(byUser)) {
    const pref: any = (prefs || []).find((x: any) => x.user_id === user) || {}
    const since = pref.last_sent_at ? new Date(pref.last_sent_at) : new Date(Date.now() - 30 * 60e3)
    if (pref.digest && pref.last_sent_at && Date.now() - new Date(pref.last_sent_at).getTime() < 23.5 * 3600e3) continue
    const mine = evs.filter((e: any) => who.pids.has(e.project_id) && new Date(e.created_at) > since && e.actor !== user
      && KIND_PREF[e.kind] && (e.kind !== 'shared' || e.target === user) && pref[KIND_PREF[e.kind]] !== false)
    if (!mine.length) continue
    const lines = mine.map((e: any) => {
      const pt = (projects || []).find((x: any) => x.id === e.project_id)?.title || 'a project'
      const tt = (tracks || []).find((x: any) => x.id === e.track_id)?.title || ''
      const v: any = (versions || []).find((x: any) => x.id === e.version_id)
      const vt = v ? `v${v.n}${v.label ? ' · ' + v.label : ''}` : ''
      const by = e.actor_name || (e.actor ? nameOf[e.actor] : '') || 'Someone'
      const link = e.track_id ? `${PAGE}#t/${e.track_id}` : `${PAGE}#p/${e.project_id}`
      const what = e.kind === 'note' ? `${by} left a note on ${tt} ${vt}` : e.kind === 'version' ? `${by} uploaded ${tt} ${vt}` : e.kind === 'approve' ? `${by} approved ${tt} ${vt}` : e.kind === 'final' ? `${tt} ${vt} is final` : `${by} added you to ${pt}`
      return { what, pt, body: e.kind === 'note' ? e.body : '', link }
    })
    const subject = lines.length === 1 ? lines[0].what.replace(/\s+/g, ' ').trim() : `${lines.length} updates in RoarTransfer Studio`
    const r = await sendMail(who.email, subject, mailHtml(who.name, lines), lines.map((l: any) => `${l.what} (${l.pt})${l.body ? '\n  "' + l.body + '"' : ''}\n  ${l.link}`).join('\n\n'))
    if (r === true) sent++
    await sb.from('roarstudio_prefs').upsert({ user_id: user, last_sent_at: until.toISOString() }, { onConflict: 'user_id' })
  }
  // what is older than 30 days goes
  await sb.from('roarstudio_events').delete().lt('created_at', new Date(Date.now() - 30 * 864e5).toISOString())
  return { sent }
}

// Pro has ended (Alex, 26 Dec 2026): the Studio's files stay 14 days, with an email at the start and one 3 days before they
// go. Which step whom, and the last look before anything is deleted, are in the database (supabase/studio-after-pro.sql).
// An email that did not go out is tried again the next morning, and nothing is counted or deleted without it.
async function endingSweep() {
  const { data: due, error } = await sb.rpc('roarstudio_ending_due')
  if (error) return { error: error.message }
  const n = { first: 0, warned: 0, cleared: 0, failed: 0 }
  for (const p of due || []) {
    if (p.step === 'first' || p.step === 'warn') {
      const first = p.step === 'first', day = first ? new Date(Date.now() + 14 * 864e5) : new Date(Math.max(new Date(p.delete_at).getTime(), Date.now() + 2 * 864e5))
      const m = endingMail(p.name, Number(p.files), Number(p.bytes), day, first)
      if (!p.email || (await sendMail(p.email, m.subject, m.html, m.text)) !== true) { n.failed++; continue }
      const { error: e } = first
        ? await sb.from('roarstudio_ending').insert({ user_id: p.user_id, ended_at: p.ended_at, delete_at: day.toISOString() })
        : await sb.from('roarstudio_ending').update({ warned_at: new Date().toISOString(), delete_at: day.toISOString() }).eq('user_id', p.user_id)
      if (e) { console.error('ending', e.message); n.failed++ } else if (first) n.first++; else n.warned++
      continue
    }
    const { data: keys } = p.step === 'clear' ? await sb.rpc('roarstudio_ending_clear', { u: p.user_id }) : { data: p.trash }
    if (!keys) continue
    const left = []
    for (const [project, k] of keys) {
      if (!isId(project) || !String(k).startsWith(`studio/${project}/`) || String(k).includes('..')) continue
      let ok = false
      try { ok = (await Promise.all([String(k), lightKey(String(k))].map((x) => r2.fetch(at(x), { method: 'DELETE' })))).every((x) => x.ok) } catch (e) { console.error('delete', k, e) }
      if (!ok) left.push([project, k])
    }
    await sb.from('roarstudio_ending').update({ trash: left.length ? left : null }).eq('user_id', p.user_id)
    n.cleared++; if (left.length) n.failed++
  }
  return n
}
function endingMail(name: string, files: number, bytes: number, day: Date, first: boolean) {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const on = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Athens' })
  const what = `${files} file${files === 1 ? '' : 's'}${bytes >= 1e8 ? ` (${(bytes / 1e9).toFixed(1)} GB)` : ''}`
  const head = first ? 'Your Pro has ended' : 'Your Studio files are about to be deleted'
  const body = [
    first ? `Your Studio still holds ${what}. We keep everything until ${on}, so nothing is lost if you come back.` : `Your Pro has ended, and the ${what} in your Studio will be deleted on ${on}, with their versions and notes.`,
    'Renew Pro before then and it all stays as you left it. If you are done with it, open your Studio and download what you want to keep.',
  ]
  const pill = (href: string, word: string, main: boolean) => `<a href="${href}" style="display:inline-block;margin:0 8px 8px 0;padding:12px 24px;border-radius:999px;background:${main ? '#e5483f' : '#2a2d33'};color:#fff;text-decoration:none;font:600 14px ${font}">${word}</a>`
  const html = `<div style="background:#f3f3f1;padding:30px 12px"><table role="presentation" style="max-width:560px;margin:0 auto;background:#16181c;border-radius:22px;padding:26px" width="100%"><tr><td style="font:500 22px Jost,Futura,${font};color:#fff;padding-bottom:14px">RoarTransfer <b>Studio</b></td></tr>${name ? `<tr><td style="font:14px ${font};color:#9aa1ab;padding-bottom:4px">Hi ${escH(name)},</td></tr>` : ''}<tr><td style="font:600 20px ${font};color:#fff;padding:4px 0 10px">${head}</td></tr>${body.map((t) => `<tr><td style="font:15px/1.6 ${font};color:#d6dbe1;padding-bottom:12px">${t}</td></tr>`).join('')}<tr><td style="padding-top:8px">${pill('https://roartransfer.com/pricing/', 'Renew Pro', true)}${pill('https://roartransfer.com/studio/', 'Open my Studio', false)}</td></tr></table></div>`
  return { subject: first ? `Your Pro has ended. Your Studio files stay until ${on}` : `Your Studio files will be deleted on ${on}`, html, text: `${head}\n\n${body.join('\n\n')}\n\nRenew Pro: https://roartransfer.com/pricing/\nOpen my Studio: https://roartransfer.com/studio/` }
}
async function sendMail(to: string, subject: string, html: string, text: string): Promise<true | string> {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return 'email is not set up'
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [to], subject, html, text }) })
  if (r.ok) return true
  try { return (await r.json()).message || `error ${r.status}` } catch { return `error ${r.status}` }
}
const escH = (s: string) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c])
function selectionMail(name: string, what: string, pt: string, lines: any[], note: string | null, link: string) {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const rows = lines.map((l) => `<tr><td style="padding:9px 0;border-top:1px solid #2a2d33"><div style="font:600 14px ${font};color:#eef0f3">&#10003;&nbsp; ${escH(l.t)}</div>${l.n.map((n: string) => `<div style="font:13px ${font};color:#d6dbe1;margin-top:6px;padding:8px 11px;background:#22252a;border-radius:10px">${escH(n)}</div>`).join('')}</td></tr>`).join('')
  return `<div style="background:#f3f3f1;padding:30px 12px"><table role="presentation" style="max-width:560px;margin:0 auto;background:#16181c;border-radius:22px;padding:26px" width="100%"><tr><td style="font:500 22px Jost,Futura,${font};color:#fff;padding-bottom:6px">RoarTransfer <b>Studio</b></td></tr><tr><td style="font:14px ${font};color:#9aa1ab;padding-bottom:4px">Hi ${escH(name || '')},</td></tr><tr><td style="font:600 17px ${font};color:#fff;padding:4px 0 2px">${escH(what)}</td></tr><tr><td style="font:13px ${font};color:#9aa1ab;padding-bottom:10px">${escH(pt)}</td></tr>${note ? `<tr><td style="font:14px ${font};color:#eef0f3;padding:12px 14px;background:#22252a;border-radius:12px">${escH(note)}</td></tr><tr><td style="height:10px"></td></tr>` : ''}${rows}<tr><td style="padding-top:16px"><a href="${link}" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#e5483f;color:#fff;text-decoration:none;font:600 14px ${font}">Open the selection</a></td></tr></table></div>`
}
function mailHtml(name: string, lines: any[]) {
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const rows = lines.map((l) => `<tr><td style="padding:14px 0;border-top:1px solid #2a2d33"><div style="font:600 15px ${font};color:#eef0f3">${escH(l.what)}</div><div style="font:13px ${font};color:#9aa1ab;margin-top:2px">${escH(l.pt)}</div>${l.body ? `<div style="font:14px ${font};color:#d6dbe1;margin-top:8px;padding:10px 12px;background:#22252a;border-radius:12px">${escH(l.body)}</div>` : ''}<a href="${l.link}" style="display:inline-block;margin-top:10px;padding:8px 16px;border-radius:999px;background:#6d28d9;color:#fff;text-decoration:none;font:600 13px ${font}">Open</a></td></tr>`).join('')
  return `<div style="background:#f3f3f1;padding:30px 12px"><table role="presentation" style="max-width:560px;margin:0 auto;background:#16181c;border-radius:22px;padding:26px" width="100%"><tr><td style="font:500 22px Jost,Futura,${font};color:#fff;padding-bottom:6px">RoarTransfer <b>Studio</b></td></tr><tr><td style="font:14px ${font};color:#9aa1ab;padding-bottom:6px">Hi ${escH(name || '')}, here is what happened.</td></tr>${rows}<tr><td style="font:12px ${font};color:#6b717a;padding-top:18px;border-top:1px solid #2a2d33">Change what you get in RoarTransfer Studio · Notifications.</td></tr></table></div>`
}
