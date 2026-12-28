// Fills RoarMe's App Store listing for iPhone through the App Store Connect API (Alex, 19 Nov: "do the rest for me").
// Run by .github/workflows/appstore.yml with the repository secrets ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_P8, and BUILD
// (the TestFlight build to put on the version). The texts are in mobile/appstore/listing.json.
// Not reachable through the API, so done by hand in App Store Connect: App Privacy, the review contact and demo login.
// Each step says what it did; one that fails does not stop the others.
import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

// LISTING (7 Dec 2026): another app's texts, e.g. qubi-ios/appstore/listing.json for Qubi; RoarMe's by default
const L = JSON.parse(readFileSync(process.env.LISTING ? new URL(`../${process.env.LISTING}`, import.meta.url) : new URL('../mobile/appstore/listing.json', import.meta.url), 'utf8'))
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, BUILD } = process.env
// IOS (the iPhone and iPad version) or MAC_OS (the Mac App Store's, 20 Nov): the app-wide answers are shared, the
// version's page, build and review details are each platform's own; the Mac's texts come from listing.json's mac block
const PLATFORM = process.env.PLATFORM === 'MAC_OS' ? 'MAC_OS' : 'IOS'
const T = PLATFORM === 'MAC_OS' ? { ...L, ...L.mac } : L
if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_P8) { console.log('::error::The ASC_* repository secrets are missing'); process.exit(1) }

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
const done = []
const failed = []
const step = async (name, fn) => {
  try { const r = await fn(); const note = typeof r === 'string' ? r : ''; done.push(name); console.log(`OK    ${name}${note ? ` (${note})` : ''}`) }
  catch (e) { failed.push(name); console.log(`::warning title=${name}::${e.message}`); console.log(`FAIL  ${name}: ${e.message}`) }
}
const editable = (s) => !/READY_FOR_DISTRIBUTION|READY_FOR_SALE|REPLACED|REMOVED|PROCESSING_FOR_DISTRIBUTION/.test(s || '')

const app = (await api('GET', `/v1/apps?filter[bundleId]=${L.bundleId}`)).data?.[0]
if (!app) { console.log(`::error::No app with bundle id ${L.bundleId} in App Store Connect`); process.exit(1) }
console.log(`App: ${app.attributes.name} (${app.id})`)

