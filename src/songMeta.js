import { useEffect, useSyncExternalStore } from 'react'
import { fileLink, supabase } from './lib.js'
import { tagSong } from './songTags.js'

/* A song's own name, artist and cover (Alex, 19 Dec 2026: "anyone changes it, everyone sees it at once"): one row of
   roar_song_meta per song of a chat (room, the file's path), read once per chat and kept live through Realtime.
   The cover is a public picture in roar-avatars/<who set it>/songcover-*.jpg. */
const metas = new Map() // `${room}|${path}` -> { title, artist, cover }
const loaded = new Map() // room -> channel
const subs = new Set()
let ver = 0
const bump = () => { ver++; subs.forEach((fn) => fn()) }
const put = (r) => { if (r?.room_id && r.path) { metas.set(`${r.room_id}|${r.path}`, { title: r.title || '', artist: r.artist || '', cover: r.cover || '' }); bump() } }

export function loadSongMeta(room) {
  if (!room || loaded.has(room)) return
  const ch = supabase.channel(`songmeta-${room}-${Date.now()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'roar_song_meta', filter: `room_id=eq.${room}` }, (p) => put(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_song_meta', filter: `room_id=eq.${room}` }, (p) => put(p.new))
    .subscribe()
  loaded.set(room, ch)
  supabase.from('roar_song_meta').select('room_id, path, title, artist, cover').eq('room_id', room).then(({ data }) => { (data || []).forEach((r) => metas.set(`${r.room_id}|${r.path}`, { title: r.title || '', artist: r.artist || '', cover: r.cover || '' })); if (data?.length) bump() })
}

export const songMeta = (room, path) => (room && path ? metas.get(`${room}|${path}`) || null : null)
export function useSongMeta(room, path) {
  useEffect(() => { loadSongMeta(room) }, [room])
  useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn) }, () => ver)
  return songMeta(room, path)
}
export const onSongMeta = (fn) => { subs.add(fn); return () => subs.delete(fn) }

export async function saveSongMeta(room, path, { title, artist, cover }) {
  const { data: { session } } = await supabase.auth.getSession()
  const me = session?.user?.id
  if (!me || !room || !path) return 'Not signed in'
  const row = { room_id: room, path, title: (title || '').trim().slice(0, 120) || null, artist: (artist || '').trim().slice(0, 120) || null, cover: cover || null, updated_by: me, updated_at: new Date().toISOString() }
  const { error } = await supabase.from('roar_song_meta').upsert(row, { onConflict: 'room_id,path' })
  if (error) return error.message || 'Could not save'
  put(row)
  return ''
}

export async function uploadSongCover(file) {
  const { data: { session } } = await supabase.auth.getSession()
  const me = session?.user?.id
  if (!me) throw new Error('Not signed in')
  const path = `${me}/songcover-${Date.now()}.jpg`
  const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: 'image/jpeg' })
  if (up.error) throw up.error
  return supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl
}

/* A song sent on to another chat (Forward, Share with, the Workspace's Send to) takes its name, artist and cover with it
   (Alex, 19 Dec 2026): the copy has a new chat and a new path, so its own row is written there. */
async function metaOf(room, path) {
  if (!room || !path) return null
  const m = songMeta(room, path)
  if (m) return m
  const { data } = await supabase.from('roar_song_meta').select('title, artist, cover').eq('room_id', room).eq('path', path).maybeSingle()
  return data
}
export async function copySongMeta(fromRoom, fromPath, toRoom, toPath) {
  if (!fromRoom || !fromPath || !toRoom || !toPath) return
  const m = await metaOf(fromRoom, fromPath)
  if (m && (m.title || m.artist || m.cover)) await saveSongMeta(toRoom, toPath, m)
}

/* The song as it leaves RoarMe (Save, the phone's share sheet): the file named by the name it was given, with that name, the
   artist and the cover written inside it (songTags.js), so RoarPlay, Music and every other player show them. Whatever goes
   wrong with the words, the song itself is still saved, as it was sent. */
const cleanName = (s) => s.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '')
export async function songName(file, room) {
  const m = await metaOf(room, file?.path).catch(() => null), was = file?.name || 'song.mp3'
  const ext = (was.match(/\.\w{1,5}$/) || [''])[0], title = cleanName(m?.title || '')
  return { m, name: !title ? was : title.toLowerCase().endsWith(ext.toLowerCase()) ? title : `${title}${ext}` }
}
export async function songFile(file, room) {
  const [{ m, name }, r] = await Promise.all([songName(file, room), fileLink(file).then((u) => fetch(u))])
  if (!r.ok) throw new Error('download')
  let blob = await r.blob()
  try {
    let pic = null
    if (m?.cover) { const c = await fetch(m.cover); if (c.ok) { const b = await c.blob(); pic = { type: b.type === 'image/png' ? 'image/png' : 'image/jpeg', bytes: new Uint8Array(await b.arrayBuffer()) } } }
    if (m) blob = await tagSong(blob, { title: (m.title || '').trim(), artist: (m.artist || '').trim(), pic })
  } catch { /* the song as it is */ }
  return new File([blob], name, { type: file?.type || blob.type || 'audio/mpeg' })
}
