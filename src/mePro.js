// RoarMe Pro (Alex, 26 Dec 2026): who has it on this device, what each may send, and whose name is gold. The server decides
// everything again (supabase/roarme-pro.sql, roartransfer-r2); this only shows it. Bought on the web only, and nothing of it
// is sold, or opened, inside the iPhone app (Apple 3.1.1 / 3.1.3b): there it stays as Free, and big files are received.
import { useEffect, useState } from 'react'
import { SUPABASE_KEY, SUPABASE_URL, supabase } from './lib.js'
import { inThemeLab } from './prefs.js'
import { inApp } from './push.js'
import { featOn, freeMb } from './appConf.js'

// open to everyone since 26 Dec 2026 (Alex: "open it"), with Free's own limits: 150 MB for every kind of file, transfers of
// 1 GB for 1 or 3 days, two accounts. The sale itself has its switch in roartransfer-pay (ME_OPEN)
export const PRO_OPEN = true
// voice to text and translation (words.jsx): built and off (Alex, 26 Dec 2026: "these AI things, don't put them in yet"); since 27 Dec
// the switch is Admin > Controls, Off or Me. For everyone only after the Privacy Policy and the Terms say it (docs/HISTORY.md)
export const wordsOpen = (kind) => featOn(kind)
export const PRO_CHAT = 2 * 1024 ** 3
const MB = 1e6

const KEY = (id) => `roarme-mepro-${id}`
const read = (id) => { try { return JSON.parse(localStorage.getItem(KEY(id)) || 'null') } catch { return null } }
let meNow = null
let st = null // { pro, admin, until, billing, badge, gift (given and not seen yet, only from the server), limit, used, left, chat, transfers }
const tell = () => window.dispatchEvent(new Event('roarme-mepro'))

/** the App Store's copies, iPhone and Mac: nothing of Pro shows there */
export const store = () => inApp() || (typeof window !== 'undefined' && !!window.roarDesktop?.store)
/** is anything of Pro shown to this person here */
export const proShown = (me = meNow) => !store() && (PRO_OPEN || inThemeLab(me))
/** may they do what Pro does, here */
export const proOn = () => proShown() && !!st?.pro
export const proState = () => st

export async function loadMePro(me) {
  if (me) { if (meNow?.id !== me.id) { meNow = me; st = read(me.id); tell() } }
  if (!meNow) return st
  const id = meNow.id
  const { data } = await supabase.rpc('roar_me_pro_me')
  if (!data || meNow.id !== id) return st
  st = data
  try { localStorage.setItem(KEY(id), JSON.stringify({ ...data, gift: false })) } catch { /* private window */ }
  tell()
  return st
}
/** the gift's card was closed (giftPro.jsx) */
export const giftSeen = () => { if (st?.gift) { st = { ...st, gift: false }; tell() } }
export function useMePro() {
  const [, set] = useState(0)
  useEffect(() => { const f = () => set((n) => n + 1); window.addEventListener('roarme-mepro', f); return () => window.removeEventListener('roarme-mepro', f) }, [])
  return st
}

/** the biggest file that goes straight into a chat's own storage, and stays */
export const chatMax = (song) => (PRO_OPEN ? freeMb() * MB : song ? 500 * 1024 * 1024 : 100 * MB)
/** one that goes there through Pro */
export const proFile = (file, song) => proOn() && file.size > chatMax(song) && file.size <= PRO_CHAT
/** how many topics a chat may hold beside General, for who makes one more (Alex, 2 Jan 2027); the server counts again (topic-order.sql) */
export const topicsMax = () => (proOn() ? 10 : 3)
export const accountsMax = (ids) => ((proOn() || (proShown() && ids.some((id) => read(id)?.pro))) ? 10 : PRO_OPEN ? 2 : 3)

/* the gold name (a paw until 27 Dec 2026, so the names here say paws): who of the people on this device has it, asked for the ones not asked yet and once more every six hours */
const PAWS = 'roarme-paws'
let paws = (() => { try { const p = JSON.parse(localStorage.getItem(PAWS) || 'null'); return p?.ids ? p : { at: 0, ids: [] } } catch { return { at: 0, ids: [] } } })()
const asked = new Set()
export async function loadPaws(ids) {
  if (!proShown()) return
  if (Date.now() - paws.at > 6 * 36e5) asked.clear()
  const want = ids.filter((id) => !asked.has(id)).slice(0, 1000)
  if (!want.length) return
  want.forEach((id) => asked.add(id))
  const { data, error } = await supabase.rpc('roar_me_pro_people', { ids: want })
  if (error) { want.forEach((id) => asked.delete(id)); return }
  const have = new Set(paws.ids)
  want.forEach((id) => have.delete(id))
  ;(data || []).forEach((x) => have.add(typeof x === 'string' ? x : x.roar_me_pro_people))
  const next = [...have]
  const same = next.length === paws.ids.length && next.every((id) => paws.ids.includes(id))
  paws = { at: Date.now(), ids: same ? paws.ids : next }
  try { localStorage.setItem(PAWS, JSON.stringify(paws)) } catch { /* private window */ }
  if (!same) window.dispatchEvent(new Event('roarme-paws'))
}
export const askPawsAgain = (ids) => { ids.forEach((id) => asked.delete(id)); return loadPaws(ids) }
export function usePaws() {
  const [ids, set] = useState(paws.ids)
  useEffect(() => { const f = () => set(paws.ids); window.addEventListener('roarme-paws', f); return () => window.removeEventListener('roarme-paws', f) }, [])
  return proShown() ? ids : NONE
}
const NONE = []

/** Paddle, through roartransfer-pay: status, checkout, portal */
export async function payCall(body) {
  const { data } = await supabase.auth.getSession()
  const r = await fetch(`${SUPABASE_URL}/functions/v1/roartransfer-pay`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${data.session?.access_token || SUPABASE_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'roarme', ...body }) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Try again in a minute.')
  return d
}
