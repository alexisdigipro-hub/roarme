// Roardino's App Store screenshots (27 Dec 2026), taken from the live page the app shows, signed in to a made-up account
// with made-up members whose answers are given here, so nothing of anybody's is read or written. iPhone 6.9" (440 x 956 at
// 3x = 1320 x 2868) and iPad 13" (1032 x 1376 at 2x = 2064 x 2752). Run by .github/workflows/roarapps-appstore.yml; the
// pictures go to ./shots. BASE can point at another copy of the page (a local one for a test).
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'

const BASE = process.env.BASE || 'https://roardino.com/'
const here = (p) => new URL(p, import.meta.url).pathname
const OUT = here('./shots/')
mkdirSync(OUT, { recursive: true })
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ME = id(1)
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 7200
const user = { id: ME, email: 'alex@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} }
const session = { access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: ME, exp, aal: 'aal1', session_id: 'x' })}.x`, refresh_token: 'r', expires_in: 7200, expires_at: exp, token_type: 'bearer', user }
const ago = (min) => new Date(Date.now() - min * 6e4).toISOString()

// the members: [name, handle, what they do, city, a line, birth, picture]
const PEOPLE = [
  ['Lena Hart', 'lenahart', ['dop'], 'Athens', 'Cinematographer, film and music videos', '1990-04-12', 'corporate-films'],
  ['Marcus Reed', 'marcusreed', ['actor'], 'London', 'Stage and screen actor', '1994-02-03', 'face'],
  ['Niko Vale', 'nikovale', ['singer', 'actor'], 'Athens', 'Singer and actor', '1988-09-21', 'music-videos'],
  ['Tomas Rei', 'tomasrei', ['actor'], 'Lisbon', 'Actor, forty years on stage', '1961-11-08', 'documentaries'],
  ['Iris Lund', 'irislund', ['director', 'writer'], 'Copenhagen', 'Writer and director', '1985-01-17', 'feature-films'],
  ['Studio Nine', 'studionine', ['motion', 'vfx'], 'Athens', 'Stage visuals and motion', '1990-01-01', 'visuals'],
].map(([name, handle, kinds, city, headline, birth, pic], i) => ({ id: id(100 + i), owner: i ? id(200 + i) : ME, name, handle, kinds, city, headline, years: Math.floor((Date.now() - new Date(birth)) / 31557600000), gender: null, avatar: `${pic}.jpg`, minor: false, visible: true, about: '', created_at: ago(9e4), updated_at: ago(60 * i), data: {} }))
const P = Object.fromEntries(PEOPLE.map((p) => [p.handle, p]))
const post = (n, who, pics, body, min) => ({ id: id(300 + n), person_id: P[who].id, owner: P[who].owner, kind: 'work', body, media: pics.map((x) => ({ type: 'image', path: `${x}.jpg`, w: 900, h: x === 'front' ? 1466 : 1200 })), created_at: ago(min), views: 120 + n * 37, hide_likes: false, comments_off: false, ai: false, place: null, reply_to: null, pos: null, person: P[who] })
const POSTS = [
  post(1, 'irislund', ['feature-films'], 'Last night of the shoot. One road, one car, no second take.', 25),
  post(2, 'nikovale', ['music-videos'], 'Rain machine, 4 in the morning. Worth it.', 190),
  post(3, 'studionine', ['visuals'], 'Forty metres of screen. New visuals for the spring tour.', 600),
  post(4, 'lenahart', ['post-production'], 'Grading day. Sunset stays.', 900),
  post(5, 'lenahart', ['commercials'], 'Pouring shot at golden hour, 1000 frames a second.', 2400),
  post(6, 'lenahart', ['feature-films'], 'Location scout for the road scene.', 4300),
  post(7, 'lenahart', ['documentaries'], 'Portrait on the boat, before the storm.', 6000),
  post(8, 'lenahart', ['music-videos'], 'Red wall, one lamp, a lot of rain.', 7600),
  post(9, 'lenahart', ['visuals'], 'Concert night.', 9000),
]
const ROOMS = [['irislund', 'Can you be on set on Tuesday at 7?', 4, 1], ['nikovale', 'The rough cut looks great', 55, 0], ['marcusreed', 'Sent you my self-tape', 300, 0], ['studionine', 'Files are up, have a look', 1500, 0]]
  .map(([w, body, min, unread], i) => ({ room_id: id(400 + i), kind: 'direct', title: null, avatar_url: null, last_message_at: ago(min), muted: false, archived: false, last_read_at: ago(min + (unread ? 1 : -1)), role: 'member', unread, last_body: body, last_kind: 'text', last_user: P[w].owner, last_deleted: false, members: [ME, P[w].owner], created_by: ME }))
const msg = (n, who, body, min) => ({ id: id(500 + n), room_id: id(400), user_id: who, kind: 'text', body, file: null, reply_to: null, edited_at: null, deleted_at: null, created_at: ago(min) })
const IRIS = P.irislund.owner
const MESSAGES = [
  msg(1, IRIS, 'Hi Lena, I saw your reel. I am shooting a short on the coast in March.', 95),
  msg(2, ME, 'Thank you! I would love to hear more.', 90),
  msg(3, IRIS, 'Two actors, one road, all of it at dusk.', 82),
  msg(4, ME, 'Then we only have forty minutes of light a day. Let us plan every shot.', 78),
  msg(5, IRIS, 'Exactly why I am writing to you.', 70),
  msg(6, ME, 'I am in. When do we scout?', 12),
  msg(7, IRIS, 'Can you be on set on Tuesday at 7?', 4),
]
const likes = POSTS.flatMap((p, i) => Array.from({ length: 34 - i * 3 }, (_, k) => ({ post_id: p.id, user_id: i % 2 === 0 && !k ? ME : id(900 + k) })))
const talk = POSTS.flatMap((p, i) => Array.from({ length: Math.max(1, 6 - i) }, (_, k) => ({ id: id(1000 + i * 10 + k), post_id: p.id })))

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
const eq = (u, k) => { const v = u.searchParams.get(k); return v?.startsWith('eq.') ? [v.slice(3)] : v?.startsWith('in.') ? v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')) : null }
const only = (rows, u, keys) => rows.filter((r) => keys.every((k) => { const w = eq(u, k); return !w || w.includes(String(r[k])) }))
const answer = async (route) => {
  const rq = route.request(), u = new URL(rq.url()), m = rq.method(), last = u.pathname.split('/').pop()
  if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
  if (/\/storage\/v1\/object\/sign\//.test(u.pathname) && m === 'GET') return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'image/jpeg' }, body: readFileSync(here(`./sample/${last}`)) })
  let d = []
  if (/\/storage\/v1\/object\/sign\//.test(u.pathname)) d = (rq.postDataJSON()?.paths || []).map((p) => ({ path: p, error: null, signedURL: `/object/sign/roardino/${p}?token=x` }))
  else if (u.pathname.endsWith('/auth/v1/user')) d = user
  else if (last === 'roar_is_admin') d = false
  else if (last === 'roardino_people') d = only(PEOPLE, u, ['id', 'owner'])
  else if (last === 'roardino_my_private') d = PEOPLE.filter((p) => p.owner === ME).map((p) => ({ id: p.id, birth: null, guardian: null }))
  else if (last === 'roardino_posts') d = only(POSTS, u, ['id', 'person_id'])
  else if (last === 'roardino_bravos') d = only(likes, u, ['post_id', 'user_id'])
  else if (last === 'roardino_comments') d = only(talk, u, ['post_id'])
  else if (last === 'roardino_follows') d = PEOPLE.slice(1, 3).map((p) => ({ person_id: p.id, user_id: ME }))
  else if (last === 'roardino_person_stats') d = { posts: 6, followers: 1240, following: 318, bravos: 402 }
  else if (last === 'rdc_my_rooms') d = ROOMS
  else if (last === 'roardino_chat_known') d = ROOMS.map((r) => r.room_id)
  else if (last === 'rdc_messages' && m === 'GET') d = /order=created_at.desc/.test(u.search) ? [...MESSAGES].reverse() : MESSAGES
  else if (last === 'rdc_members') d = [{ room_id: id(400), user_id: ME, last_read_at: ago(1) }, { room_id: id(400), user_id: IRIS, last_read_at: ago(1) }]
  if (/pgrst.object/.test(rq.headers().accept || '')) d = Array.isArray(d) ? d[0] || null : d
  return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(d) })
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {})
const start = async (name, o) => {
  const ctx = await browser.newContext({ isMobile: true, hasTouch: true, reducedMotion: 'reduce', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', ...o })
  await ctx.addInitScript((s) => { localStorage.setItem('roardino-social-auth', s); localStorage.setItem('roardino-lang', 'en') }, JSON.stringify(session))
  await ctx.route(/supabase\.co/, answer)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(name, 'page error:', e.message))
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(3500)
  const go = async (hash, wait = 2200) => { await page.evaluate((x) => { location.hash = x }, hash); await page.waitForTimeout(wait) }
  return { page, go, shot: async (n) => { await page.screenshot({ path: `${OUT}${name}${n}.png` }); console.log('took', name + n) }, end: () => ctx.close() }
}
const take = async (name, o) => {
  const s = await start(name, o)
  // on a phone a tap on a post shows who made it, for two seconds
  if (!name) { await s.page.locator('article.has-media .ig-media').first().tap(); await s.page.waitForTimeout(700) }
  await s.shot('1-home')
  await s.go('#/people'); await s.page.locator('text="Cast" >> visible=true').first().tap(); await s.page.waitForTimeout(1500); await s.shot('2-industry')
  await s.go(`#/p/${P.lenahart.id}`); await s.shot('3-profile')
  await s.go(`#/chat/${id(400)}`); await s.shot('4-chat')
  await s.end()
}
await Promise.all([
  take('', { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 }),
  take('ipad-', { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2 }),
])
await browser.close()