// contentRights in a listing.json (27 Dec 2026): an app that shows other people's content with the right to, as Qubi
await step('Content rights', () => api('PATCH', `/v1/apps/${app.id}`, { data: { type: 'apps', id: app.id, attributes: { contentRightsDeclaration: L.contentRights || 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } }))

// an app with no version yet for this platform (28 Dec 2026, RoarMail for iPhone: only the Mac's was there): its first one
// is made, with the listing.json's version. release MANUAL: once approved it waits, and nothing shows in the store by itself
if (L.version && !((await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=${PLATFORM}&limit=1`)).data || []).length) await step(`First ${PLATFORM} version ${L.version}`, () => api('POST', '/v1/appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: PLATFORM, versionString: L.version, releaseType: L.release || 'AFTER_APPROVAL' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } }))

const infos = (await api('GET', `/v1/apps/${app.id}/appInfos`)).data || []
const info = infos.find((i) => editable(i.attributes.state || i.attributes.appStoreState)) || infos[0]

await step('Categories', () => api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
  primaryCategory: { data: { type: 'appCategories', id: L.primaryCategory } },
  secondaryCategory: { data: { type: 'appCategories', id: L.secondaryCategory } },
} } }))

await step('Subtitle and Privacy Policy URL', async () => {
  const locs = (await api('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data || []
  for (const l of locs) await api('PATCH', `/v1/appInfoLocalizations/${l.id}`, { data: { type: 'appInfoLocalizations', id: l.id, attributes: { subtitle: L.subtitle, privacyPolicyUrl: L.privacyPolicyUrl, ...(L.name ? { name: L.name } : {}) } } })
  return locs.map((l) => l.attributes.locale).join(', ')
})

await step('Age rating', async () => {
  const d = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data
  const none = ['alcoholTobaccoOrDrugUseOrReferences', 'contests', 'gamblingSimulated', 'medicalOrTreatmentInformation', 'profanityOrCrudeHumor',
    'sexualContentGraphicAndNudity', 'sexualContentOrNudity', 'horrorOrFearThemes', 'matureOrSuggestiveThemes', 'violenceCartoonOrFantasy',
    'violenceRealistic', 'violenceRealisticProlongedGraphicOrSadistic']
  const base = Object.fromEntries(none.map((k) => [k, 'NONE']))
  Object.assign(base, { gambling: false, unrestrictedWebAccess: false })
  const full0 = { ...base, gunsOrOtherWeapons: 'NONE', lootBox: false, messagingAndChat: true, userGeneratedContent: true, advertising: false, ageAssurance: false, healthOrWellnessTopics: false, parentalControls: false, socialMedia: false, sharedLocation: true, datingAndRelationships: false }
  const full = { ...full0, ...(L.ageRating || {}) }
  try { await api('PATCH', `/v1/ageRatingDeclarations/${d.id}`, { data: { type: 'ageRatingDeclarations', id: d.id, attributes: full } }); return L.ageRating ? 'with this app\'s own answers' : 'with Messaging and Chat, User-Generated Content' }
  catch (e) { console.log(`  the newer questions were refused (${e.message}); sending the older set`); await api('PATCH', `/v1/ageRatingDeclarations/${d.id}`, { data: { type: 'ageRatingDeclarations', id: d.id, attributes: base } }); return 'older set: check Messaging and Chat and User-Generated Content by hand' }
})

await step('Price: Free', async () => {
  const pts = (await api('GET', `/v1/apps/${app.id}/appPricePoints?filter[territory]=USA&limit=200`)).data || []
  const free = pts.find((p) => Number(p.attributes.customerPrice) === 0)
  if (!free) throw new Error('no free price point found')
  await api('POST', '/v1/appPriceSchedules', {
    data: { type: 'appPriceSchedules', relationships: {
      app: { data: { type: 'apps', id: app.id } },
      baseTerritory: { data: { type: 'territories', id: 'USA' } },
      manualPrices: { data: [{ type: 'appPrices', id: '${free}' }] },
    } },
    included: [{ type: 'appPrices', id: '${free}', attributes: { startDate: null }, relationships: { appPricePoint: { data: { type: 'appPricePoints', id: free.id } } } }],
  })
})

// availability "leave" (RoarMail): the countries are one setting for the iPhone and the Mac together, so giving them back
// for the iPhone would put the Mac app Alex took out (4 Dec 2026) in the store again; left for him to decide
if (L.availability === 'leave') console.log('OK    Availability left as it is')
else await step('Availability: every country', async () => {
  const cur = await api('GET', `/v1/apps/${app.id}/appAvailabilityV2`).catch(() => null)
  if (cur?.data) return 'already set'
  const terr = (await api('GET', '/v1/territories?limit=200')).data || []
  const lid = (t) => `\${${t.id}}`
  await api('POST', '/v2/appAvailabilities', {
    data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: {
      app: { data: { type: 'apps', id: app.id } },
      territoryAvailabilities: { data: terr.map((t) => ({ type: 'territoryAvailabilities', id: lid(t) })) },
    } },
    included: terr.map((t) => ({ type: 'territoryAvailabilities', id: lid(t), attributes: { available: true }, relationships: { territory: { data: { type: 'territories', id: t.id } } } })),
  })
  return `${terr.length} countries`
})

if (L.availability !== 'leave') await step('Availability: not in mainland China (it asks for licences there)', async () => {
  const av = (await api('GET', `/v1/apps/${app.id}/appAvailabilityV2`)).data
  let next = `/v2/appAvailabilities/${av.id}/territoryAvailabilities?limit=200`
  while (next) {
    const page = await api('GET', next)
    const cn = (page.data || []).find((t) => t.relationships?.territory?.data?.id === 'CHN' || /CHN/.test(Buffer.from(t.id, 'base64').toString('latin1')))
    if (cn) {
      if (cn.attributes.available === false) return 'already off'
      await api('PATCH', `/v1/territoryAvailabilities/${cn.id}`, { data: { type: 'territoryAvailabilities', id: cn.id, attributes: { available: false } } })
      return 'China off'
    }
    next = page.links?.next ? page.links.next.replace('https://api.appstoreconnect.apple.com', '') : ''
  }
  throw new Error('China not found in the list')
})

console.log(`Platform: ${PLATFORM}`)
// a newer build for a version already waiting (4 Dec 2026): the submission waiting for App Review is cancelled first, so
// the version can take the build; it is then sent again by the submit step below.
if (process.env.SUBMIT === '1' && BUILD) await step('Take the waiting version back from App Review', async () => {
  const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=${PLATFORM}&filter[state]=WAITING_FOR_REVIEW`)).data || []
  if (!subs.length) return 'none waiting'
  for (const sb of subs) {
    await api('PATCH', `/v1/reviewSubmissions/${sb.id}`, { data: { type: 'reviewSubmissions', id: sb.id, attributes: { canceled: true } } })
    for (let i = 0; i < 60; i++) { const st = (await api('GET', `/v1/reviewSubmissions/${sb.id}`)).data.attributes.state; if (st !== 'CANCELING') break; await new Promise((ok) => setTimeout(ok, 5000)) }
  }
  for (let i = 0; i < 24; i++) {
    const vs = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=${PLATFORM}&limit=20`)).data || []
    if (vs.some((v) => /PREPARE_FOR_SUBMISSION|REJECTED/.test(v.attributes.appVersionState || v.attributes.appStoreState))) break
    await new Promise((ok) => setTimeout(ok, 5000))
  }
  return `${subs.length} cancelled`
})
const versions = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=${PLATFORM}&limit=20`)).data || []
const ver = versions.find((v) => /PREPARE_FOR_SUBMISSION|REJECTED/.test(v.attributes.appVersionState || v.attributes.appStoreState))
if (!ver) { console.log('::error::No iOS version waiting to be filled (Prepare for Submission)'); process.exit(1) }
console.log(`Version: ${ver.attributes.versionString} (${ver.attributes.appVersionState || ver.attributes.appStoreState})`)

// version in a listing.json (27 Dec 2026): Roardino's first page was made as 1.0 while its build is 1.1.0
if (L.version && L.version !== ver.attributes.versionString) await step(`Version number ${L.version}`, () => api('PATCH', `/v1/appStoreVersions/${ver.id}`, { data: { type: 'appStoreVersions', id: ver.id, attributes: { versionString: L.version } } }))

await step('Copyright', () => api('PATCH', `/v1/appStoreVersions/${ver.id}`, { data: { type: 'appStoreVersions', id: ver.id, attributes: { copyright: L.copyright } } }))

await step('Description, keywords, promotional text, support URL', async () => {
  const locs = (await api('GET', `/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data || []
  for (const l of locs) await api('PATCH', `/v1/appStoreVersionLocalizations/${l.id}`, { data: { type: 'appStoreVersionLocalizations', id: l.id, attributes: {
    description: T.description, keywords: T.keywords, promotionalText: T.promotionalText, supportUrl: T.supportUrl,
  } } })
  return locs.map((l) => l.attributes.locale).join(', ')
})

if (BUILD) await step(`Build ${BUILD}`, async () => {
  const b = (await api('GET', `/v1/builds?filter[app]=${app.id}&filter[version]=${BUILD}&filter[preReleaseVersion.platform]=${PLATFORM}&limit=5`)).data?.[0]
  if (!b) throw new Error(`build ${BUILD} not found (still processing?)`)
  if (b.attributes.processingState !== 'VALID') throw new Error(`build ${BUILD} is ${b.attributes.processingState}`)
  await api('PATCH', `/v1/appStoreVersions/${ver.id}/relationships/build`, { data: { type: 'builds', id: b.id } })
})

await step('App Review notes', async () => {
  const cur = (await api('GET', `/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`).catch(() => ({ data: null }))).data
  // the screen recording App Review asked for (20 Nov 2026), filmed by Alex on his iPhone, linked at the end
  const video = L.reviewVideo ? `\n\nSCREEN RECORDING: ${L.reviewVideo}` : ''
  const attributes = { notes: (T.reviewNotes + video).slice(0, 4000), demoAccountRequired: L.demoAccountRequired !== false }
  // the Mac's page takes the review contact and the demo login Alex typed on the iPhone's, copied over and never printed
  // reviewFrom (7 Dec 2026): another app's review contact and demo login (RoarTransfer takes RoarMe's: the same accounts)
  const from = L.reviewFrom ? (await api('GET', `/v1/apps?filter[bundleId]=${L.reviewFrom}`)).data?.[0] : null
  if (PLATFORM === 'MAC_OS' || from) {
    const ios = ((await api('GET', `/v1/apps/${(from || app).id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data || [])[0]
    const src = ios && (await api('GET', `/v1/appStoreVersions/${ios.id}/appStoreReviewDetail`).catch(() => ({ data: null }))).data
    for (const k of ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'demoAccountName', 'demoAccountPassword']) if (src?.attributes?.[k]) attributes[k] = src.attributes[k]
  }
  if (cur) await api('PATCH', `/v1/appStoreReviewDetails/${cur.id}`, { data: { type: 'appStoreReviewDetails', id: cur.id, attributes } })
  else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } })
})

