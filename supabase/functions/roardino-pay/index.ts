// Roardino's bookings through Stripe Connect (Alex, 28 Dec 2026): the client pays Roardino, the money waits, and when the job
// is done the professional gets it without Roardino's percentage. The jobs and every rule about them live in the database
// (themadlions-projects, supabase/roardino-book.sql); here is only what needs Stripe's key. verify_jwt off: Stripe calls it.
//   { do: 'checkout', job }          the client of an agreed job: Stripe's own payment page -> { url }
//   { do: 'payee', country }         a professional: Stripe's own page for their bank account -> { url }
//   { do: 'payee-check' }            back from that page: can they be paid now -> { ready }
//   { do: 'release', job } / 'sweep' sends the money of jobs that are done. Asks for nothing: it only does what is already due
//   { do: 'settle', job, to }        an admin decides a problem: to 'client' (money back) or 'pro' (paid)
//   POST ?hook=1                     Stripe's news: checkout.session.completed, checkout.session.async_payment_succeeded,
//                                    charge.refunded, charge.dispute.created
// Secrets, set by Alex: STRIPE_SECRET_KEY (sk_test_... first, sk_live_... later) and STRIPE_WEBHOOK_SECRET.
// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2'

const KEY = Deno.env.get('STRIPE_SECRET_KEY') || '', HOOK = Deno.env.get('STRIPE_WEBHOOK_SECRET') || ''
const API = Deno.env.get('STRIPE_API') || 'https://api.stripe.com'
const PAGE = 'https://roardino.com/#/jobs'
const V2 = '2026-12-16.preview' // the version Stripe's marketplace guide creates a recipient account with
const COUNTRIES = ['GR', 'CY', 'BG', 'AT', 'BE', 'CH', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK']
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const isId = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)

// v1 takes a form, v2 takes JSON. `once` makes the same request twice count as one
async function stripe(path: string, body?: Record<string, any>, once?: string) {
  const v2 = path.startsWith('/v2/')
  const r = await fetch(API + path, {
    method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: `Bearer ${KEY}`, ...(v2 ? { 'Stripe-Version': V2 } : {}), ...(once ? { 'Idempotency-Key': once } : {}),
      ...(body ? { 'Content-Type': v2 ? 'application/json' : 'application/x-www-form-urlencoded' } : {}),
    },
    body: body ? (v2 ? JSON.stringify(body) : new URLSearchParams(body as Record<string, string>)) : undefined,
  })
  const d: any = await r.json().catch(() => ({}))
  if (!r.ok) { console.error('stripe', path.replace(/(acct|pi|ch)_\w+/, '$1'), r.status, d?.error?.code || d?.error?.type); throw new Error('Stripe did not accept it. Try again in a minute.') }
  return d
}

// Stripe-Signature: t=…,v1=… (more than one v1 while a secret is being changed)
async function signed(header: string, raw: string) {
  const parts = header.split(',').map((p) => p.split('=')), ts = parts.find((p) => p[0] === 't')?.[1] || ''
  if (!HOOK || !ts || !(Math.abs(Date.now() / 1000 - Number(ts)) <= 300)) return false
  const enc = new TextEncoder()
  const k = await crypto.subtle.importKey('raw', enc.encode(HOOK), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  for (const [n, h] of parts) {
    if (n !== 'v1' || !/^[0-9a-f]{64}$/i.test(h || '')) continue
    if (await crypto.subtle.verify('HMAC', k, new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16))), enc.encode(`${ts}.${raw}`))) return true
  }
  return false
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await sb.rpc(fn, args)
  if (error) { console.error(fn, error.message); throw new Error('Something went wrong. Try again in a minute.') }
  return data
}

async function hook(req: Request) {
  const raw = await req.text()
  if (!(await signed(req.headers.get('Stripe-Signature') || '', raw))) return json({ error: 'bad signature' }, 401)
  const e = JSON.parse(raw), o = e.data?.object || {}
  if (e.livemode !== KEY.startsWith('sk_live_')) return json({ ok: true, skipped: true })
  if (e.type === 'checkout.session.completed' || e.type === 'checkout.session.async_payment_succeeded') {
    const job = o.metadata?.job
    if (o.payment_status !== 'paid' || !isId(job) || o.currency !== 'eur') return json({ ok: true, skipped: true })
    // cancelled meanwhile, or paid twice from two tabs: the money goes straight back
    if (!(await rpc('roardino_job_paid', { job, paid: o.amount_total, ref: o.payment_intent }))) {
      await stripe('/v1/refunds', { payment_intent: o.payment_intent }, `back-${o.payment_intent}`)
    }
  } else if (e.type === 'charge.refunded' || e.type === 'charge.dispute.created') {
    if (e.type === 'charge.refunded' && !o.refunded) return json({ ok: true, skipped: true }) // only a part of it
    const { data: j } = await sb.from('roardino_jobs').select('id').eq('payment', o.payment_intent).maybeSingle()
    if (j) await rpc('roardino_job_money', { job: j.id, what: e.type === 'charge.refunded' ? 'refunded' : 'disputed', ref: o.id })
  }
  return json({ ok: true })
}

async function payeeReady(user: string, account: string) {
  const a = await stripe(`/v2/core/accounts/${account}?include[0]=configuration.recipient`)
  const ready = a?.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status === 'active'
  await sb.from('roardino_payees').update({ ready, updated_at: new Date().toISOString() }).eq('user_id', user)
  return ready
}

