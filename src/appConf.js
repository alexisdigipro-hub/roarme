/* The switches of Admin > Controls and the looks RoarMe starts with, read by every device (Alex, 27 Dec 2026; the rows 'conf' and
   'start' of roar_app_look, supabase/admin-more.sql). Asked as RoarMe opens and when someone comes back to it, at most every ten
   minutes; no timer. The device keeps the last answer (startLook.js). The database keeps sign-ups, calls and the size of a group by itself. */
import { useEffect, useState } from 'react'
import { supabase } from './lib.js'
import { appData, keepAppData, setJoined } from './startLook.js'
import { inThemeLab } from './prefs.js'
import { onLook } from './here.js'

export const FEATS = [['gifs', 'GIFs'], ['roaries', 'Roaries'], ['moji', 'RoarMoji'], ['calls', 'Calls'], ['transfer', 'RoarTransfer'], ['projects', 'PROjects'], ['voice', 'Voice to Text'], ['words', 'Translation']]
const START = { voice: 0, words: 0 } // every other starts with everyone
export const FREE_MB = 150, GROUP_MAX = 500

let meId = ''
let at = 0
const tell = () => { window.dispatchEvent(new Event('roarme-appconf')); window.dispatchEvent(new Event('roarme-prefs')) }
export const appConf = () => appData().conf || {}
/** 0 nobody, 1 only Alex, 2 everyone */
export const featAt = (k, c = appConf()) => c.feat?.[k] ?? START[k] ?? 2
export const featOn = (k) => { const v = featAt(k); return v === 2 || (v === 1 && inThemeLab({ id: meId })) }
export const freeMb = () => appConf().free || FREE_MB

export async function loadAppConf(force) {
  if (!force && Date.now() - at < 6e5) return
  at = Date.now()
  const { data, error } = await supabase.from('roar_app_look').select('key,data').in('key', ['conf', 'start'])
  if (error) { at = 0; return }
  const of = (k) => data?.find((r) => r.key === k)?.data
  if (keepAppData({ conf: of('conf') || {}, start: of('start') || [] })) tell()
}
export function heardConf(part) { if (keepAppData({ ...appData(), ...part })) tell() }

// App.jsx, as it draws: whose device this is now
export function wearStart(user) {
  meId = user?.id || ''
  if (setJoined(user?.created_at)) setTimeout(tell, 0)
}
export function useAppConf() {
  const [c, set] = useState(appConf)
  useEffect(() => { const f = () => set(appConf()); f(); window.addEventListener('roarme-appconf', f); return () => window.removeEventListener('roarme-appconf', f) }, [])
  return c
}

if (typeof window !== 'undefined') { loadAppConf().catch(() => {}); onLook(() => { loadAppConf().catch(() => {}) }) }
