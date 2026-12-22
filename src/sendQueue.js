/* Words on their way out (Alex, 22 Dec 2026). A message used to be nowhere until the server answered, and one that failed
   after its chat was left was lost. Now it stands in its chat at once with a small clock, is kept on the device
   (localStorage roarme-c-outq, each account its own), and goes by itself when the network is back, also after RoarMe was
   closed. Its id is made here, so a try that did arrive without us hearing of it can never send it twice. */
import { useEffect, useState } from 'react'
import { supabase } from './lib.js'

const KEY = 'roarme-c-outq'
let uid = ''
let list = []
const subs = new Set()
const busy = new Set() // chats with a send on its way: one at a time, so the order holds
let timer = 0, wait = 0

const known = new Set() // every message this window has held, so another window's own are left where they are
const stored = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => x?.id && x.room_id) : [] } catch { return [] } }
const save = () => {
  list.forEach((x) => known.add(x.id))
  const all = [...stored().filter((x) => !known.has(x.id)), ...list]
  try { if (all.length) localStorage.setItem(KEY, JSON.stringify(all)); else localStorage.removeItem(KEY) } catch { /* full or private: it still goes while RoarMe is open */ }
}
const tell = (ev) => subs.forEach((f) => f(ev))
const COLS = ['id', 'room_id', 'user_id', 'kind', 'body', 'file', 'reply_to', 'channel']
const rowOf = (m) => Object.fromEntries(COLS.filter((k) => m[k] != null).map((k) => [k, m[k]]))
// worth another try: no answer, the server's own trouble, a session being renewed, or our own "too fast"
const later = (error, status) => !status || status >= 500 || status === 401 || status === 408 || status === 429 || /too fast/i.test(error?.message || '')

async function sendOne(m) {
  let signal
  try { signal = AbortSignal.timeout(20000) } catch { /* an older browser waits as long as it takes */ }
  let q = supabase.from('roar_messages').insert(rowOf(m)).select()
  if (signal) q = q.abortSignal(signal)
  let { data, error, status } = await q.single()
  if (error?.code === '23505') ({ data, error, status } = await supabase.from('roar_messages').select('*').eq('id', m.id).single()) // it had arrived
  // the message it answers is gone for good: it goes as a plain one
  if (error?.code === '23503' && m.reply_to) ({ data, error, status } = await supabase.from('roar_messages').insert(rowOf({ ...m, reply_to: null })).select().single())
  return { data, error, status }
}

async function run(room) {
  if (busy.has(room)) return
  busy.add(room)
  try {
    for (;;) {
      const m = list.find((x) => x.room_id === room && x.user_id === uid && !x.failed)
      if (!m) break
      let res
      try { res = await sendOne(m) } catch (e) { res = { error: e, status: 0 } }
      if (!res.error && res.data) {
        wait = 0
        list = list.filter((x) => x.id !== m.id); save(); tell({ room, sent: res.data })
        continue
      }
      if (later(res.error, res.status)) { again(); break }
      list = list.map((x) => (x.id === m.id ? { ...x, failed: true } : x)); save(); tell({ room, failed: m, error: res.error })
    }
  } finally { busy.delete(room) }
}
const runAll = () => { clearTimeout(timer); new Set(list.filter((x) => !x.failed).map((x) => x.room_id)).forEach(run) }
function again() { wait = Math.min(30000, wait ? wait * 2 : 2000); clearTimeout(timer); timer = setTimeout(runAll, wait) }

let started = false
export function startQueue(me) {
  uid = me
  list = stored().filter((x) => x.user_id === me); list.forEach((x) => known.add(x.id))
  if (!started && typeof window !== 'undefined') {
    started = true
    const now = () => { wait = 0; runAll() }
    window.addEventListener('online', now)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) now() })
    supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { list = []; clearTimeout(timer) } })
  }
  tell({})
  runAll()
}
export function queueMsg(m) {
  uid ||= m.user_id
  const row = { ...m, id: crypto.randomUUID(), created_at: new Date().toISOString(), pending: true }
  list = [...list, row]; save(); tell({ room: m.room_id }); run(m.room_id)
  return row
}
export function retryMsg(id) { const m = list.find((x) => x.id === id); if (!m) return; list = list.map((x) => (x.id === id ? { ...x, failed: false } : x)); save(); tell({ room: m.room_id }); wait = 0; run(m.room_id) }
export function dropMsg(id) { const m = list.find((x) => x.id === id); list = list.filter((x) => x.id !== id); save(); tell({ room: m?.room_id }) }
export const onQueue = (f) => { subs.add(f); return () => subs.delete(f) }

// what waits in one chat; onSent gets the server's own row of each one that left
const of = (room) => list.filter((x) => x.room_id === room)
export function useQueue(room, onSent) {
  const [mine, setMine] = useState(() => of(room))
  useEffect(() => {
    setMine(of(room))
    return onQueue((ev) => {
      if (ev.room && ev.room !== room) return
      if (ev.sent) onSent(ev.sent)
      setMine(of(room))
    })
  }, [room, onSent])
  return mine
}
