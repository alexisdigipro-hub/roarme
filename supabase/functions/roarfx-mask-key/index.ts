// The key of the RoarFx Mask plugin for DaVinci Resolve (Alex, 26 Dec 2026), see supabase/roarmask-keys.sql. verify_jwt off.
// Signed in, from the tool on the web:
//   { action: 'mine' }                     -> { may, key, max, devices }
//   { action: 'fresh' }                    a new key; the old one stops and every computer is free
// From the plugin, with its key (no account, no password):
//   { action: 'activate' | 'check' | 'deactivate', key, device_id, device_name } -> { ok, used, max }
//   { action: 'manage', key, device_id }   -> { ok, order, used, max, macs } for its Licence window
//   { action: 'masks', key, device_id }    -> { ok, masks: [{ id, name, updated_at, doc, shapes }] }
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'bad request' }, 400)
  let b: Record<string, any> = {}
  try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }

  if (b.action === 'mine' || b.action === 'fresh') {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } }
    if (!who?.user) return json({ error: 'signed-out' }, 401)
    const { data, error } = await sb.rpc('roarmask_key_of', { u: who.user.id, fresh: b.action === 'fresh' })
    if (error) { console.error('key_of', error.message); return json({ error: 'try again' }, 500) }
    return json(data)
  }
  if (!['activate', 'check', 'deactivate', 'masks', 'manage'].includes(b.action)) return json({ error: 'unknown action' }, 400)
  const { data: r, error } = await sb.rpc('roarmask_key_use', { act: b.action === 'masks' || b.action === 'manage' ? 'check' : b.action, k: String(b.key || '').slice(0, 40), dev: String(b.device_id || '').slice(0, 90), dev_name: String(b.device_name || '').slice(0, 60) })
  if (error) { console.error('key_use', error.message); return json({ ok: false, error: 'The server did not answer. Try again in a minute.' }, 500) }
  const { user, status, ...say } = r
  if (!r.ok) return json(say, status)
  if (b.action === 'manage') {
    const { data: i, error: e1 } = await sb.rpc('roarmask_key_info', { u: user, dev: String(b.device_id).slice(0, 90) })
    if (e1) { console.error('key_info', e1.message); return json({ ok: false, error: 'The server did not answer. Try again in a minute.' }, 500) }
    return json({ ok: true, ...i })
  }
  if (b.action !== 'masks') return json(say)
  const { data: rows, error: e2 } = await sb.from('roarmask_masks').select('id, name, data, updated_at').eq('owner', user).order('updated_at', { ascending: false }).limit(300)
  if (e2) { console.error('masks', e2.message); return json({ ok: false, error: 'The masks could not be read. Try again in a minute.' }, 500) }
  return json({ ...say, masks: (rows || []).filter((m: any) => m.data?.doc).map((m: any) => ({ id: m.id, name: m.name, updated_at: m.updated_at, doc: m.data.doc, shapes: m.data.shapes || [] })) })
})
