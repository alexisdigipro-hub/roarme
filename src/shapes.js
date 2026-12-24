/* How big a picture will stand, known before it is there (Alex, 24 Dec 2026: "when I go into a chat the ones at the top are
   slow and give a kick"): a photo, a clip or a link's picture kept a stand-in of one size and then took its own, and
   everything under it moved. The shape comes with the message (file.tw, file.th, measured by the sender's device) or, for
   one sent before, is learned the first time it is seen and kept on the device (roarme-c-shapes, the newest 1,500). */
import { keptMsgs, lsGet, lsSet } from './cache.js'
import { picLink, thumbOf } from './lib.js'

const MAX = 1500
let map = null
const all = () => { if (!map) map = new Map(lsGet('shapes') || []); return map }
export function keepShape(key, w, h) {
  if (!key || !(w > 0) || !(h > 0)) return
  const m = all(), was = m.get(key)
  if (was && was[0] === w && was[1] === h) return
  m.set(key, [w, h])
  while (m.size > MAX) m.delete(m.keys().next().value)
  lsSet('shapes', [...m], 1500)
}
export const shapeAt = (key) => (key && all().get(key)) || null
export function shapeOf(file) {
  if (!file) return null
  if (file.tw > 0 && file.th > 0) return [file.tw, file.th]
  return shapeAt(file.thumb) || shapeAt(file.path)
}
// read from the picture itself, before it goes on the page (the browser reads only its head for this)
export const learnShape = (key, url) => (!key || !url || shapeAt(key) ? Promise.resolve() : new Promise((ok) => {
  const i = new Image()
  i.onload = () => { keepShape(key, i.naturalWidth, i.naturalHeight); ok() }
  i.onerror = () => ok()
  i.src = url
}))
const pathOf = (file) => (typeof file === 'string' ? file : file?.path || '')
// a picture's local link, with its shape learned on the way
export const picShaped = async (file) => { const u = await picLink(file); await learnShape(pathOf(file), u); return u }
// the stand-in and the picture take the same box; past 4:5 a chat shows it cut at 4:5 (Pic, VideoTile)
export const boxOf = (s) => (s ? { aspectRatio: s[1] > s[0] * 1.25 ? '4 / 5' : `${s[0]} / ${s[1]}`, height: 'auto' } : undefined)
// a photo or clip being sent takes its shape along (read from its small picture)
export async function withShape(meta, pic) {
  const u = URL.createObjectURL(pic)
  try { const i = new Image(); i.src = u; await i.decode(); if (i.naturalWidth) { meta.tw = i.naturalWidth; meta.th = i.naturalHeight } } catch { /* learned where it is seen */ } finally { URL.revokeObjectURL(u) }
}
// the pictures of the newest chats whose shape this device does not know yet, one at a time and at most 60 a start, so
// even the first opening of a chat has every box in its size
export async function learnShapes(rooms) {
  const want = rooms.flatMap((id) => (keptMsgs(id) || []).filter((m) => m.file?.thumb && !m.file.bucket && !shapeOf(m.file)).slice(-20))
  for (const m of want.slice(0, 60)) { if (document.hidden) return; await picShaped(thumbOf(m.file)).catch(() => {}) }
}
