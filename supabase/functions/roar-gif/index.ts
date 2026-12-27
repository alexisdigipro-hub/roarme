// GIFs in a chat (Alex, 27 Dec 2026): KLIPY's key, for someone signed in to RoarMe and nobody else. KLIPY's rules want each
// search to go from the person's own device straight to them, never through a server of ours, so the app asks here once
// for the key and then talks to KLIPY itself (src/gifPick.jsx). It lives in Supabase > Edge Functions > Secrets: KLIPY_KEY.
//   POST + the user's sign-in  ->  {key}
//   GET  ?check                ->  does the key work? One small question to KLIPY an hour, says only ok or the error, never the key
// verify_jwt off: it checks the sign-in itself.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

let seen: { at: number; said: unknown } | null = null

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const key = (Deno.env.get('KLIPY_KEY') || '').trim()
  if (req.method === 'GET' && new URL(req.url).searchParams.has('check')) {
    if (!key) return json({ klipy: 'no key' })
    if (seen && Date.now() - seen.at < 3600_000) return json(seen.said)
    let said: unknown
    try {
      const r = await fetch(`https://api.klipy.com/api/v1/${encodeURIComponent(key)}/gifs/trending?per_page=8&content_filter=high`)
      const d = await r.json().catch(() => null)
      const list = d?.data?.data
      const one = Array.isArray(list) ? list[0] : null
      said = { klipy: r.ok && one ? 'ok' : 'error', status: r.status, count: list?.length || 0, fields: one ? Object.keys(one) : [], sizes: one?.file ? Object.fromEntries(Object.entries(one.file).map(([k, v]) => [k, Object.keys(v as object)])) : null }
    } catch { said = { klipy: 'error' } }
    seen = { at: Date.now(), said }
    return json(said)
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer /, '')
  const { data: { user } } = await sb.auth.getUser(jwt)
  if (!user) return json({ error: 'Sign in first' }, 401)
  if (!key) return json({ error: 'GIFs are not set up' }, 503)
  return json({ key })
})
