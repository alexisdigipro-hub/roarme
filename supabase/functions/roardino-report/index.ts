// A mail to Alex for every report and message of Roardino (27 Dec 2026: Apple asks that reports are answered within 24
// hours, and until now they were only kept in roardino_messages, which nobody is told about). The trigger of
// supabase/roardino-reports.sql calls it after each new row, with the Vault secret in x-roar-cron. It sends every row
// not mailed yet in one mail, at most 20 mails an hour; what waits goes with the next one.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const FROM = 'Roardino <noreply@themadlions.com>'
const TO = 'alexisk@themadlions.com'
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c])
const TOPIC: Record<string, string> = { report: 'Αναφορά', child: 'Ασφάλεια παιδιού', privacy: 'Προσωπικά δεδομένα', account: 'Λογαριασμός', partner: 'Συνεργασία', general: 'Μήνυμα' }

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: ok } = await sb.rpc('roar_cron_ok', { s: req.headers.get('x-roar-cron') || '' })
  if (ok !== true) return json({ error: 'forbidden' }, 403)
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return json({ error: 'email is not set up' }, 500)
  const { data: last } = await sb.from('roardino_messages').select('mailed_at').gt('mailed_at', new Date(Date.now() - 3600e3).toISOString())
  if (new Set((last || []).map((x) => x.mailed_at)).size >= 20) return json({ skipped: 'enough for this hour' })
  // taken before the mail goes, so two calls at once never send the same row twice; given back if the mail fails
  const at = new Date().toISOString()
  const { data: rows, error } = await sb.from('roardino_messages').update({ mailed_at: at }).is('mailed_at', null).eq('done', false).select('id, created_at, topic, name, email, body, page')
  if (error) return json({ error: error.message }, 500)
  if (!rows?.length) return json({ skipped: 'nothing new' })
  rows.sort((a, b) => a.id - b.id)
  const urgent = rows.some((r) => r.topic === 'child')
  const first = TOPIC[rows[0].topic] || 'Μήνυμα'
  const subject = `Roardino: ${urgent ? 'Ασφάλεια παιδιού, δες το τώρα' : rows.length > 1 ? `${rows.length} νέα` : first}`
  const line = (r: typeof rows[number]) => [`${TOPIC[r.topic] || r.topic}, από ${r.name || 'μέλος'} (${r.email})`, r.body, r.page || ''].filter(Boolean)
  const foot = 'Για αναφορές έχουμε υποσχεθεί απάντηση μέσα σε 24 ώρες.'
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:28px 16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1c2333">
<div style="max-width:560px;margin:0 auto">${rows.map((r) => { const [h, ...rest] = line(r); return `<div style="padding:18px 20px;margin:0 0 12px;border-radius:18px;background:#f1f3f8"><b style="font-size:15px">${esc(h)}</b>${rest.map((x) => `<p style="margin:8px 0 0;font-size:15px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere">${esc(x)}</p>`).join('')}</div>` }).join('')}
<p style="font-size:13px;color:#667">${foot}</p></div></body></html>`
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [TO], subject, html, text: rows.map((x) => line(x).join('\n')).join('\n\n') + '\n\n' + foot }),
  })
  if (!r.ok) await sb.from('roardino_messages').update({ mailed_at: null }).in('id', rows.map((x) => x.id))
  return json({ sent: r.ok, rows: rows.length }, r.ok ? 200 : 502)
})
