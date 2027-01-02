// PROjects, the small part every chat needs (24 Dec 2026, a lighter start): stages, the chip in the list, the live list of
// projects, what goes to the Workspace and the ordino's card. The Workspace itself is pro.jsx, fetched when one is open.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { lsGet, lsSet } from './cache.js'
import { hubCall, hubSoon, hubState } from './hub.jsx'
import { supabase } from './lib.js'
import { I } from './ui.jsx'
import { FULL } from './fullIcons.jsx'

/* RoarMe Pro (Alex, 22 Nov, from the sample https://claude.ai/artifact/HzxD32EAhTGsWVS7QPs4dT, "Pro grouped"): the same
   chat, with a group able to be a project. Only on the website on a computer for now (not the iPhone app, not the Mac
   apps). The chat list stays the chat list (Projects and Direct join its folders, a project shows its stage); the open
   chat keeps everything it has, and a panel at its right holds the project: stage, due date, brief, fields, its files in
   folders and its tasks. Turning Pro off hides all of this; the rows in roar_pro_projects stay (supabase/pro.sql). */

// everywhere: the website, the computer apps and the iPhone app (Alex, 22 Nov: "put it out everywhere")
export const proOk = () => typeof window !== 'undefined'
// a project's stages: these to start, renamed, added or taken away per project (Alex, 22 Nov: "the names will change")
export const DEFAULT_STAGES = [{ id: 'dev', name: 'Development', c: '#8a8f98' }, { id: 'prep', name: 'Pre-production', c: '#d48806' }, { id: 'shoot', name: 'Shooting', c: '#e5483f' }, { id: 'post', name: 'Post-production', c: '#7b4dff' }, { id: 'done', name: 'Delivered', c: '#14a37f' }]
export const stagesOf = (p) => (Array.isArray(p?.stages) && p.stages.length ? p.stages : DEFAULT_STAGES)
// a project at its Delivered stage (by name, or the starting stages' last one) sits in Archived Projects (Alex, 22 Nov)
export const isDelivered = (p) => { if (!p) return false; const st = stagesOf(p).find((s) => s.id === p.status); return st ? /^delivered$/i.test((st.name || '').trim()) || st.id === 'done' : false }
export const stageOf = (p) => stagesOf(p).find((s) => s.id === p?.status) || stagesOf(p)[0]
export const ProChip = ({ p }) => { const s = stageOf(p); return <span className="prj-chip" style={{ '--pc': s.c }}>{s.name}</span> }
// every project I can see, live
/* one Workspace background for every project (Alex, 25 Nov: "a setting for all; a project can still have its own"):
   roar_profiles.ws_bg_all / ws_bg_all_op, kept on the device too. A project with no background of its own shows it; the
   projects I run that follow it get it written into roar_pro_projects, so everyone in them sees it. 'none' = this
   project wants no background at all. */
export const WSALL_KEY = 'roarme-wsbg-all'
export const wsAllNow = () => { try { return JSON.parse(localStorage.getItem(WSALL_KEY) || 'null') } catch { return null } }
export const wsAllPatch = () => { const v = wsAllNow(); return v?.url ? { ws_bg: v.url, ws_bg_op: v.op ?? 40 } : {} }
/* map is the cloud's copy, whole: the Workspace and every change work on it alone. list is what the chat list asks (its
   stage and the stages' names), kept on the device beside the chats, so a delivered project is in Archived Projects from
   the first frame and with no internet (Alex, 2 Jan 2027: "first it shows all the projects, then the folder with the
   archived"). unsure(r): a project whose stage nobody has said yet, only the first time on a device; four seconds at most. */
