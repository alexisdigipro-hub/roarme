// RoarMe's backup outside Supabase (Alex, 22 Dec 2026: our copies lived in the very database they protect, and had no
// photos or files). Called by pg_cron only (the Vault secret in x-roar-cron, as roar-cleanup). Into Cloudflare R2's private
// bucket roarme-offsite go: db/<day>.json.gz, the night's roar_backups copy (60 days kept), and files/<bucket>/<name>, every
// photo and file of roar-files, roar-avatars and roar-walls, once each. What people delete leaves R2 too, 30 days later.
// It works for at most 100 s a call and goes on at the next; roar_offsite (supabase/offsite-backup.sql) remembers what is there.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { AwsClient } from 'npm:aws4fetch@1.0.20'

const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } })
const account = ((Deno.env.get('R2_ACCOUNT_ID') || '').match(/[0-9a-f]{32}/i) || [''])[0]
const r2 = new AwsClient({ accessKeyId: Deno.env.get('R2_ACCESS_KEY_ID') || '', secretAccessKey: Deno.env.get('R2_SECRET_ACCESS_KEY') || '', service: 's3', region: 'auto' })
const base = `https://${account}.r2.cloudflarestorage.com/roarme-offsite`
const at = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
const PART = 16 * 1024 * 1024

async function put(key: string, body: Uint8Array, type = 'application/octet-stream') {
  const r = await r2.fetch(at(key), { method: 'PUT', body, headers: { 'Content-Type': type } })
  if (!r.ok) throw new Error(`R2 ${r.status} ${(await r.text()).slice(0, 160)}`)
  await r.body?.cancel()
}
// a big file goes in pieces, so it is never whole in memory
async function putBig(key: string, url: string, size: number, type: string) {
  const start = await r2.fetch(`${at(key)}?uploads`, { method: 'POST', headers: { 'Content-Type': type } })
  const id = ((await start.text()).match(/<UploadId>(.+?)<\/UploadId>/) || [])[1]
  if (!id) throw new Error(`R2 ${start.status}`)
  const tags: string[] = []
  try {
    for (let i = 0; i * PART < size; i++) {
      const from = i * PART, to = Math.min(size, from + PART) - 1
      const g = await fetch(url, { headers: { Range: `bytes=${from}-${to}` } })
      const bytes = new Uint8Array(await g.arrayBuffer())
      if (g.status !== 206 || bytes.length !== to - from + 1) throw new Error(`read ${g.status}`)
      const p = await r2.fetch(`${at(key)}?partNumber=${i + 1}&uploadId=${encodeURIComponent(id)}`, { method: 'PUT', body: bytes })
      if (!p.ok) throw new Error(`R2 ${p.status}`)
      tags.push(p.headers.get('etag') || ''); await p.body?.cancel()
    }
    const done = await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(id)}`, { method: 'POST', body: `<CompleteMultipartUpload>${tags.map((t, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${t}</ETag></Part>`).join('')}</CompleteMultipartUpload>` })
    const said = await done.text()
    if (!done.ok || /<Error>/.test(said)) throw new Error(`R2 ${done.status}`)
  } catch (e) {
    await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
    throw e
  }
}
// words as they come, squeezed and sent in pieces: the whole is never in memory, however big it is
async function putWords(key: string, words: () => AsyncGenerator<string>) {
  const enc = new TextEncoder(), it = words()
  const src = new ReadableStream<Uint8Array>({ async pull(c) { try { const { value, done } = await it.next(); if (done) c.close(); else c.enqueue(enc.encode(value)) } catch (e) { c.error(e) } } })
  const rd = src.pipeThrough(new CompressionStream('gzip')).getReader()
  let bits: Uint8Array[] = [], held = 0, total = 0, id = ''
  const tags: string[] = []
  const take = (n: number) => { const o = new Uint8Array(n); let p = 0; while (p < n) { const b = bits[0], m = Math.min(b.length, n - p); o.set(b.subarray(0, m), p); p += m; if (m === b.length) bits.shift(); else bits[0] = b.subarray(m) } held -= n; return o }
  const send = async (body: Uint8Array) => {
    const p = await r2.fetch(`${at(key)}?partNumber=${tags.length + 1}&uploadId=${encodeURIComponent(id)}`, { method: 'PUT', body })
    if (!p.ok) throw new Error(`R2 ${p.status}`)
    tags.push(p.headers.get('etag') || ''); await p.body?.cancel()
  }
  try {
    for (;;) {
      const { value, done } = await rd.read()
      if (done) break
      bits.push(value); held += value.length; total += value.length
      while (held > PART) {
        if (!id) {
          const st = await r2.fetch(`${at(key)}?uploads`, { method: 'POST', headers: { 'Content-Type': 'application/gzip' } })
          id = ((await st.text()).match(/<UploadId>(.+?)<\/UploadId>/) || [])[1] || ''
          if (!id) throw new Error(`R2 ${st.status}`)
        }
        await send(take(PART))
      }
    }
    if (!id) { await put(key, take(held), 'application/gzip'); return total }
    await send(take(held))
    const fin = await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(id)}`, { method: 'POST', body: `<CompleteMultipartUpload>${tags.map((t, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${t}</ETag></Part>`).join('')}</CompleteMultipartUpload>` })
    const said = await fin.text()
    if (!fin.ok || /<Error>/.test(said)) throw new Error(`R2 ${fin.status}`)
    return total
  } catch (e) {
    if (id) await r2.fetch(`${at(key)}?uploadId=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
    throw e
  }
}
const del = async (key: string) => { const r = await r2.fetch(at(key), { method: 'DELETE' }); await r.body?.cancel(); if (!r.ok && r.status !== 404) throw new Error(`R2 ${r.status}`) }

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const cron = req.headers.get('x-roar-cron') || ''
  if (!cron || (await sb.rpc('roar_cron_ok', { s: cron })).data !== true) return json({ error: 'Not allowed' }, 401)
  const until = Date.now() + 100_000
  const out = { db: '', copied: 0, removed: 0, failed: 0, left: 0, error: '' }
  try {
    // the night's copy of the database
    const { data: last } = await sb.from('roar_backups').select('id, at').order('at', { ascending: false }).limit(1).maybeSingle()
    if (last) {
      const key = `db/${String(last.at).slice(0, 10)}.json.gz`
      const { data: had } = await sb.from('roar_offsite').select('key').eq('key', key).maybeSingle()
      if (!had) {
        // one table after another, piece by piece (supabase/backup-parts.sql), into the same one file as before
        const parts: { n: number; tbl: string }[] = []
        for (;;) { // the server gives at most 1,000 at a time
          const { data: some, error } = await sb.from('roar_backup_parts').select('n, tbl').eq('backup_id', last.id).order('n').range(parts.length, parts.length + 999)
          if (error) throw new Error(error.message)
          parts.push(...(some || []))
          if ((some || []).length < 1000) break
        }
        if (!parts.length) throw new Error('the backup has no pieces')
        const size = await putWords(key, async function* () {
          yield `{"id":${last.id},"at":${JSON.stringify(last.at)},"data":{`
          let tbl = '', any = false
          for (const p of parts) {
            const { data: one, error: e } = await sb.from('roar_backup_parts').select('data').eq('backup_id', last.id).eq('n', p.n).single()
            if (e) throw new Error(e.message)
            if (p.tbl !== tbl) { yield `${tbl ? '],' : ''}${JSON.stringify(p.tbl)}:[`; tbl = p.tbl; any = false }
            const words = JSON.stringify(one.data).slice(1, -1)
            if (words) { yield (any ? ',' : '') + words; any = true }
          }
          yield ']}}'
        })
        await sb.from('roar_offsite').upsert({ key, size })
        out.db = `${key} ${size}`
      }
    }
    // photos and files not there yet, then what was deleted long enough ago
    const { data: todo, error: e1 } = await sb.rpc('roar_offsite_todo', { most: 400 })
    if (e1) throw new Error(e1.message)
    for (const f of (todo || []) as { bucket: string; name: string; size: number; type: string }[]) {
      if (Date.now() > until) { out.left++; continue }
      const key = `files/${f.bucket}/${f.name}`
      try {
        const { data: s, error } = await sb.storage.from(f.bucket).createSignedUrl(f.name, 600)
        if (error || !s) throw new Error(error?.message || 'no link')
        if (f.size > PART) await putBig(key, s.signedUrl, f.size, f.type)
        else {
          const g = await fetch(s.signedUrl)
          if (!g.ok) throw new Error(`read ${g.status}`)
          await put(key, new Uint8Array(await g.arrayBuffer()), f.type)
        }
        await sb.from('roar_offsite').upsert({ key, size: f.size, gone_at: null })
        out.copied++
      } catch (e) { out.failed++; out.error = String((e as Error).message || e); if (/R2 40[13]/.test(out.error)) break }
    }
    const { data: old, error: e2 } = await sb.rpc('roar_offsite_gone')
    if (e2) throw new Error(e2.message)
    for (const k of (old || []) as string[]) {
      if (Date.now() > until) break
      await del(k); await sb.from('roar_offsite').delete().eq('key', k); out.removed++
    }
  } catch (e) { out.error = String((e as Error).message || e) }
  await sb.from('roar_offsite_runs').insert({ report: out })
  return json(out, out.error && !out.copied ? 500 : 200)
})
