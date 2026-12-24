import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { pickPhoto } from './photoPick.jsx'
import { POP_ROOM, wsCan, wsDock, wsOpen } from './wsPop.js'
import { createPortal } from 'react-dom'
import { Avatar, CropModal, I, Lens, Modal } from './ui.jsx'
import { AUDIO_EXT, mmss, player, shapeOf, usePlayer, useWave } from './player.jsx'
import { useSongMeta, copySongMeta } from './songMeta.js'
import { errText, fileLink, haptic, nameOf, picLink, shrinkImage, supabase } from './lib.js'
import { hubCall, hubLink, hubMe, hubPull, hubSoon, hubState } from './hub.jsx'
import { HubCalendar } from './hubCal.jsx'
import { getPrefs, setPrefs, usePrefs } from './prefs.js'

const PollCard = lazy(() => import('./poll.jsx').then((m) => ({ default: m.PollCard })))
const PdfView = lazy(() => import('./pdfview.jsx').then((m) => ({ default: m.PdfView })))

/* RoarMe Pro (Alex, 22 Nov, from the sample https://claude.ai/artifact/HzxD32EAhTGsWVS7QPs4dT, "Pro grouped"): the same
   chat, with a group able to be a project. Only on the website on a computer for now (not the iPhone app, not the Mac
   apps). The chat list stays the chat list (Projects and Direct join its folders, a project shows its stage); the open
   chat keeps everything it has, and a panel at its right holds the project: stage, due date, brief, fields, its files in
   folders and its tasks. Turning Pro off hides all of this; the rows in roar_pro_projects stay (supabase/pro.sql). */

// everywhere: the website, the computer apps and the iPhone app (Alex, 22 Nov: "put it out everywhere")
export const proOk = () => typeof window !== 'undefined'
// a screen too narrow for the chat and the workspace side by side: they become two pages (Alex, 22 Nov, version B)
const NARROW = '(max-width: 760px)' // a phone; a computer's narrow window keeps the workspace beside the chat (Alex, 22 Nov)
function useNarrow() {
  const [n, setN] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => { const q = window.matchMedia(NARROW); const f = () => setN(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return n
}

// a project's stages: these to start, renamed, added or taken away per project (Alex, 22 Nov: "the names will change")
export const DEFAULT_STAGES = [{ id: 'dev', name: 'Development', c: '#8a8f98' }, { id: 'prep', name: 'Pre-production', c: '#d48806' }, { id: 'shoot', name: 'Shooting', c: '#e5483f' }, { id: 'post', name: 'Post-production', c: '#7b4dff' }, { id: 'done', name: 'Delivered', c: '#14a37f' }]
const STAGE_COLOURS = ['#8a8f98', '#d48806', '#e5483f', '#7b4dff', '#14a37f', '#3a8ee6', '#d6338a', '#0f6e7a']
export const stagesOf = (p) => (Array.isArray(p?.stages) && p.stages.length ? p.stages : DEFAULT_STAGES)
// a project at its Delivered stage (by name, or the starting stages' last one) sits in Archived Projects (Alex, 22 Nov)
export const isDelivered = (p) => { if (!p) return false; const st = stagesOf(p).find((s) => s.id === p.status); return st ? /^delivered$/i.test((st.name || '').trim()) || st.id === 'done' : false }
// the stages one picks from: not Development (before a project starts) or Delivered (Mark as Delivered, Alex 22 Nov)
const edgeStage = (st) => st.id === 'dev' || st.id === 'done' || /^(development|delivered)$/i.test((st.name || '').trim())
export const pickStages = (p) => stagesOf(p).filter((st) => !edgeStage(st))
const doneStage = (p) => stagesOf(p).find((st) => st.id === 'done' || /^delivered$/i.test((st.name || '').trim()))
export const stageOf = (p) => stagesOf(p).find((s) => s.id === p?.status) || stagesOf(p)[0]
export const ProChip = ({ p }) => { const s = stageOf(p); return <span className="prj-chip" style={{ '--pc': s.c }}>{s.name}</span> }

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2))
// a project's first facts (Alex, 22 Nov: "artist / client, apart title, apart category"; Budget stays); Add Field adds more
const FIELD_START = ['Artist / Client', 'Title', 'Category'] // no Budget (Alex, 22 Nov)
const CATEGORIES = ['Music Video', 'Commercial', 'Feature Film', 'Short Film', 'Documentary', 'TV Series', 'Branded Content', 'Photoshoot', 'Live Event']

// every project I can see, live
/* one Workspace background for every project (Alex, 25 Nov: "a setting for all; a project can still have its own"):
   roar_profiles.ws_bg_all / ws_bg_all_op, kept on the device too. A project with no background of its own shows it; the
   projects I run that follow it get it written into roar_pro_projects, so everyone in them sees it. 'none' = this
   project wants no background at all. */
const WSALL_KEY = 'roarme-wsbg-all'
export const wsAllNow = () => { try { return JSON.parse(localStorage.getItem(WSALL_KEY) || 'null') } catch { return null } }
const keepWsAll = (v) => { try { localStorage.setItem(WSALL_KEY, JSON.stringify(v)) } catch { /* private window */ } window.dispatchEvent(new Event('roarme-wsbg-all')) }
export const wsAllPatch = () => { const v = wsAllNow(); return v?.url ? { ws_bg: v.url, ws_bg_op: v.op ?? 40 } : {} }
async function wsAllLoad(meId) {
  const { data: rows, error } = await supabase.rpc('roar_ws_bg_all') // roar_profiles is not readable column by column
  const data = rows?.[0]
  if (error || !data) return
  const v = data.url ? { url: data.url, op: data.op ?? 40 } : null
  if (JSON.stringify(v) !== JSON.stringify(wsAllNow())) keepWsAll(v)
}
export function useWsAll(meId) {
  const [v, setV] = useState(wsAllNow)
  useEffect(() => {
    const f = () => setV(wsAllNow())
    window.addEventListener('roarme-wsbg-all', f)
    if (meId) wsAllLoad(meId).catch(() => {})
    return () => window.removeEventListener('roarme-wsbg-all', f)
  }, [meId])
  return v
}
async function wsAllSet(meId, v) {
  const prev = wsAllNow()
  const { error } = await supabase.from('roar_profiles').update({ ws_bg_all: v?.url || null, ws_bg_all_op: v?.op ?? 40 }).eq('id', meId)
  if (error) throw error
  keepWsAll(v)
  const { data } = await supabase.from('roar_members').select('room_id').eq('user_id', meId).eq('role', 'admin')
  const ids = (data || []).map((x) => x.room_id)
  if (!ids.length) return
  const { data: ps } = await supabase.from('roar_pro_projects').select('room_id, ws_bg').in('room_id', ids)
  const follow = (ps || []).filter((p) => !p.ws_bg || (prev?.url && p.ws_bg === prev.url)).map((p) => p.room_id)
  if (follow.length) await supabase.from('roar_pro_projects').update({ ws_bg: v?.url || null, ws_bg_op: v?.op ?? 40 }).in('room_id', follow)
}

export function useProjects(me, on) {
  const [map, setMap] = useState({})
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('roar_pro_projects').select('*')
    if (!error) setMap(Object.fromEntries((data || []).map((p) => [p.room_id, p])))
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
  return { map, save, remove, reload: load }
}

/* ---------- files in folders ---------- */
const EXT = (f) => ((f?.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase() || ''
const DOCS = /^(pdf|docx?|pages|txt|rtf|odt|xlsx?|numbers|csv|pptx?|key|fdx|fountain|celtx|md)$/
const folderOf = (m) => {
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
const isFileMsg = (m) => (m.kind === 'image' || m.kind === 'file') && !!m.file?.path && !m.file.groupcall
const isMediaMsg = (m) => isFileMsg(m) && (folderOf(m) === 'photos' || folderOf(m) === 'videos')
const FOLDERS = [['docs', 'Documents'], ['photos', 'Photos'], ['videos', 'Videos'], ['audio', 'Audio'], ['other', 'Other']]
const tagOf = (m) => (EXT(m.file) || (m.kind === 'image' ? 'jpg' : 'file')).slice(0, 4).toUpperCase()
const sizeText = (n) => (!n ? '' : n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)

function useRoomFiles(roomId) {
  const [files, setFiles] = useState(null)
  useEffect(() => {
    let gone = false, timer = 0
    setFiles(null)
    const load = () => supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', roomId).not('file', 'is', null)
      .is('deleted_at', null).order('created_at', { ascending: false }).limit(500)
      .then(({ data }) => { if (!gone) setFiles((data || []).filter(isAsset)) })
    load()
    // what is sent or deleted while the panel is open shows here at once
    const ch = supabase.channel(`pro-files-${roomId}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages', filter: `room_id=eq.${roomId}` }, () => { clearTimeout(timer); timer = setTimeout(load, 700) })
      .subscribe()
    return () => { gone = true; clearTimeout(timer); supabase.removeChannel(ch) }
  }, [roomId])
  return files
}

function Thumb({ m }) {
  const [src, setSrc] = useState('')
  const pic = folderOf(m) === 'photos' || m.file?.thumb
  useEffect(() => {
    let gone = false
    if (pic) picLink(m.file).then((u) => { if (!gone && u) setSrc(u) }).catch(() => {})
    return () => { gone = true }
  }, [m.id])
  return <i className={`prj-tag prj-k-${folderOf(m)}`}>{src ? <img src={src} alt="" /> : tagOf(m)}</i>
}

async function openFile(m) {
  // the computer apps open a link in the browser themselves; a blank window first would go nowhere there
  if (window.roarDesktop) { const u = await fileLink(m.file).catch(() => ''); if (u) window.open(u, '_blank'); return }
  const w = window.open('', '_blank')
  try {
    const u = await fileLink(m.file)
    if (w) w.location.href = u; else window.location.assign(u)
  } catch { if (w) w.close() }
}
function Files({ files, onJump, aside = false }) {
  const [open, setOpen] = useState('')
  if (!files) return <p className="prj-quiet">Loading…</p>
  files = files.filter(isFileMsg)
  if (!files.length) return <p className="prj-quiet">Nothing shared yet. Files and photos sent here gather in folders.</p>
  const by = Object.fromEntries(FOLDERS.map(([k]) => [k, files.filter((m) => folderOf(m) === k)]))
  return (
    <div className="prj-folders">
      {FOLDERS.filter(([k]) => by[k].length).map(([k, label]) => (
        <div key={k} className={`prj-folder${open === k ? ' open' : ''}`}>
          <button type="button" className="prj-frow" onClick={() => setOpen(open === k ? '' : k)}>
            <span className={`prj-fico prj-k-${k}`}>{I.folder}</span><b>{label}</b><small>{by[k].length}</small><span className="prj-car">{I.right}</span>
          </button>
          {open === k && (
            <div className="prj-flist">
              {by[k].slice(0, 60).map((m) => (
                <button key={m.id} type="button" className="prj-file" onClick={() => (aside ? openFile(m) : onJump(m.id))} title={aside ? 'Open' : 'Show in chat'}>
                  <Thumb m={m} /><span className="prj-ftext"><b>{m.file.name || (m.kind === 'image' ? 'Photo' : 'File')}</b>{aside && m.body?.trim() && <em>{m.body.trim()}</em>}<small>{[sizeText(m.file.size), new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</small></span>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/* ---------- places, polls and contacts at the side ---------- */
// a place opens in Google Maps (Alex, 22 Nov)
const mapUrl = (l) => `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`
// a link to a map (Alex, 22 Nov: "Google Maps links, like https://maps.app.goo.gl/…, go to Places; the link stays in the chat")
const MAP_RX = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.apple\.com|(www\.)?openstreetmap\.org)/i
export const isMapLink = (u) => MAP_RX.test(u)
const mapName = (u) => {
  const m = u.match(/\/place\/([^/@?]+)/) || u.match(/[?&]q=([^&]+)/)
  if (m) { try { return decodeURIComponent(m[1].replace(/\+/g, ' ')) } catch { /* left as it is */ } }
  return /apple/i.test(u) ? 'Apple Maps' : /openstreetmap/i.test(u) ? 'OpenStreetMap' : 'Google Maps'
}
// a small bin on most things in the workspace (Alex, 22 Nov: "a small bin, it asks twice, and it deletes")
const Trash = ({ onClick, className = '' }) => (onClick ? <button type="button" className={`round prw-trash ${className}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick() }} title="Delete" aria-label="Delete">{I.trash}</button> : null)
// a button at the right of a map link or a place: Add to Location Scout (Alex, 22 Nov), or Added once it is there
const AddScout = ({ onAdd, has }) => (onAdd ? <button type="button" className={`pill-btn prw-addscout${has ? ' done' : ''}`} disabled={has} onClick={onAdd}>{has ? I.check : I.plus}<span>{has ? 'In Location Scout' : 'Add to Location Scout'}</span></button> : null)
function Places({ list, maps = [], people = {}, me, onAdd, hasUrl = () => false, onDrop, share }) {
  return (
    <div className="prj-list">
      {maps.map(({ u, m }, i) => (
        <div key={`${m.id}-${i}`} className="prw-link">
          <a className="prj-row" href={u} target="_blank" rel="noopener noreferrer" title={u}>
            <i className="prj-tag prj-k-place">{I.place}</i>
            <span className="prj-ftext"><b>{mapName(u)}</b><small>{[m.user_id === me?.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0], new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].join(' · ')}</small></span>
          </a>
          <AddScout has={hasUrl(u)} onAdd={onAdd && (() => onAdd({ name: mapName(u), mapsUrl: u, address: '' }))} />
          {share && share({ link: u })}
          <Trash onClick={onDrop && (() => onDrop(m, 'this message with the link'))} />
        </div>
      ))}
      {list.map((m) => {
        const l = m.file.location || {}
        const live = !!m.file.live
        const on = live && (!m.file.live.until || new Date(m.file.live.until) > new Date())
        const row = (
          <a key={m.id} className="prj-row" href={mapUrl(l)} target="_blank" rel="noopener noreferrer" title="Open the map">
            <i className="prj-tag prj-k-place">{I.place}</i>
            <span className="prj-ftext"><b>{live ? 'Live Location' : l.name || 'Place'}</b><small>{[live ? (on ? 'Sharing now' : 'Ended') : l.addr, new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</small></span>
            {on && <span className="prj-live" />}
          </a>
        )
        return <div key={m.id} className="prw-link">{row}{onAdd && !live && <AddScout has={hasUrl(mapUrl(l))} onAdd={() => onAdd({ name: l.name || 'Place', address: l.addr || '', mapsUrl: mapUrl(l), lat: l.lat, lon: l.lng })} />}{share && !live && share({ msg: m })}<Trash onClick={onDrop && (() => onDrop(m, 'this place'))} /></div>
      })}
    </div>
  )
}
function Contacts({ list, people, onDrop, share }) {
  return (
    <div className="prj-list">
      {list.map((m) => {
        const c = m.file.contact, p = people[c.id]
        return (
          <div key={m.id} className="prw-link">
            <button type="button" className="prj-row" onClick={() => window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: c.id } }))}>
              <Avatar src={p?.avatar_url || c.avatar} name={p ? nameOf(p) : c.name} size={32} />
              <span className="prj-ftext"><b>{p ? nameOf(p) : c.name}</b><small>@{p?.username || c.username}</small></span>
            </button>
            {share && share({ msg: m })}
            <Trash onClick={onDrop && (() => onDrop(m, 'this contact'))} />
          </div>
        )
      })}
    </div>
  )
}

/* ---------- a section that folds ---------- */
function Section({ id, title, count, children, extra }) {
  const key = `roarme-pro-${id}`
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) !== '0' } catch { return true } })
  const flip = () => { setOpen(!open); try { localStorage.setItem(key, open ? '0' : '1') } catch { /* private window */ } }
  return (
    <section className={`prj-sec${open ? ' open' : ''}`}>
      <div className="prj-sechead">
        <button type="button" className="prj-secbtn" onClick={flip}><span className="prj-car">{I.right}</span><span>{title}</span>{count != null && <small>{count}</small>}</button>
        {extra}
      </div>
      {open && <div className="prj-secbody">{children}</div>}
    </section>
  )
}

/* ---------- text that saves when it lets go ---------- */
function Field({ value, onSave, placeholder, area = false, className = '', list }) {
  const [v, setV] = useState(value || '')
  const ref = useRef(null)
  useEffect(() => { if (document.activeElement !== ref.current) setV(value || '') }, [value])
  useEffect(() => { if (area && ref.current) { ref.current.style.height = 'auto'; ref.current.style.height = `${ref.current.scrollHeight}px` } }, [v, area])
  const done = () => { if ((v || '') !== (value || '')) onSave(v) }
  const P = { ref, value: v, placeholder, className, list, onChange: (e) => setV(e.target.value), onBlur: done, onKeyDown: (e) => { if (e.key === 'Enter' && (!area || e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.blur() } if (e.key === 'Escape') { setV(value || ''); setTimeout(() => e.target.blur()) } } }
  return area ? <textarea rows={2} {...P} /> : <input {...P} />
}

/* ---------- tasks ---------- */
/* ---------- the panel ---------- */
function ProInner({ room, other, project, kit, rooms, titleOf, toast, onJump, onOpenRoom, me, people = {} }) {
  const files = useRoomFiles(room.room_id)
  // notices for one person (Alex, 22 Nov): put on a task, or a task of theirs marked done by someone else; a slim line in
  // a chat of the project that person sees, with the message sound, seen by nobody else (roar_messages.only_for)
  const noticeTasks = (before = [], after = []) => {
    const old = Object.fromEntries((before || []).map((t) => [t.id, t]))
    const rows = []
    for (const t of after || []) {
      const o = old[t.id]
      const added = (t.who || []).filter((u) => u !== me.id && !(o?.who || []).includes(u))
      added.forEach((u) => rows.push({ u, k: 'assign', t }))
      if (o && o.s !== 'done' && t.s === 'done') (t.who || []).filter((u) => u !== me.id).forEach((u) => rows.push({ u, k: 'done', t }))
    }
    if (!rows.length) return
    supabase.from('roar_members').select('user_id, role, channels').eq('room_id', room.room_id).in('user_id', [...new Set(rows.map((r) => r.u))]).then(({ data }) => {
      const by = Object.fromEntries((data || []).map((m) => [m.user_id, m]))
      const ins = rows.filter((r) => by[r.u]).map(({ u, k, t }) => {
        const m = by[u]
        const ch = m.role === 'admin' || (m.channels || ['prod']).includes('pre') ? 'pre' : (m.channels || ['prod'])[0]
        const words = k === 'assign' ? 'put you on a task' : 'marked your task done'
        return { room_id: room.room_id, user_id: me.id, kind: 'text', body: `${nameOf(me) || 'Someone'} ${words}: ${t.t || ''}`, channel: ch, only_for: u, file: { notice: { k, task: t.id, title: t.t || '' } } }
      })
      if (ins.length) supabase.from('roar_messages').insert(ins).then(({ error }) => { if (error) console.warn('notice', error.message) })
    })
  }
  const save = (patch) => {
    if (patch && Array.isArray(patch.tasks)) noticeTasks(project.tasks, patch.tasks)
    return kit.save(room.room_id, patch).catch((e) => toast(errText(e)))
  }

  if (room.kind !== 'group') {
    const together = rooms.filter((r) => r.kind === 'group' && kit.map[r.room_id] && other && (r.members || []).includes(other.id))
    return (
      <>
        <Section id="together" title="Projects together" count={together.length}>
          {together.length ? together.map((r) => (
            <button key={r.room_id} type="button" className="prj-link" onClick={() => onOpenRoom(r.room_id)}><b>{titleOf(r)}</b><ProChip p={kit.map[r.room_id]} /></button>
          )) : <p className="prj-quiet">No projects with {other ? nameOf(other).split(' ')[0] : 'them'} yet.</p>}
        </Section>
        <Section id="files" title="Shared files" count={files ? files.filter(isFileMsg).length : null}><Files files={files} onJump={onJump} /></Section>
      </>
    )
  }

  if (!project) {
    return (
      <>
        <div className="prj-make">
          <span className="prj-make-ico">{I.folder}</span>
          <b>Make this group a project</b>
          <p>A stage, a due date, a brief, its files in folders and its tasks, beside the chat. The chat stays as it is.</p>
          <button type="button" className="btn btn-main" onClick={() => save({ status: 'prep', fields: FIELD_START.map((k) => ({ k, v: '' })), ...wsAllPatch() }).then(() => hubLink(room.room_id))}>Make It a Project</button>
        </div>
        <Section id="files" title="Files" count={files ? files.filter(isFileMsg).length : null}><Files files={files} onJump={onJump} /></Section>
      </>
    )
  }

  // a project shows the workspace instead (Work)
  return null
}

/* ===================================================================================================================
   The project's workspace (Alex, 22 Nov, from the sample https://claude.ai/artifact/AKd1UNfScaixsPqkoaQqSg: "yes, let's
   go"): in a project the panel is the main thing and the chat a narrow column beside it. One row on top: the name,
   the stage as one button (a menu of stages, Rename Stages), the date as a button whose name changes (Shoot Date, Due
   Date, ... or one's own) and the people. Under it tabs: Overview, Media, Files, Location Scout, Calls, Links, Tags,
   and Polls, Places, Contacts when there are any, and Tasks.
   =================================================================================================================== */

const URL_RX = /https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]/g
const day = (d) => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short' })