const lightOf = (p) => ({ room_id: p.room_id, status: p.status, ...(Array.isArray(p.stages) && p.stages.length ? { stages: p.stages.map(({ id, name, c }) => ({ id, name, c })) } : {}) })
export function useProjects(me, on) {
  const [map, setMap] = useState({})
  const [kept] = useState(() => lsGet(`projects-${me.id}`) || {})
  const [loaded, setLoaded] = useState(false) // the cloud has answered once
  const [waiting, setWaiting] = useState(true)
  useEffect(() => { const t = setTimeout(() => setWaiting(false), 4000); return () => clearTimeout(t) }, [])
  useEffect(() => { if (loaded) lsSet(`projects-${me.id}`, Object.fromEntries(Object.values(map).map((p) => [p.room_id, lightOf(p)]))) }, [loaded, map, me.id])
  const list = useMemo(() => {
    if (loaded) return map
    const l = { ...kept }
    for (const id in map) l[id] = { ...l[id], ...map[id] }
    return l
  }, [loaded, map, kept])
  const unsure = useCallback((r) => waiting && !!r.project && !list[r.room_id], [waiting, list])
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('roar_pro_projects').select('*')
    if (!error) { setMap(Object.fromEntries((data || []).map((p) => [p.room_id, p]))); setLoaded(true) }
    setWaiting(false)
  }, [])
  useEffect(() => {
    if (!on) return undefined
    load()
    const ch = supabase.channel(`roar-pro-projects-${me.id}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_pro_projects' }, (ev) => {
        if (ev.eventType === 'DELETE') setMap((m) => { const n = { ...m }; delete n[ev.old.room_id]; return n })
        // a live change leaves out big unchanged columns (the hub's songs, ordinos, scouts with photos): what it does not
        // carry is kept, so the songs no longer show and then vanish (Alex, 22 Nov)
        else if (ev.new?.room_id) setMap((m) => ({ ...m, [ev.new.room_id]: { ...(m[ev.new.room_id] || {}), ...Object.fromEntries(Object.entries(ev.new).filter(([, v]) => v !== undefined)) } }))
      })
      .subscribe()
    // back in front (the phone froze the live link meanwhile): read them again
    const wake = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', wake)
    return () => { supabase.removeChannel(ch); document.removeEventListener('visibilitychange', wake) }
  }, [on, me.id, load])
  const save = useCallback(async (roomId, patch) => {
    setMap((m) => ({ ...m, [roomId]: { ...(m[roomId] || {}), room_id: roomId, ...patch } }))
    const { data, error } = await supabase.from('roar_pro_projects').upsert({ room_id: roomId, ...patch }, { onConflict: 'room_id' }).select().single()
    if (error) { load(); throw error }
    setMap((m) => ({ ...m, [roomId]: data }))
    if (['scouts', 'tasks', 'status', 'due', 'fields'].some((k) => k in patch)) hubSoon(roomId)
    return data
  }, [load])
  const remove = useCallback(async (roomId) => {
    // Stop Being a Project unlinks it from the Production Hub first; the hub's project stays (Alex, 22 Nov)
    try { if (await hubState(roomId, true)) await hubCall({ action: 'unlink', room: roomId }) } catch { /* not linked, or the hub is away */ }
    const { error } = await supabase.from('roar_pro_projects').delete().eq('room_id', roomId)
    if (error) throw error
    setMap((m) => { const n = { ...m }; delete n[roomId]; return n })
  }, [])
  return { map, list, unsure, save, remove, reload: load }
}
/* ---------- files in folders ---------- */
export const EXT = (f) => ((f?.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase() || ''
export const DOCS = /^(pdf|docx?|pages|txt|rtf|odt|xlsx?|numbers|csv|pptx?|key|fdx|fountain|celtx|md)$/
export const folderOf = (m) => {
  const f = m.file || {}, t = f.type || '', e = EXT(f)
  if (m.kind === 'image' || /^image\//.test(t) || /^(jpe?g|png|heic|webp|gif|tiff?|dng|raw|psd)$/.test(e)) return 'photos'
  if (/^video\//.test(t) || /^(mov|mp4|m4v|avi|mkv|mxf|braw|r3d)$/.test(e)) return 'videos'
  if (/^audio\//.test(t) || /^(wav|mp3|m4a|aiff?|flac|ogg)$/.test(e)) return 'audio'
  if (DOCS.test(e) || /pdf|word|text|sheet|presentation/.test(t)) return 'docs'
  return 'other'
}
// what goes to the side in a project (Alex, 22 Nov: "voice stays in the chat, all the rest and the maps too go to the
// right"): photos, videos, round videos, documents, sound files, places, live locations, polls and contacts. Text, voice
// messages, call cards, scheduled calls and locked messages stay in the chat.
export const isAsset = (m) => {
  const f = m.file
  if (!f || m.kind === 'voice') return false
  if ((m.kind === 'image' || m.kind === 'file') && f.path) return true
  // a scheduled meeting and a group call's card stay in the chat (tap to join); the Workspace has no Calls tab since
  // 25 Nov (its three buttons are on the Overview)
  return !!(f.location || f.live || f.poll || f.contact)
}
// the tabs things go to, with the words for one and for many (the line left in the chat)
export const ASIDE_TABS = { media: ['Media', 'photo or video', 'photos and videos'], files: ['Files', 'file', 'files'], music: ['Music', 'song or sound', 'songs and sounds'], places: ['Places', 'place', 'places'], polls: ['Polls', 'poll', 'polls'], contacts: ['Contacts', 'contact', 'contacts'], calls: ['Calls', 'call', 'calls'] }
// which tab of the project a message went to
export const asideTab = (m) => {
  const f = m.file || {}
  if (f.groupcall || f.event) return 'calls'
  if (f.location || f.live) return 'places'
  if (f.poll) return 'polls'
  if (f.contact) return 'contacts'
  return isMediaMsg(m) ? 'media' : 'files'
}
export const isFileMsg = (m) => (m.kind === 'image' || m.kind === 'file') && !!m.file?.path && !m.file.groupcall
export const isMediaMsg = (m) => isFileMsg(m) && (folderOf(m) === 'photos' || folderOf(m) === 'videos')
/* ---------- the tabs as a menu: a line sign over the word, spread across (Alex, 22 Nov: "like a menu") ---------- */
export const tsv = (d) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
export const TAB_I = {
  overview: tsv(FULL.tiles),
  media: tsv(FULL.image),
  files: tsv(FULL.fileLines),
  music: tsv(FULL.note),
  scout: tsv(FULL.map), // a folded map (Alex, 22 Nov: "the camera does not say location")
  calls: tsv(FULL.video),
  links: tsv(<><path strokeWidth="2.4" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path strokeWidth="2.4" d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>),
  polls: tsv(FULL.poll),
  places: tsv(FULL.place),
  contacts: tsv(FULL.person),
  tasks: tsv(FULL.tasks),
  admin: tsv(FULL.case),
  stats: tsv(FULL.stats),
}
export const FWD_I = tsv(FULL.forward)
// an ordino message in the chat: sent with file.ordino, or (sent before that) the text "📋 Label: Title / when / link"
// the ordino's name with its artist (Alex, 22 Nov: "we want the name too: Ιουλία Καλλιμάνη – INTRO VIDEO")
export const ordName = (o, artist = '') => [o.artist || artist, o.title].filter(Boolean).join(' – ') || 'Ordino'
// RoarSheet's links, and the ones from when it was Roardino
export const ORD_URL = /https:\/\/themadlions\.com\/(?:roarsheet|roardino)\/\?t=[\w-]+/
export function ordinoOf(m) {
  if (m.file?.ordino?.url) return m.file.ordino
  if (m.kind !== 'text' || !String(m.body || '').startsWith('📋')) return null
  const url = (String(m.body).match(ORD_URL) || [])[0]
  if (!url) return null
  const lines = String(m.body).split('\n').map((x) => x.trim()).filter(Boolean)
  const head = lines[0].replace(/^📋\s*/, '')
  const cut = head.indexOf(': ')
  return { url, label: cut > 0 ? head.slice(0, cut) : 'Ordino', title: cut > 0 ? head.slice(cut + 2) : head, when: lines.length > 2 ? lines[1] : '' }
}
// its card: the label, the title, the day / call / place, View for everyone, and the link with Copy
export function OrdinoCard({ o, onView }) {
  const [done, setDone] = useState(false)
  const when = o.when || [o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ')
  const copy = async (e) => {
    e.stopPropagation()
    try { await navigator.clipboard.writeText(o.url) } catch {
      const t = document.createElement('textarea'); t.value = o.url; document.body.appendChild(t); t.select(); try { document.execCommand('copy') } catch { /* nothing more to try */ } t.remove()
    }
    setDone(true); setTimeout(() => setDone(false), 1600)
  }
  return (
    <span className="ordc" style={{ '--oa': o.accent || '#d4a017' }} onClick={(e) => e.stopPropagation()}>
      <span className="ordc-top">
        <i className="ordc-ico">{TAB_I.files}</i>
        <span className="ordc-text"><span className="ordc-label">{o.label || 'Ordino'}</span><b>{ordName(o)}</b>{when && <small>{when}</small>}</span>
      </span>
      <button type="button" className="ordc-view" onClick={(e) => { e.stopPropagation(); onView() }}>View the Ordino</button>
      <span className="ordc-link"><a href={o.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{o.url.replace(/^https:\/\//, '')}</a><button type="button" className="ordc-copy" onClick={copy}>{done ? I.check : COPY_I}<span>{done ? 'Copied' : 'Copy'}</span></button></span>
    </span>
  )
}
export const COPY_I = <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.copy}</svg>
// the ordino read inside RoarMe, its own published page in a window
export function OrdinoView({ o, onClose, onSend }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return createPortal(
    <div className="prd" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="prd-card prw-ordwin">
        <div className="prd-head">
          <span className="prj-ftext"><b>{ordName(o)}</b><small>{o.label || 'Ordino'}</small></span>
          {onSend && <button type="button" className="pill-btn" onClick={onSend}>{FWD_I}<span>Send to…</span></button>}
          <a className="pill-btn" href={o.url} target="_blank" rel="noopener noreferrer">{I.right}<span>Open</span></a>
          <button type="button" className="round" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>
        <iframe className="prw-ordframe" src={o.url} title={o.title || 'Ordino'} />
      </div>
    </div>,
    document.body,
  )
}
