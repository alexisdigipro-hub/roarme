// RoarTransfer Pro through Paddle (Alex, 26 Dec 2026). verify_jwt off: the pricing page asks signed out, and Paddle calls it.
//   { action: 'status' }                       is buying open, and the caller's own subscription
//   { action: 'checkout', billing }            signed in: makes the Paddle order for this account -> { url } on roarstars.com
//   { action: 'portal' }                       signed in: Paddle's own page to change the card, get invoices or cancel -> { url }
//   POST ?hook=live (or sandbox)               Paddle's notifications: subscription.*, adjustment.* and transaction.completed,
//                                              for Pro and for RoarFx Mask (roarmask_paddle), whose shop is the function roarfx-mask
// Secrets, set by Alex: PADDLE_API_KEY_LIVE, PADDLE_WEBHOOK_SECRET_LIVE (and _SANDBOX for tests, which only admins can buy with).
// Buying is closed until the live key, the live hook secret and the two live price ids below are all there.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2'

type Env = 'live' | 'sandbox'
const PRICES: Record<Env, { month: string; year: string }> = {
  live: { month: 'pri_01masef86skm45wcg41dyp138e', year: 'pri_01maseg33ywhnvkrhav6k508sz' }, // 25 and 250 euro, plus VAT
  sandbox: { month: '', year: '' },
}
// RoarMe Pro (Alex, 26 Dec 2026; supabase/roarme-pro.sql) comes through here too: the same notification address and secrets.
// The RoarMe app adds app: 'roarme' to status, checkout and portal. ME_OPEN is the switch of its sale, open since
// 26 Dec 2026 together with PRO_OPEN in src/mePro.js; what Paddle sends is heard either way
const ME_OPEN = true
const ME_PRICES: Record<Env, { month: string; year: string }> = {
  live: { month: 'pri_01maseheda3ayc8f1dp7jayeq1', year: 'pri_01masej672w1e9rxhgr9v6c410' }, // 4.99 and 39.99 euro, VAT in
  sandbox: { month: '', year: '' },
}
// RoarFx Mask, web tool and Resolve plugin: 15, 150 and 399 euro (for life), plus VAT
const MASK: Record<string, string> = { pri_01masfcr8kse5ypa4dswf5rzme: 'month', pri_01masfdepkjv95q8788fds5wq3: 'year', pri_01masfedv7635chhy6v4qxmfw2: 'life' }
const API: Record<Env, string> = { live: 'https://api.paddle.com', sandbox: 'https://sandbox-api.paddle.com' }
const CHECKOUT = 'https://roarstars.com/checkout/'
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const secret = (what: 'API_KEY' | 'WEBHOOK_SECRET', env: Env) => Deno.env.get(`PADDLE_${what}_${env.toUpperCase()}`) || ''
const ready = (env: Env) => !!(PRICES[env].month && PRICES[env].year && secret('API_KEY', env) && secret('WEBHOOK_SECRET', env))
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const isId = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)

