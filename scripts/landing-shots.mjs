// The screens of roarme.app (landing/screens/*.webp), rendered from the real app with made-up people (Alex, 24 Nov: "fresh
// screenshots of the app, in my colours"): light, the warm stone grey wallpaper ('stone', the strength RoarMe starts with), one's own messages in Roar Blue,
// PROjects on with a made-up project "Mira Vale – Night Drive". Nothing reaches Supabase: every call is answered here.
//
// It needs no npm install: src/ is transpiled with TypeScript's transpileModule (jsx react-jsx), served with an importmap
// to cdn.jsdelivr.net (react, react-dom, @supabase/supabase-js, livekit-client), and driven with Playwright + Chromium.
//   node scripts/landing-shots.mjs              (all screens, written to landing/screens/)
//   node scripts/landing-shots.mjs phone-chat   (only the ones named)
// TS and Playwright are looked up in the global node_modules (NODE_PATH, /opt/node-tools, /opt/node22); set
// LANDING_TS / LANDING_PW to their paths if they live elsewhere. The pictures in chats are our own files.
// LANDING_MODE=light makes them by Day (Night since 26 Dec 2026, for the black page). Where cdn.jsdelivr.net is not reachable,
// LANDING_VENDOR names a folder with the six libraries as ES modules (react.js, react-jsx.js, react-dom.js, react-dom-client.js,
// supabase.js, livekit.js).
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, readdir, copyFile, rm } from 'node:fs/promises'
import { extname, join, dirname, relative } from 'node:path'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const ROOT = new URL('..', import.meta.url).pathname
const BUILD = join(process.env.TMPDIR || '/tmp', 'roarme-landing-build')
const OUT = process.env.LANDING_OUT || join(ROOT, 'landing/screens')
const PORT = Number(process.env.LANDING_PORT) || 4185
const SB = 'https://bzmjhbnwhdwmncxkqkdl.supabase.co'
const only = process.argv.slice(2)

const req = createRequire(import.meta.url)
const find = (name, env) => {
  for (const p of [process.env[env], ...(process.env.NODE_PATH || '').split(':').map((d) => d && join(d, name)), `/opt/node-tools/node_modules/${name}`, `/opt/node22/lib/node_modules/${name}`, name]) {
    if (!p) continue
    try { return req(p) } catch { /* next */ }
  }
  throw new Error(`${name} not found`)
}
const ts = find('typescript', 'LANDING_TS')
const { chromium } = find('playwright', 'LANDING_PW')
const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'))
const ver = (n) => String(pkg.dependencies[n]).replace(/^[\^~]/, '')

