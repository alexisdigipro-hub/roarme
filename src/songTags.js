/* A song that is saved carries the name, the artist and the cover it was given in RoarMe (Alex, 28 Dec 2026: "I gave it a photo
   and another title, and when I saved it, it did not take them"). They are written inside the file as every player reads them:
   ID3 in an MP3, a WAV and an AIFF, the iTunes atoms in an M4A, Vorbis comments in a FLAC. The sound itself is never touched,
   and only the headers are read into memory. A kind not known here comes back as it was. */
const enc = new TextEncoder()
const lat = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255)
const str = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n))
const be32 = (n) => Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n)
const le32 = (n) => Uint8Array.of(n, n >>> 8, n >>> 16, n >>> 24)
const sync = (n) => Uint8Array.of((n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127)
const unsync = (b, at) => (b[at] << 21) | (b[at + 1] << 14) | (b[at + 2] << 7) | b[at + 3]
const u32 = (b, at) => new DataView(b.buffer, b.byteOffset).getUint32(at)
const u32le = (b, at) => new DataView(b.buffer, b.byteOffset).getUint32(at, true)
const join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o }
const read = async (blob, from, to) => new Uint8Array(await blob.slice(from, to).arrayBuffer())

/* ---------- ID3 ---------- */
const utf16 = (s) => { const o = new Uint8Array(2 + s.length * 2); o[0] = 255; o[1] = 254; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); o[2 + i * 2] = c & 255; o[3 + i * 2] = c >> 8 } return o }
// the frames of a tag that stay: all but the ones written again. A tag of a rare build (unsynchronised, extended, v2.2) is let go
function keptFrames(tag, out) {
  const v = tag[3]
  if ((v !== 3 && v !== 4) || tag[5]) return []
  const end = Math.min(tag.length, 10 + unsync(tag, 6)), keep = []
  for (let i = 10; i + 10 <= end && tag[i];) {
    const id = str(tag, i, 4), n = v === 4 ? unsync(tag, i + 4) : u32(tag, i + 4)
    if (!/^[A-Z0-9]{4}$/.test(id) || n <= 0 || i + 10 + n > end) break
    if (!out.has(id)) keep.push(tag.slice(i, i + 10 + n))
    i += 10 + n
  }
  return keep
}
function id3({ title, artist, pic }, old) {
  const v = old?.[3] === 4 ? 4 : 3
  const frame = (id, body) => join(lat(id), v === 4 ? sync(body.length) : be32(body.length), Uint8Array.of(0, 0), body)
  const made = []
  if (title) made.push(frame('TIT2', join(Uint8Array.of(1), utf16(title))))
  if (artist) made.push(frame('TPE1', join(Uint8Array.of(1), utf16(artist))))
  if (pic) made.push(frame('APIC', join(Uint8Array.of(0), lat(pic.type), Uint8Array.of(0, 3, 0), pic.bytes)))
  const body = join(...made, ...(old ? keptFrames(old, new Set([title && 'TIT2', artist && 'TPE1', pic && 'APIC'])) : []))
  return join(lat('ID3'), Uint8Array.of(v, 0, 0), sync(body.length), body)
}
const isId3 = (b) => b.length >= 10 && str(b, 0, 3) === 'ID3'

async function mp3(blob, m) {
  const h = await read(blob, 0, 10)
  const cut = isId3(h) ? 10 + unsync(h, 6) + (h[5] & 16 ? 10 : 0) : 0
  return [id3(m, cut ? await read(blob, 0, cut) : null), blob.slice(cut)]
}

