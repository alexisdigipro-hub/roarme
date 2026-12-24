/* "typing…" in the chat list and in a chat (Alex, 21 Nov). While one writes, the writing box tells the server at most every
   2.5 s (roar_typing, supabase/many-people.sql) and once more when the box is empty; the server says it to the chat's
   people on the one line each already holds (liveLine.js). Shown until 5 s pass with no word. Nothing is stored.
   Until 24 Dec 2026 each app held a line per chat, up to 40. The apps not updated yet still write only there, so the
   open chat and the five newest are heard the old way too, until they are gone (the live line's step 2). */
import { supabase } from './lib.js'

const chans = new Map() // room -> channel (the old way)
const now = new Map() // room -> { u, until }
const fans = new Set()
let me = '', top = [], here = ''
const tell = () => { const m = Object.fromEntries([...now].map(([r, v]) => [r, v.u])); fans.forEach((f) => f(m)) }
setInterval(() => { let gone = false; const t = Date.now(); now.forEach((v, r) => { if (v.until < t) { now.delete(r); gone = true } }); if (gone) tell() }, 1000)

/** someone writes (or stopped), from either way */
export function heardTyping(room, p) {
  if (!p?.u || p.u === me) return
  const was = now.get(room)
  if (p.on) now.set(room, { u: p.u, until: Date.now() + 5000 }); else if (was?.u === p.u) now.delete(room); else return
  if (was?.u !== now.get(room)?.u) tell()
}

function lines() {
  const want = new Set([...top, here].filter(Boolean))
  chans.forEach((ch, r) => { if (!want.has(r)) { supabase.removeChannel(ch); chans.delete(r) } })
  want.forEach((r) => {
    if (chans.has(r)) return
    chans.set(r, supabase.channel(`typing-${r}`, { config: { broadcast: { self: false } } }).on('broadcast', { event: 't' }, ({ payload }) => heardTyping(r, payload)).subscribe())
  })
}
export function watchTyping(rooms, meId) { me = meId || me; top = (rooms || []).slice(0, 5); lines() }
/** the open chat; the answer lets it go */
export function typingHere(room) { here = room; lines(); return () => { if (here === room) { here = ''; lines() } } }

export function onTyping(fn) { fans.add(fn); return () => fans.delete(fn) }

const sentAt = new Map()
export function sendTyping(room, meId, on = true) {
  if (!room || !meId) return
  me = meId
  const t = Date.now()
  if (on && t - (sentAt.get(room) || 0) < 2500) return
  if (!on && !sentAt.get(room)) return
  sentAt.set(room, on ? t : 0)
  supabase.rpc('roar_typing', { r: room, is_on: on }).then(() => {}, () => {})
}
