/* One sign-in (Alex, 30 Dec 2026: "once you are in there, you should not have to sign in to the apps again"). The Roar
   Account's home (themadlions.com/account/os/) opens RoarMe with #roar-in. With nobody signed in here, RoarMe asks
   roar-connect for a code, keeps its secret in this tab alone and passes by the account's page, which sends the browser
   back with a one-time ticket (#roar-ticket) or without one (#roar-none). Ticket and secret together are a sign-in; a
   ticket this tab did not ask for is thrown away. An account already signed in here is never changed. */
import { supabase, SUPABASE_URL, SUPABASE_KEY } from './lib.js'

const GO = 'https://themadlions.com/account/os/go/'
const KEEP = 'roar-one'
const m = /^#roar-(in|none|ticket=([a-f0-9]{32})\.([a-f0-9]{64}))$/.exec(window.location.hash)
// out of the address at once, before anything else reads or keeps it
if (m) try { window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch { /* fine */ }

async function call(body) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/roar-connect`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(body) })
  return r.json()
}
async function run() {
  let kept = null
  try { kept = JSON.parse(sessionStorage.getItem(KEEP)); sessionStorage.removeItem(KEEP) } catch { /* no storage: the usual sign-in */ }
  if (m[1] === 'none' || window.top !== window.self) return
  const { data } = await supabase.auth.getSession()
  if (data.session) return
  if (m[1] === 'in') {
    const d = await call({ do: 'web-start', app: 'roarme' })
    if (!d.code || !d.secret) return
    sessionStorage.setItem(KEEP, JSON.stringify({ code: d.code, secret: d.secret }))
    window.location.replace(`${GO}#roarme.${d.code}`)
    await new Promise(() => {}) // the page is leaving
  }
  if (!kept || kept.code !== m[2]) return
  const d = await call({ do: 'web-trade', code: m[2], secret: kept.secret, ticket: m[3] })
  if (d.token_hash) await supabase.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' })
}
// done when the start may go on: at once unless the address asked for it, and never later than 8 seconds
export const oneIn = m ? Promise.race([run().catch(() => {}), new Promise((r) => { setTimeout(r, 8000) })]) : null