// everything the workspace shows from the chat: messages with something attached, and text with links or #tags
function useRoomStuff(roomId) {
  const [stuff, setStuff] = useState({ assets: null, words: [] })
  useEffect(() => {
    let gone = false, timer = 0
    setStuff({ assets: null, words: [] })
    const load = async () => {
      const [a, w, h] = await Promise.all([
        supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', roomId).not('file', 'is', null).is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
        supabase.from('roar_messages').select('id, user_id, kind, body, created_at').eq('room_id', roomId).eq('kind', 'text').ilike('body', '%http%').is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
        supabase.from('roar_msg_hides').select('message_id').eq('room_id', roomId),
      ])
      const hid = new Set((h.data || []).map((x) => x.message_id))
      const keep = (l) => (l || []).filter((m) => !hid.has(m.id))
      if (!gone) setStuff({ assets: keep(a.data).filter(isAsset), words: keep(w.data) })
    }
    load()
    const ch = supabase.channel(`pro-stuff-${roomId}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages', filter: `room_id=eq.${roomId}` }, () => { clearTimeout(timer); timer = setTimeout(load, 700) })
      .subscribe()
    return () => { gone = true; clearTimeout(timer); supabase.removeChannel(ch) }
  }, [roomId])
  return stuff
}

/* ---------- a big viewer for photos and videos ---------- */
function Viewer({ items, index, onClose, people = {}, me }) {
  const [i, setI] = useState(index)
  const [src, setSrc] = useState('')
  const m = items[i]
  useEffect(() => {
    let gone = false
    setSrc('')
    if (m) fileLink(m.file).then((u) => { if (!gone) setSrc(u) }).catch(() => {})
    return () => { gone = true }
  }, [m])
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') setI((n) => Math.min(items.length - 1, n + 1)); if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1)) }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [items.length, onClose])
  if (!m) return null
  const video = folderOf(m) === 'videos'
  const who = m.user_id === me?.id ? 'You' : nameOf(people[m.user_id])
  return createPortal(
    <div className="prv" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <button type="button" className="round prv-x" onClick={onClose} aria-label="Close">{I.x}</button>
      {i > 0 && <button type="button" className="round prv-prev" onClick={() => setI(i - 1)} aria-label="Previous">{I.right}</button>}
      {i < items.length - 1 && <button type="button" className="round prv-next" onClick={() => setI(i + 1)} aria-label="Next">{I.right}</button>}
      <div className="prv-stage">{src ? (video ? <video key={src} src={src} controls autoPlay playsInline /> : <img src={src} alt="" />) : <span className="prv-wait" />}</div>
      <div className="prv-cap"><b>{m.file.name || (video ? 'Video' : 'Photo')}</b><small>{who} · {day(m.created_at)} · {i + 1} of {items.length}</small>{m.body?.trim() && <p>{m.body.trim()}</p>}</div>
    </div>,
    document.body,
  )
}

// a video with no still of its own: one small frame is taken from it once (320 px), kept on the device, and shown in
// place of the video, so Media does not load and play whole videos (Alex, 22 Nov: "slow, and they play by themselves")
const vStills = new Map()
function videoStill(file) {
  const key = `roarme-vthumb-${file.path || file.url}`
  if (vStills.has(key)) return vStills.get(key)
  let kept = ''
  try { kept = localStorage.getItem(key) || '' } catch { /* private window */ }
  if (kept) { const p = Promise.resolve(kept); vStills.set(key, p); return p }
  const p = fileLink(file).then((u) => new Promise((done) => {
    if (!u) { done(''); return }
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'
    const stop = setTimeout(() => { v.removeAttribute('src'); v.load(); done('') }, 15000)
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2) } catch { /* not seekable */ } }
    v.onseeked = () => {
      try {
        const w = 320, h = Math.round(320 * (v.videoHeight || 9) / (v.videoWidth || 16))
        const c = document.createElement('canvas'); c.width = w; c.height = h
        c.getContext('2d').drawImage(v, 0, 0, w, h)
        const d = c.toDataURL('image/jpeg', 0.7)
        try { localStorage.setItem(key, d) } catch { /* full */ }
        done(d)
      } catch { done('') }
      clearTimeout(stop); v.removeAttribute('src'); v.load()
    }
    v.onerror = () => { clearTimeout(stop); done('') }
    v.src = u
  }))
  vStills.set(key, p)
  return p
}
function Tile({ m, onOpen, onDrop, share }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let gone = false
    const vid = folderOf(m) === 'videos' && !m.file.thumb
    ;(vid ? videoStill(m.file) : picLink(m.file)).then((u) => { if (!gone && u) setSrc(u) }).catch(() => {})
    return () => { gone = true }
  }, [m.id])
  const video = folderOf(m) === 'videos'
  return (
    <span className="prw-tilewrap">
      <button type="button" className={`prw-tile${m.file.round ? ' round' : ''}`} onClick={onOpen} title={m.file.name || ''}>
        {src ? <img src={src} alt="" loading="lazy" /> : <i className="prw-tile-ph" />}
        {video && <span className="prw-play"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg></span>}
        <span className="prw-tile-meta">{m.file.name && !m.file.round ? m.file.name : day(m.created_at)}</span>
      </button>
      {share && share({ msg: m }, 'on-pic share-pic')}
      <Trash className="on-pic" onClick={onDrop && (() => onDrop(m, video ? 'this video' : 'this photo'))} />
    </span>
  )
}

/* ---------- small menus that hang from a button ---------- */


function Stages({ project, save, onClose }) {
  const [list, setList] = useState(() => stagesOf(project).map((s) => ({ ...s })))
  const put = (i, patch) => setList((l) => l.map((s, n) => (n === i ? { ...s, ...patch } : s)))
  return (
    <Modal title="Stages" onClose={onClose} foot={<><button type="button" className="btn" onClick={() => setList(DEFAULT_STAGES.map((s) => ({ ...s })))}>Reset</button><button type="button" className="btn btn-main" onClick={() => { const clean = list.map((s) => ({ ...s, name: s.name.trim().slice(0, 30) || 'Stage' })); save({ stages: clean, ...(clean.some((s) => s.id === project.status) ? {} : { status: clean[0].id }) }); onClose() }}>Save</button></>}>
      <div className="prw-stages">
        {list.map((s, i) => (
          <div key={s.id} className="prw-stage-row">
            <button type="button" className="prw-dotbtn" style={{ '--pc': s.c }} onClick={() => put(i, { c: STAGE_COLOURS[(STAGE_COLOURS.indexOf(s.c) + 1) % STAGE_COLOURS.length] })} aria-label="Change colour" title="Change colour" />
            <input value={s.name} maxLength={30} onChange={(e) => put(i, { name: e.target.value })} />
            {list.length > 1 && <button type="button" className="round prw-del" onClick={() => setList((l) => l.filter((_, n) => n !== i))} aria-label="Remove stage">{I.trash}</button>}
          </div>
        ))}
        {list.length < 10 && <button type="button" className="pill-btn prj-kvadd" onClick={() => setList((l) => [...l, { id: uid().slice(0, 8), name: 'New Stage', c: STAGE_COLOURS[l.length % STAGE_COLOURS.length] }])}>{I.plus}<span>Add Stage</span></button>}
      </div>
    </Modal>
  )
}

/* ---------- Location Scout ---------- */
const SCOUT_ST = [['option', 'Option', '#d48806'], ['confirmed', 'Confirmed', '#14a37f'], ['rejected', 'Rejected', '#e5483f']]
const scoutSt = (k) => SCOUT_ST.find((x) => x[0] === k) || SCOUT_ST[0]
const mapSearch = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`

async function putPhotos(roomId, files) {
  const out = []
  for (const raw of files) {
    if (!/^image\//.test(raw.type) && !/^video\//.test(raw.type)) continue
    const f = /^image\/(jpeg|png|webp)$/.test(raw.type) ? await shrinkImage(raw, 2048, 0.85).catch(() => raw) : raw
    if (f.size > 100e6) continue
    const safe = (raw.name || 'photo').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-60)
    const path = `${roomId}/scout-${uid()}-${safe}`
    const { error } = await supabase.storage.from('roar-files').upload(path, f, { contentType: f.type || raw.type })
    if (error) throw error
    // a lighter copy the TML Hub takes (its pictures are at most 2 MB)
    let small
    if (/^image\//.test(f.type || raw.type)) {
      try { const sm = await shrinkImage(raw, 1600, 0.8); const sp = `${roomId}/scout-small-${uid()}.jpg`; const r2 = await supabase.storage.from('roar-files').upload(sp, sm, { contentType: sm.type || 'image/jpeg' }); if (!r2.error) small = sp } catch { /* the hub takes the photo itself */ }
    }
    out.push({ path, name: raw.name, type: f.type || raw.type, size: f.size, ...(small ? { small } : {}) })
  }
  return out
}

function ScoutPhoto({ p, className = '', onClick }) {
  const [src, setSrc] = useState('')
  // a hub photo carries its small picture (thumb) beside the whole one (url): the small one for tiles
  useEffect(() => { let gone = false; picLink(p.thumb && !p.path ? { url: p.thumb } : p).then((u) => { if (!gone && u) setSrc(u) }).catch(() => {}); return () => { gone = true } }, [p.path || p.thumb || p.url])
  const pic = src ? <img src={src} alt="" loading="lazy" /> : <i className="prw-tile-ph" />
  // with nothing to do on a tap it is a plain picture: inside a row that is itself a button, a button broke the page's
  // layout (the Overview's Location Scout list threw its picture and status out of the box, Alex, 22 Nov)
  if (!onClick) return <span className={`prw-sph ${className}`}>{pic}</span>
  return <button type="button" className={`prw-sph ${className}`} onClick={onClick}>{pic}</button>
}

function ScoutEdit({ item, onSave, onDelete, onClose, roomId, toast }) {
  const [x, setX] = useState(item)
  const [busy, setBusy] = useState(false)
  const pick = useRef(null)
  const set = (patch) => setX((v) => ({ ...v, ...patch }))
  return (
    <Modal title={item.name ? 'Edit Location' : 'New Location'} onClose={onClose} foot={<>{onDelete && <button type="button" className="btn danger" onClick={onDelete}>Delete</button>}<button type="button" className="btn btn-main" disabled={busy} onClick={() => onSave({ ...x, name: (x.name || '').trim().slice(0, 80) || 'Location' })}>Save</button></>}>
      <div className="prw-form">
        <label><span>Name</span><input value={x.name || ''} maxLength={80} placeholder="Kypseli corner" onChange={(e) => set({ name: e.target.value })} autoFocus /></label>
        <label><span>Address</span><input value={x.address ?? x.addr ?? ''} maxLength={160} placeholder="Street, area, city" onChange={(e) => set({ address: e.target.value, addr: undefined })} /></label>
        <div className="prw-formrow"><span>Type</span><Lens className="seg" dep={x.type || 'Interior'}>{['Interior', 'Exterior', 'Both'].map((k) => <button key={k} type="button" className={(x.type || 'Interior') === k ? 'on' : ''} onClick={() => set({ type: k })}>{k}</button>)}</Lens></div>
        <div className="prw-formrow"><span>Status</span><Lens className="seg" dep={x.st}>{SCOUT_ST.map(([k, l]) => <button key={k} type="button" className={x.st === k ? 'on' : ''} onClick={() => set({ st: k })}>{l}</button>)}</Lens></div>
        <label><span>Contact</span><input value={x.contact || ''} maxLength={120} placeholder="Who to ask for" onChange={(e) => set({ contact: e.target.value })} /></label>
        <label><span>Phone</span><input value={x.phone || ''} maxLength={40} placeholder="+30 …" onChange={(e) => set({ phone: e.target.value })} /></label>
        <label><span>Map link</span><input value={x.mapsUrl || ''} maxLength={500} placeholder="https://maps.app.goo.gl/…" onChange={(e) => set({ mapsUrl: e.target.value.trim() })} /></label>
        <label><span>Permit</span><input value={x.permit || ''} maxLength={120} placeholder="Asked, granted, dates" onChange={(e) => set({ permit: e.target.value })} /></label>
        <label><span>Notes</span><textarea rows={3} value={x.notes || ''} maxLength={1000} placeholder="Power, sound, light, parking…" onChange={(e) => set({ notes: e.target.value })} /></label>
        <label><span>Tags</span><input value={(x.tags || []).join(', ')} maxLength={200} placeholder="rooftop, night, street" onChange={(e) => set({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12) })} /></label>
        <div className="prw-formrow top"><span>Photos</span>
          <div className="prw-sgrid">
            {(x.photos || []).map((p, n) => (
              <span key={p.path} className="prw-sgrid-it"><ScoutPhoto p={p} /><button type="button" className="round prw-del" onClick={() => set({ photos: x.photos.filter((_, k) => k !== n) })} aria-label="Remove photo">{I.x}</button></span>
            ))}
            <button type="button" className="prw-sadd" disabled={busy} onClick={() => pickPhoto(pick, { video: true })}>{busy ? '…' : I.plus}</button>
            <input ref={pick} type="file" accept="image/*,video/*" multiple hidden onChange={async (e) => { const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; setBusy(true); try { const got = await putPhotos(roomId, fs); setX((v) => ({ ...v, photos: [...(v.photos || []), ...got].slice(0, 40) })) } catch (er) { toast(errText(er)) } setBusy(false) }} />
          </div>
        </div>
      </div>
    </Modal>
  )
}

function Scout({ project, save, room, toast, onView, share }) {
  const list = Array.isArray(project.scouts) ? project.scouts : []
  const [edit, setEdit] = useState(null)
  // Cards or List (Alex, 22 Nov), kept on the device
  const [mode, setMode] = useState(() => { try { return localStorage.getItem('roarme-scout-mode') || 'cards' } catch { return 'cards' } })
  const pickMode = (m) => { setMode(m); try { localStorage.setItem('roarme-scout-mode', m) } catch { /* private window */ } }
  const put = (next) => save({ scouts: next })
  const step = (x) => put(list.map((y) => (y.id === x.id ? { ...y, st: SCOUT_ST[(SCOUT_ST.findIndex((s) => s[0] === y.st) + 1) % SCOUT_ST.length][0] } : y)))
  const where = (x) => x.address || x.addr || ''
  const mapOf = (x) => (x.mapsUrl || where(x) ? x.mapsUrl || mapSearch(where(x)) : '')
  const fresh = () => setEdit({ id: uid(), name: '', address: '', type: 'Interior', st: 'option', contact: '', phone: '', notes: '', mapsUrl: '', tags: [], photos: [] })
  const status = (x) => { const [, label, c] = scoutSt(x.st); return <button type="button" className="prj-chip prw-st" style={{ '--pc': c }} onClick={() => step(x)} title="Change status">{label}</button> }
  const mapBtn = (x) => (mapOf(x) ? <a className="round prw-ibtn" href={mapOf(x)} target="_blank" rel="noopener noreferrer" title="Open in Google Maps" aria-label="Open in Google Maps">{I.place}</a> : null)
  const editBtn = (x) => <button type="button" className="round prw-ibtn" onClick={() => setEdit(x)} title="Edit" aria-label="Edit">{I.edit}</button>
  const dropBtn = (x) => <Trash className="prw-ibtn" onClick={async () => { if ((await sure(`Delete ${x.name || 'this location'} from Location Scout?`)) && (await sure('Are you sure? Its photos and notes go too.'))) put(list.filter((y) => y.id !== x.id)) }} />
  return (
    <>
      <div className="prw-scouthead">
        <Lens className="seg prw-seg" dep={mode}>{[['cards', 'Cards'], ['list', 'List']].map(([k, l]) => <button key={k} type="button" className={mode === k ? 'on' : ''} onClick={() => pickMode(k)}>{l}</button>)}</Lens>
        <button type="button" className="pill-btn prw-boxbtn" onClick={fresh}>{I.plus}<span>New Location</span></button>
      </div>
      {!list.length && <p className="prj-quiet">No locations yet. New Location, or Add to Location Scout from a map link in Places.</p>}
      {mode === 'cards' ? (
        <div className="prw-cards">
          {list.map((x) => {
            const ph = x.photos || []
            return (
              <article key={x.id} className="prw-card">
                <div className="prw-cover">
                  {ph[0] ? <ScoutPhoto p={ph[0]} className="cover" onClick={() => onView(ph, 0)} /> : <button type="button" className="prw-cover-empty" onClick={() => setEdit(x)}>{TAB_I.scout}<span>Add photos</span></button>}
                  {status(x)}
                  {ph.length > 1 && <span className="prw-count">{I.image}{ph.length}</span>}
                </div>
                <div className="prw-card-in">
                  <div className="prw-card-top">
                    <button type="button" className="prw-card-title" onClick={() => setEdit(x)}><h3>{x.name}</h3>{where(x) && <small>{where(x)}</small>}</button>
                    <span className="prw-card-btns">{share && share({ scout: x })}{mapBtn(x)}{editBtn(x)}{dropBtn(x)}</span>
                  </div>
                  <span className="prw-card-meta"><i className="type">{x.type || 'Interior'}</i>{(x.contact || x.phone) && <i>{[x.contact, x.phone].filter(Boolean).join(' · ')}</i>}{(x.tags || []).map((t) => <i key={t}>{t}</i>)}</span>
                </div>
              </article>
            )
          })}
        </div>
      ) : list.length > 0 && (
        <div className="prw-slist">
          {list.map((x) => {
            const ph = x.photos || []
            return (
              <div key={x.id} className="prw-srow">
                {ph[0] ? <ScoutPhoto p={ph[0]} className="prw-sthumb" onClick={() => onView(ph, 0)} /> : <button type="button" className="prw-sthumb empty" onClick={() => setEdit(x)}>{TAB_I.scout}</button>}
                <button type="button" className="prw-stext" onClick={() => setEdit(x)}><b>{x.name}</b><small>{[where(x), x.type || 'Interior'].filter(Boolean).join(' · ')}</small></button>
                <span className="prw-scontact">{[x.contact, x.phone].filter(Boolean).join(' · ')}</span>
                {status(x)}
                <span className="prw-card-btns">{share && share({ scout: x })}{mapBtn(x)}{editBtn(x)}{dropBtn(x)}</span>
              </div>
            )
          })}
        </div>
      )}
      {edit && <ScoutEdit item={edit} roomId={room.room_id} toast={toast} onClose={() => setEdit(null)}
        onDelete={list.some((y) => y.id === edit.id) ? async () => { if ((await sure(`Delete ${edit.name || 'this location'}?`))) { put(list.filter((y) => y.id !== edit.id)); setEdit(null) } } : null}
        onSave={(x) => { put(list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]); setEdit(null) }} />}
    </>
  )
}

/* ---------- Calls ---------- */
// the three call buttons as a slim strip under the Workspace's tabs on the Overview (Alex, 25 Nov)
function CallStrip({ roomId }) {
  const go = (video) => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: roomId, video } }))
  return (
    <div className="prw-callstrip">
      <button type="button" className="btn btn-main" onClick={() => go(true)}>{I.video}<span>Video Chat</span></button>
      <button type="button" className="btn" onClick={() => go(false)}>{I.phone}<span>Voice Call</span></button>
      <button type="button" className="btn" onClick={() => window.dispatchEvent(new CustomEvent('roarme-roomact', { detail: { what: 'schedule' } }))}>{I.calendar}<span>Schedule</span></button>
    </div>
  )
}

