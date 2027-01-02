// The RoarMail app's own walk (27 Dec 2026), as smoke.mjs is RoarMe's: the build of `npm run build:mail` in Chromium as an
// iPhone, with made-up accounts and mail (every call is answered here, nothing reaches the real project): Mailboxes, an
// Inbox, a mail, New Message, Contacts, Search and Settings, by Day and by Night. Any error on the page stops the build.
//   node scripts/smoke-mail.mjs [dir=dist-mail]
// With SMOKE_SHOTS=<folder> it keeps a picture of each screen. With SMOKE_LIKE=dist too, it walks RoarMe's own ROARMAIL
// the same way beside it (as Alex, who alone has it) and says how much of each picture differs, the bar at the foot apart.
import http from 'http'
import fs from 'fs'
import path from 'path'
import { chromium } from 'playwright'

const DIR = process.argv[2] || 'dist-mail', LIKE = process.env.SMOKE_LIKE || '', SHOTS = process.env.SMOKE_SHOTS || ''
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const serve = async (dir) => {
  const root = path.resolve(dir)
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'
    const f = path.join(root, p)
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('') }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res)
  })
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok))
  return { s, base: `http://127.0.0.1:${s.address().port}/` }
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const me = '98f8b6e1-0ce2-4576-805b-cffa25667d22' // ROARMAIL inside RoarMe opens only for this account (prefs.js inThemeLab)