/* ---------- WAV and AIFF: chunks one after the other; the tag is one more at the end ---------- */
async function chunks(blob, little, drop = []) {
  const parts = [], size = little ? u32le : u32
  let old = null, at = 12, said = null
  while (at + 8 <= blob.size) {
    const h = await read(blob, at, at + 8), id = str(h, 0, 4)
    const n = Math.min(size(h, 4), blob.size - at - 8), end = Math.min(blob.size, at + 8 + n + (n & 1))
    if (id.toLowerCase() === 'id3 ') old = await read(blob, at + 8, at + 8 + n)
    else if (id === 'LIST' && str(await read(blob, at + 8, at + 12), 0, 4) === 'INFO') said = await read(blob, at + 12, at + 8 + n)
    else if (!drop.includes(id)) parts.push(blob.slice(at, end), ...((end - at) & 1 ? [new Uint8Array(1)] : []))
    at = end
  }
  return { parts, said, old: old && isId3(old) ? old : null }
}
const even = (b) => (b.length & 1 ? join(b, new Uint8Array(1)) : b)
const total = (parts) => parts.reduce((n, p) => n + (p.size ?? p.length), 0)
async function wav(blob, m) {
  const { parts, old, said } = await chunks(blob, true)
  const kept = [] // what else the file says of itself (album, year) stays
  for (let i = 0; said && i + 8 <= said.length;) { const n = u32le(said, i + 4), id = str(said, i, 4); if (i + 8 + n > said.length) break; if (!(id === 'INAM' && m.title) && !(id === 'IART' && m.artist)) kept.push(even(said.slice(i, i + 8 + n))); i += 8 + n + (n & 1) }
  const info = (id, s) => { const b = join(enc.encode(s), new Uint8Array(1)); return s ? even(join(lat(id), le32(b.length), b)) : new Uint8Array(0) }
  const list = join(lat('INFO'), info('INAM', m.title), info('IART', m.artist), ...kept), tag = id3(m, old)
  const all = [...parts, join(lat('LIST'), le32(list.length), list), even(join(lat('id3 '), le32(tag.length), tag))]
  return [join(lat('RIFF'), le32(4 + total(all)), lat('WAVE')), ...all]
}
async function aiff(blob, m, form) {
  const { parts, old } = await chunks(blob, false, [m.title && 'NAME', m.artist && 'AUTH'])
  const tag = id3(m, old), all = [...parts, even(join(lat('ID3 '), be32(tag.length), tag))]
  return [join(lat('FORM'), be32(4 + total(all)), lat(form)), ...all]
}

/* ---------- FLAC ---------- */
async function flac(blob, m) {
  const keep = []
  let at = 4, last = false, said = []
  let vendor = enc.encode('RoarMe')
  while (!last) {
    const h = await read(blob, at, at + 4), type = h[0] & 127, n = (h[1] << 16) | (h[2] << 8) | h[3]
    if (h.length < 4 || at + 4 + n > blob.size) return null
    last = !!(h[0] & 128)
    if (type === 4) {
      const b = await read(blob, at + 4, at + 4 + n)
      let i = 4 + u32le(b, 0)
      vendor = b.slice(4, i)
      const count = u32le(b, i); i += 4
      for (let k = 0; k < count && i + 4 <= n; k++) { const l = u32le(b, i); said.push(b.slice(i + 4, i + 4 + l)); i += 4 + l }
    } else if (type !== 1 && !(type === 6 && m.pic)) keep.push({ type, body: blob.slice(at + 4, at + 4 + n), n })
    at += 4 + n
  }
  const gone = [m.title && 'TITLE=', m.artist && 'ARTIST='].filter(Boolean)
  said = said.filter((x) => { const s = new TextDecoder().decode(x).toUpperCase(); return !gone.some((g) => s.startsWith(g)) })
  if (m.title) said.push(enc.encode(`TITLE=${m.title}`))
  if (m.artist) said.push(enc.encode(`ARTIST=${m.artist}`))
  const vc = join(le32(vendor.length), vendor, le32(said.length), ...said.flatMap((x) => [le32(x.length), x]))
  keep.push({ type: 4, body: vc, n: vc.length })
  if (m.pic) { const t = lat(m.pic.type), b = join(be32(3), be32(t.length), t, be32(0), new Uint8Array(16), be32(m.pic.bytes.length), m.pic.bytes); if (b.length < 1 << 24) keep.push({ type: 6, body: b, n: b.length }) }
  return [lat('fLaC'), ...keep.flatMap((k, i) => [Uint8Array.of(k.type | (i === keep.length - 1 ? 128 : 0), k.n >> 16, k.n >> 8, k.n), k.body]), blob.slice(at)]
}

