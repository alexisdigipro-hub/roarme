// A six-digit number to one's own email (Alex, 27 Dec 2026): it opens a Locked Message sent with Face ID on a device that has
// none, for an account without a password (Apple, Google). supabase/capsule-face.sql makes the number and checks it
// (roar_code_make, roar_code_ok); this only sends it, to the address of the account that asks and to no other.
//   POST + the user's sign-in  ->  {to} (the address, half hidden) or {error}
//   GET  ?check                ->  is the mail key set, never the key
// Secret: RESEND_API_KEY (already there). verify_jwt off: it checks the sign-in itself.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const FROM = Deno.env.get('EMAIL_FROM') || 'RoarMe <noreply@themadlions.com>'
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const key = Deno.env.get('RESEND_API_KEY')
  if (req.method === 'GET') return json({ mail: key ? 'ok' : 'no key' })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer /, '')
  const { data: { user } } = await sb.auth.getUser(jwt)
  if (!user) return json({ error: 'Sign in first' }, 401)
  if (!user.email || !key) return json({ error: 'The email could not be sent.' })
  const { data: code, error } = await sb.rpc('roar_code_make', { u: user.id })
  if (error) return json({ error: 'The email could not be sent.' })
  const to = user.email.replace(/^(.{1,2})[^@]*/, '$1•••')
  if (!code) return json({ to, wait: true }) // one was sent less than a minute ago: that one still works
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM, to: [user.email], subject: `${code} opens your locked message`,
      text: `${code}\n\nType this number in RoarMe to open your locked message. It works for 10 minutes.\nIf you did not ask for it, someone has RoarMe open with your account: change your password.`,
      html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:440px;margin:0 auto;padding:36px 20px;text-align:center;color:#17181c"><p style="font-size:15px;margin:0 0 18px">Type this number in RoarMe to open your locked message.</p><p style="font-size:38px;font-weight:700;letter-spacing:.16em;margin:0 0 18px">${code}</p><p style="font-size:13px;color:#6b7078;margin:0">It works for 10 minutes. If you did not ask for it, someone has RoarMe open with your account: change your password.</p></div>`,
    }),
  })
  if (r.ok) return json({ to })
  console.error('mail', r.status)
  await sb.from('roar_codes').delete().eq('user_id', user.id) // so they can ask again at once
  return json({ error: 'The email could not be sent.' })
})
