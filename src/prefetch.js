/* Chats ready before they are opened (Alex, 18 Dec 2026: "does the app load the chats and their pictures ahead?", then
   "yes, do it"): once the chat list is here, and whenever it changes or RoarMe comes back to the front, the newest 60
   messages of the 15 most recent chats are fetched quietly, one chat at a time, and kept on the device as a chat's own
   visit keeps them (cache.js keepMsgs), with the small pictures of their newest photos and video stills (lib.js
   picLink). A chat is fetched again only when its last message changed. Never videos, sounds or whole files; nothing
   while the page is hidden, offline or on a data-saving connection. */
import { keepMsgs, lsGet } from './cache.js'
import { picLink, supabase, thumbOf } from './lib.js'

const CHATS = 15, MSGS = 60, PICS = 12
const done = new Map() // room -> the last_message_at it was fetched at
let running = false, again = null

const idle = () => new Promise((ok) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => ok(), { timeout: 1200 }); else setTimeout(ok, 250) })
const saving = () => { try { return !!navigator.connection?.saveData } catch { return false } }

async function one(r) {
  const { data, error } = await supabase.from('roar_messages').select('*').eq('room_id', r.room_id).order('created_at', { ascending: false }).limit(MSGS)
  if (error || !data) return false
  const hid = new Set(lsGet(`hides-${r.room_id}`) || [])
  const got = data.reverse().filter((m) => !hid.has(m.id))
  if (got.length) keepMsgs(r.room_id, got)
  const pics = got.filter((m) => !m.deleted_at && m.file?.path && (m.kind === 'image' || m.file.thumb) && !m.sealed).slice(-PICS).reverse()
  for (const m of pics) {
    if (document.hidden) break
    try { await picLink(thumbOf(m.file)) } catch { /* the chat fetches it when opened */ }
  }
  return true
}

export async function warmChats(rooms, openId) {
  if (!Array.isArray(rooms) || !rooms.length) return
  if (running) { again = [rooms, openId]; return }
  if (document.hidden || navigator.onLine === false || saving()) return
  const list = rooms.filter((r) => r.room_id && r.last_message_at && r.room_id !== openId && done.get(r.room_id) !== r.last_message_at)
    .sort((a, b) => (a.last_message_at < b.last_message_at ? 1 : -1)).slice(0, CHATS)
  // only the 15 most recent count: a chat further down is left to its own visit
  const top = new Set([...rooms].filter((r) => r.last_message_at).sort((a, b) => (a.last_message_at < b.last_message_at ? 1 : -1)).slice(0, CHATS).map((r) => r.room_id))
  const todo = list.filter((r) => top.has(r.room_id))
  if (!todo.length) return
  running = true
  try {
    for (const r of todo) {
      if (document.hidden || navigator.onLine === false) break
      await idle()
      try { if (await one(r)) done.set(r.room_id, r.last_message_at) } catch { /* next time */ }
    }
  } finally {
    running = false
    if (again) { const a = again; again = null; warmChats(a[0], a[1]) }
  }
}