async function paddle(env: Env, path: string, body: unknown) {
  const r = await fetch(API[env] + path, { method: 'POST', headers: { Authorization: `Bearer ${secret('API_KEY', env)}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d: any = await r.json().catch(() => ({}))
  if (!r.ok) { console.error('paddle', path, r.status, d?.error?.code); return null }
  return d.data
}

// Paddle-Signature: ts=…;h1=… (more than one h1 while a secret is being changed)
async function signed(header: string, raw: string, key: string) {
  const parts = header.split(';').map((p) => p.split('=')), ts = parts.find((p) => p[0] === 'ts')?.[1] || ''
  if (!key || !ts || !(Math.abs(Date.now() / 1000 - Number(ts)) <= 300)) return false
  const enc = new TextEncoder()
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  for (const [n, h] of parts) {
    if (n !== 'h1' || !/^[0-9a-f]{64}$/i.test(h || '')) continue
    const sig = new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)))
    if (await crypto.subtle.verify('HMAC', k, sig, enc.encode(`${ts}:${raw}`))) return true
  }
  return false
}

async function hook(req: Request, env: Env) {
  const raw = await req.text()
  if (!(await signed(req.headers.get('Paddle-Signature') || '', raw, secret('WEBHOOK_SECRET', env)))) return json({ error: 'bad signature' }, 401)
  const e = JSON.parse(raw), d = e.data || {}
  const type = String(e.event_type), ids: string[] = (d.items || []).map((i: any) => i?.price?.id)
  const mask = env === 'live' ? ids.map((i) => MASK[i]).find(Boolean) : undefined
  const user = isId(d.custom_data?.user_id) ? d.custom_data.user_id : null
  const bill = (P: { month: string; year: string }) => (P.year && ids.includes(P.year) ? 'year' : P.month && ids.includes(P.month) ? 'month' : '')
  const rt = bill(PRICES[env]), me = bill(ME_PRICES[env])
  let p: Record<string, unknown> | null = null, to = [mask ? 'roarmask_paddle' : !rt && me ? 'roar_me_pro_paddle' : 'roar_pro_paddle']
  if (type.startsWith('subscription.')) {
    // the other products of the store come here too: only the two Pros' and Mask's prices count
    const billing = mask || rt || me
    if (!billing || billing === 'life') return json({ ok: true, skipped: true })
    p = {
      id: d.id, env, at: e.occurred_at, status: d.status, billing, customer: d.customer_id, user,
      starts: d.current_billing_period?.starts_at || null, ends: d.current_billing_period?.ends_at || null,
      stops: d.scheduled_change?.action === 'cancel' ? d.scheduled_change.effective_at : null, canceled: d.canceled_at || null,
    }
  } else if (type === 'transaction.completed') {
    // for life is one payment, so there is no subscription to hear of; what renews is told above
    if (mask === 'life') p = { id: d.id, at: e.occurred_at, status: 'completed', billing: 'life', customer: d.customer_id, user }
  } else if (type.startsWith('adjustment.')) {
    // money back in full, or taken back by their bank; it does not say which product, so whoever knows the order takes it
    // a refund pressed in Paddle's own page is called partial even for the whole amount, and only its lines say full (26 Dec 2026)
    const lines: any[] = d.items || [], whole = d.type === 'full' || (lines.length > 0 && lines.every((i) => i?.type === 'full'))
    const back = (d.action === 'refund' && whole) || d.action === 'chargeback'
    const id = d.subscription_id || d.transaction_id
    if (back && d.status === 'approved' && id) { p = { kind: 'refund', id, at: e.occurred_at }; to = d.subscription_id ? ['roar_pro_paddle', 'roar_me_pro_paddle', 'roarmask_paddle'] : ['roarmask_paddle'] }
  }
  if (!p) return json({ ok: true, skipped: true })
  for (const fn of to) {
    const { data, error } = await sb.rpc(fn, { e: p })
    if (error) { console.error(fn, error.message); return json({ error: 'try again' }, 500) } // Paddle sends it again
    if (!p.kind && !data?.old && !data?.user) console.error('an order with no account', d.id)
  }
  return json({ ok: true })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'bad request' }, 400)
  const h = new URL(req.url).searchParams.get('hook')
  if (h === 'live' || h === 'sandbox') return await hook(req, h)

  let b: Record<string, any> = {}
  try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  const { data: who } = jwt ? await sb.auth.getUser(jwt) : { data: { user: null } }
  const uid = who?.user?.id
  const admin = uid ? !!(await sb.from('roar_admins').select('user_id').eq('user_id', uid).maybeSingle()).data : false
  const env: Env = !ready('live') && admin && ready('sandbox') ? 'sandbox' : 'live'
  const me = b.app === 'roarme', P = (me ? ME_PRICES : PRICES), open = ready(env) && (!me || ME_OPEN)
  const { data: subs } = uid ? await sb.from(me ? 'roar_me_pro_subs' : 'roar_pro_subs').select('id, env, customer_id, status, billing, ends_at, ends_for_good').eq('user_id', uid).order('event_at', { ascending: false }) : { data: [] }
  const sub = (subs || []).find((s: any) => ['active', 'trialing', 'past_due', 'paused'].includes(s.status)) || null

  if (b.action === 'status') {
    return json({ open, test: env === 'sandbox', sub: sub && { status: sub.status, billing: sub.billing, ends: sub.ends_at, stops: sub.ends_for_good }, had: !!subs?.length })
  }
  if (!uid) return json({ error: 'signed-out' }, 401)
  if (b.action === 'checkout') {
    if (!open) return json({ error: 'Pro is not open yet.' }, 409)
    if (sub) return json({ error: 'already', sub: true }, 409)
    const price = b.billing === 'year' ? P[env].year : P[env].month
    if (!price) return json({ error: 'Pro is not open yet.' }, 409)
    const t = await paddle(env, '/transactions', { items: [{ price_id: price, quantity: 1 }], custom_data: { user_id: uid, app: me ? 'roarme-pro' : 'roartransfer-pro' }, checkout: { url: CHECKOUT } })
    if (!t?.checkout?.url) return json({ error: 'The checkout could not open. Try again in a minute.' }, 502)
    return json({ url: t.checkout.url })
  }
  if (b.action === 'portal') {
    // also after it ended: their invoices are there
    const s: any = sub || (subs || [])[0]
    if (!s?.customer_id) return json({ error: 'There is no subscription on this account.' }, 404)
    const p = await paddle(s.env, `/customers/${s.customer_id}/portal-sessions`, { subscription_ids: [s.id] })
    if (!p?.urls?.general?.overview) return json({ error: 'The page could not open. Try again in a minute.' }, 502)
    return json({ url: p.urls.general.overview })
  }
  return json({ error: 'unknown action' }, 400)
})
