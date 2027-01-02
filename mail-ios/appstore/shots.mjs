// RoarMail's App Store screenshots (28 Dec 2026), taken from the app itself (`npm run build:mail`, ../../dist-mail) with
// made-up accounts and mail: every call is answered here, nothing of anybody's is read or written. iPhone 6.9" (440 x 956
// at 3x = 1320 x 2868); the app is for iPhone only. Run by .github/workflows/roarapps-appstore.yml; the pictures go to ./shots.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const here = (p) => new URL(p, import.meta.url).pathname
const DIST = here('../../dist-mail'), OUT = here('./shots/')
fs.mkdirSync(OUT, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'
  const f = path.join(DIST, p)
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('') }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const BASE = `http://127.0.0.1:${server.address().port}/`

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const me = '00000000-0000-4000-8000-000000000001'
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: me, role: 'authenticated', aal: 'aal1', exp: 4102444800, email: 'nina@example.com' })}.sig`
const user = { id: me, aud: 'authenticated', role: 'authenticated', email: 'nina@example.com', app_metadata: {}, user_metadata: {}, factors: [] }
const session = { access_token: jwt, refresh_token: 'r', expires_in: 999999, expires_at: 4102444800, token_type: 'bearer', user }
const NOW = new Date(); NOW.setHours(18, 5, 0, 0) // the phone's clock in the pictures
const ago = (h) => new Date(NOW - h * 36e5).toISOString()
const person = { id: me, username: 'nina', display_name: 'Nina Rossi', avatar_url: '', privacy: {}, last_seen: ago(0) }
const ACC = [['a1', 'nina@example.com', 'Studio', '#3aa7e8'], ['a2', 'nina.rossi@example.org', 'Personal', '#f47318'], ['a3', 'hello@example.net', 'Festival', '#7c6cf0']]
const FOLD = [['INBOX', 'Inbox', 'inbox'], ['Drafts', 'Drafts', 'drafts'], ['Sent', 'Sent', 'sent'], ['Junk', 'Junk', 'spam'], ['Trash', 'Trash', 'trash'], ['Archive', 'Archive', 'archive']]
const tables = { accounts: ACC.map(([id, email, description, color], i) => ({ id, email, description, color, sort: i, enabled: 1 })), folders: ACC.flatMap(([id]) => FOLD.map(([p, name, role]) => ({ account_id: id, path: p, name, role }))), contacts: [{ email: 'leo@example.net', name: 'Leo Martin' }] }
const BODY = `Hello Nina,

We start on Thursday at seven, by the harbour. The van leaves the studio at six, and there is room for everybody and the bags.

The call sheet is attached, with the map and the weather. It looks dry until the evening, but bring a jacket for the boat.

If you want to see the place before, I am there tomorrow after four. Coffee is on me.