/* ---------- Links and Tags ---------- */
function Links({ words, people, me, onJump, onDrop, share }) {
  const list = words.flatMap((m) => [...new Set(String(m.body).match(URL_RX) || [])].filter((u) => !isMapLink(u)).map((u) => ({ u, m })))
  if (!list.length) return <p className="prj-quiet">No links yet. Links sent in the chat stay there and gather here too.</p>
  return (
    <div className="prj-list prw-links">
      {list.map(({ u, m }, i) => {
        let host = u
        try { host = new URL(u).hostname.replace(/^www\./, '') } catch { /* not a full address */ }
        return (
          <div key={`${m.id}-${i}`} className="prw-link">
            <a className="prj-row" href={u} target="_blank" rel="noopener noreferrer"><i className="prj-tag prj-k-docs">{host.slice(0, 1).toUpperCase()}</i><span className="prj-ftext"><b>{host}</b><small>{u}</small></span></a>
            <button type="button" className="pill-btn prw-goto" onClick={() => onJump(m.id)}>{m.user_id === me.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0]} · {day(m.created_at)}</button>
            {share && share({ link: u })}
            <Trash onClick={onDrop && (() => onDrop(m, 'this message with the link'))} />
          </div>
        )
      })}
    </div>
  )
}

/* ---------- tasks on a board ---------- */
// Tasks as the TML Hub's (Alex, 22 Nov: "doing and done not as columns, inside each task, in list mode"): one list; each
// task has its own circle (done), its status as a tinted pill (To do, In progress, Blocked, Done), a due date, a priority,
// who it is for (@ in the words, or the face button) and subtasks; Completed folds away at the foot.
export const TASK_ST = [['todo', 'To do', '#8e8e93'], ['doing', 'In progress', '#3a86d8'], ['blocked', 'Blocked', '#e5484d'], ['done', 'Done', '#14a37f']]
const stOf = (s) => TASK_ST.find((x) => x[0] === s) || TASK_ST[0]
const PRI = [['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']]
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const dueText = (d) => { if (!d) return ''; const t = todayIso(); if (d === t) return 'Today'; const x = new Date(`${d}T12:00`); const s = x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); return d < t ? `Overdue, ${s}` : s }
function Board({ list, onChange, members = [], people = {}, me }) {
  // @ in a new task finds the group's members and puts the chosen one on it (Alex, 22 Nov); the task keeps who in t.who (ids)
  const [add, setAdd] = useState('')
  const [who, setWho] = useState([])
  const [pick, setPick] = useState(0)
  const [openSubs, setOpenSubs] = useState(() => new Set())
  const [showDone, setShowDone] = useState(false)
  const [whoMenu, setWhoMenu] = useState(null)
  const [edit, setEdit] = useState(null) // { id, text }
  const inp = useRef(null)
  const person = (id) => people[id] || (id === me?.id ? me : null)
  const nm = (id) => (id === me?.id ? nameOf(me) : nameOf(people[id]))
  const at = (add.match(/(?:^|\s)@([^\s@]*)$/) || [])[1]
  const fold = (x) => String(x || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const hits = at === undefined ? [] : members.filter((id) => fold(nm(id)).includes(fold(at)) || fold(person(id)?.username).includes(fold(at))).slice(0, 6)
  const choose = (id) => {
    const name = nm(id).split(' ')[0]
    setAdd((v) => v.replace(/@([^\s@]*)$/, `@${name} `))
    setWho((l) => (l.includes(id) ? l : [...l, id]))
    setPick(0)
    setTimeout(() => inp.current?.focus(), 0)
  }
  const submit = () => {
    const t = add.trim()
    if (!t) return
    const named = who.filter((id) => t.includes(`@${nm(id).split(' ')[0]}`))
    onChange([...list, { id: uid(), t: t.slice(0, 200), s: 'todo', ...(named.length ? { who: named } : {}) }])
    setAdd(''); setWho([])
  }
  const patch = (id, v) => onChange(list.map((x) => (x.id === id ? { ...x, ...v } : x)))
  const flip = (id) => setOpenSubs((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const words = (t) => String(t.t).split(/(@[^\s@]+)/g).map((w, n) => (w.startsWith('@') ? <b key={n} className="prj-at">{w}</b> : w))
  const t0 = todayIso()
  const rank = { urgent: 0, high: 1 }
  const open = list.filter((t) => t.s !== 'done').map((t, i) => [t, i]).sort((a, b) => (rank[a[0].pri] ?? 2) - (rank[b[0].pri] ?? 2) || a[1] - b[1]).map((x) => x[0])
  const done = list.filter((t) => t.s === 'done')
  const row = (t) => {
    const st = stOf(t.s)
    const subs = Array.isArray(t.subs) ? t.subs : []
    const late = t.due && t.due < t0 && t.s !== 'done'
    return (
      <li key={t.id} className={`tk-row${t.s === 'done' ? ' done' : ''}${t.pri && t.pri !== 'normal' ? ` p-${t.pri}` : ''}`}>
        <button type="button" className="tk-check" onClick={() => patch(t.id, { s: t.s === 'done' ? 'todo' : 'done' })} aria-label={t.s === 'done' ? 'Mark as not done' : 'Mark as done'}>{t.s === 'done' && I.check}</button>
        <div className="tk-main">
          {edit?.id === t.id
            ? <input className="tk-edit" autoFocus value={edit.text} maxLength={200} onChange={(e) => setEdit({ id: t.id, text: e.target.value })} onBlur={() => { if (edit.text.trim()) patch(t.id, { t: edit.text.trim() }); setEdit(null) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEdit(null) }} />
            : <div className="tk-title" onClick={() => setEdit({ id: t.id, text: t.t })}>{words(t)}</div>}
          <div className="tk-meta">
            <label className="tk-pill" style={{ '--pc': st[2] }} title="Status">
              <i className="tk-dot" /><span>{st[1]}</span>
              <select value={st[0]} onChange={(e) => patch(t.id, { s: e.target.value })} aria-label="Status">{TASK_ST.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <label className={`tk-pill plain${t.due ? '' : ' unset'}${late ? ' late' : ''}`} title="Due date">
              <span>{t.due ? dueText(t.due) : 'Due date'}</span>
              <input type="date" value={t.due || ''} onChange={(e) => patch(t.id, { due: e.target.value || undefined })} aria-label="Due date" />
            </label>
            <label className={`tk-pill plain${t.pri && t.pri !== 'normal' ? ` pri-${t.pri}` : ' unset'}`} title="Priority">
              <span>{t.pri && t.pri !== 'normal' ? PRI.find((x) => x[0] === t.pri)[1] : 'Priority'}</span>
              <select value={t.pri || 'normal'} onChange={(e) => patch(t.id, { pri: e.target.value === 'normal' ? undefined : e.target.value })} aria-label="Priority">{PRI.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <span className="tk-whowrap">
              <button type="button" className={`tk-pill plain tk-who${(t.who || []).length ? '' : ' unset'}`} onClick={() => setWhoMenu(whoMenu === t.id ? null : t.id)} title="Assigned to">
                {(t.who || []).length ? <><span className="prj-twho">{t.who.slice(0, 3).map((id) => <Avatar key={id} src={person(id)?.avatar_url} name={nm(id)} size={18} />)}</span><span>{t.who.length === 1 ? nm(t.who[0]).split(' ')[0] : `${t.who.length} people`}</span></> : <span>Nobody</span>}
              </button>
              {whoMenu === t.id && (
                <>
                  <span className="tk-veil" onClick={() => setWhoMenu(null)} />
                  <span className="menu tk-whomenu">
                    {members.map((id) => { const on = (t.who || []).includes(id); return <button key={id} type="button" className={on ? 'on' : ''} onClick={() => { const next = on ? t.who.filter((x) => x !== id) : [...(t.who || []), id]; patch(t.id, { who: next.length ? next : undefined }) }}><Avatar src={person(id)?.avatar_url} name={nm(id)} size={22} /><span className="grow">{nm(id)}</span>{on && I.check}</button> })}
                  </span>
                </>
              )}
            </span>
            <button type="button" className={`tk-pill plain${subs.length ? '' : ' unset'}${openSubs.has(t.id) ? ' on' : ''}`} onClick={() => flip(t.id)} title="Subtasks">
              <span>{subs.length ? `${subs.filter((x) => x.d).length}/${subs.length} subtasks` : 'Subtasks'}</span>
            </button>
          </div>
          {openSubs.has(t.id) && (
            <ul className="tk-subs">
              {subs.map((x) => (
                <li key={x.id} className={x.d ? 'done' : ''}>
                  <button type="button" className="tk-check sm" onClick={() => patch(t.id, { subs: subs.map((y) => (y.id === x.id ? { ...y, d: !y.d } : y)) })} aria-label={x.d ? 'Mark as not done' : 'Mark as done'}>{x.d && I.check}</button>
                  <span className="grow">{x.t}</span>
                  <button type="button" className="tk-del" onClick={() => patch(t.id, { subs: subs.filter((y) => y.id !== x.id) })} aria-label="Remove subtask" title="Remove">{I.x}</button>
                </li>
              ))}
              <li className="tk-subadd">
                <input placeholder="Add a subtask" maxLength={160} autoFocus={!subs.length} onKeyDown={(e) => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { patch(t.id, { subs: [...subs, { id: uid(), t: v, d: false }] }); e.currentTarget.value = '' } }} />
              </li>
            </ul>
          )}
        </div>
        <button type="button" className="tk-del" onClick={() => onChange(list.filter((x) => x.id !== t.id))} aria-label="Delete task" title="Delete">{I.x}</button>
      </li>
    )
  }
  return (
    <div className="prw-board-wrap tk">
      <form className="prj-add" onSubmit={(e) => { e.preventDefault(); if (hits.length) { choose(hits[Math.min(pick, hits.length - 1)]); return } submit() }}>
        <span className="prj-addwrap">
          <input ref={inp} value={add} onChange={(e) => { setAdd(e.target.value); setPick(0) }} placeholder="Add a task · @ to give it to someone" maxLength={200}
            onKeyDown={(e) => { if (!hits.length) return; if (e.key === 'ArrowDown') { e.preventDefault(); setPick((p) => (p + 1) % hits.length) } else if (e.key === 'ArrowUp') { e.preventDefault(); setPick((p) => (p - 1 + hits.length) % hits.length) } else if (e.key === 'Escape') setAdd((v) => v.replace(/@([^\s@]*)$/, '')) }} />
          {hits.length > 0 && (
            <span className="prj-atlist" role="listbox">
              {hits.map((id, n) => <button key={id} type="button" className={n === pick ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(id)}><Avatar src={person(id)?.avatar_url} name={nm(id)} size={24} /><span>{nm(id)}</span></button>)}
            </span>
          )}
        </span>
        <button type="submit" className="round" aria-label="Add task" disabled={!add.trim()}>{I.plus}</button>
      </form>
      {open.length > 0 ? <ul className="tk-list">{open.map(row)}</ul> : <p className="prj-quiet">{done.length ? 'Everything is done.' : 'No tasks yet.'}</p>}
      {done.length > 0 && (
        <>
          <button type="button" className="tk-donebar" onClick={() => setShowDone((v) => !v)}><span className={`tk-chev${showDone ? ' on' : ''}`}>{I.right}</span>Completed</button>
          {showDone && <ul className="tk-list tk-completed">{done.map(row)}</ul>}
        </>
      )}
    </div>
  )
}

/* ---------- the tabs as a menu: a line sign over the word, spread across (Alex, 22 Nov: "like a menu") ---------- */
const tsv = (d) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
// the words under the signs on a computer, short enough for eight side by side (Alex, 22 Nov: "words, like a menu, with the sign")
const TAB_SHORT = { scout: 'Locations', calls: 'Calls' }
const TAB_I = {
  overview: tsv(<><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>),
  media: tsv(<><rect x="3" y="4.5" width="18" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m21 16-5-5-8.5 8.5" /></>),
  files: tsv(<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h4" /></>),
  music: tsv(<><path d="M9 18V5.5l11-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>),
  scout: tsv(<><path d="M9 4.5 3.5 6.6v13l5.5-2.1 6 2.1 5.5-2.1v-13L15 6.6z" /><path d="M9 4.5v13M15 6.6v13" /></>), // a folded map (Alex, 22 Nov: "the camera does not say location")
  calls: tsv(<><rect x="3" y="6" width="12.5" height="12" rx="3" /><path d="m15.5 10.5 5-3v9l-5-3" /></>),
  links: tsv(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>),
  polls: tsv(<path d="M5 20V12M10 20V5M15 20v-9M20 20V8" />),
  places: tsv(<><path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.4" /></>),
  contacts: tsv(<><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>),
  tasks: tsv(<><rect x="4" y="3.5" width="16" height="17" rx="3.5" /><path d="m8 9 1.6 1.6L12.5 7.8M8 15l1.6 1.6 2.9-2.8M14.5 9.5H16M14.5 15.5H16" /></>),
  admin: tsv(<><rect x="3.5" y="6.5" width="17" height="13" rx="3" /><path d="M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M3.5 12h17M12 11v2.5" /></>),
  stats: tsv(<><path d="M4 20h16" /><rect x="5.5" y="11" width="3" height="6.5" rx="1" /><rect x="10.5" y="6" width="3" height="11.5" rx="1" /><rect x="15.5" y="13.5" width="3" height="4" rx="1" /></>),
}
const OPTIONAL = [['scout', 'Location Scout'], ['tasks', 'Tasks'], ['links', 'Links'], ['stats', 'Stats']]
const hiddenKey = (roomId) => `roarme-pro-hide-${roomId}`

/* ---------- a document read inside RoarMe (Alex, 22 Nov: "tap a document and read it, a preview of the text"):
   a PDF in RoarMe's PDF viewer, a Word file's words (read from the .docx itself, on the device), plain text as it is ---------- */
const TEXT_EXT = /^(txt|md|csv|tsv|json|srt|vtt|fountain|log|xml|html?|rtf)$/
async function unzipEntry(buf, want) {
  const dv = new DataView(buf)
  let e = buf.byteLength - 22
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e -= 1
  if (e < 0) return null
  const count = dv.getUint16(e + 10, true)
  let p = dv.getUint32(e + 16, true)
  for (let i = 0; i < count; i += 1) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), at = dv.getUint32(p + 42, true)
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl))
    if (name === want) {
      const data = new Uint8Array(buf, at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), size)
      if (method === 0) return new TextDecoder().decode(data)
      return new Response(new Blob([data]).stream().pipeThrough(new window.DecompressionStream('deflate-raw'))).text()
    }
    p += 46 + nl + el + cl
  }
  return null
}
const unxml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const docxParas = (xml) => xml.split(/<\/w:p>/).map((p) => ({
  head: /<w:pStyle w:val="(Heading|Title)/i.test(p),
  t: unxml(p.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').match(/<w:t[^>]*>[^<]*<\/w:t>|\t|\n/g)?.map((x) => x.replace(/<[^>]+>/g, '')).join('') || ''),
})).filter((x, i, a) => x.t.trim() || (i > 0 && a[i - 1].t.trim()))

function DocView({ m, onClose }) {
  const ext = EXT(m.file)
  const pdf = ext === 'pdf' || m.file.type === 'application/pdf'
  const [url, setUrl] = useState('')
  const [doc, setDoc] = useState(null) // { paras } | { text } | { none }
  useEffect(() => {
    let gone = false
    fileLink(m.file).then(async (u) => {
      if (gone) return
      setUrl(u)
      if (pdf) return
      try {
        if (ext === 'docx') { const buf = await (await fetch(u)).arrayBuffer(); const xml = await unzipEntry(buf, 'word/document.xml'); if (!gone) setDoc(xml ? { paras: docxParas(xml) } : { none: true }) }
        else if (TEXT_EXT.test(ext) || /^text\//.test(m.file.type || '')) { const t = await (await fetch(u)).text(); if (!gone) setDoc({ text: t.slice(0, 400000) }) }
        else setDoc({ none: true })
      } catch { if (!gone) setDoc({ none: true }) }
    }).catch(() => { if (!gone) setDoc({ none: true }) })
    return () => { gone = true }
  }, [m.id])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  if (pdf) return url ? createPortal(<Suspense fallback={null}><PdfView url={url} name={m.file.name} onClose={onClose} /></Suspense>, document.body) : null
  const save = async () => { const u = await fileLink(m.file, m.file.name || 'file'); if (u) window.open(u, '_blank') }
  return createPortal(
    <div className="prd" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="prd-card">
        <div className="prd-head">
          <i className={`prj-tag prj-k-${folderOf(m)}`}>{tagOf(m)}</i>
          <span className="prj-ftext"><b>{m.file.name || 'File'}</b><small>{sizeText(m.file.size)}</small></span>
          <button type="button" className="pill-btn" onClick={save}>{I.down}<span>Download</span></button>
          <button type="button" className="round" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>
        <div className="prd-body">
          {!doc ? <span className="prv-wait dark" />
            : doc.paras ? <article className="prd-page">{doc.paras.map((x, i) => (x.head ? <h3 key={i}>{x.t}</h3> : <p key={i}>{x.t || ' '}</p>))}</article>
            : doc.text != null ? <pre className="prd-page prd-pre">{doc.text}</pre>
            : <div className="prd-none">{TAB_I.files}<b>No preview for this kind of file</b><p>Download it to open it on your computer.</p><button type="button" className="btn btn-main" onClick={save}>Download</button></div>}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Roardino inside RoarMe (Alex, 22 Nov: "tap there, the ordino app pops up, you make it and it stays here"):
   themadlions.com/roardino/?embed=1 in a window; it asks, RoarMe hands it this account's short-lived access token (never
   the refresh token), and its Send hands back the ordino's link and details, kept in the project (ordinos). ---------- */
const ROARDINO = 'https://themadlions.com'
function OrdinoWindow({ onClose, onSent }) {
  const frame = useRef(null)
  useEffect(() => {
    const hand = async () => {
      const { data } = await supabase.auth.getSession()
      const t = data?.session?.access_token
      if (t) frame.current?.contentWindow?.postMessage({ type: 'roardino:session', access_token: t }, ROARDINO)
    }
    const on = (e) => {
      if (e.origin !== ROARDINO || e.source !== frame.current?.contentWindow) return
      const d = e.data || {}
      if (d.type === 'roardino:ready') hand()
      if (d.type === 'roardino:send' && d.ordino?.url && /^https:\/\//.test(d.ordino.url)) {
        const o = d.ordino
        onSent({ url: String(o.url).slice(0, 600), token: String(o.token || '').slice(0, 80), title: String(o.title || '').slice(0, 120), artist: String(o.artist || '').slice(0, 120), label: String(o.label || '').slice(0, 60), date: String(o.date || '').slice(0, 20), call: String(o.call || '').slice(0, 20), place: String(o.place || '').slice(0, 120), accent: /^#[0-9a-f]{3,8}$/i.test(o.accent || '') ? o.accent : '#d40000' })
      }
    }
    window.addEventListener('message', on)
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'TOKEN_REFRESHED') hand() })
    return () => { window.removeEventListener('message', on); sub?.subscription?.unsubscribe() }
  }, [onSent])
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return createPortal(
    <div className="prd" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="prd-card prw-ordwin">
        <div className="prd-head">
          <span className="prj-ftext"><b>Roardino</b><small>Make the ordino, then press Send to keep it in this project</small></span>
          <button type="button" className="round" onClick={onClose} aria-label="Close">{I.x}</button>
        </div>
        <iframe ref={frame} className="prw-ordframe" src={`${ROARDINO}/roardino/?embed=1`} title="Roardino" allow="clipboard-write" />
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Stats: the whole chat in numbers (Alex, 22 Nov: "the statistics of the whole chat, made nicely, and more") ----------
   the newest 5,000 messages, counted on the device; bars in the accent (one series, one hue), a hover names each one */
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
function Stats({ room, people, me, project, compact = false }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    let gone = false
    setRows(null)
    ;(async () => {
      const all = []
      for (let from = 0; from < 5000; from += 1000) {
        const { data, error } = await supabase.from('roar_messages').select('user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at', { ascending: false }).range(from, from + 999)
        if (error || !data) break
        all.push(...data)
        if (data.length < 1000) break
      }
      if (!gone) setRows(all.filter((m) => m.kind !== 'system'))
    })()
    return () => { gone = true }
  }, [room.room_id])
  if (!rows) return <p className="prj-quiet">Counting…</p>
  if (!rows.length) return <p className="prj-quiet">No messages yet.</p>
  const media = rows.filter((m) => isFileMsg(m) && isMediaMsg(m)).length
  const files = rows.filter((m) => isFileMsg(m) && !isMediaMsg(m)).length
  const voice = rows.filter((m) => m.kind === 'voice')
  const voiceMin = Math.round(voice.reduce((a, m) => a + (Number(m.file?.dur) || 0), 0) / 60)
  const links = rows.reduce((a, m) => a + ((m.kind === 'text' && String(m.body || '').match(URL_RX)) || []).length, 0)
  const bytes = rows.reduce((a, m) => a + (isFileMsg(m) ? Number(m.file.size) || 0 : 0), 0)
  const first = rows[rows.length - 1].created_at
  const days = new Set(rows.map((m) => new Date(m.created_at).toDateString())).size
  const by = {}
  rows.forEach((m) => { by[m.user_id] = (by[m.user_id] || 0) + 1 })
  const talkers = Object.entries(by).sort((a, b) => b[1] - a[1])
  const top = talkers[0]?.[1] || 1
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const month = Array.from({ length: 30 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - 29 + i); return { d, n: 0 } })
  const hours = Array(24).fill(0)
  const week = Array(7).fill(0)
  rows.forEach((m) => {
    const t = new Date(m.created_at)
    hours[t.getHours()] += 1
    week[t.getDay()] += 1
    const k = Math.floor((today - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)
    if (k >= 0 && k < 30) month[29 - k].n += 1
  })
  const mMax = Math.max(1, ...month.map((x) => x.n)), hMax = Math.max(1, ...hours)
  const busyHour = hours.indexOf(Math.max(...hours)), busyDay = week.indexOf(Math.max(...week))
  const tasks = Array.isArray(project.tasks) ? project.tasks : []
  const scouts = Array.isArray(project.scouts) ? project.scouts : []
  const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]))
  const KPI = [['Messages', rows.length.toLocaleString()], ['Photos and videos', media], ['Files', files], ['Voice messages', voice.length, voiceMin ? `${voiceMin} min` : ''], ['Links', links], ['Shared', sizeText(bytes) || '0 KB'], ['Days active', days, `since ${day(first)}`]]
  return (
    <div className={`prs${compact ? ' compact' : ''}`}>
      <div className="prs-kpis">{KPI.map(([l, v, sub]) => <div key={l} className="prs-kpi"><b>{v}</b><span>{l}</span>{sub && <small>{sub}</small>}</div>)}</div>
      <div className="prs-grid">
        <div className="prw-box">
          <h4>Who Writes Most</h4>
          <div className="prs-people">
            {talkers.slice(0, 8).map(([id, n]) => (
              <div key={id} className="prs-person" title={`${nameFor(id)}: ${n} messages`}>
                <Avatar src={people[id]?.avatar_url} name={nameOf(people[id])} size={28} />
                <span className="prs-pname">{nameFor(id)}</span>
                <span className="prs-track"><i style={{ width: `${Math.max(2, (n / top) * 100)}%` }} /></span>
                <b>{n}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="prw-box">
          <h4>Last 30 Days</h4>
          <div className="prs-cols">{month.map((x, i) => <span key={i} className="prs-col" title={`${x.d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}: ${x.n} messages`}><i style={{ height: `${x.n ? Math.max(4, (x.n / mMax) * 100) : 0}%` }} /></span>)}</div>
          <div className="prs-axis"><span>{month[0].d.toLocaleDateString([], { day: 'numeric', month: 'short' })}</span><span>Today</span></div>
        </div>
        <div className="prw-box">
          <h4>By Hour</h4>
          <div className="prs-cols hours">{hours.map((n, h) => <span key={h} className={`prs-col${h === busyHour ? ' top' : ''}`} title={`${String(h).padStart(2, '0')}:00: ${n} messages`}><i style={{ height: `${n ? Math.max(4, (n / hMax) * 100) : 0}%` }} /></span>)}</div>
          <div className="prs-axis four"><span>00</span><span>06</span><span>12</span><span>18</span></div>
          <p className="prs-note">Busiest at <b>{String(busyHour).padStart(2, '0')}:00</b>, most on <b>{WEEKDAYS[busyDay]}s</b></p>
        </div>
        <div className="prw-box">
          <h4>The Project</h4>
          <div className="prs-proj">
            <div><span>Tasks done</span><b>{tasks.filter((t) => t.s === 'done').length} of {tasks.length}</b><span className="prs-track"><i style={{ width: `${tasks.length ? (tasks.filter((t) => t.s === 'done').length / tasks.length) * 100 : 0}%` }} /></span></div>
            <div><span>Locations confirmed</span><b>{scouts.filter((x) => x.st === 'confirmed').length} of {scouts.length}</b><span className="prs-track"><i style={{ width: `${scouts.length ? (scouts.filter((x) => x.st === 'confirmed').length / scouts.length) * 100 : 0}%` }} /></span></div>
            <div><span>Ordinos</span><b>{(project.ordinos || []).length}</b></div>
            <div><span>Members</span><b>{(room.members || []).length}</b></div>
          </div>
        </div>
      </div>
      {rows.length >= 5000 && <p className="prj-quiet">Counted from the newest 5,000 messages.</p>}
    </div>
  )
}

/* ---------- the Overview's cover (Alex, 22 Nov: "make this page much more beautiful"): the newest photo behind, darkened,
   the category and the stage, Artist and Title large, how long until the date, and the brief written on it ---------- */
// the cover's pictures, in turn with the arrows (Alex, 22 Nov: "the group's picture, switched left and right, and one I upload,
// with crop and zoom"): one's own cover, the group's photo, then the project's newest photos
const MOVE_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></svg>
const CROP_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" /></svg>
// a big sound turned into an MP3 on the device (Alex, 22 Nov: "make it an MP3 and copy it here, a file of this chat"):
// lamejs, kept in public/vendor (no code from another site at run time), loaded only when needed; 192 kbps
let lameP = null
const loadLame = () => (lameP ||= new Promise((ok, no) => {
  if (window.lamejs?.Mp3Encoder) { ok(window.lamejs); return }
  const sc = document.createElement('script'); sc.src = new URL('vendor/lame.min.js', document.baseURI).href
  sc.onload = () => (window.lamejs?.Mp3Encoder ? ok(window.lamejs) : no(new Error('No encoder')))
  sc.onerror = () => { lameP = null; no(new Error('The encoder could not load')) }
  document.head.appendChild(sc)
}))
async function toMp3(blob) {
  const lame = await loadLame()
  const AC = window.AudioContext || window.webkitAudioContext
  const ac = new AC()
  let buf
  try { buf = await ac.decodeAudioData(await blob.arrayBuffer()) } finally { ac.close?.() }
  const ch = Math.min(2, buf.numberOfChannels)
  const enc = new lame.Mp3Encoder(ch, buf.sampleRate, 192)
  const L = buf.getChannelData(0), Rr = ch > 1 ? buf.getChannelData(1) : null
  const toI16 = (f, a, b) => { const o = new Int16Array(b - a); for (let i = a; i < b; i++) { const v = Math.max(-1, Math.min(1, f[i])); o[i - a] = v < 0 ? v * 0x8000 : v * 0x7fff } return o }
  const out = []
  const STEP = 1152 * 40
  for (let i = 0; i < L.length; i += STEP) {
    const e = Math.min(L.length, i + STEP)
    const d = Rr ? enc.encodeBuffer(toI16(L, i, e), toI16(Rr, i, e)) : enc.encodeBuffer(toI16(L, i, e))
    if (d.length) out.push(d)
    if ((i / STEP) % 25 === 0) await new Promise((r) => setTimeout(r, 0))
  }
  const end = enc.flush(); if (end.length) out.push(end)
  return new Blob(out, { type: 'audio/mpeg' })
}
function Hero({ room, me, project, dateName, fields, onCover, toast, banner = true }) {
  // the cover: one's own picture, else the Production Hub's, else the theme's colour; 'none' = no picture even with the hub's
  // (Alex, 22 Nov). One settings button opens a small menu: Change Photo, Reposition, Crop, Remove
  const bg = project.cover === 'none' ? '' : (project.cover || project.hub_cover || '')
  const [crop, setCrop] = useState(null)
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
  const [moving, setMoving] = useState(null) // { x, y } while repositioning
  const pick = useRef(null)
  const drag = useRef(null)
  const pos = moving || project.cover_pos || { x: 50, y: 50 }
  const upload = async (f) => {
    setCrop(null)
    if (!f) return
    setBusy(true)
    try {
      const path = `${me.id}/cover-${room.room_id}-${Date.now()}.jpg`
      const up = await supabase.storage.from('roar-avatars').upload(path, f, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl
      onCover({ cover: url, cover_pick: 0, cover_pos: null })
    } catch (e) { toast(errText(e)) }
    setBusy(false)
  }
  // crop the picture there is now (one's own or the hub's): fetched and handed to the cropper as a file
  const recrop = async () => {
    setMenu(false)
    try { const b = await (await fetch(bg)).blob(); setCrop(new File([b], 'cover.jpg', { type: b.type || 'image/jpeg' })) } catch { toast('Could not open the picture') }
  }
  // reposition: drag the picture, Done keeps where it stands (background-position in %)
  const down = (e) => { if (!moving || e.target.closest('.prw-hero-tools')) return; drag.current = { x: e.clientX, y: e.clientY, p: moving, w: e.currentTarget.offsetWidth, h: e.currentTarget.offsetHeight }; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = (e) => { const d = drag.current; if (!d) return; const cl = (v) => Math.max(0, Math.min(100, v)); setMoving({ x: cl(d.p.x - ((e.clientX - d.x) / d.w) * 100), y: cl(d.p.y - ((e.clientY - d.y) / d.h) * 200) }) }
  const up = () => { drag.current = null }
  const val = (k) => (fields.find((f) => f.k === k)?.v || '').trim()
  const artist = val('Artist / Client'), work = val('Title')
  return (
    <>
      {banner && <section className={`prw-hero wide${bg ? ' has-bg' : ''}${moving ? ' moving' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {bg && <i key={bg} className="prw-hero-bg" style={{ backgroundImage: `url(${bg})`, backgroundPosition: `${pos.x}% ${pos.y}%` }} />}
        <span className="prw-hero-tools">
          {moving ? (
            <>
              <button type="button" className="pill-btn prw-hero-pill" onClick={() => setMoving(null)}>Cancel</button>
              <button type="button" className="pill-btn prw-hero-pill on" onClick={() => { onCover({ cover_pos: moving }); setMoving(null) }}>Done</button>
            </>
          ) : (
            <span className="prw-hero-menuwrap">
              <button type="button" className="round prw-hero-btn" disabled={busy} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(menu ? false : { top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) }) }} aria-label="Cover settings" title="Cover settings" aria-expanded={!!menu}>{I.gear}</button>
              {menu && createPortal(
                <>
                  <span className="prw-hero-veil" onClick={() => setMenu(false)} />
                  <div className="menu prw-hero-menu" style={{ top: menu.top, right: menu.right }}>
                    <button type="button" onClick={() => { setMenu(false); pickPhoto(pick) }}>{I.image}<span>{bg ? 'Change Photo' : 'Add a Photo'}</span></button>
                    {bg && <button type="button" onClick={() => { setMenu(false); setMoving({ ...(project.cover_pos || { x: 50, y: 50 }) }) }}>{MOVE_I}<span>Reposition</span></button>}
                    {bg && <button type="button" onClick={recrop}>{CROP_I}<span>Crop</span></button>}
                    {bg && <><hr /><button type="button" className="danger" onClick={async () => { setMenu(false); if ((await sure('Remove the cover? The banner goes back to its colour.'))) onCover({ cover: project.hub_cover ? 'none' : null, cover_pos: null }) }}>{I.trash}<span>Remove</span></button></>}
                    {!bg && project.cover === 'none' && project.hub_cover && <button type="button" onClick={() => { setMenu(false); onCover({ cover: null, cover_pos: null }) }}>{I.image}<span>Use the Hub's Picture</span></button>}
                  </div>
                </>, document.body
              )}
            </span>
          )}
          <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCrop(f) }} />
        </span>
        {moving && <span className="prw-hero-hint">Drag the picture</span>}
        <div className="prw-hero-in">
          <h2>{artist || work ? <>{artist}{artist && work && <span className="prw-hero-sep"> – </span>}{work && <em>{work}</em>}</> : room.title}</h2>
        </div>
        {crop && <CropModal file={crop} wide={3} title="Project cover" onDone={upload} onClose={() => setCrop(null)} />}
      </section>}
    </>
  )
}

const BACK_I = tsv(<path d="M15 5l-7 7 7 7" />)
const SWAP_I = tsv(<path d="M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4" />)
const SEND_I = tsv(<path d="M4 12 20 4l-5 16-3.5-6.5z" />)
const FWD_I = tsv(<><path d="M14 5l6 6-6 6" /><path d="M20 11H9a5 5 0 0 0-5 5v3" /></>)
// an ordino message in the chat: sent with file.ordino, or (sent before that) the text "📋 Label: Title / when / link"
// the ordino's name with its artist (Alex, 22 Nov: "we want the name too: Ιουλία Καλλιμάνη – INTRO VIDEO")
export const ordName = (o, artist = '') => [o.artist || artist, o.title].filter(Boolean).join(' – ') || 'Ordino'
const ORD_URL = /https:\/\/themadlions\.com\/roardino\/\?t=[\w-]+/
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
const COPY_I = <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>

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
// pick chats to send to: groups first, this chat marked
const CHAN_NAME = { pre: 'Pre Production', prod: 'Production', post: 'Post Production' }
const CHAN_C = { pre: '#d48806', prod: '#e5483f', post: '#7b4dff' }
// the share arrow's menu (Alex, 22 Nov): this project's three chats, so you know where it goes, then another chat or person
function ShareMenu({ at, chans, onClose, onChan, onOther }) {
  const w = 290
  const left = Math.max(10, Math.min(window.innerWidth - w - 10, (at?.right ?? window.innerWidth / 2) - w))
  const below = (at?.bottom ?? 100) + 6
  const up = below + 220 > window.innerHeight
  const style = { '--sl': `${left}px`, '--sw': `${w}px`, '--st': up ? 'auto' : `${below}px`, '--sb': up ? `${window.innerHeight - (at?.top ?? 0) + 6}px` : 'auto' }
  return createPortal(
    <div className="prw-portal prw-share-portal">
      <span className="prw-scrim" onClick={onClose} />
      <div className="menu prw-share-menu" style={style} onClick={(e) => e.stopPropagation()}>
        <small className="prw-share-cap">Send to</small>
        {chans ? ['pre', 'prod', 'post'].filter((c) => chans.includes(c)).map((c) => <button key={c} type="button" onClick={() => onChan(c)}><i className="prw-share-dot" style={{ '--c': CHAN_C[c] }} /><span>{CHAN_NAME[c]}</span></button>)
          : <button type="button" onClick={() => onChan(null)}>{SEND_I}<span>This Chat</span></button>}
        <hr />
        <button type="button" onClick={onOther}>{FWD_I}<span>Another Chat or Person…</span></button>
      </div>
    </div>, document.body)
}
function SendPick({ rooms, titleOf, here, onClose, onSend, title = 'Send the Ordino', people = {}, me = {} }) {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState([])
  const [busy, setBusy] = useState(false)
  const list = rooms.filter((r) => !r.archived).filter((r) => !q.trim() || titleOf(r).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'group' ? -1 : 1))
  const flip = (id) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  return (
    <Modal title={title} onClose={onClose} foot={<div className="prw-sendfoot"><button type="button" className="btn btn-main" disabled={!pick.length || busy} onClick={async () => { setBusy(true); try { await onSend(pick) } finally { setBusy(false) } }}>{busy ? 'Sending…' : pick.length ? `Send to ${pick.length}` : 'Send'}</button></div>}>
      <input className="prw-sendq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" autoFocus />
      <div className="prw-sendlist">
        {list.map((r) => (
          <button key={r.room_id} type="button" className={`prw-sendrow${pick.includes(r.room_id) ? ' on' : ''}`} onClick={() => flip(r.room_id)}>
            <Avatar src={r.avatar_url || (r.kind === 'direct' ? people[(r.members || []).find((id) => id !== me.id)]?.avatar_url : '')} name={titleOf(r)} size={34} group={r.kind === 'group'} />
            <span className="prj-ftext"><b>{titleOf(r)}</b><small>{r.room_id === here ? 'This chat' : r.kind === 'group' ? `${(r.members || []).length} members` : 'Direct'}</small></span>
            <i className="prw-check">{pick.includes(r.room_id) && I.check}</i>
          </button>
        ))}
      </div>
    </Modal>
  )
}

/* ---------- a song as a slim bar (Alex, 22 Nov: "like the ordino, a small box, the song with its waveform, play; it keeps
   playing when the chat changes and when the phone is locked; and send it as the other chats do"): the one player of the
   app plays it (so it goes on across chats, in the big player and on the lock screen); its waveform fills as it plays and
   a tap on it goes to that moment ---------- */
/* ---------- the song's waveform, 1 of the sample (Alex, 22 Nov): 1px bars every 2px, mirrored round the middle, the
   played part in the accent's pair, the rest a faint ink; drawn on a canvas at the screen's own sharpness ---------- */
function FineWave({ peaks, frac }) {
  const cv = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => { const el = cv.current; if (!el) return undefined; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect() }, [])
  useEffect(() => {
    const el = cv.current
    if (!el || !w || !peaks?.length) return
    const r = window.devicePixelRatio || 1, H = el.clientHeight
    el.width = Math.round(w * r); el.height = Math.round(H * r)
    const g = el.getContext('2d')
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, H)
    const st = getComputedStyle(el)
    const a1 = st.getPropertyValue('--halo-mine-top').trim() || st.getPropertyValue('--accent').trim() || '#3aa7e8'
    const a2 = st.getPropertyValue('--halo-mine').trim() || a1
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, a1); grad.addColorStop(1, a2)
    const n = Math.max(8, Math.floor(w / 2)), mid = H / 2, px = w * frac, step = peaks.length / n
    for (let i = 0; i < n; i++) {
      let v = 0
      for (let j = Math.floor(i * step); j < Math.max(Math.floor(i * step) + 1, Math.floor((i + 1) * step)); j++) v = Math.max(v, peaks[Math.min(peaks.length - 1, j)] || 0)
      const x = i * 2 + 0.5, h = Math.max(0.75, v * (mid - 1))
      const done = x < px
      g.globalAlpha = done ? 1 : 0.32
      g.fillStyle = done ? grad : st.color
      g.fillRect(x, mid - h, 1, h * 2)
    }
  }, [peaks, frac, w])
  return <canvas ref={cv} className="prw-fine" aria-hidden="true" />
}

function SongBar({ m, from, roomId, who, onSendHere, onSendTo, onDrop }) {
  const p = usePlayer()
  const [url, setUrl] = useState('')
  useEffect(() => { let alive = true; fileLink(m.file).then((u) => { if (alive) setUrl(u) }).catch(() => {}); return () => { alive = false } }, [m.file?.path, m.file?.url])
  const key = m.file.path || m.file.hubId
  const mine = p.key === key
  const playing = mine && p.playing
  const frac = mine && p.dur ? p.at / p.dur : 0
  const real = useWave(m.file, 240)
  const peaks = real || shapeOf(key)
  const sm = useSongMeta(roomId, m.file.path || '')
  const file0 = (m.file.name || 'Audio').replace(AUDIO_EXT, '')
  const name = sm?.title || file0
  const ext = ((m.file.name || '').match(AUDIO_EXT) || [])[1]?.toUpperCase() || 'AUDIO'
  const go = () => { if (url) player.toggle({ key, url, title: file0, from, roomId, file: m.file }) }
  const seek = (e) => { if (!mine || !p.dur) { go(); return } const r = e.currentTarget.getBoundingClientRect(); player.seek((e.clientX - r.left) / r.width) }
  return (
    <div className={`prw-song${playing ? ' on' : ''}`}>
      <button type="button" className="prw-song-play" onClick={go} disabled={!url} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg> : <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>}</button>
      <span className="prw-song-mid">
        <span className="prw-song-top"><b>{name}</b><small>{sm?.artist ? `${sm.artist} · ` : ''}{ext} · {sizeText(m.file.size)}{who ? ` · ${who}` : ''}</small></span>
        <span className="prw-wave fine" onClick={seek} role="slider" aria-label="Position" aria-valuenow={Math.round(frac * 100)} tabIndex={0}>
          <FineWave peaks={peaks} frac={frac} />
        </span>
      </span>
      <span className="prw-song-time">{mine ? `${mmss(p.at)} / ${p.dur ? mmss(p.dur) : '–:––'}` : ''}</span>
      <span className="prw-ordacts">
        {onSendHere && <button type="button" className="round prw-ibtn" onClick={onSendHere} title="Send to This Chat" aria-label="Send to This Chat">{SEND_I}</button>}
        {onSendTo && <button type="button" className="round prw-ibtn" onClick={onSendTo} title="Send to…" aria-label="Send to…">{FWD_I}</button>}
        {onDrop && <Trash className="prw-ibtn" onClick={onDrop} />}
      </span>
    </div>
  )
}

/* ---------- Admin, for the group's admins (Alex, 22 Nov: "budget, entering expenses, who worked and their fees, and the
   statistics a little more gathered below"): roar_pro_admin, read and written only by the group's admins ---------- */
const EXP_CATS = ['Equipment', 'Location', 'Crew', 'Transport', 'Food', 'Post-production', 'Props and Wardrobe', 'Other']
const today = () => new Date().toISOString().slice(0, 10)
/* ---------- Admin's parts that fold away with an arrow (Alex, 22 Nov), kept open or shut on the device ---------- */
function Fold({ id, title, children }) {
  const key = `roarme-pra-fold-${id}`
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) !== '0' } catch { return true } })
  const flip = () => { const v = !open; setOpen(v); try { localStorage.setItem(key, v ? '1' : '0') } catch { /* private window */ } }
  return (
    <section className={`pra-fold${open ? ' open' : ''}`}>
      <button type="button" className="pra-fold-h" onClick={flip} aria-expanded={open}><span>{title}</span><i className="pra-chev">{I.right}</i></button>
      {open && <div className="pra-fold-b">{children}</div>}
    </section>
  )
}

/* ---------- People: who came in, how often, for how long, what they sent (Alex, 22 Nov) ---------- */
const spent = (s) => { const m = Math.round((Number(s) || 0) / 60); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() }
const ago = (t) => { if (!t) return ''; const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 2 ? 'now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago` }
function Team({ room, people, me }) {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    let gone = false
    supabase.rpc('roar_visit_stats', { r: room.room_id }).then(({ data }) => { if (!gone) setStats(Array.isArray(data) ? Object.fromEntries(data.map((x) => [x.user_id, x])) : {}) }, () => { if (!gone) setStats({}) })
    return () => { gone = true }
  }, [room.room_id])
  const ids = room.members || []
  if (!ids.length) return null
  const has = stats && Object.keys(stats).length > 0
  const rows = ids.map((id) => ({ id, v: stats?.[id] })).sort((a, b) => (Number(b.v?.secs) || 0) - (Number(a.v?.secs) || 0))
  const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]) || 'Member')
  return (
    <div className="prw-box wide prw-team">
      <div className="prw-boxhead"><h4>Team<small>{ids.length}</small></h4>{has && <span className="prw-team-cols"><span>Visits</span><span>Time in</span></span>}</div>
      <div className="prw-team-list">
        {rows.map(({ id, v }) => (
          <div key={id} className="prw-team-row">
            <Avatar src={people[id]?.avatar_url || (id === me.id ? me.avatar_url : '')} name={id === me.id ? nameOf(me) : nameFor(id)} size={24} />
            <b>{nameFor(id)}</b>
            <small>{v?.last_at ? ago(v.last_at) : has ? 'not in yet' : ''}</small>
            {has && <span className="prw-team-cols"><span>{Number(v?.opens) || 0}</span><span>{v?.secs ? spent(Number(v.secs)).replace('under a minute', '<1 min') : '–'}</span></span>}
          </div>
        ))}
      </div>
    </div>
  )
}
function People({ room, people, me }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    let gone = false
    ;(async () => {
      const [{ data: v }, { data: msgs }] = await Promise.all([
        supabase.rpc('roar_visit_stats', { r: room.room_id }),
        supabase.from('roar_messages').select('user_id').eq('room_id', room.room_id).is('deleted_at', null).neq('kind', 'system').limit(5000),
      ])
      const sent = {}
      ;(msgs || []).forEach((m) => { sent[m.user_id] = (sent[m.user_id] || 0) + 1 })
      const by = Object.fromEntries((v || []).map((x) => [x.user_id, x]))
      const ids = [...new Set([...(room.members || []), ...Object.keys(by)])]
      const list = ids.map((id) => ({ id, opens: Number(by[id]?.opens) || 0, secs: Number(by[id]?.secs) || 0, days: Number(by[id]?.days) || 0, week: Number(by[id]?.week_opens) || 0, last: by[id]?.last_at, sent: sent[id] || 0 }))
        .sort((a, b) => b.secs - a.secs || b.opens - a.opens || b.sent - a.sent)
      if (!gone) setRows(list)
    })().catch(() => { if (!gone) setRows([]) })
    return () => { gone = true }
  }, [room.room_id, room.members])
  if (!rows) return <p className="prj-quiet">Counting…</p>
  if (!rows.length) return <p className="prj-quiet">No one yet.</p>
  const top = Math.max(1, ...rows.map((r) => r.secs))
  const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]) || 'Member')
  return (
    <div className="prp">
      {rows.map((r) => (
        <div key={r.id} className="prp-row">
          <Avatar src={people[r.id]?.avatar_url || (r.id === me.id ? me.avatar_url : '')} name={r.id === me.id ? nameOf(me) : nameFor(r.id)} size={34} />
          <span className="prp-who"><b>{nameFor(r.id)}</b><small>{r.last ? `Last in ${ago(r.last)}` : 'Not in yet'}</small></span>
          <span className="prp-bar"><i style={{ width: `${r.secs ? Math.max(3, (r.secs / top) * 100) : 0}%` }} /></span>
          <span className="prp-nums">
            <span><b>{r.opens}</b><small>{r.opens === 1 ? 'visit' : 'visits'}</small></span>
            <span><b>{r.secs ? spent(r.secs).replace('under a minute', '<1 min') : '0 min'}</b><small>time in</small></span>
            <span><b>{r.sent}</b><small>{r.sent === 1 ? 'message' : 'messages'}</small></span>
            <span><b>{r.week}</b><small>this week</small></span>
          </span>
        </div>
      ))}
      <p className="prp-note">Counted since 22 November 2026, while the project is open and in sight.</p>
    </div>
  )
}

