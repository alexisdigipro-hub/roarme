// RoarFx Mask, the web tool and the plugin for DaVinci Resolve, one order for both (Alex, 26 Dec 2026). verify_jwt off.
//   { action: 'status' }              may this person export and use the plugin, is it on sale, and their own order
//   { action: 'checkout', billing }   signed in: month, year or life -> { url } on roarstars.com
//   { action: 'portal' }              signed in: Paddle's own page to change the card, get invoices or cancel -> { url }
// Paddle's notifications come to roartransfer-pay?hook=live, which hands Mask's to roarmask_paddle() (supabase/roarmask-subs.sql).
// For life has its own switch, LIFE_OPEN. On sale only when roarmask_sale.open is true and Paddle's two live secrets are set; an admin can buy before that, to test.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2'

const PRICES: Record<string, string> = { month: 'pri_01masfcr8kse5ypa4dswf5rzme', year: 'pri_01masfdepkjv95q8788fds5wq3', life: 'pri_01masfedv7635chhy6v4qxmfw2' } // 15, 150, 399 euro, plus VAT
// For life is one payment, told to us by Paddle's transaction.completed: false until that word is ticked on our notification address there
const LIFE_OPEN = false
const CHECKOUT = 'https://roarstars.com/checkout/'
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function paddle(path: string, body: unknown) {
  const r = await fetch('https://api.paddle.com' + path, { method: 'POST', headers: { Authorization: `Bearer ${Deno.env.get('PADDLE_API_KEY_LIVE')}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d: any = await r.json().catch(() => ({}))
  if (!r.ok) { console.error('paddle', path, r.status, d?.error?.code); return null }
  return d.data
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'bad request' }, 400)
  let b: Record<string, any> = {}
  try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: who } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } }
  const uid = who?.user?.id || null
  const { data: a, error } = await sb.rpc('roarmask_may', { u: uid })
  if (error) { console.error('roarmask_may', error.message); return json({ error: 'try again' }, 500) }
  const keys = !!(Deno.env.get('PADDLE_API_KEY_LIVE') && Deno.env.get('PADDLE_WEBHOOK_SECRET_LIVE'))
  const { data: subs } = uid ? await sb.from('roarmask_subs').select('id, customer_id, status, billing, ends_at, ends_for_good, until').eq('user_id', uid).order('event_at', { ascending: false }) : { data: [] }
  const now = Date.now(), on = (s: any) => s.until === 'infinity' || Date.parse(s.until) > now
  const mine: any[] = subs || []
  // paused still renews one day, so it is changed on Paddle's page, never bought a second time
  const sub = mine.find((s) => s.billing === 'life' && on(s)) || mine.find((s) => s.billing !== 'life' && ['active', 'trialing', 'past_due', 'paused'].includes(s.status)) || null

  if (b.action === 'status') return json({ ...a, open: a.sale && keys, life: LIFE_OPEN, sub: sub && { status: sub.status, billing: sub.billing, ends: sub.ends_at, stops: sub.ends_for_good }, had: !!mine.length })
  if (!uid) return json({ error: 'signed-out' }, 401)
  if (b.action === 'checkout') {
    const admin = !!(await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()).data
    if (!keys || !(a.sale || admin)) return json({ error: 'RoarFx Mask is not on sale yet.' }, 409)
    if (sub) return json({ error: 'already', sub: true }, 409)
    const price = Object.hasOwn(PRICES, b.billing) ? PRICES[b.billing] : ''
    if (!price) return json({ error: 'bad request' }, 400)
    if (b.billing === 'life' && !LIFE_OPEN && !admin) return json({ error: 'The lifetime order opens soon. Month and year are open now.' }, 409)
    const t = await paddle('/transactions', { items: [{ price_id: price, quantity: 1 }], custom_data: { user_id: uid, app: 'roarfx-mask' }, checkout: { url: CHECKOUT } })
    if (!t?.checkout?.url) return json({ error: 'The checkout could not open. Try again in a minute.' }, 502)
    return json({ url: t.checkout.url })
  }
  if (b.action === 'portal') {
    // also after it ended: their invoices are there
    const s = sub || mine[0]
    if (!s?.customer_id) return json({ error: 'There is no order on this account.' }, 404)
    const p = await paddle(`/customers/${s.customer_id}/portal-sessions`, String(s.id).startsWith('sub_') ? { subscription_ids: [s.id] } : {})
    if (!p?.urls?.general?.overview) return json({ error: 'The page could not open. Try again in a minute.' }, 502)
    return json({ url: p.urls.general.overview })
  }
  return json({ error: 'unknown action' }, 400)
})
