// mode withdraw (4 Dec 2026, Alex: "take macOS out completely, keep only iOS"): every App Review submission of the chosen
// platform that is waiting, in review or ready is cancelled, so nothing of it goes on the App Store. Then each platform's
// newest version and its state are printed. The iPhone is never touched unless IOS is chosen.
import { createSign } from 'node:crypto'
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env
const b64 = (x) => Buffer.from(x).toString('base64url')
const jwt = () => { const now = Math.floor(Date.now() / 1000); const d = `${b64(JSON.stringify({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }))}.${b64(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }))}`; return `${d}.${b64(createSign('SHA256').update(d).sign({ key: ASC_KEY_P8, dsaEncoding: 'ieee-p1363' }))}` }
const api = async (p, m = "GET", body) => { const r = await fetch(`https://api.appstoreconnect.apple.com${p}`, { method: m, headers: { Authorization: `Bearer ${jwt()}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body) }); const t = await r.text(); if (!r.ok) throw new Error(`${p.split('?')[0]}: ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t) }
const P = process.env.PLATFORM || 'MAC_OS'
const app = (await api('/v1/apps?filter[bundleId]=com.themadlions.roarme')).data[0]
const subs = (await api(`/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=${P}&limit=50`)).data || []
for (const s of subs) {
  const st = s.attributes.state
  console.log(`${P} submission ${s.id}: ${st}`)
  if (/WAITING_FOR_REVIEW|IN_REVIEW|READY_FOR_REVIEW|UNRESOLVED_ISSUES/.test(st)) {
    await api(`/v1/reviewSubmissions/${s.id}`, 'PATCH', { data: { type: 'reviewSubmissions', id: s.id, attributes: { canceled: true } } })
    console.log(`  cancelled`)
  }
}
for (const p of ['IOS', 'MAC_OS']) {
  const v = ((await api(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=${p}&limit=3`)).data || [])
  for (const x of v) console.log(`${p} version ${x.attributes.versionString}: ${x.attributes.appVersionState || x.attributes.appStoreState}`)
}