// mode submit (20 Nov 2026): after the notes, the version goes back to App Review. A submission App Review sent back is
// sent again; if Apple refuses that, it is cancelled and a fresh one is made.
if (process.env.SUBMIT === '1') await step('Send for App Review', async () => {
  const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=${PLATFORM}&filter[state]=UNRESOLVED_ISSUES,READY_FOR_REVIEW&include=items`)).data || []
  for (const sb of subs) {
    // a draft left empty by an earlier refusal (7 Dec 2026): the version goes into it, then it is sent
    if (!(sb.relationships?.items?.data || []).length) {
      try { await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sb.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } }) } catch (e) { console.log(`could not add the version to ${sb.id} (${e.message})`) }
    }
    try { await api('PATCH', `/v1/reviewSubmissions/${sb.id}`, { data: { type: 'reviewSubmissions', id: sb.id, attributes: { submitted: true } } }); return `sent again (${sb.id})` }
    catch (e) {
      console.log(`could not send ${sb.id} again (${e.message}); cancelling it`)
      await api('PATCH', `/v1/reviewSubmissions/${sb.id}`, { data: { type: 'reviewSubmissions', id: sb.id, attributes: { canceled: true } } })
      for (let i = 0; i < 36; i++) { const st = (await api('GET', `/v1/reviewSubmissions/${sb.id}`)).data.attributes.state; if (st !== 'CANCELING') break; await new Promise((ok) => setTimeout(ok, 5000)) }
    }
  }
  const sub = (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: PLATFORM }, relationships: { app: { data: { type: 'apps', id: app.id } } } } })).data
  await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: sub.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } })
  await api('PATCH', `/v1/reviewSubmissions/${sub.id}`, { data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } } })
  return `a fresh submission (${sub.id})`
})

console.log(`\nDone: ${done.length}. Failed: ${failed.length}${failed.length ? ` (${failed.join(', ')})` : ''}.`)
console.log('Left for App Store Connect by hand: App Privacy, the review contact and the demo account login, the screenshots.')
