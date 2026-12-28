import { useEffect, useMemo, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { pickPhoto } from './photoPick.jsx'
import { GroupPic } from './groupPic.jsx'
import { goldName, leaveWords } from './chatCommon.jsx'
import { usePaws } from './mePro.js'
import { tmlWord } from './tml.jsx'
import { batteryText } from './battery.js'
import { errText, fold, fileLink, thumbOf, fmtBytes, lastSeenText, nameOf, statusOf, supabase, timeOf, picLink } from './lib.js'
import { Veil, blurRooms } from './blurMedia.jsx'
import { getLink } from './saveFile.js'
import { Avatar, calm, CropModal, I, Modal, OnTop, svg, useSeen, useTabSwipe } from './ui.jsx'
import { AudioNote, MediaViewer, MusicTile, isAudioFile } from './extras.jsx'
import { SOUNDS, chime, setPrefs, usePrefs } from './prefs.js'
import { CopyLink } from './transfer.jsx'
import { locale } from './i18n.js'
import { ContactEdit } from './contactCard.jsx'
import { useNameMarks } from './fancy.jsx'
import { startGroupCall } from './groupcall.jsx'
import { HubMemberBox } from './hub.jsx'
import { GroupEndBox } from './groupEnd.jsx'
import { openLinkWin } from './groupLink.jsx'
import { ContactQr, QR_I } from './contactQr.jsx'
import { FULL } from './fullIcons.jsx'
import { featOn } from './appConf.js'

const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi
const monthOf = (iso) => new Date(iso).toLocaleDateString(locale(), { month: 'long', year: 'numeric' }).toUpperCase()
const isVideo = (m) => /^video\//.test(m.file?.type || '')
const isGif = (m) => /gif/.test(m.file?.type || '')
const isAudio = (m) => m.kind === 'file' && isAudioFile(m.file)

/* A chat's card, as in Telegram (Alex, 16 Oct): the big picture, the name, last seen, Message · Call ·
   Video · More, what we know about the person, and everything shared in the chat by kind. */
// a group member's admin button (Alex, 15 Nov: "round icons"): a shield with a star; lit while they are an admin
// earlier messages: a clock with the hands turned back
const CLOCK_I = svg(FULL.clock, 18)
const EYE_OFF_I = svg(FULL.eyeOff, 16)
const ADMIN_I = svg(FULL.shieldStar, 18)
// the Mute menu's signs (Alex, 15 Nov, from Telegram's): a bell with a z, a speaker crossed or sounding, two sliders
const MUTE_FOR_I = svg(FULL.bellFor, 22)
const SOUND_OFF_I = svg(FULL.soundOff, 22)
const SOUND_ON_I = svg(FULL.soundOn, 22)
const CUSTOM_I = svg(FULL.sliders, 22)

const BAN_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">{FULL.ban}</svg>
export default function Profile({ room, me, people, title, other, rooms, titleOf, toast, onClose, onChanged, onLeft, onMessage, onOpenRoom, loadPeople, blocked, onBlocks, onCall, onShareContact, inline = false }) {
  const group = room.kind === 'group'
  const admin = room.role === 'admin'
  // Import from Telegram needs a computer (the export folder is made by Telegram Desktop); in a group, an admin
  const canImport = (!group || admin) && typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches && window.innerWidth > 760
  const canName = group && admin
  const paws = usePaws()
  const [items, setItems] = useState(null)
  const [links, setLinks] = useState([])
  const [tab, setTab] = useState(group ? 'members' : 'media')
  const [more, setMore] = useState(false)
  const bodyRef = useRef(null)
  // Telegram's way (Alex, 15 Nov): scrolled down to the tabs, the big head folds into a small bar on top (the name, how
  // many of this tab, search) and the tabs stay under it, so the list fills the screen
  const pfRef = useRef(null)
  const tabsRef = useRef(null)
  const [docked, setDocked] = useState(false)
  useEffect(() => {
    const pf = pfRef.current
    let sc = pf?.parentElement
    while (sc && sc !== document.body && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement
    if (!sc || !tabsRef.current) return
    const check = () => { const t = tabsRef.current; if (t) setDocked(t.getBoundingClientRect().top - sc.getBoundingClientRect().top <= (pf.querySelector('.pf-dock')?.offsetHeight || 64) + 2) }
    check()
    sc.addEventListener('scroll', check, { passive: true })
    return () => sc.removeEventListener('scroll', check)
  }, [])
  const [autoOpen, setAutoOpen] = useState(false)
  const prefs = usePrefs()
  const [blurOpen, setBlurOpen] = useState(false)
  const BLUR = [['', 'As in Settings'], ['on', 'On'], ['off', 'Off']]
  const blurIs = prefs.blurRooms?.[room.room_id] || ''
  const AUTO = [[null, 'Off'], [24, 'After 1 day'], [168, 'After 1 week'], [720, 'After 1 month']]
  // the chat does these itself (Chat.jsx listens for roarme-roomact): the profile closes and hands them over
  const toChat = (what, arg) => { setMore(false); onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent('roarme-roomact', { detail: { what, arg, fromProfile: true } })), 80) }
  const shareContact = async () => {
    setMore(false)
    // as on the contact's card (Alex, 6 Dec): first Share with inside RoarMe, the phone's share sheet from its top right
    if (onShareContact) { onShareContact(other); return }
    const text = `${title} is on RoarMe: @${other.username}`
    try { if (navigator.share) { await navigator.share({ text }); return } } catch { return }
    try { await navigator.clipboard.writeText(`@${other.username}`); toast('Username copied') } catch { /* nothing to do */ }
  }
  const [viewer, setViewer] = useState(null)
  const [name, setName] = useState(room.title)
  const marks = useNameMarks(name, setName)
  const [adding, setAdding] = useState(false)
  // the Mute button's menu (Alex, 15 Nov, from Telegram's): for a while, quiet, this chat's own sound, for ever
  const [muteOpen, setMuteOpen] = useState(false)
  const [soundsOpen, setSoundsOpen] = useState(false) // More > Notifications and Sounds: this chat's sound on / off and its tone
  const [vcOpen, setVcOpen] = useState(false) // a group's Video Chat: start one now, or schedule one
  const [muteSub, setMuteSub] = useState('')
  const [own, setOwn] = useState({})
  useEffect(() => {
    supabase.from('roar_members').select('*').eq('room_id', room.room_id).eq('user_id', me.id).maybeSingle().then(({ data }) => setOwn(data || {}))
  }, [room.room_id, room.muted, me.id])
  const closeMute = () => { setMuteOpen(false); setMuteSub('') }
  const muteFor = (hours, off = false) => { closeMute(); window.dispatchEvent(new CustomEvent('roarme-mute', { detail: { room_id: room.room_id, hours, off } })); setTimeout(onChanged, 400) }
  const setOwnPref = async (patch, done) => {
    const { error } = await supabase.from('roar_members').update(patch).eq('room_id', room.room_id).eq('user_id', me.id)
    if (error) { setErr(/column/i.test(error.message || '') ? 'This needs one more step on the server (supabase/mute-more.sql).' : errText(error)); return }
    setOwn((o) => ({ ...o, ...patch })); onChanged(); toast(done)
  }
  const mutedTill = room.muted && own.muted_until && new Date(own.muted_until) > new Date() ? new Date(own.muted_until) : null
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  const [err, setErr] = useState('')
  const [busyPic, setBusyPic] = useState(false)
  const [editing, setEditing] = useState(false) // my name and note for them
  const [qrOpen, setQrOpen] = useState(false) // their QR code over the whole screen
  const picRef = useRef(null)

  // a new picture: the group's (anyone in it), or my own one for a friend who has none (only I see it)
  const [cropFile, setCropFile] = useState(null) // the picture being adjusted before it is saved
  const [aiPic, setAiPic] = useState(false) // Create with AI, a group's only
  const askPic = (e) => pickPhoto(picRef, group ? { ai: () => setAiPic(true), at: e.currentTarget } : {})
  const pickPic = async (file) => {
    setCropFile(null)
    if (!file) return
    setBusyPic(true); setErr('')
    try {
      const path = `${me.id}/${group ? `group-${room.room_id}` : `contact-${other.id}`}-${Date.now()}.jpg`
      const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl
      const { error } = group
        ? await supabase.rpc('roar_set_group_photo', { r: room.room_id, url })
        : await supabase.from('roar_contacts').upsert({ owner: me.id, person: other.id, photo_url: url, updated_at: new Date().toISOString() })
      if (error) throw error
      if (group) onChanged(); else loadPeople([other.id])
      toast(group ? 'Group photo changed' : 'Photo set, only you see it')
    } catch (e) { setErr(errText(e)) }
    setBusyPic(false)
  }
  const dropMyPhoto = async () => {
    setMore(false)
    const { error } = await supabase.from('roar_contacts').update({ photo_url: '' }).eq('owner', me.id).eq('person', other.id)
    if (error) setErr(errText(error)); else { loadPeople([other.id]); toast('Your photo for them is gone') }
  }
  const canPic = group || !!other // my own photo for someone, over theirs too: only I see it
  const dropGroupPhoto = async () => {
    setMore(false)
    if (!(await sure('Remove the group photo?'))) return
    const { error } = await supabase.rpc('roar_set_group_photo', { r: room.room_id, url: '' })
    if (error) setErr(errText(error)); else { onChanged(); toast('Group photo removed') }
  }
  const block = async () => {
    setMore(false)
    if (blocked) {
      const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', other.id)
      if (error) setErr(errText(error)); else { onBlocks(); toast(`${nameOf(other)} unblocked`) }
      return
    }
    if (!(await sure(`Block ${nameOf(other)}? They will not be able to message or call you, or add you to groups.`))) return
    const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: other.id })
    if (error) setErr(errText(error)); else { onBlocks(); toast(`${nameOf(other)} blocked`) }
  }
  const deleteGroup = async () => {
    setMore(false)
    if (!(await sure(`Delete ${title} for everyone, with all its messages?`))) return
    const { error } = await supabase.rpc('roar_delete_group', { r: room.room_id })
    if (error) setErr(errText(error)); else { toast('Group deleted'); onLeft() }
  }
  // who is an admin (Alex, 18 Oct): an admin makes others admins or takes it back (supabase/admins.sql)
  const [roles, setRoles] = useState({})
  // the three chats of a PROjects group: an admin chooses who sees which (supabase/project-channels.sql, Alex 22 Nov)
  const [chans, setChans] = useState({})
  // who sees the group's earlier messages (Alex, 23 Nov; supabase/history.sql): null history_from = sees them
  const [hist, setHist] = useState({})
  const [showOld, setShowOld] = useState(true)
  const flipHist = async (p) => {
    const sees = !!hist[p.id]
    setHist((h) => ({ ...h, [p.id]: !sees }))
    const { error } = await supabase.rpc('roar_set_history', { r: room.room_id, u: p.id, sees: !sees })
    if (error) { setErr(errText(error)); loadRoles() } else toast(!sees ? `${nameOf(p)} sees earlier messages` : `${nameOf(p)} sees only messages from when they joined`)
  }
  const flipChan = async (p, k) => {
    const had = chans[p.id] || ['prod']
    const next = had.includes(k) ? had.filter((x) => x !== k) : [...had, k]
    setChans((c) => ({ ...c, [p.id]: next }))
    const { error } = await supabase.rpc('roar_set_channels', { r: room.room_id, u: p.id, chans: next })
    if (error) { setErr(errText(error)); loadRoles() }
  }
  const loadRoles = async () => {
    if (!group) return
    const { data } = await supabase.from('roar_members').select('*').eq('room_id', room.room_id)
    setRoles(Object.fromEntries((data || []).map((x) => [x.user_id, x.role])))
    setChans(Object.fromEntries((data || []).map((x) => [x.user_id, x.channels || ['prod']])))
    setHist(Object.fromEntries((data || []).map((x) => [x.user_id, !x.history_from])))
  }
  useEffect(() => { loadRoles() }, [room.room_id, (room.members || []).length]) // eslint-disable-line react-hooks/exhaustive-deps
  const setAdmin = async (p, on) => {
    const { error } = await supabase.rpc('roar_set_admin', { r: room.room_id, person: p.id, admin: on })
    if (error) { setErr(errText(error)); return }
    loadRoles()
    if (p.id === me.id) onChanged()
    toast(on ? `${nameOf(p)} is now an admin` : p.id === me.id ? 'You are no longer an admin' : `${nameOf(p)} is no longer an admin`)
  }
  const removeMember = async (p) => {
    if (!(await sure(`Remove ${nameOf(p)} from ${title}?`))) return
    const { error } = await supabase.rpc('roar_remove_member', { r: room.room_id, person: p.id })
    if (error) setErr(errText(error)); else { onChanged(); toast(`${nameOf(p)} removed`) }
  }

  useEffect(() => {
    let alive = true
    const tries = { n: 0 }
    const run = () => Promise.all([
      supabase.from('roar_messages').select('id, user_id, kind, file, created_at').eq('room_id', room.room_id).in('kind', ['image', 'file', 'voice']).is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
      supabase.from('roar_messages').select('id, user_id, body, created_at').not('body', 'like', 'GIF https://static%klipy.com/%').eq('room_id', room.room_id).ilike('body', '%http%').is('deleted_at', null).order('created_at', { ascending: false }).limit(300),
    ]).then(([a, b]) => {
      if (!alive) return
      // a load cut by the network (the phone locked meanwhile) is tried again quietly, never shown as an error
      if (a.error && /Load failed|Failed to fetch|NetworkError/i.test(a.error.message || '') && tries.n++ < 3) { setTimeout(() => { if (alive) run() }, 1500); return }
      if (a.error) setErr(errText(a.error))
      setItems(a.data || [])
      setLinks((b.data || []).flatMap((m) => (m.body.match(URL_RE) || []).map((url, i) => ({ id: `${m.id}-${i}`, url, at: m.created_at, by: m.user_id }))))
    })
    run()
    return () => { alive = false }
  }, [room.room_id])

  const sets = useMemo(() => {
    // RoarTransfer files have their own tab (Alex, 17 Oct: "Files" became "Transfers"); other files sit under them
    const all = items || []
    const isTr = (m) => m.file?.bucket === 'roar-transfers'
    const list = all.filter((m) => !isTr(m))
    return {
      transfers: all.filter(isTr),
      media: list.filter((m) => (m.kind === 'image' && !isGif(m)) || isVideo(m)),
      files: list.filter((m) => m.kind === 'file' && !isVideo(m) && !isAudio(m) && !isGif(m)),
      music: list.filter(isAudio),
      voice: list.filter((m) => m.kind === 'voice'),
      gifs: list.filter(isGif),
    }
  }, [items])
  const common = useMemo(() => (group || !other ? [] : rooms.filter((r) => r.kind === 'group' && (r.members || []).includes(other.id))), [rooms, group, other])

  // people to add to a group: the people I talk to come first, from the first letter (Alex, 22 Nov: "it should suggest
  // the people I have talked to, with the first letter"); with nothing typed, the ones I talked to last. The server's
  // search joins in from the second letter
  const known = useMemo(() => {
    const ids = []
    for (const r of [...(rooms || [])].sort((x, y) => String(y.last_message_at || '').localeCompare(String(x.last_message_at || '')))) {
      if (r.kind !== 'direct') continue
      const o = (r.members || []).find((id) => id !== me.id)
      if (o && !ids.includes(o)) ids.push(o)
    }
    return ids.map((id) => people[id]).filter((p) => p && p.username && p.username !== '…')
  }, [rooms, people, me.id])
  useEffect(() => {
    if (!adding) { setHits([]); return }
    const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '')
    const inRoom = (p) => !(room.members || []).includes(p.id)
    const f = fold(t)
    const local = known.filter(inRoom).filter((p) => !f || fold(nameOf(p)).split(/\s+/).some((w) => w.startsWith(f)) || fold(nameOf(p)).startsWith(f) || fold(p.username).startsWith(f)).slice(0, t ? 20 : 8)
    setHits(local)
    if (t.length < 2) return
    let alive = true
    const id = setTimeout(async () => {
      const { data } = await supabase.from('roar_people').select('id, username, display_name, avatar_url, last_seen').or(`username.ilike.${t.toLowerCase()}%,display_name.ilike.%${t}%`).neq('id', me.id).limit(20)
      if (alive) setHits([...local, ...(data || []).filter((p) => inRoom(p) && !local.some((x) => x.id === p.id))].slice(0, 20))
    }, 220)
    return () => { alive = false; clearTimeout(id) }
  }, [q, adding, me.id, room.members, known])

  /* Adding people on a phone: the keyboard lay over the names found (Alex, 24 Dec 2026). The field goes up to the head of
     the page, so they show between it and the keyboard, and Done brings the page back to where it stood. */
  const addRef = useRef(null)
  useEffect(() => {
    if (!adding || tab !== 'members' || !window.matchMedia('(max-width: 820px) and (pointer: coarse)').matches) return undefined
    const box = addRef.current
    let pane = box?.parentElement
    while (pane && !/auto|scroll/.test(window.getComputedStyle(pane).overflowY)) pane = pane.parentElement
    if (!pane) return undefined
    const was = pane.scrollTop
    let t = 0
    const up = () => {
      clearTimeout(t)
      t = setTimeout(() => pane.scrollTo({ top: pane.scrollTop + box.getBoundingClientRect().top - pane.getBoundingClientRect().top - (parseFloat(window.getComputedStyle(box).scrollMarginTop) || 0), behavior: calm() ? 'auto' : 'smooth' }), 30)
    }
    up()
    window.addEventListener('roarme-kb-move', up, { once: true }) // as the keyboard rises; later the page is theirs to scroll
    return () => { clearTimeout(t); window.removeEventListener('roarme-kb-move', up); pane.scrollTo({ top: was }) }
  }, [adding, tab])

  const setMine = async (patch, done) => {
    setMore(false)
    const { error } = await supabase.from('roar_members').update(patch).eq('room_id', room.room_id).eq('user_id', me.id)
    if (error) setErr(errText(error)); else { onChanged(); toast(done) }
  }
  const rename = async () => {
    if (!name.trim() || name.trim() === room.title) return
    const { error } = await supabase.from('roar_rooms').update({ title: name.trim() }).eq('id', room.room_id)
    if (error) setErr(errText(error)); else onChanged()
  }
  const add = async (p) => {
    const { error } = await supabase.rpc('roar_add_members', { r: room.room_id, people: [p.id] })
    if (!error && admin && !showOld) await supabase.rpc('roar_set_history', { r: room.room_id, u: p.id, sees: false })
    if (error) setErr(errText(error)); else { loadRoles(); loadPeople([p.id]); onChanged(); setHits((h) => h.filter((x) => x.id !== p.id)); toast(`${nameOf(p)} added`) }
  }
  // Add All Team (Alex, 26 Nov, supabase/hub-team.sql): a project group takes my Hub Members only when I ask
  const [team, setTeam] = useState(null)
  useEffect(() => {
    if (!admin || !room.project) return
    supabase.from('roar_hub_members').select('member').eq('owner', me.id).then(({ data }) => setTeam((data || []).map((x) => x.member)))
  }, [admin, room.project, me.id])
  const teamOut = (team || []).filter((u) => !(room.members || []).includes(u))
  const addTeam = async () => {
    const { data, error } = await supabase.rpc('roar_add_hub_team', { r: room.room_id })
    if (error) { setErr(errText(error)); return }
    loadRoles(); loadPeople(teamOut); onChanged(); toast(data ? `${data} added` : 'Everyone is in already')
  }
  const leave = async () => {
    setMore(false)
    if (!(await sure(await leaveWords(room, title, me.id, `Leave ${title}?`)))) return
    const { error } = await supabase.rpc('roar_leave', { r: room.room_id })
    if (error) setErr(errText(error)); else onLeft()
  }
  const openMedia = async (n) => {
    const list = sets.media
    const shown = await Promise.all(list.map(async (m) => ({ url: await fileLink(m.file), type: m.file?.type, name: m.file?.name, file: m.file })))
    setViewer({ items: shown, index: n })
  }
  const openFile = async (m) => { const u = await fileLink(m.file); if (u) window.open(u, '_blank', 'noopener') }
  const copy = async (s, what) => { try { await navigator.clipboard.writeText(s); toast(what) } catch { toast('Copy did not work here') } }

  const members = (room.members || []).map((id) => people[id] || { id, username: '…' })
  const tabs = [
    group && ['members', 'Members', members.length],
    ['media', 'Media', sets.media.length],
    ['transfers', 'Transfers', sets.transfers.length],
    ['files', 'Files', sets.files.length],
    ['links', 'Links', links.length],
    ['music', 'Music', sets.music.length],
    ['voice', 'Voice', sets.voice.length],
    !group && ['groups', 'Groups', common.length],
  ].filter(Boolean)
    // only the tabs with something in them (Alex, 15 Nov: "when there is no content, they should not show"); Members
    // always, and all of them while the chat's things are still loading
    .filter(([k, , n]) => k === 'members' || items === null || n > 0)

  const DOCK_WORDS = { members: ['member', 'members'], media: ['photo or video', 'photos and videos'], transfers: ['transfer', 'transfers'], files: ['file', 'files'], links: ['link', 'links'], music: ['music file', 'music files'], voice: ['voice message', 'voice messages'], gifs: ['GIF', 'GIFs'], groups: ['group in common', 'groups in common'] }
  const dockN = tabs.find(([k]) => k === tab)?.[2] || 0
  const dockSub = `${dockN.toLocaleString(locale())} ${(DOCK_WORDS[tab] || ['', ''])[dockN === 1 ? 0 : 1]}`

  // the media grid, one header per month
  const byMonth = useMemo(() => {
    const out = []
    sets.media.forEach((m, n) => {
      const k = monthOf(m.created_at)
      if (!out.length || out[out.length - 1].k !== k) out.push({ k, list: [] })
      out[out.length - 1].list.push({ m, n })
    })
    return out
  }, [sets.media])

  const row = (m, icon, label, sub, onClick) => (
    <button key={m.id} type="button" className="pf-row" onClick={onClick}>
      <span className="pf-row-ico">{icon}</span>
      <span className="pf-row-text"><b>{label}</b><small>{sub}</small></span>
    </button>
  )
  const when = (iso) => `${new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} · ${timeOf(iso)}`

  // the chosen tab was empty and is gone: the first that has something
  useEffect(() => { if (tabs.length && !tabs.some(([k]) => k === tab)) setTab(tabs[0][0]) }, [tabs.map(([k]) => k).join(), tab]) // eslint-disable-line react-hooks/exhaustive-deps
  useTabSwipe(bodyRef, tabs.map(([k]) => k), tab, setTab)
  return (
    <Modal title="" onClose={onClose} wide page inline={inline}>
      <div className={`pf${docked ? ' pf-docked' : ''}`} ref={pfRef}>
        <div className="pf-dock" aria-hidden={!docked}>
          <button type="button" className="round" onClick={onClose} aria-label="Back" tabIndex={docked ? 0 : -1}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path strokeWidth="2.4" d="M15 5l-7 7 7 7" /></svg></button>
          <span className="pf-dock-title"><b>{title}</b><small>{dockSub}</small></span>
          <button type="button" className="round" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('roarme-find', { detail: { fromProfile: true } })) }} aria-label="Search" tabIndex={docked ? 0 : -1}>{I.search}</button>
        </div>
        {/* Halo shows the head as Telegram's (Alex, 12 Nov): the picture large, the name over it, the buttons under it;
            elsewhere pf-head is display: contents and the hero, back and Edit are hidden */}
        <div className={`pf-head${(group ? room.avatar_url : other?.avatar_url) ? ' has-photo' : ''}`}>
        {(group ? room.avatar_url : other?.avatar_url) && <i className="pf-hero" aria-hidden="true" style={{ backgroundImage: `url("${(group ? room.avatar_url : other?.avatar_url)}")` }} />}
        <button type="button" className="pf-back" onClick={onClose} aria-label="Back"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path strokeWidth="2.4" d="M15 5l-7 7 7 7" /></svg></button>
        {(!group ? !!other : canPic) && <button type="button" className="pf-edit" onClick={(e) => (!group ? setEditing(true) : askPic(e))}>Edit</button>}
        <div className="pf-top">
          {canPic
            ? (
              <button type="button" className={`pf-pic${busyPic ? ' busy' : ''}`} onClick={askPic} title={group ? 'Change the group photo' : 'Set a photo for them, only you see it'}>
                <Avatar src={group ? room.avatar_url : other?.avatar_url} name={title} size={112} group={group} />
                <span className="pf-pic-cam">{I.camera}</span>
              </button>
            )
            : <Avatar src={group ? room.avatar_url : other?.avatar_url} name={title} size={112} group={group} />}
          <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
          {soundsOpen && (
            <Modal title="Notifications and Sounds" onClose={() => setSoundsOpen(false)}>
              {/* grouped as Telegram's (Alex, 15 Nov: "put Customize somewhere else, group them right"): the bell is only
                  for muting; whether this chat's notifications sound, and with which tone, live here */}
              <div className="ns">
                <p className="ns-sec">Sound</p>
                <div className="ns-box">
                  <button type="button" className="ns-row" onClick={() => own.silent && setOwnPref({ silent: false }, 'Sound on for this chat')}><span>With Sound</span>{!own.silent && <i>{I.check}</i>}</button>
                  <button type="button" className="ns-row" onClick={() => !own.silent && setOwnPref({ silent: true }, 'Notifications come quietly')}><span>Without Sound</span>{own.silent && <i>{I.check}</i>}</button>
                </div>
                <p className="ns-note">Without sound, notifications from this chat still come, quietly.</p>
                <p className="ns-sec">Tone</p>
                <div className={`ns-box${own.silent ? ' off' : ''}`}>
                  {[['', 'Default'], ...SOUNDS.map(([k, l]) => [k, l])].map(([k, l]) => (
                    <button key={k || 'def'} type="button" className="ns-row" disabled={!!own.silent} onClick={() => { if (k) chime(k); setOwnPref({ sound: k || null }, k ? `${l} for this chat` : 'Default sound for this chat') }}><span>{l}</span>{(own.sound || '') === k && <i>{I.check}</i>}</button>
                  ))}
                </div>
                <p className="ns-note">Default is the sound chosen in Settings, Notifications and Sounds.</p>
              </div>
            </Modal>
          )}
          {cropFile && <CropModal file={cropFile} title={group ? 'Group photo' : `Your photo for ${title}`} onDone={pickPic} onClose={() => setCropFile(null)} />}
          {aiPic && group && <GroupPic title={title} onDone={(f) => { setAiPic(false); pickPic(f) }} onClose={() => setAiPic(false)} />}
          {editing && other && <ContactEdit me={me} other={other} blocked={blocked} onBlock={() => { setEditing(false); block() }} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); loadPeople([other.id]); toast('Saved, only you see it') }} onPhoto={() => { setEditing(false); pickPhoto(picRef) }} onDropPhoto={dropMyPhoto} />}
          {canName
            ? <span className="name-row pf-name-row"><input {...marks.inputProps} className="pf-name-edit" value={name} onChange={(e) => setName(e.target.value)} onBlur={(e) => { marks.inputProps.onBlur(e); rename() }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} title="Rename the group" />{marks.bar}</span>
            : <h2 className="pf-name">{goldName(!group && paws.includes(other?.id), title)}</h2>}
          <p className="pf-sub">{group ? `${members.length} members` : [statusOf(other), lastSeenText(other), batteryText(other)].filter(Boolean).join(' · ') || ' '}</p>
          {!group && other?.nickname && <p className="pf-sub pf-real">{`Their name: ${other.real_name || `@${other.username}`}`}</p>}
        </div>

        <div className="pf-acts">
          <button type="button" className="pf-a-msg" onClick={onMessage}>{I.chats}<span>Message</span></button>
          {featOn('calls') && <button type="button" onClick={() => (group ? (onClose(), startGroupCall(room.room_id, false)) : onCall ? onCall(false) : toast('Calls are for chats between two people'))}>{I.phone}<span>Call</span></button>}
          {featOn('calls') && <button type="button" className={vcOpen ? 'on' : ''} onClick={() => (group ? setVcOpen((v) => !v) : onCall ? onCall(true) : toast('Calls are for chats between two people'))} aria-haspopup={group ? 'menu' : undefined}>{I.video}<span>Video</span></button>}
          {group && vcOpen && (
            <>
              <button type="button" className="scrim" aria-label="Close" onClick={() => setVcOpen(false)} />
              <div className="menu pf-mute-menu" role="menu">
                <button type="button" onClick={() => { setVcOpen(false); onClose(); startGroupCall(room.room_id, true) }}>{I.video}<span>Start Video Chat</span></button>
                <button type="button" onClick={() => { setVcOpen(false); toChat('schedule') }}>{I.timer}<span>Schedule Video Chat</span></button>
              </div>
            </>
          )}
          {/* muted, it shows so (Alex, 14 Nov: "a little red, and not the same sign"): the bell crossed out on a red tint, Muted */}
          <>
            <button type="button" className={`pf-a-mute${room.muted ? ' on' : ''}`} onClick={() => { setMuteSub(''); setMuteOpen((v) => !v) }} aria-pressed={!!room.muted} aria-haspopup="menu" title={room.muted ? 'Muted' : 'Mute'}>{room.muted ? I.bellOff : I.bell}<span>{room.muted ? 'Muted' : 'Mute'}</span></button>
            {muteOpen && (
              <>
                <button type="button" className="scrim" aria-label="Close" onClick={closeMute} />
                <div className="menu pf-mute-menu" role="menu">
                  {room.muted && <button type="button" onClick={() => muteFor(0, true)}>{I.bell}<span>Unmute<small className="pf-m-note">{mutedTill ? `Muted until ${mutedTill.toLocaleString(locale(), { weekday: mutedTill - Date.now() > 864e5 ? 'short' : undefined, hour: '2-digit', minute: '2-digit' })}` : 'Muted forever'}</small></span></button>}
                  <button type="button" onClick={() => setMuteSub((v) => (v === 'for' ? '' : 'for'))}>{MUTE_FOR_I}<span>Mute for…</span><i className="pf-m-arrow">{I.right}</i></button>
                  {muteSub === 'for' && [[1, 'For 1 hour'], [8, 'For 8 hours'], [24, 'For 1 day'], [168, 'For 7 days']].map(([h, l]) => <button key={h} type="button" className="pf-m-sub" onClick={() => muteFor(h)}><span>{l}</span></button>)}
                  {!room.muted && <button type="button" className="danger" onClick={() => muteFor(0)}>{I.bellOff}<span>Mute Forever</span></button>}
                </div>
              </>
            )}
          </>
          <button type="button" className="pf-a-find" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('roarme-find', { detail: { fromProfile: true } })) }}>{I.search}<span>Search</span></button>
          <span className="pf-more">
            <button type="button" className={more ? 'on' : ''} onClick={() => setMore((v) => !v)}>{I.more}<span>More</span></button>
            {more && (
              <>
                <button type="button" className="scrim" aria-label="Close" onClick={() => setMore(false)} />
                <div className="menu pf-menu">
                  {/* what can be done with the chat (Alex, 12 Nov, after Telegram's): nothing here repeats Edit (the name,
                      the note and the photo are there) or the buttons beside it (mute, search) */}
                  {/* grouped (Alex, 15 Nov: "group them right"): this chat's own settings · people and calls · keep or
                      archive · what removes, in red, last */}
                  <button type="button" onClick={() => { setMore(false); setSoundsOpen(true) }}>{CUSTOM_I}<span>Notifications and Sounds</span></button>
                  <button type="button" onClick={() => toChat('wallpaper')}>{I.brush}<span>Change Wallpaper</span></button>
                  <button type="button" onClick={() => setAutoOpen((v) => !v)}>{I.timer}<span>Auto-Delete Messages</span><small className="pf-m-val">{AUTO.find(([h]) => h === (room.auto_delete_hours || null))?.[1] || 'Off'}</small></button>
                  {autoOpen && AUTO.map(([h, l]) => <button key={l} type="button" className="pf-m-sub" onClick={() => toChat('auto', h)}><span>{l}</span>{(room.auto_delete_hours || null) === h && <i>{I.check}</i>}</button>)}
                  {/* this chat's photos and videos blurred until tapped, whatever Settings says (blurMedia.jsx) */}
                  <button type="button" onClick={() => setBlurOpen((v) => !v)}>{EYE_OFF_I}<span>Blur Media</span><small className="pf-m-val">{(blurIs || (prefs.blurMedia ? 'on' : 'off')) === 'on' ? 'On' : 'Off'}</small></button>
                  {blurOpen && BLUR.map(([k, l]) => <button key={l} type="button" className="pf-m-sub" onClick={() => setPrefs(blurRooms(prefs, room.room_id, k))}><span>{l}</span>{blurIs === k && <i>{I.check}</i>}</button>)}
                  {group && room.avatar_url && <button type="button" onClick={dropGroupPhoto}>{I.x}<span>Remove Group Photo</span></button>}
                  <hr />
                  {!group && other && <button type="button" onClick={shareContact}>{I.forward}<span>Share Contact</span></button>}
                  {!group && other && <button type="button" onClick={() => toChat('group')}>{I.people}<span>Create Group</span></button>}
                  {!group && <button type="button" onClick={() => toChat('schedule')}>{I.timer}<span>Schedule Call</span></button>}
                  {group && !me.guest && <button type="button" onClick={() => { setMore(false); setTab('members'); setAdding(true) }}>{I.people}<span>Add People</span></button>}
                  {group && <button type="button" onClick={() => toChat('roles')}>{I.people}<span>Roles for @mentions</span></button>}
                  <hr />
                  <button type="button" onClick={() => toChat('export')}>{I.file}<span>Export Chat History</span></button>
                  {canImport && <button type="button" onClick={() => toChat('import')}>{I.file}<span>Import from Telegram</span></button>}
                  <button type="button" onClick={() => setMine({ archived: !room.archived }, room.archived ? 'Unarchived' : 'Archived')}>{I.archive}<span>{room.archived ? 'Unarchive' : 'Archive'}</span></button>
                  <hr />
                  {/* Block User above the chat's own deletes (Alex, 19 Nov) */}
                  {!group && other && <button type="button" className="danger" onClick={block}>{BAN_I}<span>{blocked ? 'Unblock User' : 'Block User'}</span></button>}
                  <button type="button" className="danger" onClick={() => toChat('clear')}>{I.clear}<span>Clear Chat History</span></button>
                  {group && <button type="button" className="danger" onClick={leave}>{I.trash}<span>Leave Group</span></button>}
                  {group && admin && <button type="button" className="danger" onClick={deleteGroup}>{I.trash}<span>Delete Group</span></button>}
                  {!group && <button type="button" className="danger" onClick={() => toChat('delete')}>{I.trash}<span>Delete Chat</span></button>}
                </div>
              </>
            )}
          </span>
        </div>
        </div>

        {!group && other && (
          <div className="pf-card">
            <div className="pf-qrwrap">
              <button type="button" className="pf-field" onClick={() => copy(`@${other.username}`, 'Username copied')} title="Copy">
                <small>username</small><span>@{other.username}</span><i>{I.copy}</i>
              </button>
              <button type="button" className="pf-qr" onClick={() => setQrOpen(true)} aria-label="QR Code" title="QR Code">{QR_I}</button>
            </div>
            {qrOpen && <ContactQr username={other.username} toast={toast} onClose={() => setQrOpen(false)} />}
            {other.bio && <div className="pf-field"><small>about</small><span>{other.bio}</span></div>}
            {other.my_note && <button type="button" className="pf-field" onClick={() => setEditing(true)} title="Edit"><small>your note · only you see it</small><span className="pf-note">{other.my_note}</span><i>{I.edit}</i></button>}
          </div>
        )}
        {/* Hub Member and its category on the person's own page too (Alex, 22 Nov), for whoever linked a Production Hub */}
        {!group && other && <HubMemberBox me={me} personId={other.id} toast={toast} />}
        {group && <GroupEndBox roomId={room.room_id} admin={admin} />}
        {err && <p className="auth-err">{err}</p>}

        <nav className={`pf-tabs${adding && tab === 'members' ? ' pfa-tabs' : ''}`} ref={tabsRef}>
          {tabs.map(([k, l, n]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}{n > 0 && <small>{n}</small>}</button>)}
        </nav>

        {/* a slide left or right goes to the next tab; on the first one a slide to the right closes the profile */}
        <div className="pf-body" ref={bodyRef} data-tabs-swipe={tabs.findIndex(([k]) => k === tab) > 0 ? 'mid' : 'first'}>
          {items === null && tab !== 'members' && tab !== 'groups' && <p className="muted pf-empty">Loading…</p>}

          {tab === 'members' && (
            <div className={`people${adding ? ' pfa-on' : ''}`}>
              {(adding
                ? <label className="search" ref={addRef}>{I.search}<input autoFocus type="search" name="roar-add-people" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add people by name" /><button type="button" className="link" onClick={() => { setAdding(false); setQ('') }}>Done</button></label>
                : !me.guest && <button type="button" className="pf-row" onClick={() => setAdding(true)}><span className="pf-row-ico add">{I.plus}</span><span className="pf-row-text"><b>Add people</b></span></button>)}
              {!adding && admin && !room.project && <button type="button" className="pf-row" onClick={() => openLinkWin(room.room_id)}><span className="pf-row-ico add">{I.link}</span><span className="pf-row-text"><b>Invite Link</b><small>Whoever has it joins with just a name</small></span></button>}
              {!adding && admin && room.project && teamOut.length > 0 && <button type="button" className="pf-row" onClick={addTeam}><span className="pf-row-ico add">{I.plus}</span><span className="pf-row-text"><b>Add All Team</b><small>{teamOut.length} of your Hub Members, each in their chats</small></span></button>}
              {adding && admin && (
                <label className="pf-row pf-hist-opt">
                  <span className="pf-row-ico">{CLOCK_I}</span>
                  <span className="pf-row-text"><b>Show Earlier Messages</b><small>{showOld ? 'New people see the whole chat' : 'New people see only what comes after they join'}</small></span>
                  <span className="switch"><input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} /><span /></span>
                </label>
              )}
              {hits.map((p) => (
                <button key={p.id} type="button" className="pf-row" onClick={() => add(p)}>
                  <Avatar src={p.avatar_url} name={nameOf(p)} size={40} />
                  <span className="pf-row-text"><b>{nameOf(p)}</b><small>@{p.username}</small></span>
                  <span className="pf-tag">Add</span>
                </button>
              ))}
              {members.map((p) => (
                <div key={p.id} className="pf-row">
                  <Avatar src={p.avatar_url} name={nameOf(p)} size={40} />
                  <span className="pf-row-text"><b>{p.id === me.id ? 'You' : nameOf(p)}{roles[p.id] === 'admin' && <span className="pf-tag pf-admin">Admin</span>}{p.guest && <span className="pf-tag pf-admin">Guest</span>}</b><small>{p.guest ? lastSeenText(p) : p.username !== '…' ? `@${p.username} · ${lastSeenText(p)}` : ''}</small></span>
                  {admin && (roles[p.id] === 'admin'
                    ? (p.id !== me.id || Object.values(roles).filter((x) => x === 'admin').length > 1) && <button type="button" className="round on pf-row-adm" onClick={() => setAdmin(p, false)} aria-label={p.id === me.id ? 'Step Down' : 'Remove Admin'} title={p.id === me.id ? 'Step down as admin' : 'Remove as admin'}>{ADMIN_I}</button>
                    : !p.guest && <button type="button" className="round pf-row-adm" onClick={() => setAdmin(p, true)} aria-label="Make Admin" title="Make admin">{ADMIN_I}</button>)}
                  {admin && room.project && roles[p.id] !== 'admin' && (
                    <span className="pf-chans" role="group" aria-label="Which chats they see">
                      {[['pre', 'Pre'], ['prod', 'Prod'], ['post', 'Post']].map(([k, l]) => <button key={k} type="button" className={(chans[p.id] || ['prod']).includes(k) ? 'on' : ''} aria-pressed={(chans[p.id] || ['prod']).includes(k)} onClick={() => flipChan(p, k)} title={`${{ pre: 'Pre Production', prod: 'Production', post: 'Post Production' }[k]} chat`}>{l}</button>)}
                    </span>
                  )}
                  {admin && p.id !== me.id && roles[p.id] !== 'admin' && <button type="button" className={`round pf-row-adm pf-row-hist${hist[p.id] === false ? ' off' : ''}`} onClick={() => flipHist(p)} aria-pressed={hist[p.id] !== false} aria-label={hist[p.id] === false ? 'Show earlier messages' : 'Hide earlier messages'} title={hist[p.id] === false ? 'Sees only messages from when they joined. Tap to show earlier messages' : 'Sees earlier messages. Tap to hide them'}>{CLOCK_I}</button>}
                  {admin && p.id !== me.id && <button type="button" className="round danger pf-row-del" onClick={() => removeMember(p)} aria-label={`Remove ${nameOf(p)}`} title="Remove from the group">{I.trash}</button>}
                </div>
              ))}
            </div>
          )}

          {tab === 'media' && items && (sets.media.length ? byMonth.map((g) => (
            <div key={g.k}>
              <div className="pf-month">{g.k}</div>
              <div className="pf-grid">{g.list.map(({ m, n }) => <Thumb key={m.id} m={m} onClick={() => openMedia(n)} />)}</div>
            </div>
          )) : <p className="muted pf-empty">No photos or videos yet.</p>)}

          {tab === 'transfers' && items && (sets.transfers.length ? (
            <>
              {sets.transfers.map((m) => {
                const left = new Date(m.file?.expires || 0).getTime() - Date.now()
                const gone = left <= 0
                const short = gone ? 'Expired' : left > 864e5 ? `${Math.ceil(left / 864e5)} days left` : left > 36e5 ? `${Math.ceil(left / 36e5)} h left` : 'Last hour'
                const ext = ((m.file?.name || '').match(/\.(\w{1,5})$/) || [])[1]?.toUpperCase()
                return (
                  <div key={m.id} className={`pf-tr${gone ? ' gone' : left < 864e5 ? ' soon' : ''}`}>
                    <button type="button" className="pf-row" disabled={gone} onClick={async () => { const u = await fileLink(m.file, m.file?.name || 'file'); getLink(u, '_blank') }}>
                      <span className="pf-row-ico pf-tr-ico">{I.transfer}</span>
                      <span className="pf-row-text"><b>{fmtBytes(m.file?.size)}{ext ? ` · ${ext}` : ''}</b><small>{when(m.created_at)}</small></span>
                      <span className="pf-tr-left">{I.timer}<span>{short}</span></span>
                    </button>
                    {!gone && <CopyLink file={m.file} round />}
                  </div>
                )
              })}
            </>
          ) : <p className="muted pf-empty">No transfers yet.</p>)}
          {tab === 'files' && items && (sets.files.length ? sets.files.map((m) => row(m, I.file, m.file?.name, `${fmtBytes(m.file?.size)} · ${when(m.created_at)}`, () => openFile(m))) : <p className="muted pf-empty">No files yet.</p>)}

          {tab === 'links' && items && (links.length ? links.map((l) => (
            <a key={l.id} className="pf-row" href={l.url} target="_blank" rel="noreferrer">
              <span className="pf-row-ico">{I.link}</span>
              <span className="pf-row-text"><b>{l.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</b><small>{l.url}</small></span>
            </a>
          )) : <p className="muted pf-empty">No links yet.</p>)}

          {tab === 'music' && items && (sets.music.length ? sets.music.map((m) => (
            <div key={m.id} className="pf-row pf-music"><MusicTile file={m.file} roomId={m.room_id} /></div>
          )) : <p className="muted pf-empty">No music yet.</p>)}

          {tab === 'voice' && items && (sets.voice.length ? sets.voice.map((m) => (
            <div key={m.id} className="pf-row"><span className="pf-row-ico">{I.mic}</span><span className="pf-row-text"><b>{m.user_id === me.id ? 'You' : nameOf(people[m.user_id])}</b><small>{when(m.created_at)}</small></span><AudioNote file={m.file} mine={m.user_id === me.id} sentAt={m.created_at} /></div>
          )) : <p className="muted pf-empty">No voice messages yet.</p>)}

          {tab === 'gifs' && items && (sets.gifs.length ? <div className="pf-grid">{sets.gifs.map((m) => <Thumb key={m.id} m={m} onClick={() => openFile(m)} />)}</div> : <p className="muted pf-empty">No GIFs yet.</p>)}

          {tab === 'groups' && (common.length ? common.map((r) => (
            <button key={r.room_id} type="button" className="pf-row" onClick={() => onOpenRoom(r.room_id)}>
              <Avatar src={r.avatar_url} name={titleOf(r)} size={40} group />
              <span className="pf-row-text"><b>{titleOf(r)}</b><small>{(r.members || []).length} members</small></span>
            </button>
          )) : <p className="muted pf-empty">No groups in common.</p>)}
        </div>
      </div>
      {viewer && <OnTop><MediaViewer items={viewer.items} index={viewer.index} onClose={() => setViewer(null)} /></OnTop>}
    </Modal>
  )
}

function Thumb({ m, onClick }) {
  const [ref, seen] = useSeen()
  const [url, setUrl] = useState('')
  const [dur, setDur] = useState(0)
  useEffect(() => { if (!seen) return undefined; let alive = true; picLink(thumbOf(m.file)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [m.file?.path, seen])
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  return (
    <button ref={ref} type="button" className="pf-thumb" onClick={onClick}>
      {url && (isVideo(m) ? <video src={url} muted preload="metadata" onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)} /> : <img src={url} alt="" loading="lazy" />)}
      <Veil k={m.file?.path} />
      {isVideo(m) && dur > 0 && <span className="pf-dur">{mmss(dur)}</span>}
    </button>
  )
}