See you there,
Leo`
const mail = (account, uid, h, name, address, subject, snippet, seen, files = 0, flagged = false) => ({ account, path: 'INBOX', uid, date: ago(h), from: { name, address }, to: [{ address: 'nina@example.com', name: 'Nina Rossi' }], subject, snippet, seen, flagged, files })
const mails = [
  mail('a1', 30, 0.4, 'Leo Martin', 'leo@example.net', 'Call sheet for Thursday', 'We start on Thursday at seven, by the harbour. The van leaves the studio at six', false, 1),
  mail('a2', 21, 1.6, 'Sofia Andreou', 'sofia@example.net', 'Dinner on Sunday?', 'The table is for eight, tell me if you bring someone', false),
  mail('a3', 12, 3, 'Open Air Festival', 'desk@festival.example', 'Your film is in the programme', 'We show it on the second evening, right after sunset', false, 2, true),
  mail('a1', 29, 5, 'Harbour Studio', 'desk@studio.example', 'The room is yours from Monday', 'The keys are at the front desk, ask for Iris', true),
  mail('a1', 28, 7, 'Marta Klein', 'marta@example.net', 'Colour notes, second cut', 'I warmed the kitchen a little and left the street as it was', true, 2, true),
  mail('a2', 20, 9, 'City Library', 'hello@library.example', 'Your book is ready', 'Pick it up until Friday', true),
  mail('a3', 11, 26, 'Tomas Berg', 'tomas@example.net', 'Poster, three versions', 'The second one is my favourite, but look at the letters', true, 3),
  mail('a1', 27, 29, 'Iris Papadaki', 'iris@example.net', 'Parking for the truck', 'The gate opens at half past five, I left your name', true),
  mail('a2', 19, 32, 'Theo Laurent', 'theo@example.net', 'Photos from the island', 'I kept the best forty, the rest are in the folder', true, 5),
  mail('a1', 26, 51, 'Clara Novak', 'clara@example.net', 'Music for the last scene', 'Two ideas, one slow and one with the drums', true, 2),
  mail('a3', 10, 55, 'Print House', 'orders@print.example', 'Your order is on its way', 'It arrives on Wednesday before noon', true),
]
const answer = (body) => {
  const has = (m) => (body.items || []).some((x) => x.account === m.account && x.path === m.path)
  switch (body?.action) {
    case 'state': return { accounts: ACC.map(([account_id, email]) => ({ account_id, email, status: 'ok' })) }
    case 'counts': return { counts: Object.fromEntries((body.items || []).map((x) => [`${x.account}|${x.path}`, { unseen: mails.filter((m) => m.account === x.account && m.path === x.path && !m.seen).length }])) }
    case 'list': return { items: mails.filter((m) => has(m) && (!body.unseen || !m.seen)), totals: {}, errors: {} }
    case 'get': { const m = mails.find((x) => x.uid === body.uid && x.account === body.account); return { ...m, cc: [], text: BODY, html: '', files: m?.files ? [{ id: '1', name: 'Call sheet.pdf', filename: 'Call sheet.pdf', size: 184000, type: 'application/pdf' }] : [] } }
    default: return { ok: true }
  }
}

const browser = await chromium.launch()
let bad = 0
async function phone(mode, go) {
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' })
  await ctx.clock.setFixedTime(NOW)
  await ctx.addInitScript(([ses, m]) => {
    localStorage.setItem('roarme-auth-2', ses); localStorage.setItem('roarme-mail-on', '1'); localStorage.setItem('roarme-push-off', '1')
    if (!localStorage.getItem('roarme-prefs')) localStorage.setItem('roarme-prefs', JSON.stringify({ mode: m }))
  }, [JSON.stringify(session), mode])
  await ctx.route(/supabase\.co|workers\.dev/, (route) => {
    const req = route.request(), u = decodeURIComponent(req.url()), one = (req.headers().accept || '').includes('vnd.pgrst.object')
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    if (u.includes('workers.dev') || u.includes('/functions/v1/roarmail-cloud')) { let b = {}; try { b = req.postDataJSON() } catch { /* none */ } return route.fulfill({ json: answer(b) }) }
    if (u.includes('/auth/v1/user')) return route.fulfill({ json: user })
    if (u.includes('/auth/v1/')) return route.fulfill({ json: {} })
    if (u.includes('/realtime/')) return route.abort()
    if (u.includes('/rpc/') || u.includes('/functions/')) return route.fulfill({ contentType: 'application/json', body: 'null' })
    if (u.includes('/storage/')) return route.fulfill({ status: 404, body: '' })
    if (u.includes('roarmail_sync')) return route.fulfill({ json: one ? { data: { tables } } : [{ data: { tables } }] })
    if (u.includes('roarmail_watch')) return route.fulfill({ json: one ? { enabled: true, muted: [] } : [{ enabled: true, muted: [] }] })
    if (u.includes('roar_people') || u.includes('roar_profiles')) return route.fulfill({ json: one ? person : [person] })
    return route.fulfill({ json: one ? null : [] })
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => { bad++; console.log(`${mode}: page error: ${e.message}`) })
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(3000)
  for (const name of ['Not Now', 'Got It']) { const b = page.getByRole('button', { name }); if (await b.count()) await b.first().click().catch(() => {}); await page.waitForTimeout(300) }
  const shot = async (n) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}${n}.png` }); console.log('took', n) }
  await go(page, shot)
  await ctx.close()
}
const all = async (page) => { await page.locator('.rmx-accl').getByText('All Inboxes').first().click(); await page.getByText('All Drafts').waitFor(); await page.waitForTimeout(700); await page.locator('.rmx').getByText('All Inboxes', { exact: true }).first().click(); await page.getByText('Colour notes, second cut').waitFor() }

await Promise.all([
  phone('light', async (page, shot) => {
    await page.locator('.rmx-accl').getByText('Studio').first().waitFor()
    await shot('3-mailboxes')
    await all(page); await shot('1-inbox')
    await page.getByText('Call sheet for Thursday').first().click(); await page.locator('.rmx-rd .rmx-mh').waitFor(); await shot('2-mail')
  }),
  phone('light', async (page, shot) => {
    await page.locator('.foot .foot-newmail').click(); await page.waitForTimeout(1200)
    await page.locator('.rmx-c2-row').filter({ hasText: 'To:' }).locator('input').fill('sofia@example.net')
    await page.locator('.rmx-c2-row').filter({ hasText: 'Subject:' }).locator('input[type=text], input:not([type])').first().fill('Dinner on Sunday')
    await page.locator('.rmx-c2-body').fill('Hi Sofia,\n\nWe are two, and I bring the dessert. Is eight all right?\n\nThe small table by the window would be lovely, if it is free. I come from the studio, so do not wait for me with the wine.\n\nSee you on Sunday,\nNina')
    await shot('4-write')
  }),
  phone('dark', async (page, shot) => {
    await all(page); await shot('5-night')
    await page.locator('.foot .foot-settings').first().click(); await page.locator('.set-menu').waitFor()
    await page.locator('.set-menu .set-nav').filter({ hasText: 'Appearance' }).first().click(); await shot('6-look')
  }),
])
await browser.close(); server.close()
if (bad || fs.readdirSync(OUT).filter((f) => f.endsWith('.png')).length < 6) { console.error('the pictures are not whole'); process.exit(1) }
