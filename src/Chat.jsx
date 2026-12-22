import { createPortal } from 'react-dom'
import { sure } from './sure.jsx'
import { PinSheet } from './pinSheet.jsx'
import { NOTICE_I, NoticeView, NoticeWriter } from './notice.jsx'
import { QrScan } from './qrLogin.jsx'
import { QR_I } from './contactQr.jsx'
import { pickPhoto } from './photoPick.jsx'
import { Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { tmlWord } from './tml.jsx'
import { LinkCard, firstUrl, linkWords, unfurl } from './linkCard.jsx'
import { TRANSFER_BUCKET, USERNAME_RE, thumbOf, videoPoster, cleanUsername, tusUpload, uploadWithProgress, dayLabel, errText, fileLink, fmtBytes, lastSeenText, listTime, nameOf, onlineNow, dotOf, statusOf, shrinkImage, supabase, timeOf, haptic, isIPhone, fold, foldHas, foldKeep, foldRx, appUrl, picLink, picNow, vidNow, vidLink } from './lib.js'
import { copySongMeta } from './songMeta.js'
import { Avatar, CropModal, FOOT_I, I, Lens, Modal, OnTop, Wordmark, burst, calm, colorOf, setNameColor, svg, useLens, useLiquid } from './ui.jsx'
import { ASIDE_TABS, OrdinoCard, OrdinoView, ProChip, ProPanel, asideTab, isAsset, isDelivered, ordinoOf, proOk, useProjects, wsAllPatch } from './pro.jsx'
import { Moji, MOJI_ON, isSticker, mojify, mojiCount, mojiOf, mojiSend } from './moji.jsx'
import { REACTIONS, TEXT_SIZES, chime, folderTint, getPrefs, haloish, inThemeLab, isEmojiOnly, setPrefs, swapEmoji, useLocal, usePrefs } from './prefs.js'
import { formatText, hasMark, plainText, splitQuote, toggleMark, withQuote } from './format.jsx'
import { RecentCalls, useCalls, CALL_EDGE } from './calls.jsx'
import { callNameId, takeRedial } from './callkit.js'
import { stayGet, staySet } from './stay.js'
import { tr } from './i18n.js'
import { E2E_OFF, E2E_ON, endEncrypted, hasStretchKey, isSealed, myDevice, openText, previewText, sealText, startEncrypted, systemText, useEncrypted, useOpened, withoutDevice } from './e2e.js'
// Settings and a profile load only when opened (Alex, 21 Oct: RoarMe lighter at start)
// a part that comes only when opened (Settings, the profile, Tasks) is a file of the version the app started with; once a
// newer version is out that file is gone, and the part opened to nothing (Alex, 12 Nov: "where did the settings go?").
// So a part that cannot be fetched starts RoarMe again on the new version, once, instead of leaving a hole
// Saved Messages (Alex, 5 Dec 2026, "3"): one's chat with oneself, a direct chat whose only member is me (roar_open_saved)
export const isSavedRoom = (r, meId) => !!r && r.kind === 'direct' && (r.members || []).length === 1 && r.members[0] === meId
const part = (load) => lazy(() => load().catch((e) => {
  try {
    const last = Number(sessionStorage.getItem('roarme-fresh') || 0)
    if (Date.now() - last > 20000) { sessionStorage.setItem('roarme-fresh', String(Date.now())); window.location.reload(); return new Promise(() => {}) }
  } catch { /* private window */ }
  throw e
}))
const Profile = part(() => import('./Profile.jsx'))
const TasksPanel = part(() => import('./tasks.jsx').then((m) => ({ default: m.TasksPanel })))
const SettingsMenu = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsMenu })))
const SettingsPage = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsPage })))
// fetched quietly a moment after RoarMe opens, so opening Settings never waits on it (Alex, 21 Oct: the foot bar
// jumped to the top for a second while Settings loaded)
if (typeof window !== 'undefined') setTimeout(() => { import('./SettingsPages.jsx'); import('./Profile.jsx') }, 2500)
import { Library, LibrarySide, useLibrary } from './media.jsx'
import { InviteModal, clearInvite, pendingInvite } from './invite.jsx'
import { EventCard, ScheduleCall } from './events.jsx'
import { ScheduleMessage, ScheduledList, useScheduled, whenText } from './scheduled.jsx'
import { MiniNow, NowMini, NowPlaying, PlayerSheet, player } from './player.jsx'
import { PayButton } from './pay.jsx'
import { fixKept, keepMsgs, keptMsgs, lsGet, lsSet, readMsgs } from './cache.js'
import { warmChats } from './prefetch.js'
import { onTyping, sendTyping, watchTyping } from './typing.js'
import { MAX_ACCOUNTS, accounts, addAccount, openForAccount, switchAccount } from './accounts.js'
import { inApp, onNotificationTap, onPhone, pushFirstTap, pushSync, setBadge } from './push.js'
import { RoarMeInbox, useInboxCount } from './inbox.jsx'
import { UpdateCard } from './update.jsx'
import { useFolderSync } from './folderSync.js'
import { usePrefSync } from './prefSync.js'
import { BookCard, BookEdit, BookIO, deleteEntry, entryName, shareVcf, entryText, keptBook, loadBook, saveEntry, sortKey, maybeAskSync, offerPhone, syncFromPhone } from './book.jsx'
import { PhoneContactsTail, PhoneFriends, contactsAvailable, contactsConsent, phoneFriendsKept, phoneFriendsFound } from './phone.jsx'
// the map and everything about places load only when one is shown (lighter start, 15 Nov)
// Archived in the folder bar is a sign, not a word (Alex, 22 Nov, D of the sample: a drawer)
// Archived as three binders (Alex, 23 Nov, from a picture of three ring binders)
const LiveCard = lazy(() => import('./share.jsx').then((m) => ({ default: m.LiveCard })))
const LocationCard = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationCard })))
const LocationPicker = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationPicker })))
const LocationView = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationView })))
const PdfView = lazy(() => import('./pdfview.jsx').then((m) => ({ default: m.PdfView })))
const ChatCalendar = lazy(() => import('./chatCal.jsx'))
const PhotoSend = lazy(() => import('./photoSend.jsx').then((m) => ({ default: m.PhotoSend })))
const TelegramImport = lazy(() => import('./tgImport.jsx').then((m) => ({ default: m.TelegramImport })))
const PollCard = lazy(() => import('./poll.jsx').then((m) => ({ default: m.PollCard })))
const LOC_WAIT = <span className="locc"><span className="locc-map" /></span>
import { resumeLive, startLive } from './live.js'
import { startBattery, stopBattery, batteryText, onComputer } from './battery.js'
// an iMac, beside the name in a chat's head while the other person is on a computer (Alex, 18 Dec 2026)
const PC_I = <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12.5" rx="2.2" /><path d="M3 13.5h18M10 16.5l-.8 3.5h5.6l-.8-3.5" /></svg>
import { taskNotice, useTasks } from './taskCore.js'
import { markName, nameHas, useNameMarks } from './fancy.jsx'
import { POP_ROOM, wsDock, wsFocus, wsWatch } from './wsPop.js'
import { CAPSULE_BODY, CapsuleCard, CapsuleWindow } from './capsule.jsx'
import { GroupCallBar, GroupCallCard, GroupCallHost, LinkCallCard, joinCall, startGroupCall, useGroupCall } from './groupcall.jsx'
import { RemindMe, ReminderCards, addReminder, reminderText } from './reminders.jsx'
import { ReportHost, report } from './report.jsx'
import { WhatsNewHost, newsLab } from './whatsnew.jsx'
import { RolesWindow, mentionsMe } from './roles.jsx'
import { BundleCard, CopyLink, TRANSFER_DAYS, TRANSFER_MAX, TransferMark, TransferWindow } from './transfer.jsx'
import { useWalls, wallLook } from './walls.js'
import { hubLink, hubStart, proSwitchLoad, proSwitchNow } from './hub.jsx'
import { EndRow, endsText, setGroupEnd, useGroupEnd } from './groupEnd.jsx'
import { MAIL_I, MailView, MailWord, mailBackNow, mailCanBack, mailHere, mailHomeNext, mailSwitchNow, openMailFromUnread, syncMailWatch, useMailUnread } from './mail.jsx'
import { canCompressVideo, compressVideo, isVideoFile, prepareVideo, releaseVideo } from './videoCompress.js'
import { shrinkNative } from './camera.js'
import { AttachSheet, AudioNote, Cinema, YtViewer, LinkVideo, MusicTile, isAudioFile, MediaViewer, SharedMedia, VideoTile, NoteTile, WallTiles, videoLinkOf, peaksOf } from './extras.jsx'

// What is on its way up lives outside the chat, so leaving the chat neither stops a send nor loses its ring
// (Alex, 6 Dec 2026: "when I send a video and leave the chat, it stops sending"); one list per chat.
const OUTBOX = new Map()
const OUT_SUBS = new Set()
const OUT_PREVIEWS = new Map()
function useOutbox(roomId) {
  const [list, setList] = useState(() => OUTBOX.get(roomId) || [])
  useEffect(() => {
    const f = (r) => { if (r === roomId) setList(OUTBOX.get(r) || []) }
    OUT_SUBS.add(f)
    setList(OUTBOX.get(roomId) || [])
    return () => { OUT_SUBS.delete(f) }
  }, [roomId])
  const update = useCallback((fn) => {
    const next = typeof fn === 'function' ? fn(OUTBOX.get(roomId) || []) : fn
    if (next.length) OUTBOX.set(roomId, next); else OUTBOX.delete(roomId)
    OUT_SUBS.forEach((f) => f(roomId))
  }, [roomId])
  return [list, update]
}


// the moving bars while a voice message records (Alex, 16 Oct): not the real sound, a lively stand-in

/* people by @username or name */
function usePeopleSearch(meId) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '')
    if (t.length < 2) { setHits([]); return }
    let alive = true
    const id = setTimeout(async () => {
      const cols = 'id, username, display_name, avatar_url, bio, last_seen, name_color'
      // the people I saved under a name of my own are found by that name too, and come first (Alex, 14 Nov: "a name I
      // have in my contacts does not come up"): the search asked only for their own name and @username
      const [{ data }, { data: mine }] = await Promise.all([
        supabase.from('roar_people').select(cols).or(`username.ilike.${t.toLowerCase()}%,display_name.imatch.${foldRx(t)}`).neq('id', meId).limit(20),
        supabase.from('roar_contacts').select('person, nickname').filter('nickname', 'imatch', foldRx(t)).limit(20),
      ])
      const named = Object.fromEntries((mine || []).filter((c) => c.person !== meId).map((c) => [c.person, (c.nickname || '').trim()]))
      const need = Object.keys(named).filter((pid) => !(data || []).some((x) => x.id === pid))
      const more = need.length ? (await supabase.from('roar_people').select(cols).in('id', need)).data || [] : []
      const all = [...more, ...(data || [])].map((x) => (named[x.id] ? { ...x, display_name: named[x.id] } : x))
      all.sort((x, y) => Number(!named[x.id]) - Number(!named[y.id]))
      if (alive) setHits(all.slice(0, 20))
    }, 220)
    return () => { alive = false; clearTimeout(id) }
  }, [q, meId])
  return [q, setQ, hits]
}

/* ---------- the app ---------- */
// Bring a folder's tab whole into sight in the folder bar (Alex, 23 Nov): clear of the bar's left edge and of
// Archived, which is held over the bar's right end, so a tab chosen by a tap or a slide is never half hidden
// a chat opened by the keyboard's arrows keeps the focus off its writing box, so the next arrow moves on (26 Nov)
let arrowOpenAt = 0
function showTab(btn) {
  const nav = btn?.parentElement
  if (!nav || nav.classList.contains('tabs-wheel') || nav.scrollWidth <= nav.clientWidth) return
  const room = 10, right = room
  const l = btn.offsetLeft, r = l + btn.offsetWidth
  let to = nav.scrollLeft
  if (l - room < to) to = l - room
  else if (r + right > to + nav.clientWidth) to = r + right - nav.clientWidth
  to = Math.max(0, Math.min(to, nav.scrollWidth - nav.clientWidth))
  if (Math.abs(to - nav.scrollLeft) > 1) nav.scrollTo({ left: to, behavior: 'smooth' })
}

export default function Chat({ me, setMe }) {
  const prefs = usePrefs()
  // RoarMe Pro (Alex, 22 Nov): only on the website on a computer for now; the button in the bar at the foot turns it on and off
  // no Pro button any more (Alex, 22 Nov): a group made a project lives in the gold PROJECTS folder and opens its
  // workspace wherever it is opened; every other chat stays the normal chat
  // PROjects is off unless turned on in Settings > PROjects (Alex, 22 Nov: "off for users; whoever wants turns it on")
  const [proSwitch, setProSwitch] = useState(proSwitchNow)
  useEffect(() => { proSwitchLoad(me.id).catch(() => {}); const f = (e) => { setProSwitch(!!e.detail); setTimeout(() => loadRoomsRef.current?.(), 400) }; window.addEventListener('roarme-pro-switch', f); return () => window.removeEventListener('roarme-pro-switch', f) }, [me.id])
  const proOn = proOk() && proSwitch
  // RoarMail inside RoarMe (Alex, 24 Nov): a hidden switch only he sees (Settings > RoarMail), kept on the device; on, the gold ROARMAIL folder
  const [mailSwitch, setMailSwitch] = useState(mailSwitchNow)
  useEffect(() => { syncMailWatch() }, [])
  useEffect(() => { const f = (e) => setMailSwitch(!!e.detail); window.addEventListener('roarme-mail-switch', f); return () => window.removeEventListener('roarme-mail-switch', f) }, [])
  const mailOn = mailHere() && mailSwitch && inThemeLab(me) // ROARMAIL only for the admin again (Alex, 26 Nov: "only me, the admin"; it was open to everyone on a phone from 25 Nov)
  newsLab(inThemeLab(me)) // What's New shows the lines of what is still being built only to who sees it
  // every account's unread mail joins the app's Unread (Alex, 24 Nov), counted and fetched ahead in the background
  const mailUn = useMailUnread(mailOn)
  // Tasks only for the admin (Alex, 26 Nov: "take out tasks too"); a saved tasksTab stays, unused, for everyone else
  const tasksOn = !!prefs.tasksTab && inThemeLab(me)
  const proKit = useProjects(me, true)
  // Production Hub: on starting, tie my project groups and bring the hub's new projects in as groups (hub.jsx)
  useEffect(() => { if (proOn) hubStart() }, [proOn])
  // on a computer a tap on a project chat's name shows or hides the Workspace beside it (Alex, 22 Nov); kept on the device
  const [archOpen, setArchOpen] = useState(() => { try { return localStorage.getItem('roarme-proj-arch') === '1' } catch { return false } })
  const [proShut, setProShut] = useState(() => { try { return localStorage.getItem('roarme-pro-shut') === '1' } catch { return false } })
  useEffect(() => {
    const f = () => (popActive.current ? wsFocus(activeNow.current) : setProShut((v) => { try { localStorage.setItem('roarme-pro-shut', v ? '0' : '1') } catch { /* private window */ } return !v }))
    window.addEventListener('roarme-pro-toggle', f)
    return () => window.removeEventListener('roarme-pro-toggle', f)
  }, [])
  // the chat list and the people kept on the device show at once; the cloud's copy follows (cache.js, Alex, 19 Nov)
  const [rooms, setRooms] = useState(() => lsGet(`rooms-${me.id}`) || [])
  // the gold folder shows only while there is a project to show (Alex, 5 Dec 2026: none when the admin turned PROjects off)
  const proFold = proOn && rooms.some((r) => r.project || proKit.map[r.room_id])
  const [people, setPeople] = useState(() => { const p = lsGet(`people-${me.id}`) || {}; Object.values(p).forEach((x) => x?.id && setNameColor(x.id, x.name_color)); return p }) // id -> profile
  useEffect(() => { if (Object.keys(people).length) lsSet(`people-${me.id}`, people, 1500) }, [people, me.id])
  const [blocks, setBlocks] = useState(() => new Set()) // the people I blocked
  const loadBlocks = useCallback(async () => {
    const { data } = await supabase.from('roar_blocks').select('blocked')
    setBlocks(new Set((data || []).map((b) => b.blocked)))
  }, [])
  useEffect(() => { loadBlocks() }, [loadBlocks])
  const unblock = async (id) => { await supabase.from('roar_blocks').delete().eq('blocked', id); loadBlocks(); toast('Unblocked') }
  const [activeId, setActiveId] = useState(() => POP_ROOM || stayGet('chat', ''))
  // the newest chats' messages and small pictures, fetched ahead and kept on the device (prefetch.js)
  useEffect(() => {
    const t = setTimeout(() => warmChats(rooms, activeId), 1500)
    const wake = () => { if (!document.hidden) warmChats(rooms, activeId) }
    document.addEventListener('visibilitychange', wake)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', wake) }
  }, [rooms, activeId])
  // the groups whose Workspace stands in a window of its own (desktop apps, src/wsPop.js): the main window leaves it out
  const [poppedWs, setPoppedWs] = useState([])
  useEffect(() => wsWatch(setPoppedWs), [])
  // the Workspace's own window names its group in the window's title
  useEffect(() => { if (POP_ROOM) { const r = roomsRef.current.find((x) => x.room_id === POP_ROOM); if (r?.title) document.title = `${r.title} · Workspace` } })
  const popActive = useRef(false); popActive.current = poppedWs.includes(activeId)
  const activeNow = useRef(''); activeNow.current = activeId
  const wsShown = (id) => (POP_ROOM ? true : !proShut && !poppedWs.includes(id))
  // RoarMe always opens on All (Alex, 18 Oct: it opened on Archived, the folder left last time)
  // a pull to refresh comes back to the folder it was on (stay.js; Alex, 25 Nov)
  const [folder, setFolder] = useState(() => stayGet('folder', 'all'))
  // which step ROARMAIL is on, told by MailView (for the bar at the foot inside it)
  const [mailBack2, setMailBack2] = useState(mailCanBack) // a step inside ROARMAIL that can go back (its back is in the head)
  // a mail page that opens with RoarMe (after a pull to refresh it comes back on the same page) says it can go back before
  // this listens, since a child's effects run first (Alex, 26 Nov: "why no back arrow here"): ask once more here
  useEffect(() => { const f = (e) => setMailBack2(!!e.detail); window.addEventListener('roarme-mail-canback', f); setMailBack2(mailCanBack()); return () => window.removeEventListener('roarme-mail-canback', f) }, [])
  const [mailStep, setMailStep] = useState(() => (stayGet('folder') === 'mail' ? stayGet('mail', { s: 'accs' }).s : '')) // MailView tells it before this listens, after a reload
  // ROARMAIL as a place of its own (Alex, 25 Nov: "it slides, as if you enter another environment"): the folder bar
  // steps out while it is open, the chats come back with a slide the other way; the folder left is remembered
  const mailBack = useRef('all')
  const [mailSlide, setMailSlide] = useState('')
  const lastFolder = useRef(folder)
  useEffect(() => {
    const was = lastFolder.current
    lastFolder.current = folder
    if (folder === 'mail' && was !== 'mail') { mailBack.current = was; setMailSlide('in') }
    else if (was === 'mail' && folder !== 'mail') setMailSlide('out')
    else return undefined
    const t = setTimeout(() => setMailSlide(''), 420)
    return () => clearTimeout(t)
  }, [folder])
  const [mailEdit, setMailEdit] = useState(false)
  useEffect(() => {
    const f = (e) => setMailStep(e.detail || '')
    const g = (e) => setMailEdit(!!e.detail)
    window.addEventListener('roarme-mail-step', f); window.addEventListener('roarme-mail-edit', g)
    return () => { window.removeEventListener('roarme-mail-step', f); window.removeEventListener('roarme-mail-edit', g) }
  }, [])
  // Unread out of the folder bar (Alex, 23 Nov, https://claude.ai/artifact/HE48Bz3Cb4AnaWyP7VxNBo, "πάμε"): while something is
  // unread a round accent button peeks in from the screen's left edge; a slide right on the bar brings it out whole with the
  // number, pushing only the bar's left end; a tap shows the unread chats, a slide left puts it back
  const [uOpen, setUOpen] = useState(false)
  const uTouch = useRef(null)
  const uPop = useRef(null)
  // the folder bar's box is display: contents, so the button is placed from the bar itself: its top and left, and the
  // place where only a sliver of it shows at the screen's edge
  useEffect(() => {
    const n = tabsLens.current, b = uPop.current
    if (!n || !b) return
    const r = n.getBoundingClientRect()
    b.style.top = `${n.offsetTop + (n.offsetHeight - 44) / 2}px`
    b.style.setProperty('--u-in', `${n.offsetLeft - (parseFloat(getComputedStyle(n).marginLeft) || 0)}px`)
    b.style.setProperty('--u-peek', `${n.offsetLeft - r.left - 35}px`)
  })
  const [q, setQ] = useState('')
  const [modal, setModal] = useState('') // '' | newchat | newgroup | info | folders | newfolder | pickfolder
  const [plus, setPlus] = useState(false)
  // the bar at the foot: contacts | calls | chats | settings. A pull to refresh on Contacts comes back to Contacts
  // (Alex, 15 Nov: it landed on Messages)
  const [tab, setTab] = useState(() => stayGet('tab', 'chats'))
  useEffect(() => { staySet('tab', tab) }, [tab])
  useEffect(() => { staySet('folder', folder) }, [folder])
  useEffect(() => { staySet('chat', activeId) }, [activeId])
  // a tapped mail notification (26 Nov, roar-push: room 'mail:<account>|<path>|<uid>'): that very mail in ROARMAIL;
  // one for another account kept here switches to it first
  const mailOnRef = useRef(mailOn); mailOnRef.current = mailOn
  function openMailNote(room, to) {
    const mm = typeof room === 'string' && room.match(/^mail:([^|]+)\|(.+)\|(\d+)$/)
    if (!mm) return false
    if (to && to !== me.id && accounts().some((a) => a.id === to)) { switchAccount(to); return true }
    if (!mailOnRef.current) return true
    setTab('chats'); setActiveId(null)
    openMailFromUnread({ account: mm[1], path: mm[2], uid: Number(mm[3]) })
    return true
  }
  const inMail = mailOn && tab === 'chats' && folder === 'mail' && !!mailStep // inside ROARMAIL (its head's ⋯ and +)
  const [callsFilter, setCallsFilter] = useState('all') // Calls: all | missed (the switch in the head, Alex, 14 Nov)
  const [callsEdit, setCallsEdit] = useState(false) // Calls: the head's ⋯ shows a red minus on every call and + becomes Delete All
  const [callsClear, setCallsClear] = useState(0) // Calls: Delete All asks RecentCalls to clear the list
  useEffect(() => { if (tab !== 'calls') setCallsEdit(false) }, [tab])
  const [cq, setCq] = useState('') // search in Contacts
  const [picking, setPicking] = useState(false)
  const [tabsEdit, setTabsEdit] = useState(false) // the folder tabs being reordered in place, like Telegram (Alex, 21 Oct)
  const [tabDrag, setTabDrag] = useState(null) // { id, dx, order }: the tab under the finger and the order so far
  const [picked, setPicked] = useState([])
  const [hits, setHits] = useState([])
  const [myFolders, setMyFolders] = useLocal('roarme-folders', [])
  useFolderSync(me.id) // the same folders on every device (supabase/folders.sql)
  usePrefSync(me.id) // the same settings on every device (supabase/pref-sync.sql)
  const [hidden, setHidden] = useLocal('roarme-hidden', {})
  // the long-press preview shows a chat on its own wallpaper, as the chat itself does (Alex, 14 Nov: "not white, the
  // background the messages normally have")
  const [chatWalls] = useLocal('roarme-walls', {})
  const allWalls = useWalls(true)
  const lookOf = (rid) => (prefs.frost ? { 'data-bg': 'frost', style: {} } : wallLook(chatWalls[rid] || prefs.background, allWalls, prefs.wallStrength))
  // per device: chats pinned to the top, history cleared, chats marked unread, a mute that ends, drafts
  const [pins, setPins] = useLocal('roarme-pins', [])
  const [cleared, setCleared] = useLocal('roarme-cleared', {})
  const [marked, setMarked] = useLocal('roarme-marked', [])
  const [muteUntil, setMuteUntil] = useLocal('roarme-mute-until', {})
  const [drafts, setDraftsAll] = useLocal('roarme-drafts', {})
  const [roomMenu, setRoomMenu] = useState(null) // { r, x, y, sub }
  // the chat's long-press view leaves as Telegram's (Alex, 22 Nov): a copy of it stays for a moment, the menu drawing
  // back into its corner and the rest fading, while the real one is already gone
  // The chats run on under the list's head and folders and soften there, as a chat's messages do under its head
  // (Alex, 22 Nov, from Telegram's Chats: "like this on the page where the chats are"): the panel is told how far
  // down the list starts (--under), the stylesheet lets it start at the top and fades and blurs it there
  useLayoutEffect(() => {
    const pg = pagerRef.current
    const side = pg?.closest('.side')
    if (!pg || !side || typeof ResizeObserver === 'undefined') return
    let now = parseFloat(side.style.getPropertyValue('--under')) || 0
    let raf = 0
    const put = () => {
      const h = Math.max(0, Math.round(pg.getBoundingClientRect().top - side.getBoundingClientRect().top + now))
      if (Math.abs(h - now) < 1) return
      now = h
      side.style.setProperty('--under', `${h}px`)
    }
    const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(put) }
    const ro = new ResizeObserver(soon)
    const watch = () => { ro.disconnect(); ro.observe(side); for (const n of side.children) if (n !== pg) ro.observe(n); for (const n of side.querySelectorAll('.rooms-area > *')) if (n !== pg) ro.observe(n); soon() }
    const mo = new MutationObserver(watch)
    mo.observe(side, { childList: true })
    watch()
    put()
    return () => { cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect(); side.style.removeProperty('--under') }
  }, [tab, !!q.trim()]) // eslint-disable-line react-hooks/exhaustive-deps
  const ctxOn = !!roomMenu
  useLayoutEffect(() => {
    if (!ctxOn) return
    const el = document.querySelector('.ctx')
    return () => {
      if (!el || calm()) return
      const c = el.cloneNode(true)
      c.classList.add('tgm-out')
      c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
      document.body.appendChild(c)
      setTimeout(() => c.remove(), 180)
    }
  }, [ctxOn])
  const [peek, setPeek] = useState(null) // a chat looked at without opening it
  const [folderMenu, setFolderMenu] = useState(null) // right click on a folder tab: {f, x, y}
  const [folderChats, setFolderChats] = useState('') // the folder whose chats are being picked
  // the way RoarMe opens (Alex, 16 Oct): the chats slide in from the left, the conversation rises after them
  const [intro, setIntro] = useState(true)
  useEffect(() => { const t = setTimeout(() => setIntro(false), 1400); return () => clearTimeout(t) }, [])
  const [setPage, setSetPage] = useState(() => stayGet('setPage', ''))
  useEffect(() => { staySet('setPage', setPage) }, [setPage])
  const [folderSeed, setFolderSeed] = useState([]) // chats a new folder starts with
  // a folder is edited on a page of its own in Settings, like Telegram's (Alex, 16 Oct)
  const openFolders = () => { setModal(''); setTab('settings'); setSetPage('folders') }
  const folderBack = useRef('') // the screen a folder was opened for editing from: its tick goes back there
  const [folderPick, setFolderPick] = useState(false) // Add Chats from an empty folder opens the chats picker at once
  const editFolder = (id, seed = [], pickNow = false) => { folderBack.current = tab === 'settings' ? '' : tab; setModal(''); setFolderSeed(seed); setFolderPick(pickNow); setTab('settings'); setSetPage(`folder:${id}`) }
  const doneFolder = () => { document.activeElement?.blur?.(); const back = folderBack.current; folderBack.current = ''; if (back) { setSetPage(''); setTab(back) } else setSetPage('folders') }
  const tabsLens = useLens(`${tab}|${folder}|${prefs.folderTabs}|${prefs.theme}|${myFolders.length}|${!q.trim()}`)
  // the folder tabs fade at the right edge only while more tabs wait past it (Alex, 21 Oct: the last tab looked shaded)
  useEffect(() => {
    const el = tabsLens.current
    if (!el) return undefined
    const check = () => { if (el.scrollWidth - el.clientWidth - el.scrollLeft > 4) el.dataset.more = ''; else delete el.dataset.more }
    check()
    el.addEventListener('scroll', check, { passive: true })
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => { el.removeEventListener('scroll', check); ro.disconnect() }
  }, [tab, prefs.folderTabs, myFolders.length, !q.trim()]) // eslint-disable-line react-hooks/exhaustive-deps
  const [tasksOpen, setTasksOpen] = useState(() => { try { return localStorage.getItem('roarme-tasks') === '1' } catch { return false } })
  const footLens = useLens(`${tab}|${prefs.callsTab}|${tasksOn}|${picking}|${tasksOpen}|${inMail}|${mailStep}`) // the Settings page open on the right
  useLiquid(footLens, `${tab}|${picking}|${inMail}|${mailStep}`)
  // holding Settings in the bar at the foot (or a right click on it) shows the accounts on this device, to switch in a
  // tap (Alex, 26 Nov, from Telegram's); the tap that ends the hold does not open Settings
  const [accMenu, setAccMenu] = useState(null)
  const accMenuAt = useRef(0)
  const accTimer = useRef(0)
  const openAccMenu = (el) => { const r = el.getBoundingClientRect(); accMenuAt.current = Date.now(); haptic(20); setAccMenu({ right: Math.max(10, window.innerWidth - r.right), bottom: window.innerHeight - r.top + 10 }) }
  const accHold = {
    onPointerDown: (e) => { const el = e.currentTarget; clearTimeout(accTimer.current); accTimer.current = setTimeout(() => openAccMenu(el), 480) },
    onPointerUp: () => clearTimeout(accTimer.current),
    onPointerLeave: () => clearTimeout(accTimer.current),
    onPointerCancel: () => clearTimeout(accTimer.current),
    onContextMenu: (e) => { e.preventDefault(); clearTimeout(accTimer.current); openAccMenu(e.currentTarget) },
  }
  useLiquid(tabsLens, `${tab}|${prefs.folderTabs}|${prefs.theme}|${myFolders.length}|${!q.trim()}`)
  const [groupWith, setGroupWith] = useState(null) // Create Group from a chat starts with that person in it
  const searchRef = useRef(null)
  // the search box hides and comes out when the list is pulled down at its top (Alex, 17 Oct), as on the iPhone
  const [searchOpen, setSearchOpen] = useState(false)
  useEffect(() => { if (folder === 'mail') { setSearchOpen(false); setQ('') } }, [folder]) // eslint-disable-line react-hooks/exhaustive-deps
  // the search pulled into sight goes away by itself after 3 s unless one has gone into it to write (Alex, 18 Dec 2026)
  useEffect(() => {
    if (!searchOpen || q.trim()) return undefined
    const t = setTimeout(() => { if (document.activeElement !== searchRef.current) setSearchOpen(false) }, 3000)
    return () => clearTimeout(t)
  }, [searchOpen, q])
  const listAtTop = (e) => (e.target.closest?.('.rooms')?.scrollTop || 0) <= 0
  const searchBusy = () => !!q.trim() || document.activeElement === searchRef.current
  const onListWheel = (e) => {
    if (e.deltaY < -4 && listAtTop(e)) setSearchOpen(true)
    else if (e.deltaY > 4 && !searchBusy()) setSearchOpen(false)
  }
  // on a phone a swipe to the right on an open page (a chat, a Settings page, AllMedia, the RoarMe inbox…) goes back,
  // like Back at its top (Alex, 19 Oct): the page's own Back button is pressed, so it always goes where Back goes
  useEffect(() => {
    let s = null
    // only what moves sideways itself keeps the slide (a field, a slider, a row that scrolls sideways, a map); buttons, segments
    // and colour dots do not (Alex, 25 Nov, the third time: "swipe left and right does not work on all pages")
    const NO = 'input, textarea, select, [contenteditable="true"], canvas, .map, .leaflet-container, .viewer, .modal-back, .call, .menu, [data-tabs-swipe="mid"], .prw-phone, .chan-swipe, .music-main.seekable'
    const sideScroll = (t, main) => { for (let n = t; n && n !== main; n = n.parentElement) { const ox = getComputedStyle(n).overflowX; if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true } return false }
    // the page follows the finger as it slides (Alex, 9 Nov: "with a slide it goes to the menu"), like an iPhone: let go
    // past about 90 px (a quarter of a phone's width), or with a quick flick, and it goes back; let go before, and it
    // springs back into place (Alex, 9 Nov: a third of the screen was too far, a normal slide sprang back)
    const backOf = (main) => [...main.querySelectorAll('[data-back]')].filter((b) => b.offsetParent).pop()
    const reset = (main, animate) => {
      main.style.transition = animate ? 'transform .28s cubic-bezier(.22,1,.36,1), opacity .28s' : ''
      main.style.transform = ''
      main.style.opacity = ''
      if (animate) setTimeout(() => { main.style.transition = '' }, 300)
    }
    const start = (e) => {
      const main = e.target.closest?.('.main')
      const edge = e.touches[0]?.clientX < 30 // from the screen's left edge it always goes back, as on an iPhone
      s = window.matchMedia('(max-width: 760px)').matches && main && e.touches.length === 1 && !e.target.closest(edge ? 'input, textarea, [contenteditable="true"], .modal-back, .viewer, .call' : NO) && (edge || !sideScroll(e.target, main)) && backOf(main)
        ? { main, x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false } : null
    }
    const move = (e) => {
      if (!s) return
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y
      if (!s.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { s = null; return } // a scroll
        if (dx < 12 || dx < Math.abs(dy) * 1.5 || window.getSelection?.().toString()) return
        s.on = true
        s.main.style.transition = 'none'
      }
      const w = s.main.offsetWidth || window.innerWidth
      const d = Math.max(0, dx)
      s.last = d
      s.main.style.transform = `translate3d(${d}px,0,0)`
      s.main.style.opacity = String(1 - Math.min(0.35, (d / w) * 0.5))
    }
    const end = (e) => {
      if (!s) return
      const { main, x, y, t, on } = s
      s = null
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y
      const w = main.offsetWidth || window.innerWidth
      const go = (dx > Math.min(90, w / 4) && dx > Math.abs(dy)) || (dx > 40 && dx > Math.abs(dy) * 1.5 && Date.now() - t < 280)
      if (!go) { if (on) reset(main, true); return }
      if (on) {
        main.style.transition = 'transform .18s ease-out, opacity .18s'
        main.style.transform = `translate3d(${w}px,0,0)`
        main.style.opacity = '0.6'
        haptic(8); setTimeout(() => { backOf(main)?.click(); reset(main, false) }, 170)
      } else { haptic(8); backOf(main)?.click() }
    }
    const cancel = () => { if (s?.on) reset(s.main, true); s = null }
    // capture phase: a page's own touch handlers (tabs that slide, a row) can no longer keep the slide back from seeing it.
    // The iPhone may cancel a touch it hands to scrolling: a slide already clearly on its way still goes back.
    const o = { passive: true, capture: true }
    const cancelOr = (e) => { if (s?.on && s.last > Math.min(90, (s.main.offsetWidth || window.innerWidth) / 4)) { const m = s.main; s = null; m.style.transition = 'transform .18s ease-out, opacity .18s'; m.style.transform = `translate3d(${m.offsetWidth || window.innerWidth}px,0,0)`; setTimeout(() => { backOf(m)?.click(); reset(m, false) }, 170) } else cancel(e) }
    document.addEventListener('touchstart', start, o)
    document.addEventListener('touchmove', move, o)
    document.addEventListener('touchend', end, o)
    document.addEventListener('touchcancel', cancelOr, o)
    return () => {
      document.removeEventListener('touchstart', start, o)
      document.removeEventListener('touchmove', move, o)
      document.removeEventListener('touchend', end, o)
      document.removeEventListener('touchcancel', cancelOr, o)
    }
  }, [])
  const [pull, setPull] = useState(0) // how far the list is pulled down for a refresh: 0 to 1 (ready), 2 = reloading
  // Contacts pulled down at the top reloads RoarMe, as the chat list does (Alex, 14 Nov): only the people move, the
  // search stays where it is; the arrow fills, let go when it is full
  const [cPull, setCPull] = useState(0)
  const cDrag = useRef(null)
  const cMove = (el, y, ease) => el.querySelectorAll(':scope > :not(.contacts-top)').forEach((c) => { c.style.transition = ease ? 'transform .3s cubic-bezier(.2,.8,.25,1)' : 'none'; c.style.transform = y ? `translate3d(0,${y}px,0)` : '' })
  const contactsTouch = {
    onTouchStart: (e) => { const el = e.currentTarget; cDrag.current = el.scrollTop <= 0 && e.touches.length === 1 ? { y: e.touches[0].clientY, x: e.touches[0].clientX, p: 0, felt: false } : null },
    onTouchMove: (e) => {
      const g = cDrag.current
      if (!g) return
      const dy = e.touches[0].clientY - g.y, dx = e.touches[0].clientX - g.x
      if (dy <= 0 || Math.abs(dx) > dy) { if (g.p || dy < -6) { cMove(e.currentTarget, 0, true); setCPull(0); cDrag.current = null } return }
      cMove(e.currentTarget, Math.round(90 * (1 - Math.exp(-dy / 200))), false)
      const p = Math.max(0, Math.min(1.15, (dy - 60) / 130))
      if (p >= 1 && !g.felt) { g.felt = true; haptic(8) }
      g.p = p
      setCPull(Math.round(p * 20) / 20)
    },
    onTouchEnd: (e) => {
      const g = cDrag.current
      cDrag.current = null
      if (!g) return
      cMove(e.currentTarget, 0, true)
      if (g.p >= 1) { setCPull(2); setTimeout(() => window.location.reload(), 150); return }
      setCPull(0)
    },
  }
  // a pull down to refresh on every other page too (Alex, 25 Nov: "wherever I am, a swipe down refreshes and stays on that
  // page"): Settings and its pages, Calls, Media and the rest; the chat list, Contacts and the mail have their own, and a
  // chat, a window, a sheet or a field are left alone. It reloads, and stay.js brings the same page back.
  const [gPull, setGPull] = useState(0)
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return undefined
    const SKIP = '.rooms-pager, .contacts, .modal-back, .as-sheet, .room-view, .prw-phone, .bw, .lock, .phx, .rpl, .menu, .ctx, input, textarea, select, [contenteditable], .tabs, .foot'
    // inside ROARMAIL past its home (folders, a list, an open mail) the chat list's own pull does not run: this one does
    const OWN = '.rmx:not(.rmx-accl)'
    const scroller = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n } return document.scrollingElement }
    let g = null
    const start = (e) => {
      g = null
      if (e.touches.length !== 1 || !e.target.closest || !e.target.closest('.app')) return
      if (e.target.closest(SKIP) && !(e.target.closest(OWN) && !e.target.closest('input, textarea, select, [contenteditable], .menu'))) return
      const sc = scroller(e.target)
      if (sc && sc.scrollTop > 0) return
      g = { y: e.touches[0].clientY, x: e.touches[0].clientX, p: 0, felt: false, sure: false }
    }
    const move = (e) => {
      if (!g) return
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y
      // the first moves of a finger wobble a little every way: decide only once it has gone 10 px (Alex, 25 Nov: the pull
      // never caught on the iPhone, its first move was often a pixel sideways or up)
      if (!g.sure) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; g.sure = true }
      if (dy <= 0 || Math.abs(dx) > dy) { if (g.p) setGPull(0); g = null; return }
      const p = Math.max(0, Math.min(1.15, (dy - 60) / 130))
      if (p >= 1 && !g.felt) { g.felt = true; haptic(8) }
      g.p = p
      setGPull(Math.round(p * 20) / 20)
    }
    const end = () => { const x = g; g = null; if (!x) return; if (x.p >= 1) { setGPull(2); setTimeout(() => window.location.reload(), 150) } else setGPull(0) }
    // in the capture phase: a page's own touch handlers (a row's slide, the mail's slide) may stop the touch from going up
    const o = { passive: true, capture: true }
    document.addEventListener('touchstart', start, o)
    document.addEventListener('touchmove', move, o)
    document.addEventListener('touchend', end, o)
    document.addEventListener('touchcancel', end, o)
    return () => { document.removeEventListener('touchstart', start, o); document.removeEventListener('touchmove', move, o); document.removeEventListener('touchend', end, o); document.removeEventListener('touchcancel', end, o) }
  }, [])
  const [note, setNote] = useState('')
  const noteTimer = useRef(0)
  // a notice says something was done (Copied, Muted, Pinned, Saved…): a soft tap with it (Alex, 30 Nov: haptics in many places)
  const toast = useCallback((s) => { if (s) haptic(6); setNote(s); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(''), 2200) }, [])
  // a file dropped anywhere outside a chat is never opened by the browser itself (it played songs, showed PDFs)
  useEffect(() => {
    const stop = (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault() }
    window.addEventListener('dragover', stop); window.addEventListener('drop', stop)
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop) }
  }, [])
  // the official RoarMe account (Alex, 19 Oct; supabase/official.sql): a badge beside its name, and its chat from Settings
  const [officialIds, setOfficialIds] = useState([])
  useEffect(() => { supabase.from('roar_official').select('user_id').order('main', { ascending: false }).then(({ data }) => setOfficialIds((data || []).map((x) => x.user_id))) }, [])
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => { supabase.rpc('roar_is_admin').then(({ data }) => setIsAdmin(data === true)) }, [])
  const [inboxOpen, setInboxOpen] = useState(false)
  const inboxCount = useInboxCount(isAdmin && officialIds.length > 0 && !inboxOpen)
  const openRoarMe = async () => {
    const { data: r, error } = await supabase.rpc('roar_open_direct', { other: officialIds[0] })
    if (error) { toast(errText(error)); return }
    setTab('chats'); setActiveId(r); loadRooms()
  }

  // a copied message link (#m=<chat>/<message>) opens that chat at that message
  const [jump, setJump] = useState('')
  useEffect(() => {
    const go = () => {
      // a call link (#call=<token>, Alex, 15 Nov): into that call
      const cl = window.location.hash.match(/^#call=([A-Za-z0-9_-]{6,40})$/)
      if (cl) {
        history.replaceState(null, '', window.location.pathname)
        supabase.rpc('roar_call_by_link', { t: cl[1] }).then(({ data, error }) => {
          if (error || !data) { toast('This call link does not work'); return }
          if (data.ended) { toast('This call has ended'); return }
          joinCall(data.id, false, 'Call')
        })
        return
      }
      const mh = window.location.hash.match(/^#c=(mail:[^&]+)(?:&to=([0-9a-f-]{36}))?$/)
      if (mh) { history.replaceState(null, '', window.location.pathname); openMailNote(decodeURIComponent(mh[1]), mh[2]); return }
      const c = window.location.hash.match(/^#c=([0-9a-f-]{36})(?:&to=([0-9a-f-]{36}))?$/)
      if (c && openForAccount(c[2], c[1], me.id)) { history.replaceState(null, '', window.location.pathname); return }
      if (c) { setTab('chats'); setActiveId(c[1]); history.replaceState(null, '', window.location.pathname); return }
      const m = window.location.hash.match(/^#m=([0-9a-f-]{36})\/([0-9a-f-]{36})$/)
      if (!m) return
      setTab('chats'); setActiveId(m[1]); setJump(m[2])
      history.replaceState(null, '', window.location.pathname)
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])
  const clearJump = useCallback(() => setJump(''), [])
  // Media from all chats: its own tab (Alex, 17 Oct); read fresh each time the tab opens
  const [libRoom, setLibRoom] = useState('')
  const [lib, resetLib] = useLibrary(tab === 'media')
  useEffect(() => { if (tab !== 'media') resetLib() }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const libChat = (roomId, msgId) => { setTab('chats'); setActiveId(roomId); setJump(msgId) }
  useEffect(() => { try { localStorage.removeItem('roarme-folder') } catch { /* private window */ } }, [])
  // ⌘K / Ctrl+K: the search
  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setTab('chats'); setSearchOpen(true); requestAnimationFrame(() => searchRef.current?.focus()) }
      if ((e.metaKey || e.ctrlKey) && e.key === '/') { e.preventDefault(); setTab('settings'); setSetPage('keys') }
    }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])
  // the chats column: 370px at its narrowest, dragged wider by its right edge, remembered (Alex, 15 Oct)
  const [sideW, setSideW] = useState(() => { try { return Math.max(370, Number(localStorage.getItem('roarme-side')) || 370) } catch { return 370 } })
  const drag = (e) => {
    e.preventDefault()
    const x0 = e.clientX
    const w0 = sideW
    const max = () => Math.max(370, Math.min(720, window.innerWidth - 480))
    let w = w0
    // while dragging only the width moves, once a frame; the app itself is drawn again once, at the end
    const app = e.currentTarget.closest('.app')
    let frame = 0
    const move = (ev) => {
      w = Math.round(Math.min(max(), Math.max(370, w0 + ev.clientX - x0)))
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; app?.style.setProperty('--side-w', `${w}px`) })
    }
    const up = () => {
      cancelAnimationFrame(frame)
      setSideW(w)
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerup', up)
      document.body.classList.remove('resizing')
      try { localStorage.setItem('roarme-side', String(w)) } catch { /* private window */ }
    }
    document.body.classList.add('resizing')
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerup', up)
  }
  const listeners = useRef(new Set())
  const roomsRef = useRef(rooms)
  roomsRef.current = rooms
  const activeRef = useRef(activeId)
  activeRef.current = activeId
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs

  const loadPeople = useCallback(async (ids) => {
    const want = [...new Set(ids)].filter(Boolean)
    if (!want.length) return
    const [{ data }, { data: mine }] = await Promise.all([
      supabase.from('roar_people').select('*').in('id', want),
      supabase.from('roar_contacts').select('person, photo_url, nickname, note').in('person', want),
    ])
    // what I set for someone, only for me (Alex, 19 Oct: "edit other people's profiles, shown only to them"):
    // my name for them, my photo for them, my note; their own stay in real_name / real_avatar
    const mineOf = Object.fromEntries((mine || []).map((c) => [c.person, c]))
    if (data) {
      data.forEach((x) => {
        setNameColor(x.id, x.name_color)
        const c = mineOf[x.id] || {}
        x.own_photo = !!x.avatar_url
        x.real_avatar = x.avatar_url
        x.real_name = x.display_name
        x.my_photo = c.photo_url || ''
        x.nickname = (c.nickname || '').trim()
        x.my_note = c.note || ''
        if (x.my_photo) x.avatar_url = x.my_photo
        if (x.nickname) x.display_name = x.nickname
      })
      // someone who has not changed keeps the same object, and nobody changed means no re-render at all
      setPeople((p) => {
        const fresh = data.filter((x) => JSON.stringify(p[x.id]) !== JSON.stringify(x))
        return fresh.length ? { ...p, ...Object.fromEntries(fresh.map((x) => [x.id, x])) } : p
      })
    }
  }, [])

  // the roles of one's groups, for @mentions (src/roles.jsx)
  const [roles, setRoles] = useState([])
  const rolesRef = useRef([])
  rolesRef.current = roles
  const seenRooms = useRef(null)
  const freshRooms = useRef(false) // the list has come from the cloud once (the kept copy does not count)
  const savedAsked = useRef(false)
  const loadRoomsRef = useRef(null)
  const pausedRooms = useRef(new Set())
  const loadRooms = useCallback(async () => {
    const { data, error } = await supabase.rpc('roar_my_rooms')
    if (error) return
    const list = data || []
    // projects whose admin has PROjects off are left out of the list by the server; their ids keep them quiet in here too
    supabase.rpc('roar_paused_rooms').then(({ data: pz }) => { pausedRooms.current = new Set(Array.isArray(pz) ? pz : []) }, () => {})
    // the pinned message of each chat, and the unread messages that mention one (the @ in the list)
    if (list.length) {
      const ids = list.map((r) => r.room_id)
      const [{ data: pins }, { data: men }, { data: rl }, { data: sn }] = await Promise.all([
        supabase.from('roar_rooms').select('id, pinned_message_id, auto_delete_hours').in('id', ids),
        supabase.rpc('roar_my_mentions'),
        supabase.from('roar_roles').select('id, room_id, name, user_ids').in('room_id', ids).order('name'),
        supabase.rpc('roar_my_seen').then((x) => x, () => ({ data: null })), // chats whose newest message someone else has read (the list's ticks)
      ])
      const seenSet = new Set(Array.isArray(sn) ? sn : [])
      const pin = Object.fromEntries((pins || []).map((x) => [x.id, x]))
      const at = Object.fromEntries((men || []).map((x) => [x.room_id, x.n]))
      list.forEach((r) => { r.pinned_message_id = pin[r.room_id]?.pinned_message_id || null; r.auto_delete_hours = pin[r.room_id]?.auto_delete_hours || null; r.mentions = at[r.room_id] || 0; r.seen = seenSet.has(r.room_id) })
      setRoles(rl || [])
    }
    lsSet(`rooms-${me.id}`, list)
    freshRooms.current = true
    // a chat new to this list (a group the Production Hub made, Alex 22 Nov) may already be a project: read the projects again
    const seen = seenRooms.current
    if (seen && list.some((r) => !seen.has(r.room_id))) proKit.reload()
    seenRooms.current = new Set(list.map((r) => r.room_id))
    // Saved Messages is made the first time the list loads without it while Settings > Chats > Show Saved Messages is on
    if (getPrefs().savedChat && !savedAsked.current && !list.some((r) => isSavedRoom(r, me.id))) {
      savedAsked.current = true
      supabase.rpc('roar_open_saved').then(({ data }) => { if (data) setTimeout(() => loadRoomsRef.current?.(), 50) })
    }
    // chats that did not change keep the same object, and an unchanged list leaves the screen alone
    setRooms((old) => {
      const was = Object.fromEntries(old.map((r) => [r.room_id, r]))
      const next = list.map((r) => (was[r.room_id] && JSON.stringify(was[r.room_id]) === JSON.stringify(r) ? was[r.room_id] : r))
      return next.length === old.length && next.every((r, i) => r === old[i]) ? old : next
    })
    // words Claude wrote for a chat through the Roar connector (roar_drafts, 4 Dec 2026): they go into that chat's
    // writing box as its draft, after anything already there, and leave the cloud; nothing is ever sent by itself
    supabase.from('roar_drafts').select('room_id, body').then(({ data: cd }) => {
      if (!cd?.length) return
      setDraftsAll((d) => { const n = { ...d }; for (const x of cd) n[x.room_id] = n[x.room_id]?.trim() ? `${n[x.room_id]}\n\n${x.body}` : x.body; return n })
      for (const x of cd) window.dispatchEvent(new CustomEvent('roarme-cloud-draft', { detail: x }))
      supabase.from('roar_drafts').delete().in('room_id', cd.map((x) => x.room_id)).then(() => {})
    })
    // only people not known yet; the others are refreshed every 90 seconds
    const known = peopleRef.current || {}
    loadPeople(list.flatMap((r) => r.members || []).filter((id) => !known[id]))
  }, [loadPeople, proKit.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  // a burst of messages reloads the list once; a message read in the open chat (the message, then one's own read mark,
  // then the server's echo of it) is one reload too, not two or three (Alex, 21 Oct: lighter)
  const reloadTimer = useRef(0)
  const reloadSoon = useCallback(() => { clearTimeout(reloadTimer.current); reloadTimer.current = setTimeout(loadRooms, 600) }, [loadRooms])

  loadRoomsRef.current = loadRooms
  useEffect(() => { loadRooms() }, [loadRooms])
  // Saved Messages turned on in Settings: made now if it is not there yet
  useEffect(() => { if (prefs.savedChat) { savedAsked.current = false; loadRooms() } }, [prefs.savedChat]) // eslint-disable-line react-hooks/exhaustive-deps
  // who is writing in which chat, for the list
  const [typingIn, setTypingIn] = useState({})
  useEffect(() => onTyping(setTypingIn), [])
  const roomIdsKey = rooms.map((r) => r.room_id).join(',')
  useEffect(() => { watchTyping(roomIdsKey ? roomIdsKey.split(',') : [], me.id) }, [roomIdsKey, me.id])
  // opened from someone's invite link: their chat opens by itself, once
  // (also when the iPhone app, already open, is handed a person's link: roarme-invite from invite.jsx takeInviteUrl)
  useEffect(() => {
    const go = () => {
      const u = pendingInvite()
      if (!u) return
      clearInvite()
      if (u === me.username) return
      supabase.from('roar_people').select('id, username, display_name').eq('username', u).maybeSingle().then(async ({ data: p }) => {
        if (!p) return
        const { data: r, error } = await supabase.rpc('roar_open_direct', { other: p.id })
        if (!error && r) { setTab('chats'); setActiveId(r); loadRooms() }
      })
    }
    go()
    window.addEventListener('roarme-invite', go)
    return () => window.removeEventListener('roarme-invite', go)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // online: a heartbeat on one's own profile
  const peopleRef = useRef(people)
  peopleRef.current = people
  // only while RoarMe is in front of you (shown and focused) do you count as here: then your phone stays quiet for
  // new messages; hidden, in the background or closed, notifications come (Alex, 18 Oct; roar_push_targets)
  useEffect(() => {
    const beat = () => {
      const here = !document.hidden && document.hasFocus()
      const now = Date.now()
      // a short window (35 s, a beat every 20 s): a phone that loses its network while RoarMe is open cannot say it left,
      // so the phone stays quiet only that long (Alex, 4 Dec: "off Wi-Fi, then on, no notification")
      const patch = here ? { last_seen: new Date(now).toISOString(), active_until: new Date(now + 35e3).toISOString() } : { active_until: new Date(now).toISOString() }
      supabase.from('roar_profiles').update(patch).eq('id', me.id).then(() => {})
    }
    beat()
    myDevice(me.id) // this device's keys for Encrypted Chat, made the first time
    const id = setInterval(() => { if (!document.hidden && document.hasFocus()) beat() }, 20 * 1000)
    const ppl = setInterval(() => { if (!document.hidden) loadPeople(Object.keys(peopleRef.current)) }, 90 * 1000)
    document.addEventListener('visibilitychange', beat)
    window.addEventListener('focus', beat)
    window.addEventListener('blur', beat)
    window.addEventListener('pagehide', beat)
    window.addEventListener('online', beat)
    return () => {
      clearInterval(id); clearInterval(ppl)
      window.removeEventListener('online', beat)
      document.removeEventListener('visibilitychange', beat)
      window.removeEventListener('focus', beat)
      window.removeEventListener('blur', beat)
      window.removeEventListener('pagehide', beat)
    }
  }, [me.id, loadPeople])

  // each chat's own sound settings (Profile's Mute menu, supabase/mute-more.sql): Disable Sound, Customize
  const chatPrefs = useRef({})
  useEffect(() => {
    supabase.from('roar_members').select('*').eq('user_id', me.id).then(({ data }) => {
      const o = {}
      ;(data || []).forEach((x) => { o[x.room_id] = { silent: !!x.silent, sound: x.sound || '' } })
      chatPrefs.current = o
    })
  }, [rooms, me.id])
  // a sound and a desktop notification when the window is not looking at that chat
  const notifyRef = useRef(null)
  notifyRef.current = (m) => {
    if (POP_ROOM) return // the Workspace's own window stays quiet: the main window tells
    if (pausedRooms.current.has(m.room_id)) return // a project whose admin turned PROjects off
    const room = roomsRef.current.find((r) => r.room_id === m.room_id)
    const atMe = mentionsMe(m.body, me, rolesRef.current.filter((g) => g.room_id === m.room_id))
    // a muted chat stays quiet, unless the message mentions you (@you, @all, @here or a role of yours)
    if (room?.muted && !atMe) return
    // Do Not Disturb (Settings > Status, status.jsx): no sound and no banner while it is on
    if (me.presence === 'dnd') return
    if (!document.hidden && activeRef.current === m.room_id) return
    const own = chatPrefs.current[m.room_id]
    if (prefsRef.current.sound && !own?.silent && !m.file?.quiet) chime(atMe || Number(m.file?.level) > 0 ? prefsRef.current.urgentSound || 'roar' : own?.sound || undefined) // a mention or an Important / Urgent message takes its own sound (30 Nov)
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const who = peopleRef.current[m.user_id]
    const title = room?.kind === 'group' ? `${room.title}` : nameOf(who)
    const body = !prefsRef.current.notifyPreview ? (atMe ? `${nameOf(who)} mentioned you` : 'New message') : (room?.kind === 'group' ? `${nameOf(who)}${atMe ? ' mentioned you' : ''}: ` : '') + (m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? 'File' : plainText(splitQuote(previewText(m.body, m.kind)).rest))
    try {
      const n = new Notification(title, { body: tr(body), icon: who?.avatar_url || './icon.svg', tag: m.room_id })
      n.onclick = () => { window.focus(); setTab('chats'); setActiveId(m.room_id); n.close() }
    } catch { /* not allowed here */ }
  }

  // back after being away (Alex, 17 Oct): what came while RoarMe was closed comes in as notifications on opening,
  // gathered: one per chat ("3 new messages · the last one"), or a single one when many chats have news
  const awayKey = `roarme-here-${me.id}`
  const awaySince = useRef(null)
  if (awaySince.current === null) { try { awaySince.current = localStorage.getItem(awayKey) || '' } catch { awaySince.current = '' } }
  useEffect(() => {
    const mark = () => { try { localStorage.setItem(awayKey, new Date().toISOString()) } catch { /* private window */ } }
    mark()
    const id = setInterval(mark, 15e3)
    window.addEventListener('pagehide', mark)
    return () => { clearInterval(id); window.removeEventListener('pagehide', mark); mark() }
  }, [awayKey])
  const caughtUp = useRef(false)
  const [namesLate, setNamesLate] = useState(false)
  useEffect(() => { const t = setTimeout(() => setNamesLate(true), 5000); return () => clearTimeout(t) }, [])
  useEffect(() => {
    if (caughtUp.current || !rooms.length) return
    // the first time (no mark yet) only what came in the last day
    const since = awaySince.current || new Date(Date.now() - 864e5).toISOString()
    const missed = rooms.filter((r) => r.unread > 0 && !r.muted && !r.archived && r.last_user !== me.id && r.last_message_at > since)
    const other = (r) => (r.members || []).find((id) => id !== me.id)
    // wait for the names (a few seconds at most)
    if (!namesLate && missed.some((r) => (r.kind === 'direct' && !people[other(r)]) || (r.kind === 'group' && !people[r.last_user]))) return
    caughtUp.current = true
    if (!missed.length) return
    const total = missed.reduce((a, r) => a + r.unread, 0)
    const nameOfRoom = (r) => (r.kind === 'group' ? r.title : nameOf(people[other(r)]))
    const lastOf = (r) => {
      const what = r.last_deleted ? 'Message deleted' : r.last_kind === 'image' ? 'Photo' : r.last_kind === 'voice' ? 'Voice message' : r.last_kind === 'file' ? 'File' : plainText(splitQuote(previewText(r.last_body || '', r.last_kind)).rest)
      return (r.kind === 'group' ? `${nameOf(people[r.last_user])}: ` : '') + tr(what)
    }
    const preview = prefsRef.current.notifyPreview
    if (me.presence === 'dnd' || POP_ROOM) return
    if (prefsRef.current.sound) chime()
    const show = (title, body, icon, roomId) => {
      try {
        const n = new Notification(title, { body, icon: icon || './icon.svg', tag: roomId || 'roarme-away' })
        n.onclick = () => { window.focus(); setTab('chats'); if (roomId) setActiveId(roomId); n.close() }
        return true
      } catch { return false }
    }
    const can = typeof Notification !== 'undefined' && Notification.permission === 'granted'
    const gathered = `${tr(total === 1 ? '1 new message' : `${total} new messages`)} · ${tr(missed.length === 1 ? 'in 1 chat' : `in ${missed.length} chats`)}`
    if (!can) { toast(gathered); return }
    if (missed.length > 4) {
      const names = missed.slice(0, 3).map(nameOfRoom).join(', ')
      show(tr('While you were away'), `${gathered}: ${names}${missed.length > 3 ? ` ${tr(`and ${missed.length - 3} more`)}` : ''}`, '', '')
      return
    }
    missed.forEach((r) => {
      const count = r.unread === 1 ? '' : tr(`${r.unread} new messages`)
      const body = !preview ? tr(r.unread === 1 ? 'New message' : `${r.unread} new messages`) : count ? `${count} · ${lastOf(r)}` : lastOf(r)
      const icon = r.kind === 'group' ? r.avatar_url : people[other(r)]?.avatar_url
      show(nameOfRoom(r), body, icon, r.room_id)
    })
  }, [rooms, people, namesLate]) // eslint-disable-line react-hooks/exhaustive-deps

  // live: new and changed messages, reactions, rooms one is added to. The link drops in the background or on a bad
  // network and did not come back, so the list missed new messages and their counts (Alex, 21 Nov: "a message came and
  // nothing shows, show how many he sent"): a dropped link is made again (liveTry), and the list is also asked every
  // 20 s while RoarMe is in front, and whenever it comes back
  const [liveTry, setLiveTry] = useState(0)
  // what came while the link was down (no network, the phone asleep) never arrived live, so it was never told: when the
  // list shows a chat with a newer message than the last one told, its newest message is told now (Alex, 4 Dec)
  const notedAt = useRef(null)
  const lostLink = useRef(false)
  useEffect(() => {
    if (!rooms.length || !freshRooms.current) return
    if (!notedAt.current) { notedAt.current = Object.fromEntries(rooms.map((r) => [r.room_id, r.last_message_at || ''])); return }
    // only after the link was lost while RoarMe was in front: in the background the phone's own notification already told
    const lost = lostLink.current
    if (!document.hidden) lostLink.current = false
    const late = !lost || document.hidden ? [] : rooms.filter((r) => r.unread > 0 && r.last_user && r.last_user !== me.id && r.last_message_at && r.last_message_at > (notedAt.current[r.room_id] || ''))
    rooms.forEach((r) => { if (r.last_message_at && r.last_message_at > (notedAt.current[r.room_id] || '')) notedAt.current[r.room_id] = r.last_message_at })
    late.slice(0, 5).forEach(async (r) => {
      const { data } = await supabase.from('roar_messages').select('*').eq('room_id', r.room_id).is('deleted_at', null).order('created_at', { ascending: false }).limit(1)
      const m = data?.[0]
      if (m && m.user_id !== me.id && !m.file?.imported) notifyRef.current(m)
    })
  }, [rooms]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const off = () => { lostLink.current = true }
    const on = () => { lostLink.current = true; loadRooms(); setLiveTry((n) => n + 1) }
    window.addEventListener('offline', off); window.addEventListener('online', on)
    return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on) }
  }, [loadRooms])
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) loadRooms() }, 20000)
    return () => clearInterval(id)
  }, [loadRooms])
  useEffect(() => {
    let redo = 0
    // removeChannel tells the old link 'CLOSED' too: once this link is let go it asks for nothing, or every remake would
    // ask for the next one 3 s later, for ever (found 22 Dec 2026: 88% of all requests)
    let gone = false
    const ch = supabase.channel(`roar-${me.id}-${liveTry}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages' }, (ev) => {
        listeners.current.forEach((fn) => fn(ev))
        reloadSoon()
        const m = ev.new
        if (ev.eventType === 'UPDATE' && m) fixKept(m)
        if (ev.eventType === 'INSERT' && m && m.user_id !== me.id && !m.file?.imported) { if (notedAt.current) notedAt.current[m.room_id] = m.created_at; notifyRef.current(m) }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_members', filter: `user_id=eq.${me.id}` }, reloadSoon)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_rooms' }, reloadSoon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_reactions' }, (ev) => listeners.current.forEach((fn) => fn(ev)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_pins' }, (ev) => listeners.current.forEach((fn) => fn(ev)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_roles' }, reloadSoon)
      .subscribe((status) => {
        if (gone) return
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          if (!document.hidden) lostLink.current = true
          clearTimeout(redo)
          redo = setTimeout(() => setLiveTry((n) => n + 1), 3000)
        }
        if (status === 'SUBSCRIBED' && liveTry) reloadSoon()
      })
    // back in front with a link that is not joined: make it again
    const back = () => { if (!document.hidden && ch.state !== 'joined') setLiveTry((n) => n + 1) }
    document.addEventListener('visibilitychange', back)
    return () => { gone = true; clearTimeout(redo); document.removeEventListener('visibilitychange', back); supabase.removeChannel(ch) }
  }, [me.id, reloadSoon, liveTry])

  useEffect(() => {
    const ask = () => { pushFirstTap(getPrefs().notifyPreview) }
    document.addEventListener('click', ask, { once: true })
    return () => document.removeEventListener('click', ask)
  }, [])

  const listen = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn) }, [])

  const [songShare, setSongShare] = useState(null) // the song being shared from the big player: { file, roomId, pre }
  const [contactShare, setContactShare] = useState(null) // a contact being shared from its card: { entry, person, pre }
  const contactHold = useRef(null)
  const songHold = useRef(null) // that song, kept while New Group is open, so the sheet comes back with the new group ticked
  const titleOf = useCallback((r) => {
    if (!r) return ''
    if (r.kind === 'group') return r.title
    if (isSavedRoom(r, me.id)) return tr('Saved Messages')
    const other = (r.members || []).find((id) => id !== me.id)
    return nameOf(people[other])
  }, [people, me.id])
  const otherOf = (r) => (r?.kind === 'direct' ? people[(r.members || []).find((id) => id !== me.id)] : null)

  // a chat deleted from one's list stays away until something new is written in it
  // Saved Messages shows while its switch is on, even if it was deleted from the list once (Alex, 5 Dec 2026)
  const visible = rooms.filter((r) => (isSavedRoom(r, me.id) ? prefs.savedChat : (!hidden[r.room_id] || r.last_message_at > hidden[r.room_id])))
  const unreadAll = visible.filter((r) => !r.archived && !r.muted && !(proOn && isDelivered(proKit.map[r.room_id]))).reduce((a, r) => a + (r.unread || 0), 0)
  useEffect(() => {
    document.title = unreadAll ? `(${unreadAll}) RoarMe` : 'RoarMe'
    window.roarDesktop?.setBadge(prefs.badge === false ? 0 : unreadAll) // the count on the app's icon (Mac/Windows app)
    setBadge(prefs.badge === false ? 0 : unreadAll) // and on the Home Screen icon of a phone
  }, [unreadAll, prefs.badge])
  // notifications with RoarMe closed: the server keeps knowing this phone; a tapped notification opens its chat
  useEffect(() => { pushSync(prefs.notifyPreview) }, [prefs.notifyPreview])
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null
    if (!sw) return undefined
    const on = (e) => { if (e.data?.roarOpen) { if (openMailNote(e.data.roarOpen, e.data.to)) return; if (openForAccount(e.data.to, e.data.roarOpen, me.id)) return; setTab('chats'); setActiveId(e.data.roarOpen) } }
    sw.addEventListener('message', on)
    return () => sw.removeEventListener('message', on)
  }, [])
  useEffect(() => onNotificationTap((room, to) => { if (openMailNote(room, to)) return; if (openForAccount(to, room, me.id)) return; setTab('chats'); setActiveId(room); loadRooms(); setTimeout(() => window.dispatchEvent(new Event('roarme-wake')), 60) }), [loadRooms])
  // the list too, when the app comes back from the background
  useEffect(() => {
    let last = 0
    const back = () => { if (document.hidden || Date.now() - last < 1500) return; last = Date.now(); loadRooms() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [loadRooms])
  // no paw in the menu bar any more (Alex, 18 Oct: "I don't need it"); an app that still shows it puts it away
  useEffect(() => {
    const d = window.roarDesktop
    if (d?.getSettings) d.getSettings().then((s) => { if (s?.tray) d.setSetting('tray', false) }).catch(() => {})
  }, [])

  // the folders are the same with Pro on or off (Alex, 22 Nov: "what was made once stays the same; Pro only changes the groups")
  const BUILTIN = [['all', 'All'], ['unread', 'Unread'], ['groups', 'Groups'], ['archived', 'Archived']]
  // PROJECTS, always there (Alex, 22 Nov): not deleted, not renamed; last until it is moved
  // in the order dragged in Settings > Folders (Alex, 16 Oct); a folder not placed yet goes at the end
  const fOrder = prefs.folderOrder || []
  // Archived is always last, held at the bar's right end, and never moved (Alex, 22 Nov: "stuck on the menu, the names go behind it")
  // Unread is a round dot held at the bar's left end (Alex, 23 Nov), so always first and always there
  const fRank = (id) => { if (id === 'archived') return 1e9; if (id === 'unread') return -1; const i = fOrder.indexOf(id); return i < 0 ? 1e3 : i }
  // the ready-made folders can be renamed and, except All, deleted (Alex, 16 Oct)
  const hiddenF = prefs.hiddenFolders || []
  const allFolders = [...BUILTIN.filter(([id]) => id === 'all' || id === 'unread' || !hiddenF.includes(id)).map(([id, name]) => ({ id, name: prefs.folderNames?.[id] || name })), ...myFolders.map((f) => ({ ...f, custom: true })), ...(proFold ? [{ id: 'projects', name: 'PROjects', fixed: true }] : [])]  // ROARMAIL lives in the bar at the foot, right of Messages (Alex, 25 Nov), not among the folders
    .map((f, i) => ({ f, i })).sort((a, b) => fRank(a.f.id) - fRank(b.f.id) || a.i - b.i).map(({ f }) => f)
  const tabsShown = tabDrag?.order ? tabDrag.order.map((id) => allFolders.find((f) => f.id === id)).filter(Boolean) : allFolders
  const editTabs = tabsEdit || picking
  // the folder tabs at the foot as a wheel (Alex, 9 Nov): the chosen folder's pill never moves, it sits in the middle and only
  // takes the width of the word over it while the words turn under it; the row goes round (WHEEL_COPIES copies of the
  // folders, the middle one is the real one, and a settled wheel jumps back to it unseen); the folder that settles in the
  // middle is chosen; both edges fade (styles.css .wheel-box, .tabs-wheel, .wheel-pill)
  // Halo keeps its folders at the foot as a plain bar of words, not the wheel (Alex, 12 Nov)
  const tabsDown = prefs.folderTabs === 'bottom' && prefs.theme !== 'glass' // Glass keeps its folders at the top (Alex, 12 Nov)
  const wheelOn = tabsDown && !q.trim() && !haloish(prefs.theme)
  const wheeling = wheelOn && !editTabs
  const pillRef = useRef(null)
  const wheelBtns = (nav) => [...nav.querySelectorAll(':scope > button[data-tab]')]
  const nearMid = (nav) => {
    const mid = nav.scrollLeft + nav.clientWidth / 2
    let best = null, gap = Infinity
    for (const b of wheelBtns(nav)) { const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid); if (d < gap) { gap = d; best = b } }
    return { best, gap }
  }
  // the word over the pill is the lit one, and the pill takes its width
  const lightMid = (nav, b) => {
    if (!b) return
    for (const x of nav.querySelectorAll(':scope > button.on')) if (x !== b) x.classList.remove('on')
    b.classList.add('on')
    const p = pillRef.current
    if (p) { p.style.setProperty('--lw', `${b.offsetWidth}px`); p.style.setProperty('--lh', `${b.offsetHeight}px`) }
  }
  const twinOf = (nav, b) => nav.querySelector(`:scope > button[data-copy="${WHEEL_MID}"][data-tab="${CSS.escape(b.dataset.tab)}"]`) || b
  // move the row by whole copies so that b's twin in the middle copy stands where b stood: nothing is seen to move
  const toMiddleCopy = (nav, b) => {
    const t = twinOf(nav, b)
    if (t !== b) nav.scrollTo({ left: nav.scrollLeft + t.offsetLeft - b.offsetLeft, behavior: 'instant' })
    return t
  }
  const centreTab = (smooth = true) => {
    const nav = tabsLens.current
    const b = nav?.querySelector(`:scope > button[data-copy="${WHEEL_MID}"][data-tab="${CSS.escape(folder)}"]`) || nav?.querySelector(':scope > button.on')
    if (!nav || !b) return
    const left = b.offsetLeft + b.offsetWidth / 2 - nav.clientWidth / 2
    nav.scrollTo({ left, behavior: smooth && Math.abs(left - nav.scrollLeft) < nav.clientWidth ? 'smooth' : 'instant' })
    if (wheeling) lightMid(nav, b)
  }
  useLayoutEffect(() => { if (wheeling && tab === 'chats') centreTab(false) }, [wheeling, tab]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (wheelOn && tab === 'chats') requestAnimationFrame(() => centreTab(true)) }, [folder, wheelOn, tab, myFolders.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const wheelTimer = useRef(0)
  const wheelFrame = useRef(0)
  const onWheelScroll = (e) => {
    if (!wheeling) return
    const nav = e.currentTarget
    if (!wheelFrame.current) wheelFrame.current = requestAnimationFrame(() => { wheelFrame.current = 0; lightMid(nav, nearMid(nav).best) })
    clearTimeout(wheelTimer.current)
    wheelTimer.current = setTimeout(() => {
      const { best, gap } = nearMid(nav)
      if (!best) return
      if (gap > 2) { nav.scrollTo({ left: best.offsetLeft + best.offsetWidth / 2 - nav.clientWidth / 2, behavior: 'smooth' }); return }
      const t = toMiddleCopy(nav, best)
      lightMid(nav, t)
      if (t.dataset.tab !== folder) { haptic(8); setFolder(t.dataset.tab) }
    }, 140)
  }
  // a tab dragged sideways in the bar: it follows the finger and swaps places as it passes a neighbour's middle
  const tabDown = (e, f) => {
    if (!editTabs || (e.button != null && e.button !== 0) || f.id === 'archived' || f.id === 'unread') return
    const nav = tabsLens.current
    const el = e.currentTarget
    const tail = tabsShown.some((x) => x.id === 'archived') ? ['archived'] : []
    const head = tabsShown.some((x) => x.id === 'unread') ? ['unread'] : []
    let d = { id: f.id, x0: e.clientX, moved: false, order: tabsShown.map((x) => x.id).filter((id) => id !== 'archived' && id !== 'unread'), shift: 0 }
    const move = (ev) => {
      let off = ev.clientX - d.x0 - d.shift
      if (!d.moved) { if (Math.abs(ev.clientX - d.x0) < 6) return; d.moved = true }
      ev.preventDefault()
      if (nav) { const r = nav.getBoundingClientRect(); if (ev.clientX < r.left + 30) nav.scrollLeft -= 8; else if (ev.clientX > r.right - 30) nav.scrollLeft += 8 }
      const btns = [...(nav?.querySelectorAll('button[data-tab]') || [])]
      const at = d.order.indexOf(d.id)
      const next = btns.find((b) => b.dataset.tab === d.order[at + 1]), prev = btns.find((b) => b.dataset.tab === d.order[at - 1])
      if (next && off > next.offsetWidth / 2) { const o = [...d.order]; [o[at], o[at + 1]] = [o[at + 1], o[at]]; d.order = o; d.shift += next.offsetWidth; off -= next.offsetWidth }
      else if (prev && off < -prev.offsetWidth / 2) { const o = [...d.order]; [o[at - 1], o[at]] = [o[at], o[at - 1]]; d.order = o; d.shift -= prev.offsetWidth; off += prev.offsetWidth }
      setTabDrag({ id: d.id, dx: off, order: [...head, ...d.order, ...tail] })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (d.moved) { setPrefs({ folderOrder: [...head, ...d.order, ...tail] }); tabSkip.current = Date.now() }
      setTabDrag(null)
      d = null
    }
    el.setPointerCapture?.(e.pointerId)
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  useEffect(() => { const f = () => setFolder('mail'); window.addEventListener('roarme-mail-open', f); return () => window.removeEventListener('roarme-mail-open', f) }, [])
  useEffect(() => { if (folder !== 'all' && (hiddenF.includes(folder) || (!proFold && (folder === 'projects' || folder === 'direct')) || (!mailOn && folder === 'mail'))) setFolder('all') }, [hiddenF.join(), folder, proFold, mailOn])
  const fits = (r, f) => {
    if (f === 'archived') return r.archived
    if (r.archived) return false
    // a chat marked as unread by hand belongs here too (Alex, 21 Oct), even when its last message is one's own
    if (f === 'unread') return r.unread > 0 || marked.includes(r.room_id) || (prefs.folderExtra?.unread || []).includes(r.room_id)
    if (f === 'groups') return r.kind === 'group' || (prefs.folderExtra?.groups || []).includes(r.room_id)
    if (f === 'projects') return r.kind === 'group' && (!!r.project || !!proKit.map[r.room_id])
    if (f === 'mail') return false
    const mine = myFolders.find((x) => x.id === f)
    if (mine) {
      if ((mine.exclude || []).includes(r.room_id)) return false
      if (mine.rooms.includes(r.room_id)) return true
      const t = mine.types || {}
      if (isSavedRoom(r, me.id)) return false
      return (!!t.private && r.kind !== 'group') || (!!t.groups && r.kind === 'group')
    }
    return true
  }
  /* Each chat in one folder only (Settings > Chat Folders, Alex, 21 Oct): an unread chat sits only in Unread, a chat in a
     folder of one's own only there (the first such folder in the tabs' order), a group otherwise only in Groups, and All
     keeps what is left. Archived stays Archived. Off, a chat shows in every folder it fits, as before. */
  const homeOf = (r) => {
    if (r.archived) return 'archived'
    if (isSavedRoom(r, me.id)) return 'all'
    const has = (id) => allFolders.some((f) => f.id === id)
    if (has('unread') && fits(r, 'unread')) return 'unread'
    if (proOn && fits(r, 'projects')) return 'projects'
    const own = allFolders.find((f) => f.custom && fits(r, f.id))
    if (own) return own.id
    if (has('groups') && fits(r, 'groups')) return 'groups'
    return 'all'
  }
  // with each chat in one folder, Unread is the one folder whose chats All shows too (Alex, 21 Nov: "Unread will be the
  // only folder that shows inside All"); a chat read again goes back to its own folder and leaves All
  const inFolder = (r, f) => {
    // a delivered project lives only in PROjects > Archived Projects (Alex, 26 Nov: "nowhere else"); search still finds it
    if (proOn && f !== 'projects' && isDelivered(proKit.map[r.room_id])) return false
    if (!prefs.folderAlone) return fits(r, f)
    const home = homeOf(r)
    return home === f || (f === 'all' && home === 'unread')
  }
  // the pinned chats in the order they were pinned, then the rest
  const pinnedFirst = (list) => {
    const sv = list.filter((r) => isSavedRoom(r, me.id))
    const rest = sv.length ? list.filter((r) => !isSavedRoom(r, me.id)) : list
    return [...sv, ...rest.filter((r) => pins.includes(r.room_id)).sort((a, b) => pins.indexOf(a.room_id) - pins.indexOf(b.room_id)), ...rest.filter((r) => !pins.includes(r.room_id))]
  }
  const shown = useMemo(() => {
    const t = fold(q.trim())
    const list = visible.filter((r) => (t ? fold(titleOf(r)).includes(t) || fold(otherOf(r)?.username).includes(t.replace(/^@/, '')) : inFolder(r, folder)))
    return pinnedFirst(list)
  }, [visible, folder, q, titleOf, myFolders, pins, proKit.map, proOn, prefs.folderExtra, marked, prefs.folderAlone, prefs.folderOrder, hiddenF.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  // the keyboard's arrows on a computer (Alex, 26 Nov): ← → change folder, ↑ ↓ open the chat above or below in the
  // list; plain arrows only while no field has the cursor, Option / Alt + arrow from anywhere, the writing box too
  const arrowsNow = useRef({})
  arrowsNow.current = { tab, folder, shown, activeId, modal, folders: tabsShown.filter((f) => f.id !== 'unread' && f.id !== 'mail').map((f) => f.id) }
  useEffect(() => {
    const k = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.innerWidth <= 760) return
      const n = arrowsNow.current
      if (n.tab !== 'chats' || n.modal || n.folder === 'mail') return
      const el = document.activeElement
      const typing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      if (typing && !e.altKey) return
      if (document.querySelector('.menu, .menu-list, .ctx, .msg-menu, .modal-back, .lock, .phx, .bw')) return
      e.preventDefault()
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const at = n.folders.indexOf(n.folder), to = n.folders[at + (e.key === 'ArrowRight' ? 1 : -1)]
        if (!to) return
        setFolder(to)
        requestAnimationFrame(() => { const b = document.querySelector(`.tabs-scroll > button[data-tab="${CSS.escape(to)}"]`); if (b) showTab(b) })
        return
      }
      const list = n.shown
      if (!list.length) return
      const at = list.findIndex((r) => r.room_id === n.activeId)
      const go = at < 0 ? (e.key === 'ArrowDown' ? 0 : list.length - 1) : at + (e.key === 'ArrowDown' ? 1 : -1)
      const r = list[go]
      if (!r) return
      arrowOpenAt = Date.now()
      setActiveId(r.room_id)
      requestAnimationFrame(() => document.querySelector(`.rooms:not(.rooms-ghost) .room[data-rid="${CSS.escape(r.room_id)}"]`)?.scrollIntoView({ block: 'nearest' }))
    }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])
  // the chats of another folder, for the page that slides in beside the list while it is dragged
  const listFor = (fid) => {
    const list = visible.filter((r) => inFolder(r, fid))
    return pinnedFirst(list)
  }

  /* On a phone the chat list follows the finger sideways and the next folder slides in beside it, as in
     Telegram (Alex, 21 Oct); let go past a quarter of the width, or flick, and it moves on, else it springs
     back. Past the first or last folder it stretches a little and goes on to the next screen at the foot.
     Native listeners, so a sideways drag can stop the list scrolling and the drag itself never re-renders. */
  const pagerRef = useRef(null)
  // leaving a chat on a phone: the box that had the keyboard is gone without a blur, so the page is told the keyboard
  // is down (html.kb, main.jsx) and goes back to the top; otherwise the bar at the foot hung below the screen (Alex, 21 Oct)
  useEffect(() => {
    if (activeId) return
    const f = document.activeElement
    if (f && f !== document.body && !f.isConnected) f.blur?.()
    document.documentElement.classList.remove('kb')
    window.scrollTo(0, 0)
  }, [activeId])
  const trackRef = useRef(null)
  const [pageDrag, setPageDrag] = useState(null) // { dir, id }: the folder showing beside the list
  const [swipedTo, setSwipedTo] = useState('') // a folder reached by a swipe comes in without the row cascade
  const pagerNow = useRef({})
  const tabSkip = useRef(0)
  // a slow slide on one chat shows Telegram's buttons under it (Alex, 21 Oct): to the left Mute and Delete,
  // to the right Unread and Pin; a quick flick still turns the folder
  const [rowActs, setRowActs] = useState(null) // { id, side: 'left' | 'right', top, h }
  const rowNow = useRef(null) // { el, id }: the chat slid open
  const rowSkip = useRef(0)
  const shutRow = () => {
    const o = rowNow.current
    rowNow.current = null
    if (o?.el) {
      o.el.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1)'; o.el.style.transform = ''
      const acts = o.el.parentElement?.querySelector('.row-acts')
      if (acts) { acts.style.transition = 'width .28s cubic-bezier(.22,1,.36,1), --rm .28s cubic-bezier(.22,1,.36,1)'; acts.style.width = '0px'; acts.style.setProperty('--rm', 0) }
    }
    setTimeout(() => { o?.el?.classList.remove('slid'); if (!rowNow.current) setRowActs(null) }, 280)
  }
  useLayoutEffect(() => {
    const t = trackRef.current
    if (t) { t.style.transition = 'none'; t.style.transform = '' }
  }, [folder])
  useEffect(() => {
    const el = pagerRef.current
    if (!el) return
    let g = null
    const move = (x) => { if (trackRef.current) trackRef.current.style.transform = x ? `translate3d(${x}px,0,0)` : '' }
    const glide = (x, then) => {
      const t = trackRef.current
      if (!t) { then?.(); return }
      t.style.transition = 'transform .32s cubic-bezier(.22,1,.36,1)' // a soft ease-out, no snap
      move(x)
      let done = false
      const fin = () => { if (done) return; done = true; t.removeEventListener('transitionend', fin); then?.() }
      t.addEventListener('transitionend', fin)
      setTimeout(fin, 380)
    }
    // pulled down at the top of the list (Alex, 21 Oct): only that, never together with the sideways drag. With the search
    // closed the list follows the finger with a little resistance and the search opens only past a clear pull, like a
    // magnet; with the search open, the same pull reloads RoarMe (the arrow fills, let go when it is full)
    const PULL_OPEN = 90
    const sheet = (y, ease) => {
      const list = el.querySelector('.rooms')
      if (!list) return
      list.style.transition = ease ? 'transform .3s cubic-bezier(.2,.8,.25,1)' : 'none'
      list.style.transform = y ? `translate3d(0,${y}px,0)` : ''
    }
    const start = (e) => {
      const n = pagerNow.current
      if (e.touches.length !== 1) { g = null; return }
      if (e.target.closest?.('.row-acts')) { g = null; return } // a tap on Mute, Delete, Unread or Pin
      // inside ROARMAIL past its home a slide goes back or on (mail.jsx), never to another folder, even from the empty
      // space under a short page (Alex, 26 Nov: "on the folders a slide right takes me to Messages")
      if (n.folder === 'mail' && n.mailStep && n.mailStep !== 'accs') { g = null; return }
      if (e.target.closest?.('.rmx:not(.rmx-accl)') || (!e.target.closest?.('.rmx-accl') && document.querySelector('.rooms .rmx:not(.rmx-accl)'))) { g = null; return }
      // a call's own slide to Delete starts only at the screen's right edge (Alex, 19 Nov: "from the edge only; in the
      // middle the whole screen moves to another tab"); there the page stays put, and an open Delete is shut first
      if (e.target.closest?.('.call-row') && (e.touches[0].clientX > window.innerWidth - CALL_EDGE || e.target.closest('.call-row.slid, .call-row.armed'))) { g = null; return }
      if (rowNow.current) { shutRow(); rowSkip.current = Date.now(); g = null; return } // a touch anywhere closes the open chat first
      const phone = window.matchMedia('(max-width: 760px)').matches
      g = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', dx: 0, t: Date.now(), lx: e.touches[0].clientX, lt: Date.now(), v: 0,
        side: !n.busy && phone, top: (el.querySelector('.rooms')?.scrollTop || 0) <= 0, open: n.searchOpen, phone, pull: 0,
        // a chat's buttons come out only from the screen's edges (Alex, 19 Dec: "the middle turns the folder, the edges
        // open the buttons"): from the right edge to the left Mute, Delete and Archive, from the left edge to the right
        // Unread and Pin; a slide that starts in the middle always turns the folder
        edge: edgeOf(e.touches[0].clientX),
        rowEl: phone && !n.picking ? e.target.closest?.('.rooms:not(.rooms-ghost) .room[data-rid]') : null }
    }
    const touchMove = (e) => {
      if (!g) return
      const x = e.touches[0].clientX, dx = x - g.x, dy = e.touches[0].clientY - g.y
      if (!g.lock) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return
        g.lock = Math.abs(dx) > Math.abs(dy) * 1.1 ? (g.side ? 'x' : 'none') : 'y'
        if (g.lock === 'x' && g.rowEl && ((g.edge === 'r' && dx < 0) || (g.edge === 'l' && dx > 0))) {
          g.lock = 'row'
          g.rs = dx < 0 ? 'right' : 'left'
          g.w = el.clientWidth || 1
          g.rowEl.classList.remove('pressing', 'held') // a press effect holds its transform and would keep the chat from moving
          g.rowEl.classList.add('slid')
          g.rowEl.style.transition = 'none'
          g.rowEl.style.animation = 'none' // the list's fade-in animation holds transform and would keep the chat from moving
          // the buttons lie under the chat, in its own place in the list: the chat slides off them
          const list = g.rowEl.closest('.rooms'), rr = g.rowEl.getBoundingClientRect(), lr = list.getBoundingClientRect()
          setRowActs({ id: g.rowEl.dataset.rid, side: g.rs, top: rr.top - lr.top + list.scrollTop, h: rr.height })
        }
        if (g.lock === 'x') {
          const n = pagerNow.current
          const at = n.allFolders.findIndex((f) => f.id === n.folder)
          g.w = el.clientWidth || 1
          g.prev = at < 0 ? '' : n.allFolders[at - 1]?.id || ''
          g.next = at < 0 ? '' : n.allFolders[at + 1]?.id || ''
          if (trackRef.current) trackRef.current.style.transition = 'none'
        }
      }
      if (g.lock === 'y') {
        const n = pagerNow.current
        if (dy < -24 && n.searchOpen && !n.searchBusy()) { setSearchOpen(false); g.open = false }
        if (!g.top || dy <= 0 || n.picking) return
        if (e.cancelable) e.preventDefault()
        if (!g.open) {
          g.pull = dy
          sheet(Math.round(56 * (1 - Math.exp(-dy / 110))), false) // the list gives a little, then resists
          if (dy >= PULL_OPEN && !g.felt) { g.felt = true; haptic(8) } // the click of the magnet where it will open
        } else if (g.phone) {
          // the reload wants a long, deliberate pull (Alex, 21 Oct: it got mixed up with the search): the arrow shows after
          // 120 px and is full at 280 px; the list follows with resistance all the way
          sheet(Math.round(90 * (1 - Math.exp(-dy / 200))), false)
          const p = Math.max(0, Math.min(1.15, (dy - 120) / 160))
          if (p >= 1 && !g.felt) { g.felt = true; haptic(8) }
          setPull(Math.round(p * 20) / 20) // in steps: the app is drawn again some 20 times a pull, not on every finger move
        }
        return
      }
      if (g.lock === 'row') {
        if (e.cancelable) e.preventDefault()
        const rs = dx < 0 ? 'right' : 'left'
        if (rs !== g.rs) { g.rs = rs; setRowActs((a) => (a ? { ...a, side: rs } : a)) }
        const W = rowW(rs)
        const a = Math.abs(dx), m = a > W ? W + (a - W) * 0.6 : a // past its place the button at the edge stretches with the finger
        const now = Date.now()
        g.v = (x - g.lx) / Math.max(1, now - g.lt)
        g.lx = x; g.lt = now
        g.dx = dx
        g.rowEl.style.transform = `translate3d(${Math.sign(dx) * m}px,0,0)`
        g.rowEl.style.opacity = a > g.w * ROW_FAR ? '.5' : '' // dimmed past the point where letting go turns the folder
        // a tick as the buttons come out whole, and another past the point where letting go turns the folder (27 Nov)
        const step = a > g.w * ROW_FAR ? 2 : a >= W ? 1 : 0
        if (step !== (g.step || 0)) { if (step > (g.step || 0)) haptic(step === 2 ? 12 : 6); g.step = step }
        const acts = g.rowEl.parentElement?.querySelector('.row-acts')
        if (acts) { acts.style.transition = 'none'; acts.style.width = `${m}px`; acts.style.setProperty('--rm', Math.round(m)) } // --rm: how far out, which grows each button in turn (themes-glass.css)
        return
      }
      if (g.lock !== 'x') return
      if (e.cancelable) e.preventDefault()
      const now = Date.now()
      g.v = (x - g.lx) / Math.max(1, now - g.lt)
      g.lx = x; g.lt = now
      const dir = dx < 0 ? 1 : -1
      const id = dir > 0 ? g.next : g.prev
      if (id && g.shown !== id) { g.shown = id; setPageDrag({ dir, id }) }
      g.dx = id ? dx : dx * 0.3 // no folder that way: it only stretches
      move(g.dx)
    }
    const end = () => {
      if (g?.lock === 'row') {
        const { rowEl, dx, w, v } = g
        g = null
        rowSkip.current = Date.now()
        rowEl.style.opacity = ''
        // both in one slide, by how far and how fast (Alex, 12 Nov): a short one opens the buttons; past half the width, or
        // a quick flick, the chat goes back and the folder turns as it did before (or the next screen in the bar at the foot)
        if (Math.abs(dx) > w * ROW_FAR || (Math.abs(v) > 0.9 && Math.abs(dx) > 70 && Math.sign(v) === Math.sign(dx))) {
          rowNow.current = { el: rowEl }; shutRow()
          const n = pagerNow.current
          if (n.busy) return
          const dir = dx < 0 ? 1 : -1
          if (n.folder === 'mail') return
          const id = n.allFolders[n.allFolders.findIndex((f) => f.id === n.folder) + dir]?.id
          if (id) { haptic(8); setSwipedTo(id); setFolder(id) } else n.goStop(dir)
          return
        }
        if (Math.abs(dx) > 56) {
          // open: the chat and its buttons land on Glass Travel's spring
          const W = rowW(dx < 0 ? 'right' : 'left')
          rowEl.style.transition = 'transform .3s cubic-bezier(.25,1.45,.45,1)'
          rowEl.style.transform = `translate3d(${Math.sign(dx) * W}px,0,0)`
          const acts = rowEl.parentElement?.querySelector('.row-acts')
          if (acts) { acts.style.transition = 'width .3s cubic-bezier(.25,1.45,.45,1), --rm .3s cubic-bezier(.22,1,.36,1)'; acts.style.width = `${W}px`; acts.style.setProperty('--rm', W) }
          rowNow.current = { el: rowEl, id: rowEl.dataset.rid }
        } else { rowNow.current = { el: rowEl }; shutRow() }
        return
      }
      if (g?.lock === 'y') {
        const { pull: pulled, open } = g
        g = null
        if (!open) {
          sheet(0, true)
          // in ROARMAIL a pull reloads at once and comes back to the same page (stay.js), since the mail has no list search (Alex, 25 Nov)
          if (pulled >= PULL_OPEN) { if (pagerNow.current.folder === 'mail') { setPull(2); setTimeout(() => window.location.reload(), 150) } else setSearchOpen(true) }
          return
        }
        // pulled far enough down with the search open: RoarMe reloads, with any new version (Alex, 19 Oct)
        sheet(0, true)
        const p = pagerNow.current.pull
        if (p >= 1) { setPull(2); setTimeout(() => window.location.reload(), 150); return }
        if (p) setPull(0)
        return
      }
      if (!g || g.lock !== 'x') { g = null; return }
      const { dx, w, v, next, prev } = g
      g = null
      const dir = dx < 0 ? 1 : -1
      const id = dir > 0 ? next : prev
      // soft and easy (Alex, 21 Oct): the next folder from a fifth of the width, or any light flick that way
      const far = Math.abs(dx) > w * 0.2 || (Math.abs(v) > 0.25 && Math.abs(dx) > 24 && Math.sign(v) === Math.sign(dx))
      if (!id) {
        glide(0, () => setPageDrag(null))
        if (Math.abs(dx) / 0.3 > 120) pagerNow.current.goStop(dir) // past the last folder: the next screen in the bar at the foot
        return
      }
      if (!far) { glide(0, () => setPageDrag(null)); return }
      haptic(8) // a light tick as the folder changes (Alex, 19 Dec)
      glide(-dir * (w + 8), () => {
        setSwipedTo(id)
        setFolder(id)
        setPageDrag(null)
        setTimeout(() => showTab(document.querySelector('.tabs-scroll > button.on')), 30)
      })
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', touchMove, { passive: false })
    el.addEventListener('touchend', end, { passive: true })
    el.addEventListener('touchcancel', end, { passive: true })
    return () => {
      el.removeEventListener('touchstart', start)
      el.removeEventListener('touchmove', touchMove)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
    }
  }, [tab])

  // messages that match the search, in every chat one is in (the database only gives one's own chats)
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2) { setHits([]); return }
    let alive = true
    const id = setTimeout(async () => {
      const { data } = await supabase.from('roar_messages').select('id, room_id, user_id, body, created_at').filter('body', 'imatch', foldRx(t)).is('deleted_at', null).order('created_at', { ascending: false }).limit(60)
      if (alive) setHits((data || []).filter((h) => !isSealed(h.body) && h.body !== E2E_ON && h.body !== E2E_OFF))
    }, 260)
    return () => { alive = false; clearTimeout(id) }
  }, [q])
  const mark = (s) => {
    const t = q.trim()
    const i = foldKeep(s).indexOf(foldKeep(t))
    if (i < 0) return s
    const a = Math.max(0, i - 24)
    return <>{a > 0 && '…'}{s.slice(a, i)}<mark>{s.slice(i, i + t.length)}</mark>{s.slice(i + t.length, i + t.length + 60)}</>
  }

  const active = rooms.find((r) => r.room_id === activeId) || null
  const openRoom = (id) => { setTab('chats'); setActiveId(id); setModal(''); loadRooms() }
  useEffect(() => { if (activeId && marked.includes(activeId)) setMarked((l) => l.filter((x) => x !== activeId)) }, [activeId]) // eslint-disable-line react-hooks/exhaustive-deps

  // the profile's Mute menu (Alex, 15 Nov): mute for a while or for ever, or unmute, while the profile stays open
  useEffect(() => {
    const f = async (e) => {
      const { room_id: rid, hours = 0, off = false } = e.detail || {}
      if (!rid) return
      const mine = (patch) => supabase.from('roar_members').update(patch).eq('room_id', rid).eq('user_id', me.id)
      if (off) {
        await mine({ muted: false }); mine({ muted_until: null }).then(() => {})
        setMuteUntil((m) => { const n = { ...m }; delete n[rid]; return n }); toast('Sounds on')
      } else {
        await mine({ muted: true }); mine({ muted_until: hours ? new Date(Date.now() + hours * 3600e3).toISOString() : null }).then(() => {})
        setMuteUntil((m) => ({ ...m, [rid]: hours ? Date.now() + hours * 3600e3 : 0 }))
        toast(hours ? `Muted for ${hours >= 24 ? `${hours / 24} day${hours > 24 ? 's' : ''}` : `${hours} hour${hours > 1 ? 's' : ''}`}` : 'Muted forever')
      }
      loadRooms()
    }
    window.addEventListener('roarme-mute', f)
    return () => window.removeEventListener('roarme-mute', f)
  }, [me.id, loadRooms]) // eslint-disable-line react-hooks/exhaustive-deps

  // a mute for a while ends by itself
  useEffect(() => {
    const check = () => {
      const now = Date.now()
      const done = Object.entries(muteUntil).filter(([, t]) => t && t < now).map(([id]) => id)
      if (!done.length) return
      supabase.from('roar_members').update({ muted: false }).in('room_id', done).eq('user_id', me.id).then(() => loadRooms())
      setMuteUntil((m) => { const n = { ...m }; done.forEach((id) => delete n[id]); return n })
    }
    check()
    const id = setInterval(check, 30000)
    return () => clearInterval(id)
  }, [muteUntil, me.id, loadRooms]) // eslint-disable-line react-hooks/exhaustive-deps

  // a long press on a chat on a phone opens the same as a right click (Alex, 19 Oct, like Telegram)
  const press = useRef(null)
  const pressed = useRef(false)
  const closedAt = useRef(0) // the menu closed on a touch outside: the click that follows must not open the chat under it
  const pressStart = (e, r) => {
    const t = e.touches[0]
    pressed.current = false
    clearTimeout(press.current?.timer)
    const row = e.currentTarget
    row.classList.add('pressing') // it sinks under the finger, then pops when the menu opens (Alex, 8 Nov)
    press.current = { x: t.clientX, y: t.clientY, row, timer: setTimeout(() => {
      pressed.current = true
      row.classList.remove('pressing'); row.classList.add('held'); setTimeout(() => row.classList.remove('held'), 450)
      haptic(12)
      setRoomMenu({ r, x: 0, y: 0, sub: '', at: Date.now() })
      // the finger is still down: no word under it gets selected (Alex, 21 Oct)
      const clear = () => window.getSelection?.()?.removeAllRanges()
      clear(); setTimeout(clear, 60); setTimeout(clear, 400)
    }, 450) }
  }
  // a long press on a folder tab opens its menu, like Telegram (Alex, 21 Oct)
  const tabHold = useRef(null)
  const tabPress = (f) => ({
    onTouchStart: (e) => {
      const t = e.touches[0], el = e.currentTarget
      clearTimeout(tabHold.current?.timer)
      tabHold.current = { x: t.clientX, y: t.clientY, fired: false, timer: setTimeout(() => {
        tabHold.current.fired = true
        haptic(12)
        const clear = () => window.getSelection?.()?.removeAllRanges()
        clear(); setTimeout(clear, 60); setTimeout(clear, 400)
        const b = el.getBoundingClientRect()
        const x = Math.max(8, Math.min(b.left, window.innerWidth - 248))
        // tabs at the foot: the menu opens above them, never over the tab itself
        setFolderMenu(b.top > window.innerHeight / 2 ? { f, x, bottom: window.innerHeight - b.top + 8, at: Date.now() } : { f, x, y: b.bottom + 8, at: Date.now() })
      }, 450) }
    },
    onTouchMove: (e) => { const h = tabHold.current, t = e.touches[0]; if (h && !h.fired && Math.hypot(t.clientX - h.x, t.clientY - h.y) > 8) clearTimeout(h.timer) },
    // the finger lifted after the menu opened: the tap the phone makes of it must not close the menu (Alex, 14 Nov: "it
    // shows for a moment and goes when I lift my finger"), so the menu's guard time starts again from this moment
    onTouchEnd: (e) => { const h = tabHold.current; if (!h) return; clearTimeout(h.timer); if (h.fired) setFolderMenu((m) => (m ? { ...m, at: Date.now() } : m)); if (h.fired && isIPhone()) haptic(12); if (h.fired && e.cancelable) e.preventDefault() },
    onTouchCancel: () => clearTimeout(tabHold.current?.timer),
  })
  const deleteFolder = async (f) => {
    if (!f || f.id === 'all') return
    if (!(await sure(`Delete the folder ${f.name}? The chats in it stay.`))) return
    if (f.custom) setMyFolders((list) => list.filter((x) => x.id !== f.id))
    else setPrefs({ hiddenFolders: [...new Set([...(prefs.hiddenFolders || []), f.id])] })
    if (folder === f.id) setFolder('all')
    toast('Folder deleted')
  }
  const muteFolder = async (f) => {
    const ids = listFor(f.id).map((r) => r.room_id)
    if (!ids.length) { toast('No chats in this folder'); return }
    const all = listFor(f.id).every((r) => r.muted)
    const { error } = await supabase.from('roar_members').update({ muted: !all }).eq('user_id', me.id).in('room_id', ids)
    if (error) { toast(errText(error)); return }
    if (all) setMuteUntil((m) => { const n = { ...m }; ids.forEach((id) => delete n[id]); return n })
    toast(all ? 'Sounds on' : 'Muted'); loadRooms()
  }
  const pressMove = (e) => {
    const p = press.current, t = e.touches[0]
    if (p && Math.hypot(t.clientX - p.x, t.clientY - p.y) > 10) { clearTimeout(p.timer); p.row?.classList.remove('pressing'); press.current = null }
  }
  // the finger lifting after a long press must not also tap the menu that just opened
  // the finger lifted after the menu opened: its guard time starts again, so the tap the phone makes of that same press
  // picks nothing in the menu or the preview under the finger (Alex, 14 Nov: "when I lift my finger it picks by itself")
  const pressEnd = (e) => { const was = press.current; clearTimeout(was?.timer); was?.row?.classList.remove('pressing'); press.current = null; if (pressed.current && was) setRoomMenu((m) => (m ? { ...m, at: Date.now() } : m)); if (pressed.current && was && isIPhone() && e?.type === 'touchend') haptic(12); if (pressed.current && was && e?.cancelable) e.preventDefault() } // an iPhone ticks only as the finger lifts; only a press of this very touch holds the tap back (27 Nov: a long press that opened Select left pressed on, and every later tap was swallowed)
  // the menu of a chat in the list (right click, or a long press on a phone), as in Telegram: the screen blurs, the chat's
  // last messages show on a card (a tap on it opens the chat) and the actions sit under it
  const openRoomMenu = (e, r) => {
    e.preventDefault()
    const w = 230, h = 380
    const x = Math.min(e.clientX, window.innerWidth - w - 12)
    // the side menus open to the left when there is no room on the right
    // a right click on a computer: only the menu, at the pointer, with Preview Messages in it (Alex, 22 Nov)
    setRoomMenu({ r, x, y: Math.max(12, Math.min(e.clientY, window.innerHeight - h - 12)), sub: '', flip: x + w + 200 > window.innerWidth, mouse: !window.matchMedia('(pointer: coarse)').matches })
  }
  const roomAct = async (what, arg, from) => {
    const r = from || roomMenu?.r
    setRoomMenu(null)
    if (!r) return
    const mine = (patch) => supabase.from('roar_members').update(patch).eq('room_id', r.room_id).eq('user_id', me.id)
    if (what === 'window') window.open(`${window.location.origin}${window.location.pathname}#c=${r.room_id}`, `roarme-${r.room_id}`, 'popup,width=900,height=780')
    if (what === 'pin') { const on = pins.includes(r.room_id); setPins((l) => (on ? l.filter((x) => x !== r.room_id) : [...l, r.room_id])); toast(on ? 'Unpinned' : 'Pinned to the top') }
    if (what === 'mute') {
      if (r.muted) { await mine({ muted: false }); mine({ muted_until: null }).then(() => {}); setMuteUntil((m) => { const n = { ...m }; delete n[r.room_id]; return n }); toast('Sounds on') }
      else { await mine({ muted: true }); mine({ muted_until: arg ? new Date(Date.now() + arg * 3600e3).toISOString() : null }).then(() => {}); setMuteUntil((m) => ({ ...m, [r.room_id]: arg ? Date.now() + arg * 3600e3 : 0 })); toast(arg ? `Muted for ${arg >= 24 ? `${arg / 24} day${arg > 24 ? 's' : ''}` : `${arg} hour${arg > 1 ? 's' : ''}`}` : 'Muted') }
      loadRooms()
    }
    if (what === 'unread') {
      if (r.unread > 0 || marked.includes(r.room_id)) { await mine({ last_read_at: new Date().toISOString() }); setMarked((l) => l.filter((x) => x !== r.room_id)); toast('Marked as read') }
      else { await mine({ last_read_at: new Date(new Date(r.last_message_at).getTime() - 1000).toISOString() }); setMarked((l) => [...new Set([...l, r.room_id])]); if (activeId === r.room_id) setActiveId(''); toast('Marked as unread') }
      loadRooms()
    }
    if (what === 'preview') setPeek(r)
    if (what === 'archive') { await mine({ archived: !r.archived }); toast(r.archived ? 'Unarchived' : 'Archived'); loadRooms() }
    if (what === 'folder') { setMyFolders((list) => list.map((f) => (f.id === arg ? { ...f, rooms: f.rooms.includes(r.room_id) ? f.rooms.filter((x) => x !== r.room_id) : [...f.rooms, r.room_id] } : f))) }
    if (what === 'newfolder') editFolder('new', [r.room_id])
    // a chat put by hand into Unread or Groups as well as the ones that are there by themselves
    if (what === 'readyfolder') {
      const extra = { ...(prefs.folderExtra || {}) }
      const l = extra[arg] || []
      extra[arg] = l.includes(r.room_id) ? l.filter((x) => x !== r.room_id) : [...l, r.room_id]
      setPrefs({ folderExtra: extra })
    }
    if (what === 'clear') {
      if (!(await sure(`Clear the history of ${titleOf(r)}? It goes for you only. Once everyone in the chat has cleared it, it leaves RoarMe's servers too.`))) return
      const at = new Date().toISOString()
      setCleared((c) => ({ ...c, [r.room_id]: at })); toast('History cleared')
      // the server knows too, so what everyone has cleared is deleted for good (supabase/cleanup.sql)
      mine({ cleared_at: at }).then(() => {})
    }
    if (what === 'delete') {
      // Saved Messages leaves the list by its switch (Settings > Chats), its notes stay
      if (isSavedRoom(r, me.id)) { setPrefs({ savedChat: false }); if (activeId === r.room_id) setActiveId(''); return }
      if (r.kind === 'group') {
        if (!(await sure(`Delete ${titleOf(r)} and leave the group?`))) return
        const { error } = await supabase.rpc('roar_leave', { r: r.room_id })
        if (error) { toast(errText(error)); return }
      } else {
        if (!(await sure(`Delete the chat with ${titleOf(r)} from your list? A new message brings it back.`))) return
        const at = new Date().toISOString()
        setHidden((h) => ({ ...h, [r.room_id]: at })); setCleared((c) => ({ ...c, [r.room_id]: at }))
        mine({ cleared_at: at }).then(() => {})
      }
      if (activeId === r.room_id) setActiveId('')
      setPins((l) => l.filter((x) => x !== r.room_id))
      loadRooms()
    }
  }

  const preview = (r) => {
    // someone writing in this chat right now (Alex, 21 Nov), before anything else
    const tw = typingIn[r.room_id]
    if (tw && tw !== me.id) return <span className="rty">{r.kind === 'group' && people[tw] ? `${nameOf(people[tw]).split(' ')[0]} is typing` : 'typing'}<i /><i /><i /></span>
    if (drafts[r.room_id] && r.room_id !== activeId) return <><span className="draft">Draft:</span> {drafts[r.room_id]}</>
    if (!prefs.listPreview) return ''
    if (cleared[r.room_id] && r.last_message_at <= cleared[r.room_id]) return ''
    if (!r.last_kind) return r.kind === 'group' ? 'Group created' : 'Say hi'
    if (r.last_deleted) return ''
    const who = r.last_user === me.id ? 'You: ' : r.kind === 'group' && people[r.last_user] ? `${nameOf(people[r.last_user]).split(' ')[0]}: ` : ''
    const what = r.last_kind === 'image' ? 'Photo' : r.last_kind === 'voice' ? 'Voice message' : r.last_kind === 'file' ? 'File' : plainText(splitQuote(previewText(r.last_body, r.last_kind)).rest)
    return tmlWord(who + what, false)
  }
  // the Unread dot also counts a chat marked as unread (one each), so it lights for those too (Alex, 23 Nov)
  const folderUnread = (f) => visible.filter((r) => inFolder(r, f.id) && !r.muted).reduce((a, r) => a + (r.unread || (f.id === 'unread' && marked.includes(r.room_id) ? 1 : 0)), 0)
  const uCount = folderUnread({ id: 'unread' })
  const uShown = (uOpen && uCount > 0) || folder === 'unread'
  const tagsOf = (r) => myFolders.filter((f) => f.rooms.includes(r.room_id)).map((f) => f.name)

  // Edit: pick chats, then Read / Archive / Folder / Delete for all of them
  const endPick = () => { setPicking(false); setPicked([]) }
  const pickedRooms = rooms.filter((r) => picked.includes(r.room_id))
  const setMine = (ids, patch) => supabase.from('roar_members').update(patch).in('room_id', ids).eq('user_id', me.id)
  const bulkRead = async () => { await setMine(picked, { last_read_at: new Date().toISOString() }); endPick(); loadRooms() }
  const allArchived = pickedRooms.length > 0 && pickedRooms.every((r) => r.archived)
  const bulkArchive = async () => { await setMine(picked, { archived: !allArchived }); toast(allArchived ? 'Unarchived' : 'Archived'); endPick(); loadRooms() }
  const bulkDelete = async () => {
    if (!(await sure(`Delete ${picked.length === 1 ? 'this chat' : `${picked.length} chats`} from your list? A new message brings it back.`))) return
    const at = new Date().toISOString()
    setHidden((h) => ({ ...h, ...Object.fromEntries(picked.map((id) => [id, at])) }))
    if (picked.includes(activeId)) setActiveId('')
    endPick()
  }
  const addToFolder = (fid) => { setMyFolders((list) => list.map((f) => (f.id === fid ? { ...f, rooms: [...new Set([...f.rooms, ...picked])] } : f))); setModal(''); toast('Added to the folder'); endPick() }

  // Contacts: everyone you share a chat with, the most recently seen first (Alex, 16 Oct, as in Telegram)
  const contacts = useMemo(() => {
    const ids = [...new Set(rooms.flatMap((r) => r.members || []))].filter((id) => id !== me.id)
    const seen = (p) => (onlineNow(p) ? Infinity : p.last_seen ? new Date(p.last_seen).getTime() : 0)
    return ids.map((id) => people[id]).filter(Boolean).sort((a, b) => seen(b) - seen(a) || nameOf(a).localeCompare(nameOf(b)))
  }, [rooms, people, me.id])
  // Tasks (Alex, 18 Oct): the panel stays open while you move between chats, and remembers it on this device
  // a tap on someone in Contacts opens their card (Alex, 21 Oct, like the iPhone's Contacts); favourites come first
  const [card, setCard] = useState('')
  useEffect(() => { const f = (e) => { const id = e.detail?.id; if (!id) return; loadPeople([id]); setCard(id) }; window.addEventListener('roarme-card', f); return () => window.removeEventListener('roarme-card', f) }, [loadPeople])
  useEffect(() => { resumeLive() }, []) // live locations still running carry on (live.js)
  useEffect(() => { startBattery(me); return stopBattery }, [me.id, me.privacy?.battery])
  // back to the chat's profile after a search or an action asked from it
  useEffect(() => { const f = (e) => { if (e.detail) { setTab('chats'); setActiveId(e.detail) } }; window.addEventListener('roarme-goroom', f); return () => window.removeEventListener('roarme-goroom', f) }, [])
  useEffect(() => { const f = () => setModal((m) => (m ? m : 'info')); window.addEventListener('roarme-profile', f); return () => window.removeEventListener('roarme-profile', f) }, [])
  const [favs, setFavs] = useLocal('roarme-fav', [])
  // at most five favourites, all in sight in one row (Alex, 5 Dec: "up to 5, fixed, no scrolling sideways")
  const favCountRef = useRef(0)
  const favFull = () => { if (favCountRef.current < FAV_MAX) return false; toast('Up to 5 favourites. Remove one first.'); return true }
  const [contactSort, setContactSort] = useLocal('roarme-contacts-sort', 'seen') // Contacts: 'seen' (last seen first) or 'name'
  // the address book (book.jsx): kept on the device, fresh from the cloud whenever Contacts is opened
  const [book, setBook] = useState(() => keptBook(me.id))
  // a RoarMe person's address-book entry, or one made from them (the contact card and Share Contact both use it)
  const entryOfPerson = (p) => {
    const had = book.find((x) => x.person === p.id)
    if (had) return had
    const parts = nameOf(p).split(' ')
    return { first_name: parts.shift() || '', last_name: parts.join(' '), person: p.id, notes: p.my_note || '', photo_url: p.my_photo ? p.avatar_url || '' : '', phones: [], emails: [], websites: [], socials: [], addresses: [], groups: [], favourite: favs.includes(p.id) }
  }
  const [bookOpen, setBookOpen] = useState('') // a contact's id: its card
  const [bookEdit, setBookEdit] = useState(null) // {} New Contact, or the contact being edited
  const [bookMerge, setBookMerge] = useState(false) // Merge with iPhone Contact pressed on the card: Edit opens with the merge started
  const [bookIO, setBookIO] = useState(false)
  const [bookGroup, setBookGroup] = useState('')
  useEffect(() => { if (tab === 'contacts') loadBook(me.id).then(setBook).catch(() => {}) }, [tab, me.id])
  // two-way contact sync (Alex, 12 Dec 2026): the first-time question once contacts may be read, then the phone's new and
  // changed contacts at most once a day, on start and back in front; the list takes the result
  useEffect(() => {
    if (!inApp()) return
    const ask = () => { if (document.visibilityState === 'visible') maybeAskSync(me.id).catch(() => {}) }
    const t = setTimeout(ask, 4000)
    const back = () => { if (document.visibilityState === 'visible') syncFromPhone(me.id).catch(() => {}) }
    const fresh = () => setBook(keptBook(me.id))
    window.addEventListener('roarme-contacts-ok', ask)
    window.addEventListener('roarme-book-changed', fresh)
    document.addEventListener('visibilitychange', back)
    return () => { clearTimeout(t); window.removeEventListener('roarme-contacts-ok', ask); window.removeEventListener('roarme-book-changed', fresh); document.removeEventListener('visibilitychange', back) }
  }, [me.id])
  const bookGroups = useMemo(() => [...new Set(book.flatMap((e) => e.groups || []))].sort((a, b) => a.localeCompare(b, 'el', { sensitivity: 'base' })), [book])
  const bookPeople = useMemo(() => new Set(book.map((e) => e.person).filter(Boolean)), [book])
  // the RoarMe people the book links to, also those with no chat with me yet, so their cards say they are on RoarMe
  useEffect(() => { const ids = [...bookPeople].filter((id) => !people[id]); if (ids.length) loadPeople(ids) }, [bookPeople]) // eslint-disable-line react-hooks/exhaustive-deps
  const findPerson = useMemo(() => {
    const f = async (u) => { const { data } = await supabase.from('roar_people').select('*').eq('username', u).maybeSingle(); if (data) loadPeople([data.id]); return data || null }
    f.byId = (id) => people[id] || null
    return f
  }, [people]) // eslint-disable-line react-hooks/exhaustive-deps
  const putBook = (saved) => setBook((l) => (l.some((x) => x.id === saved.id) ? l.map((x) => (x.id === saved.id ? saved : x)) : [...l, saved]))
  // Contacts' rows: the address book, then RoarMe people from my chats who are not in it yet
  const cRows = useMemo(() => {
    const seenOf = (p) => (onlineNow(p) ? Infinity : p.last_seen ? new Date(p.last_seen).getTime() : 0)
    const q = cq.trim()
    const b = book.filter((e) => !bookGroup || (e.groups || []).includes(bookGroup)).map((e) => {
      const p = e.person ? people[e.person] || null : null
      return { key: `b${e.id}`, e, p, name: entryName(e), fav: !!e.favourite || !!(p && favs.includes(p.id)), text: `${entryText(e)} ${p?.username || ''}`, seen: p ? seenOf(p) : -1, sort: sortKey(e) || entryName(e) }
    })
    const r = bookGroup ? [] : contacts.filter((p) => !bookPeople.has(p.id)).map((p) => ({ key: `p${p.id}`, p, name: nameOf(p), fav: favs.includes(p.id), text: `${nameOf(p)} ${p.username}`, seen: seenOf(p), sort: nameOf(p) }))
    const all = [...b, ...r].filter((x) => !q || foldHas(x.text, q))
    const abc = (x, y) => x.sort.localeCompare(y.sort, 'el', { sensitivity: 'base' })
    return all.sort((x, y) => (y.fav - x.fav) || (contactSort === 'name' ? abc(x, y) : (y.seen - x.seen) || abc(x, y)))
  }, [book, bookGroup, bookPeople, contacts, people, favs, cq, contactSort])
  favCountRef.current = book.filter((e) => e.favourite || (e.person && favs.includes(e.person))).length + contacts.filter((p) => !bookPeople.has(p.id) && favs.includes(p.id)).length
  const [contactsMenu, setContactsMenu] = useState('') // Contacts' ⋯ ('sort') or + ('add') menu open
  // a long press on a contact: the calls' capsule of round buttons over the row (Alex, 27 Nov)
  const [cHold, setCHold] = useState(null) // { key, at, out }
  const cHoldT = useRef(null)
  const cHoldAt = useRef(0)
  const cHoldShut = useRef(0)
  const cHoldOpen = (key) => { cHoldAt.current = Date.now(); setCHold({ key, at: Date.now() }); haptic(12) }
  const cHoldClose = () => setCHold((h) => (h ? { ...h, out: true } : h))
  useEffect(() => {
    if (!cHold) return undefined
    if (cHold.out) { const t = setTimeout(() => setCHold(null), 220); return () => clearTimeout(t) }
    const off = (e) => { if (Date.now() - cHold.at < 450) return; if (!e.target.closest?.('.call-cap.hold')) { cHoldShut.current = Date.now(); cHoldClose() } }
    document.addEventListener('pointerdown', off, true)
    return () => document.removeEventListener('pointerdown', off, true)
  }, [cHold])
  const cardPerson = card ? people[card] : null
  const showTasks = (v) => { setTasksOpen(v); try { localStorage.setItem('roarme-tasks', v ? '1' : '0') } catch { /* private window */ } }
  // on a phone the swipe runs on through the bar at the foot (Alex, 19 Oct): Contacts · Calls · Messages and its folders ·
  // Tasks and its tabs · Settings. Coming into Messages or Tasks from the right lands on its last folder or tab.
  const goStop = (dir) => {
    // the same order as the bar: Mail stands between Messages and Settings while it is on (Alex, 25 Nov)
    const stops = ['contacts', ...(prefs.callsTab ? ['calls'] : []), 'chats', ...(mailOn ? ['mail'] : []), ...(tasksOn ? ['tasks'] : []), 'settings']
    const cur = tasksOpen ? 'tasks' : tab === 'media' ? 'settings' : tab === 'chats' && folder === 'mail' && mailOn ? 'mail' : tab
    // Calls' All | Missed come before the pages beside it (Alex, 27 Nov): a slide goes All > Missed > Messages and back
    if (cur === 'calls' && !tasksOpen) {
      if (dir > 0 && callsFilter === 'all') { haptic(8); setCallsFilter('missed'); return }
      if (dir < 0 && callsFilter === 'missed') { haptic(8); setCallsFilter('all'); return }
    }
    const next = stops[stops.indexOf(cur) + dir]
    if (!next) return
    haptic(8)
    if (next === 'tasks') { try { localStorage.setItem('roarme-tasks-tab', dir > 0 ? 'all' : 'done') } catch { /* private window */ } showTasks(true); return }
    if (tasksOpen) showTasks(false)
    if (next === 'mail') { setTab('chats'); setFolder('mail'); return }
    setTab(next)
    if (next === 'calls') setCallsFilter(dir > 0 ? 'all' : 'missed')
    if (next === 'chats') {
      // back from Mail: the folder one left for it (Alex, 25 Nov: it landed on Archived); otherwise the near end of the folders
      if (cur === 'mail') { setFolder(mailBack.current && mailBack.current !== 'mail' ? mailBack.current : 'all'); return }
      // coming from Calls or Contacts lands on All, never on Unread; Unread is a slide right from All (Alex, 27 Nov)
      if (dir > 0) { setFolder('all'); return }
      const f = allFolders[allFolders.length - 1]; if (f) setFolder(f.id)
    }
  }
  const goStopRef = useRef(null)
  goStopRef.current = goStop
  useEffect(() => { const f = (e) => goStopRef.current?.(e.detail > 0 ? 1 : -1); window.addEventListener('roarme-stop', f); return () => window.removeEventListener('roarme-stop', f) }, [])
  pagerNow.current = { allFolders, folder, mailStep, busy: picking || tabsEdit || !!q.trim(), picking, searchOpen: searchOpen || !!q.trim(), searchBusy, pull, goStop } // what the drags on the list read
  const stopSwipe = useRef(null)
  const onStopTouch = {
    // a call's own slide to Delete (from the screen's right edge, or on a call whose Delete is out) is the call's alone:
    // the screen does not turn under it (Alex, 19 Nov: "it neither deletes nor stays, it goes to the next page")
    onTouchStart: (e) => { const callSlide = e.target.closest?.('.call-row') && (e.touches[0]?.clientX > window.innerWidth - CALL_EDGE || e.target.closest('.call-row.armed, .call-row.slid')); stopSwipe.current = tab !== 'chats' && tab !== 'media' && e.touches.length === 1 && !callSlide && !e.target.closest('.tabs, input, .seg') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null },
    onTouchMove: (e) => { const st = stopSwipe.current; if (st) { st.lx = e.touches[0].clientX; st.ly = e.touches[0].clientY } },
    onTouchEnd: (e) => {
      const st = stopSwipe.current
      stopSwipe.current = null
      if (!st || !window.matchMedia('(max-width: 760px)').matches) return
      const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y
      if (Math.abs(dx) >= 60 && Math.abs(dx) >= Math.abs(dy) * 1.5) goStop(dx < 0 ? 1 : -1)
    },
    // the iPhone cancels a touch it hands to the page's scrolling: a clear sideways slide still turns the screen
    onTouchCancel: () => {
      const st = stopSwipe.current
      stopSwipe.current = null
      if (!st || st.lx == null || !window.matchMedia('(max-width: 760px)').matches) return
      const dx = st.lx - st.x, dy = st.ly - st.y
      if (Math.abs(dx) >= 60 && Math.abs(dx) >= Math.abs(dy) * 1.5) goStop(dx < 0 ? 1 : -1)
    },
  }
  const tasksKit = useTasks(me, loadPeople, (kind, t) => { const s = taskNotice(kind, t, peopleRef.current, () => showTasks(true)); if (s) toast(s) })
  // Tasks is off until turned on in Settings (Alex, 7 Nov); whoever already has tasks keeps it, once, without asking
  useEffect(() => {
    if (prefs.tasksTab || !tasksKit.tasks.length || !inThemeLab(me)) return
    try { if ('tasksTab' in (JSON.parse(localStorage.getItem('roarme-prefs')) || {})) return } catch { /* private window */ }
    setPrefs({ tasksTab: true })
  }, [prefs.tasksTab, tasksKit.tasks.length])
  // turned off: the panel closes too
  useEffect(() => { if (!tasksOn && tasksOpen) showTasks(false) }, [tasksOn]) // eslint-disable-line react-hooks/exhaustive-deps
  const chatWith = async (p) => {
    const r = rooms.find((x) => x.kind === 'direct' && (x.members || []).includes(p.id))
    if (r) { setTab('chats'); setActiveId(r.room_id); return }
    const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id })
    if (error) toast(errText(error)); else openRoom(data)
  }
  // Wish on the birthday bar: their chat opens with "Happy birthday! 🎂" waiting in the writing box (Alex, 20 Nov)
  const wishBirthday = async (p) => {
    const putDraft = (id) => { try { const d = JSON.parse(localStorage.getItem('roarme-drafts')) || {}; if (!d[id]) { d[id] = 'Happy birthday! 🎂'; localStorage.setItem('roarme-drafts', JSON.stringify(d)) } } catch { /* private window */ } }
    const r = rooms.find((x) => x.kind === 'direct' && (x.members || []).includes(p.id))
    if (r) { putDraft(r.room_id); setTab('chats'); setActiveId(r.room_id); return }
    const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id })
    if (error) { toast(errText(error)); return }
    putDraft(data); openRoom(data)
  }
  // a tap on someone's picture or name in a group goes to my chat with them, made if there is none (Alex, 19 Nov)
  const chatWithRef = useRef(chatWith)
  chatWithRef.current = chatWith
  useEffect(() => { const f = (e) => { const id = e.detail?.id; if (id && id !== me.id) chatWithRef.current(peopleRef.current[id] || { id }) }; window.addEventListener('roarme-dm', f); return () => window.removeEventListener('roarme-dm', f) }, [me.id])
  // voice and video calls (round 3): one call at a time, two people
  const { startCall, screen: callScreen } = useCalls({ me, people: peopleRef, loadPeople, toast })
  const directWith = (p) => rooms.find((r) => r.kind === 'direct' && (r.members || []).includes(p.id))?.room_id || null
  // Add Person in a call (Alex, 6 Dec 2026): the share list of people over the call screen (AddToCall)
  const [callAdd, setCallAdd] = useState(null) // { peer, video }
  useEffect(() => { const f = (e) => setCallAdd(e.detail || null); window.addEventListener('roarme-call-add', f); return () => window.removeEventListener('roarme-call-add', f) }, [])
  // a tap on a RoarMe call in the iPhone's Phone app Recents calls that person back (callkit.js takeRedial, Alex, 6 Dec 2026)
  const redialRef = useRef(null)
  redialRef.current = async () => {
    const r = takeRedial()
    if (!r) return
    let id = callNameId(r.handle)
    if (!id) id = Object.values(peopleRef.current || {}).find((x) => x && nameOf(x) === r.handle)?.id || null
    if (!id) {
      const { data: c } = await supabase.from('roar_contacts').select('person').eq('owner', me.id).eq('nickname', r.handle).limit(1)
      id = c?.[0]?.person || null
    }
    if (!id) {
      const { data: p } = await supabase.from('roar_people').select('id').or(`display_name.eq.${JSON.stringify(r.handle)},username.eq.${JSON.stringify(r.handle)}`).limit(1)
      id = p?.[0]?.id || null
    }
    if (!id) { toast("Couldn't find this person on RoarMe"); return }
    let p = peopleRef.current?.[id]
    if (!p) { await loadPeople([id]); p = peopleRef.current?.[id] }
    if (!p) { const { data } = await supabase.from('roar_people').select('*').eq('id', id).maybeSingle(); p = data }
    if (p) startCall(p, directWith(p), r.video)
  }
  useEffect(() => {
    const go = () => setTimeout(() => redialRef.current?.(), 600)
    go()
    window.addEventListener('roarme-redial', go)
    return () => window.removeEventListener('roarme-redial', go)
  }, [])
  // the (i) of a call (Alex, 19 Nov): the person's page, the same as a tap on the name in a chat. The chat opens under it
  // (so everything the page does works) and Back from the page comes back to Calls; with no chat with them, their card
  const infoBack = useRef(false)
  // the profile page goes by itself when one goes elsewhere (Alex, 21 Nov: "it stays wherever I go"): a copy of it slides
  // out of the pane while the new place shows
  const infoAt = useRef(null)
  useEffect(() => {
    if (modal !== 'info') { infoAt.current = null; return }
    if (!infoAt.current) { infoAt.current = { id: activeId, tab }; return }
    if (infoAt.current.id === activeId && infoAt.current.tab === tab) return
    const page = document.querySelector('.modal-back.as-page')
    if (page && page.parentNode) {
      const ghost = page.cloneNode(true)
      ghost.classList.add('pf-leave')
      ghost.style.pointerEvents = 'none'
      page.parentNode.appendChild(ghost)
      setTimeout(() => ghost.remove(), 320)
    }
    infoBack.current = false
    infoAt.current = null
    setModal('')
  }, [modal, activeId, tab])
  const infoFromCalls = (p, roomId) => {
    const id = (roomId && rooms.some((r) => r.room_id === roomId) && roomId) || directWith(p)
    if (!id) { window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: p.id } })); return }
    infoBack.current = true
    setActiveId(id)
    setTimeout(() => setModal('info'), 40) // after the chat's pane is on screen, so the page slides into it
  }
  const callRoom = (r, video) => {
    if (!r || r.kind !== 'direct') { toast('Group calls come later; for now calls are between two people'); return }
    startCall(otherOf(r), r.room_id, video)
  }
  const calls = useMemo(() => {
    const ids = [...new Set(rooms.filter((r) => r.kind === 'direct').flatMap((r) => r.members || []))].filter((id) => id !== me.id)
    return ids.map((id) => people[id]).filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
  }, [rooms, people, me.id])

  // one row of the chat list; `ghost` is the copy in the folder sliding in beside the list, never pressed
  // a chat in the list is kept as it was while nothing it shows has changed: typing (the draft is saved every few
  // moments), a toast or a message in another chat no longer draws every chat in the list again (Alex, 21 Oct)
  const roomRows = useRef(new Map())
  const roomRow = (r, ghost = false) => {
    const other = otherOf(r)
    const key = [r, other, dotOf(other), other?.status_text, other?.status_emoji, titleOf(r), picked.includes(r.room_id), picking, r.room_id === activeId, roomMenu?.r.room_id === r.room_id, prefs,
      drafts[r.room_id], cleared[r.room_id], people[r.last_user] ? nameOf(people[r.last_user]) : '', officialIds.includes(other?.id),
      marked.includes(r.room_id), pins.includes(r.room_id), tagsOf(r).join('\n'), typingIn[r.room_id] || '']
    const id = `${r.room_id}${ghost ? ' ghost' : ''}`
    const had = roomRows.current.get(id)
    if (had && key.every((x, j) => x === had.key[j])) return had.el
    const el = drawRoom(r, ghost)
    roomRows.current.set(id, { key, el })
    return el
  }
  const drawRoom = (r, ghost) => {
    const other = otherOf(r)
    const isPicked = picked.includes(r.room_id)
    if (ghost) {
      return (
        <div key={r.room_id} className="room" aria-hidden="true">
          <Avatar src={r.kind === 'group' ? r.avatar_url : other?.avatar_url} name={titleOf(r)} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} online={dotOf(other)} size={prefs.listPreview ? 54 : 48} />
          <span className="room-main">
            <span className="room-top"><strong>{tmlWord(titleOf(r))}</strong></span>
            <span className="room-bottom"><span className="room-prev">{preview(r)}</span>{r.unread > 0 && <span className={`badge${r.muted ? ' quiet' : ''}`}>{r.unread}</span>}</span>
          </span>
        </div>
      )
    }
    return (
      <button key={r.room_id} type="button" data-rid={r.room_id} className={`room${r.room_id === activeId && !picking ? ' on' : ''}${isPicked ? ' picked' : ''}${roomMenu?.r.room_id === r.room_id ? ' menu-on' : ''}`} onClick={() => { if (pressed.current) { pressed.current = false; return } if (Date.now() - rowSkip.current < 450) return; if (Date.now() - closedAt.current < 500) return; if (picking) setPicked((l) => (isPicked ? l.filter((x) => x !== r.room_id) : [...l, r.room_id])); else setActiveId(r.room_id) }} onContextMenu={(e) => !picking && openRoomMenu(e, r)}
        onTouchStart={(e) => { if (picking) { pressed.current = false; return } pressStart(e, r) }} onTouchMove={pressMove} onTouchEnd={pressEnd} onTouchCancel={pressEnd}>
        {picking && <span className={`tick${isPicked ? ' on' : ''}`} />}
        <Avatar src={r.kind === 'group' ? r.avatar_url : other?.avatar_url} name={titleOf(r)} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} online={dotOf(other)} size={prefs.listPreview ? 54 : 48} />
        <span className="room-main">
          <span className="room-top"><strong>{tmlWord(titleOf(r))}{r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL}</strong>{prefs.listPreview && r.last_message_at && <small data-raw="">{listTime(r.last_message_at)}</small>}</span>
          <span className="room-bottom"><span className="room-prev">{proOn && proKit.map[r.room_id] && <ProChip p={proKit.map[r.room_id]} />}{preview(r)}</span>{r.muted && <span className="room-muted" title="Muted">{I.bell}</span>}{r.mentions > 0 && <span className="badge at" title="You were mentioned">@</span>}{r.unread > 0 ? <span key={r.unread} className={`badge${r.muted ? ' quiet' : ''}${prefs.peekBadge ? ' peekable' : ''}`} onClick={prefs.peekBadge ? (e) => { e.stopPropagation(); setPeek(r) } : undefined} title={prefs.peekBadge ? 'Preview' : undefined}>{r.unread}</span> : marked.includes(r.room_id) ? <span className={`badge dot${r.muted ? ' quiet' : ''}`} /> : pins.includes(r.room_id) ? <span className="room-pin" title="Pinned">{I.pin}</span> : null}{r.last_user === me.id && !r.last_deleted && !(r.unread > 0) && !marked.includes(r.room_id) && !isSavedRoom(r, me.id) && <i className={`ticks list-ticks${r.seen ? ' seen' : ''}`} title={r.seen ? 'Seen' : 'Sent'}>{r.seen ? I.ticks : I.tick1}</i>}</span>
          {prefs.folderTags && tagsOf(r).length > 0 && <span className="room-tags">{tagsOf(r).map((t) => <span key={t}>{t}</span>)}</span>}
        </span>
      </button>
    )
  }

  // the open chat is drawn again only when something it is given has changed: its hands below stay the same from one
  // redraw of the app to the next (they always do what the app means now), and its roles are the same list while
  // they are the same roles (Alex, 21 Oct: RoarMe lighter; a toast or a chat elsewhere no longer redraws the open one)
  const roomHands = useRef({})
  roomHands.current = {
    onInfo: () => setModal('info'), onBack: () => setActiveId(''), onAct: (what, arg) => roomAct(what, arg, active),
    onNewGroup: (p) => { setGroupWith(p); setModal('newgroup') }, onTasks: () => showTasks(true),
    onUnblock: () => unblock(otherOf(active)?.id), onCall: (v) => callRoom(active, v),
  }
  const hands = useMemo(() => Object.fromEntries(Object.keys(roomHands.current).map((k) => [k, (...a) => roomHands.current[k](...a)])), [])
  const activeRoles = useRef([])
  const nowRoles = roles.filter((g) => g.room_id === active?.room_id)
  if (JSON.stringify(nowRoles) !== JSON.stringify(activeRoles.current)) activeRoles.current = nowRoles

  return (
    <div className={`app${intro ? ' intro' : ''}${tasksOpen ? ' tasks-open' : ''}`} style={{ '--side-w': `${sideW}px` }}>
      <span className="side-grip" onPointerDown={drag} onDoubleClick={() => { setSideW(370); try { localStorage.setItem('roarme-side', '370') } catch { /* private window */ } }} title="Drag to widen, double-click to reset" />
      <aside className={`side${mailOn && folder === 'mail' ? ' mail-env' : ''}${mailSlide ? ` mail-${mailSlide}` : ''}`}>
        <div className="side-col" {...onStopTouch}>
        <div className="side-head">
          {inMail ? (
            // inside ROARMAIL the head's own ⋯ is Edit Mailboxes and its + is New Mail (Alex, 25 Nov, from Apple Mail)
            <span className="mail-hl">
            {(mailBack2 || (mailStep && mailStep !== 'accs')) && <button type="button" className="round mail-hback" aria-label="Back" title="Back" data-back="" onClick={() => { if (mailCanBack()) mailBackNow(); else window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'up' } })) }}>{MAIL_I.back}</button>}
            <button type="button" className={`pill-btn head-edit${mailEdit ? ' on' : ''}`} aria-label={mailEdit ? 'Done' : 'Edit Mailboxes'} title={mailEdit ? 'Done' : 'Edit Mailboxes'} onClick={() => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'edit' } }))}><span className="he-word">{mailEdit ? 'Done' : 'Edit'}</span><span className="he-ico">{mailEdit ? I.check : DOTS3}</span></button></span>
          ) : tab === 'calls' && !picking && !tabsEdit ? (
            <button type="button" className={`pill-btn head-edit${callsEdit ? ' on' : ''}`} aria-label={callsEdit ? 'Done' : 'Edit calls'} title={callsEdit ? 'Done' : 'Edit'} onClick={() => { setPlus(false); setCallsEdit((v) => !v) }}><span className="he-word">{callsEdit ? 'Done' : 'Edit'}</span><span className="he-ico">{callsEdit ? I.check : DOTS3}</span></button>
          ) : tab === 'contacts' && !picking && !tabsEdit ? (
            // on Contacts the same ⋯ sorts the list (Alex, 14 Nov, from Telegram's Contacts: "on the buttons themselves")
            <span className="plus-wrap">
              <button type="button" className={`pill-btn head-edit${contactsMenu === 'sort' ? ' on' : ''}`} aria-label="Sort contacts" title="Sort" onClick={() => { setPlus(false); setContactsMenu((v) => (v === 'sort' ? '' : 'sort')) }}><span className="he-word">Sort</span><span className="he-ico">{DOTS3}</span></button>
              {contactsMenu === 'sort' && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setContactsMenu('')} />
                  <div className="menu menu-left contacts-sort">
                    {/* the chosen sort in the accent, no tick (Alex, 22 Nov: "not the tick, something minimal"); Import and Export under a line */}
                    {[['seen', 'by Last Seen'], ['name', 'by Name']].map(([k, l]) => <button key={k} type="button" className={`csort${contactSort === k ? ' on' : ''}`} onClick={() => { setContactSort(k); setContactsMenu('') }}><span>{l}</span></button>)}
                    <hr />
                    <button type="button" onClick={() => { setContactsMenu(''); setBookIO(true) }}><span>Import and Export</span></button>
                  </div>
                </>
              )}
            </span>
          ) : (
            <button type="button" className="pill-btn head-edit" aria-label={picking || tabsEdit ? 'Done' : 'Edit'} title={picking || tabsEdit ? 'Done' : 'Edit'} onClick={() => { setPlus(false); if (picking || tabsEdit) { endPick(); setTabsEdit(false) } else { setTab('chats'); setPicking(true) } }}><span className="he-word">{picking || tabsEdit ? 'Done' : 'Edit'}</span><span className="he-ico">{picking || tabsEdit ? I.check : DOTS3}</span></button>
          )}
          <span className="side-brand">{picking ? (picked.length ? `${picked.length} selected` : 'Select chats') : tab === 'calls' ? (
            // on Calls the head holds All | Missed in place of the name (Alex, 14 Nov, from the iPhone's Phone app)
            <Lens className="seg calls-seg" dep={callsFilter}>{[['all', 'All'], ['missed', 'Missed']].map(([k, l]) => <button key={k} type="button" className={callsFilter === k ? 'on' : ''} onClick={() => setCallsFilter(k)}>{l}</button>)}</Lens>
          ) : <Wordmark b={mailOn && tab === 'chats' && folder === 'mail' ? 'MAIL' : 'ME'} />}</span>
          {picking ? (
            <button type="button" className="pill-btn" onClick={() => setPicked(picked.length === shown.length && shown.length ? [] : shown.map((r) => r.room_id))}>{picked.length === shown.length && shown.length ? 'None' : 'All'}</button>
          ) : (
            <span className="side-acts">
            <span className="plus-wrap">
              {inMail && <button type="button" className="round head-mailsearch" aria-label="Search Mail" title="Search Mail" onClick={() => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'search' } }))}>{I.search}</button>}
              {inMail ? <button type="button" className="round head-newmail" aria-label="New Message" title="New Message" onClick={() => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'new' } }))}>{I.plus}</button>
              : tab === 'calls' && callsEdit ? <button type="button" className="pill-btn calls-del-all" onClick={() => setCallsClear((n) => n + 1)}>Delete All</button> : (
              <button type="button" className={`round${plus || contactsMenu === 'add' ? ' on' : ''}`} onClick={() => { if (tab === 'calls') { setPlus(false); setModal('newcall'); return } if (tab === 'contacts') { setPlus(false); setContactsMenu((v) => (v === 'add' ? '' : 'add')) } else setPlus((v) => !v) }} aria-label="New" title={tab === 'contacts' ? 'New contact or invite' : 'New chat, group or folder'}>{I.plus}</button>
              )}
              {tab === 'contacts' && contactsMenu === 'add' && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setContactsMenu('')} />
                  <div className="menu">
                    <button type="button" onClick={() => { setContactsMenu(''); setBookEdit({}) }}>{I.addPerson}<span>New Contact</span></button>
                    <button type="button" onClick={() => { setContactsMenu(''); setModal('findpeople') }}>{I.search}<span>Find People</span></button>
                    <button type="button" onClick={() => { setContactsMenu(''); setModal('invite') }}>{I.link}<span>Invite Friends</span></button>
                    {/* someone's RoarMe QR, read with the camera, opens the chat with them (Alex, 6 Dec 2026) */}
                    <button type="button" onClick={() => { setContactsMenu(''); setModal('scanqr') }}>{QR_I}<span>Scan QR Code</span></button>
                    {/* inside the iPhone app: who of the phone's contacts is on RoarMe (Alex, 14 Nov: on the +, not a bar in the list) */}
                  </div>
                </>
              )}
              {plus && tab !== 'contacts' && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setPlus(false)} />
                  <div className="menu">
                    <button type="button" onClick={() => { setPlus(false); setModal('newchat') }}>{I.person}<span>New chat</span></button>
                    <button type="button" onClick={() => { setPlus(false); setModal('newgroup') }}>{I.people}<span>New group</span></button>
                    <button type="button" onClick={() => { setPlus(false); editFolder('new') }}>{I.folder}<span>New folder</span></button>
                    {myFolders.length > 0 && <button type="button" onClick={() => { setPlus(false); openFolders() }}>{I.edit}<span>Edit folders</span></button>}
                  </div>
                </>
              )}
            </span>
            </span>
          )}
        </div>
        {/* on a phone the list and a chat are separate screens: the bar shows on the list too */}
        {(tab !== 'chats' || !!q.trim()) && <NowPlaying className="in-side" onOpen={(id) => { setTab('chats'); setActiveId(id) }} />}
        {tab === 'chats' && (
          <>
            {/* no search over ROARMAIL: a pull down there does not bring it (Alex, 25 Nov) */}
            <div className={`search-wrap${(searchOpen || q.trim()) && !(mailOn && folder === 'mail') ? ' open' : ''}`}><div>
              <label className="search">{I.search}<input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" tabIndex={searchOpen ? 0 : -1}
                onBlur={() => { if (!q.trim()) setTimeout(() => setSearchOpen(false), 1200) }}
                onKeyDown={(e) => { if (e.key === 'Escape') { setQ(''); e.currentTarget.blur(); setSearchOpen(false) } }} /></label>
            </div></div>
            <div className={`rooms-area${tabsDown && !q.trim() ? ' bottom' : ''}`} onWheel={onListWheel}>
            {!q.trim() && !(mailOn && folder === 'mail') && (
              <div className={`wheel-box${wheeling ? ' on' : ''}${uCount > 0 ? ' u-has' : ''}${folder === 'all' ? ' u-all' : ''}${uShown ? ' u-open' : ''}`}
                onTouchStart={(e) => { const t = e.touches[0]; uTouch.current = e.touches.length === 1 && !editTabs ? { x: t.clientX, y: t.clientY, sl: tabsLens.current?.scrollLeft || 0 } : null }}
                onTouchEnd={(e) => { const u = uTouch.current; uTouch.current = null; if (!u) return; const t = e.changedTouches[0], dx = t.clientX - u.x, dy = t.clientY - u.y; if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return; if (dx > 0 && u.sl <= 2 && uCount > 0 && !uShown) { haptic(8); setUOpen(true) } else if (dx < 0 && uShown && u.x < 140) { setUOpen(false); if (folder === 'unread') setFolder('all') } }}>
              {!wheeling && <button ref={uPop} type="button" className={`round u-pop${folder === 'unread' ? ' u-on' : ''}`} aria-label={uCount > 0 ? `Unread, ${uCount}` : 'Unread'} title="Unread" tabIndex={uShown ? 0 : -1}
                onClick={() => { if (!uShown) { setUOpen(true); return } haptic(8); setFolder(folder === 'unread' ? 'all' : 'unread') }}><i className="u-son" aria-hidden="true" /><i className="u-son" aria-hidden="true" />{uCount > 0 ? <b key={uCount}>{uCount > 99 ? '99+' : uCount}</b> : <i className="u-core" aria-hidden="true" />}</button>}
              {wheeling && <i ref={pillRef} className="tabs lens lens-on wheel-pill" aria-hidden="true" />}
              <nav ref={tabsLens} className={`tabs lens tabs-scroll${editTabs ? ' editing' : ''}${wheeling ? ' tabs-wheel' : ''}`} data-travel="" onScroll={onWheelScroll} onWheel={(e) => { const el = e.currentTarget; if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY }}>
                {(wheeling ? Array.from({ length: WHEEL_COPIES }, (_, k) => k) : [WHEEL_MID]).flatMap((k) => tabsShown.filter((f) => wheeling || f.id !== 'unread').map((f) => {
                  const twin = k !== WHEEL_MID
                  const n = folderUnread(f)
                  const dragged = tabDrag?.id === f.id
                  return <button key={`${k}:${f.id}`} type="button" data-tab={f.id} data-copy={k} title={f.name} aria-hidden={twin || undefined} tabIndex={twin ? -1 : undefined} className={`${folder === f.id && !twin ? 'on' : ''}${dragged ? ' tab-dragging' : ''}`} style={dragged ? { transform: `translateX(${tabDrag.dx}px)` } : undefined}
                    {...(editTabs ? { onPointerDown: (e) => tabDown(e, f) } : tabPress(f))} onClick={(e) => { if (Date.now() - tabSkip.current < 400) return; if (f.id === 'all' && (folder === 'all' || folder === 'unread') && uCount > 0 && window.matchMedia('(hover: hover) and (pointer: fine)').matches) { setUOpen((o) => !(o || folder === 'unread')); if (folder === 'unread') setFolder('all'); return } setFolder(f.id); if (wheeling) { const nav = tabsLens.current, t = toMiddleCopy(nav, e.currentTarget); nav.scrollTo({ left: t.offsetLeft + t.offsetWidth / 2 - nav.clientWidth / 2, behavior: 'smooth' }) } else showTab(e.currentTarget) }} onContextMenu={(e) => { e.preventDefault(); setFolderMenu({ f, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 160) }) }}><span className="tab-ico">{f.id === 'all' ? I.chats : f.id === 'unread' ? I.unread : f.id === 'groups' ? I.people : f.id === 'direct' ? I.person : f.id === 'projects' ? <i className="tab-gold-ico">{FOOT_I.pro}</i> : f.id === 'mail' ? <i className="tab-gold-ico">{MAIL_I.mail}</i> : f.id === 'archived' ? I.archive : I.folder}</span><span className="tab-name">{f.id === 'projects' ? <span className="tab-gold"><b>PRO</b><i>JECTS</i></span> : f.id === 'mail' ? <MailWord /> : f.id === 'unread' ? <i className={`tab-dot tab-circ${n > 0 ? ' lit' : ''}`} role="img" aria-label={n > 0 ? `Unread, ${n}` : 'Unread'} title="Unread"><span className={`badge dot${n > 0 ? '' : ' quiet'}`} /></i> : f.color ? <span className="fold-tint" style={folderTint(f.color)}>{tmlWord(f.name)}</span> : tmlWord(f.name)}</span>{editTabs ? (f.id !== 'all' && f.id !== 'projects' && f.id !== 'mail' && f.id !== 'unread' && <i className="tab-x" role="button" aria-label={`Delete ${f.name}`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); deleteFolder(f) }}>{I.x}</i>) : n > 0 && f.id !== 'archived' && f.id !== 'unread' && <small>{n}</small>}</button>
                }))}
              </nav>
              </div>
            )}
            {pull > 0 && <div className={`ptr${pull >= 1 ? ' ready' : ''}${pull === 2 ? ' spin' : ''}`} style={{ '--p': Math.min(pull, 1) }} aria-hidden="true">{svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, 20)}</div>}
            {/* the song that is playing, under the folders as Telegram has it (Alex, 18 Nov): in the flow, never over anything */}
            {!q.trim() && <NowPlaying className="in-side under-tabs" onOpen={(id) => { setTab('chats'); setActiveId(id) }} />}
            {!q.trim() && <BirthdayBar people={people} me={me} onWish={wishBirthday} />}
            <i className="top-haze" aria-hidden="true"><b /><b /><b /></i>
            <div className="rooms-pager" ref={pagerRef}>
            <div className="rooms-track" ref={trackRef}>
            <div className={`rooms${swipedTo === folder ? '' : ' stagger'}${prefs.listPreview ? '' : ' no-prev'}`} key={folder}>
              {!rooms.length && (
                <div className="rooms-empty">
                  <p>No chats yet.</p>
                  <button type="button" className="btn btn-main" onClick={() => setModal('newchat')}>Find someone</button>
                </div>
              )}
              {folder === 'mail' && <MailView me={me} people={people} book={book} />}
              {folder !== 'mail' && rooms.length > 0 && !shown.length && !hits.length && (!q.trim() && myFolders.some((f) => f.id === folder)
                // an empty folder of one's own (Alex, 24 Nov, C of https://claude.ai/artifact/GAKLEmbkT2TYJx7eEF8nFP)
                ? <div className="fold-empty">
                    <p>This folder is empty.</p>
                    <div className="fold-empty-acts">
                      <button type="button" className="pill-btn fe-add" onClick={() => editFolder(folder, [], true)}>{I.plus}<span>Add Chats</span></button>
                    </div>
                  </div>
                : <p className="muted rooms-none">{q.trim() ? 'Nothing found.' : folder === 'archived' ? 'Nothing here in Archived.' : 'Nothing here.'}</p>)}
              {(folder === 'projects' && !q.trim() ? shown.filter((r) => !isDelivered(proKit.map[r.room_id])) : shown).map((r) => roomRow(r))}
              {folder === 'projects' && !q.trim() && (() => {
                // delivered projects fold away at the foot of PROjects (Alex, 22 Nov, "B"); kept open or shut on the device
                const done = shown.filter((r) => isDelivered(proKit.map[r.room_id]))
                if (!done.length) return null
                return (
                  <>
                    <button type="button" className={`proj-arch${archOpen ? ' open' : ''}`} onClick={() => setArchOpen((v) => { try { localStorage.setItem('roarme-proj-arch', v ? '0' : '1') } catch { /* private */ } return !v })} aria-expanded={archOpen}>
                      <i className="proj-arch-ico">{I.archive}</i><span>Archived Projects</span><small>{done.length}</small><i className="proj-arch-chev">{I.right}</i>
                    </button>
                    {archOpen && <div className="proj-arch-list">{done.map((r) => roomRow(r))}</div>}
                  </>
                )
              })()}
              {rowActs && (() => {
                const r = rooms.find((x) => x.room_id === rowActs.id)
                if (!r) return null
                const go = (what) => { shutRow(); roomAct(what, what === 'mute' ? 0 : undefined, r) }
                const unread = r.unread > 0 || marked.includes(r.room_id)
                return (
                  <div className={`row-acts ${rowActs.side}`} style={{ top: rowActs.top, height: rowActs.h }}>
                    <div className="ra-in">
                    {rowActs.side === 'left'
                      ? <><button type="button" className="ra-unread" onClick={() => go('unread')}><i>{I.unread}</i><span>{unread ? 'Read' : 'Unread'}</span></button>
                          <button type="button" className="ra-pin" onClick={() => go('pin')}><i>{I.pin}</i><span>{pins.includes(r.room_id) ? 'Unpin' : 'Pin'}</span></button></>
                      : <><button type="button" className="ra-mute" onClick={() => go('mute')}><i>{r.muted ? I.bell : I.bellOff}</i><span>{r.muted ? 'Unmute' : 'Mute'}</span></button>
                          <button type="button" className="ra-del" onClick={() => go('delete')}><i>{I.trash}</i><span>Delete</span></button>
                          <button type="button" className="ra-arch" onClick={() => go('archive')}><i>{I.archive}</i><span>{r.archived ? 'Unarchive' : 'Archive'}</span></button></>}
                    </div>
                  </div>
                )
              })()}
              {hits.length > 0 && (
                <>
                  <div className="hits-head">Messages</div>
                  {hits.map((h) => {
                    const r = rooms.find((x) => x.room_id === h.room_id)
                    if (!r) return null
                    return (
                      <button key={h.id} type="button" className="room hit" onClick={() => { setActiveId(h.room_id); setJump(h.id) }}>
                        <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />
                        <span className="room-main">
                          <span className="room-top"><strong>{tmlWord(titleOf(r))}{r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL}</strong><small>{listTime(h.created_at)}</small></span>
                          <span className="room-bottom"><span className="room-prev">{h.user_id === me.id ? 'You: ' : r.kind === 'group' ? `${nameOf(people[h.user_id]).split(' ')[0]}: ` : ''}{mark(h.body)}</span></span>
                        </span>
                      </button>
                    )
                  })}
                </>
              )}
            </div>
            {pageDrag && (
              <div className={`rooms rooms-ghost ${pageDrag.dir > 0 ? 'next' : 'prev'}${prefs.listPreview ? '' : ' no-prev'}`} aria-hidden="true">
                {listFor(pageDrag.id).slice(0, 16).map((r) => roomRow(r, true))}
              </div>
            )}
            </div>
            </div>
            </div>
          </>
        )}
        {tab === 'contacts' && (
          <div className="side-scroll contacts" {...contactsTouch} onTouchCancel={contactsTouch.onTouchEnd}>
            <div className="contacts-top">
              <label className="search">{I.search}<input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Search" /></label>
              {cPull > 0 && <div className={`ptr ptr-under${cPull >= 1 ? ' ready' : ''}${cPull === 2 ? ' spin' : ''}`} style={{ '--p': Math.min(cPull, 1) }} aria-hidden="true">{svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, 20)}</div>}
            </div>
            {/* the same rows as the chat list (Alex, 21 Oct): its sizes, gaps and lines between them */}
            {/* the favourites in a row of their own on top, to be slid sideways (Alex, 12 Nov, the third of the looks he was shown) */}
            {/* groups of the address book, small, only when there are some (Alex, 22 Nov: "nicely grouped and lean") */}
            {bookGroups.length > 0 && (
              <div className="bk-groupbar">
                <button type="button" className={`bk-chip${bookGroup ? '' : ' on'}`} onClick={() => setBookGroup('')}>All</button>
                {bookGroups.map((g) => <button key={g} type="button" className={`bk-chip${bookGroup === g ? ' on' : ''}`} onClick={() => setBookGroup(bookGroup === g ? '' : g)}>{g}</button>)}
              </div>
            )}
            {!cq.trim() && !bookGroup && cRows.some((x) => x.fav) && (
              <div className="contacts-favs">
                <div className="contacts-favs-row">
                  {cRows.filter((x) => x.fav).slice(0, FAV_MAX).map((x) => (
                    <button key={x.key} type="button" className="contacts-fav" onClick={() => (x.e ? setBookOpen(x.e.id) : setCard(x.p.id))}><Avatar src={x.e?.photo_url || x.p?.avatar_url} name={x.name} online={x.p ? dotOf(x.p) : undefined} size={62} /><span>{x.name.split(' ')[0]}</span></button>
                  ))}
                </div>
              </div>
            )}
            <div className={`rooms contacts-list${cq.trim() ? ' searching' : ''}`}>
            {cRows.map((x) => (
              <div key={x.key} className={`room contact${cHold?.key === x.key ? ' has-cap' : ''}`} role="button" tabIndex={0}
                onTouchStart={() => { clearTimeout(cHoldT.current); if (x.p || x.e?.phones?.[0]?.value) cHoldT.current = setTimeout(() => cHoldOpen(x.key), 480) }} onTouchMove={() => clearTimeout(cHoldT.current)} onTouchEnd={() => clearTimeout(cHoldT.current)} onTouchCancel={() => clearTimeout(cHoldT.current)}
                onContextMenu={(e) => { e.preventDefault(); if (x.p || x.e?.phones?.[0]?.value) cHoldOpen(x.key) }}
                onClick={() => { if (Date.now() - cHoldAt.current < 700 || Date.now() - cHoldShut.current < 500) return; if (x.e) setBookOpen(x.e.id); else setCard(x.p.id) }} onKeyDown={(ev) => { if (ev.key === 'Enter') { if (x.e) setBookOpen(x.e.id); else setCard(x.p.id) } }}>
                <Avatar src={x.e?.photo_url || x.p?.avatar_url} name={x.name} online={x.p ? dotOf(x.p) : undefined} size={34} />
                <span className="room-main">
                  <span className="room-top"><strong>{tmlWord(x.name)}</strong></span>
                  <span className="room-bottom"><span className={`room-prev${x.p && onlineNow(x.p) ? ' is-online' : ''}`} data-raw="">{x.p
                    ? [x.e && (x.e.job_title || x.e.company) ? [x.e.job_title, x.e.company].filter(Boolean).join(' · ') : (x.p.username ? `@${x.p.username}` : ''), statusOf(x.p) || lastSeenText(x.p)].filter(Boolean).join(' · ')
                    : [x.e.job_title, x.e.company].filter(Boolean).join(' · ') || x.e.phones?.[0]?.value || x.e.emails?.[0]?.value || ''}</span></span>
                </span>
                {cHold?.key === x.key && (() => {
                  const go = (fn) => (e) => { e.stopPropagation(); if (Date.now() - cHold.at < 450) return; setCHold(null); fn() }
                  const tel = x.e?.phones?.[0]?.value
                  return (
                    <div className={`call-cap hold${cHold.out ? ' out' : ''}`} onClick={(e) => e.stopPropagation()}>
                      {x.p ? <>
                        <button type="button" className="round" aria-label="Voice Call" title="Voice Call" onClick={go(() => startCall(x.p, directWith(x.p), false))}>{I.phoneHeavy}</button>
                        <button type="button" className="round" aria-label="Video Call" title="Video Call" onClick={go(() => startCall(x.p, directWith(x.p), true))}>{I.videoHeavy}</button>
                        <button type="button" className="round" aria-label="Message" title="Message" onClick={go(() => chatWith(x.p))}>{I.chats}</button>
                      </> : tel ? <button type="button" className="round" aria-label="Phone Call" title="Phone Call" onClick={go(() => { location.href = `tel:${tel.replace(/[^\d+]/g, '')}` })}>{I.phoneHeavy}</button> : null}
                    </div>
                  )
                })()}
              </div>
            ))}
            </div>
            <PhoneContactsTail q={cq} />
            {!contacts.length && !book.length && <div className="calls-empty"><span className="side-panel-ico">{I.person}</span><b>No contacts yet</b><p>People you chat with show up here.</p><button type="button" className="btn btn-main" onClick={() => setModal('findpeople')}>Find people</button></div>}
          </div>
        )}
        {tab === 'calls' && prefs.callsTab && (
          <>
          <div className="side-scroll calls">
            <RecentCalls me={me} people={people} loadPeople={loadPeople} toast={toast} filter={callsFilter} editing={callsEdit} clearTick={callsClear} onCall={(p, roomId, video) => startCall(p, roomId || directWith(p), video)} onInfo={infoFromCalls}
              empty={<div className="calls-empty"><span className="side-panel-ico">{I.calls}</span><b>No calls yet</b><p>Call someone with + at the top, or from the phone and camera buttons in a chat.</p></div>} />
          </div>
          </>
        )}
        {tab === 'settings' && <Suspense fallback={<div className="side-scroll" />}><SettingsMenu me={me} setMe={setMe} page={setPage || 'general'} onPage={setSetPage} onMedia={() => { if (window.matchMedia('(max-width: 760px)').matches) setSetPage(''); setTab('media') }} onRoarMe={officialIds.length && !officialIds.includes(me.id) && !isAdmin ? openRoarMe : null}
          onInbox={isAdmin && officialIds.length ? () => setInboxOpen(true) : null} inboxCount={inboxCount} /></Suspense>}
        {/* the bar above the rail on Settings, with only THEMADLIONS in it, MAD bold, a link to themadlions.com, so every page has the same two bars (Alex, 12 Nov; shown by Halo only) */}
        {tab === 'settings' && <a className="foot-bar-empty" href="https://www.themadlions.com" target="_blank" rel="noopener noreferrer" aria-label="THEMADLIONS website"><span>THE<b>MAD</b>LIONS</span></a>}
        {tab === 'media' && <LibrarySide data={lib} rooms={visible} titleOf={titleOf} room={libRoom} onRoom={setLibRoom}
          face={(r, size = 36) => <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} size={size} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />} />}
        </div>
        {picking ? (
          <nav className="foot bulk">
            {/* Delete · Read · Move · Archive (Alex, 25 Nov); Move puts the picked chats in a folder */}
            <button type="button" className="danger" disabled={!picked.length} onClick={bulkDelete}>{I.trash}<span>Delete</span></button>
            <button type="button" disabled={!picked.length} onClick={bulkRead}>{I.read}<span>Read</span></button>
            <button type="button" disabled={!picked.length} onClick={() => setModal('pickfolder')}>{I.folder}<span>Move</span></button>
            <button type="button" disabled={!picked.length} onClick={bulkArchive}>{I.archive}<span>{allArchived ? 'Unarchive' : 'Archive'}</span></button>
          </nav>
        ) : (
          <nav ref={footLens} className="foot lens" data-travel="" onClickCapture={(e) => { if (tasksOpen && !e.target.closest('.foot-tasks') && window.matchMedia('(max-width: 760px)').matches) showTasks(false) }}>
            {/* Contacts · Calls · Messages in the middle, a little bigger · Tasks · Settings (Alex, 19 Oct); AllMedia lives in Settings */}
            <button type="button" className={`foot-contacts${tab === 'contacts' && !tasksOpen ? ' on' : ''}`} onClick={() => setTab('contacts')}>{FOOT_I.contacts}<span>Contacts</span></button>
            {prefs.callsTab && <button type="button" className={`foot-calls${tab === 'calls' && !tasksOpen ? ' on' : ''}`} onClick={() => setTab('calls')}>{FOOT_I.calls}<span>Calls</span></button>}
            <button type="button" className={`foot-main${tab === 'chats' && folder !== 'mail' && !tasksOpen ? ' on' : ''}`} onClick={() => { setTab('chats'); setFolder('all') }}><span className="foot-ico">{FOOT_I.messages}{unreadAll > 0 && <i>{unreadAll > 99 ? '99+' : unreadAll}</i>}</span><span>Messages</span></button>
            {/* RoarMail, right of Messages (Alex, 25 Nov: "take ROARMAIL off the top and put it in the bar at the foot"); the same five
                everywhere, in the mail too ("the bar never changes"); a tap while in the mail goes back to its accounts */}
            {mailOn && <button type="button" className={`foot-mail${tab === 'chats' && folder === 'mail' && !tasksOpen ? ' on' : ''}`} onClick={() => { setTab('chats'); mailHomeNext(); if (folder !== 'mail') setFolder('mail') }}><span className="foot-ico">{FOOT_I.mail}{mailUn > 0 && <i>{mailUn > 99 ? '99+' : mailUn}</i>}</span><span>Mail</span></button>}
            {/* Tasks in the bar at the foot, beside Settings (Alex, 18 Oct); it opens the panel, it is not a page, so it is marked open, not on.
                On a phone the bar stays under the open panel, and any other button in it puts the panel away */}
            {tasksOn && <button type="button" className={`foot-tasks${tasksOpen ? ' open on' : ''}`} onClick={() => showTasks(!tasksOpen)} title="Tasks"><span className="foot-ico">{FOOT_I.tasks}{tasksKit.count > 0 && <i className={tasksKit.waiting ? 'ask' : ''}>{tasksKit.count > 99 ? '99+' : tasksKit.count}</i>}</span><span>Tasks</span></button>}
            <button type="button" className={`foot-settings${(tab === 'settings' || tab === 'media') && !tasksOpen ? ' on' : ''}`} {...accHold} onClick={() => { if (Date.now() - accMenuAt.current < 700) return; setTab('settings') }}>{FOOT_I.settings}<span>Settings</span></button>
          </nav>
        )}
      </aside>

      {accMenu && createPortal(<>
        <button type="button" className="scrim acc-veil" aria-label="Close" onClick={() => { if (Date.now() - accMenuAt.current > 600) setAccMenu(null) }} onContextMenu={(e) => e.preventDefault()} />
        <div className="menu acc-menu" role="menu" style={{ position: 'fixed', right: accMenu.right, bottom: accMenu.bottom, top: 'auto', left: 'auto' }}>
          {[...accounts()].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0)).map((a) => {
            const mine = a.id === me.id
            const nm = mine ? nameOf(me) : a.name || (a.username ? '@' + a.username : a.email)
            return <button key={a.id} type="button" role="menuitem" className={mine ? 'on' : ''} onClick={() => { setAccMenu(null); if (!mine) switchAccount(a.id) }}><Avatar src={mine ? me.avatar_url : a.avatar} name={nm} size={22} /><span>{nm}</span>{mine && <i className="acc-tick">{I.check}</i>}</button>
          })}
          {accounts().length < MAX_ACCOUNTS && <><hr /><button type="button" role="menuitem" onClick={() => { setAccMenu(null); addAccount() }}>{I.plus}<span>Add Account</span></button></>}
        </div>
      </>, document.body)}
      {gPull > 0 && createPortal(<div className={`ptr ptr-fixed${gPull >= 1 ? ' ready' : ''}${gPull === 2 ? ' spin' : ''}`} style={{ '--p': Math.min(gPull, 1) }} aria-hidden="true">{svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, 20)}</div>, document.body)}
      <main className="main">
        <NowPlaying onOpen={(id) => { setTab('chats'); setActiveId(id) }} />
        {tab === 'settings' ? (
          <Suspense fallback={<div className="set-body" />}><SettingsPage page={setPage || 'general'} chosen={!!setPage} onPage={setSetPage} onBack={() => setSetPage('')} onFolderDone={doneFolder} toast={toast} me={me} setMe={setMe}
            profile={<Settings me={me} setMe={setMe} inline />} folders={allFolders} onFolders={(m) => (m === 'newfolder' ? editFolder('new') : m.startsWith('folder:') ? editFolder(m.slice(7)) : m.startsWith('delete:') ? deleteFolder(allFolders.find((f) => f.id === m.slice(7))) : openFolders())}
            folderKit={{ folders: myFolders, setFolders: setMyFolders, rooms: visible, titleOf, seed: folderSeed, pickNow: folderPick, face: (r, size = 36) => <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} size={size} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />, onDeleted: (id) => { if (folder === id) setFolder('all') } }}
            onFolderMenu={(f, e) => setFolderMenu({ f, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 160) })} /></Suspense>
        ) : tab === 'media' ? (
          <Library data={lib} room={libRoom} people={people} me={me} rooms={visible} titleOf={titleOf} onChat={libChat} onBack={() => setTab('settings')} toast={toast} />
        ) : active ? (<div className={proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) ? 'prw big' : 'prw-off'}>
          <Room key={active.room_id} room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} official={active.kind === 'direct' && officialIds.includes(otherOf(active)?.id)} listen={listen} onRead={reloadSoon} onInfo={hands.onInfo} onBack={hands.onBack}
            rooms={rooms} titleOf={titleOf} toast={toast} jump={jump} onJumped={clearJump} prefs={prefs} clearedAt={cleared[active.room_id]} roles={activeRoles.current}
            onAct={hands.onAct} onNewGroup={hands.onNewGroup} onTasks={tasksOn ? hands.onTasks : null} tasksCount={tasksKit.count}
            blocked={active.kind === 'direct' && blocks.has(otherOf(active)?.id)} onUnblock={hands.onUnblock} onCall={hands.onCall} assetsAside={proOn && !!proKit.map[active.room_id] && (active.role === 'admin' || (Array.isArray(active.channels) ? active.channels : ['prod']).includes('pre'))} wsOpen={wsShown(active.room_id) || poppedWs.includes(active.room_id)} payOn={proOn && active.kind === 'group' && !!proKit.map[active.room_id]} proArtist={proOn ? String((proKit.map[active.room_id]?.fields || []).find((f) => f.k === 'Title')?.v || '').trim() : ''} />
          {proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) && <ProPanel key={`pro-${active.room_id}`} profile={active.kind === 'direct' ? (
            <Suspense fallback={null}><Profile inline room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} rooms={rooms} titleOf={titleOf} toast={toast}
              onClose={() => {}} onMessage={() => {}} onOpenRoom={(id) => setActiveId(id)} onChanged={loadRooms} onLeft={() => { setActiveId(''); loadRooms() }} loadPeople={loadPeople}
              blocked={blocks.has(otherOf(active)?.id)} onBlocks={loadBlocks} onCall={(v) => callRoom(active, v)} /></Suspense>
          ) : null} room={active} other={otherOf(active)} project={proKit.map[active.room_id]} kit={proKit} rooms={rooms} titleOf={titleOf} toast={toast}
            onJump={(id) => libChat(active.room_id, id)} onOpenRoom={(id) => { setTab('chats'); setActiveId(id) }} me={me} people={people} title={titleOf(active)} onChanged={loadRooms} />}
        </div>) : (
          <div className="pick">
            <span className="pick-mark"><Wordmark by /></span>
          </div>
        )}
      </main>

      <ReportHost me={me} people={people} blocks={[...blocks]} onBlocks={loadBlocks} toast={toast} />
      {!POP_ROOM && <WhatsNewHost />}
      <GroupCallHost me={me} people={people} rooms={rooms} toast={toast} />
      <PlayerSheet onOpen={(id) => window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id }))} onShare={(file, roomId) => setSongShare({ file, roomId })} />
      {callAdd && <AddToCall me={me} rooms={rooms.filter((r) => r.kind === 'direct' && !isSavedRoom(r, me.id) && !(r.members || []).includes(callAdd.peer))} titleOf={titleOf} otherOf={otherOf} peer={callAdd.peer} video={callAdd.video} toast={toast} onClose={() => setCallAdd(null)} />}
      {songShare && <ShareSong file={songShare.file} srcRoom={songShare.roomId} pre={songShare.pre} me={me} rooms={rooms} titleOf={titleOf} toast={toast} onClose={() => setSongShare(null)}
        onNewGroup={() => { songHold.current = songShare; setSongShare(null); player.close(); setGroupWith(null); setModal('newgroup') }}
        onShowChat={songShare.roomId ? () => { const id = songShare.roomId; setSongShare(null); player.close(); window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id })) } : null} />}
      <ReminderCards me={me} rooms={rooms} titleOf={titleOf} onOpen={libChat}
        onDue={(r, m) => {
          if (POP_ROOM) return
          if (prefsRef.current.sound) chime()
          if (!document.hidden || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
          const room = rooms.find((x) => x.room_id === r.room_id)
          try {
            const n = new Notification(tr('Reminder'), { body: `${room ? `${titleOf(room)}: ` : ''}${reminderText(m)}`, icon: './icon.svg', tag: `reminder-${r.id}` })
            n.onclick = () => { window.focus(); libChat(r.room_id, r.message_id); n.close() }
          } catch { /* not allowed here */ }
        }} />
      {tasksOpen && <Suspense fallback={null}><TasksPanel me={me} people={people} contacts={contacts} kit={tasksKit} toast={toast} onClose={() => showTasks(false)} onEdge={goStop} rooms={rooms} titleOf={titleOf} onOpenChat={(roomId, msgId) => { if (msgId) libChat(roomId, msgId); else { setTab('chats'); setActiveId(roomId) } }} /></Suspense>}

      {modal === 'invite' && <InviteModal me={me} toast={toast} onClose={() => setModal('')} />}
      {inboxOpen && <RoarMeInbox onClose={() => setInboxOpen(false)} />}
      {modal === 'newchat' && <NewChat me={me} onClose={() => setModal('')} onOpen={openRoom} />}
      {modal === 'findpeople' && <NewChat find me={me} onClose={() => setModal('')} onOpen={openRoom} />}
      {modal === 'scanqr' && <QrScan any toast={toast} onClose={() => setModal('')} />}
      {modal === 'phonefriends' && <PhoneFriends onClose={() => setModal('')} onOpen={openRoom} />}
      {modal === 'newcall' && <NewCall me={me} people={calls} phoneBook={book} toast={toast} onClose={() => setModal('')} onCall={(p, v) => { setModal(''); startCall(p, directWith(p), v) }} />}
      {contactShare && <ShareSong pre={contactShare.pre} me={me} rooms={rooms} titleOf={titleOf} toast={toast} onClose={() => setContactShare(null)}
        onNewGroup={() => { contactHold.current = contactShare; setContactShare(null); setGroupWith(null); setModal('newgroup') }}
        sendOne={(id) => sendContactTo(contactShare, id, me.id)} onOut={() => shareVcf([contactShare.entry], `${entryName(contactShare.entry)}.vcf`)} />}
      {modal === 'newgroup' && <NewGroup me={me} people={calls} start={groupWith} onClose={() => { setModal(''); setGroupWith(null); if (songHold.current) { setSongShare(songHold.current); songHold.current = null } if (contactHold.current) { setContactShare(contactHold.current); contactHold.current = null } }} onOpen={(id) => { setGroupWith(null); const h = songHold.current; songHold.current = null; const c = contactHold.current; contactHold.current = null; if (h) { setModal(''); loadRooms(); setSongShare({ ...h, pre: [id] }) } else if (c) { setModal(''); loadRooms(); setContactShare({ ...c, pre: [id] }) } else openRoom(id) }} />}
      {modal === 'info' && active && <Suspense fallback={null}><Profile room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} rooms={rooms} titleOf={titleOf} toast={toast}
        onClose={() => { setModal(''); if (infoBack.current) { infoBack.current = false; setActiveId('') } }} onMessage={() => { infoBack.current = false; setModal('') }} onOpenRoom={(id) => { infoBack.current = false; setModal(''); setActiveId(id) }}
        onChanged={loadRooms} onLeft={() => { setActiveId(''); setModal(''); loadRooms() }} loadPeople={loadPeople}
        blocked={active.kind === 'direct' && blocks.has(otherOf(active)?.id)} onBlocks={loadBlocks} onCall={active.kind === 'direct' ? (v) => { setModal(''); callRoom(active, v) } : null} onShareContact={(p) => p && setContactShare({ entry: entryOfPerson(p), person: p })} /></Suspense>}
      {cardPerson && (() => {
        // one card for everyone (Alex, 30 Nov): a RoarMe person in my contacts shows their entry, anyone else an entry made
        // from them, with Add to Contacts
        const p = cardPerson
        const had = book.find((x) => x.person === p.id)
        const e = entryOfPerson(p)
        const isBlocked = blocks.has(p.id)
        return (
          <BookCard me={me} entry={e} person={p} toast={toast} inBook={!!had} onClose={() => setCard('')} onShare={() => setContactShare({ entry: e, person: p })}
            blocked={isBlocked}
            onBlock={async () => {
              if (isBlocked) { const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', p.id); if (error) toast(errText(error)); else { loadBlocks(); toast(`${nameOf(p)} unblocked`) } return }
              if (!(await sure(`Block ${nameOf(p)}? They will not be able to message or call you, or add you to groups.`))) return
              const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: p.id })
              if (error) toast(errText(error)); else { loadBlocks(); toast(`${nameOf(p)} blocked`) }
            }}
            onMessage={() => { setCard(''); chatWith(p) }} onCall={(v) => { setCard(''); startCall(p, directWith(p), v) }}
            onAddBook={() => { setCard(''); setBookEdit({ first_name: e.first_name, last_name: e.last_name, person: p.id, notes: e.notes, photo_url: e.photo_url }) }}
            onEdit={(o) => { setBookMerge(!!o?.merge); setCard(''); setBookEdit(had || { first_name: e.first_name, last_name: e.last_name, person: p.id, notes: e.notes, photo_url: e.photo_url }) }}
            onFav={had
              ? async () => { if (!had.favourite && favFull()) return; try { putBook(await saveEntry(me.id, { ...had, favourite: !had.favourite })); toast(had.favourite ? 'Removed from Favourites' : 'Added to Favourites') } catch (x) { toast(errText(x)) } }
              : () => { const on = favs.includes(p.id); if (!on && favFull()) return; setFavs(on ? favs.filter((x) => x !== p.id) : [...favs, p.id]); toast(on ? 'Removed from Favourites' : 'Added to Favourites') }}
            onDelete={had ? async () => { if (!(await sure(`Delete ${entryName(had)} from your contacts?`))) return; try { await deleteEntry(me.id, had.id); setBook((l) => l.filter((x) => x.id !== had.id)); setCard(''); toast('Contact deleted') } catch (x) { toast(errText(x)) } } : null} />
        )
      })()}
      {bookOpen && book.find((e) => e.id === bookOpen) && (() => {
        const e = book.find((x) => x.id === bookOpen)
        const p = e.person ? people[e.person] || null : null
        return (
          <BookCard me={me} entry={e} person={p} toast={toast} onClose={() => setBookOpen('')} onShare={() => setContactShare({ entry: e, person: p })}
            blocked={p ? blocks.has(p.id) : false}
            onBlock={p ? async () => {
              if (blocks.has(p.id)) { const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', p.id); if (error) toast(errText(error)); else { loadBlocks(); toast(`${nameOf(p)} unblocked`) } return }
              if (!(await sure(`Block ${nameOf(p)}? They will not be able to message or call you, or add you to groups.`))) return
              const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: p.id })
              if (error) toast(errText(error)); else { loadBlocks(); toast(`${nameOf(p)} blocked`) }
            } : null}
            onEdit={(o) => { setBookMerge(!!o?.merge); setBookOpen(''); setBookEdit(e) }}
            onMessage={() => { setBookOpen(''); if (p) chatWith(p) }} onCall={(v) => { setBookOpen(''); if (p) startCall(p, directWith(p), v) }}
            onInvite={() => { setBookOpen(''); setModal('invite') }}
            onFav={async () => { if (!e.favourite && favFull()) return; try { putBook(await saveEntry(me.id, { ...e, favourite: !e.favourite })); toast(e.favourite ? 'Removed from Favourites' : 'Added to Favourites') } catch (x) { toast(errText(x)) } }}
            onDelete={async () => { if (!(await sure(`Delete ${entryName(e)} from your contacts?`))) return; try { await deleteEntry(me.id, e.id); setBook((l) => l.filter((x) => x.id !== e.id)); setBookOpen(''); toast('Contact deleted') } catch (x) { toast(errText(x)) } }} />
        )
      })()}
      {bookEdit && <BookEdit me={me} autoMerge={bookMerge} entry={bookEdit.id || bookEdit.person || bookEdit.first_name ? bookEdit : null} allGroups={bookGroups} findPerson={findPerson} onClose={() => { setBookEdit(null); setBookMerge(false) }}
        toneRoom={bookEdit.person ? directWith({ id: bookEdit.person }) : null}
        onDelete={bookEdit.id ? async () => { const e = bookEdit; if (!(await sure(`Delete ${entryName(e)} from your contacts?`))) return; try { await deleteEntry(me.id, e.id); setBook((l) => l.filter((x) => x.id !== e.id)); setBookEdit(null); setBookOpen(''); toast('Contact deleted') } catch (x) { toast(errText(x)) } } : null}
        onSaved={async (saved) => {
          putBook(saved); setBookEdit(null); setBookOpen(saved.id); toast('Contact saved')
          offerPhone(me.id, saved).then((id) => { if (id && id !== saved.phone_id) putBook({ ...saved, phone_id: id }) }).catch(() => {})
          // a contact who is on RoarMe: the name, photo and notes I gave them also go to my side of RoarMe (roar_contacts), so
          // the chats, calls and notifications show them the same way
          if (saved.person) {
            const nm = entryName(saved)
            await supabase.from('roar_contacts').upsert({ owner: me.id, person: saved.person, nickname: nm === 'No name' ? '' : nm, note: saved.notes || '', ...(saved.photo_url ? { photo_url: saved.photo_url } : {}), updated_at: new Date().toISOString() })
            loadPeople([saved.person])
          }
        }} />}
      {bookIO && <BookIO me={me} book={book} groups={bookGroups} toast={toast} onDone={setBook} onClose={() => setBookIO(false)} />}
      {modal === 'pickfolder' && (
        <Modal title="Add to a folder" onClose={() => setModal('')}>
          {myFolders.length ? (
            <div className="people">{myFolders.map((f) => <button key={f.id} type="button" className="person" onClick={() => addToFolder(f.id)}><span className="file-ico">{I.folder}</span><span className="person-text"><b>{tmlWord(f.name)}</b><small>{f.rooms.length} chats</small></span></button>)}</div>
          ) : (
            <><p className="muted">You have no folders yet.</p><button type="button" className="btn btn-main" onClick={() => editFolder('new')}>Make a folder</button></>
          )}
        </Modal>
      )}
      {roomMenu && (
        <OnTop>
          <div className={`ctx${roomMenu.mouse && !roomMenu.peek ? ' at' : ''}`} onClick={() => { if (!roomMenu.at || Date.now() - roomMenu.at > 450) setRoomMenu(null) }} onPointerDown={(e) => { if (e.target === e.currentTarget && (!roomMenu.at || Date.now() - roomMenu.at > 450)) { e.preventDefault(); closedAt.current = Date.now(); setRoomMenu(null) } }} onContextMenu={(e) => { e.preventDefault(); setRoomMenu(null) }}>
          <div className="ctx-stack" style={roomMenu.mouse && !roomMenu.peek ? { '--cx': `${roomMenu.x}px`, '--cy': `${roomMenu.y}px` } : undefined} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget && (!roomMenu.at || Date.now() - roomMenu.at > 450)) setRoomMenu(null) }} onClickCapture={(e) => { if (roomMenu.at && Date.now() - roomMenu.at < 450) { e.stopPropagation(); e.preventDefault() } }}>
          {/* the chat's last messages above the menu, on a phone too (Alex, 14 Nov: "the menu we have, plus a preview of
              the messages in it", from Telegram); a tap on them opens the chat */}
          {(!roomMenu.mouse || roomMenu.peek) && (
          <div className="ctx-card" role="button" tabIndex={0} onClick={() => { const r = roomMenu.r; setRoomMenu(null); setActiveId(r.room_id) }}>
            <span className="ctx-head"><b>{titleOf(roomMenu.r)}</b><small>{roomMenu.r.kind === 'group' ? 'Group' : otherOf(roomMenu.r) ? lastSeenText(otherOf(roomMenu.r)) : ''}</small></span>
            {(() => { const lk = lookOf(roomMenu.r.room_id); return (
              <div className="room-view ctx-wall" data-bg={lk['data-bg']} data-img={lk['data-img']} data-own={lk['data-own']} data-wop={lk['data-wop']} style={lk.style}>
                <PeekList room={roomMenu.r} me={me} people={people} clearedAt={cleared[roomMenu.r.room_id]} />
              </div>
            ) })()}
          </div>
          )}
          {!(roomMenu.mouse && roomMenu.peek) && <div className="room-menu menu-list ctx-menu">
            {/* no Open In Window (Alex, 22 Nov) */}
            {/* the long press shows the messages above the menu; a right click asks for them (Alex, 22 Nov) */}
            {roomMenu.mouse && !roomMenu.peek && <button type="button" onClick={(e) => { e.stopPropagation(); setRoomMenu((m) => ({ ...m, peek: true, sub: '' })) }}>{I.chats}<span>Preview Messages</span></button>}
            <button type="button" onClick={() => roomAct('pin')}>{I.pin}<span>{pins.includes(roomMenu.r.room_id) ? 'Unpin' : 'Pin'}</span></button>
            {proOn && roomMenu.r.kind === 'group' && !proKit.map[roomMenu.r.room_id] && <button type="button" onClick={() => { const r = roomMenu.r; setRoomMenu(null); proKit.save(r.room_id, { status: 'prep', fields: [{ k: 'Artist / Client', v: '' }, { k: 'Title', v: '' }, { k: 'Category', v: '' }], ...wsAllPatch() }).then(() => { toast('Moved to PROjects'); setActiveId(r.room_id); hubLink(r.room_id) }, (e) => toast(errText(e))) }}>{FOOT_I.pro}<span>Make It a Project</span></button>}
            {roomMenu.r.muted
              ? <button type="button" onClick={() => roomAct('mute')}>{I.bell}<span>Unmute</span></button>
              : (
                <div className={`has-sub${roomMenu.sub === 'mute' ? ' open' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { const at = e.currentTarget.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: 'mute', subAt: at })) } }}>
                  <button type="button" onClick={(e) => { const at = e.currentTarget.parentElement.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: m.sub === 'mute' ? '' : 'mute', subAt: at })) }}>{I.bellOff}<span>Mute</span><i className="sub-arrow">{I.right}</i></button>
                  {roomMenu.sub === 'mute' && (
                    <SubFly at={roomMenu.subAt}>
                      <button type="button" onClick={() => roomAct('mute', 1)}><span>For 1 hour</span></button>
                      <button type="button" onClick={() => roomAct('mute', 8)}><span>For 8 hours</span></button>
                      <button type="button" onClick={() => roomAct('mute', 24)}><span>For 1 day</span></button>
                      <button type="button" onClick={() => roomAct('mute', 168)}><span>For 7 days</span></button>
                      <button type="button" onClick={() => roomAct('mute', 0)}><span>Forever</span></button>
                    </SubFly>
                  )}
                </div>
              )}
            <button type="button" onClick={() => roomAct('unread')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setRoomMenu((m) => ({ ...m, sub: '' })) }}>{I.unread}<span>{roomMenu.r.unread > 0 || marked.includes(roomMenu.r.room_id) ? 'Mark As Read' : 'Mark As Unread'}</span></button>
            <hr />
            <button type="button" onClick={() => roomAct('archive')}>{I.archive}<span>{roomMenu.r.archived ? 'Unarchive' : 'Archive'}</span></button>
            <div className={`has-sub${roomMenu.sub === 'folder' ? ' open' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') { const at = e.currentTarget.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: 'folder', subAt: at })) } }}>
              <button type="button" onClick={(e) => { const at = e.currentTarget.parentElement.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: m.sub === 'folder' ? '' : 'folder', subAt: at })) }}>{I.folder}<span>Add to Folder</span><i className="sub-arrow">{I.right}</i></button>
              {roomMenu.sub === 'folder' && (
                <SubFly at={roomMenu.subAt}>
                  {/* every folder in the tabs, the ready-made ones too (Alex, 19 Oct); All holds every chat already */}
                  {allFolders.filter((f) => f.id !== 'all' && f.id !== 'mail').map((f) => {
                    const r = roomMenu.r
                    const on = f.custom ? f.rooms.includes(r.room_id) : f.id === 'archived' ? r.archived : (prefs.folderExtra?.[f.id] || []).includes(r.room_id)
                    const fixed = f.id === 'groups' && r.kind === 'group'
                    return <button key={f.id} type="button" disabled={fixed} onClick={() => roomAct(f.custom ? 'folder' : f.id === 'archived' ? 'archive' : 'readyfolder', f.id)}><span>{f.id === 'projects' ? <span className="tab-gold"><b>PRO</b><i>JECTS</i></span> : f.name}</span>{(on || fixed) && <i className="sub-check">{I.check}</i>}</button>
                  })}
                  <hr />
                  <button type="button" onClick={() => roomAct('newfolder')}>{I.plus}<span>New folder</span></button>
                </SubFly>
              )}
            </div>
            <hr />
            <button type="button" className="danger" onClick={() => roomAct('delete')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setRoomMenu((m) => ({ ...m, sub: '' })) }}>{I.trash}<span>{roomMenu.r.kind === 'group' ? 'Delete and Leave' : 'Delete Chat'}</span></button>
          </div>}
          </div>
          </div>
        </OnTop>
      )}
      {folderMenu && (() => {
        const allMuted = listFor(folderMenu.f.id).length > 0 && listFor(folderMenu.f.id).every((r) => r.muted)
        const folderMute = <button type="button" onClick={() => { const f = folderMenu.f; setFolderMenu(null); muteFolder(f) }}>{allMuted ? I.bell : I.bellOff}<span>{allMuted ? 'Unmute All' : 'Mute All'}</span></button>
        const folderReorder = <><hr /><button type="button" onClick={() => { setFolderMenu(null); setTab('chats'); setTabsEdit(true) }}>{REORDER}<span>Reorder Tabs</span></button></>
        return (
        <OnTop>
          <button type="button" className="scrim" aria-label="Close" onClick={() => { if (!folderMenu.at || Date.now() - folderMenu.at > 500) setFolderMenu(null) }} onContextMenu={(e) => { e.preventDefault(); if (!folderMenu.at || Date.now() - folderMenu.at > 500) setFolderMenu(null) }} />
          <div className="room-menu folder-menu menu-list" style={folderMenu.bottom != null ? { left: folderMenu.x, bottom: folderMenu.bottom, top: 'auto' } : { left: folderMenu.x, top: folderMenu.y }}>
            {folderMenu.f.id === 'projects' ? (<>{folderMute}{folderReorder}</>) : folderMenu.f.custom ? (
              <>
                <button type="button" onClick={() => { const f = folderMenu.f; setFolderMenu(null); editFolder(f.id) }}>{I.edit}<span>Edit Folder</span></button>
                <button type="button" onClick={() => { setFolderChats(folderMenu.f.id); setFolderMenu(null) }}>{I.plus}<span>Add Chats</span></button>
                {folderMute}
                <hr />
                <button type="button" className="danger" onClick={async () => {
                  const f = folderMenu.f
                  setFolderMenu(null)
                  if (!(await sure(`Delete the folder ${f.name}? The chats in it stay.`))) return
                  setMyFolders((list) => list.filter((x) => x.id !== f.id))
                  if (folder === f.id) setFolder('all')
                  toast('Folder deleted')
                }}>{I.trash}<span>Delete</span></button>
                {folderReorder}
              </>
            ) : (
              <>
                <button type="button" onClick={() => { const f = folderMenu.f; setFolderMenu(null); editFolder(f.id) }}>{I.edit}<span>Edit Folder</span></button>
                <button type="button" onClick={() => { setFolderMenu(null); editFolder('new') }}>{I.plus}<span>New Folder</span></button>
                {folderMenu.f.id !== 'archived' && folderMute}
                {folderMenu.f.id !== 'all' && folderMenu.f.id !== 'unread' && (
                  <>
                    <hr />
                    <button type="button" className="danger" onClick={async () => {
                      const f = folderMenu.f
                      setFolderMenu(null)
                      if (!(await sure(`Delete the folder ${f.name}? The chats in it stay.`))) return
                      setPrefs({ hiddenFolders: [...new Set([...(prefs.hiddenFolders || []), f.id])] })
                      if (folder === f.id) setFolder('all')
                      toast('Folder deleted')
                    }}>{I.trash}<span>Delete</span></button>
                  </>
                )}
                {folderReorder}
              </>
            )}
          </div>
        </OnTop>
        )
      })()}
      {folderChats && (() => {
        const f = myFolders.find((x) => x.id === folderChats)
        if (!f) return null
        const flip = (id) => setMyFolders((list) => list.map((x) => (x.id === f.id ? { ...x, rooms: x.rooms.includes(id) ? x.rooms.filter((y) => y !== id) : [...x.rooms, id] } : x)))
        return (
          <Modal title={`Chats in ${f.name}`} onClose={() => setFolderChats('')} foot={<button type="button" className="btn btn-main" onClick={() => setFolderChats('')}>Done</button>}>
            <div className="people">
              {visible.map((r) => (
                <button key={r.room_id} type="button" className="person" onClick={() => flip(r.room_id)}>
                  <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} size={40} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />
                  <span className="person-text"><b>{tmlWord(titleOf(r))}</b><small>{r.kind === 'group' ? 'Group' : 'Private chat'}</small></span>
                  <span className={`tick${f.rooms.includes(r.room_id) ? ' on' : ''}`} />
                </button>
              ))}
            </div>
          </Modal>
        )
      })()}
      {peek && <Peek room={peek} me={me} people={people} title={titleOf(peek)} clearedAt={cleared[peek.room_id]} onClose={() => setPeek(null)} onOpen={() => { setActiveId(peek.room_id); setPeek(null) }} />}
      {callScreen}
      {note && <div className="toast" role="status">{note}</div>}
      <UpdateCard />
    </div>
  )
}

/* Preview: a chat's last messages, looked at without opening it (so nothing is marked read) */
function Peek({ room, me, people, title, clearedAt, onClose, onOpen }) {
  return (
    <Modal title={title} onClose={onClose} foot={<><button type="button" className="btn" onClick={onClose}>Close</button><button type="button" className="btn btn-main" onClick={onOpen}>Open chat</button></>}>
      <PeekList room={room} me={me} people={people} clearedAt={clearedAt} />
    </Modal>
  )
}
// the last messages of a chat, newest at the foot, read without marking anything read
function PeekList({ room, me, people, clearedAt }) {
  const [list, setList] = useState(null)
  const box = useRef(null)
  useEffect(() => {
    supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at', { ascending: false }).limit(30)
      .then(({ data }) => setList((data || []).filter((m) => !clearedAt || m.created_at > clearedAt).reverse()))
  }, [room.room_id, clearedAt])
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [list])
  return (
      <div className="peek" ref={box}>
        {list === null && <p className="muted">Loading…</p>}
        {list && !list.length && <p className="muted">No messages.</p>}
        {(list || []).map((m) => (
          <div key={m.id} className={`peek-msg${m.user_id === me.id ? ' mine' : ''}`}>
            {room.kind === 'group' && m.user_id !== me.id && <b style={{ color: colorOf(m.user_id) }}>{nameOf(people[m.user_id])}</b>}
            <span>{m.kind === 'image' ? '📷 Photo' : m.kind === 'voice' ? '🎤 Voice message' : m.kind === 'file' ? (m.file?.round ? '📹 Video message' : `📎 ${m.file?.name || 'File'}`) : splitQuote(previewText(m.body, m.kind)).rest}</span>
            <small>{timeOf(m.created_at)}</small>
          </div>
        ))}
      </div>
  )
}

/* an admin's own corrections carry no "edited" (Alex, 8 Nov); asked once per start */
let adminAsk = null
const amAdmin = () => (adminAsk ||= supabase.rpc('roar_is_admin').then(({ data }) => data === true, () => false))

/* ---------- one conversation ---------- */
// the official RoarMe account's mark beside its name (Alex, 19 Oct)
const FAV_STAR = svg(<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />, 15)
// three full dots for Edit as a round sign in Halo (Alex, 12 Nov, from a picture he sent)
// the heart reaction drawn as ours, in the accent (Alex, 14 Nov: "this heart, in the chosen accent")
const RX_HEART = <svg className="rx-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9C.9 8.6 3 4.6 6.9 4.5c2.1 0 3.6 1.1 5.1 2.9 1.5-1.8 3-2.9 5.1-2.9 3.9.1 6 4.1 4.5 7.5C19.5 16.4 12 21 12 21z" /></svg>
// a photo or video message whose picture Edit can change (Alex, 21 Nov), and the sign of the button that does it
const mediaMsg = (m) => !!m && !m.sealed && !m.file?.asFile && !m.file?.round && !m.file?.bucket && (m.kind === 'image' || /^video\//.test(m.file?.type || ''))
const SWAP_I = svg(<><rect x="3.5" y="3.5" width="8" height="8" rx="2" /><rect x="12.5" y="12.5" width="8" height="8" rx="2" /><path d="M15 4.5h2.5a3 3 0 0 1 3 3V10M18.5 8l2 2 2-2M9 19.5H6.5a3 3 0 0 1-3-3V14M5.5 16l-2-2-2 2" /></>, 20)
const LOCK_OPEN = svg(<><rect x="5" y="10.5" width="14" height="10" rx="2.6" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 6.9-.8" /></>, 16) // Encrypted Chat off
const DOTS3 = <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.8" /><circle cx="12" cy="12" r="2.8" /><circle cx="19" cy="12" r="2.8" /></svg>
const WHEEL_COPIES = 5, WHEEL_MID = 2 // the folder wheel at the foot: copies of the folders in a row, the middle one the real one
// how far a chat slides open: two buttons on the left (Unread, Pin), three on the right (Mute, Delete, Archive)
const rowW = (side) => (side === 'right' ? 198 : 136) // 50px round buttons, 12px between, 12px at each end (18 Dec 2026)
const ROW_EDGE = 0.175 // of the screen's width, at least 64px, at each side: where a slide opens a chat's buttons
const edgeOf = (x) => { const w = window.innerWidth, e = Math.max(64, w * ROW_EDGE); return x > w - e ? 'r' : x < e ? 'l' : '' }
const ROW_FAR = 0.52 // of the list's width: a slide on a chat longer than this turns the folder instead of opening the buttons
const REORDER = svg(<><rect x="3" y="4" width="18" height="6" rx="2" /><path d="M5 15v4M12 15v4M19 15v4M3.5 15h17" /></>, 16)
const OFFICIAL = <i className="official" title="Official RoarMe account" aria-label="Official">{svg(<><path d="M12 2.5l2.4 1.8 3-.1.9 2.8 2.4 1.8-.9 2.8.9 2.8-2.4 1.8-.9 2.8-3-.1L12 21.5l-2.4-1.8-3 .1-.9-2.8L3.3 15.2l.9-2.8-.9-2.8 2.4-1.8.9-2.8 3 .1z" fill="currentColor" stroke="none" /><path d="M8.5 12.2l2.3 2.3 4.7-4.8" stroke="#fff" strokeWidth="2.2" /></>, 15)}</i>

/* A message that is deleted dissolves and the ones under it close the gap (Alex, 12 Nov), before it leaves the list.
   back() puts it as it was if the deleting failed. */
function vanish(ids) {
  haptic(14) // a firmer tap as a message is taken away (27 Nov)
  const els = ids.map((id) => document.getElementById(`m-${id}`)).filter(Boolean)
  const back = () => els.forEach((el) => { el.classList.remove('msg-out', 'msg-out-go'); el.style.height = '' })
  if (!els.length || calm()) return { done: Promise.resolve(), back }
  els.forEach((el) => { el.style.height = `${el.offsetHeight}px`; el.classList.add('msg-out') })
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el) => el.classList.add('msg-out-go'))))
  return { done: new Promise((r) => setTimeout(r, 430)), back }
}
// a group's sender: their picture or name opens my chat with them (the main Chat answers roarme-dm)
const toDm = (id) => { if (id) window.dispatchEvent(new CustomEvent('roarme-dm', { detail: { id } })) }
// a fresh list of messages, with every one that did not change kept as the object already on screen
function sameMsgs(prev, got) {
  if (!prev?.length) return got
  const had = new Map(prev.map((m) => [m.id, m]))
  let all = prev.length === got.length
  const out = got.map((m, i) => {
    const o = had.get(m.id)
    if (o && JSON.stringify(o) === JSON.stringify(m)) { if (prev[i] !== o) all = false; return o }
    all = false
    return m
  })
  // a message that came live while the fresh copy was on its way stays
  const ids = new Set(got.map((m) => m.id)), lastAt = got[got.length - 1]?.created_at
  const extra = lastAt ? prev.filter((m) => !ids.has(m.id) && m.created_at > lastAt) : []
  return all && !extra.length ? prev : [...out, ...extra]
}
// the three chats and their stage colours (Pre orange, Production red, Post violet; version A of the sample, Alex 22 Nov)
// hashtags of a plain group (trial): #word of 2 to 24 letters, digits or _, at most ten a group
const TAG_MAX = 10
const tagsIn = (t) => [...new Set((String(t).match(/(?:^|[\s(])#[\p{L}\p{N}_]{2,24}/gu) || []).map((x) => x.trim().replace(/^\(/, '').slice(1).toLowerCase()))]

const CHANS = [['pre', 'Pre Production', '#d48806'], ['prod', 'Production', '#e5483f'], ['post', 'Post Production', '#7b4dff']]

// A day in a chat is a thin line that fades out at both ends (Alex, 9 Dec, A of the Day Lines sample): a tap opens it
// in the middle and shows the day for 2.5 s; a tap on the word while it shows opens the chat's calendar.
/* Topics (Alex, 18 Dec 2026, A of https://claude.ai/artifact/GH6Nbkij3djM8Q7S5LGjnH). A text message of only "---", or
   "--- A title", is drawn as a line across the chat with the title in its middle, for everyone. (A line by itself
   where hours pass between messages was built the same day and taken out: he did not want it.) */
const topicOf = (m) => {
  if (!m || (m.kind && m.kind !== 'text') || m.deleted_at || m.sealed || m.file?.post || m.reply_to) return null
  const x = /^-{3,}[ \t]*([^\n]{0,60})$/.exec(String(m.body || '').trim())
  return x ? { t: x[1].trim() } : null
}
function DayLine({ label, onCal }) {
  const [on, setOn] = useState(false)
  const t = useRef(0)
  const wRef = useRef(null)
  const [gap, setGap] = useState(0)
  useEffect(() => () => clearTimeout(t.current), [])
  const tap = () => {
    if (on) { clearTimeout(t.current); setOn(false); onCal(); return }
    setGap((wRef.current?.offsetWidth || 60) + 18)
    setOn(true); clearTimeout(t.current); t.current = setTimeout(() => setOn(false), 2500)
  }
  return (
    <div className={`day dl${on ? ' show' : ''}`} style={{ '--g': `${on ? gap : 0}px` }}>
      <div role="button" tabIndex={0} className="dl-hit" aria-label={label} title={label} onClick={tap} onKeyDown={(e) => { if (e.key === 'Enter') tap() }}>
        <i className="dl-l" /><i className="dl-r" /><b ref={wRef} className="dl-w">{label}</b>
      </div>
    </div>
  )
}

const OWNERS = new Map()
const DZ_SVG = (d) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const DROP_ZONES = [
  ['file', DZ_SVG(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>), 'Uncompressed'],
  ['quick', DZ_SVG(<path d="M13 3 5 14h6l-1 7 8-11h-6z" />), 'Compressed'],
  ['rt', null, ''],
]
const MOVE_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="4" /><path d="M9 12h7M13 9l3 3-3 3" /></svg>
const pinShutOf = (id) => { try { const v = JSON.parse(localStorage.getItem('roarme-pin-shut') || '{}')[id]; return typeof v === 'string' ? v : null } catch (e) { return null } }
const Room = memo(function Room({ room, me, people, title, other, official = false, listen, onRead, onInfo, onBack, rooms, titleOf, toast, jump, onJumped, prefs, clearedAt, onAct, onNewGroup, blocked, onUnblock, onCall, onTasks, tasksCount = 0, roles = [], proArtist = '', assetsAside = false, wsOpen = true, payOn = false }) {
  // a PROjects group is three chats (Alex, 22 Nov): PRE PRODUCTION, PRODUCTION, POST PRODUCTION; one sees the tabs the
  // group's admins gave them (roar_my_rooms channels; the server holds it, supabase/project-channels.sql). A new message goes
  // into the tab that is open: the server reads roar_members.cur_channel, which is set here as a tab is chosen
  const projChans = room.kind === 'group' && room.project && Array.isArray(room.channels) && room.channels.length ? room.channels : null
  /* Topics (Alex, 18 Dec 2026: "instead of the hashtags, tabs: more than one chat inside a chat, made from the +; all
     see them all", in groups and in chats of two): any chat that is not a PROject can hold topics beside General
     (supabase/topics.sql: roar_topics; a message's topic is roar_messages.channel 't:<id>', none = General, and a
     channel that names no topic any more reads as General). They ride on the PROjects' own tab logic below. */
  const [topics, setTopics] = useState(() => lsGet(`topics-${room.room_id}`) || [])
  const loadTopics = useCallback(async () => {
    if (room.project) return
    const { data, error } = await supabase.from('roar_topics').select('id, title, pos').eq('room_id', room.room_id).order('pos').order('created_at')
    if (!error && data) { setTopics(data); lsSet(`topics-${room.room_id}`, data) }
  }, [room.room_id, room.project])
  useEffect(() => {
    loadTopics()
    // a deleted row comes over the live link as its id alone, so a filter on the chat never matches it and the
    // other person's bar kept a topic that was gone (Alex, 18 Dec 2026): deletes are heard without the filter
    const ch = supabase.channel(`topics-${room.room_id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'roar_topics', filter: `room_id=eq.${room.room_id}` }, () => loadTopics())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_topics', filter: `room_id=eq.${room.room_id}` }, () => loadTopics())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'roar_topics' }, () => loadTopics())
      .subscribe((st) => { if (st === 'SUBSCRIBED') loadTopics() })
    const wake = () => { if (!document.hidden) loadTopics() }
    document.addEventListener('visibilitychange', wake); window.addEventListener('roarme-wake', wake)
    return () => { supabase.removeChannel(ch); document.removeEventListener('visibilitychange', wake); window.removeEventListener('roarme-wake', wake) }
  }, [loadTopics, room.room_id])
  const tabList = projChans ? CHANS.filter(([k]) => projChans.includes(k)) : !room.project && topics.length ? [['', 'General', ''], ...topics.map((t) => [`t:${t.id}`, t.title, ''])] : null
  const chans = tabList ? tabList.map((x) => x[0]) : null
  const chanOf = (m) => (projChans ? m.channel || 'pre' : m.channel && chans?.includes(m.channel) ? m.channel : '')
  const topicsMine = room.kind !== 'group' || room.role === 'admin' // who renames and removes: a group's admins, or either of two
  const [topicEd, setTopicEd] = useState(null) // { id?, title } while the New Topic / Topic window is open
  const [topicBusy, setTopicBusy] = useState(false)
  const topicHold = useRef({ t: 0, at: 0 })
  const newTopic = () => { if (topics.length >= 8) toast('A chat can have up to 8 topics.'); else setTopicEd({ title: '' }) }
  /* Move to Topic (Alex, 19 Dec 2026, from the sample): the same message goes to another topic of this chat, not a copy.
     One's own messages, or any for a group's admin (supabase/topic-move.sql roar_move_topic). */
  const moveOn = !!(tabList && !projChans)
  const canMove = (m) => moveOn && !!m && !m.sealed && !m.deleted_at && m.kind !== 'system' && !m.only_for && (m.user_id === me.id || (room.kind === 'group' && room.role === 'admin'))
  const [pickMove, setPickMove] = useState(null) // the Move button's place while its topics are open, in Select
  const moveTo = async (list, ch) => {
    const ids = list.filter((m) => canMove(m) && (m.channel || null) !== (ch || null)).map((m) => m.id)
    if (!ids.length) return
    const name = (tabList.find(([k]) => k === (ch || '')) || [])[1] || 'General'
    const from = Object.fromEntries(list.map((m) => [m.id, (tabList.find(([k]) => k === chanOf(m)) || [])[1] || 'General']))
    setMsgs((all) => all.map((x) => (ids.includes(x.id) ? { ...x, channel: ch || null, moved_from: from[x.id] } : x)))
    haptic(8)
    toast(ids.length > 1 ? `${ids.length} moved to ${name}` : `Moved to ${name}`)
    const { error } = await supabase.rpc('roar_move_topic', { ids, ch: ch || null })
    if (error) { toast(errText(error)); load?.() }
  }
  // what was sent from the project's Workspace shows in the chat; each person may fold one into a dot (Alex, 22 Nov)
  const [dots, setDots] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem(`roarme-dots-${room.room_id}`) || '[]')) } catch { return new Set() } })
  const flipDot = (id) => setDots((d) => { const n = new Set(d); if (n.has(id)) n.delete(id); else n.add(id); try { localStorage.setItem(`roarme-dots-${room.room_id}`, JSON.stringify([...n].slice(-500))) } catch { /* private window */ } return n })
  const chanTouch = useRef(null)
  const [chanPick, setChan] = useState(() => { try { return localStorage.getItem(`roarme-chan-${room.room_id}`) || '' } catch { return '' } })
  const chan = chans ? (chans.includes(chanPick) ? chanPick : chans[0]) : null
  const chanSwipeOn = !!(chans && chans.length > 1) && window.matchMedia('(max-width: 760px)').matches
  useEffect(() => {
    if (chan === null) return
    try { localStorage.setItem(`roarme-chan-${room.room_id}`, chan) } catch { /* private window */ }
    supabase.from('roar_members').update({ cur_channel: chan || null }).eq('room_id', room.room_id).eq('user_id', me.id).then(() => {})
  }, [chan, room.room_id, me.id])
  const [rawMsgs, setMsgs] = useState(() => keptMsgs(room.room_id) || []) // the chat's last messages kept on the device show at once (cache.js)
  // Encrypted Chat (Alex, 17 Oct): whether it is on here, and the messages with the locked ones opened on this device
  const [sealOn, reloadSeal] = useEncrypted(room.room_id)
  const msgs = useOpened(rawMsgs, room.room_id, me.id, sealOn?.id)
  const [keyOk, setKeyOk] = useState(true)
  useEffect(() => {
    let alive = true
    if (sealOn) hasStretchKey(sealOn.id, me.id).then((ok) => { if (alive) setKeyOk(ok) }); else setKeyOk(true)
    return () => { alive = false }
  }, [sealOn, me.id])
  const [sealAsk, setSealAsk] = useState(null) // the Turn on window: { missing, busy }
  const [more, setMore] = useState(true)
  // an unsent message waits for you, per chat (shown in the list as Draft:)
  const [, setDrafts] = useLocal('roarme-drafts', {})
  const [text, setText] = useState(() => { try { return (JSON.parse(localStorage.getItem('roarme-drafts')) || {})[room.room_id] || '' } catch { return '' } })
  // the others see "typing…" in their list until the box is empty again (sent, or wiped)
  useEffect(() => { if (!text.trim()) sendTyping(room.room_id, me.id, false) }, [text, room.room_id, me.id])
  useEffect(() => () => sendTyping(room.room_id, me.id, false), [room.room_id, me.id])
  // while typing it is kept quietly on the device (the list does not show this chat's own draft while it is open, so
  // nothing needs drawing again); on leaving the chat the list is told, and shows Draft: (Alex, 21 Oct: lighter)
  const withDraft = (d, t) => {
    const has = !!t.trim()
    if (!has && !(room.room_id in d)) return d
    const n = { ...d }
    if (has) n[room.room_id] = t; else delete n[room.room_id]
    return n
  }
  const textNow = useRef(text)
  textNow.current = text
  // a draft Claude wrote for this chat while it is open joins the box at once (the list's loadRooms takes it in)
  useEffect(() => {
    const on = (e) => { if (e.detail?.room_id !== room.room_id) return; const b = e.detail.body; setText((t) => (t.trim() ? `${t}\n\n${b}` : b)) }
    window.addEventListener('roarme-cloud-draft', on)
    return () => window.removeEventListener('roarme-cloud-draft', on)
  }, [room.room_id])
  useEffect(() => {
    const id = setTimeout(() => {
      try { const d = JSON.parse(localStorage.getItem('roarme-drafts')) || {}; const n = withDraft(d, text); if (n !== d) localStorage.setItem('roarme-drafts', JSON.stringify(n)) } catch { /* private window */ }
    }, 400)
    return () => clearTimeout(id)
  }, [text, room.room_id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setDrafts((d) => withDraft(d, textNow.current)), [room.room_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [caret, setCaret] = useState(0)
  const [replyTo, setReplyTo] = useState(null)
  const [quote, setQuote] = useState('') // the words picked from replyTo (Quote), '' for a whole reply
  const [quotePick, setQuotePick] = useState(null) // the message whose words are being picked, on a phone
  const [selBar, setSelBar] = useState(null) // { m, text, x, y }: words selected in a message, on a computer
  useEffect(() => { if (!replyTo) setQuote('') }, [replyTo])
  const [editing, setEditing] = useState(null)
  // a photo or video message's picture changed in Edit (Alex, 21 Nov): Edit Photo (the editor on it) or Replace Photo
  const [editFile, setEditFile] = useState(null) // { file, compress }
  const [editMedia, setEditMedia] = useState(null) // the files the editor is open on
  const [copyEdit, setCopyEdit] = useState(null) // { m, files, cap }: someone else's photo in the editor, sent back as a reply (Alex, 21 Nov)
  const [editMenu, setEditMenu] = useState(null) // where the small menu stands
  const [savingMedia, setSavingMedia] = useState(false)
  const replacePick = useRef(null)
  useEffect(() => { setEditFile(null); setEditMenu(null) }, [editing])
  // scheduled messages (Alex, 18 Oct): hold Send or right click it; the clock in the box lists what waits
  const sched = useScheduled(room.room_id, me.id)
  const [schedNew, setSchedNew] = useState(false)
  const [remindFor, setRemindFor] = useState(null) // Remind Me on a message (src/reminders.jsx)
  const [tgOpen, setTgOpen] = useState(false) // Import from Telegram (src/tgImport.jsx)
  const [rolesOpen, setRolesOpen] = useState(false) // the group's roles for @mentions (src/roles.jsx)
  const [pinTab, setPinTab] = useState('all') // in the pinned window: everything, or the files only
  const [schedEdit, setSchedEdit] = useState(null)
  const [schedList, setSchedList] = useState(false)
  const holdT = useRef(null)
  const held = useRef(false)
  // Send's long press opens a menu (Without Sound, Schedule, Locked); a slide up picks how important it is (Alex, 20 Nov)
  const [sendMenu, setSendMenu] = useState(null)
  const [capOpen, setCapOpen] = useState(false)
  const [lvl, setLvl] = useState(null)
  const slide = useRef(null)
  const sendBtn = useRef(null)
  const sendBtnRect = () => sendBtn.current?.getBoundingClientRect()
  // Delete for Me, and asking someone to delete what they wrote (Alex, 18 Oct; supabase/delete-asks.sql)
  // what I deleted for myself is kept on the device too, so a kept copy of the chat never flashes it (Alex, 19 Nov)
  const [hidden, setHidden] = useState(() => new Set(lsGet(`hides-${room.room_id}`) || []))
  // the chat's calendar, from a tap on a day's chip (Alex, 25 Nov; src/chatCal.jsx)
  const [calOpen, setCalOpen] = useState(false)
  const afterClear = (n, everyone) => {
    supabase.from('roar_msg_hides').select('message_id').eq('room_id', room.room_id).then(({ data }) => { if (data) setHidden(new Set(data.map((x) => x.message_id))) })
    load().then((got) => { if (got) setMsgs((prev) => sameMsgs(prev, got)) })
    toast(`${n} ${n > 1 ? 'days' : 'day'} cleared${everyone ? ' for both' : ' for you'}`)
  }
  const [asks, setAsks] = useState([])
  useEffect(() => { lsSet(`hides-${room.room_id}`, [...hidden], 200) }, [hidden, room.room_id])
  useEffect(() => {
    let alive = true
    setAsks([])
    supabase.from('roar_msg_hides').select('message_id').eq('room_id', room.room_id).then(({ data }) => { if (alive && data) setHidden((h) => { const n = new Set(data.map((x) => x.message_id)); return n.size === h.size && [...n].every((x) => h.has(x)) ? h : n }) })
    supabase.from('roar_delete_asks').select('*').eq('room_id', room.room_id).eq('status', 'pending').then(({ data }) => { if (alive) setAsks(data || []) })
    const ch = supabase.channel(`roar-asks-${room.room_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_delete_asks', filter: `room_id=eq.${room.room_id}` }, (ev) => {
        const a = ev.new
        if (!a?.id) return
        setAsks((l) => (a.status === 'pending' ? [...l.filter((x) => x.id !== a.id), a] : l.filter((x) => x.id !== a.id)))
        if (ev.eventType === 'UPDATE' && a.asked_by === me.id && a.status !== 'pending') {
          const who = nameOf(people[a.owner])
          toast(a.status === 'accepted' ? `${who} deleted the message` : `${who} kept the message`)
        }
      })
      .subscribe()
    return () => { alive = false; supabase.removeChannel(ch) }
  }, [room.room_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const hideForMe = async (m) => {
    setMenu(null)
    const out = vanish([m.id])
    const { error } = await supabase.from('roar_msg_hides').upsert({ user_id: me.id, message_id: m.id, room_id: room.room_id })
    await out.done
    if (error) { out.back(); setErr(errText(error)) } else setHidden((h) => new Set([...h, m.id]))
  }
  // a whole collage at once (Alex, 16 Dec 2026: "Delete 9 Files"): one's own for everyone, someone else's for me
  // inside a gathered collage the two deletes name the one photo or video under the finger (Alex, 16 Dec 2026)
  const packOf = (m) => { const g = m && cgOf.get(m.id); return g && g.items.length > 1 && cgShown(g) ? (m.kind === 'image' ? 'Photo' : 'Video') : '' }
  const deletePack = async (list) => {
    setMenu(null)
    const n = list.length
    if (list[0]?.user_id === me.id) { if (await sure(`Delete ${n} files for everyone?`)) remove(list); return }
    if (!(await sure(`Delete ${n} files for you?`))) return
    const ids = list.map((m) => m.id)
    const out = vanish(ids)
    const { error } = await supabase.from('roar_msg_hides').upsert(ids.map((id) => ({ user_id: me.id, message_id: id, room_id: room.room_id })))
    await out.done
    if (error) { out.back(); setErr(errText(error)) } else setHidden((h) => new Set([...h, ...ids]))
  }
  const askDelete = async (m) => {
    setMenu(null)
    const { data, error } = await supabase.rpc('roar_ask_delete', { msg: m.id })
    if (error) { setErr(errText(error)); return }
    setAsks((l) => [...l.filter((x) => x.id !== data), { id: data, message_id: m.id, room_id: room.room_id, asked_by: me.id, owner: m.user_id, status: 'pending' }])
    toast(`Asked ${nameOf(people[m.user_id])} to delete it`)
  }
  const answerAsk = async (a, accept) => {
    setAsks((l) => l.filter((x) => x.id !== a.id))
    const { error } = await supabase.rpc('roar_answer_delete', { ask: a.id, accept })
    if (error) { setErr(errText(error)); return }
    if (accept) setMsgs((all) => all.map((x) => (x.id === a.message_id ? { ...x, deleted_at: new Date().toISOString(), body: '' } : x)))
    toast(accept ? 'Deleted for everyone' : 'Kept')
  }
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [viewer, setViewer] = useState(null) // { items, index }
  const [menu, setMenu] = useState(null) // { m, x, y }
  const [wideIds, setWideIds] = useState(() => new Set()) // videos widened across the chat
  const [cinema, setCinema] = useState(null) // lights off: { kind: 'file' | 'embed', src, at }
  const flipWide = (id) => setWideIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const [headMenu, setHeadMenu] = useState(false)
  // the picture in the chat's head turns into a capsule of Call and Video (Alex, 15 Nov: the name already opens the
  // profile, so the picture does something of its own); a tap anywhere else or a few seconds turn it back
  const [callsOpen, setCallsOpen] = useState(false)
  useEffect(() => {
    if (!callsOpen) return undefined
    const away = (e) => { if (!e.target.closest?.('.head-calls, .head-ava')) setCallsOpen(false) }
    const t = setTimeout(() => setCallsOpen(false), 6000)
    document.addEventListener('pointerdown', away, true)
    return () => { clearTimeout(t); document.removeEventListener('pointerdown', away, true) }
  }, [callsOpen])
  const [picked, setPicked] = useState(null) // null, or the ids picked with Select
  const [forward, setForward] = useState(null) // the messages being forwarded
  const [replies, setReplies] = useState(null) // the message whose replies are listed
  const [reacts, setReacts] = useState([]) // { message_id, user_id, emoji }
  const [reads, setReads] = useState({}) // user id -> last_read_at
  const [flash, setFlash] = useState('')
  const [find, setFind] = useState(null) // null, or the words looked for in this chat
  const [findAt, setFindAt] = useState(0)
  // a group's video chat (groupcall.jsx): the bar over the chat and the cards it left
  const gc = useGroupCall(room.room_id, me.id, room.kind === 'group')
  const gcLive = gc.call?.id || ''
  const gcHere = gc.here.length
  const joinGc = () => gc.call && window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: room.room_id, id: gc.call.id, video: false } }))
  // Telegram's way (Alex, 15 Nov): the search takes the head's place; under it, over the keyboard, a date to jump to and a person to look in
  const [findWho, setFindWho] = useState('') // only this person's messages
  const [whoOpen, setWhoOpen] = useState(false)
  const dateRef = useRef(null)
  useEffect(() => { if (find === null) { setFindWho(''); setWhoOpen(false) } }, [find])
  const [attach, setAttach] = useState(null) // files waiting in the send window
  const attachCam = useRef(false) // the + opened the sheet: the camera comes first (Alex, 21 Nov)
  useEffect(() => { if (!attach) attachCam.current = false }, [attach])
  const [media, setMedia] = useState(false)
  const [headSub, setHeadSub] = useState('') // Mute › or Auto-Delete › open in the ⋯ menu
  // the profile's Search and Chat Options (Halo, whose head has no ⋯) reach this chat's search and menu
  const roomActs = useRef({}) // what the profile's More menu asks of this chat, filled before it is drawn
  const backToPf = useRef(false) // a search or an action asked from the profile: reopen the profile once it is done
  const [backTick, setBackTick] = useState(0)
  useEffect(() => {
    // what came from the profile goes back to it when done (Alex, 15 Nov: X on the search, or a More item, landed in the chat)
    const fromPf = (e) => { if (e.detail?.fromProfile) { backToPf.current = true; setBackTick((n) => n + 1) } }
    const f = (e) => { fromPf(e); setFind(''); setFindAt(0) }
    const m = () => { setHeadSub(''); setHeadMenu(true) }
    const a = (e) => { if (!['delete', 'group'].includes(e.detail?.what)) fromPf(e); roomActs.current[e.detail?.what]?.(e.detail?.arg) }
    window.addEventListener('roarme-find', f); window.addEventListener('roarme-headmenu', m); window.addEventListener('roarme-roomact', a)
    return () => { window.removeEventListener('roarme-find', f); window.removeEventListener('roarme-headmenu', m); window.removeEventListener('roarme-roomact', a) }
  }, [])
  const [walls, setWalls] = useLocal('roarme-walls', {}) // a wallpaper of its own, per chat
  const wall = walls[room.room_id] || prefs.background
  const wallList = useWalls(true)
  // a built-in, one's own colour or one's own photo (Alex, 8 Nov); in Frost every chat stands on Frost's own wall
  const look = prefs.frost ? { 'data-bg': 'frost', style: {} } : wallLook(wall, wallList, prefs.wallStrength)
  const [wallPick, setWallPick] = useState(false)
  const [rec, setRec] = useState(null) // { started }
  const [outbox, setOutbox] = useOutbox(room.room_id) // { id, name, preview, p, stage, holder }
  const recRef = useRef(null)
  // Telegram's way (Alex, 12 Nov): a tap on the microphone turns it into the camera and back; holding it records a voice
  // or a round video message, sliding left throws it away, sliding up locks it so the hand can let go
  const [recMode, setRecMode] = useLocal('roarme-rec-mode', 'voice')
  const [vrec, setVrec] = useState(null) // the round video being recorded: { started, cam, facing, locked, canFlip }
  const vRef = useRef(null)
  const [holdDx, setHoldDx] = useState(0)
  const stopRef = useRef({})
  const scrollRef = useRef(null)
  // the list's own width for the messages' cards (--media-w), in place of a size container (see styles.css)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let last = -1
    const put = (w) => { const v = Math.round(w); if (v > 0 && v !== last) { last = v; el.style.setProperty('--sw', v + 'px') } }
    const cs = getComputedStyle(el)
    put(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((es) => put(es[0].contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const tagRef = useRef('')
  // the keyboard comes up or goes down (main.jsx roarme-kb-move): the messages keep their distance from the bottom while
  // the page changes height, so the last one rises with the writing box over the keyboard (Alex, 15 Nov)
  useEffect(() => {
    let raf = 0
    const f = () => {
      const el = scrollRef.current
      if (!el) return
      const fromBottom = Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight)
      const until = performance.now() + 520
      cancelAnimationFrame(raf)
      const hold = () => { el.scrollTop = el.scrollHeight - el.clientHeight - (stick.current ? 0 : fromBottom); if (performance.now() < until) raf = requestAnimationFrame(hold) }
      raf = requestAnimationFrame(hold)
    }
    window.addEventListener('roarme-kb-move', f)
    return () => { window.removeEventListener('roarme-kb-move', f); cancelAnimationFrame(raf) }
  }, [])
  const inputRef = useRef(null)
  const [transferOpen, setTransferOpen] = useState(false)
  // RoarTransfer stands in the attach sheet's Transfer tab (Alex, 15 Nov): the sheet hands its place here
  const [transferSlot, setTransferSlot] = useState(undefined)
  // the people a contact can be shared from (the attach sheet's Contact tab): everyone in my chats
  const shareable = useMemo(() => [...new Set((rooms || []).flatMap((r) => r.members || []))].filter((id) => id !== me.id).map((id) => people[id]).filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [rooms, people, me.id])
  // a RoarTransfer that is uploading with its window hidden, and how far it has got (Alex, 22 Oct)
  const [transferHidden, setTransferHidden] = useState(false)
  const [transferInit, setTransferInit] = useState(null)
  const [transferPct, setTransferPct] = useState(0)
  const transferHiddenRef = useRef(false)
  transferHiddenRef.current = transferHidden
  const stick = useRef(true)
  const holdNew = useRef({ until: 0, user: false }) // the first moments of a chat stay at its newest message (see below)
  const holdingNew = () => !holdNew.current.user && performance.now() < holdNew.current.until
  const PAGE = 60

  const load = useCallback(async (before) => {
    let req = supabase.from('roar_messages').select('*').eq('room_id', room.room_id).order('created_at', { ascending: false }).limit(PAGE)
    if (before) req = req.lt('created_at', before)
    const { data, error } = await req
    if (error && !before) return null // no answer (offline): what is on screen stays (18 Dec 2026: a kept chat went empty with no connection)
    const got = (data || []).reverse()
    setMore(got.length === PAGE)
    return got
  }, [room.room_id])

  useEffect(() => {
    stick.current = true
    let alive = true
    let fresh = false
    if (!keptMsgs(room.room_id)) readMsgs(room.room_id).then((c) => { if (alive && !fresh && c?.length) setMsgs((m) => (m.length ? m : c)) })
    // the fresh copy keeps every message that did not change as the same object, so those rows are not drawn again,
    // and it lands after the chat's slide in, not in the middle of it (Alex, 19 Nov: "the animations stick as I go in")
    const born = performance.now()
    let wait = 0
    load().then((got) => {
      if (!got) return
      fresh = true
      const put = () => { if (alive) setMsgs((prev) => sameMsgs(prev, got)) }
      const left = 360 - (performance.now() - born)
      if (left > 0 && keptMsgs(room.room_id)) wait = setTimeout(put, left); else put()
    })
    return () => { alive = false; clearTimeout(wait) }
  }, [load]) // eslint-disable-line react-hooks/exhaustive-deps
  // back from the background (Alex, 21 Nov: "a notification comes with the phone locked, I go in and the message is not
  // there, I must go out and in again"): the iPhone froze the app and its live link, so on waking, or opening from a
  // notification, the open chat fetches its newest messages at once instead of waiting for the link to come back
  useEffect(() => {
    let last = 0
    const wake = () => {
      if (document.hidden || Date.now() - last < 1500) return
      last = Date.now()
      load().then((got) => { if (got) setMsgs((prev) => sameMsgs(prev, got)) })
      loadReacts(); loadReads()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    window.addEventListener('roarme-wake', wake)
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); window.removeEventListener('roarme-wake', wake) }
  }, [load])
  // the list knows of a newer message than the open chat shows (Alex, 8 Dec: three messages in the list, none in the
  // chat on a computer: the chat's live link had dropped while the page stayed in sight), so the chat asks again
  const lastAt = room.last_message_at || ''
  useEffect(() => {
    if (!lastAt) return
    const newest = rawMsgs.length ? rawMsgs[rawMsgs.length - 1].created_at : ''
    if (newest && new Date(newest).getTime() >= new Date(lastAt).getTime()) return
    const t = setTimeout(() => { load().then((got) => { if (got) setMsgs((prev) => sameMsgs(prev, got)) }); loadReacts(); loadReads() }, 600)
    return () => clearTimeout(t)
  }, [lastAt, load]) // eslint-disable-line react-hooks/exhaustive-deps
  // what the chat shows is kept on the device for next time (its last 60)
  useEffect(() => { if (rawMsgs.length) keepMsgs(room.room_id, rawMsgs.filter((m) => !hidden.has(m.id))) }, [rawMsgs, hidden, room.room_id])

  // reactions and how far each person has read
  const loadReacts = useCallback(() => supabase.from('roar_reactions').select('message_id, user_id, emoji').eq('room_id', room.room_id).then(({ data }) => setReacts(data || [])), [room.room_id])
  // who has read up to where: the same answer again changes nothing on screen
  const loadReads = useCallback(() => supabase.from('roar_members').select('user_id, last_read_at').eq('room_id', room.room_id).then(({ data }) => {
    const n = Object.fromEntries((data || []).map((x) => [x.user_id, x.last_read_at]))
    setReads((o) => (JSON.stringify(o) === JSON.stringify(n) ? o : n))
  }), [room.room_id])
  // pinned messages: as many as one likes, each with a pin on it; the bar opens them all in a window (Alex, 16 Oct)
  const [pinRows, setPinRows] = useState([])
  const [pinView, setPinView] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false) // the page that writes a Notice (Alex, 17 Dec)
  const [noticeEdit, setNoticeEdit] = useState(null) // one's own Notice being changed
  const [schedOpen, setSchedOpen] = useState(false)
  useEffect(() => {
    if (!backToPf.current) return undefined
    if (find !== null || wallPick || schedOpen || rolesOpen || sealAsk) return undefined
    const t = setTimeout(() => { if (backToPf.current) { backToPf.current = false; window.dispatchEvent(new Event('roarme-profile')) } }, 420)
    return () => clearTimeout(t)
  }, [backTick, find, wallPick, schedOpen, rolesOpen, sealAsk])
  const [locOpen, setLocOpen] = useState(false)
  const [locView, setLocView] = useState(null)
  const [ordView, setOrdView] = useState(null) // an ordino opened from its card in the chat
  const [pdfView, setPdfView] = useState(null) // a PDF opened inside RoarMe
  // the message box grows with what is written, wrapped lines too; past a few lines a corner button makes it big
  // (Alex, 17 Oct, as on Telegram) and it shrinks back once the message is sent
  const [bigBox] = useState(false)
  // the box's corner button opens the whole screen for writing (Alex, 15 Nov, from Telegram's): BigWriter
  const [writer, setWriter] = useState(false)
  const [tall, setTall] = useState(false)
  // typing on (more letters, no fewer lines) only ever grows the box: it is measured as it is, without first being
  // squashed to nothing, which made the phone lay out the whole chat twice on every letter (Alex, 21 Oct: lighter)
  const sized = useRef({ text: null, big: null })
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    // the corner button shows from the third line (Alex, 15 Nov: "after two lines, at the third")
    const pastTwo = (t, full) => { const cs = getComputedStyle(t); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35 || 20; return full > lh * 2 + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 4 }
    const was = sized.current
    const lines = (s) => s.split('\n').length
    const grew = was.big === bigBox && was.text !== null && text.length >= was.text.length && lines(text) >= lines(was.text)
    sized.current = { text, big: bigBox }
    const max = bigBox ? Math.round(window.innerHeight * 0.55) : 200
    // an empty box is always one line: measured while the chat was narrow (a project's chat beside its Workspace, a
    // slide in), the placeholder wrapped and the box kept two lines' height (Alex, 26 Nov)
    if (!text && !bigBox) { el.style.height = ''; setTall(false); return }
    if (grew) {
      const full = el.scrollHeight
      if (!bigBox && full > el.clientHeight) el.style.height = `${Math.min(max, full)}px`
      setTall(pastTwo(el, full))
      return
    }
    el.style.height = 'auto'
    const full = el.scrollHeight
    el.style.height = `${bigBox ? max : Math.min(max, full)}px`
    setTall(pastTwo(el, full))
  }, [text, bigBox])
  const [pinExtra, setPinExtra] = useState({})
  const loadPins = useCallback(() => supabase.from('roar_pins').select('message_id, pinned_by, pinned_at').eq('room_id', room.room_id).order('pinned_at').then(({ data }) => setPinRows(data || [])), [room.room_id])
  useEffect(() => {
    loadReacts(); loadReads(); loadPins()
    const id = setInterval(() => { if (!document.hidden) loadReads() }, 15000)
    return () => clearInterval(id)
  }, [loadReacts, loadReads, loadPins])

  // live messages and reactions for this room
  const readsSoon = useRef(0)
  useEffect(() => () => clearTimeout(readsSoon.current), [])
  useEffect(() => listen((ev) => {
    if (ev.table === 'roar_pins') { if ((ev.new?.room_id || ev.old?.room_id || room.room_id) === room.room_id) loadPins(); return }
    if (ev.table === 'roar_reactions') {
      const r = ev.new?.room_id ? ev.new : ev.old
      if (r?.room_id === room.room_id) loadReacts()
      return
    }
    const m = ev.new
    if (!m || m.room_id !== room.room_id) return
    if (ev.eventType === 'INSERT' && m.kind === 'system' && (m.body === E2E_ON || m.body === E2E_OFF)) reloadSeal()
    // a burst of messages asks once who has read them
    if (ev.eventType === 'INSERT' && m.file?.imported) return // history brought from Telegram: it shows when the chat is read again
    if (ev.eventType === 'INSERT') { setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m])); clearTimeout(readsSoon.current); readsSoon.current = setTimeout(loadReads, 1500) }
    if (ev.eventType === 'UPDATE') setMsgs((list) => list.map((x) => (x.id === m.id ? m : x)))
  }), [listen, room.room_id, loadReacts, loadReads, loadPins, reloadSeal])

  // read: when the newest message is on screen and the window is in front
  const lastId = msgs[msgs.length - 1]?.id
  useEffect(() => {
    if (!lastId) return
    const mark = () => {
      if (document.hidden) return
      supabase.from('roar_members').update({ last_read_at: new Date().toISOString() }).eq('room_id', room.room_id).eq('user_id', me.id).then(onRead)
    }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [lastId, room.room_id, me.id, onRead])

  // keep to the bottom unless one has scrolled up to read
  // What I send myself always comes into sight (Alex, 13 Dec 2026: "I sent a photo and it stood hidden under the box, and
  // written messages too"): a new last message of mine, or something new on its way up, holds the chat at its newest
  // for a moment (as a chat's first moments do), until the finger or the wheel moves it, so a scroll event that comes
  // in the same frame as a growing photo can no longer let go of the bottom
  const sentSeen = useRef({ id: '', out: 0 })
  useLayoutEffect(() => {
    const el = scrollRef.current
    const lastMsg = msgs[msgs.length - 1]
    const was = sentSeen.current
    const mineNew = !!lastMsg && lastMsg.id !== was.id && lastMsg.user_id === me.id && !!was.id
    const outNew = outbox.length > was.out
    sentSeen.current = { id: lastMsg?.id || was.id, out: outbox.length }
    if (mineNew || outNew) { stick.current = true; holdNew.current = { until: performance.now() + 1800, user: false } }
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [msgs, outbox.length])
  // a voice message, photo or video takes its full height only once it has loaded: while one is at the bottom, the chat
  // follows it, so the newest message is never left half under the writing box (Alex, 14 Nov)
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let last = el.scrollHeight
    // the first moments of a chat (Alex, 19 Nov: "it opened up there, not at the bottom"): while photos load and grow,
    // the chat stays at its newest message until the finger or the wheel moves it
    holdNew.current = { until: performance.now() + 2500, user: false }
    const mine = () => { holdNew.current.user = true }
    el.addEventListener('touchstart', mine, { passive: true })
    el.addEventListener('wheel', mine, { passive: true })
    const ro = new ResizeObserver(() => {
      const h = el.scrollHeight
      // at the bottom before it grew counts too: a scroll event read in the same frame as the growth says "far" wrongly
      const wasNear = last - el.scrollTop - el.clientHeight < 80
      if (h > last && (stick.current || holdingNew() || wasNear)) { stick.current = true; el.scrollTop = h }
      last = h
    })
    const watch = () => { for (const c of el.children) ro.observe(c) }
    watch()
    const mo = new MutationObserver(watch)
    mo.observe(el, { childList: true })
    return () => { ro.disconnect(); mo.disconnect(); el.removeEventListener('touchstart', mine); el.removeEventListener('wheel', mine) }
  }, [room.room_id])
  const [down, setDown] = useState(false)
  const downRef = useRef(false)
  const toLatest = () => { const el = scrollRef.current; if (!el) return; stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: calm() ? 'auto' : 'smooth' }) }
  const olderBusy = useRef(false) // one page of older messages at a time, however fast the scroll events come
  const onScroll = async (e) => {
    const el = e.currentTarget
    if (holdingNew()) { stick.current = true; if (el.scrollHeight - el.scrollTop - el.clientHeight > 2) el.scrollTop = el.scrollHeight; return }
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    // far enough up, the round arrow back to the newest messages shows over the microphone (Alex, 19 Nov)
    const far = el.scrollHeight - el.scrollTop - el.clientHeight > 600
    if (far !== downRef.current) { downRef.current = far; setDown(far) }
    if (menu) setMenu(null)
    if (selBar) setSelBar(null)
    // back at the bottom of a long chat: the oldest pages read on the way up are let go, and come back if needed
    // (Alex, 21 Oct: RoarMe lighter; a chat scrolled far back no longer keeps every message in memory)
    if (stick.current && msgs.length > 240 && !find && !picked) { setMsgs((list) => list.slice(-150)); setMore(true) }
    if (el.scrollTop < 60 && more && msgs.length && !olderBusy.current) {
      olderBusy.current = true
      const h = el.scrollHeight
      try {
        const older = await load(msgs[0].created_at)
        if (older.length) {
          setMsgs((list) => { const have = new Set(list.map((m) => m.id)); return [...older.filter((m) => !have.has(m.id)), ...list] })
          requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h + el.scrollTop })
        }
      } finally { olderBusy.current = false }
    }
  }

  // to a message: from the pinned bar, a quote, a search hit or a copied link
  const goTo = useCallback(async (id, opt) => {
    holdNew.current.user = true // going to one message: the newest no longer holds the chat
    let el = document.getElementById(`m-${id}`)
    if (!el) {
      const at = (await supabase.from('roar_messages').select('created_at').eq('id', id).maybeSingle()).data?.created_at
      if (at) {
        const { data } = await supabase.from('roar_messages').select('*').eq('room_id', room.room_id).gte('created_at', at).order('created_at').limit(400)
        if (data?.length) { stick.current = false; setMsgs((list) => { const have = new Set(list.map((x) => x.id)); return [...list, ...data.filter((x) => !have.has(x.id))].sort((a, b) => a.created_at.localeCompare(b.created_at)) }) }
        await new Promise((r) => setTimeout(r, 80))
        el = document.getElementById(`m-${id}`)
      }
    }
    if (!el) { toast('That message is no longer here.'); return }
    stick.current = false
    // a day from the chat's calendar (Alex, 26 Nov: "show me strongly where it starts"): its date chip comes to the middle
    // lit in the accent, and every message of that day glows for a moment, the first one most of all
    const day = opt?.day ? el.querySelector(':scope > .day') : null
    ;(day || el).scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (opt?.day) {
      const rows = [el]
      for (let n = el.nextElementSibling; n && !n.querySelector(':scope > .day'); n = n.nextElementSibling) if (n.id?.startsWith('m-')) rows.push(n)
      day?.classList.add('day-hl')
      rows.forEach((w) => w.querySelector(':scope > .msg')?.classList.add('day-glow'))
      setTimeout(() => { day?.classList.remove('day-hl'); rows.forEach((w) => w.querySelector(':scope > .msg')?.classList.remove('day-glow')) }, 3000)
    }
    setFlash(id)
    setTimeout(() => setFlash((f) => (f === id ? '' : f)), 2400)
  }, [room.room_id, toast])
  useEffect(() => { if (jump && msgs.length) { goTo(jump); onJumped() } }, [jump, msgs.length, goTo, onJumped])

  // on a phone, opening a chat no longer brings the keyboard up (Alex, 21 Oct): the box takes the focus there only for a reply or an edit
  useEffect(() => {
    if (find !== null) return
    if (window.matchMedia('(pointer: coarse)').matches && !replyTo && !editing) return
    if (!replyTo && !editing && Date.now() - arrowOpenAt < 800) return
    inputRef.current?.focus()
  }, [room.room_id, replyTo, editing, find])

  // the people of this chat, for @mentions
  const members = useMemo(() => (room.members || []).filter((id) => id !== me.id).map((id) => people[id]).filter(Boolean), [room.members, people, me.id])
  const mentionQ = useMemo(() => {
    const before = text.slice(0, caret)
    const m = before.match(/(?:^|\s)@([\p{L}\p{N}_.]{0,24})$/u)
    return m ? m[1].toLowerCase() : null
  }, [text, caret])
  // @all, @here and the group's roles first, then its people (Alex, 20 Oct: mentions as in Slack, src/roles.jsx)
  const mentionHits = mentionQ === null || room.kind !== 'group' ? [] : [
    ...[['all', 'Everyone', 'Everyone in this group'], ['here', 'Online now', 'Who is in RoarMe right now']].filter(([n]) => n.startsWith(mentionQ)).map(([n, label, sub]) => ({ key: n, name: n, label, sub: `@${n} · ${sub}`, special: true })),
    ...roles.filter((g) => g.name.includes(mentionQ)).map((g) => ({ key: g.id, name: g.name, label: `@${g.name}`, sub: g.user_ids.length === 1 ? 'Role · 1 person' : `Role · ${g.user_ids.length} people`, special: true })),
    ...members.filter((p) => foldHas(nameOf(p), mentionQ) || foldHas(p.username, mentionQ)).map((p) => ({ key: p.id, name: p.username, label: nameOf(p), sub: `@${p.username}`, p })),
  ].slice(0, 8)
  const pickMention = (p) => {
    const before = text.slice(0, caret).replace(/@([\p{L}\p{N}_.]{0,24})$/u, `@${p.name} `)
    const next = before + text.slice(caret)
    setText(next)
    requestAnimationFrame(() => { const el = inputRef.current; if (el) { el.focus(); el.selectionStart = el.selectionEnd = before.length; setCaret(before.length) } })
  }
  const send = async ({ quiet = false, level = 0, align = boxAlign } = {}) => {
    const typed = prefs.autoEmoji ? swapEmoji(text.trim()) : text.trim()
    // written while a hashtag is chosen, a message takes that hashtag by itself
    const body = typed && tagRef.current && !editing && !tagsIn(typed).includes(tagRef.current) ? `${typed} #${tagRef.current}` : typed
    if (!body && !(editing && editFile)) return
    haptic(6) // a soft tap as the message leaves (Alex, 27 Nov: micro-vibrations where there were none)
    if (prefs.sentSound && !quiet) chime(prefs.sentSound) // Settings > Notifications and Sounds > Sound When Sending (30 Nov)
    setErr('')
    // while Encrypted Chat is on the text is locked here, before it leaves the device
    const kept = editing?.reply_to ? splitQuote(editing.body).quote : ''
    const full = editing ? (kept ? withQuote(kept, body) : body) : replyTo && quote ? withQuote(quote, body) : body
    let out = full
    const stretch = editing ? editing.sealed : sealOn?.id
    if (stretch) {
      try { out = await sealText(full, stretch, room.room_id, me.id) } catch (e) { setErr(errText(e)); return }
      if (out.length > 20000) { setErr('Too long for one encrypted message. Send it in two parts.'); return }
    }
    if (editing && editFile) {
      // the new picture first: put up like any photo or video, then set on the same message
      if (savingMedia) return
      setSavingMedia(true)
      try {
        const raw = editFile.file
        const file = /^image\/(jpeg|png|webp)$/.test(raw.type) && editFile.compress ? await shrinkImage(raw, 2048, 0.85) : raw
        const meta = await upload(file)
        if (/^image\/(jpeg|png|webp)$/.test(file.type) && !meta.bucket) {
          try { const small = await shrinkImage(file, 1080, 0.8); if (small !== file) meta.thumb = (await upload(small)).path } catch { /* the whole photo shows */ }
        }
        if (/^video\//.test(file.type) && !meta.bucket) {
          try { const poster = file.poster || raw.poster || await videoPoster(file, 640); if (poster) meta.thumb = (await upload(poster)).path } catch { /* the first frame shows */ }
        }
        const kind = /^image\//.test(file.type) && !/gif|svg/.test(file.type) && !meta.bucket ? 'image' : 'file'
        const { error } = await supabase.rpc('roar_replace_media', { msg: editing.id, f: meta, k: kind })
        if (error) throw error
        const stamp = new Date().toISOString()
        setMsgs((list) => list.map((x) => (x.id === editing.id ? { ...x, file: meta, kind, edited_at: stamp } : x)))
      } catch (e) { setErr(errText(e)); setSavingMedia(false); return }
      setSavingMedia(false)
    }
    if (editing) {
      const quiet = await amAdmin()
      const stamp = quiet ? editing.edited_at || null : new Date().toISOString()
      const { error } = await supabase.from('roar_messages').update({ body: out, edited_at: editFile ? new Date().toISOString() : stamp }).eq('id', editing.id)
      if (error) { setErr(errText(error)); return }
      setMsgs((list) => list.map((x) => (x.id === editing.id ? { ...x, body: out, edited_at: stamp } : x)))
      setEditing(null); setText('')
      return
    }
    setText('')
    stick.current = true
    // Without Sound (file.quiet) and Important / Urgent (file.level 1 / 2) ride on the message; roar-push reads them
    // a message laid out from full-screen writing keeps its alignment (file.align, Alex, 29 Nov)
    const al = align === 'center' || align === 'right' ? align : ''
    setBoxAlign('left')
    const extra = quiet || level || al ? { ...(quiet ? { quiet: true } : {}), ...(level ? { level } : {}), ...(al ? { align: al } : {}) } : null
    const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, body: out, reply_to: replyTo?.id || null, ...(extra ? { file: extra } : {}) }).select().single()
    setReplyTo(null)
    if (error) { setErr(errText(error)); setText(body); return }
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
  }

  const canSched = !editing && !sealOn && !!text.trim()
  const scheduleIt = async ({ body, at, repeat }) => {
    const out = prefs.autoEmoji ? swapEmoji(body) : body
    const e = await sched.add({ body: replyTo && quote ? withQuote(quote, out) : out, replyTo: replyTo?.id, at, repeat })
    if (e) return e
    setSchedNew(false); setText(''); setReplyTo(null)
    toast(`Scheduled for ${whenText(at.toISOString())}`)
    return ''
  }

  // what is on its way up: one tile each, with a ring that fills (Alex, 16 Oct)
  const setOut = (id, patch) => setOutbox((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  // the little pictures of photos on their way up: made small (a phone photo shown whole takes some 48 MB), and let go
  // when the photo is sent, or when the chat is left halfway (Alex, 21 Oct: RoarMe lighter)
  // kept outside the chat, as the outbox is, so a send goes on after the chat is left (Alex, 6 Dec 2026)
  const previews = useRef(OUT_PREVIEWS)
  const dropPreview = (id) => { const u = previews.current.get(id); if (u) { URL.revokeObjectURL(u); previews.current.delete(id) } }
  const dropOut = (id) => { dropPreview(id); setOutbox((l) => l.filter((y) => y.id !== id)) }
  const upload = async (file, kind, extra = {}, outId = null, viaTransfer = false) => {
    const safe = (file.name || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'
    const path = `${room.room_id}/${crypto.randomUUID()}-${safe}`
    // a sound file the computer did not name (some .wav, .aiff, .flac) gets its type from its ending, so it plays
    const ext = ((file.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase()
    const type = file.type || (ext && isAudioFile({ name: file.name }) ? `audio/${{ mp3: 'mpeg', m4a: 'mp4', aif: 'aiff', oga: 'ogg' }[ext] || ext}` : '')
    const holder = {}
    // a sound file up to AUDIO_MAX stays in the chat as a song however big (Alex, 4 Dec: "take big WAVs over 50 MB too")
    const big = isBig(file, viaTransfer)
    if (outId) setOut(outId, { holder, stage: 'up', size: file.size, big })
    await (big || file.size > SMALL_MAX ? tusUpload : uploadWithProgress)(big ? TRANSFER_BUCKET : 'roar-files', path, file, type, (p) => { if (outId) setOut(outId, { p }) }, holder)
    if (outId) setOut(outId, { stage: 'send', p: 1 })
    // RoarTransfer: past 50 MB the file goes to its own place and is kept 3 days (Alex, 16 Oct)
    const tr = big ? { bucket: TRANSFER_BUCKET, expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}
    return { path, name: file.name, size: file.size, type, ...tr, ...extra }
  }

  // viaTransfer: the RoarTransfer button beside the clip (Alex, 16 Oct) sends the files as they are, any size up to 3 GB
  // hooks: the RoarTransfer window follows its own files (batch), can stop them, and hears each one sent
  // whatever is dropped on the chat (or, in Pro, on the workspace beside it) goes straight up into the chat, no window
  // (Alex, 22 Nov: "anything I drop in the chat, upload it, recognise it; not a window, not playing it")
  const dropIn = (files) => {
    if (!files.length) return
    if (sealOn) { setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    // photos and videos open the editor first, wherever they come from (Alex, 19 Dec 2026: "whenever I open a photo")
    if (files.every((f) => /^(image|video)\//.test(f.type || ''))) { attachCam.current = false; setAttach(files); return }
    toast(files.length === 1 ? `Sending ${files[0].name}` : `Sending ${files.length} files`)
    sendFiles(files, '', true)
  }
  // files dragged over a chat on a computer: three places to drop them, as Telegram's (Alex, 19 Dec 2026, version A of
  // https://claude.ai/artifact/YNYY8E478eny6E2oVJpoqh): as a file, quickly, or by RoarTransfer as a link
  const [dropZ, setDropZ] = useState(null) // null, '' (shown) or the zone under the pointer
  const dropOff = useRef(0)
  const dropFine = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches && window.innerWidth > 760
  const dragOver = (e, z = '') => {
    e.preventDefault()
    if (!dropFine() || ![...(e.dataTransfer?.types || [])].includes('Files')) return
    if (sealOn) return
    setDropZ((v) => (v === z ? v : z))
    clearTimeout(dropOff.current)
    dropOff.current = setTimeout(() => setDropZ(null), 160)
  }
  useEffect(() => () => clearTimeout(dropOff.current), [])
  const dropTo = (files, z) => {
    clearTimeout(dropOff.current); setDropZ(null)
    if (!files.length) return
    if (sealOn) { dropIn(files); return }
    if (z === 'file') { toast(files.length === 1 ? `Sending ${files[0].name}` : `Sending ${files.length} files`); sendFiles(files, '', false, false, { asFile: true }) }
    else if (z === 'rt') { setTransferInit({ files }); setTransferHidden(false); setTransferOpen(true) }
    else dropIn(files)
  }
  const dropRef = useRef(dropIn)
  dropRef.current = dropIn
  useEffect(() => { const f = (e) => { if (e.detail?.room === room.room_id && e.detail.files?.length) dropRef.current(e.detail.files) }; window.addEventListener('roarme-drop', f); return () => window.removeEventListener('roarme-drop', f) }, [room.room_id])
  const sendFiles = async (files, caption = '', compress = true, viaTransfer = false, hooks = {}) => {
    if (sealOn) { setAttach(null); setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    // from the attach sheet's File tab: sent exactly as they are, as files (Alex, 15 Nov: photos raw, untouched)
    const asFile = !!hooks.asFile
    if (viaTransfer || asFile) compress = false
    setAttach(null); setErr('')
    const reply = hooks.replyTo || replyTo
    setReplyTo(null)
    stick.current = true
    // Standard quality shrinks videos to 720p first; anything still over 50 MB goes by RoarTransfer, up to 3 GB
    const shrinkVid = (f) => compress && isVideoFile(f) && !f.shrunk && (canCompressVideo() || !!f.nativePath || !!f.libId)
    const ok = files.filter((f) => { if (f.size > TRANSFER_MAX) { setErr(`${f.name} is over 3 GB, the most RoarTransfer takes.`); return false } return true })
    // Safari lets a video play only from inside the tap: each clip is readied now, before anything waits (not one the
    // iPhone itself will make smaller: f.libId is only the video's name in the library, with nothing in it to play)
    const handles = new Map(ok.filter((f) => shrinkVid(f) && canCompressVideo() && !f.libId).map((f) => [f, prepareVideo(f)]))
    const tiles = ok.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, big: isBig(f, viaTransfer) && !shrinkVid(f), batch: hooks.batch, preview: '', p: 0, stage: 'prep' }))
    ok.forEach((f, i) => {
      if (!/^image\//.test(f.type)) return
      shrinkImage(f, 320, 0.7).then((small) => {
        const id = tiles[i].id
        const u = URL.createObjectURL(small)
        previews.current.set(id, u)
        setOutbox((l) => { if (!l.some((y) => y.id === id)) { dropPreview(id); return l } return l.map((y) => (y.id === id ? { ...y, preview: u } : y)) })
      }).catch(() => {})
    })
    setOutbox((l) => [...l, ...tiles])
    let n = 0
    for (const picked of ok) {
      let raw = picked
      const tile = tiles[n]
      n += 1
      if (hooks.stopped?.()) { dropOut(tile.id); continue }
      try {
        // a library video the iPhone made smaller for the editor, sent in HD after all: the whole video is fetched now
        if (!compress && raw.shrunk && raw.whole) { raw = await raw.whole(); setOut(tile.id, { size: raw.size, big: isBig(raw, viaTransfer) }) }
        const isImg = /^image\/(jpeg|png|webp)$/.test(raw.type)
        // the Gallery tab sends photos at one middle size, quick to send (Alex, 15 Nov: no SD / HD question any more)
        let file = isImg && compress ? await shrinkImage(raw, 2048, 0.85) : raw
        // in the iPhone app the phone makes the video smaller itself, quick, straight from the library with no copy of
        // the whole clip (Alex, 6 Dec 2026); the page's way is the fallback
        let handle = handles.get(raw)
        if (compress && !raw.shrunk && (raw.libId || raw.nativePath) && isVideoFile(raw)) {
          setOut(tile.id, { stage: 'shrink', p: 0 })
          const r = await shrinkNative(raw, (p) => setOut(tile.id, { stage: 'shrink', p }))
          if (r?.file) file = r.file
          if (r) { releaseVideo(handle); handle = null }
          else if (raw.libId) {
            // an older build of the app: the whole video after all, then the page's own way
            raw = await raw.whole(); file = raw
            handle = canCompressVideo() ? prepareVideo(raw) : null
          }
          setOut(tile.id, { stage: 'prep', p: 0 })
        }
        if (handle) {
          const small = await compressVideo(handle, (p) => setOut(tile.id, { stage: 'shrink', p }))
          if (small?.file) file = small.file
          setOut(tile.id, { stage: 'prep', p: 0 })
        }
        const meta = await upload(file, null, {}, tile.id, viaTransfer)
        // a small copy of a photo for the chat itself: a phone no longer opens every photo whole (a 1600 px photo
        // takes about 8 MB once opened); the whole photo still opens full screen (Alex, 21 Oct: RoarMe lighter)
        if (asFile) meta.asFile = true
        if (hooks.editedCopy) meta.editedCopy = true
        if (/^image\/(jpeg|png|webp)$/.test(file.type) && !meta.bucket) {
          try {
            // lighter in the chat (Alex, 15 Nov), yet sharp on an iPhone's screen (21 Nov: "it almost pixelates"): 1080 px at
            // .8; the whole photo opens full screen
            const small = await shrinkImage(file, asFile ? 320 : 1080, 0.8)
            if (small !== file) meta.thumb = (await upload(small)).path
          } catch { /* the chat shows the whole photo */ }
        }
        // a video shows in the chat as one still frame; the video itself loads only when it is played (Alex, 15 Nov)
        if (/^video\//.test(file.type) && !meta.bucket) {
          try {
            const poster = raw.poster || file.poster || await videoPoster(file.shrunk ? file : raw, asFile ? 320 : 640)
            if (poster) meta.thumb = (await upload(poster)).path
          } catch { /* the chat reads the video's first frame itself */ }
        }
        stick.current = true
        const last = n === ok.length
        const { data, error } = await supabase.from('roar_messages').insert({
          room_id: room.room_id, user_id: me.id, kind: !asFile && /^image\//.test(file.type) && !/gif|svg/.test(file.type) && !meta.bucket ? 'image' : 'file', body: last ? caption : '',
          file: meta, reply_to: reply?.id || null,
        }).select().single()
        if (error) throw error
        stick.current = true
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
        hooks.onFile?.(meta)
      } catch (e) {
        if (!e?.cancelled) { setErr(`${raw.name}: ${errText(e)}`); hooks.onError?.(raw.name, errText(e)) }
      }
      releaseVideo(handles.get(picked))
      dropOut(tile.id)
    }
    hooks.onEnd?.()
  }

  // voice messages: record, then send or throw away
  const canVoice = typeof window !== 'undefined' && !!window.MediaRecorder && !!navigator.mediaDevices?.getUserMedia
  const startVoice = async (locked = true) => {
    if (sealOn) { setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    try {
      if (prefs.pauseOnRec !== false) window.dispatchEvent(new CustomEvent('roarme-play', { detail: null })) // what is playing stops while recording
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
      const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
      const chunks = []
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      const started = Date.now()
      recRef.current = { mr, stream, chunks, type: mr.mimeType || type || 'audio/webm', started }
      mr.start(250)
      setRec({ started, stream, locked })
    } catch {
      setErr('The microphone is not allowed. Allow it in the browser to send voice messages.')
    }
  }
  const stopVoice = (keep) => {
    const r = recRef.current
    setRec(null)
    if (!r) return
    const started = r.started || Date.now()
    r.mr.onstop = async () => {
      r.stream.getTracks().forEach((t) => t.stop())
      recRef.current = null
      if (!keep || Date.now() - started < 700) return // a slip of the finger is not a message
      const dur = Math.max(1, Math.round((Date.now() - started) / 1000))
      const ext = /mp4/.test(r.type) ? 'm4a' : 'webm'
      const file = new File(r.chunks, `voice-${Date.now()}.${ext}`, { type: r.type.split(';')[0] })
      const tile = { id: crypto.randomUUID(), name: 'Voice message', size: file.size, preview: '', p: 0, stage: 'prep', voice: true }
      setOutbox((l) => [...l, tile])
      stick.current = true
      try {
        // its waveform rides with it, so nobody has to work it out again (Alex, 8 Nov)
        const peaks = await file.arrayBuffer().then((b) => peaksOf(b)).catch(() => null)
        const meta = await upload(file, 'voice', peaks ? { dur, peaks } : { dur }, tile.id)
        stick.current = true
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'voice', body: '', file: meta, reply_to: replyTo?.id || null }).select().single()
        if (error) throw error
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
        setReplyTo(null)
      } catch (e) {
        if (!e?.cancelled) setErr(errText(e))
      }
      dropOut(tile.id)
    }
    r.mr.stop()
  }

  // a round video message: the camera drawn square into a canvas (so the camera can be turned while it records), with
  // the microphone's sound; at most a minute
  const camOf = (facing) => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 720 } }, audio: false })
  const startVideo = async (locked = true) => {
    if (sealOn) { setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    let mic = null
    try {
      if (prefs.pauseOnRec !== false) window.dispatchEvent(new CustomEvent('roarme-play', { detail: null }))
      // one question for both (Alex, 12 Nov: the iPhone asked twice, every time)
      const both = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } } })
      mic = new MediaStream(both.getAudioTracks())
      const cam = new MediaStream(both.getVideoTracks())
      const video = document.createElement('video')
      video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '')
      video.srcObject = cam
      await video.play().catch(() => {})
      const S = 480
      const canvas = document.createElement('canvas')
      canvas.width = S; canvas.height = S
      const g = canvas.getContext('2d')
      const v = { cam, mic, video, canvas, facing: 'user', raf: 0, chunks: [] }
      const draw = () => {
        v.raf = requestAnimationFrame(draw)
        const vw = v.video.videoWidth
        const vh = v.video.videoHeight
        if (!vw || !vh) return
        const side = Math.min(vw, vh)
        g.save()
        if (v.facing === 'user') { g.translate(S, 0); g.scale(-1, 1) }
        g.drawImage(v.video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, S, S)
        g.restore()
      }
      draw()
      v.canFlip = !!canvas.captureStream
      const out = new MediaStream([...(v.canFlip ? canvas.captureStream(30) : cam).getVideoTracks(), ...mic.getAudioTracks()])
      const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || ''
      const mr = new MediaRecorder(out, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 1200000 })
      v.mr = mr
      v.type = mr.mimeType || type || 'video/webm'
      mr.ondataavailable = (e) => { if (e.data.size) v.chunks.push(e.data) }
      mr.start(250)
      v.started = Date.now()
      vRef.current = v
      setVrec({ started: v.started, cam, facing: 'user', locked, canFlip: v.canFlip, flash: false })
    } catch {
      mic?.getTracks().forEach((t) => t.stop())
      setErr('The camera is not allowed. Allow the camera and the microphone to send video messages.')
    }
  }
  const flipCam = async () => {
    const v = vRef.current
    if (!v?.canFlip) return
    const facing = v.facing === 'user' ? 'environment' : 'user'
    try {
      const cam = await camOf(facing)
      v.cam.getTracks().forEach((t) => t.stop())
      v.cam = cam
      v.facing = facing
      v.video.srcObject = cam
      await v.video.play().catch(() => {})
      if (v.flash && facing !== 'user') cam.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ torch: true }] }).catch(() => {})
      setVrec((x) => x && { ...x, cam, facing })
    } catch { /* the other camera is not there */ }
  }
  // the flash: the back camera's light where the phone lets a page turn it on; with the front camera the screen goes white
  const flashCam = () => {
    const v = vRef.current
    if (!v) return
    const on = !v.flash
    v.flash = on
    if (v.facing !== 'user') v.cam.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ torch: on }] }).catch(() => {})
    setVrec((x) => x && { ...x, flash: on })
  }
  const stopVideo = (keep) => {
    const v = vRef.current
    setVrec(null)
    if (!v) return
    vRef.current = null
    v.mr.onstop = async () => {
      cancelAnimationFrame(v.raf)
      v.cam.getTracks().forEach((t) => t.stop())
      v.mic.getTracks().forEach((t) => t.stop())
      const secs = (Date.now() - v.started) / 1000
      if (!keep || secs < 0.7) return
      const dur = Math.max(1, Math.round(secs))
      const ext = /mp4/.test(v.type) ? 'mp4' : 'webm'
      const file = new File(v.chunks, `Video message.${ext}`, { type: v.type.split(';')[0] })
      const tile = { id: crypto.randomUUID(), name: 'Video message', size: file.size, preview: '', p: 0, stage: 'prep', voice: true }
      setOutbox((l) => [...l, tile])
      stick.current = true
      try {
        const meta = await upload(file, 'file', { dur, round: true }, tile.id)
        stick.current = true
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'file', body: '', file: meta, reply_to: replyTo?.id || null }).select().single()
        if (error) throw error
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
        setReplyTo(null)
      } catch (e) {
        if (!e?.cancelled) setErr(errText(e))
      }
      dropOut(tile.id)
    }
    v.mr.stop()
  }
  stopRef.current = { voice: stopVoice, video: stopVideo }
  useEffect(() => {
    if (!vrec) return undefined
    const id = setTimeout(() => stopRef.current.video(true), Math.max(0, 60000 - (Date.now() - vrec.started)))
    return () => clearTimeout(id)
  }, [vrec?.started]) // eslint-disable-line react-hooks/exhaustive-deps
  // leaving the chat throws away what is being recorded
  useEffect(() => () => { if (vRef.current) stopRef.current.video(false); if (recRef.current) stopRef.current.voice(false) }, [])

  // the iPhone shows its magnifier and starts choosing text when a finger rests on the button (Alex, 12 Nov); a touch
  // that is not passed on stops it, and the pointer events that do the recording still come
  const noLoupe = useCallback((el) => { if (el && !el.dataset.noLoupe) { el.dataset.noLoupe = '1'; el.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault() }, { passive: false }) } }, [])
  // the microphone / camera button: a tap swaps them, a hold records, left throws away, up locks
  const holdStart = (e) => {
    if (e.button) return
    if (!canVoice) { setErr('This browser cannot record voice messages.'); return }
    const mode = recMode
    const h = { x: e.clientX, y: e.clientY, on: false, end: false, locked: false, p: null, d0: Date.now() }
    try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch { /* fine */ }
    const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel) }
    const finish = (keep) => {
      if (h.end) return
      h.end = true
      off()
      setHoldDx(0)
      // the phone asked for the camera or the microphone meanwhile and the finger had to answer: keep it recording, locked
      const asked = keep && !h.ready
      Promise.resolve(h.p).then(() => {
        if (asked && Date.now() - h.t0 > 900) { if (mode === 'video') setVrec((x) => x && { ...x, locked: true }); else setRec((x) => x && { ...x, locked: true }) } else stopRef.current[mode](keep)
      })
    }
    const lock = () => {
      h.locked = true
      off()
      setHoldDx(0)
      Promise.resolve(h.p).then(() => { if (mode === 'video') setVrec((x) => x && { ...x, locked: true }); else setRec((x) => x && { ...x, locked: true }) })
    }
    const move = (ev) => {
      if (!h.on) return
      const dx = ev.clientX - h.x
      const dy = ev.clientY - h.y
      if (dx < -110) finish(false)
      else if (dy < -80) lock()
      else setHoldDx(Math.min(0, dx))
    }
    const up = () => {
      if (!h.on) { clearTimeout(h.t); off(); setRecMode(mode === 'video' ? 'voice' : 'video'); return }
      // the recording starts very soon so a hold answers at once; a touch this short was still a tap
      if (Date.now() - h.d0 < 300) { finish(false); setRecMode(mode === 'video' ? 'voice' : 'video'); return }
      finish(true)
    }
    const cancel = () => { clearTimeout(h.t); if (h.on) finish(false); else off() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    h.t = setTimeout(() => { h.on = true; h.t0 = Date.now(); haptic(12); h.p = Promise.resolve(mode === 'video' ? startVideo(false) : startVoice(false)).then(() => { h.ready = true }) }, 130)
  }

  // an admin can delete anyone's message for everyone (Alex, 8 Nov: spam, insults); never edit it
  const [admin, setAdmin] = useState(false)
  useEffect(() => { amAdmin().then(setAdmin) }, [])
  const adminRemove = async (m) => {
    setMenu(null)
    if (!(await sure('Delete this message for everyone, as admin?'))) return
    const { error } = await supabase.rpc('roar_admin_delete_message', { m: m.id })
    if (error) { setErr(errText(error)); return }
    await vanish([m.id]).done
    setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, deleted_at: new Date().toISOString(), body: '' } : x)))
    toast('Deleted for everyone')
  }
  const remove = async (list) => {
    const ids = list.filter((m) => m.user_id === me.id).map((m) => m.id)
    if (!ids.length) return
    const at = new Date().toISOString()
    const out = vanish(ids)
    const { error } = await supabase.from('roar_messages').update({ deleted_at: at, body: '' }).in('id', ids)
    await out.done
    if (error) { out.back(); setErr(errText(error)) }
    else setMsgs((all) => all.map((x) => (ids.includes(x.id) ? { ...x, deleted_at: at, body: '' } : x)))
  }

  const react = async (m, emojiChar) => {
    haptic(8)
    setMenu(null)
    const mine = reacts.find((r) => r.message_id === m.id && r.user_id === me.id)
    if (mine?.emoji === emojiChar) {
      setReacts((list) => list.filter((r) => !(r.message_id === m.id && r.user_id === me.id)))
      await supabase.from('roar_reactions').delete().eq('message_id', m.id).eq('user_id', me.id)
    } else {
      setReacts((list) => [...list.filter((r) => !(r.message_id === m.id && r.user_id === me.id)), { message_id: m.id, user_id: me.id, emoji: emojiChar }])
      const { error } = await supabase.from('roar_reactions').upsert({ message_id: m.id, room_id: room.room_id, user_id: me.id, emoji: emojiChar }, { onConflict: 'message_id,user_id' })
      if (error) { setErr(errText(error)); loadReacts() }
    }
  }

  const pin = async (m) => {
    setMenu(null)
    const on = pinRows.some((p) => p.message_id === m.id)
    setPinRows((l) => (on ? l.filter((p) => p.message_id !== m.id) : [...l, { message_id: m.id, pinned_by: me.id, pinned_at: new Date().toISOString() }]))
    const { error } = on
      ? await supabase.from('roar_pins').delete().eq('message_id', m.id)
      : await supabase.from('roar_pins').insert({ message_id: m.id, room_id: room.room_id })
    if (error) setErr(errText(error))
    else toast(on ? 'Unpinned' : 'Pinned')
    loadPins()
  }
  const unpinAll = async () => {
    setPinView(false)
    setPinRows([])
    const { error } = await supabase.from('roar_pins').delete().eq('room_id', room.room_id)
    if (error) setErr(errText(error)); else toast('All unpinned')
    loadPins()
  }

  // a file sent before, sent again into this chat from the attach sheet's recent files (Alex, 12 Nov)
  const resend = async (m) => {
    if (sealOn) { setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return false }
    const { data, error } = await copyMessageTo(m, room.room_id, me.id)
    if (error) { setErr(errText(error)); return false }
    stick.current = true
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    return true
  }
  // a message that shows as a card (a scheduled call, a place, an article): its text in body, the card's details in file
  // a poll (Alex, 15 Nov): the message (its words are the question, for the list and notifications), then the poll's row
  const sendPoll = async (poll) => {
    if (sealOn) { setAttach(null); setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return false }
    const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: `📊 ${poll.question}`, file: { poll: true } }).select().single()
    if (error) { setErr(errText(error)); return false }
    const { error: e2 } = await supabase.from('roar_polls').insert({ message_id: data.id, room_id: room.room_id, created_by: me.id, ...poll })
    if (e2) { await supabase.from('roar_messages').delete().eq('id', data.id); setErr(/roar_polls/.test(e2.message || '') ? 'Polls are not ready yet (supabase/polls.sql).' : errText(e2)); return false }
    stick.current = true
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    return true
  }
  // a live location (Alex, 15 Nov): the message, then its row in roar_live that this phone keeps moving (live.js)
  const sendLive = async ({ lat, lng, acc, hours }) => {
    if (sealOn) { setAttach(null); setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    const until = hours ? new Date(Date.now() + hours * 3600e3).toISOString() : null
    const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: 'Live Location', file: { live: { until }, location: { lat, lng, z: 16, name: 'Live Location', addr: '' } } }).select().single()
    if (error) { setErr(errText(error)); return }
    const { error: e2 } = await supabase.from('roar_live').insert({ message_id: data.id, room_id: room.room_id, user_id: me.id, lat, lng, acc, until })
    if (e2) setErr('Live location is not ready yet (supabase/live-location.sql).')
    else startLive(data.id, until)
    setAttach(null)
    stick.current = true
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
  }
  const sendCard = async (body, file, done, close) => {
    if (sealOn) { close?.(); setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return false }
    const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body, file }).select().single()
    if (error) { setErr(errText(error)); return false }
    close?.()
    stick.current = true
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    if (file?.event) window.dispatchEvent(new Event('roarme-cal')) // the calendar under Tasks shows it at once
    if (done) toast(done)
    return true
  }
  // one's own text messages can be changed; a locked one only while its stretch of Encrypted Chat is still on
  // a photo or video of one's own is edited too (its caption, and its picture through the button left of the box)
  const canEdit = (m) => m.user_id === me.id && (m.kind === 'text' || mediaMsg(m)) && !m.file?.capsule && !m.file?.post && (!m.sealed || (m.sealed === sealOn?.id && keyOk && !m.locked))
  const askSeal = async () => {
    setSealAsk({ missing: null })
    const missing = await withoutDevice(room.members || []).catch(() => [])
    setSealAsk((a) => (a ? { ...a, missing: missing.filter((id) => id !== me.id) } : a))
  }
  const turnOn = async () => {
    setSealAsk((a) => ({ ...a, busy: true }))
    try { await startEncrypted(room.room_id, room.members || [], me.id); setSealAsk(null); toast('Encrypted Chat is on') } catch (e) { setSealAsk(null); setErr(errText(e)) }
    reloadSeal()
  }
  const turnOff = async () => {
    try { await endEncrypted(room.room_id); toast('Encrypted Chat is off') } catch (e) { setErr(errText(e)) }
    reloadSeal()
  }
  const textOf = (m) => (m.kind === 'system' ? previewText(m.body, 'system') : m.sealed && !m.body ? 'Encrypted message' : m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? (m.file?.round ? 'Video message' : `${isAudioFile(m.file) ? '🎵 ' : ''}${m.file?.name || 'File'}`) : m.reply_to ? splitQuote(m.body).rest : m.body)
  const copy = async (s, what = 'Copied') => { try { await navigator.clipboard.writeText(s); haptic(6); toast(what) } catch { toast('Copy did not work here') } }
  // the first web address written in a message (Alex, 9 Nov: Copy Link only when the message has one, and it copies that)
  const urlIn = (m) => { const t = textOf(m); return typeof t === 'string' ? (t.match(/\bhttps?:\/\/[^\s<>"')\]]+/i)?.[0] || '').replace(/[.,;:!?]+$/, '') : '' }

  // who has read a message of mine: everyone else whose read mark is past it
  const seenBy = (m) => Object.entries(reads).filter(([uid, at]) => uid !== me.id && at && at >= m.created_at).map(([uid]) => uid)

  const openMenu = (e, m) => {
    if (m.deleted_at || picked) return
    e.preventDefault()
    const w = 250, h = 500
    const x = Math.min(e.clientX, window.innerWidth - w - 12)
    const y = Math.max(70, Math.min(e.clientY, window.innerHeight - h - 12))
    // the keyboard goes down first, so it never covers the menu (Alex, 6 Dec 2026); the menu is placed once it has fallen
    const fld = document.activeElement
    if (fld && /^(TEXTAREA|INPUT)$/.test(fld.tagName) && document.documentElement.classList.contains('kb')) {
      fld.blur()
      setTimeout(() => setMenu({ m, x, y: Math.max(70, Math.min(y, window.innerHeight - h - 12)) }), 340)
      return
    }
    setMenu({ m, x, y })
  }
  // the menu always fits on the screen (Alex, 8 Nov: "always inside the edges of the screen"): once it is drawn it is
  // measured, the reactions above the list too, without its opening zoom, and moved in from every edge, clear of the
  // clock and the home bar; taller than the screen, its list scrolls (styles.css)
  // Messages run on under the chat's head and soften there (Alex, 22 Nov, from Telegram's head: "this blur and fade,
  // not cut as ours"): the room is told how tall everything above the messages is (--under: the head, Now playing,
  // the pinned message), the stylesheet lets the list start that much higher and fades and blurs it there
  useLayoutEffect(() => {
    const sc = scrollRef.current
    const host = sc?.parentElement
    if (!sc || !host || typeof ResizeObserver === 'undefined') return
    let ro = null
    const put = () => {
      let h = 0
      for (let n = sc.previousElementSibling; n; n = n.previousElementSibling) {
        const cs = getComputedStyle(n)
        if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none') continue
        h += n.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0)
      }
      host.style.setProperty('--under', `${Math.round(h)}px`)
    }
    const watch = () => {
      ro?.disconnect()
      ro = new ResizeObserver(put)
      for (let n = sc.previousElementSibling; n; n = n.previousElementSibling) ro.observe(n)
      put()
    }
    const mo = new MutationObserver(watch)
    mo.observe(host, { childList: true })
    watch()
    return () => { mo.disconnect(); ro?.disconnect() }
  }, [room.room_id])
  const menuRef = useRef(null)
  useLayoutEffect(() => {
    const el = menuRef.current
    if (!menu || !el) return
    const safe = (() => {
      const p = document.createElement('div')
      p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
      document.body.appendChild(p)
      const c = getComputedStyle(p)
      const v = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 }
      p.remove()
      return v
    })()
    const vw = window.visualViewport?.width || window.innerWidth
    const vh = window.visualViewport?.height || window.innerHeight
    const w = Math.max(el.offsetWidth, el.scrollWidth, ...[...el.children].map((c) => c.offsetWidth))
    const h = el.offsetHeight
    let left = Math.max(8 + safe.l, Math.min(menu.x, vw - w - 8 - safe.r))
    let top = Math.max(8 + safe.t, Math.min(menu.y, vh - h - 8 - safe.b))
    // As Telegram's (Alex, 21 Nov): the pressed message stays sharp over the blurred chat (a copy of its row laid over
    // the veil, under the menu, taking no touches), the reactions stand right over it and the menu right under it, on
    // the message's own side; when they would not fit, the message moves up or down with them. A message too tall
    // for that keeps its place and the menu stands where the finger was, as before.
    let box = null
    const rx = el.querySelector('.rx-pick')
    if (rx) rx.style.marginBottom = ''
    const row = document.getElementById(`m-${menu.m.id}`)?.querySelector('.msg') || document.querySelector(`.scroll [data-cg="${menu.m.id}"]`)?.closest('.msg')
    if (row) {
      const r = row.getBoundingClientRect()
      const cs = getComputedStyle(row)
      const c = row.cloneNode(true)
      c.classList.remove('fresh', 'flash', 'hit', 'hit-now')
      c.querySelectorAll('.held, .pressing').forEach((n) => n.classList.remove('held', 'pressing'))
      c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
      c.querySelectorAll('video, audio').forEach((v) => { v.removeAttribute('autoplay'); v.muted = true })
      // a copied <video> starts empty, so the lifted message showed a grey box where its video was (Alex, 17 Dec 2026):
      // the copy takes a still of the frame on screen, or, where that cannot be read, goes to the same moment itself
      const vids = row.querySelectorAll('video'), cvs = c.querySelectorAll('video')
      vids.forEach((v, n) => {
        const cv = cvs[n]
        if (!cv) return
        try {
          if (v.readyState < 2 || !v.videoWidth) throw new Error('no frame yet')
          const k = Math.min(1, 720 / v.videoWidth)
          const can = document.createElement('canvas')
          can.width = Math.round(v.videoWidth * k); can.height = Math.round(v.videoHeight * k)
          can.getContext('2d').drawImage(v, 0, 0, can.width, can.height)
          cv.setAttribute('poster', can.toDataURL('image/jpeg', 0.8))
          cv.removeAttribute('src'); cv.preload = 'none'
        } catch {
          const at = v.currentTime || 0.5
          cv.preload = 'auto'
          cv.addEventListener('loadedmetadata', () => { try { cv.currentTime = at } catch { /* stays at its start */ } }, { once: true })
        }
      })
      c.style.paddingLeft = cs.paddingLeft
      c.style.paddingRight = cs.paddingRight
      c.style.margin = '0'
      box = document.createElement('div')
      box.className = 'msg-lift'
      box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`
      box.appendChild(c)
      document.body.appendChild(box)
      // measured on the copy, which stands still at the very same place: the real message is sunk or mid-pop under the
      // finger just then (scaled), and its size read small, so the menu rode over the message's foot (Alex, 22 Nov)
      const b = (c.querySelector('.bubble') || c).getBoundingClientRect()
      const room = vh - 24 - safe.t - safe.b
      if (!mouse && rx && h + b.height + 8 <= room) {
        rx.style.marginBottom = `${b.height + 8}px`
        const mine = row.classList.contains('mine')
        el.dataset.side = mine ? 'r' : 'l'
        left = Math.max(8 + safe.l, Math.min(mine ? b.right - w : b.left, vw - w - 8 - safe.r))
        const want = b.top - rx.offsetHeight - 8
        top = Math.max(8 + safe.t, Math.min(want, vh - (h + b.height + 8) - 8 - safe.b))
        // the message glides to its new place (Telegram's way), it does not jump
        if (top !== want) {
          const dy = top - want
          if (calm()) box.style.top = `${r.top + dy}px`
          else requestAnimationFrame(() => requestAnimationFrame(() => { if (box) box.style.transform = `translateY(${dy}px)` }))
        }
      }
    }
    el.style.left = `${left}px`
    el.style.top = `${top}px`
    // leaving, as Telegram's: a copy of the menu draws back into its corner and fades, the reactions and the veil fade,
    // the message glides home; the real ones are already gone, so nothing waits on this
    return () => {
      if (calm()) { box?.remove(); return }
      const out = el.cloneNode(true)
      out.classList.add('tgm-out')
      const veil = document.createElement('div')
      veil.className = 'scrim blur msg-veil tgm-out'
      document.body.append(veil, out)
      if (box) { box.style.transform = ''; box.classList.add('tgm-home') }
      const gone = box
      setTimeout(() => { out.remove(); veil.remove(); gone?.remove() }, 180)
    }
  }, [menu])
  // The menu opens only on a message itself (Alex, 16 Oct): a right click on it with a mouse, a long press on it on a
  // touch screen (11 Nov: no longer a tap); a click on the empty space beside it does nothing. A double click is the quick reaction;
  // a photo, a link or a button inside it does its own thing.
  const tapTimer = useRef(0)
  const mouse = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  const onBubble = (e) => !!e.target.closest?.('.bubble, .bubble-col > .link-vid, .bubble-col > .unf-out')
  const heldAt = useRef(0) // a long press just opened the menu: the click of the finger lifting does nothing more
  const liftGuard = useRef(0) // until then a click on the menu or its scrim is the finger lifting, not a choice
  const lifting = () => Date.now() < liftGuard.current
  // a simple tap on a message opens nothing (Alex, 11 Nov): on a touch screen the menu comes only with a long press
  const onTap = () => {}
  const autoDl = room.kind === 'group' ? prefs.dlGroups !== false : prefs.dlPrivate !== false
  const bornAt = useRef(Date.now()) // messages newer than the opening of the chat fly in
  const onDouble = (m, e) => {
    if (m.deleted_at || picked) return
    const how = prefs.doubleTap
    if (how === 'edit' && canEdit(m)) { setReplyTo(null); setEditing(m); setText(textOf(m)) }
    else if (how === 'forward') { if (!m.sealed) setForward([m]) }
    else if (how === 'reply' || how === 'edit') setReplyTo(m)
    else { react(m, prefs.quick); if (!reactsOf[m.id]?.[prefs.quick]?.mine) burst(prefs.quick, e?.clientX, e?.clientY) }
  }

  // Quote (Alex, 31 Oct, after Telegram): words selected in one message with the mouse get a small bar, Copy and Quote;
  // on a phone, where messages are not selectable, the menu's Quote opens the message to pick the words from
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !mouse) return undefined
    const elOf = (n) => (n?.nodeType === 1 ? n : n?.parentElement)
    const up = () => setTimeout(() => {
      const s = window.getSelection()
      const t = s && !s.isCollapsed ? s.toString().trim() : ''
      const a = t && elOf(s.anchorNode)?.closest('.bubble .text')
      const row = a && a === elOf(s.focusNode)?.closest('.bubble .text') ? a.closest('[id^="m-"]') : null
      const m = row && hands.current.byId[row.id.slice(2)]
      if (!m || m.deleted_at || m.kind !== 'text') { setSelBar(null); return }
      const r = s.getRangeAt(0).getBoundingClientRect()
      setSelBar({ m, text: t, x: Math.max(90, Math.min(r.left + r.width / 2, window.innerWidth - 90)), y: Math.max(70, r.top) })
    }, 0)
    const gone = () => { const s = window.getSelection(); if (!s || s.isCollapsed) setSelBar(null) }
    el.addEventListener('mouseup', up)
    document.addEventListener('selectionchange', gone)
    return () => { el.removeEventListener('mouseup', up); document.removeEventListener('selectionchange', gone) }
  }, [room.room_id]) // eslint-disable-line react-hooks/exhaustive-deps
  const quoteIt = (m, words) => {
    setEditing(null); setReplyTo(m); setQuote(words.trim()); setSelBar(null); setQuotePick(null)
    window.getSelection()?.removeAllRanges()
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  // the small format bar: it shows over the box while some text is selected (Alex, 16 Oct)
  const [sel, setSel] = useState(null)
  const readSel = (el) => {
    const n = el && el.selectionEnd > el.selectionStart ? { a: el.selectionStart, b: el.selectionEnd } : null
    // the phone's Cut / Copy menu comes with a new choice of words and goes once a button of ours is pressed, so the bar
    // steps up only for a choice the finger has just made (Alex, 29 Nov: "it moved for no reason")
    const o = selNow.current
    if (!n) setMenuUp(false); else if (!o || o.a !== n.a || o.b !== n.b) setMenuUp(!barTap.current && !inApp())
    selNow.current = n
    setSel(n)
    if (n && (!o || o.a !== n.a || o.b !== n.b)) spellRef.current?.(n.a, n.b)
    // the phone's own menu may still come up with a choice of words: our own stands, the phone's is told to go
    if (n && ownMenuRef.current) { clipNativeRef.current?.('hide').catch(() => {}); setTimeout(() => clipNativeRef.current?.('hide').catch(() => {}), 250) }
  }
  const selNow = useRef(null)
  const ownMenuRef = useRef(false)
  const clipNativeRef = useRef(null)
  const [menuUp, setMenuUp] = useState(false)
  const barTap = useRef(false)
  // Paste with nothing chosen (Alex, 5 Dec: "it does not give me Paste though I copied from elsewhere"): the phone's own menu is off
  // while the box has the cursor, so a second tap on the box (or a hold on it) brings our Paste, as iOS does on the caret
  const [pasteUp, setPasteUp] = useState(false)
  const focusAt = useRef(0)
  const holdPaste = useRef(0)
  // inside the iPhone app the phone's own Cut / Copy / Paste menu is off while the box has the cursor
  // (mobile/ios-app/RoarMenu.swift), and ours stands over the Formatting Bar (Alex, 29 Nov)
  const clipNative = (m, args = {}) => { const C = window.Capacitor; try { return (C?.Plugins?.RoarMenu?.[m]?.(args) || C?.nativePromise?.('RoarMenu', m, args) || Promise.reject(new Error('no'))) } catch (e) { return Promise.reject(e) } }
  const ownMenu = inApp()
  ownMenuRef.current = ownMenu
  clipNativeRef.current = clipNative
  // the right spellings of the word under the cursor, or of the one chosen word, from the iPhone's own dictionary
  // (RoarMenu.spell; Alex, 18 Dec 2026): they stand first in our capsule, and a tap puts the word right
  const [fix, setFix] = useState(null)
  const spellAsk = useRef(0)
  const spellRef = useRef(null)
  const spellAt = (a, b) => {
    const my = ++spellAsk.current
    if (!ownMenu || !prefs.spell) { setFix(null); return }
    const t = inputRef.current?.value ?? ''
    const L = /[\p{L}\p{M}'’]/u
    let s = a, e = b
    if (b > a) { if (![...t.slice(a, b)].every((c) => L.test(c))) { setFix(null); return } }
    else { while (s > 0 && L.test(t[s - 1])) s--; while (e < t.length && L.test(t[e])) e++ }
    const word = t.slice(s, e)
    if (word.length < 2) { setFix(null); return }
    clipNative('spell', { word }).then((r) => {
      if (my !== spellAsk.current) return
      const guesses = (r?.wrong && Array.isArray(r.guesses) ? r.guesses : []).filter((g) => typeof g === 'string' && g && g !== word).slice(0, 2)
      if (!guesses.length) { setFix(null); return }
      setFix({ a: s, b: e, word, guesses })
      if (b === a) setPasteUp(true)
    }).catch(() => { if (my === spellAsk.current) setFix(null) })
  }
  spellRef.current = spellAt
  const fixWith = (g) => {
    const el = inputRef.current, f = fix
    if (!el || !f || text.slice(f.a, f.b) !== f.word) { setFix(null); return }
    haptic(6)
    setFix(null); setPasteUp(false)
    setText(text.slice(0, f.a) + g + text.slice(f.b))
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = f.a + g.length; readSel(el) })
  }
  const fixBtns = fix ? fix.guesses.map((g) => <button key={g} type="button" className="clip-fix" onClick={() => fixWith(g)}>{g}</button>) : null
  const clip = async (what) => {
    const el = inputRef.current
    if (!el) return
    const a = el.selectionStart, b = el.selectionEnd
    const picked = text.slice(a, b)
    if (what !== 'paste') {
      if (!picked) return
      await clipNative('copy', { text: picked }).catch(() => navigator.clipboard?.writeText?.(picked))
      haptic(6)
      if (what === 'cut') { const v = text.slice(0, a) + text.slice(b); setText(v); requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a; readSel(el) }) }
      else requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = b; readSel(el) })
      return
    }
    let got = ''
    try { got = (await clipNative('paste'))?.text || '' } catch { try { got = await navigator.clipboard.readText() } catch { /* nothing to paste */ } }
    if (!got) return
    const v = text.slice(0, a) + got + text.slice(b)
    setText(v)
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + got.length; readSel(el) })
  }
  // inside the iPhone app a long press that picks words may not reach React's onSelect, so the page's own selectionchange
  // and the finger's release read the choice too (Alex, 29 Nov: the bar stayed under the phone's Cut / Copy menu)
  useEffect(() => {
    const look = () => { const el = inputRef.current; if (el && document.activeElement === el) readSel(el) }
    const later = () => setTimeout(look, 350)
    document.addEventListener('selectionchange', look)
    document.addEventListener('touchend', later, true)
    return () => { document.removeEventListener('selectionchange', look); document.removeEventListener('touchend', later, true) }
  })
  /* the "Aa" button in the box (Alex, 29 Nov: "an easier way for the bar to come out"): it opens the bar with nothing
     selected; B, I, U or S then mark what is typed from there on until pressed again (typeMarks), selected words as before */
  const [fmtOpen, setFmtOpen] = useState(false)
  const [typeMarks, setTypeMarks] = useState([])
  const composing = useRef(null) // where the keyboard's composition started (Greek accents), marked once it ends
  useEffect(() => { if (!text) { setFmtOpen(false); setTypeMarks([]) } }, [text])
  const markTyped = (prev, next) => {
    if (!typeMarks.length || next.length <= prev.length) return null
    let a = 0
    while (a < prev.length && prev[a] === next[a]) a++
    let e = 0
    while (e < prev.length - a && prev[prev.length - 1 - e] === next[next.length - 1 - e]) e++
    const b = next.length - e
    if (b <= a) return null
    let t = next, ra = a, rb = b
    for (const k of typeMarks) { const r = markName(t, ra, rb, k); t = r.text; ra = r.a; rb = r.b }
    return { t, caret: rb }
  }
  const typeIn = (el, v) => {
    const r = composing.current == null ? markTyped(text, v) : null
    if (!r) { setText(v); return }
    setText(r.t)
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = r.caret; setCaret(r.caret) })
  }
  /* the Formatting Bar (Alex, 29 Nov, A of https://claude.ai/artifact/3xQPQeGekhXWzsYXnNYkBh): with Settings > Chats > Typing >
     Formatting Bar on, it rises by itself over the box with the first letter, exactly as wide as the box: Undo, Redo · B, I,
     U, S · Bullets, Numbers. Off, the Aa and the bar over selected words stay as they were. */
  const barOn = !!prefs.fmtBar
  // the message's alignment, set in full-screen writing and kept when it closes, so the writing box shows it and sends it too
  const [boxAlign, setBoxAlign] = useState('left')
  const [boxIn, setBoxIn] = useState(false)
  const barHold = useRef(0)
  /* room for the Formatting Bar (18 Dec 2026, a colleague's screenshot: "when I go to write the last message does not show,
     the bar is over it, it needs a little space"): while the bar stands over the box the message list gets the bar's
     own height more at its foot, and a chat at its newest stays at its newest, so the last message is just over the bar. */
  const fmtShown = !!(text && !sealOn && ((barOn && boxIn) || fmtOpen || sel))
  useLayoutEffect(() => {
    const sc = scrollRef.current
    if (!sc) return
    const near = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 80
    if (!fmtShown) { if (sc.style.paddingBottom) { sc.style.paddingBottom = ''; } return }
    const bar = sc.closest('.room-view')?.querySelector('.compose-box > .fmt-full')
    const h = bar ? bar.offsetHeight : 40
    sc.style.paddingBottom = `${12 + h + 10}px`
    if (stick.current || near) sc.scrollTop = sc.scrollHeight
  }, [fmtShown])
  const hist = useRef({ past: [text], at: 0, t: 0, skip: false })
  useEffect(() => {
    const h = hist.current
    if (h.skip) { h.skip = false; return }
    if (!text) { hist.current = { past: [''], at: 0, t: 0, skip: false }; setBoxAlign('left'); return }
    if (h.past[h.at] === text) return
    const now = Date.now()
    // letters typed close together are one step; a pause or a mark starts the next
    if (now - h.t < 700 && h.at > 0 && h.at === h.past.length - 1) h.past[h.at] = text
    else { h.past = h.past.slice(0, h.at + 1); h.past.push(text); if (h.past.length > 100) h.past.shift(); h.at = h.past.length - 1 }
    h.t = now
  }, [text])
  const histGo = (d) => {
    const h = hist.current, i = h.at + d
    if (i < 0 || i >= h.past.length) return
    h.at = i; h.skip = true; h.t = 0
    const v = h.past[i]
    setText(v)
    const el = inputRef.current
    if (el) requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = v.length })
  }
  const NUM_RX = /^\d+\. /
  const listBox = (kind) => {
    const el = inputRef.current
    if (!el) return
    const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1
    let b = text.indexOf('\n', el.selectionEnd)
    if (b < 0) b = text.length
    const lines = text.slice(a, b).split('\n')
    const has = (l) => (kind === 'ul' ? l.startsWith('• ') : NUM_RX.test(l))
    const on = lines.every(has)
    const bare = (l) => l.replace(/^• /, '').replace(NUM_RX, '')
    const block = lines.map((l, i) => (on ? bare(l) : (kind === 'ul' ? `• ${bare(l)}` : `${i + 1}. ${bare(l)}`))).join('\n')
    hist.current.t = 0
    const next = text.slice(0, a) + block + text.slice(b)
    setText(next)
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + block.length; setCaret(a + block.length) })
  }
  // Enter on a "• " or "3. " line goes on with the next one; an empty one ends the list
  const listEnter = (e) => {
    const el = e.currentTarget
    const p = el.selectionStart
    const a = text.lastIndexOf('\n', p - 1) + 1
    const line = text.slice(a, p)
    const num = line.match(/^(\d+)\. /)
    if (!line.startsWith('• ') && !num) return false
    e.preventDefault()
    if (line === '• ' || (num && line === num[0])) {
      const v = text.slice(0, a) + text.slice(p)
      setText(v); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a })
      return true
    }
    const lead = num ? `${+num[1] + 1}. ` : '• '
    const v = `${text.slice(0, p)}\n${lead}${text.slice(el.selectionEnd)}`
    setText(v); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = p + 1 + lead.length; setCaret(p + 1 + lead.length) })
    return true
  }
  const applyMark = (mark) => {
    const el = inputRef.current
    if (!el) return
    const k = UNI_MARK[mark]
    if (k && el.selectionStart === el.selectionEnd) {
      setTypeMarks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l.filter((x) => !(k === 'b' && x === 'i') && !(k === 'i' && x === 'b')), k]))
      return
    }
    const r = markSel(el, text, mark)
    if (!r) return
    const { next, caretA, caretB } = r
    setText(next)
    requestAnimationFrame(() => { el.focus(); el.selectionStart = caretA; el.selectionEnd = caretB; readSel(el) })
  }

  const onKey = (e) => {
    // Cmd/Ctrl + B bold, I italic, U underline, E code, Shift+X strike, Shift+P spoiler, around what is selected
    const fmtKey = (e.metaKey || e.ctrlKey) && ({ b: '**', i: '_', u: '__', e: '`', ...(e.shiftKey ? { x: '~~', p: '||' } : {}) })[e.key.toLowerCase()]
    if (fmtKey && e.currentTarget) {
      e.preventDefault()
      applyMark(fmtKey)
      return
    }
    if (mentionHits.length && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); pickMention(mentionHits[0]); return }
    // a phone sends with the arrow and Enter is a new line, unless chosen otherwise (Alex, 15 Nov; prefs.enterSendsPhone)
    const enterSends = onPhone() ? !!prefs.enterSendsPhone : prefs.enterSends
    const sendKey = enterSends ? e.key === 'Enter' && !e.shiftKey : e.key === 'Enter' && (e.metaKey || e.ctrlKey)
    if (sendKey) { e.preventDefault(); send(); return }
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && listEnter(e)) return
    // with nothing to cancel, Esc lets the writing box go, so the keyboard's arrows move about the chats (26 Nov)
    if (e.key === 'Escape') { if (!replyTo && !editing) e.currentTarget.blur(); setReplyTo(null); if (editing) { setEditing(null); setText('') } }
    if (e.key === 'ArrowUp' && !text && !e.altKey) {
      const mine = [...msgs].reverse().find((m) => canEdit(m) && !m.deleted_at)
      if (mine) { e.preventDefault(); setEditing(mine); setText(mine.body) }
    }
  }

  // looking for words in this chat
  // the search also reads a link's preview (its title, line and site); previews not yet on the device are asked for
  // while searching, a few at a time, and the results grow as they come (Alex, 6 Dec)
  const [unfTick, setUnfTick] = useState(0)
  const findOn = !!(find || '').trim()
  useEffect(() => {
    if (!findOn) return undefined
    let off = false
    const urls = [...new Set(msgs.filter((m) => !m.deleted_at && !m.no_preview && m.body).map((m) => firstUrl(m.body)).filter((u) => u && linkWords(u) === null))].slice(-80)
    ;(async () => {
      for (let i = 0; i < urls.length && !off; i += 6) {
        await Promise.all(urls.slice(i, i + 6).map((u) => unfurl(u)))
        if (!off) setUnfTick((n) => n + 1)
      }
    })()
    return () => { off = true }
  }, [findOn, msgs])
  const found = useMemo(() => {
    const t = fold((find || '').trim())
    if (!t && !findWho) return []
    const has = (m) => {
      if (!m.body) return false
      if (fold(m.body).includes(t)) return true
      const u = !m.no_preview && firstUrl(m.body)
      const w = u && linkWords(u)
      return !!w && fold(w).includes(t)
    }
    return msgs.filter((m) => !m.deleted_at && m.kind !== 'system' && (!findWho || m.user_id === findWho) && (!t || has(m))).map((m) => m.id)
  }, [find, msgs, findWho, unfTick])
  // the first message of a chosen day (or the nearest after it)
  const goDay = (v) => {
    if (!v) return
    const from = new Date(`${v}T00:00:00`).getTime()
    const m = msgs.find((x) => !x.deleted_at && new Date(x.created_at).getTime() >= from) || msgs[msgs.length - 1]
    if (m) goTo(m.id)
  }
  const pickDay = () => { const el = dateRef.current; if (!el) return; try { el.showPicker ? el.showPicker() : el.click() } catch { el.click() } }
  useEffect(() => { if (found.length) { const id = found[found.length - 1 - Math.min(findAt, found.length - 1)]; if (id) goTo(id) } }, [found, findAt]) // eslint-disable-line react-hooks/exhaustive-deps
  // the one found now, and the words themselves marked in every found message (Alex, 12 Nov: "show where it is")
  const nowId = find && found.length ? found[found.length - 1 - Math.min(findAt, found.length - 1)] : ''
  const findRx = useMemo(() => { const t = (find || '').trim(); try { return t ? new RegExp(`(${foldRx(t)})`, 'giu') : null } catch { return null } }, [find])

  const byId = useMemo(() => Object.fromEntries(msgs.map((m) => [m.id, m])), [msgs])
  const replyCount = useMemo(() => { const n = {}; msgs.forEach((m) => { if (m.reply_to && !m.deleted_at) n[m.reply_to] = (n[m.reply_to] || 0) + 1 }); return n }, [msgs])
  const reactsOf = useMemo(() => {
    const out = {}
    for (const r of reacts) {
      const per = (out[r.message_id] = out[r.message_id] || {})
      const e = (per[r.emoji] = per[r.emoji] || { n: 0, mine: false, who: [] })
      e.n += 1
      e.who.push(r.user_id)
      if (r.user_id === me.id) e.mine = true
    }
    return out
  }, [reacts, me.id])
  // the full-screen viewer pages through the chat's photos and videos (a video opens there too, Alex, 21 Nov)
  const photos = useMemo(() => msgs.filter((m) => !m.deleted_at && (m.kind === 'image' || (m.kind === 'file' && /^video\//.test(m.file?.type || '') && !m.file?.asFile && !m.file?.round && !m.file?.bucket))), [msgs])
  const openPhoto = async (m) => {
    const items = await Promise.all(photos.map(async (x) => ({ url: (/^video\//.test(x.file?.type || '') ? vidNow(x.file) : picNow(x.file)) || await fileLink(x.file), type: x.file?.type, name: x.file?.name, thumb: x.kind === 'image' && x.file?.thumb && !picNow(x.file) ? picNow(thumbOf(x.file)) : '', who: x.user_id === me.id ? 'You' : nameOf(people[x.user_id]), at: x.created_at, m: x })))
    setViewer({ items, index: Math.max(0, photos.findIndex((x) => x.id === m.id)) })
  }
  // @username in a message, lit up
  // links that open (in the browser, a new tab) and @usernames lit up, inside a message's text
  const markFound = (s) => withMentions(s).flatMap((part, n) => (typeof part !== 'string' || !findRx ? [part]
    : part.split(findRx).map((x, j) => (j % 2 ? <mark key={`f${n}-${j}`} className="find-mark">{x}</mark> : x))))
  // a long link stays on one line and fades out where it is cut, only to the eye (Alex, 5 Dec 2026); tapped or copied it is whole
  const fitLink = (el) => { if (el) el.classList.toggle('cut', el.scrollWidth > el.clientWidth + 1) }
  // a link message with its picture under it keeps to one line: its words fade out under the time when they do not fit (Alex, 5 Dec 2026)
  const fitText = (el) => { if (el) requestAnimationFrame(() => el.classList.toggle('cut', el.scrollWidth > el.clientWidth + 1)) }
  const withMentions = (s) => {
    const parts = String(s).split(tagKey ? /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@[\p{L}\p{N}_]{2,24}|#[\p{L}\p{N}_]{2,24})/gu : /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@[\p{L}\p{N}_]{2,24})/gu)
    return parts.map((p, i) => {
      if (!(i % 2)) return tmlWord(p, true, mojify) // our own emoji in place of the phone's (RoarMoji); THEMADLIONS as its logo
      if (p.startsWith('#')) return roomTags.includes(p.slice(1).toLowerCase()) ? <span key={i} role="button" tabIndex={0} className="ht-word" onClick={(e) => { e.stopPropagation(); pickTag(p.slice(1).toLowerCase()) }}>{p}</span> : p
      if (p.startsWith('@')) return <span key={i} className={`mention${mentionsMe(p, me, roles) ? ' me' : ''}`}>{p}</span>
      const tail = (p.match(/[.,;:!?)\]]+$/) || [''])[0]
      const url = tail ? p.slice(0, -tail.length) : p
      return <span key={i}><a className="msg-link" ref={fitLink} href={url.startsWith('www.') ? `https://${url}` : url} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>{url}</a>{tail}</span>
    })
  }

  // a chat with one person shows only the name; @username and last seen are in the profile (Alex, 14 Nov). Groups keep their count
  const endsAt = useGroupEnd(room.room_id, room.kind === 'group')
  const sub = endsAt ? endsText(endsAt) : room.kind === 'group' && !room.project ? `${(room.members || []).length} ${(room.members || []).length === 1 ? 'member' : 'members'}` : ''
  // "typing…" under the name in the head too, small (Alex, 21 Nov: "everywhere, but discreetly")
  const [typer, setTyper] = useState('')
  useEffect(() => onTyping((m) => setTyper((t) => (m[room.room_id] || '') === t ? t : (m[room.room_id] || ''))), [room.room_id])
  const typingSub = typer && typer !== me.id ? (room.kind === 'group' && people[typer] ? `${nameOf(people[typer]).split(' ')[0]} is typing` : 'typing') : ''
  // the dots at the foot come into sight when the chat is already at its newest message
  useEffect(() => {
    if (!typingSub) return
    const el = scrollRef.current
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight })
  }, [typingSub]) // eslint-disable-line react-hooks/exhaustive-deps
  // a scheduled call in this chat: a notice when it starts (while the app is open)
  useEffect(() => {
    const timers = msgs.filter((m) => m.file?.event && !m.deleted_at).map((m) => {
      const wait = new Date(m.file.event.start).getTime() - Date.now()
      if (wait <= 0 || wait > 864e5) return null
      return setTimeout(() => {
        toast(`Starting now: ${m.file.event.title}`)
        try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('RoarMe', { body: `Starting now: ${m.file.event.title}` }) } catch { /* not allowed here */ }
      }, wait)
    }).filter(Boolean)
    return () => timers.forEach(clearTimeout)
  }, [msgs]) // eslint-disable-line react-hooks/exhaustive-deps

  // pinned messages older than what is loaded are fetched on their own
  useEffect(() => {
    const missing = pinRows.map((p) => p.message_id).filter((id) => !byId[id] && !pinExtra[id])
    if (!missing.length) return
    supabase.from('roar_messages').select('*').in('id', missing).then(({ data }) => { if (data?.length) setPinExtra((x) => ({ ...x, ...Object.fromEntries(data.map((m) => [m.id, m])) })) })
  }, [pinRows, byId]) // eslint-disable-line react-hooks/exhaustive-deps -- byId too: a long chat trimmed back can drop an old pinned one
  const pinExtraList = useMemo(() => Object.values(pinExtra), [pinExtra])
  const pinOpened = useOpened(pinExtraList, room.room_id, me.id, sealOn?.id)
  const pinOpenedById = useMemo(() => Object.fromEntries(pinOpened.map((m) => [m.id, m])), [pinOpened])
  const pinnedSet = useMemo(() => new Set(pinRows.map((p) => p.message_id)), [pinRows])
  const pinnedList = pinRows.map((p) => byId[p.message_id] || pinOpenedById[p.message_id]).filter((m) => m && !m.deleted_at)
  const pinned = pinnedList[pinnedList.length - 1] || null
  /* who made a plain group: "owner" beside their name (Alex, 15 Dec 2026); read once per group */
  const [ownerId, setOwnerId] = useState(() => OWNERS.get(room.room_id) || null)
  useEffect(() => {
    if (room.kind !== 'group' || room.project || assetsAside) { setOwnerId(null); return }
    if (OWNERS.has(room.room_id)) { setOwnerId(OWNERS.get(room.room_id)); return }
    let off = false
    supabase.from('roar_rooms').select('created_by').eq('id', room.room_id).maybeSingle().then(({ data }) => {
      if (off || !data?.created_by) return
      OWNERS.set(room.room_id, data.created_by); setOwnerId(data.created_by)
    }, () => {})
    return () => { off = true }
  }, [room.room_id, room.kind, room.project, assetsAside])
  /* no pinned bar (Alex, 18 Dec 2026: "take the bar out completely, only the round button at the top; a tap shows the
     pins"): a round pin in the chat's head whenever the chat has pins, in every chat. roarme-pin-shut keeps, per chat on
     this device, the newest pin seen, so a newer one shows a red dot until the pins are opened. */
  const [pinShut, setPinShut] = useState(() => pinShutOf(room.room_id))
  const pinSeen = (id) => {
    setPinShut(id)
    try {
      const all = JSON.parse(localStorage.getItem('roarme-pin-shut') || '{}')
      all[room.room_id] = id
      localStorage.setItem('roarme-pin-shut', JSON.stringify(all))
    } catch (e) { /* not kept */ }
  }
  const pinNew = !!pinned && pinShut !== null && pinShut !== pinned.id
  useEffect(() => { if (pinned && pinShut === null) pinSeen(pinned.id) }, [pinned?.id]) // eslint-disable-line
  const openPins = () => { haptic(6); if (pinned) pinSeen(pinned.id); setPinView(true) }
  // the song's bar put away the same way (Alex, 16 Dec 2026): for every chat, on this device
  // inside a chat the player always comes as the round button in the head (Alex, 19 Dec 2026); a tap opens the bar for this visit
  const [nowShut, setNowShut] = useState(true)
  const foldNow = (v) => { haptic(v ? 12 : 6); setNowShut(v) }
  const nowBarHere = find === null && !(projChans && chans.length > 1 && !window.matchMedia('(max-width: 760px)').matches)
  // photos, videos, voice, files and transfers, for the Files tab of the pinned window (Alex, 20 Oct)
  const isPinFile = (m) => m.kind === 'image' || m.kind === 'file' || m.kind === 'voice'
  // a deleted message simply goes, with nothing left in its place (Alex, 16 Oct)
  // in a Pro project the chat keeps only the talk and every photo, video and file goes to the panel at the side (Alex,
  // 22 Nov: "when it becomes a project, no materials stay in the chat, only the conversations"); a caption stays as words
  // what the Pro panel took away for me leaves the chat at once too
  useEffect(() => { const f = (e) => { if (e.detail?.room === room.room_id) setHidden((h) => new Set([...h, e.detail.id])) }; window.addEventListener('roarme-hide', f); return () => window.removeEventListener('roarme-hide', f) }, [room.room_id])
  // Hashtags in a plain group, a trial only the admin sees (Alex, 16 Dec 2026): the first ten #words written in the
  // chat stand in a slim bar under the head; a tap shows only that hashtag's messages, a second tap (or ALL) all again
  const tagsOn = false // no hashtags anywhere (Alex, 18 Dec 2026: "take the hashtags out completely, everywhere"); Topics took their place
  const roomTags = useMemo(() => {
    if (!tagsOn) return []
    const out = []
    for (const m of msgs) {
      if (m.deleted_at || m.sealed || hidden.has(m.id) || !m.body || m.body.indexOf('#') < 0) continue
      for (const t of tagsIn(m.body)) if (!out.includes(t) && out.length < TAG_MAX) out.push(t)
    }
    return out
  }, [tagsOn, msgs, hidden])
  const tagKey = roomTags.join(' ')
  const [tagPick, setTagPick] = useState('')
  const tag = tagPick && roomTags.includes(tagPick) ? tagPick : ''
  tagRef.current = tag
  const pickTag = (t) => { haptic(6); setTagPick((was) => (was === t ? '' : t)) }
  useEffect(() => { setTagPick('') }, [room.room_id])
  useLayoutEffect(() => {
    if (!tagsOn) return
    const el = scrollRef.current
    if (el) { stick.current = true; el.scrollTop = el.scrollHeight }
    const nav = el?.closest('.room-view')?.querySelector('.ht-seg')
    const b = nav?.querySelector('button.on')
    if (b && nav && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: Math.max(0, b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2), behavior: 'smooth' })
  }, [tag]) // eslint-disable-line react-hooks/exhaustive-deps
  const shownMsgs = useMemo(() => {
    const base = msgs.filter((m) => !m.deleted_at && !hidden.has(m.id) && (!clearedAt || m.created_at > clearedAt) && (!chans || chanOf(m) === chan) && (!tag || (m.body && tagsIn(m.body).includes(tag))))
    if (!assetsAside) return base
    // the small lines are off unless turned on in the project's settings (Alex, 22 Nov: "I don't want them shown, but a setting")
    const notes = !!prefs.proNotes
    // in its place a small line says what went where ("Nefeli · 2 photos and videos · in Media"), one line for a run
    // of things from the same person; a tap on it opens that tab
    const out = []
    for (const m of base) {
      if (!isAsset(m) || m.file?.fromPanel) { out.push(m); continue }
      const t = asideTab(m)
      if (!notes) { if ((m.kind === 'image' || m.kind === 'file') && (m.body || '').trim()) out.push({ ...m, kind: 'text', file: null, asideAsset: true }); continue }
      const last = out[out.length - 1]
      if (last?.asideNote && last.user_id === m.user_id) last.asideNote = { ...last.asideNote, [t]: (last.asideNote[t] || 0) + 1 }
      else out.push({ id: `aside-${m.id}`, room_id: m.room_id, user_id: m.user_id, created_at: m.created_at, kind: 'aside', asideNote: { [t]: 1 } })
      if ((m.kind === 'image' || m.kind === 'file') && (m.body || '').trim()) out.push({ ...m, kind: 'text', file: null, asideAsset: true })
    }
    return out
  }, [msgs, clearedAt, hidden, assetsAside, prefs.proNotes, chan, chans?.join(), tag])
  // photos and videos in a row from one person stand as one collage (Alex, 15 Dec 2026): the group is worked out here, and
  // whether it shows as a collage or one by one is kept on its first message (roar_messages.collage, null = collage), so
  // whoever presses the small button changes it for everyone in the chat
  const cgOf = useMemo(() => {
    const map = new Map()
    let run = []
    const ok = (m) => !m.deleted_at && !m.asideAsset && !m.sealed && !m.body && !m.reply_to && !m.only_for && !m.file?.imported && !m.file?.editedCopy && !m.file?.fromPanel
      && (m.kind === 'image' || (m.kind === 'file' && /^video\//.test(m.file?.type || '') && !m.file?.asFile && !m.file?.round && !m.file?.bucket))
    const flush = () => { if (run.length > 1) { const g = { lead: run[0], items: run, on: run[0].collage !== false, ids: run.map((x) => x.id).join() }; for (const x of run) map.set(x.id, g) } run = [] }
    for (const m of shownMsgs) {
      const p = run[run.length - 1]
      const fits = ok(m)
      if (fits && p && p.user_id === m.user_id && new Date(m.created_at) - new Date(p.created_at) <= 5 * 60 * 1000 && new Date(p.created_at).toDateString() === new Date(m.created_at).toDateString()) { run.push(m); continue }
      flush()
      if (fits) run.push(m)
    }
    flush()
    return map
  }, [shownMsgs])
  // while selecting, searching, or going to one of its photos, a group shows one by one
  const cgShown = (g) => g.on && !picked && find === null && !g.items.some((x) => x.id === flash)
  // Select opens a collage into single photos and Cancel gathers it again, so the chat grows or shrinks above or under
  // what one was looking at (Alex, 16 Dec: "it takes me higher when I press Select"): the message in hand keeps its place
  const pickAnchor = useRef(null)
  const anchorEl = (id) => {
    const sc = scrollRef.current
    if (!sc || !id) return null
    const cell = sc.querySelector(`[data-cg="${id}"]`)
    if (cell) return cell
    const row = document.getElementById(`m-${id}`)
    if (row && row.offsetHeight) return row
    const lead = cgOf.get(id)?.lead.id
    return lead ? document.getElementById(`m-${lead}`) : null
  }
  const holdPlace = (id) => {
    const sc = scrollRef.current
    let el = anchorEl(id)
    if (sc && !el) {
      const top = sc.getBoundingClientRect().top
      el = [...sc.children].find((c) => c.id?.startsWith('m-') && c.offsetHeight && c.getBoundingClientRect().bottom > top + 80)
      id = el?.id.slice(2)
    }
    pickAnchor.current = sc && el ? { id, top: el.getBoundingClientRect().top, bottom: sc.scrollHeight - sc.scrollTop - sc.clientHeight < 40 } : null
  }
  const pickStart = (id) => { holdPlace(id); setPicked([id]) }
  const pickEnd = () => { holdPlace(picked?.find((id) => { const el = anchorEl(id); const sc = scrollRef.current; if (!el || !sc) return false; const r = el.getBoundingClientRect(), b = sc.getBoundingClientRect(); return r.bottom > b.top && r.top < b.bottom })); setPicked(null); setPickMove(null) }
  const picking = !!picked
  useLayoutEffect(() => {
    const a = pickAnchor.current, sc = scrollRef.current
    pickAnchor.current = null
    if (!a || !sc) return
    holdNew.current.until = 0
    let stop = false, raf = 0
    const user = () => { stop = true }
    const put = () => {
      if (a.bottom && !picking) { sc.scrollTop = sc.scrollHeight; return }
      const el = anchorEl(a.id)
      if (!el) return
      const d = el.getBoundingClientRect().top - a.top
      if (Math.abs(d) > 1) sc.scrollTop += d
    }
    stick.current = false
    put()
    const t0 = performance.now()
    const loop = () => { if (stop) return; put(); if (performance.now() - t0 < 1200) raf = requestAnimationFrame(loop); else done() }
    const done = () => { sc.removeEventListener('touchstart', user); sc.removeEventListener('wheel', user); stick.current = sc.scrollHeight - sc.scrollTop - sc.clientHeight < 40 }
    sc.addEventListener('touchstart', user, { passive: true }); sc.addEventListener('wheel', user, { passive: true })
    raf = requestAnimationFrame(loop)
    return () => { stop = true; cancelAnimationFrame(raf); done() }
  }, [picking])
  const setCollage = async (m, v) => {
    haptic(6)
    setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, collage: v } : x)))
    const { error } = await supabase.rpc('roar_set_collage', { msg: m.id, v })
    if (error) { setMsgs((l) => l.map((x) => (x.id === m.id ? { ...x, collage: m.collage ?? null } : x))); setErr(errText(error)) }
  }
  // what others ask me to delete, one at a time, above the writing box
  const askForMe = asks.filter((a) => a.owner === me.id && msgs.some((m) => m.id === a.message_id && !m.deleted_at))
  const askedByMe = new Set(asks.filter((a) => a.asked_by === me.id).map((a) => a.message_id))
  const pickedMsgs = picked ? msgs.filter((m) => picked.includes(m.id)) : []
  const act = (what, arg) => { setHeadMenu(false); onAct(what, arg) }
  // messages here go by themselves after a day, a week or a month
  const setAutoDelete = async (hours) => {
    setHeadMenu(false)
    const { error } = await supabase.rpc('roar_set_auto_delete', { r: room.room_id, hours })
    if (error) { toast(errText(error)); return }
    onRead()
    toast(hours ? `Messages go after ${hours === 24 ? '1 day' : hours === 168 ? '1 week' : '1 month'}` : 'Auto-delete off')
  }
  // the whole chat as a text file: date, time, who, what (deleted and cleared messages left out)
  const exportChat = async () => {
    setHeadMenu(false)
    toast('Preparing the file…')
    let all = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('roar_messages').select('user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at').range(from, from + 999)
      if (error) { toast(errText(error)); return }
      all = all.concat(data || [])
      if (!data || data.length < 1000) break
    }
    if (clearedAt) all = all.filter((m) => m.created_at > clearedAt)
    // Encrypted Chat: the locked messages this device can open go in as text, the lines on and off as words
    all = await Promise.all(all.map(async (m) => (m.kind === 'system' ? { ...m, body: previewText(m.body, 'system') }
      : isSealed(m.body) ? { ...m, body: (await openText(m.body, room.room_id, me.id)) ?? '[Encrypted message]' } : m)))
    const two = (n) => String(n).padStart(2, '0')
    const when = (s) => { const d = new Date(s); return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}` }
    const what = (m) => (m.kind === 'image' ? `[Photo${m.file?.name ? `: ${m.file.name}` : ''}]${m.body ? ` ${m.body}` : ''}` : m.kind === 'voice' ? '[Voice message]' : m.kind === 'file' ? `[File: ${m.file?.name || 'file'}]${m.body ? ` ${m.body}` : ''}` : m.body)
    const lines = all.map((m) => `[${when(m.created_at)}] ${m.user_id === me.id ? nameOf(me) : nameOf(people[m.user_id]) || 'Someone'}: ${what(m)}`)
    const text = `RoarMe · ${title}\nExported ${when(new Date().toISOString())} · ${all.length} messages\n\n${lines.join('\n')}\n`
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    a.download = `RoarMe - ${title.replace(/[\\/:*?"<>|]/g, '')}.txt`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }

  /* The messages, drawn again only when something they show changes (Alex, 21 Oct: RoarMe lighter): typing in the box
     below no longer redraws every message. Their buttons call the newest handlers through `hands`. */
  const hands = useRef({})
  hands.current = { onTap, onDouble, onBubble, openMenu, goTo, react, hideForMe, setReplies, flipWide, openPhoto, onCall, setLocView, setOrdView, setCinema, byId, picked, setReplyTo }
  // Holding a message on a phone (Alex, 8 Nov: "when I hold it, a small pop-up so I know it took it"): the bubble gives
  // under the finger at once, and after 420 ms it pops, the phone ticks and the menu opens while the finger is still down.
  // Moving the finger (a scroll, a swipe to reply) lets it go. A short tap opens nothing (11 Nov).
  useEffect(() => {
    const box = scrollRef.current
    if (!box || mouse) return undefined
    let h = null
    // an iPhone ticks only as the finger lifts (Safari's rule), so there the menu opens on the lift, with the tick;
    // elsewhere it opens at 420 ms with the finger still down, with the buzz
    const ios = isIPhone()
    const show = (x) => {
      if (!x.felt) haptic(12)
      heldAt.current = Date.now()
      window.roarHeldAt = heldAt.current // a round video under the finger does not also start playing
      clearTimeout(tapTimer.current)
      hands.current.openMenu({ preventDefault() {}, clientX: x.x, clientY: x.y }, x.m)
      window.getSelection?.()?.removeAllRanges()
    }
    const drop = () => { if (!h) return; clearTimeout(h.timer); clearTimeout(h.sink); h.bubble.classList.remove('pressing'); h = null }
    const lift = () => {
      if (h?.ready) { const x = h; h = null; show(x); liftGuard.current = Date.now() + 400; return }
      if (liftGuard.current === Infinity) liftGuard.current = Date.now() + 400
      drop()
    }
    const start = (e) => {
      drop()
      if (e.touches.length !== 1 || hands.current.picked) return
      const bubble = e.target.closest?.('.bubble, .bubble-col > .link-vid, .bubble-col > .unf-out')
      if (!bubble || (e.target.closest('a, button, img, video, audio, input, textarea, .quote, .rx') && !e.target.closest('.note, img.pic-img, .link-vid, .unf-out, .cgx, .file.ft'))) return // a round video message and a photo are held like words (Alex, 12 Nov)
      const row = bubble.closest('[id^="m-"]')
      const m = hands.current.byId[e.target.closest('[data-cg]')?.dataset.cg] || (row && hands.current.byId[row.id.slice(2)]) // a photo of a collage is held as itself
      if (!m || m.deleted_at) return
      const t = e.touches[0]
      // a quick tap shows nothing; only a finger that stays makes it sink, then pop as the menu opens (Alex, 15 Nov)
      h = { bubble, m, x: t.clientX, y: t.clientY, sink: setTimeout(() => bubble.classList.add('pressing'), 160), timer: setTimeout(() => {
        const b = h.bubble
        b.classList.remove('pressing'); b.classList.remove('held'); void b.offsetWidth; b.classList.add('held')
        setTimeout(() => b.classList.remove('held'), 450)
        heldAt.current = Date.now()
        haptic(12); h.felt = true // the buzz says "let go" while the finger is still down, iPhone too (Alex, 5 Dec 2026)
        if (ios) { h.ready = true; return } // the menu and the tick wait for the finger to lift
        liftGuard.current = Infinity
        const x = h; h = null; show(x)
      }, 420) }
    }
    const move = (e) => { if (h && !h.ready && Math.hypot(e.touches[0].clientX - h.x, e.touches[0].clientY - h.y) > 10) drop() }
    box.addEventListener('touchstart', start, { passive: true })
    box.addEventListener('touchmove', move, { passive: true })
    box.addEventListener('touchend', lift, { passive: true })
    box.addEventListener('touchcancel', lift, { passive: true })
    return () => {
      drop()
      box.removeEventListener('touchstart', start)
      box.removeEventListener('touchmove', move)
      box.removeEventListener('touchend', lift)
      box.removeEventListener('touchcancel', lift)
    }
  }, [mouse]) // eslint-disable-line react-hooks/exhaustive-deps
  // a message slid to the left on a phone is answered, like Telegram (Alex, 21 Oct): the bubble follows the finger,
  // the reply arrow fills in on its right, and past 56 px letting go starts the reply
  useEffect(() => {
    const box = scrollRef.current
    if (!box) return undefined
    let g = null
    const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4"/></svg>'
    const start = (e) => {
      g = null
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 760px)').matches || hands.current.picked) return
      if (e.target.closest?.('.music-main.seekable')) return // a song's card is dragged through the song
      const row = e.target.closest?.('[id^="m-"]')
      const msg = row?.querySelector(':scope > .msg')
      const m = row && hands.current.byId[row.id.slice(2)]
      if (!msg || !m || m.deleted_at) return
      g = { msg, m, x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', dx: 0, felt: false }
    }
    const move = (e) => {
      if (!g) return
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y
      if (!g.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        g.lock = dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'no'
        if (g.lock === 'x') {
          g.msg.style.transition = 'none'
          g.icon = document.createElement('span')
          g.icon.className = 'swipe-reply'
          g.icon.innerHTML = ARROW
          g.msg.parentElement.style.position = 'relative'
          g.msg.parentElement.appendChild(g.icon)
        }
      }
      if (g.lock !== 'x') return
      const a = Math.min(0, dx), m = a < -70 ? -70 + (a + 70) * 0.25 : a
      g.dx = a
      g.msg.style.transform = `translate3d(${m}px,0,0)`
      const p = Math.min(1, -a / 56)
      g.icon.style.opacity = String(p)
      g.icon.style.transform = `translateY(-50%) scale(${0.6 + p * 0.4})`
      if (p >= 1 && !g.felt) { g.felt = true; haptic(8); g.icon.classList.add('ready') }
      if (p < 1 && g.felt) { g.felt = false; g.icon.classList.remove('ready') }
    }
    const end = () => {
      if (!g || g.lock !== 'x') { g = null; return }
      const { msg, icon, dx, m } = g
      g = null
      msg.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1)'
      msg.style.transform = ''
      icon.style.transition = 'opacity .2s'
      icon.style.opacity = '0'
      setTimeout(() => icon.remove(), 250)
      if (dx <= -56) hands.current.setReplyTo(m)
    }
    box.addEventListener('touchstart', start, { passive: true })
    // passive: the scroll never waits for this; a sideways pull is kept from the page by touch-action: pan-y (styles.css)
    box.addEventListener('touchmove', move, { passive: true })
    box.addEventListener('touchend', end, { passive: true })
    box.addEventListener('touchcancel', end, { passive: true })
    return () => {
      box.removeEventListener('touchstart', start)
      box.removeEventListener('touchmove', move)
      box.removeEventListener('touchend', end)
      box.removeEventListener('touchcancel', end)
    }
  }, [room.room_id])
  // each message's row is kept as it was while nothing it shows has changed: a new message, a reaction or a "seen"
  // draws that one row again, not every message in the chat (Alex, 21 Oct: RoarMe lighter, "try harder")
  const rowCache = useRef({ look: null, rows: new Map() })
  const peopleLook = useMemo(() => Object.values(people).map((p) => `${p.id}:${nameOf(p)}:${p.avatar_url || ''}:${p.name_color || ''}`).join('|'), [people])
  const rolesLook = JSON.stringify(roles) // a new list on every redraw of the app, the same roles
  const msgList = useMemo(() => {
    const c = rowCache.current
    const look = [peopleLook, !!picked, prefs, rolesLook, room.kind, room.room_id, title, autoDl, me, ownerId, tagKey]
    if (!c.look || look.some((x, i) => x !== c.look[i])) { c.look = look; c.rows = new Map() }
    const hits = find ? new Set(found) : null
    const rows = new Map()
    const list = shownMsgs.map((m, i) => {
      const prev = shownMsgs[i - 1]
      const quoted = m.reply_to ? byId[m.reply_to] : null
      const rx = reactsOf[m.id]
      const key = [m, prev?.user_id, prev?.created_at, quoted, rx ? JSON.stringify(rx) : '', m.user_id === me.id ? seenBy(m).join() : '',
        !!picked?.includes(m.id), wideIds.has(m.id), hits?.has(m.id) ? `${find}${nowId === m.id ? '*' : ''}` : '', flash === m.id, pinnedSet.has(m.id), replyCount[m.id] || 0, m.file?.groupcall ? `${gcLive === m.file.groupcall.id}|${gcHere}` : '', cgOf.get(m.id) ? `${cgOf.get(m.id).lead.id === m.id ? cgOf.get(m.id).ids : 'in'}|${cgShown(cgOf.get(m.id))}|${cgOf.get(m.id).on}` : '']
      const had = c.rows.get(m.id)
      const el = had && key.every((x, j) => x === had.key[j]) ? had.el : drawMsg(m, i)
      rows.set(m.id, { key, el })
      return el
    })
    c.rows = rows
    return list
  }, [shownMsgs, peopleLook, picked, prefs, byId, reactsOf, reads, wideIds, find, found, nowId, flash, rolesLook, room.kind, room.room_id, title, autoDl, pinnedSet, replyCount, me, gcLive, gcHere, cgOf, ownerId]) // eslint-disable-line react-hooks/exhaustive-deps
  function drawMsg(m, i) {
          const prev = shownMsgs[i - 1]
          const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString()
          // brought from Telegram under a name that is not a member here: shown as that person's, never as mine
          const ghost = m.file?.imported?.as || ''
          const mine = m.user_id === me.id && !ghost
          const first = newDay || !prev || prev.user_id !== m.user_id || (prev.file?.imported?.as || '') !== ghost || new Date(m.created_at) - new Date(prev.created_at) > 5 * 60 * 1000
          const who = ghost ? { display_name: ghost } : people[m.user_id]
          const quoted = m.reply_to ? byId[m.reply_to] : null
          const qs = m.reply_to && m.body && !m.deleted_at ? splitQuote(m.body) : null
          const rx = reactsOf[m.id]
          const seen = mine && seenBy(m).length > 0
          const isPicked = picked?.includes(m.id)
          const big = prefs.bigEmoji && m.kind === 'text' && !m.deleted_at && !quoted && (isEmojiOnly(m.body) || !!m.file?.moji)
          const mj = big ? (m.file?.moji ? 1 : mojiCount(m.body)) : 0 // how many of ours, drawn big (RoarMoji)
          const isTransfer = m.kind === 'file' && m.file?.bucket === TRANSFER_BUCKET
          // what the message is, as classes on its bubble, so the themes need no :has() to find it out (Alex, 12 Nov: lighter):
          // rt-b a RoarTransfer card, aud-b a voice message or a song, file-b a file, solo with no words, quote or name over it
          const isAud = m.kind === 'voice' || (m.kind === 'file' && !isTransfer && !m.file?.roartransfer && isAudioFile(m.file))
          const kindCls = `${m.body && /the\s*mad\s*lions/i.test(m.body) ? ' tml-shine' : ''}${m.file?.roartransfer ? ' rt-b' : ''}${isAud ? ' aud-b' : ''}${m.kind === 'file' && !isAud && !m.file?.roartransfer && !m.file?.event && !m.file?.location && !m.file?.article && (m.file?.asFile || !/^(image|video)\//.test(m.file?.type || '')) ? ' file-b' : ''}${!m.body && !(m.reply_to && byId[m.reply_to] && !byId[m.reply_to].deleted_at) && !(ghost || (m.user_id !== me.id && room.kind === 'group')) ? ' solo' : ''}`
          const isVideo = m.kind === 'file' && !isTransfer && !m.file?.asFile && /^video\//.test(m.file?.type || '')
          const ord = !m.deleted_at && ordinoOf(m) // an ordino sent from Pro: a card with View and the link with Copy (Alex, 22 Nov)
          const isGifFile = m.kind === 'file' && !isTransfer && !m.file?.asFile && /gif/.test(m.file?.type || '')
          const vlink = !m.deleted_at && m.kind === 'text' && !m.no_preview ? videoLinkOf(m.body) : null
          // the link always shows in its bubble, with the video under it (Alex, 5 Dec 2026: "it does not have the link")
          const vOnly = false
          const vSolo = vOnly && !(m.reply_to && byId[m.reply_to] && !byId[m.reply_to].deleted_at) && !(ghost || (m.user_id !== me.id && room.kind === 'group'))
          const wide = wideIds.has(m.id)
          const hit = find && found.includes(m.id)
          // one of a collage's photos that is not its first: only a place to go to (the collage stands on the first)
          const topic = topicOf(m)
          const cg = cgOf.get(m.id)
          const cgOn = !!cg && cgShown(cg)
          const cgLead = !!cg && cg.lead.id === m.id
          if (cgOn && !cgLead) return <div key={m.id} id={`m-${m.id}`} className="cg-gone" />
          // what went to the project's panel (Pro)
          if (m.asideNote) {
            const n = m.asideNote, ks = Object.keys(n)
            const said = ks.map((k) => `${n[k]} ${ASIDE_TABS[k][n[k] > 1 ? 2 : 1]}`).join(', ')
            return (
              <div key={m.id} id={`m-${m.id}`}>
                {newDay && <DayLine label={dayLabel(m.created_at)} onCal={() => setCalOpen(true)} />}
                <div className="aside-note"><button type="button" onClick={() => window.dispatchEvent(new CustomEvent('roarme-pro-tab', { detail: { room: room.room_id, tab: ks[0] } }))}><b>{mine ? 'You' : nameOf(who)}</b><span>{said}</span><i>in {ASIDE_TABS[ks[0]][0]}</i></button></div>
              </div>
            )
          }
          // a notice for one person (Alex, 22 Nov, C): a slim line in the middle, its kind's colour as a dot, an x that
          // takes it away for me; a tap opens the project's tasks. Nobody else gets it (roar_messages.only_for)
          if (m.file?.notice) {
            if (m.only_for && m.only_for !== me.id) return null
            const nk = m.file.notice.k
            const nt = nk === 'assign' ? `${mine ? 'You' : nameOf(who)} put you on a task` : nk === 'done' ? `${mine ? 'You' : nameOf(who)} marked your task done` : nk === 'due' ? 'A task of yours is due tomorrow' : 'Notice'
            return (
              <div key={m.id} id={`m-${m.id}`}>
                {newDay && <DayLine label={dayLabel(m.created_at)} onCal={() => setCalOpen(true)} />}
                <div className={`ntc ntc-${nk}`} role="button" tabIndex={0} onClick={() => window.dispatchEvent(new CustomEvent('roarme-pro-tab', { detail: { room: room.room_id, tab: 'tasks' } }))}>
                  <i className="ntc-dot" /><span className="ntc-tx"><b>{nt}:</b> {m.file.notice.title || ''}</span>
                  <button type="button" className="ntc-x" onClick={(e) => { e.stopPropagation(); hideForMe(m) }} aria-label="Dismiss" title="Dismiss"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
                </div>
              </div>
            )
          }
          // sent from the Workspace and folded into a dot by me
          if (m.file?.fromPanel && dots.has(m.id) && !m.deleted_at) {
            return (
              <div key={m.id} id={`m-${m.id}`}>
                {newDay && <DayLine label={dayLabel(m.created_at)} onCal={() => setCalOpen(true)} />}
                <div className={`msg-dot${mine ? ' mine' : ''}`}><button type="button" onClick={() => flipDot(m.id)} title="Show" aria-label="Show"><i /></button></div>
              </div>
            )
          }
          // a line in the middle when someone turns Encrypted Chat on or off
          if (m.kind === 'system') {
            return (
              <div key={m.id} id={`m-${m.id}`}>
                {newDay && <DayLine label={dayLabel(m.created_at)} onCal={() => setCalOpen(true)} />}
                <div className="sys-note"><span>{m.body === E2E_OFF ? I.unlock : I.lock}<b>{mine ? 'You' : nameOf(who)}</b><span>{systemText(m.body)}</span><small>{timeOf(m.created_at)}</small><button type="button" className="sys-x" onClick={() => hands.current.hideForMe(m)} aria-label="Delete for Me" title="Delete for Me">{I.x}</button></span></div>
              </div>
            )
          }
          return (
            <div key={m.id} id={`m-${m.id}`}>
              {newDay && <DayLine label={dayLabel(m.created_at)} onCal={() => setCalOpen(true)} />}
              <div className={`msg${mine ? ' mine' : ''}${first ? ' first' : ''}${new Date(m.created_at).getTime() > bornAt.current - 1500 ? ' fresh' : ''}${flash === m.id ? ' flash' : ''}${isPicked ? ' picked' : ''}${hit ? ' hit' : ''}${hit && nowId === m.id ? ' hit-now' : ''}${!mine && !m.deleted_at && mentionsMe(m.body, me, roles) ? ' at-me' : ''}${wide ? ' wide-media' : ''}${(m.file?.post && !m.deleted_at) || topic ? ' nt-msg' : ''}${topic ? ' tp-msg' : ''}`}
                onClick={picked ? undefined : (e) => hands.current.onTap(e, m)}
                // while selecting, a tap anywhere on a message (a photo, a video, a file, a link, its words) only picks it (Alex, 15 Nov)
                onClickCapture={picked ? (e) => { e.preventDefault(); e.stopPropagation(); setPicked((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id])) } : undefined}
                onDoubleClick={(e) => { clearTimeout(tapTimer.current); if (hands.current.onBubble(e)) hands.current.onDouble(m, e) }}
                onContextMenu={(e) => { if (hands.current.onBubble(e)) hands.current.openMenu(e, hands.current.byId[e.target.closest?.('[data-cg]')?.dataset.cg] || m) }}>
                {picked && <span className={`tick${isPicked ? ' on' : ''}`} />}
                {!mine && room.kind === 'group' && prefs.faces && (first ? <button type="button" className="who-ava" aria-label={`Chat with ${nameOf(who)}`} onClick={(e) => { e.stopPropagation(); if (!ghost) toDm(m.user_id) }}><Avatar src={who?.avatar_url} name={nameOf(who)} size={30} /></button> : <span className="av-gap" />)}
                <div className="bubble-col">
                  {m.file?.fromPanel && !m.deleted_at && <button type="button" className="msg-hide" onClick={(e) => { e.stopPropagation(); flipDot(m.id) }} title="Fold into a dot" aria-label="Fold into a dot"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 12h12" /></svg></button>}
                  <div className={`bubble${(m.kind === 'image' || isVideo || isGifFile || vOnly) && !m.deleted_at ? ' pic' : ''}${vSolo ? ' solo vid-only' : ''}${isVideo && m.file?.round && !m.deleted_at ? ' note-b' : ''}${!m.deleted_at ? kindCls : ''}${isTransfer && !m.deleted_at ? ' transfer-b' : ''}${m.file?.event && !m.deleted_at ? ' event-b' : ''}${m.file?.location && !m.deleted_at ? ' loc-b' : ''}${m.file?.poll && !m.deleted_at ? ' poll-b' : ''}${ord ? ' event-b ord-b' : ''}${m.deleted_at ? ' gone' : ''}${big ? ' big-emoji' : ''}${mj ? ` mj-big mj-${Math.min(mj, 3)}` : ''}${isSticker(m.file?.moji) ? ' mj-stk' : ''}${cgLead ? ' cg-lead' : ''}${cgLead && cgOn ? ' cgx-b' : ''}${(m.file?.post && !m.deleted_at) || topic ? ' nt-b' : ''}`}>
                    {cgLead && !picked && find === null && <button type="button" className="cgx-btn" onClick={(e) => { e.stopPropagation(); setCollage(cg.lead, !cg.on) }} title={cg.on ? 'Show one by one' : 'Show as a collage'} aria-label={cg.on ? 'Show one by one' : 'Show as a collage'}>{cg.on ? CG_ROWS : CG_GRID}</button>}
                    {!mine && (room.kind === 'group' || ghost) && first && !big && <b className={`who${!ghost && ownerId && m.user_id === ownerId ? ' who-own' : ''}`} role="button" tabIndex={0} style={{ '--who': colorOf(ghost || m.user_id) }} onClick={(e) => { e.stopPropagation(); if (!ghost) toDm(m.user_id) }}><span className="who-n">{nameOf(who)}</span>{!ghost && ownerId && m.user_id === ownerId && <i className="who-tag">admin</i>}</b>}
                    {quoted && !quoted.deleted_at && <span className={`quote${qs?.quote ? ' q-part' : ''}`} onClick={(e) => { e.stopPropagation(); hands.current.goTo(quoted.id) }}><b>{quoted.user_id === me.id ? 'You' : nameOf(people[quoted.user_id])}</b><span>{qs?.quote || textOf(quoted)}</span>{qs?.quote && <i className="q-mark" aria-hidden="true">{I.qmark}</i>}</span>}
                    {m.deleted_at ? <i>Message deleted</i>
                      : topic ? <span className={`tp-line man${topic.t ? '' : ' bare'}`}><i />{topic.t && <b><u />{topic.t}<u /></b>}<i /></span>
                      : m.file?.post ? <NoticeView post={m.file.post} who={room.kind === 'group' ? (mine ? 'You' : nameOf(who)) : ''} color={mine ? '' : colorOf(m.user_id)} at={timeOf(m.created_at)} edited={!!m.edited_at} />
                      : m.file?.capsule ? <CapsuleCard id={m.id} cap={m.file.capsule} mine={mine} />
                      : ord ? <OrdinoCard o={ord} onView={() => hands.current.setOrdView(ord)} />
                      : m.file?.poll ? <Suspense fallback={<div className="poll pl-wait"><b>Poll</b></div>}><PollCard id={m.id} me={me.id} people={people} canStop={room.kind === 'group' && room.role === 'admin'} onError={(t) => setErr(t)} /></Suspense>
                      : m.file?.live ? <Suspense fallback={LOC_WAIT}><LiveCard id={m.id} first={m.file.location} mine={mine} onOpen={(loc) => hands.current.setLocView(loc)} /></Suspense>
                      : m.file?.location ? <Suspense fallback={LOC_WAIT}><LocationCard loc={m.file.location} onOpen={() => hands.current.setLocView(m.file.location)} /></Suspense>
                      : m.file?.roartransfer ? <BundleCard t={m.file.roartransfer} />
                      : m.file?.contact ? <SharedContact c={m.file.contact} person={people[m.file.contact.id]} />
                      : m.file?.groupcall?.link ? <LinkCallCard id={m.file.groupcall.id} who={mine ? 'You' : nameOf(who)} onJoin={() => joinCall(m.file.groupcall.id, false, 'Call')} />
                      : m.file?.groupcall ? <GroupCallCard who={mine ? 'You' : nameOf(who)} live={gcLive === m.file.groupcall.id} here={gcLive === m.file.groupcall.id ? gcHere : 0} onJoin={() => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: room.room_id, id: m.file.groupcall.id, video: false } }))} />
                      : m.file?.event ? <EventCard ev={m.file.event} sent={m.created_at} who={title} onJoin={(v) => (room.kind === 'group' ? startGroupCall(room.room_id, v) : hands.current.onCall(v))} />
                      : cgLead && cgOn ? <Collage items={cg.items} onOpen={(x) => hands.current.openPhoto(x)} />
                      : m.kind === 'image' || isGifFile ? (m.file?.editedCopy ? <span className="ecopy-wrap"><span className="ecopy">{I.edit}Edited copy</span><Pic file={m.file} auto={autoDl} still={isGifFile && prefs.autoplayGifs === false} gif={isGifFile} onOpen={(u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m))} /></span> : <Pic file={m.file} auto={autoDl} still={isGifFile && prefs.autoplayGifs === false} gif={isGifFile} onOpen={(u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m))} />)
                      : m.kind === 'voice' ? <AudioNote file={m.file} />
                      : isTransfer ? <TransferTile file={m.file} onCinema={hands.current.setCinema} />
                      : isVideo && m.file?.round ? <NoteTile file={m.file} />
                      : isVideo ? <VideoTile file={m.file} auto={autoDl} play={prefs.autoplayVideos} wide={wide} onWide={() => hands.current.flipWide(m.id)} onCinema={hands.current.setCinema} onOpen={() => hands.current.openPhoto(m)} />
                      : m.kind === 'file' && isAudioFile(m.file) ? <MusicTile file={m.file} from={title} roomId={room.room_id} />
                      : m.kind === 'file' ? <FileTile file={m.file} onPdf={(url) => setPdfView({ url, name: m.file?.name })} onView={(url) => setViewer({ items: [{ url, type: m.file?.type, name: m.file?.name, who: mine ? 'You' : nameOf(who), at: m.created_at, m }], index: 0 })} />
                      : null}
                    {!m.deleted_at && m.file?.moji && <span className="text"><Moji k={m.file.moji} /></span>}
                    {!m.deleted_at && m.body && !vOnly && !m.file?.moji && !m.file?.event && !m.file?.location && !m.file?.roartransfer && !m.file?.poll && !m.file?.capsule && !m.file?.contact && !m.file?.post && !topic && !ord && <span className="text" ref={fitText} style={m.file?.align ? { display: 'block', textAlign: m.file.align } : undefined}>{formatText(qs ? qs.rest : m.body, hit && findRx ? markFound : withMentions)}</span>}
                    {!m.deleted_at && m.sealed && !m.body && <span className="text sealed-none">{m.locked ? 'Encrypted message. This device has no key for it.' : 'Opening…'}</span>}
                    {!vlink && !m.deleted_at && m.kind === 'text' && !m.sealed && !m.file && !m.no_preview && firstUrl(m.body) && <LinkCard url={firstUrl(m.body)} part="in" />}
                    {vOnly && <LinkVideo link={vlink} onCinema={(it) => hands.current.setCinema({ ...it, m, who: m.user_id === me.id ? 'You' : nameOf(people[m.user_id]), at: m.created_at })} />}
                    {/* reactions inside the bubble, on its outer side (Alex, 15 Nov: "never towards the middle, and inside the frame") */}
                    {(rx || replyCount[m.id]) && (
                      <span className="rx rx-in">
                        {rx && Object.entries(rx).map(([e, v]) => <button key={e} type="button" className={v.mine ? 'on' : ''} title={v.who.map((u) => (u === me.id ? 'You' : nameOf(people[u]))).join(', ')} onClick={(ev) => { ev.stopPropagation(); hands.current.react(m, e) }}>{mojiOf(e) ? <Moji e={e} /> : e === '❤️' ? RX_HEART : e}{v.n > 1 && <small>{v.n}</small>}</button>)}
                        {replyCount[m.id] > 0 && <button type="button" className="rx-replies" onClick={(ev) => { ev.stopPropagation(); hands.current.setReplies(m) }}>{I.reply}<small>{replyCount[m.id]}</small></button>}
                      </span>
                    )}
                    <span className="meta">{m.file?.level === 2 && !m.deleted_at && <i className="lvl-mark l2" title="Urgent">‼️</i>}{m.file?.level === 1 && !m.deleted_at && <i className="lvl-mark" title="Important">❗</i>}{m.file?.quiet && !m.deleted_at && <i className="quiet-mark" title="Sent without sound">{I.bellOff}</i>}{m.file?.auto && <i className="auto-mark" title="Sent by auto-reply">Auto-reply · </i>}{m.sealed && !m.deleted_at && <i className="seal-mark" title="Encrypted">{I.lock}</i>}{pinnedSet.has(m.id) && <i className="pin-mark" title="Pinned">{I.pin}</i>}{m.file?.imported && !m.deleted_at && <i className="tgi-mark" title="Imported from Telegram">imported · </i>}{m.edited_at && !m.deleted_at && 'edited · '}{m.moved_from && !m.deleted_at && moveOn && <i className="mv-mark" title={`Moved from ${m.moved_from}`}>moved · </i>}{timeOf(m.created_at)}{mine && !m.deleted_at && <i className={`ticks${seen ? ' seen' : ''}`} title={seen ? `Seen by ${seenBy(m).map((u) => nameOf(people[u])).join(', ')}` : 'Sent'}>{seen ? I.ticks : I.tick1}</i>}</span>
                  </div>
                  {/* a link with words: the video stands under the bubble, joined to it by a short line at the bubble's side (Alex, 5 Dec 2026, B) */}
                  {!vlink && !m.deleted_at && m.kind === 'text' && !m.sealed && !m.file && !m.no_preview && firstUrl(m.body) && <LinkCard url={firstUrl(m.body)} part="out" />}
                  {vlink && !vOnly && <><LinkVideo link={vlink} onCinema={(it) => hands.current.setCinema({ ...it, m, who: m.user_id === me.id ? 'You' : nameOf(people[m.user_id]), at: m.created_at })} /></>}
                </div>
              </div>
            </div>
          )
  }

  roomActs.current = {
    wallpaper: () => setWallPick(true), seal: () => (sealOn ? turnOff() : askSeal()), group: () => other && onNewGroup(other), schedule: () => setSchedOpen(true),
    export: () => exportChat(), auto: (h) => setAutoDelete(h ?? null), clear: () => act('clear'), roles: () => setRolesOpen(true), delete: () => act('delete'), import: () => setTgOpen(true),
  }
  return (
    <div onTouchStart={chanSwipeOn ? (e) => { const t = e.touches[0]; chanTouch.current = e.touches.length === 1 && !e.target.closest('.bubble, input, textarea, .menu, .seg, .compose-wrap') ? { x: t.clientX, y: t.clientY, at: Date.now() } : null } : undefined}
      onTouchEnd={chanSwipeOn ? (e) => {
        const s0 = chanTouch.current; chanTouch.current = null
        if (!s0) return
        const t = e.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y
        if (Date.now() - s0.at > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return
        // slide through the project's chats, then to the project or back to the list (Alex, 22 Nov: "swipe right and left everywhere")
        const list = chans, i = list.indexOf(chan)
        haptic(8)
        if (dx < 0) { if (i < list.length - 1) setChan(list[i + 1]); else if (projChans) window.dispatchEvent(new CustomEvent('roarme-pro-open', { detail: { room: room.room_id } })) }
        else if (i > 0) setChan(list[i - 1])
        else onBack?.()
      } : undefined}
      className={`room-view${chanSwipeOn ? ' chan-swipe' : ''}${find !== null ? ' finding' : ''}${prefs.compact ? ' compact' : ''}${prefs.frost || wall === (prefs.appBackground || prefs.background) && (!prefs.appBackground || (prefs.appWallStrength ?? prefs.wallStrength) === prefs.wallStrength) ? ' same-wall' : ''}`} data-bg={look['data-bg']} data-img={look['data-img']} data-own={look['data-own']} data-wop={look['data-wop']} style={{ '--fs': `${TEXT_SIZES[prefs.textSize] || 14.5}px`, ...look.style }}
      onDragOver={(e) => dragOver(e)} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.length) { if (dropZ !== null) dropTo([...e.dataTransfer.files], 'quick'); else dropIn([...e.dataTransfer.files]) } else { const t = e.dataTransfer.getData('text/plain'); if (t) setText((v) => (v ? `${v} ${t}` : t)) } }}>
      {dropZ !== null && (
        <div className="dz3">
          {DROP_ZONES.map(([k, ic, t]) => (
            <div key={k} className={`dz3-z${dropZ === k ? ' on' : ''}`} onDragOver={(e) => { e.stopPropagation(); dragOver(e, k) }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropTo([...(e.dataTransfer.files || [])], k) }}>
              {k === 'rt' ? <TransferMark /> : <><i>{ic}</i><b>{t}</b></>}
            </div>
          ))}
        </div>
      )}
      <header className={`room-head${callsOpen ? ' calls-open' : ''}${assetsAside ? ' has-proj' : ''}`}>
        <button type="button" className="round back" onClick={onBack} aria-label="Back" data-back="">{svg(<path d="M15 5l-7 7 7 7" />)}</button>
        {(
          <>
            <button type="button" className="head-card" onClick={onInfo} title="Info">
              {/* the profile picture, large, tilted and faint, behind the name (Alex, 17 Oct) */}
              {(room.kind === 'group' ? room.avatar_url : other?.avatar_url) && <i className="head-bg" aria-hidden="true" style={{ backgroundImage: `url("${room.kind === 'group' ? room.avatar_url : other?.avatar_url}")` }} />}
              <Avatar src={room.kind === 'group' ? room.avatar_url : other?.avatar_url} name={title} size={40} group={room.kind === 'group'} saved={isSavedRoom(room, me.id)} online={dotOf(other)} />
              <span className="head-text"><strong>{sealOn && <i className="head-lock" title="Encrypted Chat is on">{I.lock}</i>}{tmlWord(title)}{official && OFFICIAL}{room.kind !== 'group' && batteryText(other) && <i className={`head-batt${other?.battery_charging ? ' charging' : ''}`} title="Battery">{batteryText(other)}</i>}{room.kind !== 'group' && onComputer(other) && <i className="head-batt head-pc" title="On a computer" aria-label="On a computer">{PC_I}</i>}</strong>{typingSub ? <small className="head-typing">{typingSub}<i /><i /><i /></small> : sub && <small>{sub}</small>}</span>
            </button>
            <button type="button" className="round" onClick={() => onCall(false)} aria-label="Voice call" title="Voice call">{I.phone}</button>
            <button type="button" className="round head-video" onClick={() => onCall(true)} aria-label="Video call" title="Video call">{I.video}</button>
            <button type="button" className="round head-find" onClick={() => { setFind(''); setFindAt(0) }} aria-label="Search in this chat" title="Search in this chat">{I.search}</button>
            {/* on a phone the chat list (with its Tasks button) is another screen, so Tasks is here too */}
            {onTasks && <button type="button" className="round tasks-btn only-phone" onClick={onTasks} aria-label="Tasks" title="Tasks">{I.tasks}{tasksCount > 0 && <i>{tasksCount > 99 ? '99+' : tasksCount}</i>}</button>}
            {/* a project on a phone: the gold button between the name and the picture opens the project's page (Alex, 22 Nov) */}
            {assetsAside && <span className="prw-sw2 head-sw" role="tablist"><button type="button" className="on" onClick={onInfo} title="Info"><span className="head-sw-name">{proArtist || title}</span></button><button type="button" onClick={() => window.dispatchEvent(new CustomEvent('roarme-pro-open', { detail: { room: room.room_id } }))}><span className="prw-gold">Project</span></button></span>}
            {/* a project on a computer: a round glass button (a window with its right panel, as Safari's sidebar sign; Alex, 22 Nov: "no colour, glass") shows or hides the Workspace at the right (Alex, 22 Nov: the name opens the profile again) */}
            {assetsAside && <button type="button" className={`round head-ws${wsOpen ? ' ws-open' : ''}`} onClick={() => (POP_ROOM ? wsDock() : window.dispatchEvent(new Event('roarme-pro-toggle')))} aria-label={wsOpen ? 'Hide the Workspace' : 'Show the Workspace'} title={wsOpen ? 'Hide the Workspace' : 'Show the Workspace'}>{svg(<><rect x="3.5" y="5" width="17" height="14" rx="3" /><path d="M14.5 5v14" />{wsOpen && <path className="ws-fill" d="M14.5 5h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-3z" />}</>)}</button>}
            {nowBarHere && nowShut && !picked && <NowMini onShow={() => { haptic(6); player.open() }} />}
            {pinned && !picked && <button type="button" className="round pin-mini" onClick={openPins} aria-label="Pinned messages" title="Pinned messages">{I.pin}{pinNew && <i />}</button>}
            <span className="plus-wrap">
              {/* Halo shows the picture here, round, in place of ⋯ (Alex, 12 Nov, from a picture he sent); it opens the profile, as the name does */}
              <button type="button" className="head-ava" onClick={() => (isSavedRoom(room, me.id) ? onInfo() : setCallsOpen(true))} aria-label={isSavedRoom(room, me.id) ? 'Info' : 'Call'} title={isSavedRoom(room, me.id) ? 'Info' : 'Call'}><Avatar src={room.kind === 'group' ? room.avatar_url : other?.avatar_url} name={title} size={44} group={room.kind === 'group'} saved={isSavedRoom(room, me.id)} /></button>
              <span className="head-calls" aria-hidden={!callsOpen}>
                <button type="button" onClick={() => { setCallsOpen(false); onCall(false) }} aria-label="Voice call" title="Voice call" tabIndex={callsOpen ? 0 : -1}>{I.phone}</button>
                <button type="button" onClick={() => { setCallsOpen(false); onCall(true) }} aria-label="Video call" title="Video call" tabIndex={callsOpen ? 0 : -1}>{I.video}</button>
              </span>
              <button type="button" className={`round head-more${headMenu ? ' on' : ''}`} onClick={() => { setHeadSub(''); setHeadMenu((v) => !v) }} aria-label="More" title="More">{I.more}</button>
              {headMenu && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setHeadMenu(false)} />
                  <div className="menu head-menu" onMouseLeave={() => setHeadSub('')}>
                    {/* on a phone the search sits here, so the name has room in the head (Alex, 17 Oct) */}
                    <button type="button" className="only-phone" onClick={() => { setHeadMenu(false); setFind(''); setFindAt(0) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.search}<span>Search</span></button>
                    {room.kind === 'group' && room.role === 'admin' && <button type="button" onClick={() => { setHeadMenu(false); onInfo() }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.edit}<span>Edit</span></button>}
                    <button type="button" onClick={() => { setHeadMenu(false); onInfo() }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.info}<span>Info</span></button>
                    <button type="button" onClick={() => { setHeadMenu(false); if (sealOn) turnOff(); else askSeal() }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{sealOn ? I.unlock : I.lock}<span>{sealOn ? 'Turn Off Encrypted Chat' : 'Encrypted Chat'}</span></button>
                    {room.muted
                      ? <button type="button" onClick={() => act('mute')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.bell}<span>Unmute</span></button>
                      : (
                        <div className={`has-sub${headSub === 'mute' ? ' open' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('mute') }}>
                          <button type="button" onClick={() => setHeadSub((s) => (s === 'mute' ? '' : 'mute'))}>{I.bellOff}<span>Mute</span><i className="sub-arrow">{I.right}</i></button>
                          {headSub === 'mute' && (
                            <div className="sub-menu menu-list">
                              {[[1, 'For 1 hour'], [8, 'For 8 hours'], [24, 'For 1 day'], [168, 'For 7 days'], [0, 'Forever']].map(([h, l]) => <button key={h} type="button" onClick={() => act('mute', h)}><span>{l}</span></button>)}
                            </div>
                          )}
                        </div>
                      )}
                    <button type="button" onClick={() => { setHeadMenu(false); onCall(true) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.video}<span>Video</span></button>
                    {room.kind !== 'group' && <button type="button" onClick={() => { setHeadMenu(false); setSchedOpen(true) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.timer}<span>Schedule Call</span></button>}
                    {room.kind !== 'group' && other && <button type="button" onClick={() => { setHeadMenu(false); onNewGroup(other) }}>{I.people}<span>Create Group</span></button>}
                    <button type="button" onClick={() => { setHeadMenu(false); setMedia(true) }}>{I.image}<span>Photos, videos & files</span></button>
                    {pinned && <button type="button" onClick={() => { setHeadMenu(false); setPinView(true) }}>{I.pin}<span>Pinned messages</span></button>}
                    {!sealOn && !editing && <button type="button" onClick={() => { setHeadMenu(false); setSchedNew(true) }}>{I.timer}<span>Schedule Message</span></button>}
                    {room.kind === 'group' && <button type="button" onClick={() => { setHeadMenu(false); setRolesOpen(true) }}>{I.people}<span>Roles for @mentions</span></button>}
                    <button type="button" onClick={() => { setHeadMenu(false); setWallPick(true) }}>{I.brush}<span>Change Wallpaper</span></button>
                    <button type="button" onClick={exportChat} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.file}<span>Export Chat History</span></button>
                    <hr />
                    <div className={`has-sub${headSub === 'auto' ? ' open' : ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('auto') }}>
                      <button type="button" onClick={() => setHeadSub((s) => (s === 'auto' ? '' : 'auto'))}>{I.timer}<span>Auto-Delete Messages</span><i className="sub-arrow">{I.right}</i></button>
                      {headSub === 'auto' && (
                        <div className="sub-menu menu-list">
                          {[[null, 'Off'], [24, 'After 1 day'], [168, 'After 1 week'], [720, 'After 1 month']].map(([h, l]) => <button key={l} type="button" onClick={() => setAutoDelete(h)}><span>{l}</span>{(room.auto_delete_hours || null) === h && <i className="sub-check">{I.check}</i>}</button>)}
                          <p className="sub-note">{room.kind === 'group' ? 'Admins choose, for everyone in the group' : 'For both of you'}</p>
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => act('clear')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.clear}<span>Clear Chat History</span></button>
                    <button type="button" className="danger" onClick={() => act('delete')}>{I.trash}<span>{room.kind === 'group' ? 'Delete and Leave' : 'Delete Chat'}</span></button>
                  </div>
                </>
              )}
            </span>
          </>
        )}
      </header>

      {find !== null && (
        <div className="findtop">
          <label className="findbar">
            {I.search}
            {findWho && <button type="button" className="find-chip" onClick={() => setFindWho('')} aria-label="Any person">{findWho === me.id ? 'You' : nameOf(people[findWho])}{I.x}</button>}
            <input autoFocus value={find} onChange={(e) => { setFind(e.target.value); setFindAt(0) }} placeholder="Search this chat" enterKeyHint="search"
              onKeyDown={(e) => { if (e.key === 'Escape') setFind(null); if (e.key === 'Enter') setFindAt((n) => (found.length ? (n + 1) % found.length : 0)) }} />
          </label>
          <button type="button" className="round" onClick={() => setFind(null)} aria-label="Close">{I.x}</button>
        </div>
      )}

      {tagsOn && roomTags.length > 0 && find === null && !picked && (
        <div className="ch-tabs ht-tabs" role="tablist" aria-label="Hashtags of this chat">
          <Lens as="nav" className="seg ch-seg ht-seg" dep={`${tag}|${tagKey}`}>
            {roomTags.map((t) => <button key={t} type="button" role="tab" aria-selected={tag === t} className={tag === t ? 'on' : ''} onClick={() => pickTag(t)}>#{t.toUpperCase()}</button>)}
          </Lens>
        </div>
      )}
      {!projChans && !room.project && !chans && !sealOn && find === null && !picked && (
        <div className="ch-tabs ht-tabs tp-tabs tp-none">
          <button type="button" className="tp-add tp-ghost" aria-label={tr('New Topic')} title={tr('New Topic')} onClick={newTopic}>{I.plus}</button>
        </div>
      )}
      {!projChans && chans && find === null && !picked && (
        <div className="ch-tabs ht-tabs tp-tabs tp-has" role="tablist" aria-label="Topics of this chat">
          <Lens as="nav" className="seg ch-seg ht-seg" dep={`${chan}|${chans.join()}|${topics.map((t) => t.title).join()}`}>
            {tabList.map(([k, l]) => {
              const n = chan === k ? 0 : msgs.filter((m) => chanOf(m) === k && m.user_id !== me.id && !m.deleted_at && room.last_read_at && m.created_at > room.last_read_at).length
              const edit = () => { if (k && topicsMine) { haptic(12); topicHold.current.at = Date.now(); setTopicEd({ id: k.slice(2), title: l }) } }
              const arm = () => { if (k && topicsMine) { haptic(12); topicHold.current.held = true; topicHold.current.at = Date.now() } }
              const lift = () => { clearTimeout(topicHold.current.t); if (topicHold.current.held) { topicHold.current.held = false; topicHold.current.at = Date.now(); setTimeout(() => setTopicEd({ id: k.slice(2), title: l }), 60) } }
              return <button key={k || 'general'} type="button" role="tab" aria-selected={chan === k} className={`${chan === k ? 'on' : ''}${n > 0 ? ' tp-new' : ''}`}
                onClick={() => { if (Date.now() - topicHold.current.at > 700) setChan(k) }}
                onContextMenu={(e) => { e.preventDefault(); if (!topicHold.current.held) edit() }}
                onPointerDown={(e) => { clearTimeout(topicHold.current.t); if (e.pointerType !== 'mouse') { const x = e.clientX, y = e.clientY; topicHold.current.x = x; topicHold.current.y = y; topicHold.current.held = false; topicHold.current.t = setTimeout(arm, 480) } }}
                onPointerMove={(e) => { if (Math.abs(e.clientX - (topicHold.current.x || 0)) > 8 || Math.abs(e.clientY - (topicHold.current.y || 0)) > 8) clearTimeout(topicHold.current.t) }}
                onPointerUp={lift} onPointerCancel={() => { clearTimeout(topicHold.current.t); topicHold.current.held = false }}>{k ? l : 'General'}{n > 0 && <sup>{n > 99 ? '99+' : n}</sup>}</button>
            })}
          </Lens>
          {!sealOn && <button type="button" className="tp-add" aria-label={tr('New Topic')} title={tr('New Topic')} onClick={newTopic}>{I.plus}</button>}
        </div>
      )}
      {projChans && chans.length > 1 && find === null && (
        <div className="ch-tabs" role="tablist" aria-label="Chats of the project">
          {/* version A of the sample (Alex, 22 Nov): a glass capsule, a lens that travels, each chat's stage colour as a dot */}
          <span className="ch-box">
          <Lens className="seg ch-seg" dep={chan}>
            {CHANS.filter(([k]) => chans.includes(k)).map(([k, l, c]) => {
              const n = chan === k ? 0 : msgs.filter((m) => chanOf(m) === k && m.user_id !== me.id && !m.deleted_at && room.last_read_at && m.created_at > room.last_read_at).length
              return <button key={k} type="button" role="tab" aria-selected={chan === k} className={chan === k ? 'on' : ''} style={{ '--c': c }} onClick={() => setChan(k)}><i className="ch-dot" />{l}{n > 0 && <sup>{n > 99 ? '99+' : n}</sup>}</button>
            })}
          </Lens>
          {!window.matchMedia('(max-width: 760px)').matches && <MiniNow />}
          </span>
        </div>
      )}
      {room.kind === 'group' && find === null && <GroupCallBar call={gc.call} here={gc.here} people={people} me={me} inIt={gc.here.includes(me.id)} onJoin={joinGc} />}

      {/* the song that is playing: under the chat's head, in the flow (Alex, 18 Nov, from Telegram's); a tap on its name
          goes to the chat it came from */}
      {nowBarHere && !nowShut && <NowPlaying className="in-room" onFold={() => foldNow(true)} onOpen={(id) => window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id }))} />}

      <i className="top-haze" aria-hidden="true"><b /><b /><b /></i>
      <div className={`scroll${picked ? ' picking' : ''}`} ref={scrollRef} onScroll={onScroll}>
        {!shownMsgs.length && <p className="empty">No messages yet.</p>}
        {msgList}
        {outbox.map((o) => {
          const c = 2 * Math.PI * 19
          return (
            <div key={o.id} className="msg mine first out">
              <div className="bubble-col">
                <div className={`bubble outbox${o.preview ? ' has-pic' : ''}`}>
                  {o.preview && <img src={o.preview} alt="" />}
                  <span className="out-row">
                    <span className="ring" title={o.stage === 'up' ? `${Math.round(o.p * 100)}%` : ''}>
                      <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
                        <circle cx="22" cy="22" r="19" className="ring-track" />
                        <circle cx="22" cy="22" r="19" className={`ring-fill${o.stage !== 'up' ? ' spin' : ''}`} strokeDasharray={c} strokeDashoffset={o.stage === 'up' ? c * (1 - o.p) : c * 0.72} />
                      </svg>
                      <button type="button" className="ring-x" onClick={() => { o.holder?.abort?.(); if (!o.holder?.abort) dropOut(o.id) }} aria-label="Stop" title="Stop">{I.x}</button>
                    </span>
                    <span className="out-text">
                      {o.big && <em className="tr-tag">{I.transfer}<span>RoarTransfer</span></em>}
                      <b>{o.name}</b>
                      <small>{o.stage === 'shrink' ? `Making it smaller · ${Math.round(o.p * 100)}%` : o.stage === 'prep' ? 'Preparing…' : o.stage === 'send' ? 'Sending…' : `${Math.round(o.p * 100)}% · ${fmtBytes(o.size * o.p)} of ${fmtBytes(o.size)}`}</small>
                    </span>
                  </span>
                </div>
              </div>
            </div>
          )
        })}
        {/* the other person writing, as a bubble of three dots at the foot of the chat (Alex, 30 Nov: "the typing
            animation inside the chat too"); in a group with their name over it */}
        {typingSub && find === null && (
          <div className="msg ty-row first" aria-label={typingSub}>
            <div className="bubble-col">
              {room.kind === 'group' && people[typer] && <span className="ty-who">{nameOf(people[typer]).split(' ')[0]}</span>}
              <div className="bubble ty-bubble"><i /><i /><i /></div>
            </div>
          </div>
        )}
      </div>

      {find !== null && (
        <div className="findfoot">
          <span className="find-tools">
            <button type="button" onClick={pickDay} aria-label="Go to a date" title="Go to a date">{FIND_DAY}</button>
            <button type="button" className={findWho ? 'on' : ''} onClick={() => setWhoOpen((o) => !o)} aria-label="Messages from a person" title="Messages from a person">{FIND_WHO}</button>
            <input ref={dateRef} type="date" className="find-date" tabIndex={-1} aria-hidden="true" max={new Date().toISOString().slice(0, 10)} onChange={(e) => { goDay(e.target.value); e.target.value = '' }} />
          </span>
          {(find.trim() || findWho) && (
            <span className="find-count">
              <small>{found.length ? `${Math.min(findAt, found.length - 1) + 1} of ${found.length}` : 'No results'}</small>
              <button type="button" onClick={() => setFindAt((n) => (found.length ? (n + 1) % found.length : 0))} disabled={found.length < 2} aria-label="Older">{I.up}</button>
              <button type="button" onClick={() => setFindAt((n) => (found.length ? (n - 1 + found.length) % found.length : 0))} disabled={found.length < 2} aria-label="Newer">{I.down}</button>
            </span>
          )}
          {whoOpen && (
            <div className="menu find-who">
              {[me.id, ...members.map((p) => p.id)].map((id) => (
                <button key={id} type="button" className={findWho === id ? 'on' : ''} onClick={() => { setFindWho(findWho === id ? '' : id); setFindAt(0); setWhoOpen(false) }}>
                  <Avatar src={people[id]?.avatar_url || (id === me.id ? me.avatar_url : '')} name={id === me.id ? nameOf(me) : nameOf(people[id])} size={24} />
                  <span>{id === me.id ? 'You' : nameOf(people[id])}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {picked ? (
        // while selecting, the bar of what to do with the picked messages stands at the foot, in the writing box's
        // place, with room for its buttons (Alex, 15 Nov: "put it at the bottom, make it fit")
        <footer className="compose-wrap pick-foot">
          {pickMove && <OnTop><div className="mv-veil" onClick={() => setPickMove(null)} /></OnTop>}
          {pickMove && (
            <SubFly at={pickMove}>
              <div className="mv-cap">Move {picked.length} to</div>
              {tabList.map(([k, l]) => <button key={k || 'g'} type="button" disabled={pickedMsgs.every((m) => chanOf(m) === k)} onClick={() => { const list = pickedMsgs; setPickMove(null); pickEnd(); moveTo(list, k) }}><span>{l}</span></button>)}
            </SubFly>
          )}
          <div className="pick-bar">
            <button type="button" className="pill-btn" onClick={pickEnd}>Cancel</button>
            <strong>{picked.length} selected</strong>
            <span className="head-pick-acts">
              <button type="button" className="round" disabled={!picked.length} onClick={() => copy(pickedMsgs.map(textOf).join('\n'), 'Copied')} title="Copy">{I.copy}</button>
              <button type="button" className="round" disabled={!picked.length || pickedMsgs.some((m) => m.sealed)} onClick={() => setForward(pickedMsgs)} title="Forward">{I.forward}</button>
              {moveOn && <button type="button" className="round" disabled={!pickedMsgs.length || !pickedMsgs.every(canMove)} onClick={(e) => { const at = e.currentTarget.getBoundingClientRect(); setPickMove((x) => (x ? null : at)) }} title="Move to Topic" aria-label="Move to Topic">{MOVE_I}</button>}
              <button type="button" className="round danger" disabled={!pickedMsgs.some((m) => m.user_id === me.id)} onClick={() => { remove(pickedMsgs); pickEnd() }} title="Delete yours">{I.trash}</button>
            </span>
          </div>
        </footer>
      ) : blocked ? (
        <footer className="compose-wrap"><div className="bar blocked-bar"><span>You blocked {title}. They cannot message or call you.</span><button type="button" className="link" onClick={onUnblock}>Unblock</button></div></footer>
      ) : (
      <footer className="compose-wrap">
        {down && <ToLatest onGo={toLatest} />}
        {(busy || err) && <div className={`bar${err ? ' bar-err' : ''}`}><span>{err || busy}</span>{err && <button type="button" onClick={() => setErr('')} aria-label="Close">{I.x}</button>}</div>}
        {sealOn && (
          <div className={`e2e-bar${keyOk ? '' : ' no-key'}`}>
            <i className="e2e-ico">{I.lock}</i>
            <span className="e2e-text"><b>Encrypted Chat</b><small>{keyOk ? 'Only the devices in this chat can read what is written now.' : 'This device has no key for it, so it cannot read or write here while it is on.'}</small></span>
            <button type="button" className="btn e2e-off" onClick={turnOff} title="Turn off Encrypted Chat">{I.unlock}<span>Turn off</span></button>
          </div>
        )}
        {askForMe.length > 0 && (() => {
          const a = askForMe[0]
          const m = msgs.find((x) => x.id === a.message_id)
          return (
            <div className="ask-bar">
              <button type="button" className="ask-text" onClick={() => goTo(a.message_id)}>
                <b>{nameOf(people[a.asked_by])} asks to delete your message{askForMe.length > 1 ? ` (1 of ${askForMe.length})` : ''}</b>
                <span>{m ? textOf(m) : ''}</span>
              </button>
              <button type="button" className="btn" onClick={() => answerAsk(a, false)}>Decline</button>
              <button type="button" className="btn btn-main" onClick={() => answerAsk(a, true)}>Accept</button>
            </div>
          )
        })()}
        {mentionHits.length > 0 && (
          <div className="mention-pick">
            {mentionHits.map((h) => <button key={h.key} type="button" onMouseDown={(e) => { e.preventDefault(); pickMention(h) }}>{h.special ? <span className="mention-at">@</span> : <Avatar src={h.p.avatar_url} name={h.label} size={28} />}<b>{h.label}</b><small>{h.sub}</small></button>)}
          </div>
        )}
        {vrec && <VideoRec vrec={vrec} holdDx={holdDx} onFlip={vrec.canFlip ? flipCam : null} onFlash={flashCam} onCancel={() => stopVideo(false)} onSend={() => stopVideo(true)} />}
        {rec?.locked ? (
          <div className="compose rec">
            <span className="rec-dot" />
            <RecClock started={rec.started} />
            <LiveWave stream={rec.stream} />
            <button type="button" className="round danger" onClick={() => stopVoice(false)} aria-label="Throw away" title="Throw away">{I.trash}</button>
            <button type="button" className="round send ready" onClick={() => stopVoice(true)} aria-label="Send" title="Send">{I.send}</button>
          </div>
        ) : (
          <div className="compose">
            {rec && !rec.locked && (
              <div className="rec-over" aria-live="polite">
                <span className="rec-dot" />
                <RecClock started={rec.started} />
                <span className="rec-slide" style={{ transform: `translateX(${holdDx}px)`, opacity: 1 + holdDx / 140 }}>{CHEV_L}<span>Slide to cancel</span></span>
                <span className="rec-hold">{I.mic}</span>
                <span className="rec-lock">{I.lock}{CHEV_U}</span>
              </div>
            )}
            <input ref={replacePick} type="file" accept="image/*,video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setEditMedia([f]) }} />
            {editMenu && (
              <OnTop>
                <button type="button" className="scrim" aria-label="Close" onClick={() => setEditMenu(null)} />
                <div className="menu edit-media-menu" style={{ position: 'fixed', left: Math.max(8, editMenu.left), bottom: editMenu.bottom, top: 'auto', right: 'auto', height: 'auto' }}>
                  <button type="button" onClick={async () => {
                    setEditMenu(null)
                    if (editFile) { setEditMedia([editFile.file]); return }
                    try {
                      const url = await fileLink(editing.file)
                      const b = await (await fetch(url)).blob()
                      setEditMedia([new File([b], editing.file?.name || 'photo.jpg', { type: editing.file?.type || b.type || 'image/jpeg' })])
                    } catch (er) { setErr(errText(er)) }
                  }}>{I.edit}<span>{/^video\//.test((editFile?.file || editing?.file)?.type || '') ? 'Edit Video' : 'Edit Photo'}</span></button>
                  <button type="button" onClick={() => { setEditMenu(null); replacePick.current?.click() }}>{SWAP_I}<span>Replace Photo or Video</span></button>
                </div>
              </OnTop>
            )}
            {copyEdit && (
              <Suspense fallback={null}>
                <PhotoSend files={copyEdit.files} caption={copyEdit.cap} setCaption={(c) => setCopyEdit((x) => (x ? { ...x, cap: typeof c === 'function' ? c(x.cap) : c } : x))} onBack={() => setCopyEdit(null)}
                  onReplace={(i, nf) => setCopyEdit((x) => (x ? { ...x, files: x.files.map((f, k) => (k === i ? nf : f)) } : x))}
                  onSend={(kept, compress) => { const c = copyEdit; setCopyEdit(null); if (kept[0]) sendFiles(kept, c.cap.trim(), compress, false, { replyTo: c.m, editedCopy: true }) }} />
              </Suspense>
            )}
            {editMedia && (
              <Suspense fallback={null}>
                <PhotoSend files={editMedia} caption={text} setCaption={setText} onBack={() => setEditMedia(null)}
                  onReplace={(i, nf) => setEditMedia((l) => l.map((x, k) => (k === i ? nf : x)))}
                  onSend={(kept, compress) => { if (kept[0]) setEditFile({ file: kept[0], compress }); setEditMedia(null) }} />
              </Suspense>
            )}
            {editing && mediaMsg(editing) && <button type="button" className="round edit-media-btn" disabled={savingMedia} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setEditMenu({ left: r.left, bottom: window.innerHeight - r.top + 8 }) }} aria-label="Change Photo" title="Change Photo">{SWAP_I}</button>}
            {!editing && !sealOn && <button type="button" className="round" onClick={() => { attachCam.current = true; setAttach([]) }} aria-label="Photo, video or file" title="Photo, video or file">{I.plus}</button>}
            {!editing && !sealOn && <button type="button" className={`round compose-transfer${transferHidden ? ' busy' : ''}`} onClick={() => { setTransferOpen(true); setTransferHidden(false) }} aria-label="RoarTransfer" title={transferHidden ? `RoarTransfer: uploading, ${Math.round(transferPct * 100)}%` : 'RoarTransfer: big files as they are, one link for all, 1 day up to 5 GB or 3 days up to 3 GB'}>{I.transfer}{transferHidden && <i className="rt-pct">{Math.round(transferPct * 100)}%</i>}</button>}
            {/* the $ (Alex, 22 Nov): only in PROjects, My Payment and Expenses straight to the Production Hub */}
            {!editing && !sealOn && payOn && <PayButton room={room} toast={toast} />}
            <span className={`compose-box${replyTo || editing ? ' has-ref' : ''}`}>
              {ownMenu && pasteUp && !sel && !(text && !sealOn && ((barOn && boxIn) || fmtOpen)) && (
                <span className="clip-row clip-solo" role="menu" aria-label="Edit" onMouseDown={(e) => e.preventDefault()}>
                  {fixBtns}
                  <button type="button" onClick={() => { setPasteUp(false); clip('paste') }}>Paste</button>
                </span>
              )}
              {text && !sealOn && ((barOn && boxIn) || fmtOpen || sel) && (
                <span className={`fmt-bar fmt-full${sel && menuUp ? " sel-up" : ""}`} role="toolbar" aria-label="Format" onMouseDown={(e) => e.preventDefault()} onPointerDown={() => { barHold.current = Date.now(); barTap.current = true; setMenuUp(false); setTimeout(() => { barTap.current = false }, 400) }}>
                  <span className="fmt-g">
                    <button type="button" onClick={() => histGo(-1)} disabled={hist.current.at === 0} aria-label="Undo" title="Undo">{BW_UNDO}</button>
                    <button type="button" onClick={() => histGo(1)} disabled={hist.current.at >= hist.current.past.length - 1} aria-label="Redo" title="Redo">{BW_REDO}</button>
                  </span>
                  <span className="fmt-g">
                    {[...FMT_MARKS.slice(0, 4), FMT_MARKS[5]].map(([mark, label, face, keys]) => (
                      <button key={mark} type="button" className={(sel ? selHas(text, sel.a, sel.b, mark) : typeMarks.includes(UNI_MARK[mark])) ? 'on' : ''} onClick={() => applyMark(mark)} aria-label={label} title={`${label} (${keys})`}>{face}</button>
                    ))}
                  </span>
                  <span className="fmt-g">
                    <button type="button" onClick={() => listBox('ul')} aria-label="Bullets" title="Bullets">{BW_LIST}</button>
                    <button type="button" onClick={() => listBox('ol')} aria-label="Numbers" title="Numbers">{BW_NUM}</button>
                  </span>
                  {ownMenu && (sel || pasteUp) && (
                    <span className="clip-row" role="menu" aria-label="Edit">
                      {fixBtns}
                      {sel && <button type="button" onClick={() => clip('cut')}>Cut</button>}
                      {sel && <button type="button" onClick={() => clip('copy')}>Copy</button>}
                      <button type="button" onClick={() => { setPasteUp(false); clip('paste') }}>Paste</button>
                    </span>
                  )}
                </span>
              )}
              {(replyTo || editing) && (
                <span className="compose-ref" style={{ '--ref': editing ? 'var(--accent)' : replyTo.user_id === me.id ? 'var(--accent)' : colorOf(replyTo.user_id) }}>
                  <span className="compose-ref-ico">{editing ? I.edit : quote ? I.qmark : I.reply}</span>
                  <span className="compose-ref-text">
                    <b>{editing ? 'Edit message' : quote ? `Quote from ${replyTo.user_id === me.id ? 'yourself' : nameOf(people[replyTo.user_id])}` : `Reply to ${replyTo.user_id === me.id ? 'yourself' : nameOf(people[replyTo.user_id])}`}</b>
                    <span>{editing && editFile ? (/^video\//.test(editFile.file.type) ? 'New video' : 'New photo') : !editing && quote ? quote : textOf(editing || replyTo)}</span>
                  </span>
                  <button type="button" className="compose-ref-x" onClick={() => { setReplyTo(null); if (editing) { setEditing(null); setText('') } }} aria-label="Cancel">{I.x}</button>
                </span>
              )}
              <textarea ref={inputRef} rows={1} value={text} style={boxAlign !== 'left' ? { textAlign: boxAlign } : undefined} enterKeyHint={onPhone() && !prefs.enterSendsPhone ? 'enter' : 'send'} spellCheck={prefs.spell} autoCorrect={prefs.spell ? 'on' : 'off'}
                onChange={(e) => { setPasteUp(false); spellAsk.current++; setFix(null); typeIn(e.target, e.target.value); setCaret(e.target.selectionStart); if (e.target.value.trim()) sendTyping(room.room_id, me.id) }} onKeyUp={(e) => setCaret(e.currentTarget.selectionStart)} onClick={(e) => { setCaret(e.currentTarget.selectionStart); if (ownMenu && Date.now() - focusAt.current > 350 && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) setPasteUp((v) => !v); if (e.currentTarget.selectionStart === e.currentTarget.selectionEnd) spellAt(e.currentTarget.selectionStart, e.currentTarget.selectionEnd) }} onKeyDown={onKey}
                onTouchStart={() => { if (!ownMenu) return; clearTimeout(holdPaste.current); holdPaste.current = setTimeout(() => { const el = inputRef.current; if (el && el.selectionStart === el.selectionEnd) { haptic(12); setPasteUp(true) } }, 500) }} onTouchMove={() => clearTimeout(holdPaste.current)} onTouchEnd={() => clearTimeout(holdPaste.current)}
                onSelect={(e) => readSel(e.currentTarget)} onFocus={() => { focusAt.current = Date.now(); setBoxIn(true); if (ownMenu) clipNative('set', { off: true }).catch(() => {}) }} onCopy={() => setMenuUp(false)} onCut={() => setMenuUp(false)}
                onBlur={() => { setSel(null); setPasteUp(false); spellAsk.current++; setFix(null); selNow.current = null; setMenuUp(false); if (ownMenu) clipNative('set', { off: false }).catch(() => {}); setFmtOpen(false); setTimeout(() => { if (Date.now() - barHold.current > 600 && document.activeElement !== inputRef.current) setBoxIn(false) }, 160) }}
                onCompositionStart={(e) => { composing.current = e.currentTarget.selectionStart }}
                onCompositionEnd={(e) => { const from = composing.current, el = e.currentTarget, v = el.value, to = el.selectionStart; composing.current = null; if (!typeMarks.length || from == null || to <= from) return; let t = v, a = from, b = to; for (const k of typeMarks) { const r = markName(t, a, b, k); t = r.text; a = r.a; b = r.b } setText(t); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = b; setCaret(b) }) }}
                onPaste={(e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); if (sealOn) setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); else setAttach(f) } }}
                disabled={!!sealOn && !keyOk} placeholder={sealOn ? 'Encrypted message…' : 'Write a message…'} />
              {tall && !sealOn && <button type="button" className="compose-grow" onMouseDown={(e) => e.preventDefault()} onClick={() => setWriter(true)} aria-label="Write in full screen" title="Write in full screen">{GROW_ON}</button>}
              {sched.list.length > 0 && <button type="button" className="sched-btn" onClick={() => setSchedList(true)} aria-label="Scheduled Messages" title="Scheduled Messages">{I.timer}<i>{sched.list.length}</i></button>}
              {/* a small lock in place of the emoji button turns Encrypted Chat on and off (Alex, 14 Nov: "a small discreet lock in
                  the writing box, and take the emoji out"); on asks first, as from the profile's More, off at once */}
              {(text || fmtOpen) && !sealOn && !barOn && <button type="button" className={`emoji-btn fmt-toggle${fmtOpen || typeMarks.length ? ' on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { setFmtOpen((v) => !v); inputRef.current?.focus() }} aria-label="Formatting" title="Bold, italic, underline…">Aa</button>}
              <button type="button" className={`emoji-btn seal-btn${sealOn ? ' on' : ''}`} onClick={() => (sealOn ? turnOff() : askSeal())} aria-label={sealOn ? 'Turn off Encrypted Chat' : 'Turn on Encrypted Chat'} title={sealOn ? 'Encrypted Chat is on' : 'Encrypted Chat'}>{sealOn ? I.lock : LOCK_OPEN}</button>
            </span>
            {text.trim() || editing || sealOn
              ? <button key="send" ref={sendBtn} type="button" className={`round send${text.trim() || editing ? ' ready' : ''}`}
                  onClick={() => { if (held.current) { held.current = false; return } send() }}
                  onContextMenu={(e) => { if (canSched) { e.preventDefault(); clearTimeout(holdT.current); slide.current = null; setLvl(null); setSendMenu(e.currentTarget.getBoundingClientRect()) } }}
                  onPointerDown={(e) => {
                    held.current = false; clearTimeout(holdT.current); slide.current = null
                    if (!canSched) return
                    const btn = e.currentTarget
                    slide.current = { y: e.clientY, on: false, n: 0 }
                    try { btn.setPointerCapture(e.pointerId) } catch { /* not this pointer */ }
                    holdT.current = setTimeout(() => { if (slide.current?.on) return; slide.current = null; held.current = true; haptic(12); setSendMenu(btn.getBoundingClientRect()) }, 450)
                  }}
                  onPointerMove={(e) => {
                    const s = slide.current
                    if (!s) return
                    const dy = s.y - e.clientY
                    if (!s.on && dy > 16) { s.on = true; clearTimeout(holdT.current); setLvl(0) }
                    if (!s.on) return
                    const n = dy > 120 ? 2 : dy > 56 ? 1 : 0
                    if (n !== s.n) { s.n = n; haptic(n ? 14 : 6); setLvl(n) }
                  }}
                  onPointerUp={() => { clearTimeout(holdT.current); const s = slide.current; slide.current = null; if (s?.on) { held.current = true; setLvl(null); send({ level: s.n }) } }}
                  onPointerCancel={() => { clearTimeout(holdT.current); slide.current = null; setLvl(null) }}
                  aria-label={editing ? 'Save' : 'Send'} title={editing ? 'Save (Enter)' : 'Send (Enter) · hold for more · slide up for Important'}>{editing ? I.check : I.send}</button>
              : <button key="rec" type="button" ref={noLoupe} className={`round rec-btn${recMode === 'video' ? ' vmode' : ''}${rec || vrec ? ' holding' : ''}`} onPointerDown={holdStart} onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => { if (e.detail === 0) (recMode === 'video' ? startVideo(true) : startVoice(true)) }}
                  aria-label={recMode === 'video' ? 'Video message: hold to record, tap for voice' : 'Voice message: hold to record, tap for video'}
                  title={recMode === 'video' ? 'Hold to record a video message · tap for voice' : 'Hold to record a voice message · tap for video'}>{recMode === 'video' ? VNOTE_I : I.mic}</button>}
          </div>
        )}
      </footer>
      )}

      {lvl !== null && sendBtnRect() && createPortal(
        <div className="send-lvl" style={{ '--sl-x': `${sendBtnRect().left + sendBtnRect().width / 2}px`, '--sl-y': `${sendBtnRect().top}px`, '--sl-r': `${Math.max(10, window.innerWidth - sendBtnRect().right)}px` }} aria-hidden="true">
          {[[2, '‼️', 'Urgent'], [1, '❗', 'Important'], [0, '', 'Normal']].map(([n, e, w]) => <span key={n} className={`send-lvl-step l${n}${lvl === n ? ' on' : ''}`}>{e && <i>{e}</i>}{w}</span>)}
        </div>, document.body)}
      {sendMenu && createPortal(
        <>
          <button type="button" className="scrim" style={{ zIndex: 60 }} aria-label="Close" onClick={() => setSendMenu(null)} />
          <div className="menu send-menu" style={{ '--sm-r': `${Math.max(8, window.innerWidth - sendMenu.right)}px`, '--sm-b': `${Math.max(8, window.innerHeight - sendMenu.top + 8)}px` }}>
            <button type="button" onClick={() => { setSendMenu(null); send({ quiet: true }) }}>{I.bellOff}<span>Send Without Sound</span></button>
            <button type="button" onClick={() => { setSendMenu(null); setSchedNew(true) }}>{I.timer}<span>Schedule Message</span></button>
            <button type="button" onClick={() => { setSendMenu(null); setCapOpen(true) }}>{I.lock}<span>Send Locked Message</span></button>
          </div>
        </>, document.body)}
      {capOpen && <CapsuleWindow text={text.trim()} onClose={() => setCapOpen(false)} onSend={async ({ words, at, place }) => {
        const capsule = at ? { at } : { place: { name: place.name || '', lat: place.lat, lng: place.lng, r: place.r } }
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: CAPSULE_BODY, file: { capsule } }).select().single()
        if (error) return errText(error)
        const { error: e2 } = await supabase.rpc('roar_capsule_put', { msg: data.id, words, at, la: place?.lat ?? null, lo: place?.lng ?? null, r: place?.r ?? null })
        if (e2) { await supabase.from('roar_messages').delete().eq('id', data.id); return errText(e2) }
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
        stick.current = true; setText(''); setCapOpen(false)
        return ''
      }} />}
      {schedNew && <ScheduleMessage body={text.trim()} onClose={() => setSchedNew(false)} onSave={scheduleIt} />}
      {schedEdit && <ScheduleMessage item={schedEdit} onClose={() => setSchedEdit(null)} onSave={async (v) => { const e = await sched.move(schedEdit.id, v); if (!e) { setSchedEdit(null); toast(`Scheduled for ${whenText(v.at.toISOString())}`) } return e }} />}
      {remindFor && <RemindMe preview={textOf(remindFor)} onClose={() => setRemindFor(null)} onSave={async (at) => { const e = await addReminder(room.room_id, remindFor.id, at); if (!e) { setRemindFor(null); toast(`Reminder set for ${whenText(at.toISOString())}`) } return e }} />}
      {tgOpen && <Suspense fallback={null}><TelegramImport room={room} me={me} people={people} onClose={() => setTgOpen(false)} onDone={(n) => { if (n) { toast(`${n.toLocaleString()} messages imported from Telegram`); window.dispatchEvent(new Event('roarme-wake')) } }} /></Suspense>}
      {rolesOpen && <RolesWindow room={room} roles={roles} people={people} me={me} toast={toast} onClose={() => setRolesOpen(false)} />}
      {schedList && !schedEdit && <ScheduledList sched={sched} toast={toast} onEdit={setSchedEdit} onClose={() => setSchedList(false)} />}

      {selBar && (
        <OnTop>
          <span className="sel-bar" style={{ left: selBar.x, top: selBar.y }} onMouseDown={(e) => e.preventDefault()}>
            <button type="button" onClick={() => { copy(selBar.text, 'Text copied'); setSelBar(null) }}>{I.copy}<span>Copy</span></button>
            <button type="button" className="on" onClick={() => quoteIt(selBar.m, selBar.text)}>{I.qmark}<span>Quote</span></button>
          </span>
        </OnTop>
      )}
      {quotePick && <QuotePick text={textOf(quotePick)} who={quotePick.user_id === me.id ? 'You' : nameOf(people[quotePick.user_id])} onQuote={(w) => quoteIt(quotePick, w)} onClose={() => setQuotePick(null)} />}

      {menu && (
        <OnTop>
          <button type="button" className="scrim blur msg-veil" aria-label="Close" onClick={() => { if (!lifting()) setMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }} />
          <div ref={menuRef} className="msg-menu" style={{ left: menu.x, top: menu.y }} onClick={(e) => { if (e.target === e.currentTarget && !lifting()) setMenu(null) }} onClickCapture={(e) => { if (lifting()) { e.stopPropagation(); e.preventDefault() } }}>
            <div className="rx-pick">{REACTIONS.map((e) => <button key={e} type="button" className={reactsOf[menu.m.id]?.[e]?.mine ? 'on' : ''} onClick={(ev) => { if (!reactsOf[menu.m.id]?.[e]?.mine) burst(e, ev.clientX, ev.clientY); react(menu.m, e) }}>{mojiOf(e) ? <Moji e={e} /> : e}</button>)}</div>
            <div className="menu-list">
              <button type="button" onClick={() => { setReplyTo(menu.m); setMenu(null) }}>{I.reply}<span>Reply</span></button>
              {menu.m.body && <button type="button" onClick={() => { const b = textOf(menu.m); copy(prefs.copyFormat === false ? plainText(b) : b, 'Text copied'); setMenu(null) }}>{I.copy}<span>Copy Text</span></button>}
              {urlIn(menu.m) && <button type="button" onClick={() => { copy(urlIn(menu.m), 'Link copied'); setMenu(null) }}>{I.link}<span>Copy Link</span></button>}
              {/* Remove Preview (Alex, 5 Dec: "for everyone"): the sender takes the link's picture away for the whole chat */}
              {menu.m.user_id === me.id && menu.m.kind === 'text' && !menu.m.file && !menu.m.sealed && !menu.m.deleted_at && firstUrl(menu.m.body) && <button type="button" onClick={async () => {
                const m = menu.m, off = !m.no_preview
                setMenu(null)
                setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: off } : x)))
                const { error } = await supabase.from('roar_messages').update({ no_preview: off }).eq('id', m.id)
                if (error) { setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: !off } : x))); setErr(errText(error)) }
              }}>{I.image}<span>{menu.m.no_preview ? 'Show Preview' : 'Remove Preview'}</span></button>}
              {(menu.m.kind === 'image' || /^video\//.test(menu.m.file?.type || '')) && <button type="button" onClick={async () => { const m = menu.m; setMenu(null); if (m.kind === 'image') openPhoto(m); else { const u = await fileLink(m.file); if (u) setViewer({ items: [{ url: u, type: m.file?.type, name: m.file?.name }], index: 0 }) } }}>{I.download}<span>Save {menu.m.kind === 'image' ? 'Image' : 'Video'}</span></button>}
              {replyCount[menu.m.id] > 0 && <button type="button" onClick={() => { setReplies(menu.m); setMenu(null) }}>{I.reply}<span>View {replyCount[menu.m.id]} {replyCount[menu.m.id] === 1 ? 'Reply' : 'Replies'}</span></button>}
              <hr />
              {menu.m.user_id !== me.id && mediaMsg(menu.m) && !menu.m.deleted_at && !sealOn && <button type="button" onClick={async () => {
                const m = menu.m
                setMenu(null)
                try {
                  const url = await fileLink(m.file)
                  const b = await (await fetch(url)).blob()
                  setCopyEdit({ m, cap: '', files: [new File([b], m.file?.name || 'photo.jpg', { type: m.file?.type || b.type || 'image/jpeg' })] })
                } catch (er) { setErr(errText(er)) }
              }}>{I.edit}<span>Edit</span></button>}
              {menu.m.user_id === me.id && menu.m.file?.post && !menu.m.deleted_at && <button type="button" onClick={() => { setNoticeEdit(menu.m); setMenu(null) }}>{I.edit}<span>Edit</span></button>}
              {canEdit(menu.m) && !menu.m.file?.event && !menu.m.file?.location && !menu.m.file?.roartransfer && <button type="button" onClick={() => { setEditing(menu.m); setText(textOf(menu.m)); setMenu(null) }}>{I.edit}<span>Edit</span></button>}
              <button type="button" onClick={() => pin(menu.m)}>{I.pin}<span>{pinnedSet.has(menu.m.id) ? 'Unpin' : 'Pin'}</span></button>
              {inThemeLab(me) && <button type="button" onClick={() => { setRemindFor(menu.m); setMenu(null) }}>{I.bell}<span>Remind Me</span></button>}
              {!menu.m.sealed && <button type="button" onClick={() => { setForward([menu.m]); setMenu(null) }}>{I.forward}<span>Forward</span></button>}
              {canMove(menu.m) && (
                <div className={`has-sub${menu.sub === 'move' ? ' open' : ''}`}>
                  <button type="button" onClick={(e) => { const at = e.currentTarget.parentElement.getBoundingClientRect(); setMenu((x) => ({ ...x, sub: x.sub === 'move' ? '' : 'move', subAt: at })) }}>{MOVE_I}<span>Move to Topic</span><i className="sub-arrow">{I.right}</i></button>
                  {menu.sub === 'move' && (
                    <SubFly at={menu.subAt}>
                      {tabList.map(([k, l]) => {
                        const here = chanOf(menu.m) === k
                        return <button key={k || 'g'} type="button" className={here ? 'mv-here' : ''} disabled={here} onClick={() => { const m = menu.m; setMenu(null); moveTo([m], k) }}><span>{l}</span>{here && <i className="sub-check">{I.check}</i>}</button>
                      })}
                    </SubFly>
                  )}
                </div>
              )}
              <button type="button" onClick={() => { pickStart(menu.m.id); setMenu(null) }}>{I.select}<span>Select</span></button>
              {/* who has seen one's own message, then the deletes in one order (Alex, 19 Nov): Report above them,
                  Delete for Me, Delete for Everyone (one's own, or anyone's for an admin), Ask to Delete */}
              {menu.m.user_id === me.id && (
                <>
                  <hr />
                  <div className="menu-seen">
                    <i className="ticks seen">{I.ticks}</i>
                    <span>{room.kind === 'direct' ? (seenBy(menu.m).length ? 'Seen' : 'Not seen yet') : `${seenBy(menu.m).length} Seen`}</span>
                    <span className="menu-faces">{seenBy(menu.m).slice(0, 3).map((u) => <Avatar key={u} src={people[u]?.avatar_url} name={nameOf(people[u])} size={22} />)}</span>
                  </div>
                </>
              )}
              <hr />
              {menu.m.user_id && menu.m.user_id !== me.id && menu.m.kind !== 'system' && <button type="button" className="danger" onClick={() => { report({ message: menu.m }); setMenu(null) }}>{I.flag}<span>Report</span></button>}
              <button type="button" onClick={() => hideForMe(menu.m)}>{I.trash}<span>{packOf(menu.m) ? `Delete ${packOf(menu.m)} for Me` : 'Delete for Me'}</span></button>
              {(() => { const g = cgOf.get(menu.m.id); return g && g.items.length > 1 && cgShown(g) ? <button type="button" className="danger" onClick={() => deletePack(g.items)}>{I.trash}<span>{`Delete ${g.items.length} Files`}</span></button> : null })()}
              {menu.m.user_id === me.id && <button type="button" className="danger" onClick={async () => { if ((await sure('Delete this message for everyone?'))) remove([menu.m]); setMenu(null) }}>{I.trash}<span>{packOf(menu.m) ? `Delete ${packOf(menu.m)} for All` : 'Delete for Everyone'}</span></button>}
              {admin && menu.m.user_id && menu.m.user_id !== me.id && menu.m.kind !== 'system' && <button type="button" className="danger" onClick={() => adminRemove(menu.m)}>{I.trash}<span>{packOf(menu.m) ? `Delete ${packOf(menu.m)} for All` : 'Delete for Everyone'}</span></button>}
              {menu.m.user_id && menu.m.user_id !== me.id && (askedByMe.has(menu.m.id)
                ? <button type="button" disabled>{I.timer}<span>Waiting for {nameOf(people[menu.m.user_id])}</span></button>
                : <button type="button" className="danger" onClick={() => askDelete(menu.m)}>{I.trash}<span>Ask to Delete</span></button>)}
            </div>
          </div>
        </OnTop>
      )}

      {replies && (
        <Modal title="Replies" onClose={() => setReplies(null)}>
          <div className="people">
            {msgs.filter((x) => x.reply_to === replies.id && !x.deleted_at).map((x) => (
              <button key={x.id} type="button" className="person" onClick={() => { setReplies(null); goTo(x.id) }}>
                <Avatar src={people[x.user_id]?.avatar_url} name={nameOf(people[x.user_id])} size={36} />
                <span className="person-text"><b>{x.user_id === me.id ? 'You' : nameOf(people[x.user_id])}</b><small>{textOf(x)}</small></span>
                <small className="muted">{timeOf(x.created_at)}</small>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {sealAsk && (
        <Modal title="Encrypted Chat" onClose={() => setSealAsk(null)}
          foot={<><button type="button" className="btn" onClick={() => setSealAsk(null)}>Cancel</button><button type="button" className="btn btn-main" disabled={!!sealAsk.busy || sealAsk.missing === null} onClick={turnOn}>{I.lock}<span>{sealAsk.busy ? 'Turning on…' : 'Turn on'}</span></button></>}>
          <div className="inst">
            <p className="inst-lead">End-to-end encryption for this chat. While it is on, what is written is locked on the device before it is sent, and only the devices of the people in this chat can open it. Not even RoarMe's server can read it.</p>
            <ul className="inst-steps">
              <li><i>{I.unlock}</i><span><b>On for a while</b><small>Turn it off whenever you like and the chat goes back to normal. What was sent while it was on stays locked.</small></span></li>
              <li><i>{I.devices}</i><span><b>These devices only</b><small>The computers, phones and browsers each of you uses now. A device added later cannot read these messages.</small></span></li>
              <li><i>{I.chats}</i><span><b>Text only, for now</b><small>Photos, files, places and voice messages wait until it is off. Calls work as always.</small></span></li>
            </ul>
            {sealAsk.missing?.length > 0 && (
              <p className="e2e-warn">{I.info}<span><b>{sealAsk.missing.map((id) => nameOf(people[id])).join(', ')}</b><small>Not on the new RoarMe yet, so they cannot read these messages. Ask them to open RoarMe first, then turn it on.</small></span></p>
            )}
          </div>
        </Modal>
      )}
      {attach && <AttachSheet initial={attach} cameraFirst={attachCam.current} meId={me.id} onResend={resend} onClose={() => setAttach(null)} onSend={(f, c, comp, asFile) => sendFiles(f, c, comp, false, { asFile })}
        onTransfer={() => { setTransferHidden(false); setTransferOpen(true) }} transferSlot={setTransferSlot}
        onLocation={(location) => sendCard(location.name, { location }, '', () => setAttach(null))}
        onLive={sendLive}
        onPoll={sendPoll}
        onNotice={sealOn ? undefined : () => { setAttach(null); setNoticeOpen(true) }}
        onDivider={() => { setAttach(null); setText((t) => (t.trim() ? t : '--- ')); setTimeout(() => { const el = inputRef.current; if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n) } catch (e) { /* none */ } } }, 60) }}
        onMoji={!MOJI_ON ? undefined : (k) => { const x = mojiSend(k); if (x) sendCard(x.body, x.file, '', () => setAttach(null)) }}
        contacts={shareable} onContact={(p) => sendCard(nameOf(p), { contact: { id: p.id, username: p.username, name: nameOf(p), avatar: p.avatar_url || '' } }, '', () => setAttach(null))} />}
      {transferOpen && (
        <TransferWindow title={title} hidden={transferHidden} slot={transferSlot} initial={transferInit} onHide={() => { setTransferHidden(true); if (transferSlot) setAttach(null) }} onProgress={setTransferPct}
          onClose={() => { setTransferOpen(false); setTransferHidden(false); setTransferPct(0); setTransferInit(null); if (transferSlot) setAttach(null) }}
          onSent={(r) => {
            // one card in the chat for the whole transfer (its files live on roartransfer.com, in Cloudflare R2)
            const files = r.sent.map((f) => ({ name: f.name, size: f.size, type: f.type, token: f.token }))
            const head = r.title || (files.length === 1 ? files[0].name : `${files.length} files`)
            const wasHidden = transferHiddenRef.current
            sendCard(`${head}\n${r.url}`, { roartransfer: { v: 1, token: r.token, url: r.url, title: r.title, message: r.message, locked: r.locked, expires: r.expires, files } }, wasHidden ? 'RoarTransfer sent' : '')
            // hidden while it uploaded: nothing more to show, the card is in the chat
            if (wasHidden) { setTransferOpen(false); setTransferHidden(false); setTransferPct(0) }
          }} />
      )}
      {media && <SharedMedia roomId={room.room_id} onClose={() => setMedia(false)} onOpen={async (list, index) => { setMedia(false); const items = await Promise.all(list.map(async (x) => ({ url: await fileLink(x.file), type: x.file?.type, name: x.file?.name }))); setViewer({ items, index }) }} />}
      {wallPick && (
        <Modal title="Chat wallpaper" onClose={() => setWallPick(false)} foot={<><button type="button" className="btn" onClick={() => { setPrefs({ background: wall }); setWalls({}); setWallPick(false); toast('Wallpaper set for all chats') }}>Use for all chats</button><button type="button" className="btn btn-main" onClick={() => setWallPick(false)}>Done</button></>}>
          <p className="muted">For this chat only, on this computer.</p>
          <WallTiles value={wall} toast={toast} onPick={(k) => setWalls((w) => ({ ...w, [room.room_id]: k }))} />
        </Modal>
      )}
      {writer && <BigWriter text={text} setText={setText} align={boxAlign} setAlign={setBoxAlign} onClose={() => { setWriter(false); requestAnimationFrame(() => inputRef.current?.focus()) }} onSend={(o) => { setWriter(false); send(o) }} onAttach={() => { setWriter(false); setAttach([]) }} />}
      {schedOpen && <ScheduleCall who={title} onClose={() => setSchedOpen(false)} onSend={(event) => sendCard(event.title, { event }, 'Call scheduled', () => setSchedOpen(false))} />}
      {locOpen && <Suspense fallback={null}><LocationPicker onClose={() => setLocOpen(false)} onSend={(location) => sendCard(location.name, { location }, '', () => setLocOpen(false))} /></Suspense>}
      {locView && <Suspense fallback={null}><LocationView loc={locView} onClose={() => setLocView(null)} /></Suspense>}
      {ordView && <OrdinoView o={ordView} onClose={() => setOrdView(null)} />}
      {pinView && pinnedList.length > 0 && <PinSheet list={pinnedList} me={me} people={people} group={room.kind === 'group'} look={look} textOf={textOf} onClose={() => setPinView(false)} onGo={(m) => goTo(m.id)} onUnpin={pin} onUnpinAll={unpinAll} />}
      {noticeEdit && <NoticeWriter initial={noticeEdit.file?.post?.b || []} onClose={() => setNoticeEdit(null)} onSend={async ({ text, blocks }) => {
        // one's own Notice changed: its words and its blocks through roar_edit_notice (supabase/notice-edit.sql)
        const post = { v: 1, b: blocks }, id = noticeEdit.id
        const { error } = await supabase.rpc('roar_edit_notice', { msg: id, b: text, post })
        if (error) { setErr(errText(error)); return false }
        const stamp = new Date().toISOString()
        setMsgs((list) => list.map((x) => (x.id === id ? { ...x, body: text, file: { ...x.file, post }, edited_at: stamp } : x)))
        setNoticeEdit(null)
        return true
      }} />}
      {topicEd && (() => {
        const ttl = topicEd.title.trim(), isNew = !topicEd.id
        const done = (err) => { setTopicBusy(false); if (err) { toast(errText(err)); return } setTopicEd(null); loadTopics() }
        const save = async () => {
          if (!ttl || topicBusy) return
          setTopicBusy(true)
          if (isNew) { const { data, error } = await supabase.rpc('roar_topic_create', { r: room.room_id, t: ttl }); if (!error && data) { await loadTopics(); setChan(`t:${data}`) } done(error) } else { const { error } = await supabase.rpc('roar_topic_rename', { tid: topicEd.id, t: ttl }); done(error) }
        }
        const drop = async () => {
          if (!(await sure('Delete this topic? Its messages stay, in General.', 'Delete'))) return
          setTopicBusy(true)
          const { error } = await supabase.rpc('roar_topic_delete', { tid: topicEd.id })
          if (!error && chan === `t:${topicEd.id}`) setChan('')
          done(error)
        }
        return (
          createPortal(
            <div className="sure-back tp-back" onMouseDown={(e) => { if (e.target === e.currentTarget) setTopicEd(null) }}>
              <div className="sure tp-card" role="dialog" aria-modal="true" aria-label={tr(isNew ? 'New Topic' : 'Topic')}>
                <span className="sure-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h7A2.500 2.500 0 0 1 16 6.500v4A2.500 2.500 0 0 1 13.500 13H9l-3 2.600V13A2.500 2.500 0 0 1 4 10.500z" /><path d="M19 9.500a2 2 0 0 1 1 1.700v4a2 2 0 0 1-2 2v2.300L15.300 17.200H12" /></svg></span>
                <b className="sure-title">{isNew ? 'New Topic' : 'Topic'}</b>
                <p className="sure-text">{isNew ? 'A separate chat inside this one. Everyone here sees it.' : 'Its messages stay in General if you delete it.'}</p>
                <input className="tp-ed-name" autoFocus value={topicEd.title} maxLength={32} placeholder={tr('Topic name')} aria-label={tr('Topic name')} autoComplete="off" autoCorrect="off" onChange={(e) => setTopicEd((t) => ({ ...t, title: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } if (e.key === 'Escape') setTopicEd(null) }} />
                <div className="sure-acts">
                  <button type="button" className="sure-no" onClick={() => setTopicEd(null)}>Cancel</button>
                  <button type="button" className="sure-go" disabled={!ttl || topicBusy} onClick={save}>{isNew ? 'Create' : 'Save'}</button>
                </div>
                {!isNew && <button type="button" className="tp-ed-del" onClick={drop}>Delete Topic</button>}
              </div>
            </div>, document.body)
        )
      })()}
      {noticeOpen && <NoticeWriter onClose={() => setNoticeOpen(false)} onSend={({ text, blocks }) => sendCard(text, { post: { v: 1, b: blocks } }, '', () => setNoticeOpen(false))} />}
      {forward && <Forward msgs={forward} me={me} rooms={rooms} titleOf={titleOf} here={room.room_id} hereChan={moveOn ? chan : null} onClose={() => setForward(null)} onDone={(n) => { setForward(null); pickEnd(); toast(n > 1 ? `${n} messages forwarded` : 'Forwarded') }} />}
      {calOpen && <Suspense fallback={null}><ChatCalendar room={room} other={room.kind === 'group' ? '' : title} onGo={(id) => goTo(id, { day: true })} onClose={() => setCalOpen(false)} onCleared={afterClear} /></Suspense>}
      {pdfView && <OnTop><Suspense fallback={null}><PdfView url={pdfView.url} name={pdfView.name} onClose={() => setPdfView(null)} /></Suspense></OnTop>}
      {viewer && <OnTop><MediaViewer items={viewer.items} index={viewer.index} onClose={() => setViewer(null)}
        onEdit={sealOn ? undefined : async (m) => {
          // the editor on any photo or video opened full screen (Alex, 19 Dec 2026: "any photo I open, not only at the start"):
          // one's own is changed in its place (✓ in the writing box saves it), someone else's is sent back as an edited copy
          if (!mediaMsg(m) || m.deleted_at) return
          setViewer(null)
          try {
            const url = await fileLink(m.file)
            const b = await (await fetch(url)).blob()
            const f = new File([b], m.file?.name || 'photo.jpg', { type: m.file?.type || b.type || 'image/jpeg' })
            if (m.user_id === me.id) { setReplyTo(null); setEditFile(null); setEditing(m); setText(textOf(m)); setEditMedia([f]) }
            else setCopyEdit({ m, cap: '', files: [f] })
          } catch (er) { setErr(errText(er)) }
        }}
        onShow={(m) => { setViewer(null); setTimeout(() => hands.current.goTo(m.id), 60) }}
        onReply={(m) => { setViewer(null); setReplyTo(m); requestAnimationFrame(() => inputRef.current?.focus()) }}
        onDelete={async (it) => {
          // the bin in the photo viewer (Alex, 12 Nov): one's own photo goes for everyone, someone else's only for oneself
          const m = it.m
          if (!m) return
          const mine = m.user_id === me.id
          if (!(await sure(mine ? 'Delete this photo for everyone?' : 'Delete this photo for you?'))) return
          setViewer(null)
          if (mine) remove([m]); else hideForMe(m)
        }} /></OnTop>}
      {cinema && <OnTop>{cinema.kind === 'yt'
        ? <YtViewer item={cinema} onClose={() => setCinema(null)}
          onShow={(m) => { setCinema(null); setTimeout(() => hands.current.goTo(m.id), 60) }}
          onReply={(m) => { setCinema(null); setReplyTo(m); requestAnimationFrame(() => inputRef.current?.focus()) }}
          onDelete={async (m) => { const mine = m.user_id === me.id; if (!(await sure(mine ? 'Delete this message for everyone?' : 'Delete this message for you?'))) return; setCinema(null); if (mine) remove([m]); else hideForMe(m) }} />
        : <Cinema item={cinema} onClose={() => setCinema(null)} />}</OnTop>}
    </div>
  )
})

/* Forward: pick a chat, the messages go there as copies (a photo or file is copied into that chat) */
// a sent message copied into another chat (or the same one): its file is copied in storage under that chat, a transfer
// gets a new 3 days, a photo's small copy goes along. Used by Forward and by the attach sheet's recent files (Alex, 12 Nov)
/* a contact from its card into a chat (Alex, 6 Dec 2026): someone on RoarMe goes as the contact card (file.contact, as
   the attach sheet's Contact tab sends it); anyone else as a short text with the name, numbers and emails */
async function sendContactTo({ entry: e, person: p }, roomId, meId) {
  const name = entryName(e)
  if (p) return supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, kind: 'text', body: name, file: { contact: { id: p.id, username: p.username || '', name, avatar: p.avatar_url || '' } } })
  const lines = [`👤 ${name}`, ...[e.job_title, e.company].filter(Boolean), ...(e.phones || []).map((x) => x.value), ...(e.emails || []).map((x) => x.value)].filter(Boolean)
  return supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, kind: 'text', body: lines.join('\n') })
}

async function copyMessageTo(m, roomId, meId) {
  let file = m.file || null
  const from = file?.path
  if (file?.path) {
    const to = `${roomId}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
    const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to)
    if (error) return { error }
    file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) }
    if (file.thumb) {
      const tTo = `${roomId}/${crypto.randomUUID()}-thumb.jpg`
      const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo)
      file = { ...file, thumb: tErr ? undefined : tTo }
    }
  }
  const res = await supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file }).select().single()
  if (!res.error && from && file?.path !== from) await copySongMeta(m.room_id, from, roomId, file.path)
  return res
}

/* Share a song from the big player (Alex, 18 Nov, from Telegram's Share with): a sheet over the player with the chats
   as round pictures to tick (a search over them), Send puts a copy of the song in each ticked chat, and the round
   button at the top hands the file to the phone's own share sheet (Mail, Messages, AirDrop, Save to Files); on a
   computer it downloads it. */
const RPS_OUT = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M6.5 11H6a2 2 0 0 0-2 2v5.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-.5" /></svg>
const RPS_CHAT = <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.2 3.4V16A2.5 2.5 0 0 1 5 13.5z" /></svg>
const RPS_TICK = <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
/* Add Person in a call (Alex, 6 Dec 2026): the share list of chats, people only; ticked people are called into a group
   call (supabase/group-calls.sql roar_call_link_create), each gets it in our chat with Join and a notification, and the
   call I am in moves there with the person I was talking to (calls.jsx 'roarme-call-move'). */
function AddToCall({ me, rooms, titleOf, otherOf, peer, video, toast, onClose }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const list = rooms.filter((r) => !q.trim() || foldHas(titleOf(r), q.trim()))
  const tick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const go = async () => {
    if (!picked.length || busy) return
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: !!video })
    if (error || !data) { setBusy(false); setErr(errText(error) || "Couldn't start the group call. Try again."); return }
    const people = picked.map((rid) => otherOf(rooms.find((r) => r.room_id === rid))?.id).filter(Boolean)
    await Promise.all([...people, peer].map(async (pid) => {
      const { data: rid } = await supabase.rpc('roar_open_direct', { other: pid })
      if (rid) await supabase.from('roar_messages').insert({ room_id: rid, user_id: me.id, kind: 'text', body: video ? 'Video call' : 'Call', file: { groupcall: { id: data.id, video: !!video, link: data.token } } })
    }))
    setBusy(false)
    onClose()
    toast(people.length > 1 ? `Calling ${people.length} more people` : 'Calling one more person')
    window.dispatchEvent(new CustomEvent('roarme-call-move', { detail: { gid: data.id, video: !!video } }))
  }
  return createPortal(
    <div className="rps-back rps-over" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="rps" role="dialog" aria-label="Add to Call">
        <div className="rps-head">
          <button type="button" className="round" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
          <span className="rps-title"><b>Add to Call</b><small>{picked.length ? `${picked.length} selected` : 'Select people'}</small></span>
          <span style={{ width: 44 }} />
        </div>
        <label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>
        {err && <p className="auth-err">{err}</p>}
        <div className="rps-grid">
          {list.map((r) => {
            const on = picked.includes(r.room_id)
            return (
              <button key={r.room_id} type="button" className={`rps-chat${on ? ' on' : ''}`} aria-pressed={on} onClick={() => tick(r.room_id)}>
                <span className="rps-face"><Avatar src={r.avatar_url} name={titleOf(r)} size={58} />{on && <i className="rps-tick">{RPS_TICK}</i>}</span>
                <small>{tmlWord(titleOf(r))}</small>
              </button>
            )
          })}
          {!list.length && <p className="rps-none">No people found</p>}
        </div>
        <button type="button" className="rps-send" disabled={!picked.length || busy} onClick={go}>{busy ? 'Calling…' : picked.length > 1 ? `Call ${picked.length} People` : 'Call'}</button>
      </div>
    </div>,
    document.body,
  )
}

function ShareSong({ file, srcRoom, pre, me, rooms, titleOf, toast, onClose, onNewGroup, onShowChat, sendOne, onOut, title, onSent, topicsOf, here, hereChan }) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState(pre || [])
  /* Forward into a topic (Alex, 19 Dec 2026, from the sample): this chat's own topics stand on top as targets of their own
     ('<room>#<topic>', General is ''), and a ticked chat that has topics gets a row to pick which one (General to start) */
  const tps = (id) => (topicsOf && topicsOf[id]) || []
  const hereTabs = here && tps(here).length ? [['', 'General'], ...tps(here).map((t) => [`t:${t.id}`, t.title])] : null
  const [tpPick, setTpPick] = useState({})
  const [busy, setBusy] = useState('') // 'send' | 'out'
  const [err, setErr] = useState('')
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  const list = rooms.filter((r) => (!hereTabs || r.room_id !== here) && (!q.trim() || foldHas(titleOf(r), q.trim())))
  const tick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const send = async () => {
    if (!picked.length || busy) return
    setBusy('send'); setErr('')
    let n = 0
    for (const key of picked) {
      const [id, hch] = key.split('#')
      const ch = hch !== undefined ? hch : tps(id).length ? (tpPick[id] || '') : undefined
      const { error } = sendOne ? await sendOne(id, ch) : await copyMessageTo({ kind: 'file', body: '', file, room_id: srcRoom }, id, me.id)
      if (error) setErr(errText(error)); else n += 1
    }
    setBusy('')
    if (n) { if (onSent) onSent(n); else { toast?.(n > 1 ? `Sent to ${n} chats` : 'Sent'); onClose() } }
  }
  // to another app: the file itself through the phone's share sheet; a computer saves it
  const out = async () => {
    if (busy) return
    setBusy('out'); setErr('')
    if (onOut) { try { await onOut() } catch (e) { if (e?.name !== 'AbortError') setErr("Couldn't share it. Try again.") } setBusy(''); return }
    try {
      const url = await fileLink(file)
      const blob = await (await fetch(url)).blob()
      const f = new File([blob], file?.name || 'audio', { type: file?.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }) } else {
        const u = URL.createObjectURL(f)
        const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
        setTimeout(() => URL.revokeObjectURL(u), 4000)
      }
    } catch (e) { if (e?.name !== 'AbortError') setErr("Couldn't share the file. Try again.") }
    setBusy('')
  }
  return createPortal(
    <div className="rps-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="rps" role="dialog" aria-label={title || 'Share with'}>
        <div className="rps-head">
          <button type="button" className="round" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
          <span className="rps-title"><b>{title || 'Share with'}</b><small>{picked.length ? `${picked.length} selected` : 'Select chats'}</small></span>
          <button type="button" className={`round${busy === 'out' ? ' rps-wait' : ''}`} onClick={out} disabled={!!busy} aria-label="Share to Another App" title="Share to Another App">{RPS_OUT}</button>
        </div>
        {onShowChat === undefined
          ? <div className="rps-srow"><label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>
            {onNewGroup && <button type="button" className="round rps-ng" onClick={onNewGroup} disabled={!!busy} aria-label="New Group" title="New Group">{I.people}</button>}</div>
          : <label className="search rps-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoCorrect="off" spellCheck={false} /></label>}
        {onShowChat !== undefined && <div className="rps-acts">
          <button type="button" className="rps-act" onClick={onNewGroup} disabled={!!busy}>{I.people}<span>New Group</span></button>
          <button type="button" className="rps-act" onClick={onShowChat} disabled={!onShowChat || !!busy}>{RPS_CHAT}<span>Show in Chat</span></button>
        </div>}
        {err && <p className="auth-err">{err}</p>}
        {hereTabs && !q.trim() && (
          <div className="rps-tps">
            <small className="rps-sec">This Chat</small>
            <div className="rps-tprow">{hereTabs.map(([k, l]) => { const key = `${here}#${k}`, on = picked.includes(key); return <button key={key} type="button" className={`rps-tp${on ? ' on' : ''}`} disabled={k === (hereChan || '')} aria-pressed={on} onClick={() => tick(key)}>{l}</button> })}</div>
          </div>
        )}
        <div className="rps-grid">
          {list.map((r) => {
            const on = picked.includes(r.room_id)
            return (
              <button key={r.room_id} type="button" className={`rps-chat${on ? ' on' : ''}`} aria-pressed={on} onClick={() => tick(r.room_id)}>
                <span className="rps-face"><Avatar src={r.avatar_url} name={titleOf(r)} size={58} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />{on && <i className="rps-tick">{RPS_TICK}</i>}</span>
                <small>{tmlWord(titleOf(r))}</small>
              </button>
            )
          })}
          {!list.length && <p className="rps-none">No chats found</p>}
        </div>
        {picked.filter((k) => !k.includes('#') && tps(k).length).map((id) => {
          const r = rooms.find((x) => x.room_id === id)
          return (
            <div key={id} className="rps-tps rps-tpfor">
              <small className="rps-sec">Topic in {r ? titleOf(r) : 'chat'}</small>
              <div className="rps-tprow">{[['', 'General'], ...tps(id).map((t) => [`t:${t.id}`, t.title])].map(([k, l]) => <button key={k || 'g'} type="button" className={`rps-tp${(tpPick[id] || '') === k ? ' on' : ''}`} onClick={() => setTpPick((p) => ({ ...p, [id]: k }))}>{l}</button>)}</div>
            </div>
          )
        })}
        <button type="button" className="rps-send" disabled={!picked.length || !!busy} onClick={send}>{busy === 'send' ? 'Sending…' : picked.length > 1 ? `Send to ${picked.length} Chats` : 'Send'}</button>
      </div>
    </div>,
    document.body,
  )
}

/* A submenu that opens beside its row, not inside the menu (Alex, 18 Nov: "not under it in the same menu, at the side"):
   it stands on the page itself (the menu scrolls and would cut it), at the row's right, or at its left where the right
   has no room (a phone, where the menu sits at the screen's right edge), and stays inside the screen. */
/* the round arrow back to the newest messages (Alex, 19 Nov: "as big as the microphone, right above it"): it takes the
   microphone's (or Send's) own place and size, measured, so it stands exactly over it */
function ToLatest({ onGo }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const place = () => {
    const el = ref.current
    const f = el?.parentElement
    const b = f?.querySelector('.rec-btn, .compose .send, .send')
    if (!el || !f || !b) return
    // as variables the stylesheet uses with !important, since the glass rules for round buttons outrank inline sizes
    // (Alex, 19 Nov: the arrow came out squashed and cut at the edge)
    // its own size, not what shows while it pops back after a send (a scale), and its centre, which a scale keeps
    const fr = f.getBoundingClientRect(), br = b.getBoundingClientRect()
    const d = Math.round(Math.min(b.offsetWidth, b.offsetHeight)) || 44
    const mid = br.left + br.width / 2
    el.style.setProperty('--tl-d', `${d}px`)
    el.style.setProperty('--tl-r', `${Math.round(fr.right - mid - d / 2)}px`)
    }
    place()
    const t = setTimeout(place, 450) // once more, after the microphone's own pop has settled
    return () => clearTimeout(t)
  }, [])
  return <button ref={ref} type="button" className="round to-latest" onClick={onGo} aria-label="Go to the newest messages" title="Go to the newest messages">{I.down}</button>
}

function SubFly({ at: at0, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    let at = at0
    if (!el || !at) return
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, gap = 6
    // sides from the whole menu (a row's own box may be narrower than the menu), the height from the row
    const mb = document.querySelector('.ctx .ctx-menu')?.getBoundingClientRect()
    at = mb ? { top: at.top, bottom: at.bottom, left: mb.left, right: mb.right } : at
    const right = at.right + gap + w <= vw - 8, leftSide = !right && at.left - gap - w >= 8
    if (right || leftSide) {
      const left = right ? at.right + gap : at.left - gap - w
      setPos({ left, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: `${right ? 'left' : 'right'} top` })
      return
    }
    // a phone: the menu stands at the left, so the choices come out at its right, as narrow as the room there (Alex, 19 Nov)
    const room = vw - 8 - (at.right + gap)
    if (room >= 120) {
      setPos({ left: at.right + gap, width: room, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: 'left top' })
      return
    }
    // no room at either side (a phone): it floats just under the row, its right edge on the row's arrow, so the row stays seen
    const below = at.bottom + 4 + h <= vh - 8
    setPos({ left: Math.max(8, Math.min(at.right - w, vw - 8 - w)), top: below ? at.bottom + 4 : Math.max(8, at.top - 4 - h), origin: `right ${below ? 'top' : 'bottom'}` })
  }, [at0?.top, at0?.left])
  return createPortal(
    <div ref={ref} className={`sub-menu menu-list sub-fly${pos ? ' on' : ''}`} style={pos ? { left: pos.left, top: pos.top, transformOrigin: pos.origin, ...(pos.width ? { width: pos.width, minWidth: 0 } : {}) } : undefined} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>,
    document.body,
  )
}

// Forward wears the Share with sheet (Alex, 13 Dec 2026: "this window is old, make it as Share with"): the chats as round
// pictures to tick, several at once, Send; the round share at the top right hands the first message to the phone's share sheet
const TOPIC_GENERAL = 't:00000000-0000-0000-0000-000000000000' // names no topic, so the server files the message in General
function Forward({ msgs, me, rooms, titleOf, onClose, onDone, here, hereChan }) {
  const live = msgs.filter((x) => !x.deleted_at)
  const [topicsOf, setTopicsOf] = useState(null)
  useEffect(() => {
    let alive = true
    supabase.from('roar_topics').select('id, room_id, title, pos').order('pos').order('created_at').limit(800).then(({ data }) => {
      if (!alive || !data) return
      const m = {}
      for (const t of data) (m[t.room_id] ||= []).push(t)
      setTopicsOf(m)
    })
    return () => { alive = false }
  }, [])
  const sendOne = async (roomId, ch) => {
    let bad = null
    for (const m of live) {
      let file = m.file || null
      if (file?.path) {
        const to = `${roomId}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`
        const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to)
        if (error) { bad = error; continue }
        file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) }
        // the photo's small copy goes along too; without it the chat simply shows the whole photo
        if (file.thumb) {
          const tTo = `${roomId}/${crypto.randomUUID()}-thumb.jpg`
          const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo)
          file = { ...file, thumb: tErr ? undefined : tTo }
        }
      }
      const { error } = await supabase.from('roar_messages').insert({ room_id: roomId, user_id: me.id, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file, ...(ch !== undefined ? { channel: ch || TOPIC_GENERAL } : {}) })
      if (error) bad = error
      else if (m.file?.path && file?.path && file.path !== m.file.path) await copySongMeta(m.room_id, m.file.path, roomId, file.path)
    }
    return { error: bad }
  }
  const onOut = async () => {
    const m = live[0]
    if (!m) return
    if (m.file?.path) {
      const blob = await (await fetch(await fileLink(m.file))).blob()
      const f = new File([blob], m.file.name || 'file', { type: m.file.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], ...(m.body ? { text: m.body } : {}) }); return }
      const u = URL.createObjectURL(f)
      const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(u), 4000)
      return
    }
    const text = live.map((x) => x.body).filter(Boolean).join('\n\n')
    if (navigator.share) await navigator.share({ text }); else await navigator.clipboard?.writeText(text)
  }
  return <ShareSong title="Forward to…" me={me} rooms={rooms} titleOf={titleOf} onClose={onClose} sendOne={sendOne} onOut={onOut} onSent={() => onDone(live.length)} topicsOf={topicsOf} here={here} hereChan={hereChan} />
}

/* a photo or GIF in a message; with automatic download off (or a GIF set not to move) it waits for a tap */
const url0 = (go, file) => (go ? picNow(thumbOf(file)) : '')
/* A collage (Alex, 15 Dec 2026, version A of the sample, and Telegram's way for an upright first photo): one large and
   the rest small, under it when it is wide and beside it when it is upright; past what fits, "+N" on the last one. A
   tap opens that photo in the viewer, with the others a slide away. */
const CG_GRID = <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="1.5" y="1.5" width="5.6" height="5.6" rx="1.4" /><rect x="8.9" y="1.5" width="5.6" height="5.6" rx="1.4" /><rect x="1.5" y="8.9" width="5.6" height="5.6" rx="1.4" /><rect x="8.9" y="8.9" width="5.6" height="5.6" rx="1.4" /></svg>
const CG_ROWS = <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="2" y="1.5" width="12" height="5.6" rx="1.4" /><rect x="2" y="8.9" width="12" height="5.6" rx="1.4" /></svg>
const cgUp = new Map() // a photo's path -> it is upright, for this visit
function cgPlan(n, up) {
  if (up) {
    if (n === 2) return { show: 2, c: 2, r: 1, ar: '4 / 3', cells: [[1, 1], [1, 1]] }
    const side = Math.min(n - 1, 3)
    return { show: side + 1, c: 3, r: side, ar: side === 1 ? '1 / 1' : side === 2 ? '1 / 1.05' : '1 / 1.15', cells: [[2, side], ...Array(side).fill([1, 1])] }
  }
  if (n === 2) return { show: 2, c: 2, r: 1, ar: '2 / 1', cells: [[1, 1], [1, 1]] }
  if (n === 3) return { show: 3, c: 3, r: 2, ar: '3 / 2', cells: [[2, 2], [1, 1], [1, 1]] }
  if (n === 4) return { show: 4, c: 4, r: 3, ar: '4 / 3', cells: [[3, 3], [1, 1], [1, 1], [1, 1]] }
  return { show: 5, c: 4, r: 3, ar: '4 / 3', cells: [[4, 2], [1, 1], [1, 1], [1, 1], [1, 1]] }
}
function CgCell({ m, span, more, onOpen, onShape }) {
  const f = m.file
  const vid = /^video\//.test(f?.type || '')
  const src = f?.thumb ? thumbOf(f) : vid ? null : f
  const [url, setUrl] = useState(() => (src ? picNow(src) : '') || '')
  useEffect(() => { if (url || !src) return undefined; let alive = true; picLink(src).then((u) => { if (alive && u) setUrl(u) }); return () => { alive = false } }, [f?.path]) // eslint-disable-line react-hooks/exhaustive-deps
  /* a video sent with no still of its own (Alex, 16 Dec 2026: grey squares in the collage): a quiet frame of the video itself */
  const bare = vid && !src
  const [vurl, setVurl] = useState(() => (bare ? vidNow(f) : '') || '')
  useEffect(() => { if (!bare || vurl) return undefined; let alive = true; vidLink(f).then((u) => { if (alive && u) setVurl(u) }, () => {}); return () => { alive = false } }, [f?.path]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <i data-cg={m.id} style={{ gridColumn: `span ${span[0]}`, gridRow: `span ${span[1]}` }} onClick={(e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800) return; onOpen(m) }}>
      {url && <img src={url} alt="" draggable={false} decoding="async" onLoad={onShape ? (e) => onShape(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth * 1.15) : undefined} />}
      {bare && vurl && <video src={/^blob:/.test(vurl) ? vurl : `${vurl}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} onLoadedMetadata={(e) => { const v = e.currentTarget; try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2) } catch { /* none */ } if (onShape && v.videoWidth) onShape(v.videoHeight > v.videoWidth * 1.15) }} />}
      {vid && !more && <em className="cgx-play">{I.play}</em>}
      {more > 0 && <b>+{more}</b>}
    </i>
  )
}
function Collage({ items, onOpen }) {
  const key = items[0].file?.path || ''
  const [up, setUp] = useState(() => !!cgUp.get(key))
  const p = cgPlan(items.length, up)
  const more = items.length - p.show
  return (
    <div className={`cgx${up ? ' up' : ''}`} style={{ '--cg-c': p.c, '--cg-r': p.r, aspectRatio: p.ar }}>
      {p.cells.map((span, i) => <CgCell key={items[i].id} m={items[i]} span={span} more={i === p.show - 1 ? more : 0} onOpen={onOpen} onShape={i === 0 ? (v) => { cgUp.set(key, v); setUp(v) } : undefined} />)}
    </div>
  )
}

function Pic({ file, onOpen, auto = true, still = false, gif = false }) {
  const [go, setGo] = useState(auto && !still)
  const [url, setUrl] = useState(() => (auto && !still ? picNow(file) || picNow(thumbOf(file)) : ''))
  const [ready, setReady] = useState(() => !!url0(auto && !still, file))
  const [tall, setTall] = useState(false) // taller than 4:5: shown as 4:5, cut at top and bottom (Alex, 15 Nov)
  const [sharp, setSharp] = useState(false) // the thumb has shown: now the whole photo in its place
  useEffect(() => { if (!go) return undefined; let alive = true; picLink(picNow(file) ? file : thumbOf(file)).then((u) => { if (alive) setUrl(u) }); return () => { alive = false } }, [file?.path, go])
  // the thumb (640 px on photos sent before) is soft on an iPhone's screen (Alex, 21 Nov: "it almost pixelates"), so once
  // it has shown, the whole photo (at most 2048 px, kept on the device like the thumb) takes its place
  useEffect(() => {
    if (!sharp || !file?.thumb || file.size > 8e6 || picNow(file) === url) return undefined
    let alive = true
    picLink(file).then((u) => { if (alive && u) setUrl(u) })
    return () => { alive = false }
  }, [sharp, file?.path])
  if (!go) return <button type="button" className="load-tap" onClick={(e) => { e.stopPropagation(); setGo(true) }}>{gif ? I.play : I.image}<span>{gif ? 'GIF' : 'Photo'} · {fmtBytes(file?.size)}</span><small>Tap to {gif ? 'play' : 'load'}</small></button>
  return url ? <img className={`pic-img${ready ? ' ready' : ''}${tall ? ' tall' : ''}`} src={url} alt={file?.name || ''} loading="lazy" decoding="async" onLoad={(e) => { const t = e.currentTarget; setTall(t.naturalHeight > t.naturalWidth * 1.25); setReady(true); setSharp(true) }} draggable={false} onClick={(e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800) return; onOpen(url) }} /> : <span className="pic-wait" />
}

/* a file in a message, as Telegram's (Alex, 15 Nov): a square with its picture (or its kind) and a round download
   sign, the name in the accent and the size; a tap downloads it first, with a ring that fills, then opens it (a photo
   or a video in the app's viewer; anything else in the browser, or saved on a computer) */
const FT_EXT = { pdf: '#ff3b30', doc: '#2f7cf6', docx: '#2f7cf6', xls: '#34c759', xlsx: '#34c759', csv: '#34c759', ppt: '#ff9500', pptx: '#ff9500', zip: '#8e8e93', rar: '#8e8e93', '7z': '#8e8e93', mov: '#5856d6', mp4: '#5856d6', png: '#af52de', jpg: '#af52de', jpeg: '#af52de', heic: '#af52de', tif: '#af52de', tiff: '#af52de', dng: '#af52de', mp3: '#ff2d55', wav: '#ff2d55', m4a: '#ff2d55', drp: '#00a1e4' }
const fileDone = new Map() // path -> a link to the downloaded copy, for this visit
const FT_DOWN = <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v13M6 12.5l6 6 6-6" /></svg>
function FileTile({ file, onView, onPdf }) {
  const key = file?.path || ''
  const [thumb, setThumb] = useState('')
  const [p, setP] = useState(fileDone.has(key) ? 1 : -1) // -1 not downloaded, 0..1 downloading, 1 here
  const [got, setGot] = useState(0)
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(file?.name || '')?.[1] || '').toLowerCase()
  const media = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/)/.test(file?.type || '') || /^(jpe?g|png|webp|gif|heic|heif|mov|mp4|m4v)$/.test(ext)
  useEffect(() => { if (!file?.thumb) return undefined; let alive = true; picLink(thumbOf(file)).then((u) => { if (alive) setThumb(u) }); return () => { alive = false } }, [file?.thumb])
  const open = async (url) => {
    if (media && onView) { onView(url); return }
    if (onPdf && (ext === 'pdf' || file?.type === 'application/pdf')) { onPdf(url); return } // opens inside RoarMe (pdfview.jsx)
    // on a phone the file goes to the phone's own share sheet (Save to Files, AirDrop, another app) instead of a page
    // that shows the website's address (Alex, 15 Nov)
    try {
      const blob = await (await fetch(url)).blob()
      const f = new File([blob], file?.name || 'file', { type: file?.type || blob.type || 'application/octet-stream' })
      if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) { await navigator.share({ files: [f] }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    if (inApp()) { const u = await fileLink(file); if (u) window.open(u, '_blank', 'noopener'); return }
    const a = document.createElement('a'); a.href = url; a.download = file?.name || 'file'; document.body.appendChild(a); a.click(); a.remove()
  }
  const tap = async (e) => {
    e.stopPropagation()
    if (Date.now() - (window.roarHeldAt || 0) < 800) return // the finger lifting from a long press, which opened the menu (Alex, 16 Dec 2026)
    if (p >= 0 && p < 1) return
    if (fileDone.has(key)) { open(fileDone.get(key)); return }
    const u = await fileLink(file)
    if (!u) return
    setP(0)
    try {
      const r = await fetch(u)
      if (!r.ok || !r.body) throw new Error('download')
      const total = Number(r.headers.get('content-length')) || file?.size || 0
      const reader = r.body.getReader()
      const parts = []
      let n = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value); n += value.length
        setGot(n); if (total) setP(Math.min(0.99, n / total))
      }
      const url = URL.createObjectURL(new Blob(parts, { type: file?.type || 'application/octet-stream' }))
      fileDone.set(key, url)
      setP(1)
      open(url)
    } catch { setP(-1); window.open(u, '_blank', 'noopener') }
  }
  const R = 20
  const C = 2 * Math.PI * R
  return (
    <button type="button" className={`file ft${p === 1 ? ' here' : ''}`} onClick={tap} title={p === 1 ? 'Open' : 'Download'}>
      <span className="ft-box" style={{ '--tint': FT_EXT[ext] || '#8e8e93' }}>
        {thumb ? <img src={thumb} alt="" loading="lazy" draggable={false} /> : <b className="ft-ext">{ext ? ext.slice(0, 4) : I.file}</b>}
        {thumb && ext && <small className="ft-kind">{ext.slice(0, 4)}</small>}
      </span>
      <span className="file-text"><b>{file?.name}</b><small>{p >= 0 && p < 1 ? `${fmtBytes(got)} of ${fmtBytes(file?.size)}` : fmtBytes(file?.size)}</small></span>
      {/* our own way, not Telegram's (Alex, 15 Nov): the picture bigger and clear, the download a round button of its own at the end */}
      <i className={`ft-go ft-end${p === 1 ? ' here' : ''}`}>
        {p >= 0 && p < 1 ? <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r={R} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" /><circle cx="24" cy="24" r={R} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.max(0.03, p))} transform="rotate(-90 24 24)" /></svg> : p === 1 ? I.right : FT_DOWN}
      </i>
    </button>
  )
}

/* the format bar's buttons: the mark, its name, what the button shows, its keys */
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl+'
/* recording by holding (Alex, 12 Nov, from Telegram): the signs, the clock to the hundredth and the round video's window */
const CHEV_L = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
const CHEV_U = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>
const VNOTE_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /></svg>
const FLIP_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2M14.5 9.5v1.7h-1.7M9.5 16.5v-1.7h1.7" /></svg>
const FLASH_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /></svg>
const FLASH_OFF_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" /><path d="M4 4l16 16" /></svg>
function RecClock({ started }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 50); return () => clearInterval(id) }, [])
  const ms = Math.max(0, now - started)
  const s = Math.floor(ms / 1000)
  return <b className="rec-clock">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')},{String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}</b>
}
function VideoRec({ vrec, holdDx, onFlip, onFlash, onCancel, onSend }) {
  const ref = useRef(null)
  useEffect(() => { const v = ref.current; if (v && vrec.cam) { v.srcObject = vrec.cam; v.play?.().catch(() => {}) } }, [vrec.cam])
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id) }, [])
  const R = 49
  const C = 2 * Math.PI * R
  const p = Math.min(1, (now - vrec.started) / 60000)
  return createPortal(
    <div className={`vrec${vrec.locked ? ' locked' : ''}${vrec.flash && vrec.facing === 'user' ? ' flash' : ''}`}>
      <div className={`vrec-circle${vrec.facing === 'user' ? ' mirror' : ''}`}>
        <video ref={ref} muted playsInline autoPlay />
        <svg className="vrec-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - p)} /></svg>
      </div>
      <div className="vrec-tools">{onFlip && <button type="button" className="round" onClick={onFlip} aria-label="Turn the camera">{FLIP_I}</button>}<button type="button" className={`round${vrec.flash ? ' on' : ''}`} onClick={onFlash} aria-label="Flash">{vrec.flash ? FLASH_I : FLASH_OFF_I}</button></div>
      <div className="vrec-bar">
        <span className="rec-dot" />
        <RecClock started={vrec.started} />
        {vrec.locked
          ? <button type="button" className="vrec-cancel" onClick={onCancel}>Cancel</button>
          : <span className="rec-slide" style={{ transform: `translateX(${holdDx}px)`, opacity: 1 + holdDx / 140 }}>{CHEV_L}<span>Slide to cancel</span></span>}
      </div>
      {vrec.locked
        ? <button type="button" className="vrec-hold vrec-send" onClick={onSend} aria-label="Send">{I.send}</button>
        : <span className="vrec-hold">{VNOTE_I}</span>}
      {!vrec.locked && <span className="rec-lock vrec-lock">{I.lock}{CHEV_U}</span>}
    </div>,
    document.body,
  )
}

/* the line while recording (Alex, 17 Oct: "can it really read the sound? and more minimal"): the microphone's real
   loudness, one thin bar every 80 ms sliding in from the right; silence is a row of dots */
function LiveWave({ stream }) {
  const ref = useRef(null)
  useEffect(() => {
    const cv = ref.current
    const AC = window.AudioContext || window.webkitAudioContext
    if (!cv || !stream || !AC) return undefined
    const ac = new AC()
    const an = ac.createAnalyser()
    an.fftSize = 1024
    ac.createMediaStreamSource(stream).connect(an)
    const buf = new Uint8Array(an.fftSize)
    const levels = []
    let raf = 0
    let last = 0
    let peak = 0
    const draw = (t) => {
      raf = requestAnimationFrame(draw)
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x }
      peak = Math.max(peak, Math.sqrt(sum / buf.length))
      if (t - last < 80) return
      last = t
      levels.push(Math.min(1, Math.sqrt(peak) * 1.7))
      peak = 0
      const dpr = window.devicePixelRatio || 1
      const w = cv.clientWidth
      const h = cv.clientHeight
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
      const g = cv.getContext('2d')
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = getComputedStyle(cv).color
      const step = 5
      while (levels.length > Math.floor(w / step)) levels.shift()
      levels.forEach((l, i) => {
        const bh = Math.max(2, Math.round(l * h))
        const x = w - (levels.length - i) * step
        g.beginPath()
        g.roundRect ? g.roundRect(x, (h - bh) / 2, 2, bh, 1) : g.rect(x, (h - bh) / 2, 2, bh)
        g.fill()
      })
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ac.close().catch(() => {}) }
  }, [stream])
  return <canvas ref={ref} className="rec-wave" role="img" aria-label="Recording…" />
}

// the two signs of the chat's search (Alex, 15 Nov, from Telegram's): a calendar with a lens, a person with a lens
const FIND_DAY = svg(<><path d="M11 20H7a3.5 3.5 0 0 1-3.5-3.5v-9A3.5 3.5 0 0 1 7 4h10a3.5 3.5 0 0 1 3.5 3.5V11M3.5 9.5h17M8 2.5v3M16 2.5v3" /><circle cx="16.5" cy="16.5" r="3.2" /><path d="M19 19l2 2" /></>, 22)
const FIND_WHO = svg(<><circle cx="10" cy="7.5" r="3.8" /><path d="M3.5 20c0-3.6 2.9-6.5 6.5-6.5 1 0 1.9.2 2.7.6" /><circle cx="16.5" cy="16.5" r="3.2" /><path d="M19 19l2 2" /></>, 22)

/* a contact shared from the attach sheet (Alex, 15 Nov, as Telegram's): the picture, name and @username; a tap opens
   their card (Message, Call), which the app's window event roarme-card answers */
function SharedContact({ c, person }) {
  const name = person ? nameOf(person) : c.name
  return (
    // a contact card as a card (Alex, 15 Nov: "ugly, cramped against the lines"): the picture and the name with room
    // around them, a fine line, then View Contact across the card
    <span className="sc-card sc3" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: c.id } })) }}>
      <Avatar src={person?.avatar_url || c.avatar} name={name} size={48} />
      <span className="sc2-text"><b>{name}</b><small>@{person?.username || c.username}</small></span>
      <i className="sc3-go">{I.right}</i>
    </span>
  )
}

/* Writing in full screen (Alex, 15 Nov, from Telegram's): the same words as the writing box, the whole screen to write
   them, X (back to the chat, the words kept), Undo and Redo on top; at the foot a glass bar: B, I, U, S around what is
   chosen, a list (each chosen line starts with "• "), the clip and Send. Enter is a new line here. */
// the box's helpers shared by full-screen writing: marks what was just typed, lists on chosen lines, Enter in a list
function markTypedText(prev, next, marks) {
  if (!marks.length || next.length <= prev.length) return null
  let a = 0
  while (a < prev.length && prev[a] === next[a]) a++
  let e = 0
  while (e < prev.length - a && prev[prev.length - 1 - e] === next[next.length - 1 - e]) e++
  const b = next.length - e
  if (b <= a) return null
  let t = next, ra = a, rb = b
  for (const k of marks) { const r = markName(t, ra, rb, k); t = r.text; ra = r.a; rb = r.b }
  return { t, caret: rb }
}
const NUM_LINE = /^\d+\. /
function listLines(text, s0, s1, kind) {
  const a = text.lastIndexOf('\n', s0 - 1) + 1
  let b = text.indexOf('\n', s1)
  if (b < 0) b = text.length
  const lines = text.slice(a, b).split('\n')
  const has = (l) => (kind === 'ul' ? l.startsWith('• ') : NUM_LINE.test(l))
  const on = lines.every(has)
  const bare = (l) => l.replace(/^• /, '').replace(NUM_LINE, '')
  const block = lines.map((l, i) => (on ? bare(l) : (kind === 'ul' ? `• ${bare(l)}` : `${i + 1}. ${bare(l)}`))).join('\n')
  return { next: text.slice(0, a) + block + text.slice(b), caret: a + block.length }
}
function listNewLine(text, p, end) {
  const a = text.lastIndexOf('\n', p - 1) + 1
  const line = text.slice(a, p)
  const num = line.match(/^(\d+)\. /)
  if (!line.startsWith('• ') && !num) return null
  if (line === '• ' || (num && line === num[0])) return { next: text.slice(0, a) + text.slice(p), caret: a }
  const lead = num ? `${+num[1] + 1}. ` : '• '
  return { next: `${text.slice(0, p)}\n${lead}${text.slice(end)}`, caret: p + 1 + lead.length }
}

/* Writing in full screen (Alex, 15 Nov) wears the same Formatting Bar as the writing box (Alex, 29 Nov: "the same bar on
   this page too"): Undo · Redo | B · I · U · S | Bullets · Numbers, with + at its left and Send at its right. */
function BigWriter({ text, setText, onClose, onSend, onAttach, align = 'left', setAlign = () => {} }) {
  const ref = useRef(null)
  const past = useRef([text])
  const at = useRef(0)
  const lastPush = useRef(0)
  const [, tick] = useState(0)
  const [marks, setMarks] = useState([])
  const [sel, setSel] = useState(null)
  useEffect(() => { const el = ref.current; if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length } }, [])
  const put = (next, a, b, push = true) => {
    setText(next)
    if (push) {
      const now = Date.now()
      if (now - lastPush.current > 700 || at.current !== past.current.length - 1) { past.current = past.current.slice(0, at.current + 1); past.current.push(next); at.current++ } else past.current[at.current] = next
      lastPush.current = now
      tick((n) => n + 1)
    }
    if (a != null) wantSel.current = [a, b ?? a]
  }
  // the cursor goes where it should in the same paint as the new words, so a letter typed at once lands after it
  const wantSel = useRef(null)
  useLayoutEffect(() => { const w = wantSel.current, el = ref.current; if (!w || !el) return; wantSel.current = null; el.focus(); el.selectionStart = w[0]; el.selectionEnd = w[1] }, [text])
  const undo = () => { if (at.current > 0) { at.current--; lastPush.current = 0; setText(past.current[at.current]); tick((n) => n + 1) } }
  const redo = () => { if (at.current < past.current.length - 1) { at.current++; lastPush.current = 0; setText(past.current[at.current]); tick((n) => n + 1) } }
  const mark = (m) => {
    const el = ref.current
    if (!el) return
    const k = UNI_MARK[m]
    if (k && el.selectionStart === el.selectionEnd) {
      setMarks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l.filter((x) => !(k === 'b' && x === 'i') && !(k === 'i' && x === 'b')), k]))
      return
    }
    const r = markSel(el, text, m)
    if (!r) return
    lastPush.current = 0
    put(r.next, r.caretA, r.caretB)
  }
  const list = (kind) => { const el = ref.current; if (!el) return; const r = listLines(text, el.selectionStart, el.selectionEnd, kind); lastPush.current = 0; put(r.next, r.caret) }
  // a quote: "▎ " at the start of the chosen lines, plain letters that read as a quote everywhere (again takes it off)
  const quoteIt = () => {
    const el = ref.current
    if (!el) return
    const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1
    let b = text.indexOf('\n', el.selectionEnd)
    if (b < 0) b = text.length
    const lines = text.slice(a, b).split('\n')
    const on = lines.every((l) => l.startsWith('▎ '))
    const block = lines.map((l) => (on ? l.replace(/^▎ /, '') : l.startsWith('▎ ') ? l : `▎ ${l}`)).join('\n')
    lastPush.current = 0
    put(text.slice(0, a) + block + text.slice(b), a + block.length)
  }
  const onKey = (e) => {
    if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return
    const el = e.currentTarget
    const r = listNewLine(text, el.selectionStart, el.selectionEnd)
    if (!r) return
    e.preventDefault()
    put(r.next, r.caret)
  }
  const composing = useRef(null) // the text as it was when a keyboard composition (Greek accents) began
  const typed = (el, v) => {
    const r = composing.current != null ? null : markTypedText(text, v, marks)
    if (r) put(r.t, r.caret); else put(v)
  }
  const readSel = (el) => setSel(el.selectionEnd > el.selectionStart ? { a: el.selectionStart, b: el.selectionEnd } : null)
  const on = (m) => (sel ? selHas(text, sel.a, sel.b, m) : marks.includes(UNI_MARK[m]))
  return createPortal(
    <div className="bw" role="dialog" aria-label="Write">
      <div className="bw-top">
        <button type="button" className="round" onClick={onClose} aria-label="Close" title="Back to the chat">{I.x}</button>
      </div>
      <textarea ref={ref} className="bw-text" style={{ textAlign: align }} value={text} onChange={(e) => typed(e.target, e.target.value)} onKeyDown={onKey} onSelect={(e) => readSel(e.currentTarget)}
        onCompositionStart={() => { composing.current = text }}
        onCompositionEnd={(e) => { const was = composing.current ?? ''; composing.current = null; const r = markTypedText(was, e.currentTarget.value, marks); if (r) put(r.t, r.caret) }}
        placeholder="Write a message…" />
      <div className="bw-foot">
        <button type="button" className="round" onClick={onAttach} aria-label="Photo, video or file" title="Photo, video or file">{I.plus}</button>
        <span className="fmt-bar fmt-full bw-fmt two" role="toolbar" aria-label="Format" onMouseDown={(e) => e.preventDefault()}>
          <span className="fmt-line">
            <span className="fmt-g" style={{ flex: '2 1 0' }}>
              <button type="button" onClick={undo} disabled={at.current === 0} aria-label="Undo" title="Undo">{BW_UNDO}</button>
              <button type="button" onClick={redo} disabled={at.current >= past.current.length - 1} aria-label="Redo" title="Redo">{BW_REDO}</button>
            </span>
            <span className="fmt-g" style={{ flex: '4 1 0' }}>
              {FMT_MARKS.slice(0, 4).map(([m, label, face]) => <button key={m} type="button" className={on(m) ? 'on' : ''} onClick={() => mark(m)} aria-label={label} title={label}>{face}</button>)}
            </span>
          </span>
          <span className="fmt-line">
            <span className="fmt-g" style={{ flex: '3 1 0' }}>
              <button type="button" onClick={() => mark('||')} aria-label="Spoiler" title="Spoiler">{FMT_MARKS[5][2]}</button>
              <button type="button" onClick={() => mark('`')} aria-label="Code" title="Code">{FMT_MARKS[4][2]}</button>
              <button type="button" onClick={quoteIt} aria-label="Quote" title="Quote"><span className="fmt-q">“</span></button>
            </span>
            <span className="fmt-g" style={{ flex: '3 1 0' }}>
              {[['left', 'Align Left', BW_AL], ['center', 'Centre', BW_AC], ['right', 'Align Right', BW_AR]].map(([k, label, ic]) => <button key={k} type="button" className={align === k ? 'on' : ''} onClick={() => setAlign(k)} aria-label={label} title={label}>{ic}</button>)}
            </span>
            <span className="fmt-g" style={{ flex: '2 1 0' }}>
              <button type="button" onClick={() => list('ul')} aria-label="Bullets" title="Bullets">{BW_LIST}</button>
              <button type="button" onClick={() => list('ol')} aria-label="Numbers" title="Numbers">{BW_NUM}</button>
            </span>
          </span>
        </span>
        <button type="button" className="round send ready" onClick={() => onSend({ align })} disabled={!text.trim()} aria-label="Send">{I.send}</button>
      </div>
    </div>,
    document.body,
  )
}
const BW_UNDO = svg(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />, 22)
const BW_NUM = svg(<><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 5h1.5v4M4 9h3" strokeWidth="1.4" /><path d="M4 14.5c.4-.6 2.6-.7 2.6.6 0 1-2.6 1.7-2.6 3h2.8" strokeWidth="1.4" /></>, 22)
const BW_AL = svg(<path d="M4 6h16M4 12h10M4 18h14" />, 22)
const BW_AC = svg(<path d="M4 6h16M7 12h10M5 18h14" />, 22)
const BW_AR = svg(<path d="M4 6h16M10 12h10M6 18h14" />, 22)
const BW_REDO = svg(<path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />, 22)
const BW_LIST = svg(<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, 22)

/* B, I, U and S in the writing box show at once, with no ** or _ to see (Alex, 26 Nov: "not the asterisks, just make it
   bold where you write"): the chosen letters become Unicode's bold / italic letters or take its combining lines, as names
   do (fancy.jsx), so the message is plain text that reads styled everywhere. Code and spoiler keep their marks. */
const UNI_MARK = { '**': 'b', _: 'i', __: 'u', '~~': 's' }
function markSel(el, text, mark) {
  const k = UNI_MARK[mark]
  if (!k) return toggleMark(el, text, mark)
  const a = el.selectionStart, b = el.selectionEnd
  if (a === b) return null
  const r = markName(text, a, b, k)
  return { next: r.text, caretA: r.a, caretB: r.b }
}
const selHas = (text, a, b, mark) => (UNI_MARK[mark] ? nameHas(text.slice(a, b), UNI_MARK[mark]) : hasMark(text, a, b, mark))
const FMT_MARKS = [
  ['**', 'Bold', <b key="b">B</b>, `${MOD}B`],
  ['_', 'Italic', <i key="i">I</i>, `${MOD}I`],
  ['__', 'Underline', <u key="u">U</u>, `${MOD}U`],
  ['~~', 'Strikethrough', <s key="s">S</s>, `${MOD}Shift+X`],
  ['`', 'Code', <span key="c" className="fmt-mono">{'</>'}</span>, `${MOD}E`],
  ['||', 'Spoiler', <span key="p" className="fmt-blur">Aa</span>, `${MOD}Shift+P`],
]

/* RoarTransfer: a big file kept 3 days, then gone; Download saves it under its own name, a video can play
   with the lights off */
const SMALL_MAX = 50e6
const FAV_MAX = 5
// sound files go into the chat (roar-files, kept) up to 500 MB; anything else past 50 MB goes through RoarTransfer
const AUDIO_MAX = 500 * 1024 * 1024
const isBig = (f, viaTransfer) => viaTransfer || (f.size > SMALL_MAX && !(isAudioFile({ name: f.name, type: f.type }) && f.size <= AUDIO_MAX))
function TransferTile({ file, onCinema }) {
  // a fresher card (Alex, 17 Oct): no file name; the RoarTransfer mark big on top with the time left, the size as the
  // headline with the file's kind, a thin line that empties as the 3 days run out, then Download, link and Play
  const left = new Date(file?.expires || 0).getTime() - Date.now()
  const gone = left <= 0
  const short = gone ? 'Expired' : left > 864e5 ? `${Math.ceil(left / 864e5)} days left` : left > 36e5 ? `${Math.ceil(left / 36e5)} h left` : 'Last hour'
  const share = gone ? 0 : Math.min(1, left / (TRANSFER_DAYS * 864e5))
  const type = file?.type || ''
  const isVid = /^video\//.test(type)
  const kind = isVid ? 'Video' : /^image\//.test(type) ? 'Image' : /^audio\//.test(type) ? 'Audio' : /pdf|word|document|text|sheet|presentation/.test(type) ? 'Document' : 'File'
  const ext = ((file?.name || '').match(/\.(\w{1,5})$/) || [])[1]?.toUpperCase()
  const [busy, setBusy] = useState(false)
  const get = async (e) => {
    e.stopPropagation(); setBusy(true)
    const u = await fileLink(file, file?.name || 'file')
    setBusy(false)
    if (u) { const a = document.createElement('a'); a.href = u; a.download = file?.name || ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove() }
  }
  const play = async (e) => { e.stopPropagation(); const u = await fileLink(file); if (u) onCinema({ kind: 'file', src: u, at: 0 }) }
  return (
    <span className={`file transfer trx${gone ? ' gone' : left < 864e5 ? ' soon' : ''}`} onClick={(e) => e.stopPropagation()}>
      {/* the mark centred on top (Alex, 17 Oct); the days left sit beside the line that empties */}
      <span className="trx-head"><TransferMark /></span>
      <span className="trx-hero">
        <i className="trx-type">{isVid ? I.play : kind === 'Image' ? I.image : I.file}</i>
        <span className="trx-size"><b>{fmtBytes(file?.size)}</b><small>{ext ? `${ext} · ${kind}` : kind}</small></span>
      </span>
      <span className="trx-timeline">
        <span className="trx-time" title={short}><i style={{ width: `${share * 100}%` }} /></span>
        <span className="trx-left">{I.timer}<span>{short}</span></span>
      </span>
      {!gone && (
        <span className="trx-acts">
          <button type="button" className="trx-get" disabled={busy} onClick={get}>{I.download}<span>{busy ? 'Opening…' : 'Download'}</span></button>
          <CopyLink file={file} round />
          {isVid && onCinema && <button type="button" className="trx-round" onClick={play} title="Play" aria-label="Play">{I.play}</button>}
        </span>
      )}
    </span>
  )
}

const GROW_ON = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" /></svg>
const GROW_OFF = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" /></svg>

/* ---------- new chat, new group ---------- */
function PersonRow({ p, right, onClick }) {
  return (
    <button type="button" className="person" onClick={onClick}>
      <Avatar src={p.avatar_url} name={nameOf(p)} size={40} online={dotOf(p)} />
      <span className="person-text"><b>{nameOf(p)}</b><small>@{p.username}</small></span>
      {right}
    </button>
  )
}

function NewChat({ me, onClose, onOpen, find = false }) {
  const [q, setQ, hits] = usePeopleSearch(me.id)
  const [err, setErr] = useState('')
  // Find People (Alex, 6 Dec: Find on RoarMe and Find Friends From Contacts made one): under the search, inside the iPhone
  // app, the phone's contacts who are already on RoarMe
  const fromPhone = find && contactsAvailable()
  // nothing of the contacts is looked at before the person says yes (App Review, 17 Dec): until then a button asks
  const [pf, setPf] = useState(() => (fromPhone ? (contactsConsent() !== 'yes' ? { busy: false, list: [], ask: true } : phoneFriendsKept() ? { busy: false, list: phoneFriendsKept().found } : { busy: true, list: [] }) : null))
  const lookPhone = () => phoneFriendsFound().then((r) => setPf({ busy: false, list: r.found || [] })).catch((e) => setPf(e?.declined ? { busy: false, list: [], ask: true } : { busy: false, list: [], err: errText(e) }))
  useEffect(() => {
    if (!fromPhone || !pf?.busy) return
    lookPhone()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const t = q.trim()
  const hitIds = new Set(hits.map((p) => p.id))
  const phoneList = (pf?.list || []).filter((p) => !hitIds.has(p.id) && (!t || foldHas(`${p.contactName || ''} ${nameOf(p)} ${p.username || ''}`, t)))
  const open = async (p) => {
    const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id })
    if (error) setErr(errText(error))
    else onOpen(data)
  }
  return (
    <Modal title={find ? 'Find People' : 'New chat'} onClose={onClose}>
      <label className="search">{I.search}<input autoFocus={!fromPhone} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find people by @username or name" /></label>
      {err && <p className="auth-err">{err}</p>}
      <div className="people">
        {t.length >= 2 && !hits.length && !phoneList.length && <p className="muted">No one found.</p>}
        {hits.map((p) => <PersonRow key={p.id} p={p} onClick={() => open(p)} />)}
      </div>
      {fromPhone && (
        <>
          <p className="phone-sec">From Your Contacts</p>
          {pf.busy && <p className="muted">Looking through your contacts…</p>}
          {pf.err && <p className="auth-err">{pf.err}</p>}
          {pf.ask && <div className="pct"><button type="button" className="pill-btn pct-show" onClick={() => { setPf({ busy: true, list: [] }); lookPhone() }}>Find From Your Contacts</button></div>}
          {!pf.ask && !pf.busy && !pf.err && !pf.list.length && <p className="muted">None of your contacts is on RoarMe yet</p>}
          <div className="people">
            {phoneList.map((p) => <PersonRow key={p.id} p={{ ...p, display_name: p.contactName || p.display_name }} onClick={() => open(p)} />)}
          </div>
        </>
      )}
    </Modal>
  )
}

/* New Call (Alex, 14 Nov, from Telegram's): the search on top, the people in letter order under their letters, and the
   letters down the right side to jump to one; a call or a video call from each row */
const telLink = (v) => `tel:${String(v || '').replace(/[^\d+]/g, '')}`
function NewCall({ me, people, toast, onClose, onCall, phoneBook = [] }) {
  const [q, setQ] = useState('')
  const box = useRef(null)
  // Telegram's New Call (Alex, 15 Nov): New Group Call (pick people, each gets the call in their chat with Join) and
  // Create Call Link (a link anyone signed in can open to join); both are calls of no group (supabase/group-calls.sql)
  const [mode, setMode] = useState('') // '' | 'pick' | 'link'
  const [picked, setPicked] = useState([])
  const [video, setVideo] = useState(true)
  const [link, setLink] = useState(null) // { id, url }
  const [busy, setBusy] = useState(false)
  const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#' }
  const shown = q.trim() ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, q.trim())) : people
  const groups = []
  for (const p of shown) { const l = letterOf(p); const g = groups[groups.length - 1]; if (g && g.l === l) g.list.push(p); else groups.push({ l, list: [p] }) }
  // every number of every contact in the address book, for a call through the phone (the carrier)
  const phoneShown = phoneBook.flatMap((e) => (e.phones || []).map((ph) => ({ e, tel: ph.value, label: ph.label })))
    .filter((x) => !q.trim() || foldHas(`${entryName(x.e)} ${x.tel} ${x.e.company || ''}`, q.trim()))
    .sort((a, b) => entryName(a.e).localeCompare(entryName(b.e), 'el', { sensitivity: 'base' }))
  const toggle = (p) => setPicked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))
  const makeLink = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: true })
    setBusy(false)
    if (error || !data) { toast(/function|does not exist/i.test(error?.message || '') ? 'Call links need one more step on the server (supabase/group-calls.sql).' : errText(error)); return }
    setLink({ id: data.id, url: `${appUrl()}#call=${data.token}` })
    setMode('link')
  }
  const copyLink = async () => { try { await navigator.clipboard.writeText(link.url); toast('Link copied') } catch { toast('Copy did not work here') } }
  const shareLink = async () => { try { await navigator.share({ title: 'RoarMe call', url: link.url }) } catch { copyLink() } }
  const callPicked = async () => {
    if (!picked.length) return
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: video })
    if (error || !data) { setBusy(false); toast(/function|does not exist/i.test(error?.message || '') ? 'Group calls need one more step on the server (supabase/group-calls.sql).' : errText(error)); return }
    // each one gets the call in their chat with me, with Join (and a notification, as for any message)
    await Promise.all(picked.map(async (pid) => {
      const { data: rid } = await supabase.rpc('roar_open_direct', { other: pid })
      if (rid) await supabase.from('roar_messages').insert({ room_id: rid, user_id: me.id, kind: 'text', body: video ? 'Video call' : 'Call', file: { groupcall: { id: data.id, video, link: data.token } } })
    }))
    setBusy(false)
    onClose()
    joinCall(data.id, video, picked.length === 1 ? nameOf(people.find((p) => p.id === picked[0])) : `${picked.length + 1} people`)
  }
  return (
    <Modal title={mode === 'pick' ? 'New Group Call' : mode === 'link' ? 'Call Link' : 'New Call'} onClose={onClose}>
      {mode === 'link' && link ? (
        <div className="nc-link">
          <i className="nc-link-ico">{I.link}</i>
          <p>Anyone with this link can join the call. Send it in any chat or app.</p>
          <button type="button" className="nc-link-url" onClick={copyLink}>{link.url.replace(/^https?:\/\//, '')}</button>
          <div className="nc-link-acts">
            <button type="button" className="btn" onClick={copyLink}>{I.copy}<span>Copy</span></button>
            {typeof navigator !== 'undefined' && navigator.share && <button type="button" className="btn" onClick={shareLink}>{I.forward}<span>Share</span></button>}
            <button type="button" className="btn btn-main" onClick={() => { onClose(); joinCall(link.id, true, 'Call') }}>{I.video}<span>Join Now</span></button>
          </div>
        </div>
      ) : (
        <>
          <label className="search nc-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" /></label>
          {!mode && !q.trim() && (
            <div className="nc-starts">
              <button type="button" className="nc-start" onClick={() => setMode('pick')}><i>{I.people}</i><span>New Group Call</span></button>
              <button type="button" className="nc-start" onClick={makeLink} disabled={busy}><i>{I.link}</i><span>Create Call Link</span></button>
            </div>
          )}
          <div className="nc-wrap">
            <div className="people nc-list" ref={box}>
              {!shown.length && <p className="muted">{q.trim() ? 'No one by that name.' : 'No contacts yet.'}</p>}
              {groups.map((g) => (
                <div key={g.l} className="nc-group">
                  <div className="nc-letter" data-letter={g.l}>{g.l}</div>
                  {g.list.map((p) => (
                    <div key={p.id} className={`person call-row${mode === 'pick' && picked.includes(p.id) ? ' on' : ''}`} onClick={mode === 'pick' ? () => toggle(p) : undefined}>
                      <Avatar src={p.avatar_url} name={nameOf(p)} size={34} online={dotOf(p)} />
                      <span className="person-text"><b>{nameOf(p)}</b><small>@{p.username}</small></span>
                      {mode === 'pick'
                        ? <i className={`nc-tick${picked.includes(p.id) ? ' on' : ''}`}>{picked.includes(p.id) && I.check}</i>
                        : <>
                            <button type="button" className="round" onClick={() => onCall(p, false)} aria-label="Voice call">{I.phone}</button>
                            <button type="button" className="round" onClick={() => onCall(p, true)} aria-label="Video call">{I.video}</button>
                          </>}
                    </div>
                  ))}
                </div>
              ))}
              {/* the address book's contacts that have a number (Alex, 22 Nov: "a normal call through the carrier"):
                  a phone call with the phone itself; a RoarMe person keeps both kinds above */}
              {mode !== 'pick' && phoneShown.length > 0 && (
                <div className="nc-group nc-phonebook">
                  <div className="nc-letter">Phone Calls</div>
                  {phoneShown.map(({ e, tel, label }) => (
                    <a key={`${e.id}${tel}`} className="person call-row" href={telLink(tel)}>
                      <Avatar src={e.photo_url} name={entryName(e)} size={34} />
                      <span className="person-text"><b>{entryName(e)}</b><small>{`${label} · ${tel}`}</small></span>
                      <span className="round nc-tel" aria-label="Phone call">{I.phone}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
          {mode === 'pick' && (
            <div className="nc-pickbar">
              <button type="button" className={`round${video ? ' on' : ''}`} onClick={() => setVideo((v) => !v)} aria-label={video ? 'With video' : 'Voice only'} title={video ? 'With video' : 'Voice only'}>{video ? I.video : I.phone}</button>
              <button type="button" className="btn btn-main" disabled={!picked.length || busy} onClick={callPicked}>{busy ? '…' : picked.length ? `Call ${picked.length} ${picked.length === 1 ? 'person' : 'people'}` : 'Choose people'}</button>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

// New Group on one page (Alex, 29 Nov, from Telegram's two steps: "keep it all one page"; sample
// https://claude.ai/artifact/1yvgE7ngf2xUbhNmjToZJM): the head (back, New Group with how many are picked, Create), the
// picture and the name, Auto-Delete Messages and Temporary Group, the search with the picked as chips, and the people
// of my chats in letter order with a circle each and the letters down the right side
const NG_AUTO = [[null, 'Off'], [24, '1 day'], [168, '1 week'], [720, '1 month']]
function NewGroup({ me, start, people = [], onClose, onOpen }) {
  const [title, setTitle] = useState('')
  const marks = useNameMarks(title, setTitle)
  const [picked, setPicked] = useState(start ? [start] : [])
  const [q, setQ, hits] = usePeopleSearch(me.id)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [ends, setEnds] = useState('') // a group deleted at a set date and time (Alex, 28 Nov)
  const [auto, setAuto] = useState(null) // Auto-Delete Messages, in hours
  // the group's picture, chosen before the group exists (Alex, 18 Nov): adjusted as any picture, put on once it is made
  const [pic, setPic] = useState(null)
  const [cropFile, setCropFile] = useState(null)
  const picRef = useRef(null)
  const box = useRef(null)
  const picUrl = useMemo(() => (pic ? URL.createObjectURL(pic) : ''), [pic])
  useEffect(() => () => { if (picUrl) URL.revokeObjectURL(picUrl) }, [picUrl])
  const isOn = (p) => picked.some((x) => x.id === p.id)
  const toggle = (p) => setPicked((list) => (list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [...list, p]))
  // the people of my chats, filtered by the search; from two letters the server's answers join them
  const t = q.trim()
  const mine = t ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, t)) : people
  const more = t ? hits.filter((h) => !mine.some((p) => p.id === h.id)) : []
  const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#' }
  const groups = []
  for (const p of mine) { const l = letterOf(p); const g = groups[groups.length - 1]; if (g && g.l === l) g.list.push(p); else groups.push({ l, list: [p] }) }
  if (more.length) groups.push({ l: 'On RoarMe', list: more, far: true })
  const jump = (l) => box.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  const create = async () => {
    if (!title.trim()) { setErr('Give the group a name.'); return }
    if (ends && new Date(ends).getTime() < Date.now() + 5 * 6e4) { setErr('Pick an end at least 5 minutes from now.'); return }
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_create_group', { group_title: title.trim(), people: picked.map((p) => p.id) })
    if (error) { setBusy(false); setErr(errText(error)); return }
    if (ends) await setGroupEnd(data, ends)
    if (auto) await supabase.rpc('roar_set_auto_delete', { r: data, hours: auto })
    if (pic) {
      // a picture that fails to go up does not hold the group back
      try {
        const path = `${me.id}/group-${data}-${Date.now()}.jpg`
        const up = await supabase.storage.from('roar-avatars').upload(path, pic, { contentType: 'image/jpeg' })
        if (!up.error) await supabase.rpc('roar_set_group_photo', { r: data, url: supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl })
      } catch { /* the group is made; the picture can be set from its profile */ }
    }
    setBusy(false)
    onOpen(data)
  }
  const row = (p) => (
    <button key={p.id} type="button" className={`ng2-p${isOn(p) ? ' on' : ''}`} onClick={() => toggle(p)}>
      <span className={`tick${isOn(p) ? ' on' : ''}`} />
      <Avatar src={p.avatar_url} name={nameOf(p)} size={40} online={dotOf(p)} />
      <span className="ng2-pt"><b>{nameOf(p)}</b><small>{statusOf(p) || lastSeenText(p) || (p.username ? `@${p.username}` : '')}</small></span>
    </button>
  )
  return (
    <Modal title="New Group" onClose={onClose}>
      <div className="ng ng2">
        <div className="ng2-head">
          <button type="button" className="round" onClick={onClose} aria-label="Back">{I.left}</button>
          <div className="ng2-ttl"><b>New Group</b><small>{picked.length} selected</small></div>
          <button type="button" className={`ng2-go${title.trim() ? ' ready' : ''}`} onClick={create} disabled={busy}>{busy ? '…' : 'Create'}</button>
        </div>
        <div className="ng2-card ng-top">
          <button type="button" className={`ng-pic${pic ? ' has' : ''}`} onClick={() => pickPhoto(picRef)} aria-label={pic ? 'Change the group photo' : 'Add a group photo'} title={pic ? 'Change the group photo' : 'Add a group photo'}>
            {pic ? <img src={picUrl} alt="" /> : I.camera}
          </button>
          <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropFile(f) }} />
          <input {...marks.inputProps} className="ng2-name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Group Name" maxLength={80} aria-label="Group name" />
        </div>
        {marks.bar}
        <div className="ng2-card ng2-set">
          <div className="ng2-row">
            <span>Auto-Delete Messages</span>
            <span className="ng2-val">{NG_AUTO.find(([h]) => h === auto)?.[1] || 'Off'}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 9l4-4 4 4M8 15l4 4 4-4" /></svg></span>
            <select value={auto ?? ''} onChange={(e) => setAuto(e.target.value ? Number(e.target.value) : null)} aria-label="Auto-Delete Messages">
              {NG_AUTO.map(([h, l]) => <option key={l} value={h ?? ''}>{l}</option>)}
            </select>
          </div>
          <EndRow value={ends} onChange={setEnds} />
        </div>
        <p className="ng2-hint">Auto-Delete removes messages for everyone after the time you pick.</p>
        <label className="ng2-search">
          {picked.map((p) => <button key={p.id} type="button" className="ng2-chip" onClick={(e) => { e.preventDefault(); toggle(p) }}><Avatar src={p.avatar_url} name={nameOf(p)} size={20} /><span>{nameOf(p).split(' ')[0]}</span></button>)}
          <input type="search" name="roar-add-people" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Who would you like to add?" />
        </label>
        {err && <p className="auth-err">{err}</p>}
        <div className="ng2-wrap">
          <div className="ng2-list" ref={box}>
            {!groups.length && <p className="muted ng2-none">{t ? 'No one by that name.' : 'Search for people by name or @username.'}</p>}
            {groups.map((g) => (
              <div key={g.l} className="ng2-group">
                <div className="ng2-letter" data-letter={g.l}>{g.l}</div>
                {g.list.map(row)}
              </div>
            ))}
          </div>
          {!t && groups.length > 1 && <div className="nc-index ng2-index">{groups.map((g) => <button key={g.l} type="button" onClick={() => jump(g.l)}>{g.l}</button>)}</div>}
        </div>
      </div>
      {cropFile && <CropModal file={cropFile} title="Group photo" onDone={(f) => { setCropFile(null); if (f) setPic(f) }} onClose={() => setCropFile(null)} />}
    </Modal>
  )
}

const BD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/* ---------- you: picture, name, username, about ---------- */
function Settings({ me, setMe, onClose, inline = false }) {
  const [name, setName] = useState(me.display_name)
  const [username, setUsername] = useState(me.username)
  const [bio, setBio] = useState(me.bio)
  // Birthday (Alex, 20 Nov): day and month, the year only if one wants (shown to nobody else), seen by My Contacts or Nobody
  const [bd, setBd] = useState(() => ({ d: me.birth_day || '', m: me.birth_month || '', y: me.birth_year || '', vis: me.birthday_vis || 'contacts' }))
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const picRef = useRef(null)

  const save = async (patch) => {
    setErr(''); setSaved(false)
    const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id)
    if (error) { setErr(errText(error)); return false }
    const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).single()
    setMe(data); setSaved(true)
    return true
  }
  const saveAll = async () => {
    if (!USERNAME_RE.test(username)) { setErr('Username: 3 to 32 characters, small letters, numbers and _.'); return }
    setBusy(true)
    const y = Number(bd.y) || null
    if (y && (y < 1900 || y > new Date().getFullYear())) { setErr('Birthday: the year looks wrong.'); setBusy(false); return }
    const both = bd.d && bd.m
    await save({ display_name: name.trim(), username, bio: bio.trim(), birth_day: both ? Number(bd.d) : null, birth_month: both ? Number(bd.m) : null, birth_year: both ? y : null, birthday_vis: bd.vis })
    setBusy(false)
  }
  const [cropFile, setCropFile] = useState(null) // a picture being adjusted before it is saved
  const pickPic = async (file) => {
    setCropFile(null)
    if (!file) return
    const path = `${me.id}/avatar-${Date.now()}.jpg`
    const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: file.type || 'image/jpeg' })
    if (up.error) { setErr(errText(up.error)); return }
    const { data } = supabase.storage.from('roar-avatars').getPublicUrl(path)
    save({ avatar_url: data.publicUrl })
  }
  const fields = (
    <>
      <div className="info-top">
        <button type="button" className="pic-pick" onClick={() => pickPhoto(picRef)} title="Change your picture"><Avatar src={me.avatar_url} name={nameOf(me)} size={96} /><span>Change</span></button>
        <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
        {cropFile && <CropModal file={cropFile} title="Your photo" onDone={pickPic} onClose={() => setCropFile(null)} />}
        {me.avatar_url && <button type="button" className="link danger-link pic-remove" onClick={async () => { if ((await sure('Remove your profile photo?'))) save({ avatar_url: '' }) }}>Remove photo</button>}
      </div>
      <label className="field"><span>Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on your messages" /></label>
      <label className="field"><span>Username</span><div className="input-at"><i>@</i><input className="input" value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} /></div></label>
      <label className="field"><span>About</span><textarea className="input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you" /></label>
      <div className="field bday-field">
        <span>Birthday</span>
        <div className="bday-in">
          <select className="input" value={bd.d} onChange={(e) => setBd({ ...bd, d: e.target.value })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
          <select className="input" value={bd.m} onChange={(e) => setBd({ ...bd, m: e.target.value })} aria-label="Month"><option value="">Month</option>{BD_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
          <input className="input" inputMode="numeric" maxLength={4} value={bd.y} onChange={(e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') })} placeholder="Year" aria-label="Year (only you see it)" />
        </div>
        <div className="seg bday-vis">
          <button type="button" className={bd.vis === 'contacts' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'contacts' })}>My Contacts</button>
          <button type="button" className={bd.vis === 'nobody' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'nobody' })}>Nobody</button>
        </div>
        <small className="bday-note">Your contacts get a reminder on the day. The year is only for you.</small>
      </div>
      {err && <p className="auth-err">{err}</p>}
    </>
  )
  const acts = <><button type="button" className="btn btn-danger" onClick={() => supabase.auth.signOut()}>Sign out</button><button type="button" className="btn btn-main" onClick={saveAll} disabled={busy}>{busy ? '…' : saved ? 'Saved' : 'Save'}</button></>
  if (inline) {
    // My Profile as version C of the sample (Alex, 18 Dec 2026): the picture at the left with the name, @username and two
    // small pills, the fields as plain lines with a small label over each, Sign Out and Save side by side at the foot;
    // Save lights once something changed
    const dirty = name !== (me.display_name || '') || username !== (me.username || '') || bio !== (me.bio || '')
      || String(bd.d) !== String(me.birth_day || '') || String(bd.m) !== String(me.birth_month || '') || String(bd.y) !== String(me.birth_year || '') || bd.vis !== (me.birthday_vis || 'contacts')
    return (
      <div className="side-settings mpf">
        <div className="mpf-top">
          <button type="button" className="mpf-ava" onClick={() => pickPhoto(picRef)} aria-label="Change Photo"><Avatar src={me.avatar_url} name={nameOf(me)} size={84} /></button>
          <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
          {cropFile && <CropModal file={cropFile} title="Your photo" onDone={pickPic} onClose={() => setCropFile(null)} />}
          <div className="mpf-who">
            <b>{name.trim() || nameOf(me)}</b>
            <span>@{username}</span>
            <div className="mpf-lk">
              <button type="button" className="mpf-pill" onClick={() => pickPhoto(picRef)}>Change Photo</button>
              {me.avatar_url && <button type="button" className="mpf-pill red" onClick={async () => { if ((await sure('Remove your profile photo?'))) save({ avatar_url: '' }) }}>Remove</button>}
            </div>
          </div>
        </div>
        <label className="mpf-f"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on your messages" /></label>
        <label className="mpf-f"><span>Username</span><div className="mpf-row"><i>@</i><input value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div></label>
        <label className="mpf-f"><span>About</span><textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you" /></label>
        <div className="mpf-f">
          <span>Birthday</span>
          <div className="mpf-row mpf-bd">
            <select value={bd.d} onChange={(e) => setBd({ ...bd, d: e.target.value })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
            <select value={bd.m} onChange={(e) => setBd({ ...bd, m: e.target.value })} aria-label="Month"><option value="">Month</option>{BD_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <input inputMode="numeric" maxLength={4} value={bd.y} onChange={(e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') })} placeholder="Year" aria-label="Year (only you see it)" />
          </div>
          <div className="mpf-sg">
            <button type="button" className={bd.vis === 'contacts' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'contacts' })}>My Contacts</button>
            <button type="button" className={bd.vis === 'nobody' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'nobody' })}>Nobody</button>
          </div>
        </div>
        <p className="mpf-hint">Your contacts get a reminder on the day. The year is only for you.</p>
        {err && <p className="auth-err">{err}</p>}
        <div className="mpf-foot">
          <button type="button" className="mpf-pill red" onClick={() => supabase.auth.signOut()}>Sign Out</button>
          <button type="button" className={`mpf-pill go${dirty ? ' lit' : ''}`} onClick={saveAll} disabled={busy}>{busy ? '…' : saved && !dirty ? 'Saved' : 'Save'}</button>
        </div>
      </div>
    )
  }
  return <Modal title="Your profile" onClose={onClose} foot={acts}>{fields}</Modal>
}

/* Quote on a phone: the message opened in a window with its text selectable; Quote takes the words selected,
   or the whole message when nothing is selected */
function QuotePick({ text, who, onQuote, onClose }) {
  const box = useRef(null)
  const picked = () => {
    const s = window.getSelection()
    const t = s && !s.isCollapsed && box.current?.contains(s.anchorNode) ? s.toString().trim() : ''
    onQuote(t || text)
  }
  return (
    <Modal title="Quote" onClose={onClose} foot={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn btn-main" onClick={picked}>{I.qmark}<span>Quote</span></button></>}>
      <p className="quote-hint">Select the words to quote, or quote the whole message.</p>
      <div className="quote-pick" ref={box}><b>{who}</b><div className="quote-pick-text">{text}</div></div>
    </Modal>
  )
}

/* Birthdays, version B (Alex, 20 Nov): a slim bar at the top of Messages on the day, "Today is X's birthday" with Wish.
   Only people whose birthday roar_people shows me (they keep it for My Contacts, supabase/birthdays-battery.sql).
   The X hides it until tomorrow (localStorage roarme-bday-seen). */
function BirthdayBar({ people, me, onWish }) {
  const today = new Date()
  const key = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`
  const [seen, setSeen] = useLocal('roarme-bday-seen', '')
  const list = Object.values(people || {}).filter((p) => p && p.id !== me.id && p.birth_day === today.getDate() && p.birth_month === today.getMonth() + 1)
  if (!list.length || seen === key) return null
  const first = list[0]
  return (
    <div className="bday-pill bd-in">
      <span className="bday-ico" aria-hidden="true">🎂</span>
      <span className="bday-t">Today is <b>{nameOf(first)}</b>{list.length > 1 ? ` and ${list.length - 1} more` : ''}{list.length > 1 ? ' have birthdays' : '’s birthday'}</span>
      <button type="button" className="bday-go" onClick={() => onWish(first)}>Wish</button>
      <button type="button" className="bday-x" onClick={() => setSeen(key)} aria-label="Hide until tomorrow">{I.x}</button>
    </div>
  )
}
