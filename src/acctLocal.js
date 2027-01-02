import { kvOwner } from './cache.js'
import { callIsOn } from './onCall.js'

/* Nothing of one account reaches another on the same device (Alex, 26 Nov: "nothing from one account goes to another,
   nothing"). Every roarme-… key in localStorage belongs to the account using the device now: its folders, pins, drafts,
   appearance and settings, the mail it reads, the chats it keeps. The last owner's keys step aside under
   roarme-acct-<id>:<key> and the new account's come back; the kept chats and mail in IndexedDB have a database of their own
   per account (cache.js kvOwner). Only the device itself stays shared: the sign-ins, the passcode lock, what it was shown.
   The moving is window.roarBind in index.html, before any of RoarMe's files: what reads a setting as it loads (the look,
   the language, kept lists) must find the right account's (Alex, 2 Jan 2027: the theme of the other account stayed until a
   refresh). Here is the rest: a sign-in made with the page already open (App.jsx, before it draws that account). */
const OWNER = 'roarme-local-owner'
const owner = () => { try { return localStorage.getItem(OWNER) } catch { return null } }

/** the things on this device are this account's now: what goes up to its cloud row asks first (prefSync.js, folderSync.js) */
export const isMine = (uid) => { const o = owner(); return !o || o === uid }

/** true when they were another's until now: what has already read them hears roarme-owner and reads again */
export function bindLocal(uid) {
  if (!uid) return false
  kvOwner(uid)
  try {
    // the database every account shared before 26 Nov goes once
    if (!localStorage.getItem('roarme-olddb-gone')) { try { indexedDB.deleteDatabase('roarme-data') } catch { /* none */ } localStorage.setItem('roarme-olddb-gone', '1') }
    if (!window.roarBind(uid)) return false
  } catch { return false /* private window */ }
  ;['roarme-owner', 'roarme-prefs', 'roarme-local'].forEach((e) => window.dispatchEvent(new Event(e)))
  return true
}

// another tab or window went to another account: the sign-in is shared, so this one follows it (after its call, if one is on)
window.addEventListener('storage', (e) => {
  if (e.key !== OWNER || !e.newValue || !e.oldValue || e.newValue === e.oldValue) return
  const go = () => window.location.reload()
  if (callIsOn()) window.addEventListener('roarme-call-over', go, { once: true }); else go()
})
