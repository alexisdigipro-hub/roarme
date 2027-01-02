// RoarMe Pro (Alex, 26 Dec 2026): a voice message in writing, and a message in the reader's own language. Asked for one by
// one from the message's menu, made by the worker roarme-ai (cloudflare/roarme-ai.js), kept on this device only and shown
// under the message to the one who asked. Never for an encrypted message: its words must not leave the device.
import { useEffect, useState } from 'react'
import { supabase, vidLink } from './lib.js'
import { lang } from './i18n.js'
import { plainText } from './format.jsx'
import { I } from './ui.jsx'
import { proOn, wordsOpen } from './mePro.js'

const AI = 'https://roarme-ai.alexisdigipro.workers.dev/'
const KEY = 'roarme-words', KEEP = 200
const keyOf = (m) => `${m.id}:${m.edited_at || ''}`
const kept = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
let all = kept() // [key, text], the newest last
window.addEventListener('roarme-owner', () => { all = kept() }) // another account signed in (acctLocal.js)
const busy = new Set()
const tell = () => window.dispatchEvent(new Event(KEY))
const put = (k, text) => {
  all = [...all.filter(([x]) => x !== k), ...(text ? [[k, text]] : [])].slice(-KEEP)
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* full or private */ }
}

/** what the menu offers for this message: 'voice', 'words' or nothing */
export const canWord = (m) => (!proOn() || !m || m.sealed || m.deleted_at ? '' : m.kind === 'voice' && m.file?.path && wordsOpen('voice') ? 'voice' : m.kind === 'text' && m.body && !m.file && wordsOpen('words') ? 'words' : '')

/** asks for it; text: the message's own words. Throws in the reader's words */
export async function askWords(m, text) {
  const k = keyOf(m), kind = canWord(m)
  if (!kind || busy.has(k)) return
  busy.add(k); tell()
  try {
    let q, body
    if (kind === 'voice') {
      const url = await vidLink(m.file)
      body = await (await fetch(url)).blob()
      q = `do=voice&secs=${Math.max(1, Math.round(m.file.dur || 1))}`
    } else { q = `do=words&to=${lang()}`; body = JSON.stringify({ text: plainText(text || m.body) }) }
    const { data } = await supabase.auth.getSession()
    const r = await fetch(`${AI}?${q}`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token || ''}` }, body })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d.error || 'Try again in a minute.')
    put(k, d.text || '…')
  } catch (e) {
    throw e.name === 'TypeError' ? new Error('Try again in a minute.') : e // no line
  } finally { busy.delete(k); tell() }
}

export function Words({ m }) {
  const k = keyOf(m)
  const read = () => (busy.has(k) ? 1 : all.find(([x]) => x === k)?.[1] || '')
  const [got, set] = useState(read)
  useEffect(() => { const f = () => set(read()); f(); window.addEventListener(KEY, f); return () => window.removeEventListener(KEY, f) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  const voice = m.kind === 'voice'
  if (!got || !wordsOpen(voice ? 'voice' : 'words')) return null
  return (
    <span className="wd-box">
      <span className="wd-head">{voice ? I.mic : I.translate}<small>{got === 1 ? (voice ? 'Writing it…' : 'Translating…') : voice ? 'In Writing' : 'Translation'}</small>{got !== 1 && <button type="button" onClick={(e) => { e.stopPropagation(); put(k, ''); tell() }} aria-label="Hide" title="Hide">{I.x}</button>}</span>
      {got !== 1 && <span className="text" data-raw="">{got}</span>}
    </span>
  )
}
