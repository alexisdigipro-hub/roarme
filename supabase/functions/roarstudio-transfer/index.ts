// From RoarTransfer into the Studio (Alex, 30 Nov 2026: "use the files I have on RoarTransfer as deliveries; copy them,
// so they are not lost when the link ends"). One of the person's own live RoarTransfer files is copied inside R2 into
// studio/<project>/ and becomes a new file of the project (roarstudio_tracks + roarstudio_versions); then the page reads
// the copy once and sends its waveform, loudness, size and still with 'meta' (only what is still empty).
// Secrets (shared with roarstudio and roartransfer-r2): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const BUCKET = 'roartransfer'
const GB = 1024 ** 3
const MAX_FILE = 20 * GB
const RANK = ['listener', 'commenter', 'editor', 'owner']
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const base = `https://${account}.r2.cloudflarestorage.com/${BUCKET}`
const at = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const tag = (xml: string, name: string) => (xml.match(new RegExp(`<${name}>([^<]*)</${name}>`)) || [])[1] || ''
const safeName = (n: string) => (n || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'
const isId = (s: unknown) => typeof s === 'string' && /^[0-9a-f-]{36}$/i.test(s)
const can = (role: string | null, need: string) => !!role && RANK.indexOf(role) >= RANK.indexOf(need)

async function roleOf(uid: string, project: string): Promise<string | null> {
  if (!isId(project)) return null
  const { data: p } = await sb.from('roarstudio_projects').select('owner').eq('id', project).maybeSingle()
  if (!p) return null
  if (p.owner === uid) return 'owner'
  const { data: m } = await sb.from('roarstudio_members').select('role').eq('project_id', project).eq('user_id', uid).maybeSingle()
  return m?.role || null
}
async function drop(key: string, project: string) {
  if (key.startsWith(`studio/${project}/`) && !key.includes('..')) { try { await r2.fetch(at(key), { method: 'DELETE' }) } catch (_) { /* gone already */ } }
}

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
  try {
    let b: Record<string, any> = {}
    try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
    const uid = jwt.split('.').length === 3 && (await fullIn(jwt)) ? (await sb.auth.getUser(jwt)).data?.user?.id || null : null
    if (!uid) return json({ error: 'signed-out' }, 401)

    if (b.action === 'meta') {
      if (!isId(b.version)) return json({ error: 'not found' }, 404)
      const { data: v } = await sb.from('roarstudio_versions').select('id, project_id, peaks, duration, thumb').eq('id', b.version).maybeSingle()
      if (!v || !can(await roleOf(uid, v.project_id), 'editor')) return json({ error: 'not found' }, 404)
      const m = b.meta || {}
      const num = (x: unknown) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : null)
      const up: Record<string, unknown> = {}
      if (!v.peaks && Array.isArray(m.peaks)) up.peaks = m.peaks.slice(0, 2000).map((x: unknown) => Math.max(0, Math.min(1, Math.round(Number(x) * 1000) / 1000 || 0)))
      if (v.duration == null) for (const k of ['duration', 'lufs', 'peak_db', 'sample_rate', 'channels', 'width', 'height', 'true_peak']) { const n = num(m[k]); if (n != null) up[k] = n }
      if (!v.thumb && typeof m.thumb === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(m.thumb) && m.thumb.length < 120000) up.thumb = m.thumb
      if (Object.keys(up).length) await sb.from('roarstudio_versions').update(up).eq('id', v.id)
      return json({ ok: true })
    }

    if (b.action !== 'import') return json({ error: 'unknown action' }, 400)
    const project = String(b.project || '')
    if (!can(await roleOf(uid, project), 'editor')) return json({ error: 'not allowed' }, 403)
    const t = String(b.token || '')
    if (!/^[A-Za-z0-9]{6,32}$/.test(t)) return json({ error: 'bad request' }, 400)
    const { data: l } = await sb.from('roar_transfer_links').select('token, path, name, size, type, store, created_by, stopped_at, expires_at').eq('token', t).maybeSingle()
    if (!l || l.created_by !== uid) return json({ error: 'not found' }, 404)
    if (l.store !== 'r2' || l.stopped_at || new Date(l.expires_at).getTime() <= Date.now()) return json({ error: 'This file is no longer on RoarTransfer.' }, 410)
    const src = String(l.path || '')
    if (!/^(free|week|pro)\//.test(src) || src.includes('..')) return json({ error: 'not found' }, 404)
    const head = await r2.fetch(at(src), { method: 'HEAD' })
    if (!head.ok) return json({ error: 'This file is no longer on RoarTransfer.' }, 410)
    const size = Number(head.headers.get('content-length')) || Number(l.size) || 0
    if (size <= 0 || size > MAX_FILE) return json({ error: 'Files can be up to 20 GB.' }, 400)
    // a copy takes room of its own in the space of the project's owner (Alex, 26 Dec 2026; supabase/transfer-space.sql)
    const { data: pj } = await sb.from('roarstudio_projects').select('owner').eq('id', project).maybeSingle()
    const { data: sp } = pj ? await sb.rpc('roar_transfer_space', { u: pj.owner }) : { data: null }
    if (!sp) return json({ error: 'Could not check the space. Try again in a minute.' }, 502)
    if (!sp.pro) return json({ error: 'RoarTransfer Pro has ended for this project, so no files can be added.' }, 400)
    if (!sp.admin && size > Number(sp.left)) return json({ error: `There are ${Math.floor(Number(sp.left) / 1e8) / 10} GB left of the ${Math.floor(Number(sp.limit) / 1e9)} GB. Delete a file or a transfer to make room.` }, 400)
    const type = String(l.type || head.headers.get('content-type') || 'application/octet-stream')
    const key = `studio/${project}/${crypto.randomUUID()}-${safeName(l.name)}`
    const source = `/${BUCKET}/${src.split('/').map(encodeURIComponent).join('/')}`
    if (size <= 5 * GB) {
      const r = await r2.fetch(at(key), { method: 'PUT', headers: { 'x-amz-copy-source': source, 'Content-Type': type } })
      const tx = await r.text()
      if (!r.ok || tx.includes('<Error>')) return json({ error: `Could not copy the file (${tag(tx, 'Code') || r.status})` }, 502)
    } else {
      const m0 = await r2.fetch(`${at(key)}?uploads`, { method: 'POST', headers: { 'Content-Type': type } })
      const uploadId = tag(await m0.text(), 'UploadId')
      if (!m0.ok || !uploadId) return json({ error: `Could not copy the file (${m0.status})` }, 502)
      const parts: { n: number, etag: string }[] = []
      for (let n = 1, from = 0; from < size; n++, from += GB) {
        const to = Math.min(size, from + GB) - 1
        const r = await r2.fetch(`${at(key)}?partNumber=${n}&uploadId=${encodeURIComponent(uploadId)}`, { method: 'PUT', headers: { 'x-amz-copy-source': source, 'x-amz-copy-source-range': `bytes=${from}-${to}` } })
        const tx = await r.text()
        const etag = tag(tx, 'ETag').replace(/&quot;/g, '"')
        if (!r.ok || !etag) { await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(uploadId)}`, { method: 'DELETE' }); return json({ error: `Could not copy the file (${tag(tx, 'Code') || r.status})` }, 502) }
        parts.push({ n, etag })
      }
      const xml = '<CompleteMultipartUpload>' + parts.map((p) => `<Part><PartNumber>${p.n}</PartNumber><ETag>${p.etag.replace(/[<>&]/g, '')}</ETag></Part>`).join('') + '</CompleteMultipartUpload>'
      const r = await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(uploadId)}`, { method: 'POST', body: xml, headers: { 'Content-Type': 'application/xml' } })
      const tx = await r.text()
      if (!r.ok || tx.includes('<Error>')) return json({ error: `Could not copy the file (${tag(tx, 'Code') || r.status})` }, 502)
    }
    let folder: string | null = null
    if (isId(b.folder)) { const { data: f } = await sb.from('roarstudio_folders').select('id').eq('id', b.folder).eq('project_id', project).maybeSingle(); folder = f?.id || null }
    const { count } = await sb.from('roarstudio_tracks').select('id', { count: 'exact', head: true }).eq('project_id', project)
    const { data: tk, error: te } = await sb.from('roarstudio_tracks').insert({ project_id: project, folder_id: folder, title: String(l.name || 'Untitled').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 200), position: count || 0, created_by: uid }).select('id').single()
    if (te) { await drop(key, project); return json({ error: te.message }, 500) }
    const { data: v, error } = await sb.from('roarstudio_versions').insert({
      track_id: tk.id, project_id: project, file_key: key, file_name: String(l.name || 'file').slice(0, 300), size, mime: type.slice(0, 100), label: '', uploaded_by: uid,
    }).select().single()
    if (error) { await sb.from('roarstudio_tracks').delete().eq('id', tk.id); await drop(key, project); return json({ error: error.message }, 500) }
    return json({ version: v })
  } catch (e) {
    console.error(e)
    return json({ error: 'Could not reach the storage. Try again in a minute.' }, 502)
  }
})
