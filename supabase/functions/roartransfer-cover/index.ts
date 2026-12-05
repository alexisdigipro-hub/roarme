// A RoarTransfer link's preview picture made afterwards (Alex, 5 Dec 2026: a link pasted in a chat showed the general
// RoarTransfer card instead of a frame of its video, since the picture was not made while the file went up).
// The sender's page (roartransfer.com, RoarDrive's preview) reads a frame of the video or the picture from R2 and sends it
// here, signed in: only for the caller's own link, never one with a password, and only while it has no picture yet.
// It writes og/<token>.jpg in R2, where roartransfer-r2 puts the pictures made at sending (roar-transfer-get ?og=1 reads it).
// Secrets: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (the project's, as roartransfer-r2). verify_jwt off: it checks the sign-in itself.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const base = `https://${account}.r2.cloudflarestorage.com/roartransfer`
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'bad request' }, 405)
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } }
    const uid = who?.user?.id
    if (!uid) return json({ error: 'signed-out' }, 401)
    let b: Record<string, unknown> = {}
    try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
    const t = String(b.token || '')
    if (!/^[A-Za-z0-9]{6,32}$/.test(t)) return json({ error: 'bad request' }, 400)
    // an upload's link, or (5 Dec) a single file's own link; never one with a password, an ended one or one awaiting payment
    let { data: bun } = await sb.from('roar_transfer_bundles').select('created_by, password_hash, expires_at').eq('token', t).maybeSingle()
    if (!bun) {
      const { data: one } = await sb.from('roar_transfer_links').select('created_by, expires_at, stopped_at, pay_lock').eq('token', t).maybeSingle()
      if (one) {
        const { data: g } = await sb.from('roar_transfer_bundles').select('token').contains('tokens', [t]).not('password_hash', 'is', null).limit(1)
        bun = { created_by: one.created_by, password_hash: (g && g[0]) || one.pay_lock ? 'x' : null, expires_at: one.stopped_at || one.expires_at }
      }
    }
    if (!bun || bun.created_by !== uid) return json({ error: 'not allowed' }, 403)
    if (bun.password_hash || new Date(bun.expires_at).getTime() < Date.now()) return json({ ok: false })
    const key = `${base}/og/${t}.jpg`
    const had = await r2.fetch(key, { method: 'HEAD' }).catch(() => null)
    if (had?.ok) return json({ ok: true, had: true })
    const cover = typeof b.cover === 'string' ? b.cover.replace(/^data:image\/jpeg;base64,/, '') : ''
    if (!cover || cover.length >= 600000 || !cover.startsWith('/9j/')) return json({ error: 'bad picture' }, 400)
    const bytes = Uint8Array.from(atob(cover), (c) => c.charCodeAt(0))
    const r = await r2.fetch(key, { method: 'PUT', body: bytes, headers: { 'Content-Type': 'image/jpeg' } })
    return json({ ok: r.ok })
  } catch (e) {
    console.error(e)
    return json({ error: 'Could not save the picture. Try again later.' }, 502)
  }
})
