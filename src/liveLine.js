/* The live line (24 Dec 2026, "ready for many people"): the database sends every change straight to the private channel
   live:<me> of each person it is for (supabase/live-direct.sql), instead of Realtime asking about every change for
   everybody online. For now the old line (postgres_changes) runs beside it: the same change comes twice and the first
   to arrive is used. If the old one ever brings a new message the new one, joined at the time, did not, it is told to
   Admin > Errors (only that it happened, nothing of the message); a while with none and the old line goes. */
import { supabase } from './lib.js'
import { reportError } from './errlog.js'
import { heardTyping } from './typing.js'

const WAIT = 15000
const seen = new Map() // a change -> { at, by }
export const liveTally = { both: 0, direct: 0, old: 0, missed: 0 }
if (typeof window !== 'undefined') window.roarLive = liveTally
export const lineUp = () => joinedAt > 0
let joinedAt = 0 // since when the new line has been up without a break, 0 = down

// a change's own name, the same on both lines
const keyOf = (ev) => {
  const r = ev.new?.id || ev.new?.message_id ? ev.new : ev.old
  if (!r?.id && !r?.message_id) return ''
  if (ev.table === 'roar_messages') return `m|${ev.eventType}|${r.id}|${ev.eventType === 'INSERT' ? '' : JSON.stringify([ev.new.body, ev.new.file, ev.new.edited_at && +new Date(ev.new.edited_at), !!ev.new.deleted_at, ev.new.channel, ev.new.no_preview, ev.new.collage])}`
  return ''
}
/** true when this change is new here, false when the other line already brought it */
export function firstOf(ev, by) {
  const k = keyOf(ev); if (!k) return true
  const t = Date.now()
  if (seen.size > 400) for (const [x, v] of seen) if (t - v.at > 60000) seen.delete(x)
  const had = seen.get(k)
  if (had && had.by !== by && t - had.at < 60000) { had.both = true; liveTally.both++; return false }
  if (had && ev.eventType === 'INSERT') return false
  seen.set(k, { at: t, by })
  liveTally[by]++
  if (by === 'old' && ev.eventType === 'INSERT' && joinedAt && !ev.new.file?.imported) {
    const up = joinedAt
    setTimeout(() => {
      if (seen.get(k)?.both || joinedAt !== up || document.hidden) return
      liveTally.missed++
      reportError(new Error('Live line: a message came only by the old way'))
    }, WAIT)
  }
  return true
}

/** my own channel: take(ev) hears each change, state(up) when it joins or drops; the answer lets it go */
export function joinLine(meId, take, state) {
  let ch = null, gone = false
  supabase.auth.getSession().then(({ data }) => {
    if (gone) return
    if (data.session) supabase.realtime.setAuth(data.session.access_token)
    ch = supabase.channel(`live:${meId}`, { config: { private: true, broadcast: { self: false } } })
      .on('broadcast', { event: 'row' }, ({ payload }) => { if (!gone && payload?.table) take(payload) })
      .on('broadcast', { event: 't' }, ({ payload }) => { if (!gone && payload?.r) heardTyping(payload.r, payload) })
      .subscribe((s) => {
        if (gone) return
        if (s === 'SUBSCRIBED') { joinedAt = Date.now(); state(true) } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') { joinedAt = 0; state(false) }
      })
  }).catch(() => { if (!gone) state(false) })
  return { joined: () => ch?.state === 'joined', leave: () => { gone = true; joinedAt = 0; if (ch) supabase.removeChannel(ch) } }
}