// everything that is done and not sent yet, or only one job of it
async function release(job?: string) {
  if (!job) await rpc('roardino_jobs_due', {})
  let q = sb.from('roardino_jobs').select('id,pro,total,fee,payment').eq('status', 'done').is('sent_at', null).not('payment', 'is', null).order('done_at').limit(50)
  if (job) q = q.eq('id', job)
  const { data } = await q
  let sent = 0
  for (const j of data || []) {
    try {
      const { data: p } = j.pro ? await sb.from('roardino_payees').select('account,ready').eq('user_id', j.pro).maybeSingle() : { data: null }
      if (!p || !(p.ready || await payeeReady(j.pro, p.account))) continue // it waits until they give a bank account
      const pi = await stripe(`/v1/payment_intents/${j.payment}`)
      const t = await stripe('/v1/transfers', { amount: String(j.total - j.fee), currency: 'eur', destination: p.account, source_transaction: pi.latest_charge, transfer_group: j.id, 'metadata[job]': j.id }, `send-${j.id}`)
      if (await rpc('roardino_job_money', { job: j.id, what: 'sent', ref: t.id })) sent++
    } catch (e) { console.error('release', j.id, String((e as Error)?.message)) } // one that fails does not hold the rest
  }
  return sent
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'bad request' }, 400)
  try {
    if (!KEY || !HOOK) return json({ error: 'Payments are not open yet.' }, 503)
    if (new URL(req.url).searchParams.has('hook')) return await hook(req)
    let b: Record<string, any> = {}
    try { b = await req.json() } catch { return json({ error: 'bad request' }, 400) }
    if (b.do === 'sweep') return json({ sent: await release() })
    if (b.do === 'release') return isId(b.job) ? json({ sent: await release(b.job) }) : json({ error: 'bad request' }, 400)

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: who } = await sb.auth.getUser(jwt)
    const user = who?.user
    if (!user) return json({ error: 'Sign in first.' }, 401)

    if (b.do === 'checkout') {
      if (!isId(b.job)) return json({ error: 'bad request' }, 400)
      const { data: j } = await sb.from('roardino_jobs').select('id,client,title,pro_name,total,status').eq('id', b.job).maybeSingle()
      if (!j || j.client !== user.id || j.status !== 'accepted') return json({ error: 'This job has moved on. Look at it again.' }, 409)
      const s = await stripe('/v1/checkout/sessions', {
        mode: 'payment', client_reference_id: j.id, 'metadata[job]': j.id, 'payment_intent_data[metadata][job]': j.id, 'payment_intent_data[transfer_group]': j.id,
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': String(j.total),
        'line_items[0][price_data][product_data][name]': `${j.title} (${j.pro_name})`, ...(user.email ? { customer_email: user.email } : {}),
        success_url: `${PAGE}/${j.id}/paid`, cancel_url: `${PAGE}/${j.id}`, expires_at: String(Math.floor(Date.now() / 1000) + 3600),
      })
      return json({ url: s.url })
    }
    if (b.do === 'payee' || b.do === 'payee-check') {
      let { data: p } = await sb.from('roardino_payees').select('account,ready').eq('user_id', user.id).maybeSingle()
      if (b.do === 'payee-check') return json({ ready: !!p && (p.ready || await payeeReady(user.id, p.account)) })
      if (!p) {
        if (!COUNTRIES.includes(b.country)) return json({ error: 'Choose the country of your bank.' }, 400)
        const { data: me } = await sb.from('roardino_people').select('name').eq('owner', user.id).eq('minor', false).order('created_at').limit(1).maybeSingle()
        if (!me) return json({ error: 'Make your profile first.' }, 400)
        const a = await stripe('/v2/core/accounts', {
          contact_email: user.email, display_name: me.name, dashboard: 'express', identity: { country: b.country.toLowerCase() },
          defaults: { responsibilities: { fees_collector: 'application', losses_collector: 'application' } },
          configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } }, metadata: { user: user.id },
        }, `payee-${user.id}-${b.country}`)
        const { error } = await sb.from('roardino_payees').upsert({ user_id: user.id, account: a.id }, { onConflict: 'user_id', ignoreDuplicates: true })
        if (error) throw new Error('Something went wrong. Try again in a minute.')
        p = (await sb.from('roardino_payees').select('account,ready').eq('user_id', user.id).single()).data
      }
      const l = await stripe('/v2/core/account_links', { account: p!.account, use_case: { type: 'account_onboarding', account_onboarding: { return_url: PAGE, refresh_url: PAGE } } })
      return json({ url: l.url })
    }
    if (b.do === 'settle') {
      const as = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } })
      const { data: admin } = await as.rpc('roar_is_admin')
      if (admin !== true || !isId(b.job) || !['client', 'pro'].includes(b.to)) return json({ error: 'not allowed' }, 403)
      const { data: j } = await sb.from('roardino_jobs').select('id,payment,status,sent_at').eq('id', b.job).maybeSingle()
      if (!j?.payment || !['paid', 'problem'].includes(j.status) || j.sent_at) return json({ error: 'This job has moved on. Look at it again.' }, 409)
      if (b.to === 'client') {
        await stripe('/v1/refunds', { payment_intent: j.payment }, `back-${j.payment}`)
        await rpc('roardino_job_money', { job: j.id, what: 'refunded', ref: null })
      } else { await rpc('roardino_job_money', { job: j.id, what: 'settled', ref: null }); await release(j.id) }
      return json({ ok: true })
    }
    return json({ error: 'bad request' }, 400)
  } catch (e) { return json({ error: String((e as Error)?.message || 'Something went wrong. Try again in a minute.') }, 502) }
})
