// Sign in on a computer by scanning a QR code with the iPhone (Alex, 30 Nov; supabase/qr-login.sql).
//   POST {action: 'new'}                       a signed-out computer: a fresh code { id, secret } for two minutes
//   POST {action: 'poll', id, secret}          the computer asks: { state: 'wait' | 'gone' } or, once approved,
//                                              { state: 'ok', token_hash, email } for supabase.auth.verifyOtp (used once)
//   POST {action: 'peek', id, secret} + sign-in  the phone reads what it is about to approve: { ua }
//   POST {action: 'approve', id, secret} + sign-in  the phone says yes for its own account
// The secret travels only inside the QR; the table keeps its SHA-256. A code works once, for two minutes, and only for
// the account of the phone that approved it.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
const UUID = /^[0-9a-f-]{36}$/i

async function row(id: unknown, secret: unknown) {
  if (typeof id !== 'string' || !UUID.test(id) || typeof secret !== 'string' || secret.length < 20) return null
  const { data } = await sb.from('roar_qr_logins').select('*').eq('id', id).maybeSingle()
  if (!data || data.secret_hash !== await sha(secret)) return null
  return data
}
async function who(req: Request) {
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer /, '')
  const { data } = await sb.auth.getUser(jwt)
  return data?.user || null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const b = await req.json().catch(() => ({}))
  if (b.action === 'new') {
    const secret = hex(crypto.getRandomValues(new Uint8Array(24)).buffer)
    const ua = String(req.headers.get('user-agent') || '').slice(0, 300)
    const { data, error } = await sb.from('roar_qr_logins').insert({ secret_hash: await sha(secret), ua }).select('id, expires_at').single()
    if (error) return json({ error: 'Could not make a code' }, 500)
    return json({ id: data.id, secret, expires_at: data.expires_at })
  }
  const r = await row(b.id, b.secret)
  if (b.action === 'poll') {
    if (!r || r.used_at || new Date(r.expires_at).getTime() < Date.now() - (r.approved_by ? 60000 : 0)) return json({ state: 'gone' })
    if (!r.approved_by) return json({ state: 'wait' })
    // the code is taken first, in one step, so two asks at the same moment can never both sign in (2 Dec, security check)
    const { data: took } = await sb.from('roar_qr_logins').update({ used_at: new Date().toISOString() }).eq('id', r.id).is('used_at', null).select('id')
    if (!took?.length) return json({ state: 'gone' })
    const { data: u } = await sb.auth.admin.getUserById(r.approved_by)
    const email = u?.user?.email
    if (!email) return json({ state: 'gone' })
    const { data: link, error } = await sb.auth.admin.generateLink({ type: 'magiclink', email })
    if (error || !link?.properties?.hashed_token) return json({ error: 'Could not sign in' }, 500)
    return json({ state: 'ok', token_hash: link.properties.hashed_token, email })
  }
  const user = await who(req)
  if (!user) return json({ error: 'Sign in first' }, 401)
  if (!r || r.used_at || new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'This code has expired. Show a new one on the computer.' }, 410)
  if (b.action === 'peek') return json({ ua: r.ua || '' })
  if (b.action === 'approve') {
    if (r.approved_by) return json({ error: 'This code was already used.' }, 409)
    const { data: got } = await sb.from('roar_qr_logins').update({ approved_by: user.id, approved_at: new Date().toISOString() }).eq('id', r.id).is('approved_by', null).is('used_at', null).select('id')
    if (!got?.length) return json({ error: 'This code was already used.' }, 409)
    return json({ ok: true })
  }
  return json({ error: 'Unknown action' }, 400)
})
