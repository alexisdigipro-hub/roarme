/* The day's count (Alex, 27 Dec 2026, Admin > Statistics; roar_app_days in supabase/admin-more.sql): that RoarMe opened, on which
   kind of device and version, in which language, Day or Night and colour. Counts only: nothing of a chat, a message or a
   person one talks with. An opening is a start, or a return after half an hour away. */
import { useEffect } from 'react'
import { supabase } from './lib.js'
import { getPrefs } from './prefs.js'
import { deviceKind } from './prefSync.js'
import { appVersion } from './update.jsx'
import { looking } from './here.js'

const GAP = 30 * 6e4
async function version(kind) {
  if (kind === 'desktop') return appVersion()
  if (kind !== 'ios') return ''
  const C = window.Capacitor
  const i = await (C?.Plugins?.App?.getInfo?.() || C?.nativePromise?.('App', 'getInfo', {}))
  return i?.version ? `${i.version}${i.build ? ` (${i.build})` : ''}` : ''
}
async function count() {
  const k = deviceKind(), p = getPrefs()
  await supabase.rpc('roar_app_open', { k, v: await version(k).catch(() => ''), l: p.lang, m: p.mode, a: p.accent || 'orange' })
}
export function useDayCount(uid) {
  useEffect(() => {
    if (!uid) return undefined
    let left = 0 // when the page was last left
    const go = () => { count().catch(() => {}) }
    const first = setTimeout(go, 4000) // after the start, never in its way
    const seen = () => {
      if (document.hidden) { left = Date.now(); return }
      if (left && Date.now() - left > GAP && looking()) go()
      left = 0
    }
    const blur = () => { if (!left) left = Date.now() }
    document.addEventListener('visibilitychange', seen)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', seen)
    return () => { clearTimeout(first); document.removeEventListener('visibilitychange', seen); window.removeEventListener('blur', blur); window.removeEventListener('focus', seen) }
  }, [uid])
}
