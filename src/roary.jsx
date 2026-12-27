import { useEffect, useState } from 'react'
import { supabase, uploadWithProgress } from './lib.js'
import puffy from './assets/roary/puffy.webp'
import chrome from './assets/roary/chrome.webp'

/* Roaries (Alex, 27 Dec 2026): a photo or a video from the chat's own button that each person opens once, for 15 seconds.
   The message carries '🧨 Roary' and file.roary { opened: [who] }, never what it is; the file lies in a bucket of its own
   and comes down once (supabase/roaries.sql). The camera and the open one are in roaryOpen.jsx, fetched when needed. */
export const ROARY_BODY = '🧨 Roary'
export const ROARY_SECS = 15
const BUCKET = 'roar-roaries'
const isRoary = (m) => !!m?.file?.roary
// what cannot be passed on, copied or edited: an encrypted message, a Roary
export const keptHere = (m) => !!m?.sealed || isRoary(m)

/* The button's dynamite follows the season (Alex: "8, but keep the chrome too, so we can change it by the season"): the row
   'roary' of roar_app_look says which, for every app at once, with no new build */
const STICKS = { puffy, chrome }
const KEY = 'roary-look'
let look = (() => { try { return localStorage.getItem(KEY) || 'puffy' } catch { return 'puffy' } })()
let asked = null
const askLook = () => (asked ||= supabase.from('roar_app_look').select('path').eq('key', 'roary').maybeSingle().then(({ data }) => {
  if (data && STICKS[data.path]) { look = data.path; try { localStorage.setItem(KEY, look) } catch { /* private window */ } }
  return look
}, () => { asked = null; return look }))
export function Dynamite() {
  const [k, setK] = useState(look)
  useEffect(() => { let on = true; askLook().then((v) => { if (on) setK(v) }); return () => { on = false } }, [])
  return <img className="ry-stick" src={STICKS[k] || puffy} alt="" width="34" height="34" draggable="false" />
}

export async function sendRoary({ blob, video, flip }, room, me, replyTo, onProgress, holder) {
  const type = (blob.type || (video ? 'video/mp4' : 'image/jpeg')).split(';')[0]
  const path = `${room}/${me}/${crypto.randomUUID()}.${/webm/.test(type) ? 'webm' : /quicktime/.test(type) ? 'mov' : video ? 'mp4' : 'jpg'}`
  await uploadWithProgress(BUCKET, path, blob, type, onProgress, holder)
  const { data, error } = await supabase.from('roar_messages').insert({ room_id: room, user_id: me, kind: 'text', body: ROARY_BODY, file: { roary: {} }, reply_to: replyTo }).select().single()
  if (error) throw error
  const { error: e2 } = await supabase.rpc('roar_roary_put', { msg: data.id, p: path, is_video: !!video, flipped: !!flip })
  if (e2) { await supabase.from('roar_messages').delete().eq('id', data.id); throw e2 }
  return data
}

// its one look: { blob, video, flip }, or { why } when there is none
export async function fetchRoary(id) {
  const { data, error } = await supabase.rpc('roar_roary_open', { msg: id })
  if (error) throw error
  const r = Array.isArray(data) ? data[0] : data
  if (!r?.path) return { why: r?.why || 'gone' }
  const got = await supabase.storage.from(BUCKET).download(r.path)
  if (got.error) throw got.error
  return { blob: got.data, video: r.video, flip: r.flip }
}

const PLAY = <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" aria-hidden="true"><path d="M7 5v14l11-7z" /></svg>
const RING = <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><circle cx="12" cy="12" r="8" /></svg>
export const roaryOver = (m, me) => { const o = m.file?.roary?.opened || []; return m.user_id === me ? o.length > 0 : o.includes(me) }
// one's own opens as often as one likes, until the first of the others has opened it (Alex, 27 Dec 2026)
export function RoaryCard({ m, me, group, onOpen }) {
  const n = (m.file.roary.opened || []).length, mine = m.user_id === me
  if (roaryOver(m, me)) return <span className="ry-line over">{RING}<b>Opened</b>{mine && group && <i>{n}</i>}</span>
  return <button type="button" className="ry-line" aria-label="Open Roary" onClick={(e) => { e.stopPropagation(); onOpen(m, e.currentTarget.closest('.bubble')?.getBoundingClientRect()) }}>{PLAY}<b translate="no">Roary</b></button>
}
