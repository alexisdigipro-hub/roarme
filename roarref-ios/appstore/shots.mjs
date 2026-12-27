// RoarRef's App Store screenshots (27 Dec 2026), taken from the live page the app shows, signed in to a made-up account
// whose answers are given here, so nothing of anybody's is read or written. iPhone 6.9" (440 x 956 at 3x = 1320 x 2868) and
// iPad 13" held sideways (1376 x 1032 at 2x = 2752 x 2064). Run by .github/workflows/roarapps-appstore.yml; the pictures go to ./shots.
// BASE can point at another copy of the page (a local one for a test).
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'

const BASE = process.env.BASE || 'https://themadlions.com/roarref/'
const here = (p) => new URL(p, import.meta.url).pathname
const OUT = here('./shots/')
mkdirSync(OUT, { recursive: true })
const ID = '00000000-0000-4000-8000-000000000001'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 7200
const user = { id: ID, email: 'alex@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} }
const session = { access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: ID, exp, aal: 'aal1', session_id: 'x' })}.x`, refresh_token: 'r', expires_in: 7200, expires_at: exp, token_type: 'bearer', user }

const pic = { front: [494, 805], back: [494, 805], face: [488, 740] }
const photo = (k) => ({ path: `${ID}/s1/${k}.jpg`, w: pic[k][0], h: pic[k][1], s: 1, ox: 0, oy: 0 })
const S = (o) => ({ layout: 't3', ratio: '16:9', gap: 14, rad: 0, sheet: '#ffffff', fill: '#ededeb', labels: true, sizes: {}, covers: [], ...o })
const day = (n) => new Date(Date.now() - n * 864e5).toISOString()
const sheet = (id, name, data, photos, n) => ({ id, name, owner: ID, folder: null, deleted_at: null, thumb: `${ID}/${id}/thumb.jpg`, created_at: day(n + 3), updated_at: day(n), data: { S: S(data), photos: photos.map(photo) } })
const SHEETS = [
  sheet('s1', 'Marcus', {}, ['front', 'back', 'face'], 0),
  sheet('s2', 'Marcus, close', { layout: 's2' }, ['front', 'face'], 1),
  sheet('s3', 'Marcus, black sheet', { sheet: '#000000', fill: '#2a2a2a', rad: 24 }, ['face', 'front', 'back'], 2),
]

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
const answer = async (route) => {
  const rq = route.request(), u = new URL(rq.url()), m = rq.method(), last = u.pathname.split('/').pop()
  if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
  if (/\/storage\/v1\/object\//.test(u.pathname) && m === 'GET') {
    const f = /thumb/.test(last) ? thumbs[u.pathname.split('/').at(-2)] : readFileSync(here(`./sample/${last}`))
    return f ? route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'image/jpeg' }, body: f }) : route.fulfill({ status: 404, headers: cors, body: '{}' })
  }
  let d = []
  if (/\/functions\//.test(u.pathname)) return route.fulfill({ status: 503, headers: cors, body: '{}' })
  if (u.pathname.endsWith('/auth/v1/user')) d = user
  else if (last === 'roarref_me') d = { pro: false, plan: null, until: null, admin: false }
  else if (last === 'roarref_sheets' && m === 'GET') { const id = (u.searchParams.get('id') || '').replace('eq.', ''); d = /deleted_at=not/.test(u.search) ? [] : SHEETS.filter((x) => !id || x.id === id) }
  if (/pgrst.object/.test(rq.headers().accept || '')) d = Array.isArray(d) ? d[0] || null : d
  return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(d) })
}
const thumbs = {}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {})
// the small pictures of Home, drawn as the app draws them: the sheet's windows side by side
{
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const src = (k) => `data:image/jpeg;base64,${readFileSync(here(`./sample/${k}.jpg`)).toString('base64')}`
  for (const s of SHEETS) {
    const c = s.data.S
    await p.setContent(`<body style="margin:0;box-sizing:border-box;width:960px;height:540px;display:flex;gap:9px;padding:9px;background:${c.sheet}">${s.data.photos.map((x) => `<div style="flex:1;border-radius:${c.rad * .6}px;background:url(${src(x.path.split('/').pop().replace('.jpg', ''))}) 50% 20%/cover"></div>`).join('')}`)
    await p.waitForTimeout(300); thumbs[s.id] = await p.screenshot({ type: 'jpeg', quality: 90 })
  }
  await p.close()
}
const start = async (name, o) => {
  const ctx = await browser.newContext({ isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', ...o })
  await ctx.addInitScript((s) => { window.Capacitor = { isNativePlatform: () => true, platform: 'ios' }; localStorage.setItem('roar-account', s) }, JSON.stringify(session))
  await ctx.route(/supabase\.co/, answer)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(name, 'page error:', e.message))
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(4000)
  return { page, shot: async (n) => { await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}${name}${n}.png` }); console.log('took', name + n) }, end: () => ctx.close() }
}
export { start, browser }
if (!process.env.EXPLORE) {
  const open = async (s) => { await s.page.locator('.sh[data-id=s1]').first().tap(); await s.page.waitForTimeout(3500) }
  const face = async (s) => { const b = await s.page.locator('#stage').boundingBox(); await s.page.touchscreen.tap(b.x + b.width * .85, b.y + b.height * .4); await s.page.waitForTimeout(700) }
  const i = await start('', { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 })
  const tab = (t) => i.page.locator(`#mtabs [data-t=${t}]`).tap()
  await i.shot('2-home')
  await open(i); await tab('layout'); await i.shot('1-sheet')
  await tab('look'); await i.shot('3-look')
  await i.page.locator('#export').tap(); await i.shot('5-export'); await i.page.locator('.modal button:has-text("Cancel")').tap()
  await face(i); await tab('photo'); await i.shot('4-photo')
  await i.end()
  const t = await start('ipad-', { viewport: { width: 1376, height: 1032 }, deviceScaleFactor: 2 })
  await t.shot('2-home')
  await open(t); await t.shot('1-sheet')
  await face(t); await t.shot('3-frame')
  await t.page.locator('#rail button:has-text("Edit"), .rail button:has-text("Edit")').first().tap(); await t.shot('4-edit')
  await t.end()
  await browser.close()
}