function Admin({ room, people, me, project, toast }) {
  // the group's admins, and the members they let in (access), see this; only the group's admins choose who
  const boss = room.role === 'admin'
  const [row, setRow] = useState(undefined)
  const [exp, setExp] = useState({ what: '', amount: '', cat: 'Equipment', date: today(), by: '' })
  const [man, setMan] = useState({ name: '', role: '', fee: '' })
  useEffect(() => {
    let gone = false
    supabase.from('roar_pro_admin').select('*').eq('room_id', room.room_id).maybeSingle().then(({ data, error }) => { if (!gone) setRow(error ? null : data || (boss ? { room_id: room.room_id, budget: null, currency: 'EUR', expenses: [], crew: [], access: [] } : null)) })
    return () => { gone = true }
  }, [room.room_id])
  const save = async (patch) => {
    const next = { ...row, ...patch }
    setRow(next)
    const body = { budget: next.budget, currency: next.currency || 'EUR', expenses: next.expenses || [], crew: next.crew || [], ...(boss ? { access: next.access || [] } : {}) }
    const { error } = boss ? await supabase.from('roar_pro_admin').upsert({ room_id: room.room_id, ...body }, { onConflict: 'room_id' })
      : await supabase.from('roar_pro_admin').update(body).eq('room_id', room.room_id)
    if (error) toast(errText(error))
  }
  if (row === undefined) return <p className="prj-quiet">Loading…</p>
  if (row === null) return <p className="prj-quiet">Only the group's admins can see this.</p>
  const cur = row.currency || 'EUR'
  const money = (n) => { try { return new Intl.NumberFormat([], { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(Number(n) || 0) } catch { return `${Math.round(Number(n) || 0)} ${cur}` } }
  const expenses = Array.isArray(row.expenses) ? row.expenses : []
  const crew = Array.isArray(row.crew) ? row.crew : []
  const spent = expenses.reduce((a, x) => a + (Number(x.amount) || 0), 0)
  const fees = crew.reduce((a, x) => a + (Number(x.fee) || 0), 0)
  const unpaid = crew.filter((x) => !x.paid).reduce((a, x) => a + (Number(x.fee) || 0), 0)
  const budget = Number(row.budget) || 0
  const used = spent + fees
  const left = budget - used
  const byCat = EXP_CATS.map((c) => [c, expenses.filter((x) => x.cat === c).reduce((a, x) => a + (Number(x.amount) || 0), 0)]).filter(([, n]) => n > 0)
  const names = (room.members || []).map((id) => nameOf(people[id])).filter(Boolean)
  return (
    <div className="pra">
      {boss && (room.members || []).some((id) => id !== me.id) && (
        <div className="prw-box pra-access">
          <div className="prw-boxhead"><h4>Who Sees Admin</h4><small className="pra-total">The group's admins always do</small></div>
          <div className="pra-people">
            {(room.members || []).filter((id) => id !== me.id).map((id) => {
              const on = (row.access || []).includes(id)
              return <button key={id} type="button" className={`pra-person${on ? ' on' : ''}`} onClick={() => save({ access: on ? (row.access || []).filter((x) => x !== id) : [...(row.access || []), id] })}><Avatar src={people[id]?.avatar_url} name={nameOf(people[id])} size={26} /><span>{nameOf(people[id])}</span><i className="prw-check">{on && I.check}</i></button>
            })}
          </div>
        </div>
      )}
      <div className="pra-sum">
        <label className="pra-tile budget"><span>Budget</span><span className="pra-money"><input type="number" min="0" step="50" value={row.budget ?? ''} placeholder="0" onChange={(e) => setRow({ ...row, budget: e.target.value === '' ? null : Number(e.target.value) })} onBlur={() => save({ budget: row.budget })} /><select value={cur} onChange={(e) => save({ currency: e.target.value })}>{['EUR', 'USD', 'GBP'].map((c) => <option key={c}>{c}</option>)}</select></span></label>
        <div className="pra-tile"><span>Expenses</span><b>{money(spent)}</b></div>
        <div className="pra-tile"><span>Fees</span><b>{money(fees)}</b>{unpaid > 0 && <small>{money(unpaid)} unpaid</small>}</div>
        <div className={`pra-tile${left < 0 ? ' over' : ''}`}><span>{left < 0 ? 'Over budget' : 'Left'}</span><b>{money(Math.abs(left))}</b></div>
      </div>
      {budget > 0 && <span className="prs-track pra-bar" title={`${Math.round((used / budget) * 100)}% of the budget`}><i style={{ width: `${Math.min(100, (used / budget) * 100)}%` }} className={used > budget ? 'over' : ''} /></span>}
      <div className="pra-grid">
        <div className="prw-box">
          <div className="prw-boxhead"><h4>Expenses</h4><small className="pra-total">{money(spent)}</small></div>
          <form className="pra-form" onSubmit={(e) => { e.preventDefault(); const a = Number(exp.amount); if (!exp.what.trim() || !a) return; save({ expenses: [{ id: uid(), what: exp.what.trim().slice(0, 120), amount: a, cat: exp.cat, date: exp.date, by: exp.by.trim().slice(0, 60) }, ...expenses] }); setExp({ ...exp, what: '', amount: '' }) }}>
            <input className="w2" value={exp.what} onChange={(e) => setExp({ ...exp, what: e.target.value })} placeholder="What" maxLength={120} />
            <input type="number" min="0" step="0.01" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} placeholder="Amount" />
            <select value={exp.cat} onChange={(e) => setExp({ ...exp, cat: e.target.value })}>{EXP_CATS.map((c) => <option key={c}>{c}</option>)}</select>
            <input type="date" value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} />
            <input list="pra-names" value={exp.by} onChange={(e) => setExp({ ...exp, by: e.target.value })} placeholder="Paid by" maxLength={60} />
            <button type="submit" className="round pra-add" aria-label="Add expense" disabled={!exp.what.trim() || !Number(exp.amount)}>{I.plus}</button>
          </form>
          {byCat.length > 0 && <div className="pra-cats">{byCat.map(([c, n]) => <span key={c}><b>{money(n)}</b>{c}</span>)}</div>}
          <div className="pra-list">
            {expenses.map((x) => (
              <div key={x.id} className="pra-row">
                <span className="pra-what"><b>{x.what}</b><small>{[x.cat, x.date && new Date(x.date).toLocaleDateString([], { day: 'numeric', month: 'short' }), x.by].filter(Boolean).join(' · ')}</small></span>
                <b className="pra-amt">{money(x.amount)}</b>
                <Trash onClick={async () => { if ((await sure(`Delete ${x.what}?`))) save({ expenses: expenses.filter((y) => y.id !== x.id) }) }} />
              </div>
            ))}
            {!expenses.length && <p className="prj-quiet">No expenses yet.</p>}
          </div>
        </div>
        <div className="prw-box">
          <div className="prw-boxhead"><h4>Who Worked</h4><small className="pra-total">{money(fees)}</small></div>
          <form className="pra-form crew" onSubmit={(e) => { e.preventDefault(); if (!man.name.trim()) return; save({ crew: [...crew, { id: uid(), name: man.name.trim().slice(0, 80), role: man.role.trim().slice(0, 60), fee: Number(man.fee) || 0, paid: false }] }); setMan({ name: '', role: '', fee: '' }) }}>
            <input list="pra-names" value={man.name} onChange={(e) => setMan({ ...man, name: e.target.value })} placeholder="Name" maxLength={80} />
            <input value={man.role} onChange={(e) => setMan({ ...man, role: e.target.value })} placeholder="Role (DoP, Gaffer…)" maxLength={60} />
            <input type="number" min="0" step="10" value={man.fee} onChange={(e) => setMan({ ...man, fee: e.target.value })} placeholder="Fee" />
            <button type="submit" className="round pra-add" aria-label="Add person" disabled={!man.name.trim()}>{I.plus}</button>
          </form>
          <div className="pra-list">
            {crew.map((x) => (
              <div key={x.id} className={`pra-row${x.paid ? ' paid' : ''}`}>
                <span className="pra-what"><b>{x.name}</b><small>{x.role || '—'}</small></span>
                <b className="pra-amt">{money(x.fee)}</b>
                <button type="button" className={`pra-paid${x.paid ? ' on' : ''}`} onClick={() => save({ crew: crew.map((y) => (y.id === x.id ? { ...y, paid: !y.paid } : y)) })}>{x.paid ? <>{I.check}Paid</> : 'Unpaid'}</button>
                <Trash onClick={async () => { if ((await sure(`Delete ${x.name}?`))) save({ crew: crew.filter((y) => y.id !== x.id) }) }} />
              </div>
            ))}
            {!crew.length && <p className="prj-quiet">No one added yet.</p>}
          </div>
        </div>
      </div>
      <datalist id="pra-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <Fold id="people" title="People"><People room={room} people={people} me={me} /></Fold>
      <Fold id="numbers" title="The Chat in Numbers"><Stats room={room} people={people} me={me} project={project} compact /></Fold>
    </div>
  )
}

