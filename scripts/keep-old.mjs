// The files of the versions before stay online (Alex, 27 Dec 2026: "I press RoarMe Pro and the whole chat goes out and comes back").
// Every build gives its pieces new names, and GitHub Pages keeps only what the last deploy holds: an app left open since the
// version before asked for a piece that was gone, and could only load itself again. So before a deploy the js and css of what is
// online now are kept (.kept, held between runs by the workflow's cache) and put beside the new ones, for a week.
//   node scripts/keep-old.mjs <the new assets folder> [the app's address]
import fs from 'fs'
import path from 'path'

const [OUT, SITE = 'https://roarme.app/app/'] = process.argv.slice(2)
const KEPT = '.kept', DAYS = 7, MAX = 300e6 // Pages takes 1 GB in all
const NAME = /[\w.-]+-[\w-]{8}\.(?:js|css)\b/g
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); return r.ok ? r.text() : null }

fs.mkdirSync(KEPT, { recursive: true })
try {
  // from the page to its pieces, and from each to the ones it names
  let next = (await get(`${SITE}?keep=${Date.now()}`))?.match(NAME) || []
  const seen = new Set()
  while (next.length) {
    const now = [...new Set(next)].filter((n) => !seen.has(n))
    now.forEach((n) => seen.add(n))
    next = (await Promise.all(now.map(async (n) => {
      const text = await get(`${SITE}assets/${n}`)
      if (text === null) return []
      fs.writeFileSync(path.join(KEPT, n), text)
      return text.match(NAME) || []
    }))).flat()
  }
} catch (e) { console.log(`what is online now was not all kept: ${e.message}`) } // never holds a deploy back

let size = 0, put = 0
const files = fs.readdirSync(KEPT).map((n) => ({ n, ...(({ mtimeMs, size: s }) => ({ at: mtimeMs, s }))(fs.statSync(path.join(KEPT, n))) })).sort((a, b) => b.at - a.at)
for (const f of files) {
  size += f.s
  const from = path.join(KEPT, f.n), to = path.join(OUT, f.n)
  if (Date.now() - f.at > DAYS * 864e5 || size > MAX) { fs.rmSync(from); continue }
  if (!fs.existsSync(to)) { fs.copyFileSync(from, to); put += 1 }
}
console.log(`${put} files of versions before put beside the new ones (${files.length} kept)`)