const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: me, role: 'authenticated', aal: 'aal1', exp: 4102444800, email: 'smoke@example.com' })}.sig`
const user = { id: me, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', app_metadata: {}, user_metadata: {}, factors: [] }
const session = { access_token: jwt, refresh_token: 'r', expires_in: 999999, expires_at: 4102444800, token_type: 'bearer', user }
const NOW = new Date(); NOW.setHours(12, 0, 0, 0)
const ago = (h) => new Date(NOW - h * 36e5).toISOString()
const person = { id: me, username: 'nina', display_name: 'Nina Rossi', avatar_url: '', privacy: {}, last_seen: ago(0) }
const ACC = [['a1', 'nina@example.com', 'Studio', '#3aa7e8'], ['a2', 'nina.rossi@example.org', 'Personal', '#f47318']]
const FOLD = [['INBOX', 'Inbox', 'inbox'], ['Drafts', 'Drafts', 'drafts'], ['Sent', 'Sent', 'sent'], ['Junk', 'Junk', 'spam'], ['Trash', 'Trash', 'trash'], ['Archive', 'Archive', 'archive']]
const tables = { accounts: ACC.map(([id, email, description, color], i) => ({ id, email, description, color, sort: i, enabled: 1 })), folders: ACC.flatMap(([id]) => FOLD.map(([p, name, role]) => ({ account_id: id, path: p, name, role }))), contacts: [{ email: 'leo@example.net', name: 'Leo Martin' }] }
const mail = (account, uid, h, name, address, subject, snippet, seen, files = 0) => ({ account, path: 'INBOX', uid, date: ago(h), from: { name, address }, to: [{ address: 'nina@example.com', name: 'Nina Rossi' }], subject, snippet, seen, flagged: uid === 12, files })
const mails = [
  mail('a1', 14, 1, 'Leo Martin', 'leo@example.net', 'Call sheet for Thursday', 'We start at seven by the harbour, and the van leaves at six', false, 1),
  mail('a2', 9, 3, 'Sofia Andreou', 'sofia@example.net', 'Dinner on Sunday?', 'The table is for eight, tell me if you bring someone', false),
  mail('a1', 13, 6, 'Harbour Studio', 'desk@studio.example', 'The room is yours from Monday', 'The keys are at the front desk', true),
  mail('a1', 12, 30, 'Marta Klein', 'marta@example.net', 'Colour notes, second cut', 'I warmed the kitchen a little and left the street as it was', true, 2),
  mail('a2', 8, 52, 'City Library', 'hello@library.example', 'Your book is ready', 'Pick it up until Friday', true),
]
// a draft written on the computer, a mail that plays the bank, and a ready text (2 Jan 2027)
mails.push({ ...mail('a1', 31, 20, 'Nina Rossi', 'nina@example.com', 'Lenses for Monday', 'Could we keep the 35 and the 50', true), path: 'Drafts', to: [{ address: 'leo@example.net', name: 'Leo Martin' }], bcc: [{ address: 'desk@studio.example', name: '' }] })
mails.push({ ...mail('a2', 7, 70, 'PayPal Support', 'help@paypa1-secure.example', 'Your account is locked', 'Confirm it today', true), auth: 'mx.example; dmarc=fail' })
mails.push({ ...mail('a2', 6, 80, 'The Weekly Frame', 'hello@frame.example', 'Ten films for the weekend', 'The list is long this time', true), auth: 'mx.example; dmarc=pass', unsub: '<https://frame.example/off>' })
tables.templates = [{ id: 't1', name: 'Call sheet', subject: 'Call sheet {date}', html: '<p>Hi {first},</p><p>the call sheet is attached. See you on set.</p>' }]
const asked = []
const fn = (body) => {
  asked.push(body)
  const has = (m) => (body.items || []).some((x) => x.account === m.account && x.path === m.path)
  switch (body?.action) {
    case 'state': return { accounts: ACC.map(([account_id, email]) => ({ account_id, email, status: 'ok' })) }
    case 'counts': return { counts: Object.fromEntries((body.items || []).map((x) => [`${x.account}|${x.path}`, { unseen: mails.filter((m) => m.account === x.account && m.path === x.path && !m.seen).length }])) }
    case 'list': return { items: mails.filter((m) => has(m) && (!body.unseen || !m.seen)), totals: {}, errors: {} }
    case 'get': { const m = mails.find((x) => x.uid === body.uid && x.account === body.account); return { ...m, cc: [], text: `Hello Nina,\n\n${m?.snippet}.\n\nSee you there,\n${m?.from.name}`, html: '', files: m?.files ? [{ i: 0, name: 'Call sheet.pdf', size: 184000, mime: 'application/pdf' }] : [] } }
    default: return { ok: true }
  }
}

const fails = []
const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {})

async function road(dir, label, mode, like) {
  const { s, base } = await serve(dir)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' })
  await ctx.addInitScript(([ses, m]) => {
    localStorage.setItem('roarme-auth-2', ses); localStorage.setItem('roarme-mail-on', '1'); localStorage.setItem('roarme-push-off', '1')
    if (!localStorage.getItem('roarme-prefs')) localStorage.setItem('roarme-prefs', JSON.stringify({ mode: m }))
  }, [JSON.stringify(session), mode])
  await ctx.route(/supabase\.co|workers\.dev/, (route) => {
    const req = route.request(), u = decodeURIComponent(req.url()), one = (req.headers().accept || '').includes('vnd.pgrst.object')
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    if (u.includes('workers.dev') || u.includes('/functions/v1/roarmail-cloud')) { let b = {}; try { b = req.postDataJSON() } catch { /* none */ } return route.fulfill({ json: fn(b) }) }
    if (u.includes('/auth/v1/user')) return route.fulfill({ json: user })
    if (u.includes('/auth/v1/')) return route.fulfill({ json: {} })
    if (u.includes('/realtime/')) return route.abort()
    if (u.includes('/rpc/roar_list')) return route.fulfill({ json: { rooms: [{ room_id: 'aaaaaaaa-0000-4000-8000-000000000001', kind: 'group', title: 'Camera Dept', role: 'admin', avatar_url: '', members: [me], unread: 0, last_body: 'Batteries charged', last_kind: 'text', last_user: me, last_message_at: ago(5) }], pins: [], roles: [], mentions: [], seen: [], paused: [], drafts: [] } })
    if (u.includes('/rpc/') || u.includes('/functions/')) return route.fulfill({ contentType: 'application/json', body: 'null' })
    if (u.includes('/storage/')) return route.fulfill({ status: 404, body: '' })
    if (u.includes('roarmail_sync')) return route.fulfill({ json: one ? { data: { tables } } : [{ data: { tables } }] })
    if (u.includes('roarmail_watch')) return route.fulfill({ json: one ? { enabled: true, muted: [] } : [{ enabled: true, muted: [] }] })
    if (u.includes('roar_people') || u.includes('roar_profiles')) return route.fulfill({ json: one ? person : [person] })
    return route.fulfill({ json: one ? null : [] })
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(6000)
  if (process.env.DBG) page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)))
  page.on('pageerror', (e) => fails.push(`${label}: page error: ${e.message}`))
  const shot = async (name) => {
    await page.waitForTimeout(900)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 2) fails.push(`${label}: ${name}: ${wide}px wider than the screen`)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-${name}.png` })
  }
  const step = async (name, go) => { try { await go(); if (await page.locator('.root-fail').count()) throw new Error('the app fell over'); await shot(name) } catch (e) { fails.push(`${label}: ${name}: ${String(e.message || e).split('\n')[0]}`) } }
  const foot = (c) => page.locator(`.foot .${c}`).first()
  await page.goto(base, { waitUntil: 'load' }); await page.waitForTimeout(3000)
  for (const name of ['Not Now', 'Got It']) { const b = page.getByRole('button', { name }); if (await b.count()) await b.first().click().catch(() => {}); await page.waitForTimeout(300) }
  if (like) { await page.waitForTimeout(2500); const g = page.getByRole('button', { name: 'Got It' }); if (await g.count()) await g.first().click(); await page.waitForTimeout(600); await foot('foot-mail').click(); await page.waitForTimeout(1200) }
  await step('1-mailboxes', async () => { await page.locator('.rmx-accl').getByText('Studio').first().waitFor({ timeout: 8000 }) })
  await step('2-folders', async () => { await page.locator('.rmx-accl').getByText('Studio').first().click(); await page.getByText('Archive', { exact: true }).first().waitFor({ timeout: 5000 }) })
  await step('3-inbox', async () => { await page.locator('.rmx').getByText('Inbox', { exact: true }).first().click(); await page.getByText('Colour notes, second cut').waitFor({ timeout: 8000 }) })
  await step('4-mail', async () => { await page.getByText('Call sheet for Thursday').first().click(); await page.locator('.rmx-rd .rmx-mh').waitFor({ timeout: 5000 }); await page.waitForTimeout(600); if (await page.locator('.rmx-rd').getByText('Opening…').count()) throw new Error('the mail stays on Opening') })
  await step('5-back-home', async () => { await foot('foot-mail').click(); await page.locator('.rmx-accl').getByText('Studio').first().waitFor({ timeout: 5000 }) })
  await step('6-new-message', async () => { await page.locator(like ? '.head-newmail' : '.foot .foot-newmail').click(); await page.getByText('Subject').first().waitFor({ timeout: 5000 }).catch(() => page.locator('input[placeholder*="ubject"]').first().waitFor({ timeout: 2000 })) })
  if (!like) {
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500)
    await step('7-search', async () => { await page.locator('.head-mailsearch').click(); await page.locator('.rmx input').first().waitFor({ timeout: 5000 }) })
    await step('8-contacts', async () => { await foot('foot-settings').click(); await page.locator('.set-menu .set-nav').filter({ hasText: 'Contacts' }).first().click(); await page.locator('.set-body').getByText('leo@example.net').waitFor({ timeout: 5000 }) })
    await page.locator('.set-page .set-head [data-back]').first().click().catch(() => {}); await page.waitForTimeout(500)
    await step('9-settings', async () => {
      await foot('foot-settings').click(); await page.locator('.set-menu').waitFor({ timeout: 5000 }); await page.waitForTimeout(500)
      const words = await page.locator('.side').innerText()
      if (/RoarMe\b/.test(words) || /Chat Folders|Calls|PROjects/.test(words)) throw new Error('something of the chat is still in Settings')
    })
    for (const [n, name, has] of [['a-mail', 'Reading', 'Full Slide'], ['a2-writing', 'Writing', 'Undo Send'], ['a3-junk', 'Junk and Blocked', 'Blocked Senders'], ['b-appearance', 'Appearance', 'One-Hand Mode'], ['c-notifications', 'Notifications and Sounds', 'Check Every'], ['d-privacy', 'Privacy and Security', 'Block Trackers'], ['e-general', 'General', 'Kept Mail'], ['f-account', 'Roar Account', 'Delete My Account']]) {
      await step(`9${n}`, async () => {
        await page.locator('.set-menu .set-nav').filter({ hasText: name }).first().click(); await page.waitForTimeout(700)
        const t = await page.locator('.set-body').innerText()
        if (!new RegExp(has, 'i').test(t)) throw new Error(`${name} did not open with ${has}`)
        const wrong = t.split('\n').filter((l) => /RoarMe\b/.test(l) && !/My mail in RoarMe|Send to RoarMe/.test(l)); if (wrong.length) throw new Error(`it still says: ${wrong[0]}`)
      })
      await page.locator('.set-page .set-head [data-back]').first().click().catch(() => {}); await page.waitForTimeout(500)
    }
    // Add Account lives in Settings > Mail Accounts, and the head's back leaves it for that page
    await step('9g-add-account', async () => {
      await page.locator('.set-menu .set-nav').filter({ hasText: 'Mail Accounts' }).first().click(); await page.locator('.rma-addset').click()
      await page.locator('.set-body .rma').getByText('Gmail', { exact: true }).click(); await page.getByText('Open Google App Passwords').waitFor()
      const back = page.locator('.set-page .set-head [data-back]').first()
      await back.click(); await page.locator('.set-body .rma').getByText('iCloud Mail').waitFor()
      await shot('9g-add-list')
      await back.click(); await page.locator('.rma-addset').waitFor()
    })
    await page.locator('.set-page .set-head [data-back]').first().click().catch(() => {}); await page.waitForTimeout(500)
    await step('9h-write-from-settings', async () => { await foot('foot-newmail').click(); await page.locator('.rmx-c2-title').waitFor() })
    // a ready text goes in with the name filled, and the X asks before it keeps the mail in Drafts
    await step('a1-template', async () => {
      await page.locator('.rmx-c2-row input').first().fill('Leo Martin <leo@example.net>'); await page.getByRole('button', { name: 'Templates' }).click(); await page.locator('.rmx-c2-picks').getByText('Call sheet', { exact: true }).click()
      const t = await page.locator('.rmx-c2-body').inputValue(); if (!t.startsWith('Hi Leo,')) throw new Error(`the ready text went in as: ${t.slice(0, 60)}`)
    })
    await step('a2-save-draft', async () => { await page.locator('.rmx-c2-top .round').first().click(); await page.locator('.sure-go').waitFor() })
    await step('a3-saved', async () => {
      const n = asked.length; await page.locator('.sure-go').click(); await page.waitForTimeout(800)
      const d = asked.slice(n).find((x) => x?.action === 'draft'); if (!d || d.to[0]?.address !== 'leo@example.net' || !d.text.startsWith('Hi Leo,')) throw new Error('the draft was not saved as written')
      if (await page.locator('.rmx-c2-title').count()) throw new Error('the window stayed after the draft was saved')
    })
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500); await foot('foot-mail').click()
    await step('a4-draft', async () => {
      await page.locator('.rmx-accl').getByText('Studio').first().click(); await page.locator('.rmx').getByText('Drafts', { exact: true }).first().click(); await page.getByText('Lenses for Monday').first().click()
      await page.locator('.rmx-c2-body').waitFor(); await page.waitForTimeout(500)
      const v = await page.locator('.rmx-c2-row input').evaluateAll((l) => l.map((x) => x.value).join('|')); if (!/leo@example\.net/.test(v) || !/desk@studio\.example/.test(v) || !/Lenses for Monday/.test(v)) throw new Error(`the draft opened with ${v}`)
    })
    await step('a5-draft-sent', async () => {
      const n = asked.length; await page.locator('.rmx-c2-send').click(); await page.waitForTimeout(7000)
      const got = asked.slice(n), sent = got.find((x) => x?.action === 'send'), left = got.find((x) => x?.action === 'move' && x.uid === 31)
      if (!sent || sent.bcc[0]?.address !== 'desk@studio.example') throw new Error('the draft was not sent whole'); if (left?.to !== 'Trash') throw new Error('the sent draft did not go to the Trash')
    })
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500); await foot('foot-mail').click()
    await step('a6-careful', async () => { await page.locator('.rmx-accl').getByText('Personal').first().click(); await page.locator('.rmx').getByText('Inbox', { exact: true }).first().click(); await page.getByText('Your account is locked').first().click(); await page.locator('.rmx-warn').getByText('PayPal').first().waitFor() })
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500); await foot('foot-mail').click()
    await step('a7-unsubscribe', async () => { await page.locator('.rmx-accl').getByText('Personal').first().click(); await page.locator('.rmx').getByText('Inbox', { exact: true }).first().click(); await page.getByText('Ten films for the weekend').first().click(); await page.locator('.rmx-tools').getByText('Unsubscribe').waitFor(); if (await page.locator('.rmx-warn').count()) throw new Error('a list was called dangerous') })
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500)
    await step('5b-mail-again', async () => { await foot('foot-mail').click(); await page.locator('.rmx-accl').getByText('Studio').first().waitFor({ timeout: 5000 }); if (await page.locator('.rmx').getByText('Add Account').count()) throw new Error('Add Account shows although there are accounts') })
  }
  await ctx.close(); s.close()
  console.log(`${label}: walked`)
}

await Promise.all(['light', 'dark'].flatMap((mode) => [road(DIR, `roarmail-${mode}`, mode), ...(LIKE ? [road(LIKE, `roarme-${mode}`, mode, true)] : [])]))

if (LIKE && SHOTS) {
  const page = await browser.newPage()
  for (const mode of ['light', 'dark']) for (const n of ['1-mailboxes', '2-folders', '3-inbox', '4-mail', '5-back-home', '6-new-message']) {
    const [a, b] = ['roarmail', 'roarme'].map((w) => `${SHOTS}/${w}-${mode}-${n}.png`)
    if (!fs.existsSync(a) || !fs.existsSync(b)) continue
    const d = await page.evaluate(async ([x, y]) => {
      const px = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [g.getImageData(0, 0, c.width, c.height - 200).data, c.width, c.height - 200] }
      const [p, w, h] = await px(x), [q] = await px(y); let bad = 0
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) bad++
      return (100 * bad) / (w * h)
    }, [a, b].map((f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`))
    console.log(`${mode} ${n}: ${d.toFixed(3)}% of the picture differs`)
  }
}
await browser.close()
if (fails.length) { console.error('\nMAIL WALK FAILED\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1) }
console.log('mail walk passed')
