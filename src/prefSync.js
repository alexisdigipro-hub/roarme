import { useEffect, useRef } from 'react'
import { supabase } from './lib.js'
import { DEFAULTS, getPrefs, setPrefs } from './prefs.js'
import { inApp, onPhone } from './push.js'
import { isMine } from './acctLocal.js'
import { callIsOn } from './onCall.js'
import { lang } from './i18n.js'

/* One set of settings for every device of an account (Alex, 6 Dec 2026: "what I do on the web happens on the phone,
   and the other way round; all the settings"; supabase/pref-sync.sql). Settings, Appearance, sounds, ROARMAIL's
   settings and the chats' own wallpapers go up a moment after a change and come down when RoarMe opens, comes back to
   the front, or every two minutes; the newer side wins. A device that syncs for the first time takes the account's
   settings (its own are kept once as a snapshot in snaps). Left on each device: the call devices, Power Saving, and
   what folderSync.js already carries (the folders). The passcode and Face ID live elsewhere and never go. */
const DEVICE_ONLY = new Set(['micId', 'camId', 'speakerId', 'lite', 'folderOrder', 'folderNames', 'hiddenFolders', 'folderExtra'])
const SHARED = Object.keys(DEFAULTS).filter((k) => !DEVICE_ONLY.has(k))
const AT = 'roarme-prefsync-at'
const MAIL = 'roarme-mail-prefs'
const WALLS = 'roarme-walls'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
export const deviceKind = () => (inApp() ? 'ios' : window.roarDesktop ? 'desktop' : onPhone() ? 'web-phone' : 'web')
const snapshot = () => {
  const p = getPrefs()
  return { prefs: Object.fromEntries(SHARED.map((k) => [k, p[k]])), mail: read(MAIL, {}), walls: read(WALLS, {}) }
}
const stamp = (v) => (v ? Date.parse(v) || 0 : 0)

export function usePrefSync(uid) {
  const last = useRef('')
  useEffect(() => {
    if (!uid) return undefined
    let alive = true
    let timer = 0
    let waiting = false // the account waits for another kind of device to give it its first settings
    const kind = deviceKind()
    const push = async () => {
      if (waiting || !isMine(uid)) return // never another account's settings under this one's name
      const data = snapshot()
      const json = JSON.stringify(data)
      if (json === last.current) return
      const at = new Date().toISOString()
      const { error } = await supabase.from('roar_pref_sync').upsert({ user_id: uid, data, updated_at: at })
      if (!error) { last.current = json; try { localStorage.setItem(AT, at) } catch { /* private window */ } }
    }
    const apply = (d, at) => {
      try {
        if (d.mail) { localStorage.setItem(MAIL, JSON.stringify(d.mail)); window.dispatchEvent(new CustomEvent('roarme-mail-prefs-sync')) }
        if (d.walls) localStorage.setItem(WALLS, JSON.stringify(d.walls))
        localStorage.setItem(AT, at)
      } catch { /* private window */ }
      if (d.walls) window.dispatchEvent(new CustomEvent('roarme-local', { detail: WALLS }))
      const p = Object.fromEntries(SHARED.filter((k) => d.prefs && d.prefs[k] !== undefined).map((k) => [k, d.prefs[k]]))
      if (Object.keys(p).length) setPrefs(p)
      last.current = JSON.stringify(snapshot())
    }
    const pull = async () => {
      const { data: row, error } = await supabase.from('roar_pref_sync').select('data, updated_at, snaps, seed_from').eq('user_id', uid).maybeSingle()
      if (!alive || error || !isMine(uid)) return
      if (!row?.snaps?.[kind]) supabase.rpc('roar_pref_snap', { k: kind, d: snapshot() }).then(() => {}, () => {})
      if (!row?.data) {
        // nothing shared yet: this device gives it, unless the account waits for another kind of device
        waiting = !!(row?.seed_from && row.seed_from !== kind)
        if (!waiting) { last.current = ''; push() }
        return
      }
      waiting = false
      let localAt = null
      try { localAt = localStorage.getItem(AT) } catch { /* private window */ }
      if (!localAt || stamp(row.updated_at) > stamp(localAt)) {
        apply(row.data, row.updated_at)
        // an account's first time on this device: its language came just now, and the page takes one only as it loads (i18n.js)
        if (!localAt && lang() !== document.documentElement.lang && !callIsOn()) window.location.reload()
      }
      else push()
    }
    const changed = () => { clearTimeout(timer); timer = setTimeout(push, 800) }
    const local = (e) => { if (!e.detail || e.detail === WALLS) changed() }
    const back = () => { if (document.visibilityState === 'visible') pull() }
    pull()
    const tick = setInterval(() => { if (document.visibilityState === 'visible') pull() }, 120000)
    window.addEventListener('roarme-prefs', changed)
    window.addEventListener('roarme-mail-prefs', changed)
    window.addEventListener('roarme-local', local)
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    return () => {
      alive = false
      clearTimeout(timer)
      clearInterval(tick)
      window.removeEventListener('roarme-prefs', changed)
      window.removeEventListener('roarme-mail-prefs', changed)
      window.removeEventListener('roarme-local', local)
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('focus', back)
    }
  }, [uid])
}