/* ---------- the project's settings, a page of its own (Alex, 22 Nov: "the gear opens a page with all of it, the details'
   fields set from there, only the written ones on the Overview; navigation inside, back and with a swipe") ---------- */
const SET_I = {
  banner: tsv(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3 16 5-5 4 4 3-3 6 6" /><circle cx="16" cy="9" r="1.6" /></>),
  hub: tsv(<><circle cx="12" cy="12" r="3" /><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="12" cy="20" r="2" /><path d="M6.6 7.3 9.7 10M17.4 7.3 14.3 10M12 15v3" /></>),
  details: tsv(<><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h8M8 17h5" /></>),
  stages: tsv(<><circle cx="6" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="18" cy="12" r="2.2" /></>),
  date: tsv(<><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" /></>),
  tabs: tsv(<><rect x="3" y="6" width="18" height="12" rx="6" /><circle cx="9" cy="12" r="2" /></>),
  side: tsv(<><path d="M4 6h10M4 12h7M4 18h10" /><path d="M17 9l3 3-3 3" /></>),
  back: tsv(<path d="M15 5l-7 7 7 7" />),
  up: tsv(<path d="M6 15l6-6 6 6" />),
  down: tsv(<path d="M6 9l6 6 6-6" />),
}
// the project's details in its settings (Alex, 22 Nov: "take Budget and Add Field out, gathered, in one line if they fit")
const MAIN_FIELDS = ['Artist / Client', 'Title', 'Category']

// who sees which chat, in Project Settings (Alex, 22 Nov: "on the desktop I could not find the members list"): every member with
// Pre · Prod · Post (admins see all three); only the group's admins change them (roar_set_channels, project-channels.sql)
function MembersChats({ room, me, people, boss, toast, onClose }) {
  const [rows, setRows] = useState(null)
  const load = useCallback(async () => {
    const { data } = await supabase.from('roar_members').select('user_id, role, channels').eq('room_id', room.room_id)
    setRows(data || [])
  }, [room.room_id])
  useEffect(() => { load() }, [load])
  // Add All Team (Alex, 26 Nov, supabase/hub-team.sql): my Hub Members, each in their category, in one tap; a new project
  // group no longer takes them by itself
  const [team, setTeam] = useState(null)
  const [extra, setExtra] = useState({})
  useEffect(() => {
    if (!boss) return
    supabase.from('roar_hub_members').select('member').eq('owner', me.id).then(({ data }) => setTeam((data || []).map((x) => x.member)))
  }, [boss, me.id])
  const missing = (team || []).filter((u) => rows && !rows.some((r) => r.user_id === u))
  const [adding, setAdding] = useState(false)
  const addTeam = async () => {
    setAdding(true)
    const { data, error } = await supabase.rpc('roar_add_hub_team', { r: room.room_id })
    setAdding(false)
    if (error) { toast(errText(error)); return }
    const ids = missing.filter((u) => !people[u])
    if (ids.length) { const { data: ps } = await supabase.from('roar_people').select('*').in('id', ids); setExtra((x) => { const n = { ...x }; for (const q of ps || []) n[q.id] = q; return n }) }
    toast(data ? `${data} added` : 'Everyone is in already')
    load()
  }
  const flip = async (r, k) => {
    const had = r.channels || ['prod']
    const next = had.includes(k) ? had.filter((x) => x !== k) : [...had, k]
    setRows((list) => list.map((x) => (x.user_id === r.user_id ? { ...x, channels: next } : x)))
    const { error } = await supabase.rpc('roar_set_channels', { r: room.room_id, u: r.user_id, chans: next })
    if (error) { toast(errText(error)); load() }
  }
  if (!rows) return null
  const list = [...rows].sort((a, b) => (a.role === 'admin') - (b.role === 'admin') || nameOf(people[a.user_id]).localeCompare(nameOf(people[b.user_id])))
  return (
    <>
      <small className="prs2-cap">Who Sees Which Chat</small>
      <div className="prs2-box">
        {list.map((r) => {
          const p = people[r.user_id] || extra[r.user_id] || {}
          const ch = r.role === 'admin' ? ['pre', 'prod', 'post'] : (r.channels || ['prod'])
          return (
            <div key={r.user_id} className="prs2-row prs2-member">
              <Avatar src={p.avatar_url} name={nameOf(p)} size={32} />
              <span className="prs2-t"><b>{r.user_id === me.id ? 'You' : nameOf(p)}</b><small>{r.role === 'admin' ? 'Admin · sees every chat' : ch.includes('pre') ? 'Sees the Workspace' : 'Chat only'}</small></span>
              <span className="pf-chans">
                {[['pre', 'Pre'], ['prod', 'Prod'], ['post', 'Post']].map(([k, l]) => <button key={k} type="button" className={ch.includes(k) ? 'on' : ''} disabled={!boss || r.role === 'admin'} aria-pressed={ch.includes(k)} onClick={() => flip(r, k)}>{l}</button>)}
              </span>
            </div>
          )
        })}
      </div>
      {/* adding people is the group's own: its page with Add people (any member may add, members-add.sql) */}
      <div className="prs2-chips"><button type="button" className="on" onClick={() => { onClose?.(); setTimeout(() => window.dispatchEvent(new Event('roarme-profile')), 60) }}>{I.plus || '+'}Add People</button>
        {boss && missing.length > 0 && <button type="button" disabled={adding} onClick={addTeam}>{adding ? 'Adding…' : `Add All Team (${missing.length})`}</button>}</div>
      {!boss && <p className="prs2-hint">Only an admin of the group can change who sees which chat.</p>}
    </>
  )
}

// the Workspace's own background (Alex, 22 Nov: "upload any background, with opacity and crop; the rest of the group
// that sees it sees it too"): a picture cropped on the device, kept in roar-avatars under my folder, its address and
// strength in roar_pro_projects (ws_bg, ws_bg_op), so everyone with the Workspace sees the same
function WsBackground({ room = {}, me = {}, project = {}, save, toast }) {
  const [crop, setCrop] = useState(null) // { file, to: 'this' | 'all' }
  const [busy, setBusy] = useState('')
  const all = useWsAll(me.id)
  const own = project.ws_bg && project.ws_bg !== 'none' && project.ws_bg !== all?.url ? project.ws_bg : null
  const following = !own && project.ws_bg !== 'none' && !!all?.url
  const [op, setOp] = useState(project.ws_bg_op ?? 40)
  useEffect(() => { setOp(project.ws_bg_op ?? 40) }, [project.ws_bg_op])
  const [aop, setAop] = useState(all?.op ?? 40)
  useEffect(() => { setAop(all?.op ?? 40) }, [all?.op])
  const t = useRef(null)
  const pick = useRef(null)
  const pickTo = useRef('this')
  const upload = async (f) => {
    const to = crop?.to || 'this'
    setCrop(null)
    if (!f) return
    setBusy(to)
    try {
      const path = `${me.id}/wsbg-${to === 'all' ? 'all' : room.room_id}-${Date.now()}.jpg`
      const up = await supabase.storage.from('roar-avatars').upload(path, f, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl
      if (to === 'all') { await wsAllSet(me.id, { url, op: all?.op ?? 40 }); toast?.('Background set for all projects') }
      else { save({ ws_bg: url }); toast?.('Background set for this project') }
    } catch (e) { toast?.(errText(e)) }
    setBusy('')
  }
  const reCrop = async (url, to) => { try { const r = await fetch(url); const b = await r.blob(); setCrop({ file: new File([b], 'bg.jpg', { type: b.type || 'image/jpeg' }), to }) } catch { toast?.('Could not open the picture') } }
  const strength = (v) => { setOp(v); clearTimeout(t.current); t.current = setTimeout(() => save({ ws_bg_op: v }), 350) }
  const allStrength = (v) => { setAop(v); clearTimeout(t.current); t.current = setTimeout(() => wsAllSet(me.id, { url: all.url, op: v }).catch((e) => toast?.(errText(e))), 350) }
  const setAll = async (v, msg) => { setBusy('all'); try { await wsAllSet(me.id, v); if (msg) toast?.(msg) } catch (e) { toast?.(errText(e)) } setBusy('') }
  const open = (to) => { pickTo.current = to; pickPhoto(pick) }
  return (
    <div className="prs2-wsbg">
      <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCrop({ file: f, to: pickTo.current }) }} />
      <div className="prs2-row prs2-wsbg-top">
        <i className="prs2-ic">{SET_I.banner}</i>
        <span className="prs2-t"><b>Background · This Project</b><small>{own ? 'Its own, everyone in the Workspace sees it' : following ? 'The one for all projects' : project.ws_bg === 'none' ? 'None here' : 'A picture behind the Workspace'}</small></span>
        {(own || following) && <span className="prs2-wsbg-thumb" style={{ backgroundImage: `url("${own || all.url}")` }} />}
      </div>
      <div className="prs2-wsbg-acts">
        <button type="button" className="pill-btn" disabled={!!busy} onClick={() => open('this')}>{busy === 'this' ? 'Uploading…' : own ? 'Change' : 'Own Picture'}</button>
        {own && <button type="button" className="pill-btn" onClick={() => reCrop(own, 'this')}>Crop</button>}
        {own && all?.url && <button type="button" className="pill-btn" onClick={() => save({ ws_bg: null })}>Use the One for All</button>}
        {own && !all?.url && <button type="button" className="pill-btn" disabled={!!busy} onClick={() => setAll({ url: own, op: project.ws_bg_op ?? 40 }, 'Now on all projects')}>Use for All Projects</button>}
        {(own || following) && <button type="button" className="pill-btn danger" onClick={() => save({ ws_bg: all?.url ? 'none' : null })}>{all?.url ? 'None Here' : 'Remove'}</button>}
        {project.ws_bg === 'none' && all?.url && <button type="button" className="pill-btn" onClick={() => save({ ws_bg: null })}>Use the One for All</button>}
      </div>
      {own && <label className="prs2-wsbg-op"><span>Opacity</span><input type="range" min="5" max="100" step="5" value={op} onChange={(e) => strength(Number(e.target.value))} /><b>{op}%</b></label>}
      <div className="prs2-row prs2-wsbg-top">
        <i className="prs2-ic">{SET_I.banner}</i>
        <span className="prs2-t"><b>Background · All Projects</b><small>{all?.url ? 'Every project without its own' : 'One picture for every project'}</small></span>
        {all?.url && <span className="prs2-wsbg-thumb" style={{ backgroundImage: `url("${all.url}")` }} />}
      </div>
      <div className="prs2-wsbg-acts">
        <button type="button" className="pill-btn" disabled={!!busy} onClick={() => open('all')}>{busy === 'all' ? 'Saving…' : all?.url ? 'Change' : 'Upload'}</button>
        {own && all?.url && own !== all.url && <button type="button" className="pill-btn" disabled={!!busy} onClick={() => setAll({ url: own, op: project.ws_bg_op ?? 40 }, 'This one is now on all projects')}>Use This Project's</button>}
        {all?.url && <button type="button" className="pill-btn" onClick={() => reCrop(all.url, 'all')}>Crop</button>}
        {all?.url && <button type="button" className="pill-btn danger" disabled={!!busy} onClick={() => setAll(null, 'Removed from all projects')}>Remove</button>}
      </div>
      {all?.url && <label className="prs2-wsbg-op"><span>Opacity</span><input type="range" min="5" max="100" step="5" value={aop} onChange={(e) => allStrength(Number(e.target.value))} /><b>{aop}%</b></label>}
      {crop && <CropModal file={crop.file} wide={0.8} title="Background" onDone={upload} onClose={() => setCrop(null)} />}
    </div>
  )
}
function ProSettings({ start = 'home', roomId, room = {}, me = {}, people = {}, boss, toast, project, save, fields, setField, hidden, flipTab, adminIn, notesOn, bannerOn, dateName, onStop, onClose }) {
  const [stack, setStack] = useState([start]) // the pages walked into; back goes one step out
  const page = stack[stack.length - 1]
  const [dir, setDir] = useState(1)
  const go = (p) => { setDir(1); setStack((l) => [...l, p]) }
  const back = () => { if (stack.length < 2) onClose(); else { setDir(-1); setStack((l) => l.slice(0, -1)) } }
  const backRef = useRef(back)
  backRef.current = back
  const box = useRef(null)
  // Escape and a slide to the right go one step back
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); backRef.current() } }
    document.addEventListener('keydown', k, true)
    const el = box.current
    let s = null
    const ts = (e) => { const t = e.touches[0]; s = e.touches.length === 1 && !e.target.closest?.('input, textarea, select') ? { x: t.clientX, y: t.clientY, t: Date.now() } : null }
    const te = (e) => { if (!s) return; const t = e.changedTouches[0]; const dx = t.clientX - s.x, dy = t.clientY - s.y; const quick = Date.now() - s.t < 600; s = null; if (dx > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && quick) backRef.current() }
    el?.addEventListener('touchstart', ts, { passive: true })
    el?.addEventListener('touchend', te)
    return () => { document.removeEventListener('keydown', k, true); el?.removeEventListener('touchstart', ts); el?.removeEventListener('touchend', te) }
  }, [])
  const [list, setList] = useState(() => stagesOf(project).map((x) => ({ ...x })))
  const put = (i, patch) => setList((l) => l.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  const keepStages = (next) => { setList(next); const clean = next.map((x) => ({ ...x, name: (x.name || '').trim().slice(0, 30) || 'Stage' })); save({ stages: clean, ...(clean.some((x) => x.id === project.status) ? {} : { status: clean[0].id }) }) }
  const titles = { home: 'Project Settings', info: 'Project Info', stages: 'Stages', hub: 'Production Hub' }
  const [hubMine, setHubMine] = useState(null)
  useEffect(() => { hubMe().then(setHubMine, () => {}) }, [])
  const [hub, setHub] = useState(undefined) // undefined while asking, null when not linked
  const [hubBusy, setHubBusy] = useState(false)
  useEffect(() => { let gone = false; hubState(roomId, true).then((x) => { if (!gone) setHub(x) }, () => { if (!gone) setHub(null) }); return () => { gone = true } }, [roomId, page])
  const hubDo = async (body, ok) => { setHubBusy(true); try { const r = await hubCall({ room: roomId, ...body }); setHub(await hubState(roomId, true)); if (r?.error) toast(r.error); else if (ok) toast(ok); } catch (e) { toast(e.message || 'The hub did not answer') } setHubBusy(false) }
  const row = (k, label, sub, onClick) => <button type="button" className="prs2-row" onClick={onClick}><i className="prs2-ic">{SET_I[k]}</i><span className="prs2-t"><b>{label}</b>{sub && <small>{sub}</small>}</span><span className="prs2-go">{I.right}</span></button>
  return (
    <div ref={box} className="prs2" role="dialog" aria-label={titles[page]}>
      <div className="prs2-head">
        <button type="button" className="round prs2-back" onClick={back} aria-label={stack.length < 2 ? 'Close' : 'Back'} title={stack.length < 2 ? 'Close' : 'Back'}>{stack.length < 2 ? I.x : SET_I.back}</button>
        <b>{titles[page]}</b>
        <span className="prs2-gap" />
      </div>
      <div key={page} className={`prs2-body ${dir > 0 ? 'fwd' : 'bwd'}`}>
        {page === 'home' && (
          <>
            {/* everything about the project right here, no Project Info page (Alex, 22 Nov); Mark as Delivered on top, then
                Artist / Client, Title and Category on one line (no Budget, no fields of one's own, no brief), then the stage */}
            {/* Delivered is not a stage to pick: one button sends the project to Archived Projects and brings it back */}
            <div className="prs2-box">
              {isDelivered(project)
                ? <button type="button" className="prs2-row" onClick={() => save({ status: (pickStages(project).slice(-1)[0] || stagesOf(project)[0]).id })}><i className="prs2-ic">{I.archive || I.check}</i><span className="prs2-t"><b>Back to Active</b><small>Delivered, in Archived Projects</small></span></button>
                : doneStage(project) && <button type="button" className="prs2-row" onClick={() => save({ status: doneStage(project).id })}><i className="prs2-ic">{I.check}</i><span className="prs2-t"><b>Mark as Delivered</b><small>It moves to Archived Projects</small></span></button>}
            </div>
            <small className="prs2-cap">Details</small>
            <datalist id="prs2-cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
            <div className="prs2-box prs2-trio">
              {MAIN_FIELDS.map((k) => {
                const i = fields.findIndex((f) => f.k === k)
                const f = i >= 0 ? fields[i] : { k, v: '' }
                return (
                  <label key={k} className="prs2-cell">
                    <small>{k}</small>
                    <Field className="prs2-fv" value={f.v} placeholder="Not written" list={k === 'Category' ? 'prs2-cats' : undefined} onSave={(v) => (i >= 0 ? setField(i, { v: v.slice(0, 200) }) : save({ fields: [...fields, { k, v: v.slice(0, 200) }] }))} />
                  </label>
                )
              })}
            </div>
            <small className="prs2-cap">Stage</small>
            <div className="prs2-chips">
              {pickStages(project).map((x) => <button key={x.id} type="button" className={project.status === x.id ? 'on' : ''} style={{ '--pc': x.c }} onClick={() => save({ status: x.id })}><i className="prw-dot" />{x.name}</button>)}
            </div>
            <small className="prs2-cap">{dateName}</small>
            <div className="prs2-box">
              <label className="prs2-row prs2-dateline"><span className="prs2-t"><b>{project.due ? new Date(`${project.due}T12:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Not set'}</b></span><input type="date" value={project.due || ''} onChange={(e) => save({ due: e.target.value || null })} aria-label={dateName} />{project.due && <button type="button" className="pill-btn prs2-clear" onClick={(e) => { e.preventDefault(); save({ due: null }) }}>Clear</button>}</label>

            </div>
            {room.members?.length > 0 && <MembersChats room={room} me={me} people={people} boss={boss} toast={toast} onClose={onClose} />}
            <small className="prs2-cap">Tabs</small>
            <div className="prs2-chips prs2-tabchips">
              {OPTIONAL.map(([k, l]) => (k === 'stats' && adminIn ? ['admin', 'Admin'] : [k, l])).map(([k, l]) => <button key={k} type="button" className={hidden.includes(k) ? '' : 'on'} aria-pressed={!hidden.includes(k)} onClick={() => flipTab(k)}>{TAB_I[k]}{l}</button>)}
            </div>
            <small className="prs2-cap">More</small>
            <div className="prs2-box">
              {row('hub', 'Production Hub', hub === undefined ? '' : hub ? `A project of ${hub.hub}` : 'Not in a hub', () => go('hub'))}
              <WsBackground room={room} me={me} project={project} save={save} toast={toast} />
              <button type="button" className="prs2-row" onClick={() => setPrefs({ proBanner: !getPrefs().proBanner })}><i className="prs2-ic">{SET_I.banner}</i><span className="prs2-t"><b>Banner</b><small>The project's cover picture with its name, on top of the Overview</small></span><i className={`prw-sw${bannerOn ? ' on' : ''}`} /></button>
              <button type="button" className="prs2-row" onClick={() => setPrefs({ proNotes: !getPrefs().proNotes })}><i className="prs2-ic">{SET_I.side}</i><span className="prs2-t"><b>Show What Went to the Side</b><small>A small line in the chat when a photo or file goes to the project</small></span><i className={`prw-sw${notesOn ? ' on' : ''}`} /></button>
              <button type="button" className="prs2-row danger" onClick={onStop}><i className="prs2-ic">{I.trash}</i><span className="prs2-t"><b>Stop Being a Project</b><small>The chat stays; the stage, details, tasks and locations go. In the hub the project stays, unlinked.</small></span></button>
            </div>
          </>
        )}
        {page === 'hub' && (
          <>
            {hub ? (
              <>
                <div className="prs2-box prs2-pad prs2-hubon">
                  <i className="prs2-hubdot" />
                  <span className="prs2-t"><b>A project of {hub.hub}</b><small>{hub.last ? `Last kept the same ${new Date(hub.last).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet'}</small></span>
                </div>
                {hub.error && <p className="prs2-hint prs2-err">{hub.error}</p>}
                <p className="prs2-hint">Its name, stage, shoot day, category, tasks and locations are kept the same here and in the hub.</p>
                <div className="prs2-hubacts">
                  <button type="button" className="pill-btn" disabled={hubBusy} onClick={() => hubDo({ action: 'sync' }, 'Up to date')}>{hubBusy ? 'Working\u2026' : 'Sync Now'}</button>
                  {/* Unlink (Alex, 22 Nov): the group and the hub's project both stay, they stop following each other */}
                  {boss && <button type="button" className="pill-btn prs2-unlink" disabled={hubBusy} onClick={async () => { if ((await sure(`Unlink this project from ${hub.hub}? The group here and the project in the hub both stay; they just stop following each other.`))) hubDo({ action: 'unlink' }, 'Unlinked') }}>Unlink</button>}
                </div>
              </>
            ) : hub === null && (
              hubMine ? (
                <>
                  <p className="prs2-hint">This project is not in {hubMine.hub} yet.</p>
                  <button type="button" className="btn btn-main prs2-hubgo" disabled={hubBusy || !boss} onClick={() => hubDo({ action: 'link' }, `Now a project of ${hubMine.hub}`)}>{hubBusy ? 'Adding\u2026' : `Add to ${hubMine.hub}`}</button>
                  {!boss && <p className="prs2-hint">Only an admin of the group can add it.</p>}
                </>
              ) : <p className="prs2-hint">Link RoarMe to your production hub in Settings, Production Hub, and every project here becomes a project there.</p>
            )}
          </>
        )}
        {page === 'stages' && (
          <>
            <p className="prs2-hint">Tap a dot to change its colour. Changes are kept as you go.</p>
            <div className="prs2-box prs2-pad">
              <div className="prw-stages">
                {list.map((x, i) => (
                  <div key={x.id} className="prw-stage-row">
                    <button type="button" className="prw-dotbtn" style={{ '--pc': x.c }} onClick={() => keepStages(list.map((y, n) => (n === i ? { ...y, c: STAGE_COLOURS[(STAGE_COLOURS.indexOf(y.c) + 1) % STAGE_COLOURS.length] } : y)))} aria-label="Change colour" title="Change colour" />
                    <input value={x.name} maxLength={30} onChange={(e) => put(i, { name: e.target.value })} onBlur={() => keepStages(list)} />
                    {list.length > 1 && <button type="button" className="round prw-del" onClick={() => keepStages(list.filter((_, n) => n !== i))} aria-label="Remove stage">{I.trash}</button>}
                  </div>
                ))}
              </div>
            </div>
            <span className="prs2-pair">
              {list.length < 10 && <button type="button" className="pill-btn prs2-add" onClick={() => keepStages([...list, { id: uid().slice(0, 8), name: 'New Stage', c: STAGE_COLOURS[list.length % STAGE_COLOURS.length] }])}>{I.plus}<span>Add Stage</span></button>}
              <button type="button" className="pill-btn prs2-add" onClick={async () => { if ((await sure('Back to the five stages RoarMe starts with?'))) keepStages(DEFAULT_STAGES.map((x) => ({ ...x }))) }}><span>Reset</span></button>
            </span>
          </>
        )}
      </div>
    </div>
  )
}


const POPOUT_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="6.5" width="12" height="13" rx="2.5" /><path d="M11 3.5h7a2.5 2.5 0 0 1 2.5 2.5v7" /><path d="M20.5 3.5 13 11" /></svg>
const DOCK_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="3" /><path d="M10 5v14" /><path d="M16.5 9.5 13 12l3.5 2.5" /></svg>
function Work({ room, project, kit, me, people = {}, toast, title, onJump, onChanged, rooms = [], titleOf = () => '', onSwap, phone = false }) {
  // a member who does not see Pre Production sees only the Overview, and only to look and listen (Alex, 22 Nov)
  const viewOnly = room.role !== 'admin' && !(Array.isArray(room.channels) ? room.channels : ['prod']).includes('pre')
  const stuff = useRoomStuff(room.room_id)
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem(`roarme-pro-tab-${room.room_id}`) || 'overview' } catch { return 'overview' } })
  const [stagesOpen, setStagesOpen] = useState(false)
  const [setOpen, setSetOpen] = useState(false) // the project's settings page
  const [mf, setMf] = useState('all')
  const [ff, setFf] = useState('all') // the Files tab's kind (Alex, 22 Nov: a menu of the kinds there are, in the middle)
  const [view, setView] = useState(null)
  const [doc, setDoc] = useState(null)
  const [ordinoOpen, setOrdinoOpen] = useState(false)
  const [ordView, setOrdView] = useState(null)
  const artistOf = () => ((Array.isArray(project.fields) ? project.fields : []).find((f) => f.k === 'Artist / Client')?.v || '').trim()
  const [adminIn, setAdminIn] = useState(room.role === 'admin')
  // the project's own background, or the one for all projects ('none' = none here)
  const wsAll = useWsAll(me.id)
  const ownBg = project.ws_bg && project.ws_bg !== 'none' && project.ws_bg !== wsAll?.url ? project.ws_bg : null
  const bgUrl = ownBg || (project.ws_bg === 'none' ? null : wsAll?.url || null)
  const bgOp = ownBg ? (project.ws_bg_op ?? 40) : (wsAll?.op ?? 40)
  // the Admin tab only for the group's admins (Alex, 22 Nov: "nobody else")
  useEffect(() => { setAdminIn(room.role === 'admin') }, [room.role])
  // a song sent on: into this chat again, or a copy of the file into each chosen chat (each chat keeps its own files)
  // anything of the Workspace sent on (Alex, 22 Nov: "the classic share arrow on all of them: one of our three chats, or
  // another chat or person"): into one of this project's chats (its channel), or a copy into each chosen chat (each
  // chat keeps its own files)
  const sendMsg = async (m, ids, chan = null) => {
    let bad = null
    for (const id of ids) {
      let file = m.file ? { ...m.file } : null
      if (file) delete file.imported
      // a song from the hub has only a link that lasts a day: its sound is fetched once and put in the chat's own folder
      // a big one (over the chat's 50 MB for a file) goes as the hub's own link, which lasts about two months
      if (file?.url && !file.path && Number(file.size) > 48e6) {
        // a big one becomes an MP3 file of the chat; if that cannot be done, the hub's link that lasts two to three months
        try {
          toast('Making an MP3 of it…')
          const r = await fetch(file.url)
          if (!r.ok) throw new Error('The hub did not give the file')
          const mp3 = await toMp3(await r.blob())
          if (mp3.size > 48e6) throw new Error('Still too big')
          const name = `${(file.name || 'Song').replace(/\.[a-z0-9]+$/i, '')}.mp3`
          const to = `${id}/${uid()}-${name.replace(/[^\w.\- ]+/g, '_')}`
          const { error } = await supabase.storage.from('roar-files').upload(to, mp3, { contentType: 'audio/mpeg' })
          if (error) throw error
          file = { name, size: mp3.size, type: 'audio/mpeg', path: to, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}) }
        } catch {
          file = { name: file.name || 'Song', size: file.size, type: file.type || 'audio/mpeg', url: file.keep || file.url, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}), hubLink: true }
        }
      } else if (file?.url && !file.path) {
        try {
          const r = await fetch(file.url)
          if (!r.ok) throw new Error('The hub did not give the file')
          const blob = await r.blob()
          const name = file.name || 'Song'
          const to = `${id}/${uid()}-${name.replace(/[^\w.\- ]+/g, '_')}`
          const { error } = await supabase.storage.from('roar-files').upload(to, blob, { contentType: blob.type || 'audio/mpeg' })
          if (error) throw error
          file = { name, size: blob.size, type: blob.type || 'audio/mpeg', path: to, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}) }
        } catch { file = { name: file.name || 'Song', size: file.size, type: file.type || 'audio/mpeg', url: file.keep || file.url, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}), hubLink: true } }
      } else if (file?.path && id !== room.room_id) {
        const to = `${id}/${uid()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
        const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to)
        if (error) { bad = error; continue }
        await copySongMeta(room.room_id, file.path, id, to)
        file = { ...file, path: to }
      }
      const { error } = await supabase.from('roar_messages').insert({ room_id: id, user_id: me.id, kind: m.kind || 'file', body: m.body || '', file: id === room.room_id ? { ...(file || {}), fromPanel: true } : file, ...(chan && id === room.room_id ? { channel: chan } : {}) })
      if (error) bad = error
    }
    if (bad) { toast(errText(bad)); return false }
    toast(chan ? `Sent to ${CHAN_NAME[chan]}` : ids.length === 1 && ids[0] === room.room_id ? 'Sent to this chat' : `Sent to ${ids.length} chat${ids.length === 1 ? '' : 's'}`)
    return true
  }
  const scoutMsg = (x) => {
    const url = x.mapsUrl || (x.lat != null && x.lon != null ? `https://www.google.com/maps?q=${x.lat},${x.lon}` : x.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.address)}` : '')
    const pin = x.lat != null && x.lon != null ? { location: { lat: Number(x.lat), lng: Number(x.lon), name: x.name || 'Location', addr: x.address || '' } } : null
    return { kind: 'text', body: [`📍 ${x.name || 'Location'}`, x.address, url].filter(Boolean).join('\n'), file: pin }
  }
  const sendAny = (x, ids, chan = null) => (x.ordino ? sendOrdino(x.ordino, ids, chan)
    : x.scout ? sendMsg(scoutMsg(x.scout), ids, chan)
      : x.link ? sendMsg({ kind: 'text', body: x.link, file: null }, ids, chan)
        : sendMsg(x.msg, ids, chan))
  const [share, setShare] = useState(null)
  const [sharePick, setSharePick] = useState(null)
  const myChans = room.project && Array.isArray(room.channels) ? (room.role === 'admin' ? ['pre', 'prod', 'post'] : room.channels) : null
  const onShare = (x) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); const r = e?.currentTarget?.getBoundingClientRect?.(); setShare({ x, r }) }
  const shareBtn = (x, cls = '') => viewOnly ? null : <button type="button" className={`round prw-ibtn prw-share ${cls}`} onClick={onShare(x)} title="Send to…" aria-label="Send to…">{FWD_I}</button>
  const songBar = (m) => (m.hub
    ? <SongBar key={m.id} m={m} from={title} roomId={room.room_id} who="From the Hub" onSendTo={onShare({ msg: { kind: 'file', body: '', file: m.file } })} />
    : <SongBar key={m.id} m={m} from={title} roomId={room.room_id} who={m.user_id === me.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0]} onSendTo={onShare({ msg: m })} onDrop={() => drop(m, 'this song')} />)
  // the ordino goes into a chat as a message with its link (Alex, 22 Nov: "throw it in the group, or send it to another")
  const sendOrdino = async (o, ids, chan = null) => {
    const when = [o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ')
    const name = ordName({ ...o, title: o.title || title }, artistOf())
    const body = `📋 ${o.label || 'Ordino'}: ${name}${when ? `\n${when}` : ''}\n${o.url}`
    const { error } = await supabase.from('roar_messages').insert(ids.map((id) => ({ room_id: id, user_id: me.id, kind: 'text', body, ...(chan && id === room.room_id ? { channel: chan } : {}), file: { ...(id === room.room_id ? { fromPanel: true } : {}), ordino: { url: o.url, token: o.token || '', label: o.label || '', title: o.title || title, artist: o.artist || artistOf(), date: o.date || '', call: o.call || '', place: o.place || '', accent: o.accent || '' } } })))
    if (error) { toast(errText(error)); return false }
    toast(chan ? `Ordino sent to ${CHAN_NAME[chan]}` : ids.length === 1 && ids[0] === room.room_id ? 'Ordino sent to this chat' : `Ordino sent to ${ids.length} chat${ids.length === 1 ? '' : 's'}`)
    return true
  }
  const notesOn = !!usePrefs().proNotes
  const bannerOn = !!usePrefs().proBanner
  const [gone, setGone] = useState(() => new Set())
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => { supabase.rpc('roar_is_admin').then(({ data }) => setIsAdmin(data === true), () => {}) }, [])
  // a bin asks twice (Alex, 22 Nov): one's own thing is deleted for everyone (it leaves the chat too), an admin deletes
  // anyone's, someone else's is only taken away for me (Delete for Me)
  const drop = async (m, what = 'this') => {
    const mine = m.user_id === me.id
    const all = mine || isAdmin
    if (!(await sure(all ? `Delete ${what} for everyone? It leaves the chat too.` : `Remove ${what} for you? The others still see it.`))) return
    if (!(await sure('Are you sure? This cannot be undone.'))) return
    const { error } = mine ? await supabase.from('roar_messages').update({ deleted_at: new Date().toISOString(), body: '' }).eq('id', m.id)
      : isAdmin ? await supabase.rpc('roar_admin_delete_message', { m: m.id })
      : await supabase.from('roar_msg_hides').upsert({ user_id: me.id, message_id: m.id, room_id: room.room_id })
    if (error) { toast(errText(error)); return }
    setGone((g) => new Set([...g, m.id]))
    if (!all) window.dispatchEvent(new CustomEvent('roarme-hide', { detail: { room: room.room_id, id: m.id } }))
    toast(all ? 'Deleted' : 'Removed for you')
  }
  const [hidden, setHidden] = useState(() => { try { return JSON.parse(localStorage.getItem(hiddenKey(room.room_id)) || '[]') } catch { return [] } })
  const flipTab = (k) => { const next = hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]; setHidden(next); try { localStorage.setItem(hiddenKey(room.room_id), JSON.stringify(next)) } catch { /* private window */ } }
  const save = (patch) => kit.save(room.room_id, patch).catch((e) => toast(errText(e)))
  // the first facts brought to today's set, once: Location and Lead go, Client becomes Artist / Client, Title and Category
  // come in, in FIELD_START's order with anything else after (Alex, 22 Nov)
  useEffect(() => {
    const f = (Array.isArray(project.fields) ? project.fields : []).filter((x) => x.k !== 'Location' && x.k !== 'Lead' && ((x.k || '').trim() || (x.v || '').trim()) && !(x.k === 'Field' && !(x.v || '').trim())).map((x) => (x.k === 'Client' ? { ...x, k: 'Artist / Client' } : x))
    const next = [...FIELD_START.map((k) => f.find((x) => x.k === k) || { k, v: '' }), ...f.filter((x) => !FIELD_START.includes(x.k))]
    if (JSON.stringify(next) !== JSON.stringify(project.fields || [])) save({ fields: next })
  }, [project.room_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const tabsRef = useRef([])
  useEffect(() => {
    if (!phone) return undefined
    const f = (e) => {
      if (e.detail?.room !== room.room_id) return
      const keys = tabsRef.current, i = keys.indexOf(tabRef.current)
      const n = i + e.detail.dir
      if (n < 0) window.dispatchEvent(new CustomEvent('roarme-pro-chat', { detail: { room: room.room_id } }))
      else if (n < keys.length) goTabRef.current(keys[n])
    }
    window.addEventListener('roarme-pro-swipe', f)
    return () => window.removeEventListener('roarme-pro-swipe', f)
  }, [phone, room.room_id])
  const tabRef = useRef('')
  const goTabRef = useRef(null)
  const goTab = (t) => { setTab(t); requestAnimationFrame(() => { const b = document.querySelector('.prw-tabs.slide .prw-bar > button.on'), bar = b?.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }) }); try { sessionStorage.setItem(`roarme-pro-tab-${room.room_id}`, t) } catch { /* private window */ } }
  // a tap on the small line in the chat ("2 photos went to Media") or on a #tag opens that tab
  useEffect(() => {
    const f = (e) => { if (e.detail?.room !== room.room_id) return; const t = { places: 'links', music: 'files', contacts: 'contacts' }[e.detail.tab] || e.detail.tab; if (t) goTab(t) }
    window.addEventListener('roarme-pro-tab', f)
    return () => window.removeEventListener('roarme-pro-tab', f)
  }, [room.room_id])
  const assets = (stuff.assets || []).filter((m) => !gone.has(m.id) && !m.file?.fromPanel) // a copy sent from here into the chat is not counted twice
  const media = assets.filter(isMediaMsg)
  const files = assets.filter((m) => isFileMsg(m) && !isMediaMsg(m) && folderOf(m) !== 'audio')
  // the Production Hub's songs stand first in Music (Alex, 22 Nov: "where is the song?"); they play from the hub's link
  const hubSongs = (Array.isArray(project.hub_music) ? project.hub_music : []).filter((t) => t.url).map((t) => ({ id: `hub-${t.id}`, hub: true, user_id: '', created_at: t.addedAt || project.updated_at, body: '', file: { name: t.name, size: t.bytes, url: t.url, keep: t.keep || '', peaks: t.peaks, hubId: `hub-${t.id}`, type: `audio/${t.ext || 'mpeg'}` } }))
  const music = [...hubSongs, ...assets.filter((m) => isFileMsg(m) && folderOf(m) === 'audio')]
  const places = assets.filter((m) => m.file.location || m.file.live)
  const polls = assets.filter((m) => m.file.poll)
  const cards = assets.filter((m) => m.file.contact)
  const words = stuff.words.filter((m) => !gone.has(m.id) && !m.file?.fromPanel)
  const links = words.filter((m) => URL_RX.test(m.body) && ((URL_RX.lastIndex = 0), true))
  const linkCount = links.reduce((a, m) => a + [...new Set(String(m.body).match(URL_RX) || [])].filter((u) => !isMapLink(u)).length, 0)
  const maps = words.flatMap((m) => [...new Set(String(m.body).match(URL_RX) || [])].filter(isMapLink).map((u) => ({ u, m })))
  const tasks = Array.isArray(project.tasks) ? project.tasks : []
  const scouts = Array.isArray(project.scouts) ? project.scouts : []
  const fields = Array.isArray(project.fields) ? project.fields : []
  const ownOrdinos = Array.isArray(project.ordinos) ? project.ordinos : []
  // the hub's published ordinos of this project come first (roar-hub keeps them; Alex, 22 Nov), then RoarMe's own
  const ordinos = [...(Array.isArray(project.hub_ordinos) ? project.hub_ordinos : []).filter((o) => !ownOrdinos.some((x) => x.url === o.url)), ...ownOrdinos]
  const [ordLink, setOrdLink] = useState(null)
  const [ordMenu, setOrdMenu] = useState(null) // the + of Make the Ordino: { top, right }
  const addOrdLink = () => {
    const u = String(ordLink || '').trim()
    if (!/^https?:\/\/\S+$/i.test(u)) { toast('Paste the ordino\'s link, starting with https://'); return }
    if (ordinos.some((x) => x.url === u)) { setOrdLink(null); return }
    const tok = (u.match(/[?#/]o\/([\w-]+)/) || [])[1] || ''
    save({ ordinos: [...ownOrdinos, { url: u, token: tok, label: 'Ordino', title: '', date: '', call: '', place: '', linked: true }] })
    setOrdLink(null)
  }
  const st = stageOf(project)
  const dateName = 'Shoot Day' // the one date a project keeps (Alex, 22 Nov: "only the shoot day, the most important for everything")
  // the order Alex chose (22 Nov): Overview, Media, Files, Location Scout, Tasks, Links, Calls & Meetings, then Admin; no
  // counts on the tabs ("leave them clean")
  const TABS = [['overview', 'Overview'], ['media', 'Media'], ['files', 'Files'], ['scout', 'Location Scout'], ['tasks', 'Tasks'], ['links', 'Links'],
    ...(polls.length ? [['polls', 'Polls']] : []), ...(cards.length ? [['contacts', 'Contacts']] : []),
    adminIn ? ['admin', 'Admin'] : ['stats', 'Stats']].filter(([k]) => !hidden.includes(k))
  // on a phone the project opens on a home of its own (the cover, the songs, the ordino, the details) and tiles for the
  // rest; a tile opens its page with a back (Alex, 22 Nov: "the second, with the tiles")
  // a phone has version A (Alex, 22 Nov: "in the end I want version A"): the same tabs as a row that slides sideways
  const shownTab = !viewOnly && TABS.some((t) => t[0] === tab) ? tab : 'overview'
  tabsRef.current = TABS.map((t) => t[0])
  tabRef.current = shownTab
  goTabRef.current = goTab
  const shownMedia = media.filter((m) => mf === 'all' || folderOf(m) === mf)
  const openMedia = (list, i) => setView({ items: list, index: i })
  // Artist / Client and Title name the group (Alex, 22 Nov: "as soon as something is written there it becomes the group's
  // name"): "Artist – Title", or the one that is there
  const setField = (i, patch) => {
    const next = fields.map((f, n) => (n === i ? { ...f, ...patch } : f))
    save({ fields: next })
    const val = (k) => (next.find((f) => f.k === k)?.v || '').trim()
    const name = [val('Artist / Client'), val('Title')].filter(Boolean).join(' – ').slice(0, 80)
    if (name && name !== title && ['Artist / Client', 'Title'].includes(next[i]?.k)) {
      supabase.from('roar_rooms').update({ title: name }).eq('id', room.room_id).then(({ error }) => { if (error) toast('Only an admin of the group can change its name'); else onChanged?.() })
    }
  }
  return (
    <div className={`prw-work${bgUrl ? ' has-bg' : ''}${viewOnly ? ' view-only' : ''}`} style={bgUrl ? { '--wsbg': `url("${bgUrl}")`, '--wsop': bgOp / 100 } : undefined}>
      <div className="prw-top">
        {/* the stage and the shoot day only shown here; both change in Project Settings (Alex, 22 Nov) */}
        <span className="prw-pill stage still" style={{ '--pc': st.c }}><i className="prw-dot" /><span className="prw-st-name">{st.name}</span></span>
        {project.due && <span className="prw-pill date still"><span className="prw-dlabel">Shoot Day</span><b>{new Date(`${project.due}T12:00:00`).toLocaleDateString('en-GB', { weekday: phone ? 'short' : 'long', day: 'numeric', month: phone ? 'short' : 'long', ...(project.due.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) })}</b></span>}
        <span className="prw-top-gap" />
        {onSwap && !phone && !viewOnly && !POP_ROOM && <button type="button" className="round prw-gear prw-swap" onClick={onSwap} title="Swap the chat and this side" aria-label="Swap sides">{SWAP_I}</button>}
        {/* its own window in the computer apps (src/wsPop.js), and back into the chat's window from there */}
        {!phone && wsCan() && (POP_ROOM
          ? <button type="button" className="round prw-gear prw-popout" onClick={wsDock} title="Back into the chat window" aria-label="Back into the chat window">{DOCK_I}</button>
          : <button type="button" className="round prw-gear prw-popout" onClick={() => wsOpen(room.room_id)} title="Open in its own window" aria-label="Open in its own window">{POPOUT_I}</button>)}
        {!viewOnly && <span className="prw-gear-wrap">
          <button type="button" className={`round prw-gear${setOpen ? ' on' : ''}`} onClick={() => setSetOpen(true)} aria-label="Project settings" title="Project settings">{I.gear}</button>
        </span>}
      </div>
      {!viewOnly && <div className={`prw-tabs${phone ? ' slide' : ''}`}><Lens as="nav" className="prw-bar" dep={`${shownTab}${TABS.length}`}>{TABS.map(([k, l]) => <button key={k} type="button" className={shownTab === k ? 'on' : ''} onClick={() => goTab(k)} title={l} aria-label={l}>{phone ? <span className="prw-bi">{TAB_I[k]}</span> : <span className="prw-bl">{TAB_SHORT[k] || l}</span>}</button>)}</Lens></div>}
      {!viewOnly && shownTab === 'overview' && <div className={`prw-callwrap${phone ? ' slide' : ''}`}><CallStrip roomId={room.room_id} /></div>}
      <div className="prw-body"><div key={shownTab} className="prw-pane">
        {shownTab === 'overview' && (
          <div className="prw-over">
            <Hero room={room} me={me} project={project} dateName={dateName} fields={fields} toast={toast} onCover={save} banner={bannerOn} />
            {music.length > 0 && <div className="prw-songs wide">{music.slice(0, 3).map((m) => songBar(m))}{music.length > 3 && <button type="button" className="pill-btn prw-boxbtn prw-more-songs" onClick={() => goTab('files')}><span>All {music.length} songs</span>{I.right}</button>}</div>}
            {/* the ordino as a slim bar under the cover (Alex, 22 Nov: "there is usually one, the big box stays empty") */}
            <div className={`prw-ordbar wide${ordinos.length ? ' with-plus' : ''}`}>
              {ordinos.length > 0 && <button type="button" className="round prw-ibtn prw-ordplus" onClick={(e) => { e.stopPropagation(); setOrdLink((v) => (v === null ? '' : null)) }} title="Add an ordino's link" aria-label="Add an ordino's link">{I.plus}</button>}
              {ordinos.length ? ordinos.map((o) => (
                <div key={o.token || o.url} className="prw-ordrow" style={{ '--oa': o.accent || '#d40000' }}>
                  {o.date && !Number.isNaN(new Date(o.date).getTime()) ? <i className="prw-ordino-cal"><small>{new Date(o.date).toLocaleDateString([], { month: 'short' })}</small><b>{new Date(o.date).getDate()}</b></i> : <i className="prw-ordino-cal"><b>{TAB_I.files}</b></i>}
                  <button type="button" className="prw-ordtext" onClick={() => setOrdView({ ...o, artist: o.artist || artistOf() })}>
                    <span className="prw-ordino-label">{o.label || 'Ordino'}</span>
                    <b>{ordName(o, artistOf())}</b>
                    <small>{[o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ')}</small>
                  </button>
                  <span className="prw-ordacts">
                    <button type="button" className="pill-btn" onClick={() => setOrdView({ ...o, artist: o.artist || artistOf() })}>{TAB_I.files}<span>View</span></button>
                    <button type="button" className="pill-btn" onClick={onShare({ ordino: o })}>{FWD_I}<span>Send to…</span></button>
                    {o.hub ? null : <>
                      {!o.linked && <button type="button" className="round prw-ibtn" onClick={() => setOrdinoOpen(true)} title="Edit in Roardino" aria-label="Edit in Roardino">{I.edit}</button>}
                      <Trash className="prw-ibtn" onClick={async () => { if ((await sure('Take this ordino out of the project?')) && (await sure('Are you sure? The call sheet itself stays where it was made.'))) save({ ordinos: ownOrdinos.filter((x) => x !== o) }) }} />
                    </>}
                  </span>
                </div>
              )) : (
                // one row: its + opens a small menu, Make the Ordino or Add Ordino Link (an ordino made anywhere else, by its
                // link), so the link takes no line of its own (Alex, 25 Nov)
                <button type="button" className="prw-ordmake" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOrdMenu({ top: r.bottom + 6, right: Math.max(10, window.innerWidth - r.right) }) }}><i className="prw-ordino-cal"><b>{TAB_I.files}</b></i><span><b>Make the Ordino</b><small>The call sheet, in Roardino; it stays here and can be sent to any chat</small></span>{I.plus}</button>
              )}
              {ordMenu && createPortal(<>
                <button type="button" className="scrim prw-ordveil" aria-label="Close" onClick={() => setOrdMenu(null)} />
                <div className="menu prw-ordmenu" style={{ top: ordMenu.top, right: ordMenu.right, left: 'auto', bottom: 'auto' }}>
                  <button type="button" onClick={() => { setOrdMenu(null); setOrdinoOpen(true) }}>{TAB_I.files}<span>Make the Ordino</span></button>
                  <button type="button" onClick={() => { setOrdMenu(null); setOrdLink('') }}>{I.link}<span>Add Ordino Link</span></button>
                </div>
              </>, document.body)}
              {ordLink !== null && <form className="prw-ordlink" onSubmit={(e) => { e.preventDefault(); addOrdLink() }}>
                  <input autoFocus type="url" inputMode="url" autoComplete="off" value={ordLink} onChange={(e) => setOrdLink(e.target.value)} placeholder="https://go.themadlions.com/?o/…" />
                  <button type="submit" className="pill-btn on">Add</button>
                  <button type="button" className="pill-btn" onClick={() => setOrdLink(null)}>Cancel</button>
                </form>}
            </div>
            {/* a taste of each part, small, each with See All to its tab (Alex, 22 Nov: "latest media much smaller, like
                thumbnails"); since 22 Nov only the open tasks stay on the Overview */}
            {(() => {
              const open = hidden.includes('tasks') ? [] : tasks.filter((t) => t.s !== 'done')
              const box = (k, title, n, body) => <div key={k} className={`prw-box prw-peek prw-peek-list peek-${k}`}><div className="prw-boxhead"><h4>{title}</h4><button type="button" className="pill-btn prw-boxbtn" onClick={() => goTab(k)}><span>See All</span>{I.right}</button></div><div className="prw-mini-list">{body}</div></div>
              const parts = [
                !hidden.includes('tasks') && open.length > 0 && box('tasks', 'Tasks', `${tasks.filter((t) => t.s === 'done').length}/${tasks.length}`, open.length ? open.slice(0, 4).map((t) => <button key={t.id} type="button" className="prw-mrow task" onClick={() => save({ tasks: tasks.map((x) => (x.id === t.id ? { ...x, s: 'done' } : x)) })} title="Mark as done"><i className="prw-mtick" /><span className="prw-mtext"><b>{t.t}</b></span>{t.due && <small className="prw-tdue">{dueText(t.due)}</small>}</button>) : <p className="prj-quiet">Everything is done.</p>),
              ].filter(Boolean)
              return parts.length ? <div className="prw-peeks wide">{parts}</div> : null
            })()}
            {/* who is in the project, with the visits for those who see Admin, one slim line each (Alex, 22 Nov: "the
                members, and who visited and for how long, much more minimal, ten people must not be chaos") */}
            {/* the hub's Calendar, above the Team (Alex, 25 Nov) */}
            <HubCalendar room={room.room_id} />
            <Team room={room} people={people} me={me} />
          </div>
        )}
        {shownTab === 'media' && (
          <>
            <div className="prw-sub"><Lens className="seg prw-seg" dep={mf}>{[['all', 'All'], ['photos', 'Photos'], ['videos', 'Videos']].map(([k, l]) => <button key={k} type="button" className={mf === k ? 'on' : ''} onClick={() => setMf(k)}>{l}</button>)}</Lens></div>
            {stuff.assets === null ? <p className="prj-quiet">Loading…</p> : shownMedia.length ? <div className="prw-grid big">{shownMedia.map((m, i) => <Tile key={m.id} m={m} onOpen={() => openMedia(shownMedia, i)} onDrop={drop} share={shareBtn} />)}</div> : <p className="prj-quiet">No photos or videos yet. What is sent in the chat comes here.</p>}
          </>
        )}
        {shownTab === 'files' && (files.length + music.length ? (() => {
          // the kinds there are, each only when it has something; a new kind joins the menu by itself
          const isPdf = (m) => EXT(m.file) === 'pdf' || m.file?.type === 'application/pdf'
          const kinds = [
            ['pdf', 'PDF', files.filter(isPdf)],
            ['docs', 'Documents', files.filter((m) => folderOf(m) === 'docs' && !isPdf(m))],
            ['audio', 'Music', music],
            ['other', 'Other', files.filter((m) => folderOf(m) !== 'docs' && !isPdf(m))],
          ].filter((k) => k[2].length)
          const pick = kinds.some((k) => k[0] === ff) ? ff : 'all'
          const shown = pick === 'all' ? kinds : kinds.filter((k) => k[0] === pick)
          return (
            <>
              {kinds.length > 1 && <div className="prw-sub"><Lens className="seg prw-seg" dep={pick}>{[['all', 'All'], ...kinds.map(([k, l]) => [k, l])].map(([k, l]) => <button key={k} type="button" className={pick === k ? 'on' : ''} onClick={() => setFf(k)}>{l}</button>)}</Lens></div>}
              <div className="prw-filesecs">
                {shown.map(([k, label, list]) => (
                  <section key={k} className="prw-filesec">
                    {pick === 'all' && <h6 className="prw-h">{label}<small>{list.length}</small></h6>}
                    {k === 'audio' ? <div className="prw-songs">{list.map((m) => songBar(m))}</div> : (
                      <div className="prj-list prw-files">{list.map((m) => (
                        <div key={m.id} className="prw-link"><button type="button" className="prj-row" onClick={() => setDoc(m)}><Thumb m={m} /><span className="prj-ftext"><b>{m.file.name || 'File'}</b><small>{[sizeText(m.file.size), m.user_id === me.id ? 'You' : nameOf(people[m.user_id]), day(m.created_at)].filter(Boolean).join(' · ')}</small>{m.body?.trim() && <em>{m.body.trim()}</em>}</span></button>{shareBtn({ msg: m })}<Trash onClick={() => drop(m, 'this file')} /></div>
                      ))}</div>
                    )}
                  </section>
                ))}
              </div>
            </>
          )
        })() : <p className="prj-quiet">{stuff.assets === null ? 'Loading…' : 'No files yet. Documents, music and anything else sent in the chat come here.'}</p>)}
        {shownTab === 'scout' && <Scout project={project} save={save} room={room} toast={toast} share={shareBtn} onView={(ph, i) => openMedia(ph.map((p) => ({ id: p.path || p.url, user_id: '', created_at: project.updated_at, file: p, body: '' })), i)} />}
        {shownTab === 'links' && (linkCount + places.length + maps.length ? (
          <div className="prw-filesecs">
            {linkCount > 0 && <section className="prw-filesec"><h6 className="prw-h">Links<small>{linkCount}</small></h6><Links words={links} people={people} me={me} onJump={onJump} onDrop={drop} share={shareBtn} /></section>}
            {places.length + maps.length > 0 && <section className="prw-filesec"><h6 className="prw-h">Places<small>{places.length + maps.length}</small></h6><Places list={places} maps={maps} people={people} me={me} onDrop={drop} share={shareBtn} hasUrl={(u) => scouts.some((x) => x.mapsUrl === u)}
          onAdd={(p) => { save({ scouts: [...scouts, { id: uid(), type: 'Exterior', st: 'option', contact: '', phone: '', notes: '', tags: [], photos: [], ...p }] }); toast(`${p.name} added to Location Scout`) }} /></section>}
          </div>
        ) : <p className="prj-quiet">No links yet. Links and places sent in the chat stay there and gather here too.</p>)}
        {shownTab === 'polls' && <div className="prw-polls">{polls.map((m) => <div key={m.id} className="prj-poll prw-pollwrap"><Trash className="corner" onClick={() => drop(m, 'this poll')} /><Suspense fallback={<p className="prj-quiet">Poll</p>}><PollCard id={m.id} me={me.id} people={people} canStop={room.role === 'admin'} /></Suspense></div>)}</div>}
        {shownTab === 'contacts' && <Contacts list={cards} people={people} onDrop={drop} share={shareBtn} />}
        {shownTab === 'tasks' && <Board list={tasks} members={room.members || []} people={people} me={me} onChange={(next) => save({ tasks: next })} />}
        {shownTab === 'stats' && <Stats room={room} people={people} me={me} project={project} />}
        {shownTab === 'admin' && <Admin room={room} people={people} me={me} project={project} toast={toast} />}
      </div>
      </div>
      {stagesOpen && <Stages project={project} save={save} onClose={() => setStagesOpen(false)} />}
      {setOpen && <ProSettings key={String(setOpen)} start={setOpen === true ? 'home' : setOpen} roomId={room.room_id} room={room} me={me} people={people} boss={room.role === 'admin'} toast={toast} project={project} save={save} fields={fields} setField={setField} hidden={hidden} flipTab={flipTab} adminIn={adminIn} notesOn={notesOn} bannerOn={bannerOn} dateName={dateName} onClose={() => setSetOpen(false)}
        onStop={async () => { if ((await sure('Stop this group being a project? Its stage, brief, fields, tasks and locations are deleted; the chat stays.'))) { setSetOpen(false); kit.remove(room.room_id).catch((e) => toast(errText(e))) } }} />}
      {doc && <DocView m={doc} onClose={() => setDoc(null)} />}
      {ordView && <OrdinoView o={ordView} onClose={() => setOrdView(null)} onSend={() => { setSharePick({ ordino: ordView }); setOrdView(null) }} />}
      {share && <ShareMenu at={share.r} chans={myChans} onClose={() => setShare(null)} onChan={async (c) => { const x = share.x; setShare(null); await sendAny(x, [room.room_id], c) }} onOther={() => { setSharePick(share.x); setShare(null) }} />}
      {sharePick && createPortal(<SendPick title="Send to…" people={people} me={me} rooms={rooms} titleOf={titleOf} here={room.room_id} onClose={() => setSharePick(null)} onSend={async (ids) => { if (await sendAny(sharePick, ids)) setSharePick(null) }} />, document.body)}
      {ordinoOpen && <OrdinoWindow onClose={() => setOrdinoOpen(false)} onSent={(o) => { save({ ordinos: [o, ...ordinos.filter((x) => x.token !== o.token)].slice(0, 60) }); setOrdinoOpen(false); toast('Ordino saved in the project') }} />}
      {view && <Viewer items={view.items} index={view.index} people={people} me={me} onClose={() => setView(null)} />}
    </div>
  )
}

/* the panel: in a project the workspace, and the chat a column whose width is dragged by the edge between them; elsewhere
   the small panel of 22 Nov, its width dragged by its left edge. Widths kept on the device, a double click resets. */
const PRJ_W = 330, CHAT_W = 400
const prjMax = () => Math.max(300, Math.min(640, window.innerWidth - 760))
const lsNum = (k, d) => { try { return Number(localStorage.getItem(k)) || d } catch { return d } }
const lsPut = (k, v) => { try { localStorage.setItem(k, String(Math.round(v))) } catch { /* private window */ } }
export function ProPanel(props) {
  // a project, or (Alex, 22 Nov) a chat with one person, whose profile page stands at the right
  const big = (props.room.kind === 'group' && !!props.project) || !!props.profile
  // what changed in the Production Hub comes in when the workspace opens, and every minute while it is open
  const pullRoom = props.room.kind === 'group' && props.project ? props.room.room_id : ''
  useEffect(() => { if (!pullRoom) return undefined; hubPull(pullRoom); const t = setInterval(() => hubPull(pullRoom), 60000); return () => clearInterval(t) }, [pullRoom])
  // who comes into a project and for how long, for Admin's People (Alex, 22 Nov): an open, then 30 s at a time while in sight
  useEffect(() => {
    if (!pullRoom) return undefined
    const visit = (opened, secs) => { supabase.rpc('roar_visit', { r: pullRoom, opened, add_secs: secs }).then(() => {}, () => {}) }
    visit(true, 0)
    const t = setInterval(() => { if (!document.hidden) visit(false, 30) }, 30000)
    return () => clearInterval(t)
  }, [pullRoom])
  const [w, setW] = useState(() => lsNum('roarme-pro-w', PRJ_W))
  const [cw, setCw] = useState(() => lsNum('roarme-pro-chat', CHAT_W))
  // the chat on the left or on the right of the workspace (Alex, 22 Nov: "a small button to bring the chat to the right")
  const [swap, setSwap] = useState(() => { try { return localStorage.getItem('roarme-pro-swap') === '1' } catch { return false } })
  const flipSides = () => { const v = !swap; setSwap(v); try { localStorage.setItem('roarme-pro-swap', v ? '1' : '0') } catch { /* private window */ } }
  const [dragging, setDragging] = useState(false)
  const wrap = useRef(null)
  useLayoutEffect(() => { const p = wrap.current?.parentElement; if (p) { p.style.setProperty('--pro-chat', `${cw}px`); p.classList.toggle('swap', big && swap) } }, [cw, big, swap])
  const drag = (e) => {
    e.preventDefault()
    const x0 = e.clientX, w0 = big ? cw : w
    const room = wrap.current?.parentElement?.clientWidth || window.innerWidth
    let last = w0
    document.documentElement.classList.add('prj-dragging')
    const move = (ev) => {
      if (big) { last = Math.max(320, Math.min(room - 460, w0 + (swap ? -1 : 1) * (ev.clientX - x0))); setCw(last) } else { last = Math.max(260, Math.min(prjMax(), w0 + (x0 - ev.clientX))); setW(last) }
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.documentElement.classList.remove('prj-dragging'); lsPut(big ? 'roarme-pro-chat' : 'roarme-pro-w', last) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const reset = () => { if (big) { setCw(CHAT_W); lsPut('roarme-pro-chat', CHAT_W) } else { setW(PRJ_W); lsPut('roarme-pro-w', PRJ_W) } }
  const narrow = useNarrow()
  const [side, setSide] = useState('chat')
  // a slide sideways moves about (Alex, 22 Nov): on the chat, a slide to the left that starts off a message opens the
  // project (on a message it is the reply); on the project, left and right go through its tabs, and right on the first
  // one goes back to the chat
  const anchor = useRef(null)
  const sideRef = useRef(side)
  sideRef.current = side
  useEffect(() => {
    const host = anchor.current?.parentElement
    if (!narrow || !host) return undefined
    let s = null
    const start = (e) => {
      const t = e.target
      s = e.touches.length === 1 && !t.closest?.('input, textarea, select, canvas, .prw-tabs, .prw-sw2, .prw-wave, .prs-cols, .prw-strip, .prw-hero-tools, .prs2, .map, [id^="m-"], .compose, .composer') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null
    }
    const end = (e) => {
      if (!s) return
      const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y
      const ok = Date.now() - s.t < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6
      s = null
      if (!ok) return
      if (sideRef.current === 'chat') { if (dx < 0 && !e.target.closest?.('.chan-swipe')) { haptic(8); setSide('proj') } return }
      haptic(8)
      window.dispatchEvent(new CustomEvent('roarme-pro-swipe', { detail: { dir: dx < 0 ? 1 : -1, room: props.room.room_id } }))
    }
    host.addEventListener('touchstart', start, { passive: true })
    host.addEventListener('touchend', end)
    const back = (e) => { if (e.detail?.room === props.room.room_id) setSide('chat') }
    const open = (e) => { if (e.detail?.room === props.room.room_id) setSide('proj') }
    window.addEventListener('roarme-pro-chat', back)
    window.addEventListener('roarme-pro-open', open) // the gold button in the chat's head
    return () => { host.removeEventListener('touchstart', start); host.removeEventListener('touchend', end); window.removeEventListener('roarme-pro-chat', back); window.removeEventListener('roarme-pro-open', open) }
  }, [narrow, props.room.room_id])
  if (narrow) {
    // two pages: the chat as it is, and the project over it; a Chat | Project switch under the chat's head
    // the head of the project's page is the chat's own joined capsule: the group's name (back to the chat) and Project, lit
    // the project's page heads with the same switch as the chat: the project's name (back to the chat) | Project (Alex, 22 Nov)
    const projName = String((props.project?.fields || []).find((f) => f.k === 'Title')?.v || '').trim() || props.title || 'Chat'
    const sw = <span className="prw-sw2 to-proj" role="tablist"><button type="button" onClick={() => setSide('chat')}><span className="head-sw-name">{projName}</span></button><button type="button" className="on"><span className="prw-gold">Project</span></button></span>
    return (
      <>
        <span ref={anchor} hidden />
        {side === 'proj' && (
          <div className="prw-phone">
            {/* the same row as the chat's head: Back, the switch, and (laid at the right) the gear, at the same places and heights */}
            <div className="prw-phone-top"><button type="button" className="round prw-pback" onClick={() => setSide('chat')} aria-label="Back to the chat" title="Back to the chat">{BACK_I}</button>{sw}</div>
            {big ? <Work {...props} phone /> : <aside className="prj prw-phone-small"><ProInner {...props} /></aside>}
          </div>
        )}
      </>
    )
  }
  return (
    <div ref={wrap} className={`prj-wrap${big ? ' big' : ''}${dragging ? ' dropping' : ''}`} style={big ? undefined : { width: Math.min(w, prjMax()) }}
      onDragOver={(e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); setDragging(true) } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); const files = [...(e.dataTransfer?.files || [])]; if (files.length) window.dispatchEvent(new CustomEvent('roarme-drop', { detail: { room: props.room.room_id, files } })) }}>
      {dragging && <span className="prw-drop"><b>Drop to send to the chat</b></span>}
      <span className="prj-grip" onPointerDown={drag} onDoubleClick={reset} title={big ? 'Drag to make the chat wider or narrower, double-click to reset' : 'Drag to widen or narrow, double-click to reset'} />
      {props.profile ? <div className="prw-pf"><button type="button" className="round prw-swap prw-swap-float" onClick={flipSides} title="Swap the chat and this side" aria-label="Swap sides">{SWAP_I}</button>{props.profile}</div> : big ? <Work {...props} onSwap={flipSides} /> : <aside className="prj"><ProInner {...props} /></aside>}
    </div>
  )
}
