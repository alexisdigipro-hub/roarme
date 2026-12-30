// Puts an approved version that waits for us (release MANUAL) in the App Store, and first gives the app its countries if they
// were never set: every one but mainland China. Run by roarapps-appstore.yml mode `release`, only after Alex says so.
// The countries are one setting for the iPhone and the Mac: a Mac version of the same app shows again with them.
import { createSign } from 'node:crypto'
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, BUNDLE, PLATFORM = 'IOS' } = process.env
if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_P8 || !BUNDLE) { console.log('::error::The ASC_* secrets or BUNDLE are missing'); process.exit(1) }

const b64 = (x) => Buffer.from(x).toString('base64url')
let token = '', tokenAt = 0
const jwt = () => {
  const now = Math.floor(Date.now() / 1000)
  if (token && now - tokenAt < 600) return token
  const data = `${b64(JSON.stringify({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }))}.${b64(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }))}`
  const sig = createSign('SHA256').update(data).sign({ key: ASC_KEY_P8, dsaEncoding: 'ieee-p1363' })
  token = `${data}.${b64(sig)}`; tokenAt = now
  return token
}
const api = async (method, path, body) => {
  const r = await fetch(`https://api.appstoreconnect.apple.com${path}`, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  const json = text ? JSON.parse(text) : {}
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${(json.errors || []).map((e) => e.detail || e.title).join(' | ') || text.slice(0, 300)}`)
  return json
}

const app = (await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE}`)).data?.find((a) => a.attributes.bundleId === BUNDLE)
if (!app) throw new Error(`No app with bundle id ${BUNDLE}`)
const versions = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=${PLATFORM}&limit=20`)).data || []
const ver = versions.find((v) => (v.attributes.appVersionState || v.attributes.appStoreState) === 'PENDING_DEVELOPER_RELEASE')
if (!ver) { console.log('::error::No approved version waits to be released'); process.exit(1) }
console.log(`${app.attributes.name} ${PLATFORM} ${ver.attributes.versionString}: approved, waiting`)

const cur = await api('GET', `/v1/apps/${app.id}/appAvailabilityV2`).catch((e) => { if (/: 404 /.test(e.message)) return null; throw e })
if (cur?.data) console.log('Countries: already set, left as they are')
else {
  const terr = (await api('GET', '/v1/territories?limit=200')).data || []
  if (!terr.some((t) => t.id === 'CHN')) throw new Error('China not found in the list')
  const lid = (t) => `\${${t.id}}`
  await api('POST', '/v2/appAvailabilities', {
    data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: {
      app: { data: { type: 'apps', id: app.id } },
      territoryAvailabilities: { data: terr.map((t) => ({ type: 'territoryAvailabilities', id: lid(t) })) },
    } },
    included: terr.map((t) => ({ type: 'territoryAvailabilities', id: lid(t), attributes: { available: t.id !== 'CHN' }, relationships: { territory: { data: { type: 'territories', id: t.id } } } })),
  })
  console.log(`Countries: ${terr.length - 1} of ${terr.length}, not mainland China`)
}
await api('POST', '/v1/appStoreVersionReleaseRequests', { data: { type: 'appStoreVersionReleaseRequests', relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } })
console.log('Released: it shows in the store within a day')