// ---------- 1. the app, transpiled as it is (no bundling) ----------
async function walk(d) { const out = []; for (const e of await readdir(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) out.push(...await walk(p)); else out.push(p) } return out }
async function build() {
  await rm(BUILD, { recursive: true, force: true })
  for (const f of await walk(join(ROOT, 'public'))) { const to = join(BUILD, relative(join(ROOT, 'public'), f)); await mkdir(dirname(to), { recursive: true }); await copyFile(f, to) }
  const css = []
  for (const f of await walk(join(ROOT, 'src'))) {
    const rel = relative(ROOT, f); const to = join(BUILD, rel)
    await mkdir(dirname(to), { recursive: true })
    if (!/\.(jsx?|mjs)$/.test(f)) { await copyFile(f, to); continue }
    let code = await readFile(f, 'utf8')
    code = code.replace(/^import\s+['"](\.\/[^'"]+\.css)['"];?.*$/gm, (_, p) => { css.push(join(dirname(rel), p)); return '' })
    code = code.replace(/^import\s+(\w+)\s+from\s+['"](\.\/[^'"]+\.(png|webp|jpe?g|svg))['"];?.*$/gm, (_, n, p) => `const ${n} = new URL('${p}', import.meta.url).href`)
    // the little chat in Settings > Appearance: no Greek names on the screens
    if (rel === 'src/SettingsPages.jsx') code = code.replace('>GK<', '>AK<').replace('>Giorgos<', '>Alex Kayne<').replace('Nefeli:', 'Emma:')
    // a look fetched when it is on (Claws): its sheet goes in as a link
    code = code.replace(/import\(['"]\.\/([\w-]+\.css)['"]\)/g, (_, f) => `new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/src/${f}'; l.onload = ok; document.head.append(l) })`)
    code = code.replace(/import\.meta\.env\.BASE_URL/g, "'/'").replace(/import\.meta\.env\.PROD/g, 'false').replace(/import\.meta\.env\.DEV/g, 'true')
    const js = ts.transpileModule(code, { fileName: f.replace(/\.mjs$/, '.js'), compilerOptions: { jsx: ts.JsxEmit.ReactJSX, allowJs: true, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    await writeFile(to, js)
  }
  const cdn = (p) => `https://cdn.jsdelivr.net/npm/${p}/+esm`
  const own = process.env.LANDING_VENDOR
  if (own) { await mkdir(join(BUILD, 'vendor'), { recursive: true }); for (const f of await readdir(own)) await copyFile(join(own, f), join(BUILD, 'vendor', f)) }
  const map = { imports: own ? {
    react: '/vendor/react.js', 'react/jsx-runtime': '/vendor/react-jsx.js', 'react-dom': '/vendor/react-dom.js', 'react-dom/client': '/vendor/react-dom-client.js',
    '@supabase/supabase-js': '/vendor/supabase.js', 'livekit-client': '/vendor/livekit.js',
  } : {
    react: cdn(`react@${ver('react')}`), 'react/jsx-runtime': cdn(`react@${ver('react')}/jsx-runtime`),
    'react-dom': cdn(`react-dom@${ver('react-dom')}`), 'react-dom/client': cdn(`react-dom@${ver('react-dom')}/client`),
    '@supabase/supabase-js': cdn(`@supabase/supabase-js@${ver('@supabase/supabase-js')}`), 'livekit-client': cdn(`livekit-client@${ver('livekit-client')}`),
  } }
  let html = await readFile(join(ROOT, 'index.html'), 'utf8')
  html = html.replace('</head>', `${css.map((c) => `<link rel="stylesheet" href="/${c}">`).join('\n')}\n<script type="importmap">${JSON.stringify(map)}</script>\n</head>`)
  await writeFile(join(BUILD, 'index.html'), html)
}

// ---------- 2. made-up people, chats and a project ----------
// no Greek names on the screens (Alex, 26 Dec 2026)
const now = Date.now()
const ago = (min) => new Date(now - min * 60e3).toISOString()
const day = (d) => { const t = new Date(now + d * 864e5); return t.toISOString().slice(0, 10) }
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const R = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ME = uid(1)
const P = {
  [ME]: ['nina', 'Nina Rossi'], [uid(2)]: ['alexkayne', 'Alex Kayne'], [uid(3)]: ['leo', 'Leo Martin'], [uid(4)]: ['daniel', 'Daniel Kim'],
  [uid(5)]: ['emma', 'Emma Price'], [uid(6)]: ['marco', 'Marco Bianchi'], [uid(7)]: ['chloe', 'Chloe Laurent'], [uid(8)]: ['jonas', 'Jonas Berg'],
  [uid(9)]: ['mira', 'Mira Vale'], [uid(10)]: ['theo', 'Theo Novak'],
}
const people = Object.entries(P).map(([id, [username, display_name]], i) => ({
  id, username, display_name, bio: '', avatar_url: '', name_color: '', privacy: {}, created_at: ago(90 * 24 * 60),
  last_seen: ago(i % 3 === 0 ? 0 : i * 11), presence: i === 4 ? 'away' : 'online', pro_on: true,
}))

const PROJ = R(20)
const room = (id, kind, title, members, last, body, by, unread = 0, extra = {}) => ({
  room_id: id, kind, title, avatar_url: '', last_message_at: ago(last), muted: false, archived: false, last_read_at: ago(last + (unread ? 5 : -1)),
  role: 'admin', unread, last_body: body, last_kind: extra.kind || 'text', last_user: by, last_deleted: false, members: [ME, ...members], ...extra,
})
// everyday chats for the public page (Alex, 5 Dec 2026: "the site speaks to everybody"); the three project groups only
// show while a shot asks for PROjects (pro: true), so the plain screens look like anyone's phone
const rooms = [
  room(PROJ, 'group', 'Mira Vale – Night Drive', [uid(2), uid(3), uid(4), uid(5), uid(9)], 3, 'Call sheet for day 2 is up', uid(2), 3, { project: true, channels: ['pre', 'prod', 'post'] }),
  room(R(1), 'direct', '', [uid(2)], 6, 'Can’t wait 💛', uid(2), 2),
  room(R(2), 'group', 'Weekend in Hydra 🏝️', [uid(5), uid(7), uid(2), uid(6)], 12, 'Both. Always both 😂', uid(6), 5),
  room(R(21), 'group', 'Atlas Coffee – Spring Spot', [uid(3), uid(6), uid(10)], 40, 'Casting tapes are in', uid(3), 1, { project: true, channels: ['pre', 'prod', 'post'] }),
  room(R(10), 'direct', '', [], 30, 'Wi-Fi of the house: blue-door-42', ME),
  room(R(3), 'direct', '', [uid(4)], 55, 'Sent you the playlist 🎧', uid(4), 1),
  room(R(7), 'group', 'Family ❤️', [uid(8), uid(5)], 95, 'Sunday lunch at grandma’s? 🍝', uid(8)),
  room(R(22), 'group', 'Blue Hour – Short Film', [uid(5), uid(8)], 60 * 9, 'Grade v3 approved', uid(5), 0, { project: true, channels: ['pre', 'prod', 'post'] }),
  room(R(5), 'direct', '', [uid(6)], 60 * 11, 'Ha, perfect 😂', ME),
  room(R(6), 'direct', '', [uid(7)], 60 * 20, 'Photo', uid(7), 0, { kind: 'image' }),
  room(R(4), 'group', 'Book Club 📚', [uid(5), uid(8), uid(10)], 60 * 26, 'Next one: something short please 😅', uid(10)),
  room(R(8), 'direct', '', [uid(8)], 60 * 50, 'Thanks for the call!', uid(8)),
  room(R(9), 'direct', '', [uid(10)], 60 * 70, 'Running 5 min late 🏃', uid(10)),
]
let PRO = true
let SCENE = null // a shot's own messages, topics and group end (the page's "Only in RoarMe" part)
const shown = () => (PRO ? rooms : rooms.filter((r) => !r.project))

let mid = 0
const msgs = []
const M = (r, by, min, body, more = {}) => { const m = { id: `20000000-0000-4000-8000-${String(++mid).padStart(12, '0')}`, room_id: r, user_id: by, kind: 'text', body, file: null, reply_to: null, edited_at: null, deleted_at: null, created_at: ago(min), channel: null, ...more }; msgs.push(m); return m }
const pic = (r, name, w, h) => ({ name: `${name}.jpg`, path: `${r}/${name}.jpg`, thumb: `${r}/${name}-t.jpg`, size: 1834221, type: 'image/jpeg', w, h })
// a direct chat: plans, a link with its picture, a photo and a reply
M(R(1), uid(2), 64, 'Are we still on for Friday? 🎬')
M(R(1), ME, 62, 'Yes!! Open-air cinema at 8 🍿')
M(R(1), ME, 61, 'https://summer-cinema.gr/tonight')
const sea = M(R(1), uid(2), 40, 'Our next weekend 😍', { kind: 'image', file: pic(R(1), 'sea', 1536, 864) })
M(R(1), ME, 30, 'Booked the ferry. 9:30 from Piraeus ⛴️', { reply_to: sea.id })
M(R(1), uid(2), 12, 'You are the best. I will bring the snacks 🍑')
M(R(1), ME, 8, 'See you at 8!')
M(R(1), uid(2), 6, 'Can’t wait 💛')
// a group with a photo, a reply and a poll
M(R(2), uid(5), 70, 'Morning! Ferry tickets are in my inbox, forwarding them now ⛴️')
M(R(2), uid(7), 64, 'Found a little house by the port, four rooms 🏡')
M(R(2), ME, 50, 'Perfect, book it!')
const roof = M(R(2), uid(5), 46, 'Dinner is here 🐟', { kind: 'image', file: pic(R(2), 'roof', 1536, 864) })
M(R(2), uid(6), 30, 'Say no more 🔥', { reply_to: roof.id })
const poll = M(R(2), uid(7), 14, '📊 Saturday night: what do we do?', { file: { poll: true } })
M(R(2), uid(6), 12, 'Both. Always both 😂')
// Saved Messages
M(R(10), ME, 32, 'Passport and ferry tickets in the Files app')
M(R(10), ME, 30, 'Wi-Fi of the house: blue-door-42')
const pollState = {
  poll: { message_id: poll.id, room_id: R(2), created_by: uid(3), question: 'Saturday night: what do we do?', description: '',
    options: [{ id: 'a', text: 'Taverna by the port' }, { id: 'b', text: 'Swim at sunset' }, { id: 'c', text: 'Both, obviously' }],
    show_voters: true, multiple: false, add_options: false, revote: true, shuffle: false, correct: null, closes_at: null, closed_at: null, created_at: ago(14), updated_at: ago(3) },
  closed: false, counts: { a: 1, b: 1, c: 3 }, voters_total: 5, mine: ['c'], voters: { a: [uid(5)], b: [uid(2)], c: [uid(7), ME, uid(6)] },
}
// the project's three chats
M(PROJ, uid(9), 60 * 30, 'So happy we’re doing this together. The demo is in Files 🎧', { channel: 'pre' })
M(PROJ, uid(5), 60 * 5, 'Wardrobe options for Mira are in the folder 👗', { channel: 'pre' })
M(PROJ, uid(4), 60 * 3, 'Drone permit is still pending, I will call them in the morning.', { channel: 'pre' })
M(PROJ, ME, 60 * 2, 'Perfect. Keep it for the close-ups on the road.', { channel: 'pre' })
M(PROJ, uid(3), 50, 'Lens test went well, the 85 holds the sodium light.', { channel: 'pre' })
M(PROJ, uid(2), 3, 'Call sheet for day 2 is up', { channel: 'pre' })
M(PROJ, ME, 2, 'Call time 19:00 at the harbour café. Rain truck at 21:00.', { channel: 'pre' })
M(PROJ, uid(3), 30, 'Batteries charged, two bodies ready 🔋', { channel: 'prod' })
M(PROJ, uid(4), 20, 'Grip truck leaves at 17:30', { channel: 'prod' })
M(PROJ, uid(5), 25, 'First assembly by Monday', { channel: 'post' })
// a file, a song and photos in the project, kept in the Workspace
M(PROJ, uid(2), 60 * 6, '', { kind: 'file', channel: 'pre', file: { name: 'Night Drive – Treatment.pdf', path: `${PROJ}/treatment.pdf`, size: 4_812_330, type: 'application/pdf' } })
M(PROJ, uid(2), 60 * 6, '', { kind: 'file', channel: 'pre', file: { name: 'Call Sheet Day 2.pdf', path: `${PROJ}/callsheet.pdf`, size: 612_330, type: 'application/pdf' } })
M(PROJ, uid(5), 60 * 7, '', { kind: 'file', channel: 'pre', file: { name: 'Shot list v4.docx', path: `${PROJ}/shotlist.docx`, size: 88_120, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } })
M(PROJ, uid(3), 60 * 8, '', { kind: 'file', channel: 'pre', file: { name: 'Night Drive – master.wav', path: `${PROJ}/master.wav`, size: 32_512_000, type: 'audio/wav' } })
M(PROJ, uid(9), 60 * 9, '', { kind: 'file', channel: 'pre', file: { name: 'Night Drive – demo mix.mp3', path: `${PROJ}/demo.mp3`, size: 7_212_000, type: 'audio/mpeg' } })
for (const [n, nm] of [[1, 'harbour'], [2, 'road'], [3, 'neon'], [4, 'cafe'], [5, 'car'], [6, 'city']]) M(PROJ, [uid(3), uid(5), uid(4)][n % 3], 60 * 10 + n, '', { kind: 'image', channel: 'pre', file: pic(PROJ, nm, 1536, 768) })
for (const r of [R(3), R(4), R(5), R(6), R(7), R(8), R(9), R(21), R(22)]) { const x = rooms.find((y) => y.room_id === r); M(r, x.last_user, (now - Date.parse(x.last_message_at)) / 6e4, x.last_body) }

const calls = [
  { id: uid(901), room_id: R(1), caller: uid(2), callee: ME, video: true, status: 'answered', started_at: ago(180), answered_at: ago(179), ended_at: ago(160) },
  { id: uid(902), room_id: R(3), caller: ME, callee: uid(4), video: false, status: 'answered', started_at: ago(60 * 5), answered_at: ago(60 * 5 - 1), ended_at: ago(60 * 5 - 9) },
  { id: uid(903), room_id: R(8), caller: uid(8), callee: ME, video: false, status: 'missed', started_at: ago(60 * 26), answered_at: null, ended_at: ago(60 * 26) },
  { id: uid(904), room_id: R(5), caller: ME, callee: uid(6), video: true, status: 'answered', started_at: ago(60 * 50), answered_at: ago(60 * 50 - 1), ended_at: ago(60 * 50 - 22) },
  { id: uid(905), room_id: R(9), caller: uid(10), callee: ME, video: false, status: 'answered', started_at: ago(60 * 75), answered_at: ago(60 * 75 - 1), ended_at: ago(60 * 75 - 4) },
  { id: uid(906), room_id: R(6), caller: ME, callee: uid(7), video: true, status: 'answered', started_at: ago(60 * 100), answered_at: ago(60 * 100 - 1), ended_at: ago(60 * 100 - 31) },
]

const img = (name) => ({ path: `${PROJ}/scout-${name}.jpg`, thumb: `${PROJ}/scout-${name}-t.jpg` })
const task = (id, t, st, due, more = {}) => ({ id, t, st, s: st === 'done' ? 'done' : st === 'doing' ? 'doing' : 'todo', due, pri: 'normal', subs: [], ...more, who: more.who ? [more.who] : [] })
const proRow = (room_id, status, fields, more = {}) => ({ room_id, status, due: day(2), brief: '', fields, tasks: [], scouts: [], ordinos: [], stages: null, date_label: 'Shoot Date', cover: null, cover_pick: 0, hub_music: [], hub_ordinos: [], updated_at: ago(3), created_at: ago(9e3), ...more })
const projects = [
  proRow(PROJ, 'shoot', [{ k: 'Artist / Client', v: 'Mira Vale' }, { k: 'Title', v: 'Night Drive' }, { k: 'Category', v: 'Music Video' }], {
    brief: 'One night, one car, the city in sodium light. Mira drives from the harbour to the hills while the song builds.',
    tasks: [
      task('t1', 'Call sheet, day 2', 'doing', day(0), { pri: 'high', who: uid(2), subs: [{ id: 's1', t: 'Weather check', d: true }, { id: 's2', t: 'Send to crew', d: false }] }),
      task('t2', 'Lens test with Leo', 'done', day(-1), { who: uid(3) }),
      task('t3', 'Book the drone permit', 'blocked', day(1), { pri: 'urgent', who: uid(4) }),
      task('t4', 'Wardrobe fitting with Mira', 'todo', day(2), { who: uid(5) }),
      task('t5', 'Rain truck and water supply', 'todo', day(2), { who: ME }),
      task('t6', 'Picture lock', 'todo', day(9), { who: uid(5) }),
    ],
    scouts: [
      { id: 'l1', name: 'Harbour Café', address: 'Akti Themistokleous 12, Piraeus', type: 'Both', st: 'confirmed', contact: 'Ben', phone: '+30 210 000 0000', permit: 'Granted, 26 to 27 Nov', notes: 'Power from the kitchen, quiet after 22:00.', tags: ['night', 'water'], photos: [img('harbour'), img('cafe')] },
      { id: 'l2', name: 'Coastal Road', address: 'Poseidonos Avenue, Vouliagmeni', type: 'Exterior', st: 'option', contact: 'Traffic police', permit: 'Asked', notes: 'Rolling road block, two passes.', tags: ['road', 'drone'], photos: [img('road'), img('car')] },
      { id: 'l3', name: 'Neon Alley', address: 'Kalamiotou 4, Athens', type: 'Exterior', st: 'confirmed', contact: 'Venue owner', tags: ['neon'], photos: [img('neon')] },
      { id: 'l4', name: 'Hill Lookout', address: 'Lycabettus, Athens', type: 'Exterior', st: 'rejected', notes: 'Too many tourists after sunset.', tags: ['city'], photos: [img('city')] },
    ],
    ordinos: [{ url: 'https://example.com/o/night-drive', token: 'x', label: 'Call Sheet', title: 'Night Drive', artist: 'Mira Vale', date: day(2), call: '19:00', place: 'Harbour Café', accent: '#3AA7E8' }],
  }),
  proRow(R(21), 'prep', [{ k: 'Artist / Client', v: 'Atlas Coffee' }, { k: 'Title', v: 'Spring Spot' }, { k: 'Category', v: 'Commercial' }]),
  proRow(R(22), 'post', [{ k: 'Artist / Client', v: 'Blue Hour' }, { k: 'Title', v: 'Short Film' }, { k: 'Category', v: 'Short Film' }]),
]
const visits = [ME, uid(2), uid(3), uid(4), uid(5), uid(9)].map((u, i) => ({ user_id: u, opens: [24, 19, 12, 9, 6, 3][i], secs: [15420, 9120, 5220, 3100, 1800, 600][i], days: [9, 8, 6, 5, 3, 2][i], week_opens: [12, 9, 6, 4, 3, 1][i], last_at: ago([3, 40, 300, 600, 900, 2000][i]) }))

const TABLES = {
  roar_people: people, roar_profiles: people, roar_messages: msgs, roar_calls: calls, roar_pro_projects: projects,
  roar_reactions: [{ message_id: sea.id, user_id: ME, emoji: '❤️' }, { message_id: roof.id, user_id: ME, emoji: '❤️' }, { message_id: roof.id, user_id: uid(7), emoji: '🔥' }],
  roar_rooms: rooms.map((r) => ({ id: r.room_id, kind: r.kind, title: r.title, pinned_message_id: null, auto_delete_hours: null, avatar_url: '' })),
  roar_members: rooms.flatMap((r) => r.members.map((u) => ({ room_id: r.room_id, user_id: u, role: u === ME || r.kind === 'direct' ? 'admin' : 'member', channels: r.project ? ['pre', 'prod', 'post'] : null, muted: false, archived: false, last_read_at: ago(0), joined_at: ago(9e4) }))),
  roar_contacts: people.filter((p) => p.id !== ME).map((p) => ({ owner: ME, person: p.id, photo_url: '', nickname: '', note: '', updated_at: ago(9e4) })),
}
// the address book: Alex Kayne with a picture and her Look as a poster (the tour's contact page)
const bookRow = (id, person, first, last, more = {}) => ({ id, owner: ME, person, first_name: first, last_name: last, nickname: '', company: '', job_title: '', photo_url: '', phones: [], emails: [], addresses: [], websites: [], socials: [], birth_day: null, birth_month: null, birth_year: null, notes: '', groups: [], favourite: false, look: {}, updated_at: ago(9e4), ...more })
TABLES.roar_book = [
  bookRow('b1', uid(2), 'Alex', 'Kayne', { job_title: 'Architect', photo_url: '/tour-sofia.jpg', phones: [{ label: 'mobile', value: '+30 690 000 0000' }], emails: [{ label: 'work', value: 'alex@example.com' }], favourite: true, look: { pic: { kind: 'photo' }, bg: { kind: 'poster' } } }),
  bookRow('b2', uid(3), 'Leo', 'Martin', { look: {} }),
  bookRow('b3', uid(5), 'Emma', 'Price', { look: { pic: { kind: 'initials', pair: 1 } } }),
  bookRow('b4', null, 'Ben', 'Harbour Café', { company: 'Harbour Café', phones: [{ label: 'work', value: '+30 210 000 0000' }] }),
]
const RPC = {
  roar_list: null, roar_am_blocked: false, roar_poll_state: pollState, roar_my_mentions: [], roar_is_admin: false, roar_findable: true,
  roar_visit_stats: visits, roar_hub_me: null, roar_hub_state: null,
}

const at = (h, days = 0) => { const d = new Date(now + days * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString() }
const S = (r, list) => list.map(([by, min, body, more], i) => ({ id: `30000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`, room_id: r, user_id: by, kind: 'text', body, file: null, reply_to: null, edited_at: null, deleted_at: null, created_at: ago(min), channel: null, ...more }))
const SONG = '30000000-0000-4000-8000-000000000002'
const wave = Array.from({ length: 160 }, (_, i) => Math.round((0.18 + 0.72 * Math.abs(Math.sin(i / 11) * Math.cos(i / 4.3)) * (i < 14 ? i / 14 : 1) + 0.1 * ((i * 7919) % 10) / 10) * 100) / 100)
const note = (t, w) => ({ body: `🎵 ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · ${w}`, reply_to: SONG, file: { songNote: { t } } })
const SCENES = {
  // the first screen of the page, with Alex's own two lions (26 Dec 2026)
  lions: { topics: [['posters', 'Posters'], ['trip', 'Weekend']], msgs: S(R(1), [
    [uid(2), 70, 'I need two ideas for the poster 🎨', { channel: 't:posters' }],
    [ME, 40, '', { channel: 't:posters', kind: 'image', file: pic(R(1), 'king', 1600, 896) }],
    [uid(2), 34, '', { channel: 't:posters', kind: 'image', file: pic(R(1), 'orbit', 1600, 900) }],
    [uid(2), 33, 'And mine, from outer space 👽', { channel: 't:posters' }],
    [ME, 28, 'That one goes on the T-shirts 😎', { channel: 't:posters' }],
    [uid(2), 12, 'Both. We print both 🔥', { channel: 't:posters' }],
    [ME, 8, 'See you at 8!', { channel: 't:posters' }],
    [uid(2), 6, 'Can’t wait 💛', { channel: 't:posters' }],
    [uid(2), 60, 'Which boat do we take?', { channel: 't:trip' }], [ME, 58, 'The 9:30 from Piraeus ⛴️', { channel: 't:trip' }],
  ]) },
  locked: { msgs: S(R(1), [
    [uid(2), 95, 'You land on Saturday, right?'], [ME, 92, 'Saturday at noon ✈️'],
    [uid(2), 90, 'I left you two messages. No cheating 😄'],
    [uid(2), 89, '🔒 Locked message', { file: { capsule: { place: { name: 'Hydra harbour', lat: 37.35, lng: 23.46, r: 300 } } } }],
    [uid(2), 88, '🔒 Locked message', { file: { capsule: { at: at(0, 2) } } }],
    [ME, 80, 'You know I am terrible at waiting'],
  ]) },
  opened: { open: 'Turn around. I am at the blue table by the water 💙', msgs: S(R(1), [
    [uid(2), 95, 'I left you a message. No cheating 😄'], [ME, 90, 'You know I am terrible at waiting'],
    [uid(2), 88, '🔒 Locked message', { file: { capsule: { place: { name: 'Hydra harbour', lat: 37.35, lng: 23.46, r: 300 } } } }],
  ]) },
  topics: { topics: [['trip', 'Trip'], ['work', 'Work']], msgs: S(R(1), [
    [uid(2), 60, 'Which boat do we take?', { channel: 't:trip' }], [ME, 58, 'The 9:30. The 7:00 is a crime 😴', { channel: 't:trip' }],
    [uid(2), 40, 'And this is the view 😍', { channel: 't:trip' }],
    [uid(2), 39, '', { channel: 't:trip', kind: 'image', file: pic(R(1), 'sea', 1536, 864) }],
    [ME, 34, 'Book it. Book it now.', { channel: 't:trip' }], [uid(2), 30, 'Done 🏡', { channel: 't:trip' }],
    [uid(2), 55, 'Did the client see the drawings?', { channel: 't:work' }], [ME, 53, 'Yes, they want a bigger kitchen', { channel: 't:work' }],
    [uid(2), 50, 'Of course they do 😅', { channel: 't:work' }], [uid(2), 49, 'New plan by Tuesday?', { channel: 't:work' }],
    [ME, 45, 'Tuesday works. I will call them at 10', { channel: 't:work' }], [uid(2), 44, 'Perfect, thank you!', { channel: 't:work' }],
  ]) },
  ends: { ends: at(20, (7 - new Date(now).getDay()) % 7 || 7) },
  urgent: { msgs: S(R(7), [
    [uid(5), 130, 'Sunday lunch at grandma’s? 🍝'], [uid(8), 126, 'I bring the dessert'],
    [ME, 60, 'Leaving work now, does anyone need anything?', { file: { level: 1 } }], [uid(5), 50, 'Bread please 🥖'],
    [uid(8), 9, 'I am locked out and the oven is ON', { file: { level: 2 } }], [uid(8), 8, 'Who has the spare keys??', { file: { level: 2 } }],
    [ME, 7, 'Me! Five minutes 🏃'],
  ]) },
  song: { msgs: S(R(3), [
    [uid(4), 80, 'New mix is ready. Headphones on 🎧'],
    [uid(4), 79, '', { kind: 'file', file: { name: 'Paper Boats – mix 3.wav', path: `${R(3)}/mix.wav`, size: 41_800_000, type: 'audio/wav', dur: 204, peaks: wave } }],
    [ME, 60, '', note(21, 'Love this guitar, a touch louder?')], [uid(4), 50, '', note(74, 'Second voice comes in here')],
    [ME, 40, '', note(118, 'This drop. Goosebumps.')], [uid(4), 30, '', note(163, 'Shall we end it here?')],
  ]) },
  roar: { pref: { toy: 'claws1' } },
}
// the switch Light / Dark / Claws: the same lions
SCENES.lionsClaws = { ...SCENES.lions, ...SCENES.roar, msgs: SCENES.lions.msgs.slice(1) } // torn paper takes more room
RPC.roar_capsule_open = null
RPC.roar_set_group_end = null

const pick = (rows, q) => {
  let out = [...rows]
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'or', 'on_conflict', 'and'].includes(k)) continue
    const [op, ...rest] = v.split('.'); const val = rest.join('.')
    if (op === 'eq') out = out.filter((r) => String(r[k]) === val)
    else if (op === 'in') { const set = val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/"/g, '')); out = out.filter((r) => set.includes(String(r[k]))) }
    else if (op === 'is' && val === 'null') out = out.filter((r) => r[k] == null)
    else if (op === 'neq') out = out.filter((r) => String(r[k]) !== val)
    else if (op === 'ilike') { const re = new RegExp(`^${val.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[%*]/g, '.*')}$`, 'i'); out = out.filter((r) => re.test(String(r[k] || ''))) }
    else if (op === 'not' && v === 'not.is.null') out = out.filter((r) => (k.includes('->') ? k.split('->').reduce((o, x) => o?.[x], r) : r[k]) != null)
  }
  const ord = q.get('order')
  if (ord) { const [col, dir] = ord.split(',')[0].split('.'); out.sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (dir === 'desc' ? -1 : 1)) }
  const lim = Number(q.get('limit')); if (lim) out = out.slice(0, lim)
  return out
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(now / 1000) + 86400 * 30
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated', aal: 'aal1', amr: [{ method: 'password', timestamp: exp - 86400 * 31 }], exp, session_id: uid(77) })}.c2ln`
const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'nina@example.com', email_confirmed_at: ago(9e4), created_at: ago(9e4), app_metadata: {}, user_metadata: {}, factors: [] }
const session = { access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 86400 * 30, expires_at: exp, user }

// the pictures in chats and in Location Scout: RoarTransfer's own stills (public/transfer/stills), so nothing is fetched
const PICS = { king: '@king', orbit: '@orbit', sea: '@harbour', roof: '@plate', harbour: 'salon', road: 'corridor', neon: 'silhouette', cafe: 'shoes', car: 'shoes', city: 'silhouette' }
const photos = {}
const photo = async (name) => {
  if (name in photos) return photos[name]
  const k = PICS[name] || 'corridor'
  // '@name': a picture of our own for the everyday chats (scripts/landing-pics, Soul 2, nobody real)
  try { photos[name] = await readFile(k[0] === '@' ? join(ROOT, 'scripts/landing-pics', `${k.slice(1)}.webp`) : join(ROOT, 'public/transfer/stills', `${k}.webp`)) } catch { photos[name] = null }
  return photos[name]
}

const tableOf = (t) => {
  if (!SCENE) return TABLES[t] || []
  if (t === 'roar_messages' && SCENE.msgs) return SCENE.msgs
  if (t === 'roar_topics') return (SCENE.topics || []).map(([id, title], i) => ({ id, title, pos: i, room_id: R(1), created_at: ago(900 - i) }))
  if (t === 'roar_rooms' && SCENE.ends) return TABLES.roar_rooms.map((r) => (r.id === R(2) ? { ...r, ends_at: SCENE.ends } : r))
  return TABLES[t] || []
}
async function answer(route) {
  const rq = route.request()
  const url = new URL(rq.url())
  const p = url.pathname
  const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  if (p.startsWith('/auth/v1/user')) return json(user)
  if (p.startsWith('/auth/v1/')) return json({})
  if (p.startsWith('/realtime/')) return route.abort()
  if (p.endsWith('/roar-unfurl')) return json({ title: 'Summer Cinema · Tonight', site: 'summer-cinema.gr', image: `http://localhost:${PORT}/pics/cinema.webp`, final: 'https://summer-cinema.gr/tonight' })
  if (p.startsWith('/functions/')) return json({})
  if (p.startsWith('/storage/v1/object/sign/')) {
    if (rq.method() === 'POST') {
      const rest = p.replace('/storage/v1/object/sign/', '')
      const body = rq.postDataJSON?.() || {}
      if (body.paths) { const bucket = rest.split('/')[0]; return json(body.paths.map((x) => ({ path: x, signedURL: `/object/sign/${bucket}/${x}?token=t`, error: null }))) }
      return json({ signedURL: `/object/sign/${rest}?token=t` })
    }
    if (p.endsWith('/mix.wav')) {
    const w = await readFile(join(BUILD, 'mix.wav')), m = /bytes=(\d+)-(\d*)/.exec(rq.headers().range || '')
    const a = m ? Number(m[1]) : 0, z = m?.[2] ? Number(m[2]) : w.length - 1
    return route.fulfill({ status: m ? 206 : 200, contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes', ...(m && { 'content-range': `bytes ${a}-${z}/${w.length}` }) }, body: w.subarray(a, z + 1) })
  }
    const name = p.split('/').pop().replace(/^scout-/, '').replace(/(-t)?\.jpg$/, '')
    if (!(name in PICS)) return route.fulfill({ status: 404 })
    const im = await photo(name)
    return im ? route.fulfill({ status: 200, contentType: 'image/webp', body: im }) : route.fulfill({ status: 404 })
  }
  if (p.startsWith('/storage/')) return json([])
  if (p.startsWith('/rest/v1/rpc/')) { const fn = p.split('/').pop(); if (fn === 'roar_list') return json({ rooms: shown(), pins: [], roles: [], mentions: [], seen: [], paused: [], drafts: [] }); if (fn === 'roar_capsule_open') return json(SCENE?.open ? [{ body: SCENE.open, why: 'open' }] : [{ body: null, why: 'locked' }]); return json(fn in RPC ? RPC[fn] : null) }
  if (p.startsWith('/rest/v1/')) {
    if (rq.method() !== 'GET' && rq.method() !== 'HEAD') return json([], 201)
    const t = p.split('/').pop()
    const rows = pick(tableOf(t), url.searchParams)
    const one = /vnd\.pgrst\.object/.test(rq.headers().accept || '')
    if (one) return rows[0] ? json(rows[0]) : json(null)
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'content-range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}` }, body: JSON.stringify(rows) })
  }
  return json({})
}

// ---------- 3. shots ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jsx': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
// the chat of the page's opening, seen from very near
const CLOSE = { viewport: { width: 400, height: 869 }, scale: 3, out: '1200x2607!', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' }
const PHONE = { viewport: { width: 400, height: 869 }, scale: 1.5, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' }
// an iMac's screen is 16:9 (Alex, 5 Dec 2026: "put a MacBook Pro and an iMac")
const IMAC = { viewport: { width: 1600, height: 900 }, scale: 1, desktop: true, out: '1600x900!', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' }
const DESK = { viewport: { width: 1440, height: 900 }, scale: 1600 / 1440, desktop: true, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' }
// B&W, the look Alex wears (27 Dec 2026): what Settings > Appearance > Colour sets with its last dot, on the wallpaper White
// (black by Night), with his folder tabs at the foot. Inter stands in for the iPhone's own face, which is not on this machine.
const LOOK = { theme: 'glass', accent: 'h-bw', accentHex: '', myBubble: '#3AA7E8', background: process.env.LANDING_BG || 'white', wallStrength: Number(process.env.LANDING_WS || 31), font: 'inter', folderOrder: [], folderTabs: 'bottom', footWords: true, savedChat: false, ...JSON.parse(process.env.LANDING_LOOK || '{}') }

let browser
const NEWS_ID = ((await readFile(join(ROOT, 'src/whatsnew.jsx'), 'utf8')).match(/id: '([^']+)'/) || [])[1] || ''
async function shot(name, { hash = '', mode = process.env.LANDING_MODE || 'dark', go, dev = PHONE, store = {}, pro = false, scene = '' } = {}) {
  if (only.length && !only.includes(name)) return
  PRO = pro; SCENE = SCENES[scene] || null
  const ctx = await browser.newContext({ viewport: dev.viewport, deviceScaleFactor: dev.scale, isMobile: !dev.desktop, hasTouch: !dev.desktop, userAgent: dev.ua, serviceWorkers: 'block' })
  await ctx.addInitScript(([s, look, st, phone]) => {
    localStorage.setItem('roarme-auth-2', JSON.stringify(s))
    localStorage.setItem('roarme-prefs', JSON.stringify(look))
    localStorage.setItem('roarme-pro-on', st.__pro ? '1' : '0'); delete st.__pro
    localStorage.setItem('roarme-news-seen', st.__news); delete st.__news
    for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v)
    if (phone) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} }
  }, [session, { ...LOOK, mode, ...SCENE?.pref }, { ...store, __news: NEWS_ID, __pro: pro }, !dev.desktop])
  await ctx.route(`${SB}/**`, answer)
  ctx.on('weberror', () => {})
  const page = await ctx.newPage()
  // an iPhone 18 Pro Max's own top (Dynamic Island) and home line, at this width (62 and 34 points of 440), so the screens
  // sit in the site's phone frame as on the phone itself (Alex, 5 Dec 2026)
  if (!dev.desktop) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 56, bottom: 31, left: 0, right: 0 } }).catch(() => {}) }
  page.on('pageerror', (e) => console.log(`  page error (${name}): ${e.message}`))
  if (process.env.LANDING_DEBUG) { page.on('console', (m) => console.log(`  console ${m.type()}: ${m.text().slice(0, 300)}`)); page.on('requestfailed', (r) => console.log(`  failed ${r.url().slice(0, 160)} ${r.failure()?.errorText}`)) }
  await page.goto(`http://localhost:${PORT}/${hash}`)
  await page.waitForTimeout(3500)
  if (go) await go(page)
  await page.waitForTimeout(1800)
  await page.addStyleTag({ content: '.toast, .whatsnew, .wn-back { display: none !important; }' })
  const png = join(BUILD, `${name}.png`)
  await page.screenshot({ path: png })
  // landing/screens holds WebP pictures (2 Dec: half the weight of the JPEGs): phones 600 x 1303, computers 1600 x 1000;
  // the Overview also as a JPEG, the page's link picture (og:image), which some apps do not read as WebP
  const size = dev.out || (dev.desktop ? '1600x1000!' : '600x1303!')
  execFileSync('convert', [png, '-resize', size, '-quality', '82', '-strip', join(OUT, `${name}.webp`)])
  if (name === 'desk-pro-overview') execFileSync('convert', [png, '-resize', size, '-quality', '86', '-strip', join(OUT, `${name}.jpg`)])
  console.log(`shot ${name}`)
  await ctx.close()
}

const click = (sel, text) => async (page) => {
  const loc = text ? page.locator(sel, { hasText: text }).first() : page.locator(sel).first()
  await loc.click({ timeout: 4000 }).catch((e) => console.log(`  no ${sel} ${text || ''}: ${e.message.split('\n')[0]}`))
  await page.waitForTimeout(1200)
}
const hold = (sel) => async (page) => { const b = await page.locator(sel).first().boundingBox(); if (!b) return; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up(); await page.waitForTimeout(500) }
const seq = (...fs) => async (page) => { for (const f of fs) await f(page) }

await build()
execFileSync('convert', [join(ROOT, 'scripts/landing-pics/sofia.webp'), '-resize', '768x768', '-quality', '88', join(BUILD, 'tour-sofia.jpg')])
await mkdir(join(BUILD, 'pics'), { recursive: true })
execFileSync('cp', [join(ROOT, 'scripts/landing-pics/cinema.webp'), join(BUILD, 'pics/cinema.webp')])
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=8000:duration=204', join(BUILD, 'mix.wav')])
await mkdir(OUT, { recursive: true })
const server = createServer(async (q, s) => {
  let f = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  if (f.endsWith('/')) f += 'index.html'
  try { const body = await readFile(join(BUILD, f)); s.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); s.end(body) } catch { s.writeHead(404); s.end() }
}).listen(PORT)
browser = await chromium.launch()

const calls_ = (page) => page.locator('.foot-calls, [data-tab="calls"]').first().click().catch(() => {})
const proFolder = click('.tabs button, .wheel-box button', 'JECTS')
const chan = (key) => ({ [`roarme-chan-${PROJ}`]: key })

await shot('phone-chats')
await shot('phone-chat', { hash: `#c=${R(1)}` })
await shot('hero-chat', { hash: `#c=${R(1)}`, dev: CLOSE, scene: 'lions', store: { [`roarme-chan-${R(1)}`]: 't:posters' } })
const posters = { hash: `#c=${R(1)}`, store: { [`roarme-chan-${R(1)}`]: 't:posters' } }
await shot('look-dark', { ...posters, scene: 'lions' })
await shot('look-light', { ...posters, scene: 'lions', mode: 'light' })
await shot('look-claws', { ...posters, scene: 'lionsClaws', mode: 'light' })
await shot('phone-group', { hash: `#c=${R(2)}` })
await shot('phone-calls', { go: async (page) => { await calls_(page); await page.waitForTimeout(1200) } })
await shot('phone-day', { mode: 'light', hash: `#c=${R(1)}` })
await shot('phone-pro-list', { pro: true, go: proFolder })
await shot('phone-pro-chat', { pro: true, hash: `#c=${PROJ}`, store: chan('pre') })
await shot('phone-pro-page', { pro: true, hash: `#c=${PROJ}`, store: chan('pre'), go: click('.head-sw button, .prw-sw2 button', 'Project') })
await shot('desk-chat', { hash: `#c=${R(1)}`, dev: DESK })
await shot('desk-imac', { hash: `#c=${R(1)}`, dev: IMAC })
await shot('desk-dark', { hash: `#c=${R(2)}`, dev: DESK })
await shot('desk-pro-overview', { pro: true, hash: `#c=${PROJ}`, dev: DESK, store: chan('pre') })
await shot('desk-pro-tasks', { pro: true, hash: `#c=${PROJ}`, dev: DESK, store: chan('pre'), go: click('.prw-bar button, .prw-tabs button', 'Tasks') })
await shot('desk-pro-locations', { pro: true, hash: `#c=${PROJ}`, dev: DESK, store: chan('pre'), go: click('.prw-bar button, .prw-tabs button', 'Locations') })
await shot('desk-pro-files', { pro: true, hash: `#c=${PROJ}`, dev: DESK, store: chan('pre'), go: click('.prw-bar button, .prw-tabs button', 'Files') })

// the tour (Alex, 1 Dec: "a full tour of the app with pictures")
const foot = (cls) => async (page) => { await page.locator(`.foot .${cls}`).first().click().catch(() => {}); await page.waitForTimeout(1200) }
const settingsRow = (text) => seq(foot('foot-settings'), click('.set-row, .set-body button, .settings button', text))
const plusSheet = click('.compose button[aria-label="Photo, video or file"], button[aria-label="Photo, video or file"]')
await shot('tour-contacts', { go: foot('foot-contacts') })
await shot('tour-contact', { go: seq(foot('foot-contacts'), click('.contacts-list .contact', 'Alex Kayne')) })
await shot('tour-style', { go: seq(foot('foot-contacts'), click('.contacts-list .contact', 'Alex Kayne'), click('.cc-top .pill-btn', 'Edit'), click('.bk-style'), click('.lk-tabs button', 'Backdrop')) })
await shot('tour-attach', { hash: `#c=${R(1)}`, go: plusSheet })
await shot('tour-files', { hash: `#c=${R(1)}`, go: seq(plusSheet, click('.as-tabs button', 'Files')) })
await shot('tour-format', { hash: `#c=${R(1)}`, store: { 'roarme-prefs': JSON.stringify({ ...LOOK, mode: process.env.LANDING_MODE || 'dark', fmtBar: true }) }, go: async (page) => {
  const box = page.locator('.compose textarea').first(); await box.click().catch(() => {}); await box.type('Wrap at 6, then 𝗽𝗶𝘇𝘇𝗮 on me 🍕', { delay: 10 }).catch(() => {}); await page.waitForTimeout(900)
} })
await shot('tour-settings', { go: foot('foot-settings') })
await shot('tour-appearance', { go: settingsRow('Appearance') })
await shot('tour-devices', { go: settingsRow('Devices') })
await shot('tour-newgroup', { go: seq(click('.side-head button[aria-label="New"], .side-head .round:last-child'), click('.menu button', 'New group')) })

// what other messengers rarely have (Alex, 26 Dec 2026: "the functions others do not have, first")
await shot('only-locked', { scene: 'locked', hash: `#c=${R(1)}` })
await shot('only-opened', { scene: 'opened', hash: `#c=${R(1)}`, go: async (page) => {
  await page.context().grantPermissions(['geolocation']); await page.context().setGeolocation({ latitude: 37.35, longitude: 23.46 }); await click('.cap-here')(page)
} })
await shot('only-topics', { scene: 'topics', hash: `#c=${R(1)}`, store: { [`roarme-chan-${R(1)}`]: 't:trip' } })
await shot('only-topics-2', { scene: 'topics', hash: `#c=${R(1)}`, store: { [`roarme-chan-${R(1)}`]: 't:work' } })
await shot('only-ends', { scene: 'ends', hash: `#c=${R(2)}`, go: click('.head-card') })
await shot('only-urgent', { scene: 'urgent', hash: `#c=${R(7)}`, go: async (page) => {
  await page.locator('.compose textarea').first().fill('Tell the neighbours!'); await page.waitForTimeout(500)
  const b = await page.locator('.compose button[aria-label="Send"]').first().boundingBox(); if (!b) return
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y - 40, { steps: 6 }); await page.mouse.move(b.x + b.width / 2, b.y - 110, { steps: 8 })
} })
await shot('only-song-chat', { scene: 'song', hash: `#c=${R(3)}` })
await shot('only-song', { scene: 'song', hash: `#c=${R(3)}`, go: async (page) => {
  await click('.voice-btn, .mt-play, .file .play, .music button')(page); await page.waitForTimeout(900)
  await click('.now-mini, .room-head button[aria-label*="laying"], .room-head button[title*="laying"]')(page); await page.waitForTimeout(900)
  await click('.rpl-nrow', 'Second voice')(page); await click('.bpx-play')(page)
  await page.locator('.bpx-in').evaluate((e) => { e.scrollTop = 0 })
} })
await shot('only-claws', { scene: 'roar', mode: 'light', hash: `#c=${R(1)}` })
await shot('only-repeat', { hash: `#c=${R(7)}`, go: seq(async (page) => { await page.locator('.compose textarea').first().fill('Happy Friday everyone 🎉') }, hold('.compose button[aria-label="Send"]'), click('.send-menu button', 'Schedule Message'), click('.srep button', 'Week')) })

await browser.close()
server.close()
