// Someone comes into a group with just a name (Alex, 28 Dec 2026; supabase/group-link.sql), and later keeps their place.
//   POST {do:'in', code, name}                    ->  {session, room, wait}   a new guest, signed in
//   POST {do:'mail', mail}        + the guest     ->  {to}                    six digits to the address they want to keep it with
//   POST {do:'keep', num, pass}   + the guest     ->  {ok} the guest is a full account, or {other} the address had one: all moved there
//   POST {do:'move', guest}       + the account   ->  {ok}                    signed in with Google or Apple: `guest` is the guest's own sign-in
// Secret: RESEND_API_KEY (already there). verify_jwt off: it checks every sign-in itself.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const URL_ = Deno.env.get('SUPABASE_URL')!
const opt = { auth: { persistSession: false, autoRefreshToken: false } }
const sb = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opt)
const FROM = Deno.env.get('EMAIL_FROM') || 'RoarMe <noreply@themadlions.com>'
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
const LATER = 'Something went wrong. Try again in a moment.'
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('')
// our own functions answer with words made for people; anything else is not shown
const said = (e: { code?: string; message?: string }) => (e.code === 'P0001' && e.message !== 'not allowed' ? e.message : LATER)
const who = async (jwt: string) => (jwt ? (await sb.auth.getUser(jwt)).data.user : null)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  let b: Record<string, unknown>
  try { b = await req.json() } catch { return json({ error: LATER }, 400) }
  const str = (k: string, n: number) => (typeof b[k] === 'string' ? (b[k] as string).slice(0, n) : '')
  try {
    if (b.do === 'in') {
      // no control marks and none that turn the text round
      const name = str('name', 200).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40), code = str('code', 40)
      if (!name) return json({ error: 'Write your name.' })
      const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
      const iph = await hash(`${ip}|${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!.slice(-24)}`)
      const { data: no, error: bad } = await sb.rpc('roar_guest_may', { c: code, iph })
      if (bad || no) return json({ error: no || LATER })
      const email = `guest-${crypto.randomUUID()}@roarme.invalid`, password = `${crypto.randomUUID()}${crypto.randomUUID()}`
      const { data: made, error: e1 } = await sb.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { guest: true }, user_metadata: { terms_at: new Date().toISOString() } })
      if (e1 || !made.user) { console.error('make', e1?.message); return json({ error: LATER }) }
      const { data: room, error: e2 } = await sb.rpc('roar_guest_in', { u: made.user.id, nm: name, c: code, iph })
      if (e2) { await sb.auth.admin.deleteUser(made.user.id); return json({ error: said(e2) }) }
      const { data: s, error: e3 } = await createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, opt).auth.signInWithPassword({ email, password })
      if (e3 || !s.session) { await sb.auth.admin.deleteUser(made.user.id); console.error('sign in', e3?.message); return json({ error: LATER }) }
      return json({ session: s.session, ...room })
    }

    const me = await who((req.headers.get('Authorization') || '').replace(/^Bearer /, ''))
    if (!me) return json({ error: 'Sign in first' }, 401)

    if (b.do === 'move') {
      const g = await who(str('guest', 6000))
      if (!g) return json({ gone: true })
      if (g.id === me.id) return json({ ok: true })
      const { error } = await sb.rpc('roar_guest_move', { g: g.id, t: me.id })
      return error ? json({ error: said(error) }) : json({ ok: true })
    }
    const { data: guest } = await sb.from('roar_guests').select('user_id').eq('user_id', me.id).maybeSingle()
    if (!guest) return json({ error: 'This is a full account already.' })

    if (b.do === 'mail') {
      const mail = str('mail', 200).trim().toLowerCase(), key = Deno.env.get('RESEND_API_KEY')
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail) || mail.endsWith('.invalid')) return json({ error: 'Check the email address.' })
      if (!key) return json({ error: 'The email could not be sent.' })
      const { data: n, error } = await sb.rpc('roar_guest_mail', { u: me.id, m: mail })
      if (error) return json({ error: 'Too many tries. Sign up from the first page instead.' })
      if (!n) return json({ error: 'A code was sent a moment ago. Wait a minute for a new one.' })
      const r = await fetch(Deno.env.get('RESEND_URL') || 'https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: FROM, to: [mail], subject: `${n} is your RoarMe code`,
          text: `${n}\n\nType this number in RoarMe to keep your place. It works for 10 minutes.\nIf you did not ask for it, leave this email: nothing happens.`,
          html: `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:440px;margin:0 auto;padding:36px 20px;text-align:center;color:#17181c"><p style="font-size:15px;margin:0 0 18px">Type this number in RoarMe to keep your place.</p><p style="font-size:38px;font-weight:700;letter-spacing:.16em;margin:0 0 18px">${n}</p><p style="font-size:13px;color:#6b7078;margin:0">It works for 10 minutes. If you did not ask for it, leave this email: nothing happens.</p></div>`,
        }),
      })
      if (r.ok) return json({ to: mail })
      console.error('mail', r.status)
      await sb.from('roar_codes').delete().eq('user_id', me.id)
      return json({ error: 'The email could not be sent.' })
    }

    if (b.do === 'keep') {
      const pass = str('pass', 200)
      if (pass.length < 8) return json({ error: 'The password needs at least 8 characters.' })
      const { data: c, error } = await sb.rpc('roar_guest_code', { u: me.id, n: str('num', 6) })
      if (error || !c) return json({ error: 'That code is not right. Check the email and try again.' })
      // the address already has an account: the code proves it is theirs, so the group goes there. The password typed here is not
      // set on it and nobody is signed in to it: they sign in as they always do, with their two-step if they have it
      if (c.other) {
        const { error: e } = await sb.rpc('roar_guest_move', { g: me.id, t: c.other })
        return e ? json({ error: said(e) }) : json({ other: true, mail: c.mail })
      }
      const { error: e1 } = await sb.auth.admin.updateUserById(me.id, { email: c.mail, password: pass, email_confirm: true, app_metadata: { guest: false } })
      if (e1) return json({ error: /password/i.test(e1.message) ? e1.message : LATER })
      const { error: e2 } = await sb.rpc('roar_guest_done', { u: me.id })
      if (e2) { console.error('done', e2.message); return json({ error: LATER }) }
      return json({ ok: true })
    }
    return json({ error: LATER }, 400)
  } catch (e) { console.error(e); return json({ error: LATER }, 500) }
})
