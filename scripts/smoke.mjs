// The smoke test (Alex, 27 Nov: "check before every change that nothing breaks"): it opens the built app in
// Chromium, signed in as a made-up person with made-up chats (every Supabase call is answered here, nothing reaches
// the real project), and walks the main road on a phone and on a computer: the chat list, a chat, Contacts and a
// contact's long press, Calls, Settings and Appearance. Any error on the page, a white screen or a missing piece stops
// the build, so the change never goes online.
//   node scripts/smoke.mjs [dir=dist]          (the folder vite built)
import http from 'http'
import fs from 'fs'
import path from 'path'
import { chromium } from 'playwright'

const DIR = path.resolve(process.argv[2] || 'dist')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (p.endsWith('/')) p += 'index.html'
  const f = path.join(DIR, p)
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('') }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const BASE = `http://127.0.0.1:${server.address().port}/`

// a made-up account and its world
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const me = '11111111-1111-4111-8111-111111111111', u2 = '22222222-2222-4222-8222-222222222222', u3 = '33333333-3333-4333-8333-333333333333'
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: me, role: 'authenticated', aal: 'aal1', exp: 4102444800, email: 'smoke@example.com' })}.sig`
const user = { id: me, aud: 'authenticated', role: 'authenticated', email: 'smoke@example.com', app_metadata: {}, user_metadata: {}, factors: [] }
const session = { access_token: jwt, refresh_token: 'r', expires_in: 999999, expires_at: 4102444800, token_type: 'bearer', user }
const ago = (m) => new Date(Date.now() - m * 6e4).toISOString()
const people = [[me, 'nina', 'Nina Rossi'], [u2, 'sofia', 'Sofia Andreou'], [u3, 'leo', 'Leo Martin']]
  .map(([id, username, display_name], i) => ({ id, username, display_name, avatar_url: '', privacy: {}, last_seen: ago(i * 7) }))
const R1 = 'aaaaaaaa-0000-4000-8000-000000000001', R2 = 'aaaaaaaa-0000-4000-8000-000000000002'
const rooms = [
  { room_id: R1, kind: 'group', title: 'Camera Dept', role: 'admin', avatar_url: '', members: [me, u2, u3], unread: 1, last_body: 'Batteries charged', last_kind: 'text', last_user: u3, last_message_at: ago(5) },
  { room_id: R2, kind: 'direct', title: '', role: 'member', avatar_url: '', members: [me, u2], unread: 0, last_body: 'Bring the 85mm', last_kind: 'text', last_user: u2, last_message_at: ago(50) },
]
const msg = (id, room, by, min, body) => ({ id, room_id: room, user_id: by, kind: 'text', body, created_at: ago(min) })
const msgs = [msg('m1', R1, u3, 30, 'Lens test went well.'), msg('m2', R1, me, 20, 'Perfect, keep it for the close-ups.'), msg('m3', R1, u3, 5, 'Batteries charged'), msg('m6', R2, me, 53, 'Coffee at nine'), msg('m5', R2, me, 52, 'Then the market'), msg('m4', R2, u2, 50, 'Bring the 85mm')]
// a second of silence as a WAV, given a name, an artist and a cover in the chat: saved, it has them inside
const song = Buffer.alloc(44 + 16000); song.write('RIFF', 0); song.writeUInt32LE(16036, 4); song.write('WAVEfmt ', 8); song.writeUInt32LE(16, 16); song.writeUInt16LE(1, 20); song.writeUInt16LE(1, 22); song.writeUInt32LE(8000, 24); song.writeUInt32LE(16000, 28); song.writeUInt16LE(2, 32); song.writeUInt16LE(16, 34); song.write('data', 36); song.writeUInt32LE(16000, 40)
const cover = Buffer.from('/9j/smoke-cover')
msgs.push({ ...msg('m7', R2, u2, 70, ''), kind: 'file', file: { path: `${R2}/take.wav`, name: 'take_final.wav', type: 'audio/wav', size: song.length } })
const songRow = { room_id: R2, path: `${R2}/take.wav`, title: 'Maya (Ξανά & Ξανά)', artist: 'Αλέξης', cover: 'https://x.supabase.co/storage/v1/object/public/roar-avatars/cover.jpg' }
const calls = [{ id: 'c1', caller: u2, callee: me, video: false, status: 'missed', started_at: ago(30), room_id: R2 }]

const fails = []
const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } } : {})

async function road(label, { w, h, phone }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!phone, isMobile: !!phone })
  await ctx.addInitScript(([s]) => { localStorage.setItem('roarme-auth-2', s); localStorage.setItem('roarme-prefs', JSON.stringify({ mode: 'light' })) }, [JSON.stringify(session)])
  await ctx.route(/supabase\.co/, (route) => {
    const req = route.request(), u = decodeURIComponent(req.url()), one = (req.headers().accept || '').includes('vnd.pgrst.object')
    if (u.includes('/auth/v1/user')) return route.fulfill({ json: user })
    if (u.includes('/auth/v1/')) return route.fulfill({ json: {} })
    if (u.includes('/realtime/')) return route.abort()
    if (u.includes('/rpc/roar_list')) return route.fulfill({ json: { rooms: rooms, pins: [], roles: [], mentions: [], seen: [], paused: [], drafts: [] } })
    if (u.includes('/rpc/roar_link_make')) return route.fulfill({ json: { code: 'aB3dE5gH7jK9', until: null, approve: false, joined: 2, ends_at: null, waits: [{ id: u3, name: 'Giorgos', guest: true }] } })
    if (u.includes('/rpc/') || u.includes('/functions/')) return route.fulfill({ contentType: 'application/json', body: 'null' })
    if (u.includes('/object/sign/') && req.method() === 'POST') { const l = (req.postDataJSON()?.paths || []).map((x) => ({ path: x, signedURL: `/object/sign/roar-files/${x}?token=t`, error: null })); return route.fulfill({ json: l.length ? l : { signedURL: `/object/sign/roar-files/${R2}/take.wav?token=t` } }) }
    if (u.includes('take.wav') && u.includes('/storage/')) return route.fulfill({ contentType: 'audio/wav', body: song })
    if (u.includes('cover.jpg')) return route.fulfill({ contentType: 'image/jpeg', body: cover })
    if (u.includes('roar_song_meta')) return route.fulfill({ json: one ? songRow : [songRow] })
    if (u.includes('/storage/')) return route.fulfill({ status: 404, body: '' })
    if (u.includes('roar_calls')) return route.fulfill({ json: calls })
    if (u.includes('roar_messages')) { const id = (u.match(/room_id=eq\.([\w-]+)/) || [])[1]; const l = msgs.filter((x) => !id || x.room_id === id); return route.fulfill({ json: one ? (l[0] || null) : l }) }
    if (u.includes('roar_people')) { const l = people.filter((x) => u.includes(x.id)); return route.fulfill({ json: one ? (l[0] || people[0]) : (l.length ? l : people) }) }
    if (u.includes('roar_profiles') && one) return route.fulfill({ json: { id: me, username: 'nina', display_name: 'Nina Rossi', privacy: {} } })
    return route.fulfill({ json: one ? null : [] })
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => fails.push(`${label}: page error: ${e.message}`))
  const step = async (name, fn) => {
    try { await fn(); if (await page.locator('.root-fail').count()) throw new Error('the app fell over: Something went wrong') } catch (e) { fails.push(`${label}: ${name}: ${String(e.message || e).split('\n')[0]}`) }
  }
  const gotIt = async () => { const b = page.getByRole('button', { name: 'Got It' }); if (await b.count()) await b.first().click().catch(() => {}) }
  const foot = (cls) => page.locator(`.foot .${cls}, nav .${cls}`).first()
  const hold = async (loc) => {
    const box = await loc.boundingBox(); if (!box) throw new Error('nothing to hold')
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    if (phone) {
      const cdp = await ctx.newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await page.waitForTimeout(700)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } else await page.mouse.click(x, y, { button: 'right' })
    await page.waitForTimeout(500)
  }

  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForTimeout(3500)
  // What's New comes about 3.5 seconds after the start, later on a slow machine: wait for it, or it opens over the steps below
  await page.getByRole('button', { name: 'Got It' }).first().waitFor({ timeout: 15000 }).catch(() => {})
  await gotIt()
  await step('the app starts', async () => {
    const txt = await page.evaluate(() => document.getElementById('root')?.innerText.trim().length || 0)
    if (txt < 20) throw new Error('white screen')
  })
  await step('the chat list', () => page.locator('.rooms .room').first().waitFor({ timeout: 8000 }))
  await step('a chat opens', async () => {
    await page.locator('.rooms .room', { hasText: 'Camera Dept' }).first().click()
    await page.locator('.room-view').first().waitFor({ timeout: 8000 })
    await page.locator('.msg', { hasText: 'Batteries charged' }).first().waitFor({ timeout: 8000 })
    { const d = page.locator('.day.dl .dl-hit').first(); await d.waitFor({ timeout: 5000 }); await d.click(); await page.locator('.day.dl.show').first().waitFor({ timeout: 3000 }); await page.waitForTimeout(300); await d.click(); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    await page.locator('.room-view textarea').first().waitFor({ timeout: 5000 })
  })
  await step('the group\'s Invite Link opens, with its QR and who waits', async () => {
    await page.evaluate((id) => window.dispatchEvent(new CustomEvent('roarme-link-win', { detail: id })), R1)
    await page.locator('.jg-win .inv-qr path').waitFor({ timeout: 8000 })
    await page.locator('.jg-win .jg-who', { hasText: 'Giorgos' }).waitFor({ timeout: 3000 })
    await page.locator('.modal-head .round').first().click()
    await page.locator('.jg-win').waitFor({ state: 'detached', timeout: 3000 })
  })
  await step('the microphone turns to the camera, then to the dynamite of a Roary', async () => {
    const b = page.locator('.room-view .rec-btn').first()
    for (let i = 0; i < 2; i++) { await b.click(); await page.waitForTimeout(400) }
    await b.locator('.ry-stick').waitFor({ timeout: 3000 })
    await b.click(); await page.waitForTimeout(400)
    if (await b.locator('.ry-stick').count()) throw new Error('the dynamite does not go back to the microphone')
  })
  if (!phone) await step('the mouse over a button brings our own frame, and the computer\'s stays away', async () => {
    const tip = page.locator('.rtip.on'), b = page.locator('.compose-transfer')
    await b.hover(); await tip.waitFor({ timeout: 3000 })
    if ((await tip.innerText()).trim() !== 'RoarTransfer' || await b.getAttribute('title')) throw new Error('the frame of RoarTransfer is not right')
    await page.locator('.room-view .rec-btn').first().hover(); await page.locator('.rtip.on', { hasText: 'Tap for video' }).waitFor({ timeout: 3000 })
    await page.mouse.move(700, 400); await page.waitForTimeout(300)
    if (await tip.count() || (await b.getAttribute('title')) !== 'RoarTransfer') throw new Error('the frame does not leave, or the title does not come back')
  })
  await step('the face opens emoji and ours, and one of ours is drawn in the writing box', async () => {
    if (phone) { await page.locator('.cmt-one').click(); await page.waitForTimeout(400) }
    await page.locator('.cmt-row button').first().click()
    await page.locator('.emo-g button').first().waitFor()
    await page.locator('.gfx-seg button').nth(0).click(); await page.locator('.emo-r button').first().click()
    await page.locator('.compose-box .rme-in img').waitFor()
    await page.locator('.compose-box textarea').click(); await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.waitForTimeout(200)
    if (await page.locator('.compose-box textarea').inputValue()) throw new Error('one Backspace does not take one of ours whole')
  })
  await step('an ordinary emoji brings up ours in a row, and the one tapped takes its place', async () => {
    const box = page.locator('.compose-box textarea'), row = page.locator('.esg button')
    await box.click(); await page.keyboard.insertText('Ok 👍🏽'); await row.nth(9).waitFor({ state: 'attached', timeout: 4000 })
    await page.keyboard.insertText(' '); await page.waitForTimeout(200); if (await row.count()) throw new Error('the row stays while one writes on')
    await page.keyboard.press('Backspace'); await row.nth(2).click(); await page.keyboard.insertText('!'); await page.waitForTimeout(200)
    if ((await box.inputValue()) !== 'Ok 👍\u2061!' || await row.count()) throw new Error(`the box has ${JSON.stringify(await box.inputValue())}`)
    const has = async (want, what) => { await page.waitForTimeout(200); const v = await box.inputValue(); if (v !== want) throw new Error(`${what}: ${JSON.stringify(v)}`) }
    await box.fill(''); await page.keyboard.insertText('😂😂 🍕 😁 😂'); await row.nth(2).click()
    await has('😂\u2061😂\u2061 🍕 😁 😂\u2061', 'one of ours does not take the others with it')
    await page.keyboard.insertText('🔥'); await page.keyboard.insertText('a')
    await has('😂\u2061😂\u2061 🍕 😁 😂\u2061🔥\u2061a', 'the next one does not come in the same pack')
    await box.fill(''); await page.keyboard.insertText('😂'); await has('😂', 'with all of them deleted the ordinary one is not back')
    await box.fill('')
  })
  if (!phone) await step('a song saved carries the name, the artist and the cover it was given', async () => {
    await page.locator('.rooms .room', { hasText: 'Sofia' }).first().click()
    const tile = page.locator('.music', { hasText: 'Maya' }).first(); await tile.waitFor({ timeout: 8000 })
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), tile.locator('button[aria-label="Save"]').click()])
    const got = fs.readFileSync(await d.path())
    if (process.env.SMOKE_SONG) fs.copyFileSync(await d.path(), path.join(process.env.SMOKE_SONG, d.suggestedFilename()))
    if (!/^Maya .*\.wav$/.test(d.suggestedFilename())) throw new Error(`saved as ${d.suggestedFilename()}`)
    if (!got.includes(Buffer.from(songRow.title, 'utf16le')) || !got.includes(Buffer.from(songRow.artist, 'utf16le')) || !got.includes(cover) || !got.includes(song.subarray(36))) throw new Error('the file does not carry them, or its sound changed')
    await page.locator('.rooms .room', { hasText: 'Camera Dept' }).first().click(); await page.locator('.msg', { hasText: 'Batteries charged' }).first().waitFor({ timeout: 8000 })
  })
  await step('Schedule Message: the sentence takes a day, a time and a repeat', async () => {
    const box = page.locator('.room-view textarea').first()
    await box.fill('See you on set'); await page.waitForTimeout(300)
    await page.locator('.room-view .send').first().dispatchEvent('contextmenu')
    await page.locator('.send-menu button', { hasText: 'Schedule Message' }).click({ timeout: 4000 })
    const piece = (n) => page.locator('.sayw-line button').nth(n)
    if (phone) for (const n of '2130') await page.locator('.sayw-keys button', { hasText: new RegExp(`^${n}$`) }).click({ timeout: 3000 })
    else await page.keyboard.type('2130')
    if ((await piece(1).innerText()) !== '21:30') throw new Error('the time typed is not taken')
    await piece(0).click(); await page.locator('.sayw-cal .round').nth(1).click(); await page.locator('.sayw-days button').nth(14).click({ timeout: 3000 })
    await piece(2).click(); await page.locator('.sayw-reps button', { hasText: /^Weekly$/ }).click({ timeout: 3000 })
    const go = await page.locator('.smsg-go').innerText()
    if (!/15 .* at 21:30/.test(go) || !(await page.locator('.smsg-go').isEnabled())) throw new Error(`the button says ${go}`)
    await page.locator('.modal-head .round').click(); await page.waitForTimeout(500); await box.fill('')
  })
  await step('Encrypted Chat: the lock opens its window, the X closes it', async () => {
    if (phone) { await page.locator('.cmt-one').click(); await page.waitForTimeout(400) }
    await page.locator('.cmt-row button').last().click()
    await page.locator('.sealw-facts li').nth(2).waitFor({ timeout: 4000 })
    await page.locator('.modal-head .round').click(); await page.waitForTimeout(500)
    if (await page.locator('.sealw').count()) throw new Error('the window does not close')
  })
  if (phone) await step('a slide answers: another\'s message to the right, mine to the left; from the edge it goes back', async () => {
    const cdp = await ctx.newCDPSession(page)
    const slide = async (x0, x1, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] })
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y }] }); await page.waitForTimeout(16) }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500)
    }
    const mid = async (t) => { const b = await page.locator('.msg .bubble', { hasText: t }).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
    const answers = async () => (await page.locator('.room-view .compose-ref-x').count()) > 0
    const his = await mid('Lens test'), mine = await mid('Perfect, keep')
    await slide(his.x, his.x - 100, his.y); if (await answers()) throw new Error('another\'s message answered with a slide to the left')
    await slide(his.x, his.x + 100, his.y); if (!(await answers())) throw new Error('another\'s message does not answer with a slide to the right')
    await page.locator('.room-view .compose-ref-x').first().click(); await page.waitForTimeout(400)
    await slide(mine.x, mine.x - 100, mine.y); if (!(await answers())) throw new Error('my message does not answer with a slide to the left')
    await page.locator('.room-view .compose-ref-x').first().click(); await page.waitForTimeout(400)
    await slide(8, 200, his.y); await page.waitForTimeout(400)
    if (await page.locator('.room-view [data-back]').first().isVisible().catch(() => false)) throw new Error('a slide from the left edge does not go back')
    await page.locator('.rooms .room', { hasText: 'Camera Dept' }).first().click(); await page.waitForTimeout(800)
  })
  if (phone) await step('back to the list', async () => { await page.locator('.room-view [data-back]').first().click(); await page.waitForTimeout(600) })
  await step('Reorder: my last messages tremble, one is dragged over the other, a tap elsewhere settles them', async () => {
    await page.locator('.rooms .room', { hasText: 'Sofia Andreou' }).first().click()
    const low = page.locator('.msg.mine', { hasText: 'Then the market' }), high = page.locator('.msg.mine', { hasText: 'Coffee at nine' })
    await low.waitFor({ timeout: 8000 }); await page.waitForTimeout(700)
    await hold(low.locator('.bubble')); await page.getByText('Reorder', { exact: true }).click(); await page.waitForTimeout(500)
    if ((await page.locator('.rdr-can').count()) !== 2) throw new Error('my two messages do not tremble')
    const a = await low.boundingBox(), b = await high.boundingBox(), box = await low.locator('.bubble').boundingBox(), x = box.x + box.width / 2, y = a.y + a.height / 2, to = b.y + b.height / 2
    if (phone) {
      const cdp = await ctx.newCDPSession(page), t = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === null ? [] : [{ x, y: at }] })
      await t('touchStart', y); for (let i = 1; i <= 6; i++) { await t('touchMove', y + ((to - y) * i) / 6); await page.waitForTimeout(20) } await t('touchEnd', null)
    } else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, to, { steps: 6 }); await page.mouse.up() }
    await page.waitForTimeout(600)
    if ((await low.boundingBox()).y >= (await high.boundingBox()).y) throw new Error('the message did not change place')
    if (!(await low.locator('.rdr-mark').count())) throw new Error('it does not say reordered')
    const sc = await page.locator('.room-view .scroll').boundingBox()
    if (phone) await page.touchscreen.tap(sc.x + 40, sc.y + sc.height - 60); else await page.mouse.click(sc.x + 40, sc.y + sc.height - 60)
    await page.waitForTimeout(500)
    if (await page.locator('.rdr-can').count()) throw new Error('a tap elsewhere does not settle them')
    if ((await low.boundingBox()).y >= (await high.boundingBox()).y) throw new Error('it did not stay where it was put')
    if (phone) { await page.locator('.room-view [data-back]').first().click(); await page.waitForTimeout(600) }
  })
  await step('the search: a page of its own, what it opens is in Recent, Clear empties it, the X closes it', async () => {
    const box = page.locator('.side .search-wrap input'), back = async () => { if (phone) { await page.locator('.room-view [data-back]').first().click(); await page.waitForTimeout(600) } }
    await page.keyboard.press('Control+k'); await page.waitForTimeout(500)
    if (await page.locator('.side .foot').isVisible() || await page.locator('.rooms-area .tabs').first().isVisible()) throw new Error('the bar at the foot or the folders stay over the search')
    if ((await page.locator('.lsr-fil button').count()) !== 4) throw new Error('the filters are not four')
    await box.fill('Sofia'); await page.waitForTimeout(500)
    await page.locator('.lsr-page .room', { hasText: 'Sofia Andreou' }).first().click(); await page.waitForTimeout(700); await back()
    await page.locator('.lsr-x').click(); await page.waitForTimeout(200)
    if (await box.inputValue()) throw new Error('the X did not empty the box')
    if (!(await page.locator('.lsr-row', { hasText: 'Sofia Andreou' }).count())) throw new Error('the chat opened from the search is not in Recent')
    for (const f of ['Media', 'Files', 'Links', 'Chats']) { await page.locator('.lsr-fil button', { hasText: f }).click(); await page.waitForTimeout(250) }
    await page.locator('.lsr-head button').click(); await page.waitForTimeout(200)
    if (await page.locator('.lsr-row').count()) throw new Error('Clear left something in Recent')
    await page.locator('.lsr-x').click(); await page.waitForTimeout(500)
    if (!(await page.locator('.side .foot').isVisible()) || await page.locator('.lsr-page').count()) throw new Error('the X did not close the search')
  })
  if (phone) await step('a slide in the middle turns the folder, from the edge it opens the chat\'s buttons', async () => {
    const box = await page.locator('.rooms .room').first().boundingBox(), y = box.y + box.height / 2
    const cdp = await ctx.newCDPSession(page)
    const slide = async (x0, x1) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] })
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y }] }); await page.waitForTimeout(16) }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500)
    }
    await slide(w * 0.5, w * 0.5 - 120)
    if (await page.locator('.rooms .room.slid').count()) throw new Error('a slide from the middle opened the buttons')
    await slide(w - 20, w - 140)
    if (!(await page.locator('.rooms .room.slid').count())) throw new Error('a slide from the right edge did not open the buttons')
    await page.mouse.click(w / 2, 20).catch(() => {}); await page.waitForTimeout(400)
  })
  await step('Contacts', async () => {
    await foot('foot-contacts').click(); await page.waitForTimeout(800)
    const row = page.locator('.contacts-list .contact').first()
    await row.waitFor({ timeout: 8000 })
    await hold(row)
    if (!(await page.locator('.contacts-list .call-cap.hold').count())) throw new Error('the long press shows no buttons')
    await page.mouse.click(5, h - 140); await page.waitForTimeout(500)
  })
  await step('Calls', async () => {
    await foot('foot-calls').click(); await page.waitForTimeout(800)
    await page.locator('.calls-list .call-row').first().waitFor({ timeout: 8000 })
  })
  await step('Settings', async () => {
    await foot('foot-settings').click(); await page.waitForTimeout(1000)
    // the search in Settings finds a setting and opens its page with the row lit
    await page.locator('.set-search input').fill('battery'); await page.waitForTimeout(300)
    await page.locator('.set-found .set-row').first().click(); await page.waitForTimeout(1200)
    if (!(await page.locator('.set-hit').count())) throw new Error('the search did not lead to its setting')
    if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/${label}-search.png` })
    if (w < 761) await page.locator('.set-head [data-back]').first().click(); await page.waitForTimeout(600)
    await page.getByText('Appearance', { exact: true }).first().click()
    await page.waitForTimeout(1200)
    if (!(await page.getByText('Message Text Size').count())) throw new Error('Appearance did not open')
  })
  await step('Status: the face opens the emoji, the words beside it the keyboard', async () => {
    if (phone) { await page.locator('.set-head [data-back]').first().click(); await page.waitForTimeout(600) }
    await page.locator('.st-open').first().click()
    await page.locator('.sn-em').click()
    await page.locator('.gfx .gfx-seg button', { hasText: 'RoarMoji' }).click()
    await page.locator('.gfx .emo-r button').nth(2).click()
    await page.locator('.sn-em .rme').waitFor({ timeout: 3000 })
    await page.locator('.gfx').waitFor({ state: 'detached', timeout: 3000 })
    await page.locator('.sn-tx input').click()
    if (!(await page.evaluate(() => document.activeElement.matches('.sn-tx input')))) throw new Error('the words do not take the keyboard')
    await page.locator('.modal-head .round').first().click()
    await page.locator('.sn').waitFor({ state: 'detached', timeout: 3000 })
    if (phone) { await page.locator('.set-menu .set-nav', { hasText: 'Appearance' }).first().click(); await page.waitForTimeout(700) }
  })
  // the doors of the menu open their pages, and the ones that stand inside a page lead back to it (27 Dec 2026)
  await step('The doors of Settings', async () => {
    const back = async () => { await page.locator('.set-page .set-head [data-back]').first().click(); await page.waitForTimeout(600) }
    const open = async (where, name, has) => {
      await page.locator(`${where} .set-nav`).filter({ hasText: name }).first().click(); await page.waitForTimeout(700)
      if (!(await page.locator('.set-body').getByText(has).count())) throw new Error(`${name} did not open with ${has}`)
    }
    for (const [name, has, kid, kidHas] of [['Account', 'Delete My Account', 'Devices', 'Active devices'], ['General', 'Reset All Settings', 'Language', 'Interface language'], ['Notifications and Sounds', 'Message Sound'], ['Privacy and Security', 'Passcode Lock'],
      ['Chats', 'Large Emoji', 'Chat Folders', 'Add a Custom Folder'], ['Calls', 'Microphone'], ['Data and Storage', 'Compress Photos', 'AllMedia'], ['Appearance', 'Message Text Size', 'Wallpaper', 'Wallpaper Strength']]) {
      if (w < 761) await back()
      await open('.set-menu', name, has)
      if (kidHas) { await open('.set-body', kid, kidHas); await back(); if (!(await page.locator('.set-body').getByText(has).count())) throw new Error(`Back from ${kid} did not return to ${name}`) }
      else if (kid && !(await page.locator('.set-body .set-nav').filter({ hasText: kid }).count())) throw new Error(`${kid} is not in ${name}`)
    }
  })
  await step('Toys: B&W goes on, Off brings the colour back', async () => {
    const toy = (n) => page.locator('.toy-pick button').nth(n), look = () => page.evaluate(() => { const p = JSON.parse(localStorage.getItem('roarme-prefs')); return [document.documentElement.dataset.bw || '', p.accent, p.background, p.toy].join('|') })
    await toy(1).click(); await page.waitForTimeout(600)
    if (!(await look()).startsWith('1|h-bw|white|')) throw new Error(`B&W did not go on: ${await look()}`)
    if (process.env.SMOKE_SHOTS) { await toy(1).scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/${label}-toys.png` }) }
    await toy(2).click(); await page.waitForTimeout(600)
    if ((await look()).startsWith('1|')) throw new Error('Claws kept B&W on')
    await toy(1).click(); await page.waitForTimeout(300); await toy(0).click(); await page.waitForTimeout(600)
    if ((await look()) !== '|h-roar|halo-sky|') throw new Error(`Off did not bring the look back: ${await look()}`) // the look RoarMe starts with
  })
  await step('Media from Settings, and Back out of it', async () => {
    if (w < 761) { await page.locator('.set-head [data-back]').first().click(); await page.waitForTimeout(600) }
    await page.locator('.set-menu').getByText('Data and Storage', { exact: true }).first().click(); await page.waitForTimeout(700)
    await page.locator('.set-body').getByText('AllMedia', { exact: true }).first().click()
    await page.locator('.lib-top').waitFor({ timeout: 5000 }); await page.waitForTimeout(400)
    if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/${label}-media.png` })
    await page.locator('.lib-top .lib-back').click({ timeout: 3000 })
    await page.locator('.set-body').getByText('Compress Photos').waitFor({ timeout: 3000 }) // back on Data and Storage
    if (w < 761) { await page.locator('.set-page .set-head [data-back]').first().click(); await page.waitForTimeout(600) }
    await page.locator('.set-menu').waitFor({ timeout: 3000 })
  })
  if (phone) await step('One-Hand Mode: the bars come down, the picture opens its menu, Off puts them back', async () => {
    const hand = (v) => page.evaluate((x) => { localStorage.setItem('roarme-prefs', JSON.stringify({ ...JSON.parse(localStorage.getItem('roarme-prefs')), oneHand: x })); window.dispatchEvent(new Event('roarme-prefs')) }, v)
    const at = async (l) => { const b = await l.first().boundingBox(); if (!b) throw new Error('a bar is not there'); return b }
    await hand('right'); await foot('foot-main').click(); await page.waitForTimeout(700)
    const tabs = await at(page.locator('.side .tabs')), find = await at(page.locator('.ohm-find')), bar = await at(page.locator('.side .foot'))
    if (!(tabs.y > h / 2 && tabs.y < find.y && find.y < bar.y)) throw new Error('the lists\' bars are not in their order at the foot')
    await page.locator('.rooms .room', { hasText: 'Camera Dept' }).first().click(); await page.waitForTimeout(900)
    const head = await at(page.locator('.room-head')), box = await at(page.locator('.compose-wrap')), back = await at(page.locator('.room-head > .back'))
    if (!(head.y > h / 2 && head.y < box.y && back.x > w / 2)) throw new Error('the chat\'s head is not over the writing box')
    await page.locator('.head-ava').click(); await page.locator('.ohm-menu button').last().waitFor({ timeout: 3000 })
    await page.locator('.room-head .scrim').click({ position: { x: 200, y: 100 } }); await page.locator('.room-head > .back').click(); await page.waitForTimeout(600)
    await hand(''); await page.waitForTimeout(500)
    if ((await at(page.locator('.side .tabs'))).y > h / 2 || await page.locator('.ohm-find').count()) throw new Error('Off does not put them back')
  })
  await step('the passcode lock: a wrong code says so, a reload does not open it, the right one does', async () => {
    await page.evaluate(async () => {
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ab:135790')))].map((b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem('roarme-lock', JSON.stringify({ salt: 'ab', hash, after: 5, len: 6 }))
      window.dispatchEvent(new Event('roarme-lock-now'))
    })
    const type = async (c) => { for (const d of c) await page.locator('.lkn-n', { hasText: d }).click({ timeout: 3000 }) }
    await type('111111'); await page.waitForTimeout(700)
    if (!/Wrong passcode/.test(await page.locator('.lkn-say').innerText())) throw new Error('a wrong code says nothing')
    if ((await page.locator('.lkn-dots i').count()) !== 6) throw new Error('the dots are not as many as the digits')
    await page.reload(); await page.waitForTimeout(2000)
    if (!(await page.locator('.lkn').count())) throw new Error('a reload opened the lock')
    await type('135790'); await page.waitForTimeout(1500)
    if (await page.locator('.lkn').count()) throw new Error('the right code does not open it')
    await page.evaluate(() => { localStorage.removeItem('roarme-lock'); window.dispatchEvent(new Event('roarme-lock')) })
  })
  await step('nothing is wider than the screen', async () => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 2) throw new Error(`the page is ${wide}px wider than the screen`)
  })
  await step('another account comes with its own look from the first frame, and the last one\'s steps aside', async () => {
    await page.evaluate(([mine, other]) => {
      const L = localStorage
      L.setItem(`roarme-acct-${mine}:roarme-prefs`, JSON.stringify({ ...JSON.parse(L.getItem('roarme-prefs')), mode: 'dark', accent: 'h-forest' }))
      L.setItem('roarme-draft-other', 'theirs'); L.setItem('roarme-local-owner', other)
    }, [me, u2])
    await page.reload({ waitUntil: 'commit' })
    await page.waitForFunction(() => document.querySelector('.splash'), null, { polling: 'raf' })
    if (await page.evaluate(() => document.documentElement.dataset.splash)) throw new Error('the first page is in the other account\'s light')
    await page.waitForFunction(() => document.documentElement.dataset.mode && !document.querySelector('.splash'), null, { timeout: 8000 })
    const got = await page.evaluate((other) => [document.documentElement.dataset.mode, document.documentElement.style.getPropertyValue('--halo-l'), localStorage.getItem(`roarme-acct-${other}:roarme-draft-other`), localStorage.getItem('roarme-draft-other')].join(' ').trim(), u2)
    if (got !== 'dark #1F9D61 theirs') throw new Error(`the look is ${got}`)
  })
  await ctx.close()
  console.log(`${label}: walked`)
}

await road('phone', { w: 390, h: 844, phone: true })
await road('computer', { w: 1280, h: 820 })
await browser.close()
server.close()

if (fails.length) {
  console.error('\nSMOKE TEST FAILED\n' + fails.map((f) => ' - ' + f).join('\n'))
  process.exit(1)
}
console.log('smoke test passed')
