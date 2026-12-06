// A real call test (Alex, 6 Dec 2026: "can't you check that it works properly?"). Three browsers sign in to three
// throwaway test accounts (rmtest_call_a / b / c, made for this test and deleted after it) and call each other through
// the real RoarMe: Supabase, Realtime and LiveKit, with a fake microphone that plays a tone. It checks that a call
// connects and the sound arrives, that Mute silences it, that Add Person moves the call into a group call and invites
// the third person, and that an incoming call's Message and Remind Me write what they should.
// The password is made here and never shown: only its bcrypt hash is printed, which is set on the accounts by hand.
//   node scripts/call-test.mjs dist
import http from 'http'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { chromium } from 'playwright'
import bcrypt from 'bcryptjs'

const DIR = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'dist')
const URL0 = 'https://bzmjhbnwhdwmncxkqkdl.supabase.co'
const KEY = 'sb_publishable_7mQ3e0NH5lCmdoIKx2-FUA_EgCoXx9X'
const IDS = { a: 'c4152578-2d9f-4d25-90b9-999c1ec6444d', b: 'e2c69558-7213-4099-b146-59caa9ab5ffe', c: '24e7e111-ba45-40d9-8a07-51ef78f5adf9' }
const OUT = 'call-test-shots'
fs.mkdirSync(OUT, { recursive: true })
const results = []
const ok = (name, pass, note = '') => { results.push({ name, pass, note }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? `  (${note})` : ''}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---- the password: made here, only its hash goes out ----
// node scripts/call-test.mjs --hash makes it (kept in $RUNNER_TEMP/pw) and shows only its hash, as a notice that can be
// read while the test waits; the test itself reads the file
const PWF = path.join(process.env.RUNNER_TEMP || '/tmp', 'pw')
if (process.argv.includes('--hash')) {
  const pw = 'T' + crypto.randomBytes(18).toString('base64url')
  fs.writeFileSync(PWF, pw, { mode: 0o600 })
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP || '/tmp', 'hash'), bcrypt.hashSync(pw, 10))
  process.exit(0)
}
const PW = fs.readFileSync(PWF, 'utf8')
const signIn = async (who) => {
  const r = await fetch(`${URL0}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email: `rmtest.${who}@roarme.invalid`, password: PW }) })
  return r.ok ? r.json() : null
}
let sess = null
for (let i = 0; i < 90 && !sess; i++) { sess = await signIn('a'); if (!sess) await sleep(10000) }
if (!sess) { console.log('The hash was never set: no sign-in.'); process.exit(1) }
const S = { a: sess, b: await signIn('b'), c: await signIn('c') }
console.log('Signed in as the three test accounts.')

const rest = async (who, p, opt = {}) => {
  const r = await fetch(`${URL0}/rest/v1/${p}`, { ...opt, headers: { apikey: KEY, Authorization: `Bearer ${S[who].access_token}`, 'content-type': 'application/json', ...(opt.headers || {}) } })
  const t = await r.text()
  try { return JSON.parse(t) } catch { return t }
}
const rpc = (who, f, body) => rest(who, `rpc/${f}`, { method: 'POST', body: JSON.stringify(body) })
const roomAB = await rpc('a', 'roar_open_direct', { other: IDS.b })
const roomAC = await rpc('a', 'roar_open_direct', { other: IDS.c })
await rest('a', 'roar_messages', { method: 'POST', body: JSON.stringify({ room_id: roomAB, user_id: IDS.a, kind: 'text', body: 'hi' }) })
await rest('a', 'roar_messages', { method: 'POST', body: JSON.stringify({ room_id: roomAC, user_id: IDS.a, kind: 'text', body: 'hi' }) })
console.log('Chats:', roomAB, roomAC)

// ---- the app, served here ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (p.endsWith('/')) p += 'index.html'
  const f = path.join(DIR, p)
  if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('') }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${server.address().port}/`

// a tone for the fake microphone: 440 Hz, 20 s
const rate = 48000, secs = 20, n = rate * secs
const wav = Buffer.alloc(44 + n * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVE', 8); wav.write('fmt ', 12)
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / rate) * 12000), 44 + i * 2)
fs.writeFileSync('/tmp/tone.wav', wav)

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/tmp/tone.wav', '--autoplay-policy=no-user-gesture-required'] })
const errors = []
const open = async (who) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, permissions: ['microphone', 'camera'] })
  await ctx.addInitScript(([s]) => {
    localStorage.setItem('roarme-auth-2', s)
    localStorage.setItem('roarme-news-seen', '2099-01-01')
    // every peer connection is kept so the test can read how loud the sound that arrives is
    const P = window.RTCPeerConnection
    window.__pcs = []
    window.RTCPeerConnection = function (...a) { const pc = new P(...a); window.__pcs.push(pc); return pc }
    window.RTCPeerConnection.prototype = P.prototype
  }, [JSON.stringify(S[who])])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`))
  await page.goto(BASE)
  await page.waitForTimeout(6000)
  return page
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => {})
// how loud the sound arriving at this page has been over the last `ms`
const level = async (page, ms = 2500) => {
  const read = () => page.evaluate(async () => {
    let e = 0, d = 0
    for (const pc of window.__pcs || []) {
      if (pc.connectionState === 'closed') continue
      const st = await pc.getStats()
      st.forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') { e += r.totalAudioEnergy || 0; d += r.totalSamplesDuration || 0 } })
    }
    return { e, d }
  })
  const x = await read(); await page.waitForTimeout(ms); const y = await read()
  const dd = y.d - x.d
  return dd > 0 ? Math.sqrt((y.e - x.e) / dd) : 0
}
const click = async (page, sel, t = 15000) => { const l = page.locator(sel).first(); await l.waitFor({ state: 'visible', timeout: t }); await l.click(); }

const A = await open('a'), B = await open('b'), C = await open('c')
await shot(A, '01-a-start')

// A opens the chat with B and calls (voice)
const callFromChat = async (page, name) => {
  if (!(await page.locator('.head-ava').first().isVisible().catch(() => false))) {
    await click(page, `.room:has-text("${name}")`)
    await page.waitForTimeout(1500)
  }
  await click(page, '.head-ava')
  await page.waitForTimeout(400)
  await click(page, '.head-calls button[aria-label="Voice call"]')
}
const answer = async (page) => {
  // the incoming banner; a tap opens the full screen, where Answer is
  await click(page, '.cx-ban, .cx-two', 30000)
  await page.waitForTimeout(500)
  await click(page, '.cx-two button[aria-label="Answer"]')
}
const hangupAll = async () => {
  for (const p of [A, B, C]) {
    const end = p.locator('.cx-end button, .gc-btn.leave').first()
    if (await end.isVisible().catch(() => false)) await end.click().catch(() => {})
  }
  await sleep(3000)
}

try {
  // 1. a call connects and the sound arrives
  await callFromChat(A, 'Test B')
  await shot(A, '02-a-calling')
  await answer(B)
  await B.waitForTimeout(6000)
  await shot(A, '03-a-live'); await shot(B, '03-b-live')
  const live = await A.locator('.cx-sub').innerText().catch(() => '')
  ok('Call connects (time counting)', /^\d+:\d\d/.test(live.trim()), live)
  const row3 = await A.locator('.cx-row3 .cx-b small').allInnerTexts().catch(() => [])
  ok('Voice call buttons: one row of three and End under it', row3.length === 3 && (await A.locator('.cx-end').count()) === 1, row3.join(' | '))
  const heard = await level(B)
  ok('Sound from A arrives at B', heard > 0.01, `level ${heard.toFixed(3)}`)
  const heardBack = await level(A)
  ok('Sound from B arrives at A', heardBack > 0.01, `level ${heardBack.toFixed(3)}`)

  // 2. Mute silences A, unmute brings it back
  await click(A, '.cx-row3 button[aria-label="Mute"]')
  await A.waitForTimeout(1500)
  const muted = await level(B)
  ok('Mute: B hears silence', muted < 0.003, `level ${muted.toFixed(4)}`)
  await click(A, '.cx-row3 button[aria-label="Mute"]')
  await A.waitForTimeout(1500)
  const back = await level(B)
  ok('Unmute: B hears A again', back > 0.01, `level ${back.toFixed(3)}`)

  // 3. Add Person: A adds C; A and B move into a group call, C gets the invitation
  await click(A, '.cx-row3 button[aria-label="Add Person"]')
  await A.waitForTimeout(1000)
  await shot(A, '04-a-add-list')
  await click(A, '.rps-over .rps-chat:has-text("Test C")')
  await click(A, '.rps-over .rps-send')
  await A.waitForTimeout(8000)
  await shot(A, '05-a-group'); await shot(B, '05-b-group')
  ok('Add Person: A is in the group call', await A.locator('.gc-screen').count() > 0)
  ok('Add Person: B moved into the group call', await B.locator('.gc-screen').count() > 0)
  const inv = await rest('c', `roar_messages?room_id=eq.${roomAC}&select=file&order=created_at.desc&limit=3`)
  const gc = Array.isArray(inv) ? inv.find((m) => m.file?.groupcall) : null
  ok('Add Person: C got the call card in the chat with A', !!gc)
  if (gc) {
    // C joins from the card
    await C.evaluate((id) => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { id, video: false } })), gc.file.groupcall.id)
    await C.waitForTimeout(8000)
    await shot(C, '06-c-group')
    const tiles = await A.locator('.gc-tile').count()
    ok('Group call: three people in it', tiles >= 3, `${tiles} tiles on A`)
    const cHears = await level(C)
    ok('Group call: C hears the others', cHears > 0.01, `level ${cHears.toFixed(3)}`)
  }
  await hangupAll()
  for (const p of [A, B, C]) await p.goto(BASE)
  await sleep(6000)

  // 4. Message on an incoming call: B declines with a ready reply
  await callFromChat(A, 'Test B')
  await click(B, '.cx-ban', 30000)
  await B.waitForTimeout(600)
  await shot(B, '07-b-incoming')
  const pair = await B.locator('.cx-pair .cx-b small').allInnerTexts().catch(() => [])
  ok('Incoming call: Message and Remind Me', pair.join('|') === 'Message|Remind Me', pair.join(' | '))
  await click(B, '.cx-pair button[aria-label="Message"]')
  await B.waitForTimeout(500)
  await shot(B, '08-b-replies')
  await click(B, '.cx-pick button:has-text("I\'ll call you back.")')
  await sleep(4000)
  const msgs = await rest('a', `roar_messages?room_id=eq.${roomAB}&user_id=eq.${IDS.b}&select=body&order=created_at.desc&limit=1`)
  ok('Message: the reply reached the chat', Array.isArray(msgs) && msgs[0]?.body === "I'll call you back.", JSON.stringify(msgs?.[0] || msgs))
  ok('Message: A\'s call ended', await A.locator('.cx').count() === 0)
  await sleep(3000)

  // 5. Remind Me on an incoming call
  await callFromChat(A, 'Test B')
  await click(B, '.cx-ban', 30000)
  await B.waitForTimeout(600)
  await click(B, '.cx-pair button[aria-label="Remind Me"]')
  await B.waitForTimeout(500)
  await shot(B, '09-b-remind')
  await click(B, '.cx-pick button:has-text("In 1 hour")')
  await sleep(4000)
  const rem = await rest('b', `roar_reminders?room_id=eq.${roomAB}&select=remind_at,message_id`)
  const note = await rest('b', `roar_messages?room_id=eq.${roomAB}&only_for=eq.${IDS.b}&select=body`)
  const inHour = Array.isArray(rem) && rem.some((r) => Math.abs(Date.parse(r.remind_at) - Date.now() - 3600e3) < 5 * 60e3)
  ok('Remind Me: a reminder in about an hour', inHour, JSON.stringify(rem))
  ok('Remind Me: the note only B sees', Array.isArray(note) && note.some((m) => /Call back/.test(m.body)), JSON.stringify(note))
  const aSees = await rest('a', `roar_messages?room_id=eq.${roomAB}&only_for=eq.${IDS.b}&select=id`)
  ok('Remind Me: A does not see the note', Array.isArray(aSees) && aSees.length === 0)
} catch (e) {
  ok('The test ran to the end', false, e.message)
  for (const [n, p] of [['a', A], ['b', B], ['c', C]]) await shot(p, `zz-fail-${n}`)
}

ok('No errors on the pages', errors.length === 0, errors.slice(0, 5).join(' / '))
await browser.close(); server.close()
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length} of ${results.length} passed`)
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2))
process.exit(failed.length ? 1 : 0)
