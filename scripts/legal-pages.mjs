// The Privacy Policy and the Terms as plain pages, roarme.app/privacy/ and roarme.app/terms/ (Alex, 18 Dec 2026, after
// Meta restricted the roarme.app link: its crawler runs no JavaScript and saw only the app's sign-in, never the text).
// The words come from src/legal.jsx itself (DOCS, UPDATED, FIRM, CONTACT), so the pages never drift from what the app shows.
//   node scripts/legal-pages.mjs <out dir>      (pages.yml runs it on dist after the landing page is laid at the root)
import fs from 'fs'
import path from 'path'

const src = fs.readFileSync(new URL('../src/legal.jsx', import.meta.url), 'utf8')
const grab = (name, end) => {
  const a = src.indexOf(`const ${name} =`)
  const b = src.indexOf(end, a)
  if (a < 0 || b < 0) throw new Error(`legal.jsx: ${name} not found`)
  return src.slice(a + `const ${name} =`.length, b).trim().replace(/;$/, '')
}
const UPDATED = new Function(`return (${grab('UPDATED', '\n// The company')})`)()
const FIRM = new Function(`return (${grab('FIRM', '\nconst CONTACT')})`)()
const CONTACT = new Function(`return (${grab('CONTACT', '\nconst DOCS')})`)()
const DOCS = new Function('CONTACT', 'UPDATED', 'FIRM', `return (${grab('DOCS', '\nconst lang')})`)(CONTACT, UPDATED, FIRM)

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const out = path.resolve(process.argv[2] || 'dist')

for (const doc of ['privacy', 'terms']) {
  const d = DOCS[doc].en
  const other = doc === 'privacy' ? 'terms' : 'privacy'
  const body = d.sections.map(([h, ps]) => `<section><h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('\n')
  const desc = esc(d.lead.slice(0, 155))
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.title)} · RoarMe</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://roarme.app/${doc}/">
<meta property="og:type" content="article">
<meta property="og:site_name" content="RoarMe">
<meta property="og:url" content="https://roarme.app/${doc}/">
<meta property="og:title" content="${esc(d.title)} · RoarMe">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="https://roarme.app/og.jpg">
<link rel="icon" href="/icon.png">
<link rel="stylesheet" href="/site.css">
</head>
<body class="doc">
<header class="top"><a class="mark" href="/">ROAR<b>ME</b></a><a class="pill" href="/app/">Open RoarMe</a></header>
<main class="paper">
<h1>${esc(d.title)}</h1>
<p class="date">Last updated: ${esc(UPDATED.en)}</p>
<p class="lead">${esc(d.lead)}</p>
${body}
<p class="ask">Questions: <a href="mailto:${esc(CONTACT)}">${esc(CONTACT)}</a></p>
<a class="pill" href="/${other}/">${esc(DOCS[other].en.title)} →</a>
</main>
<footer class="site-foot"><span>RoarMe by The Mad Lions · Athens, Greece</span><a href="mailto:support@roarme.app">support@roarme.app</a><nav><a href="/privacy/">Privacy Policy</a><a href="/terms/">Terms</a><a href="/download/">Download</a></nav></footer>
</body>
</html>
`
  fs.mkdirSync(path.join(out, doc), { recursive: true })
  fs.writeFileSync(path.join(out, doc, 'index.html'), html)
  console.log(`${doc}: ${d.sections.length} sections`)
}
