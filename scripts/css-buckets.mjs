/* Makes the built stylesheet quick to match (22 Dec 2026). A browser finds the rules of an element by the class, id or tag at
   a selector's right end; one that ends in `:is(.a, .b)` has none, so it is tried on every element of the page. RoarMe had
   some 500 such tries for each element, and opening a chat paid for them. At build time `x :is(.a, .b):hover` is written out
   as `x .a:hover, x .b:hover`. The meaning and the weight stay: :is() weighs as its heaviest part, so a lighter one gets
   `:not(.z)` or `:not(z)`, true for every element, to weigh the same; what cannot be written out exactly stays in its :is(). The sources are not
   touched: keep writing :is() there. */
export const splitTop = (s, sep) => {
  const out = []; let d = 0, q = '', from = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '\\') { i++; continue }
    if (q) { if (c === q) q = ''; continue }
    if (c === '"' || c === "'") q = c
    else if (c === '(' || c === '[') d++
    else if (c === ')' || c === ']') d--
    else if (!d && c === sep) { out.push(s.slice(from, i)); from = i + 1 }
  }
  out.push(s.slice(from)); return out
}
// a compound's parts: .a #b tag * [x] :p(...) ::pe
const PART = /^(\.(?:\\.|[\w-]|[^\x00-\x7f])+|#(?:\\.|[\w-])+|\*|[a-zA-Z][\w-]*|&)/
export function parts(s) {
  const out = []
  while (s) {
    let m = s.match(PART)
    if (m) { out.push(m[0]); s = s.slice(m[0].length); continue }
    if (s[0] !== '[' && s[0] !== ':') return null
    let i = 0
    if (s[0] === ':') { m = s.match(/^::?[a-zA-Z-]+/); if (!m) return null; i = m[0].length }
    if (s[i] === '(' || s[i] === '[') { let d = 0, q = ''; for (; i < s.length; i++) { const c = s[i]; if (c === '\\') { i++; continue } if (q) { if (c === q) q = ''; continue } if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') { d--; if (!d) { i++; break } } } if (d) return null }
    out.push(s.slice(0, i)); s = s.slice(i)
  }
  return out
}
// a complex selector as [compound, combinator, compound, …]
export function chain(s) {
  const out = []; let cur = '', d = 0, q = ''
  s = s.trim()
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '\\') { cur += c + (s[++i] || ''); continue }
    if (q) { cur += c; if (c === q) q = ''; continue }
    if (c === '"' || c === "'") { q = c; cur += c; continue }
    if (c === '(' || c === '[') d++
    if (c === ')' || c === ']') d--
    if (!d && /[\s>+~]/.test(c)) { let j = i, w = ''; while (j < s.length && /[\s>+~]/.test(s[j])) w += s[j++]; out.push(cur, w.trim() || ' '); cur = ''; i = j - 1; continue }
    cur += c
  }
  out.push(cur); return out.some((x, i) => i % 2 === 0 && !x) ? null : out
}
const add = (a, b) => a.map((x, i) => x + b[i])
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
export function weight(sel) {
  const ch = chain(sel); if (!ch) return null
  let w = [0, 0, 0]
  for (let i = 0; i < ch.length; i += 2) {
    const ps = parts(ch[i]); if (!ps) return null
    for (const p of ps) {
      if (p === '*' || p === '&') continue
      if (p[0] === '#') w = add(w, [1, 0, 0])
      else if (p[0] === '.' || p[0] === '[') w = add(w, [0, 1, 0])
      else if (p.startsWith('::')) return null
      else if (p[0] === ':') {
        const f = p.match(/^:([a-z-]+)\((.*)\)$/s)
        if (!f) { if (/^:(before|after|first-line|first-letter)$/.test(p)) return null; w = add(w, [0, 1, 0]); continue }
        if (f[1] === 'where') continue
        if (/^(is|not|has|matches)$/.test(f[1])) { const l = splitTop(f[2], ',').map((x) => weight(x.trim().replace(/^[>+~]\s*/, ''))); if (l.some((x) => !x)) return null; w = add(w, l.sort(cmp).pop()) }
        else if (/^nth-/.test(f[1]) && /\bof\b/.test(f[2])) return null
        else w = add(w, [0, 1, 0])
      } else w = add(w, [0, 0, 1])
    }
  }
  return w
}
const keyed = (ps) => ps.some((p) => /^[.#a-zA-Z]/.test(p))
export function spread(sel) {
  const ch = chain(sel); if (!ch || /&/.test(sel)) return [sel]
  const end = parts(ch[ch.length - 1]); if (!end) return [sel]
  if (keyed(end)) return [sel]
  const at = end.findIndex((p) => p.startsWith(':is(')); if (at < 0) return [sel]
  const args = splitTop(end[at].slice(4, -1), ',').map((x) => x.trim())
  const ws = args.map(weight); if (ws.some((x) => !x)) return [sel]
  const top = [...ws].sort(cmp).pop()
  const before = ch.slice(0, -1).join('').length ? ch.slice(0, -1).map((x, i) => (i % 2 ? (x === ' ' ? ' ' : ` ${x} `) : x)).join('') : ''
  const pre = end.slice(0, at).filter((p) => p !== '*').join(''), post = end.slice(at + 1).join('')
  // `html… :is(.a > b)`: anything is under <html>, so .a > b may stand by itself; under any other box it may not
  const free = ch.length === 1 || (ch.length === 3 && ch[1] === ' ' && /^(html|:root)(?![\w-])/.test(ch[0]))
  const out = [], rest = []
  args.forEach((a, i) => {
    const ac = chain(a), last = ac && parts(ac[ac.length - 1])
    if (!last || !keyed(last) || (ac.length > 1 && !free) || ws[i][0] !== top[0] || ws[i][1] > top[1] || ws[i][2] > top[2] || /:-|::/.test(a)) { rest.push(a); return }
    const pad = ':not(.z)'.repeat(top[1] - ws[i][1]) + ':not(z)'.repeat(top[2] - ws[i][2]) // true for every element; only weighs
    const head = ac.slice(0, -1).map((x, k) => (k % 2 ? (x === ' ' ? ' ' : ` ${x} `) : x)).join('')
    out.push(`${before}${head}${last.join('')}${pad}${pre}${post}`)
  })
  if (!out.length) return [sel]
  if (rest.length) {
    if (!rest.some((a) => cmp(weight(a), top) === 0)) rest.push(args[ws.findIndex((w) => cmp(w, top) === 0)])
    return [...out.flatMap(spread), `${before}${pre}:is(${rest.join(', ')})${post}`]
  }
  return out.flatMap(spread)
}
export default function cssBuckets() {
  return {
    name: 'roarme-css-buckets', apply: 'build', enforce: 'post',
    async generateBundle(_o, bundle) {
      const { default: postcss } = await import('postcss')
      for (const f of Object.values(bundle)) {
        if (f.type !== 'asset' || !/\.css$/.test(f.fileName)) continue
        const root = postcss.parse(String(f.source))
        root.walkRules((r) => {
          if (r.parent?.type === 'atrule' && /keyframes$/.test(r.parent.name)) return
          if (!r.selector.includes(':is(')) return
          r.selector = [...new Set(splitTop(r.selector, ',').flatMap((x) => spread(x.trim())))].join(',')
        })
        f.source = root.toString()
      }
    },
  }
}