/* ---------- M4A: moov > udta > meta > ilst; when moov stands before the sound, the places of the sound move with it ---------- */
const box = (id, ...p) => { const b = join(...p); return join(be32(8 + b.length), lat(id), b) }
function kids(b, from = 0) {
  const out = []
  for (let i = from; i + 8 <= b.length;) { const n = u32(b, i); if (n < 8 || i + n > b.length) break; out.push({ id: str(b, i + 4, 4), all: b.subarray(i, i + n), in: b.subarray(i + 8, i + n) }); i += n }
  return out
}
const INSIDE = new Set(['trak', 'mdia', 'minf', 'stbl'])
function shift(b, after, by) { // in place: every stco / co64 inside
  for (const k of kids(b)) {
    if (INSIDE.has(k.id)) shift(k.in, after, by)
    else if (k.id === 'stco' || k.id === 'co64') {
      const v = new DataView(k.in.buffer, k.in.byteOffset), n = v.getUint32(4), wide = k.id === 'co64'
      for (let i = 0; i < n; i++) {
        const at = 8 + i * (wide ? 8 : 4), was = wide ? Number(v.getBigUint64(at)) : v.getUint32(at)
        if (was >= after) { if (wide) v.setBigUint64(at, BigInt(was + by)); else v.setUint32(at, was + by) }
      }
    }
  }
}
async function m4a(blob, m) {
  let at = 0, moov = null
  while (at + 8 <= blob.size) {
    const h = await read(blob, at, at + 16), id = str(h, 4, 4)
    let n = u32(h, 0)
    if (n === 1 && h.length === 16) n = u32(h, 8) * 2 ** 32 + u32(h, 12)
    if (n === 0) n = blob.size - at
    if (n < 8 || id === 'moof') return null // in pieces (a stream saved): left as it is
    if (id === 'moov') moov = { at, n }
    at += n
  }
  if (!moov) return null
  const old = kids((await read(blob, moov.at, moov.at + moov.n)).subarray(8))
  const udta = kids(old.find((k) => k.id === 'udta')?.in || new Uint8Array(0))
  const meta = udta.find((k) => k.id === 'meta')
  const items = meta ? kids(kids(meta.in, 4).find((k) => k.id === 'ilst')?.in || new Uint8Array(0)) : []
  const NAM = '\u00a9nam', ART = '\u00a9ART'
  const data = (kind, b) => box('data', be32(kind), be32(0), b)
  const again = new Set([m.title && NAM, m.artist && ART, m.pic && 'covr'])
  const ilst = box('ilst',
    ...(m.title ? [box(NAM, data(1, enc.encode(m.title)))] : []), ...(m.artist ? [box(ART, data(1, enc.encode(m.artist)))] : []),
    ...(m.pic ? [box('covr', data(m.pic.type === 'image/png' ? 14 : 13, m.pic.bytes))] : []), ...items.filter((k) => !again.has(k.id)).map((k) => k.all))
  const hdlr = box('hdlr', new Uint8Array(8), lat('mdirappl'), new Uint8Array(9))
  const made = box('moov', ...old.filter((k) => k.id !== 'udta').map((k) => k.all),
    box('udta', ...udta.filter((k) => k.id !== 'meta').map((k) => k.all), box('meta', new Uint8Array(4), hdlr, ilst)))
  const end = moov.at + moov.n
  if (made.length !== moov.n) shift(made.subarray(8), end, made.length - moov.n)
  return [blob.slice(0, moov.at), made, blob.slice(end)]
}

/* blob -> a blob with the words and the cover inside, or the same blob when its kind is not known. pic: { type, bytes } */
export async function tagSong(blob, m) {
  if (!m.title && !m.artist && !m.pic) return blob
  const h = await read(blob, 0, 12), a = str(h, 0, 4), b = str(h, 4, 4), c = str(h, 8, 4)
  const parts = a === 'RIFF' && c === 'WAVE' ? await wav(blob, m)
    : a === 'FORM' && (c === 'AIFF' || c === 'AIFC') ? await aiff(blob, m, c)
      : a === 'fLaC' ? await flac(blob, m)
        : b === 'ftyp' ? await m4a(blob, m)
          : isId3(h) || (h[0] === 255 && (h[1] & 0xe6) === 0xe2) ? await mp3(blob, m) : null // 0xe2: MPEG layer III, so not a bare AAC
  return parts ? new Blob(parts, { type: blob.type }) : blob
}
