/* What Admin decided, as this device last heard it (supabase/admin-more.sql, appConf.js): { conf, start }. Its own small file
   with no imports, because prefs.js reads the starting look from it before anything else is there.
   The starting look (Alex, 27 Dec 2026: "whoever downloads it starts with my colours"): 'start' is the list of looks RoarMe has
   started with, newest first, each { at, prefs }. A person's own is the one that stood when they signed up, for good, so nobody
   who already has RoarMe sees a change; before anyone signs in, the newest. */
const KEY = 'roarme-appconf' // shared by every account of the device (acctLocal.js)
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
let data = read(KEY) || {}
let joined = read('roarme-auth-2')?.user?.created_at || ''
let memo = null

export const appData = () => data
export function keepAppData(next) {
  if (JSON.stringify(next) === JSON.stringify(data)) return false
  data = next; memo = null
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private window */ }
  return true
}
// who is signed in now: when their account was made ('' for nobody)
export function setJoined(at) {
  if ((at || '') === joined) return false
  joined = at || ''; memo = null
  return true
}
export const startOf = (list, at) => (Array.isArray(list) ? list : []).find((x) => !at || Date.parse(x.at) <= Date.parse(at))?.prefs || {}
// prefs.js moves old settings once, each move with its own mark: a look of today has nothing to be moved
const MARKS = { quickHeart: true, glassSound: true, prevOn: true, sentOnce: true, oneColour: true }
export function startLook() {
  if (!memo) { const p = startOf(data.start, joined); memo = Object.keys(p).length ? { ...p, ...MARKS } : {} }
  return memo
}
