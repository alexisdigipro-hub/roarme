import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { sure } from './sure.jsx'
import { onQueue, startQueue } from './sendQueue.js'
import { QrScan } from './qrLogin.jsx'
import { QR_I } from './contactQr.jsx'
import { tmlWord } from './tml.jsx'
import { dotOf, errText, fold, foldHas, foldKeep, foldRx, haptic, isIPhone, lastSeenText, listTime, menuTap, nameOf, onlineNow, statusOf, supabase, thumbOf, timeOf } from './lib.js'
import { BlurZone, copyDrawn } from './blurMedia.jsx'
import { Avatar, FOOT_I, I, Lens, Modal, OnTop, Wordmark, calm, colorOf, setNameColor, svg, useLens, useLiquid } from './ui.jsx'
import { ProjectFolder, ShutFolder } from './projectFolder.jsx'
import { ProChip, isDelivered, proOk, useProjects, wsAllPatch } from './proCore.jsx'
import { canChime, chime, folderTint, getPrefs, haloish, inThemeLab, setPrefs, useLocal, useOneHand, usePrefs } from './prefs.js'
import { plainText, splitQuote } from './format.jsx'
import { CALL_EDGE, RecentCalls } from './calls.jsx'
import { callNameId, takeRedial } from './callkit.js'
import { stayGet, staySet } from './stay.js'
import { tr } from './i18n.js'
import { E2E_OFF, E2E_ON, isSealed, myDevice, previewText } from './e2e.js'
import { DOTS3, OFFICIAL, SubFly, arrowOpen, goldName, isSavedRoom, leaveWords } from './chatCommon.jsx'
import { ListSearch, SearchX, useRecentSearch } from './listSearch.jsx'
import './listSearch.css'
import { Library, LibrarySide, useLibrary } from './media.jsx'
import { InviteModal, clearInvite, pendingInvite } from './invite.jsx'
import { NowPlaying, PlayerSheet, player } from './player.jsx'
import { addKept, dropMsgs, fixKept, lsGet, lsSet, warmMsgs } from './cache.js'
import { learnShapes, picShaped } from './shapes.js'
import { warmChats } from './prefetch.js'
import { onTyping, watchTyping } from './typing.js'
import { askPawsAgain, loadMePro, loadPaws, proShown, useMePro, usePaws } from './mePro.js'
import { roomForAccount, accounts, addAccount, openForAccount, switchAccount } from './accounts.js'
import { looking, onLook } from './here.js'
import { arrive, recNow } from './arrive.js'
import { inApp, onNotificationTap, onPhone, pushFirstTap, pushSync, setBadge, syncPushSound, tellSeen } from './push.js'
import { RoarMeInbox, useInboxCount } from './inbox.jsx'
import { UpdateCard } from './update.jsx'
import { featOn, useAppConf } from './appConf.js'
import { drawOurs } from './ours.jsx'
import { useDayCount } from './dayCount.js'
import { NoticeBar } from './noticeBar.jsx'
import { useFolderSync } from './folderSync.js'
import { usePrefSync } from './prefSync.js'
import { usePagePull } from './pagePull.jsx'
import { BookCard, BookEdit, BookIO, deleteEntry, entryName, entryText, keptBook, loadBook, maybeAskSync, offerPhone, saveEntry, shareVcf, sortKey, syncFromPhone } from './book.jsx'
import { PhoneContactsTail, PhoneFriends } from './phone.jsx'
import { resumeLive } from './live.js'
import { startBattery, stopBattery } from './battery.js'
import { taskNotice, useTasks } from './taskCore.js'
import { POP_ROOM, wsFocus, wsWatch } from './wsPop.js'
import { joinCall } from './groupcall.jsx'
import { peopleRows } from './peopleRows.js'
import { ReminderCards, reminderText } from './reminders.jsx'
import { ReportHost } from './report.jsx'
import { newsLab } from './newsLab.js'
import { firstOf, joinLine, lineUp } from './liveLine.js'
import { part } from './part.js'
import { LinkHost, linkRoom, newHere, openLinkWin } from './groupLink.jsx'
import { mentionsMe } from './roles.jsx'
import { useToy } from './toys.js'
import { useWalls, wallLook } from './walls.js'
import { hubLink, hubStart, proSwitchLoad, proSwitchNow } from './hub.jsx'
import { MAIL_I, MailWord, mailBackNow, mailCanBack, mailHere, mailHomeNext, mailSwitchNow, openMailFromUnread, syncMailWatch, useMailUnread } from './mailCore.jsx'
import { Room } from './Room.jsx'
import { AddToCall, ShareSong } from './chatShare.jsx'
import { NewCall, NewChat, NewGroup } from './newChat.jsx'
import { Settings } from './myProfile.jsx'
import { FULL } from './fullIcons.jsx'

const Profile = part(() => import('./Profile.jsx'))
// not in the start (24 Dec 2026): each is fetched only where it is used
const MailView = part(() => import('./mail.jsx').then((m) => ({ default: m.MailView })))
const ProPanel = part(() => import('./pro.jsx').then((m) => ({ default: m.ProPanel })))
const WhatsNewHost = part(() => import('./whatsnew.jsx').then((m) => ({ default: m.WhatsNewHost })))
const GiftPro = part(() => import('./giftPro.jsx').then((m) => ({ default: m.GiftPro })))
const TasksPanel = part(() => import('./tasks.jsx').then((m) => ({ default: m.TasksPanel })))
const SettingsMenu = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsMenu })))
const SettingsPage = part(() => import('./SettingsPages.jsx').then((m) => ({ default: m.SettingsPage })))
// fetched quietly a moment after RoarMe opens, so opening Settings never waits on it (Alex, 21 Oct: the foot bar
// jumped to the top for a second while Settings loaded)
if (typeof window !== 'undefined') setTimeout(() => { import('./SettingsPages.jsx'); import('./Profile.jsx'); import('./meProPage.jsx') }, 2500)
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

const REQ_I = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.addPerson}</svg>
export default function Chat({ me, setMe, calls: callKit }) {
  const prefs = usePrefs()
  // RoarMe Pro (Alex, 22 Nov): only on the website on a computer for now; the button in the bar at the foot turns it on and off
  // no Pro button any more (Alex, 22 Nov): a group made a project lives in the gold PROJECTS folder and opens its
  // workspace wherever it is opened; every other chat stays the normal chat
  // PROjects is off unless turned on in Settings > PROjects (Alex, 22 Nov: "off for users; whoever wants turns it on")
  const [proSwitch, setProSwitch] = useState(proSwitchNow)
  useEffect(() => { proSwitchLoad(me.id).catch(() => {}); const f = (e) => { setProSwitch(!!e.detail); setTimeout(() => loadRoomsRef.current?.(), 400) }; window.addEventListener('roarme-pro-switch', f); return () => window.removeEventListener('roarme-pro-switch', f) }, [me.id])
  const conf = useAppConf() // Admin > Controls (appConf.js)
  const proOn = proOk() && proSwitch && featOn('projects')
  const callsTab = prefs.callsTab && featOn('calls')
  useDayCount(me.id)
  // RoarMail inside RoarMe (Alex, 24 Nov): a hidden switch only he sees (Settings > RoarMail), kept on the device; on, the gold ROARMAIL folder
  const [mailSwitch, setMailSwitch] = useState(mailSwitchNow)
  useEffect(() => { syncMailWatch() }, [])
  // words still waiting to leave go out as RoarMe opens; one that cannot is said wherever one is (sendQueue.js)
  useEffect(() => { startQueue(me.id); return onQueue((ev) => { if (ev.failed) window.dispatchEvent(new CustomEvent('roarme-notice', { detail: errText(ev.error) })) }) }, [me.id])
  useEffect(() => { const f = (e) => setMailSwitch(!!e.detail); window.addEventListener('roarme-mail-switch', f); return () => window.removeEventListener('roarme-mail-switch', f) }, [])
  const mailOn = mailHere() && mailSwitch && inThemeLab(me) // ROARMAIL only for the admin again (Alex, 26 Nov: "only me, the admin"; it was open to everyone on a phone from 25 Nov)
  const [newsDue, setNewsDue] = useState(false) // What's New is read a moment after the start, when it can no longer slow it
  useEffect(() => { const t = setTimeout(() => setNewsDue(true), 1500); return () => clearTimeout(t) }, [])
  useToy(prefs, me) // Claws, the torn paper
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
  const proFold = proOn && rooms.some((r) => r.project || proKit.list[r.room_id])
  const [people, setPeople] = useState(() => { const p = lsGet(`people-${me.id}`) || {}; Object.values(p).forEach((x) => x?.id && setNameColor(x.id, x.name_color)); return p }) // id -> profile
  useEffect(() => { if (Object.keys(people).length) lsSet(`people-${me.id}`, people, 1500) }, [people, me.id])
  const [blocks, setBlocks] = useState(() => new Set()) // the people I blocked
  const loadBlocks = useCallback(async () => {
    const { data } = await supabase.from('roar_blocks').select('blocked')
    setBlocks(new Set((data || []).map((b) => b.blocked)))
  }, [])
  useEffect(() => { loadBlocks() }, [loadBlocks])
  const unblock = async (id) => { await supabase.from('roar_blocks').delete().eq('blocked', id); loadBlocks(); toast('Unblocked') }
  const [activeId, setActiveId] = useState(() => POP_ROOM || linkRoom() || stayGet('chat', ''))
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
      copyDrawn(el, c)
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
  const tabsLens = useLens(`${tab}|${folder}|${prefs.folderTabs}|${prefs.theme}|${myFolders.length}|${!q.trim()}|${picking || tabsEdit}`) // Edit writes the bar's class again, which takes the lens off: put it back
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
  const footLens = useLens(`${tab}|${callsTab}|${prefs.footWords}|${tasksOn}|${picking}|${tasksOpen}|${inMail}|${mailStep}`) // the Settings page open on the right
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
  // the search as a page of its own once one goes in to write (Alex, 2 Jan 2027, listSearch.jsx); it stays as one comes back from a chat
  const [seek, setSeek] = useState(false)
  const [seekKind, setSeekKind] = useState('chats')
  const [sought, addSought, clearSought] = useRecentSearch()
  useEffect(() => { if (folder === 'mail') { setSearchOpen(false); setSeek(false); setQ('') } }, [folder]) // eslint-disable-line react-hooks/exhaustive-deps
  // the search pulled into sight goes away by itself after 3 s unless one has gone into it to write (Alex, 18 Dec 2026)
  useEffect(() => {
    if (!searchOpen || seek || q.trim()) return undefined
    const t = setTimeout(() => { if (document.activeElement !== searchRef.current) setSearchOpen(false) }, 3000)
    return () => clearTimeout(t)
  }, [searchOpen, seek, q])
  // One-Hand Mode (Alex, 27 Dec 2026): the list's head, with a search always in sight, and the folders stand over the bar at the foot
  const hand = useOneHand()
  const ohm = hand && !(mailOn && folder === 'mail' && tab === 'chats') ? hand : ''
  const ohmNow = useRef('')
  ohmNow.current = ohm
  const [ohmSlot, setOhmSlot] = useState(null) // where Settings puts its own search
  const listAtTop = (e) => (e.target.closest?.('.rooms')?.scrollTop || 0) <= 0
  const searchBusy = () => !!q.trim() || document.activeElement === searchRef.current
  const onListWheel = (e) => {
    if (e.deltaY < -4 && listAtTop(e) && !ohm) setSearchOpen(true)
    else if (e.deltaY > 4 && !searchBusy()) setSearchOpen(false)
  }
  // on a phone a swipe to the right on an open page (a chat, a Settings page, AllMedia, the RoarMe inbox…) goes back,
  // like Back at its top (Alex, 19 Oct): the page's own Back button is pressed, so it always goes where Back goes
  useEffect(() => {
    let s = null
    // only what moves sideways itself keeps the slide (a field, a slider, a row that scrolls sideways, a map); buttons, segments
    // and colour dots do not (Alex, 25 Nov, the third time: "swipe left and right does not work on all pages")
    const NO = 'input, textarea, select, [contenteditable="true"], canvas, .map, .leaflet-container, .viewer, .modal-back, .call, .menu, [data-tabs-swipe="mid"], .prw-phone, .chan-swipe, .music-main.seekable, .voice-wave.seekable, .scroll:not(.picking) [data-answer]'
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
  const pagePull = usePagePull() // a pull down to refresh on every other page (pagePull.jsx)
  const [note, setNote] = useState('')
  const noteTimer = useRef(0)
  // a notice says something was done (Copied, Muted, Pinned, Saved…): a soft tap with it (Alex, 30 Nov: haptics in many places)
  const toast = useCallback((s) => { if (s) haptic(6); setNote(s); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(''), 2200) }, [])
  // a notice from a page that has no toast of its own: window event roarme-notice { detail: words }
  useEffect(() => { const f = (e) => toast(e.detail); window.addEventListener('roarme-notice', f); return () => window.removeEventListener('roarme-notice', f) }, [toast])
  // a file dropped anywhere outside a chat is never opened by the browser itself (it played songs, showed PDFs)
  useEffect(() => {
    const stop = (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault() }
    window.addEventListener('dragover', stop); window.addEventListener('drop', stop)
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop) }
  }, [])
  // the official RoarMe account (Alex, 19 Oct; supabase/official.sql): a badge beside its name, and its chat from Settings
  const [officialIds, setOfficialIds] = useState([])
  useEffect(() => { supabase.from('roar_official').select('user_id').order('main', { ascending: false }).then(({ data }) => setOfficialIds((data || []).map((x) => x.user_id))) }, [])
  // RoarMe Pro (mePro.js): mine, and whose name is gold, a moment after the start
  const paws = usePaws()
  const mePro = useMePro()
  useEffect(() => { const t = setTimeout(() => loadMePro(me), 1200); return () => clearTimeout(t) }, [me.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const known = Object.keys(people).length
  useEffect(() => { const t = setTimeout(() => loadPaws([me.id, ...Object.keys(people)]), 2500); return () => clearTimeout(t) }, [me.id, known]) // eslint-disable-line react-hooks/exhaustive-deps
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
      // from roarme.app's Get Pro (26 Dec 2026)
      if (window.location.hash === '#pro') { history.replaceState(null, '', window.location.pathname); if (proShown(me)) { setTab('settings'); setSetPage('pro') } return }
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
  const seekOn = seek && tab === 'chats' && folder !== 'mail' && !picking && !tabsEdit
  const endSeek = () => { setQ(''); setSeek(false); setSearchOpen(false); setSeekKind('chats'); searchRef.current?.blur(); if (tab !== 'media') resetLib() }
  // a chat opened while the search is open is a recent search
  useEffect(() => { if (activeId && seekOn) addSought(activeId) }, [activeId]) // eslint-disable-line react-hooks/exhaustive-deps
  const [lib, resetLib] = useLibrary(tab === 'media' || (seekOn && seekKind !== 'chats'))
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
  const tabRef = useRef('')
  tabRef.current = tab
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs

  const loadPeople = useCallback(async (ids) => {
    const want = [...new Set(ids)].filter(Boolean)
    if (!want.length) return
    // a hundred at a time: the ids travel in the address, and past a few hundred it is too long and nobody comes back
    if (want.length > 100) { for (let i = 0; i < want.length; i += 100) await loadPeople(want.slice(i, i + 100)); return }
    const data = await peopleRows(want)
    if (data) {
      // someone who has not changed keeps the same object, and nobody changed means no re-render at all
      setPeople((p) => {
        const fresh = data.filter((x) => JSON.stringify(p[x.id]) !== JSON.stringify(x))
        return fresh.length ? { ...p, ...Object.fromEntries(fresh.map((x) => [x.id, x])) } : p
      })
    }
  }, [])

  // everyone known here is kept on the device, so what they changed while RoarMe was closed, asleep or off the line (a new
  // photo, a name) is read again as it opens, comes back in front, or gets its line back (Alex, 29 Dec 2026: "the others see
  // my previous photo"). The calls that come together make one
  const againT = useRef(0), againAt = useRef(0)
  const peopleAgain = useCallback((now) => {
    if (!now && Date.now() - againAt.current < 20000) return
    clearTimeout(againT.current)
    againT.current = setTimeout(() => { againAt.current = Date.now(); loadPeople(Object.keys(peopleRef.current || {})) }, 700)
  }, [loadPeople])
  useEffect(() => { peopleAgain(true); return () => clearTimeout(againT.current) }, [peopleAgain])

  // the roles of one's groups, for @mentions (src/roles.jsx)
  const [roles, setRoles] = useState([])
  const rolesRef = useRef([])
  rolesRef.current = roles
  const seenRooms = useRef(null)
  const [listed, setListed] = useState(false) // the same, for a guest (guest.jsx), whose list may be empty
  const freshRooms = useRef(false) // the list has come from the cloud once (the kept copy does not count)
  const savedAsked = useRef(false)
  const loadRoomsRef = useRef(null)
  const chatPrefsRef = useRef(null)
  const listAt = useRef(0) // when the list last came from the cloud
  const pausedRooms = useRef(new Set())
  const loadRooms = useCallback(async () => {
    // everything the list needs in one request (supabase/list-in-one.sql; it was seven, Alex 22 Dec 2026)
    const { data, error } = await supabase.rpc('roar_list')
    if (error || !data) return
    listAt.current = Date.now()
    chatPrefsRef.current?.()
    const list = data.rooms || []
    // projects whose admin has PROjects off are left out of the list by the server; their ids keep them quiet in here too
    pausedRooms.current = new Set(data.paused || [])
    // the pinned message of each chat, and the unread messages that mention one (the @ in the list)
    if (list.length) {
      const reqSet = new Set(data.requests || []) // chats someone I do not know opened with me, not accepted yet
      list.forEach((r) => { r.request = reqSet.has(r.room_id) })
      const seenSet = new Set(data.seen || []) // chats whose newest message someone else has read (the list's ticks)
      const pin = Object.fromEntries((data.pins || []).map((x) => [x.id, x]))
      const at = Object.fromEntries((data.mentions || []).map((x) => [x.room_id, x.n]))
      list.forEach((r) => { r.pinned_message_id = pin[r.room_id]?.pinned_message_id || null; r.auto_delete_hours = pin[r.room_id]?.auto_delete_hours || null; r.mentions = at[r.room_id] || 0; r.seen = seenSet.has(r.room_id) })
      setRoles(data.roles || [])
    }
    // a group no longer in the list was deleted, or I am out of it: its messages leave this device too
    const still = new Set([...list.map((r) => r.room_id), ...pausedRooms.current])
    ;(roomsRef.current || []).forEach((r) => { if (r.kind === 'group' && !still.has(r.room_id)) dropMsgs(r.room_id) })
    lsSet(`rooms-${me.id}`, list)
    // the newest chats' kept messages come into memory while nothing else runs, so each opens with them at once
    if (!freshRooms.current) setTimeout(() => warmMsgs(list.slice(0, 20).map((r) => r.room_id)).then(() => learnShapes(list.filter((r) => (r.kind === 'group' ? getPrefs().dlGroups !== false : getPrefs().dlPrivate !== false)).slice(0, 10).map((r) => r.room_id))), 1200)
    freshRooms.current = true
    if (me.guest) setListed(true)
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
    const cd = data.drafts || []
    if (cd.length) {
      setDraftsAll((d) => { const n = { ...d }; for (const x of cd) n[x.room_id] = n[x.room_id]?.trim() ? `${n[x.room_id]}\n\n${x.body}` : x.body; return n })
      for (const x of cd) window.dispatchEvent(new CustomEvent('roarme-cloud-draft', { detail: x }))
      supabase.from('roar_drafts').delete().in('room_id', cd.map((x) => x.room_id)).then(() => {})
    }
    // only people not known yet; the others come again with peopleAgain
    const known = peopleRef.current || {}
    loadPeople(list.flatMap((r) => r.members || []).filter((id) => !known[id]))
  }, [loadPeople, proKit.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  // a burst of messages reloads the list once; a message read in the open chat (the message, then one's own read mark,
  // then the server's echo of it) is one reload too, not two or three (Alex, 21 Oct: lighter)
  const reloadTimer = useRef(0)
  // and in a busy hour no more than once every 4 s: each message shows in the list by itself (inList), the reload only
  // confirms it. A reload already on its way is left to go, or chats that never pause would hold it back for ever
  const reloadSoon = useCallback(() => {
    if (reloadTimer.current) return
    reloadTimer.current = setTimeout(() => { reloadTimer.current = 0; loadRooms() }, Math.max(600, 4000 - (Date.now() - listAt.current)))
  }, [loadRooms])
  useEffect(() => () => { clearTimeout(reloadTimer.current); reloadTimer.current = 0 }, [loadRooms])
  // the open chat was read: its count goes at once
  const readHere = useCallback(() => {
    setRooms((list) => (list.some((x) => x.room_id === activeRef.current && x.unread) ? list.map((x) => (x.room_id === activeRef.current ? { ...x, unread: 0, mentions: 0 } : x)) : list))
    reloadSoon()
  }, [reloadSoon])
  // a new message goes into the list as it arrives: its chat first, its words, one more unread
  const inList = useCallback((m) => setRooms((list) => {
    const r = list.find((x) => x.room_id === m.room_id)
    if (!r || m.only_for && m.only_for !== me.id || r.last_message_at && new Date(m.created_at) <= new Date(r.last_message_at)) return list
    const seen = m.user_id === me.id || (activeRef.current === m.room_id && looking())
    const next = { ...r, last_message_at: m.created_at, last_body: m.body, last_kind: m.kind, last_user: m.user_id, last_deleted: false, seen: false, unread: seen ? 0 : Math.min(1000, (r.unread || 0) + 1) }
    return [next, ...list.filter((x) => x !== r)]
  }), [me.id])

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
  const peopleRef = callKit.people // the calls read it too (callHost.jsx)
  peopleRef.current = people
  // only while RoarMe is in front of you (shown and focused) do you count as here. It keeps no device quiet any more: they
  // all ring, always (Alex, 28 Dec 2026; supabase/push-always.sql)
  useEffect(() => {
    const beat = () => {
      const here = looking() && document.hasFocus()
      const now = Date.now()
      // a short window (35 s, a beat every 20 s): a phone that loses its network while RoarMe is open cannot say it left,
      // so the phone stays quiet only that long (Alex, 4 Dec: "off Wi-Fi, then on, no notification")
      const patch = here ? { last_seen: new Date(now).toISOString(), active_until: new Date(now + 35e3).toISOString() } : { active_until: new Date(now).toISOString() }
      supabase.from('roar_profiles').update(patch).eq('id', me.id).then(() => {})
    }
    beat()
    myDevice(me.id) // this device's keys for Encrypted Chat, made the first time
    const id = setInterval(() => { if (looking() && document.hasFocus()) beat() }, 20 * 1000)
    const offLook = onLook(beat) // back at the computer
    // who is online: every 90 s, for those whose dot is on screen (the newest chats, the open one; everyone while Contacts is
    // open). The rest every 15 minutes: a new name, photo or status comes by itself on the live line
    let round = 0
    const ppl = setInterval(() => {
      if (document.hidden) return
      round += 1
      const all = Object.keys(peopleRef.current)
      if (round % 10 === 0 || tabRef.current === 'contacts' || !lineUp()) { loadPeople(all); return }
      const near = new Set()
      roomsRef.current.slice(0, 40).forEach((x) => { if (x.kind === 'direct') (x.members || []).forEach((id) => near.add(id)) })
      ;(roomsRef.current.find((x) => x.room_id === activeRef.current)?.members || []).slice(0, 100).forEach((id) => near.add(id))
      loadPeople([...near])
    }, 90 * 1000)
    document.addEventListener('visibilitychange', beat)
    window.addEventListener('focus', beat)
    window.addEventListener('blur', beat)
    window.addEventListener('pagehide', beat)
    window.addEventListener('online', beat)
    return () => {
      clearInterval(id); clearInterval(ppl); offLook()
      // the passcode lock takes Chat away before it can say it left: said here, or the phone's notifications wait up to 35 s
      supabase.from('roar_profiles').update({ active_until: new Date().toISOString() }).eq('id', me.id).then(() => {})
      window.removeEventListener('online', beat)
      document.removeEventListener('visibilitychange', beat)
      window.removeEventListener('focus', beat)
      window.removeEventListener('blur', beat)
      window.removeEventListener('pagehide', beat)
    }
  }, [me.id, loadPeople])

  // each chat's own sound settings (Profile's Mute menu, supabase/mute-more.sql): Disable Sound, Customize
  // read with the list itself (loadRooms), not at each message that moves a chat up in it
  const chatPrefs = useRef({})
  chatPrefsRef.current = () => supabase.from('roar_members').select('room_id, silent, sound').eq('user_id', me.id).then(({ data }) => {
    if (data) chatPrefs.current = Object.fromEntries(data.map((x) => [x.room_id, { silent: !!x.silent, sound: x.sound || '' }]))
  })
  // a sound and a desktop notification when the window is not looking at that chat
  const notifyRef = useRef(null)
  notifyRef.current = (m, again) => {
    if (POP_ROOM) return // the Workspace's own window stays quiet: the main window tells
    if (pausedRooms.current.has(m.room_id)) return // a project whose admin turned PROjects off
    const room = roomsRef.current.find((r) => r.room_id === m.room_id)
    // a chat new to this list may be a request: the list is read again first, then it is told or not
    if (!room && !again) { setTimeout(() => notifyRef.current(m, true), 2500); return }
    if (room?.request) return
    const atMe = mentionsMe(m.body, me, rolesRef.current.filter((g) => g.room_id === m.room_id))
    // a muted chat stays quiet, unless the message mentions you (@you, @all, @here or a role of yours)
    if (room?.muted && !atMe) return
    // Do Not Disturb (Settings > Status, status.jsx): no sound and no banner while it is on
    if (me.presence === 'dnd') return
    const open = looking() && activeRef.current === m.room_id
    if (open && (!onPhone() || recNow.on)) return // on a phone the open chat rings too (28 Dec), never into a recording
    const own = chatPrefs.current[m.room_id]
    const loud = prefsRef.current.sound && !own?.silent && !m.file?.quiet
    if (loud) arrive(atMe || Number(m.file?.level) === 2 ? prefsRef.current.urgentSound || 'roar' : own?.sound || undefined) // a mention or an Urgent message takes its own sound (30 Nov), as in roar-push
    if (open || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const who = peopleRef.current[m.user_id]
    const title = room?.kind === 'group' ? `${room.title}` : nameOf(who)
    const body = !prefsRef.current.notifyPreview ? (atMe ? `${nameOf(who)} mentioned you` : 'New message') : (room?.kind === 'group' ? `${nameOf(who)}${atMe ? ' mentioned you' : ''}: ` : '') + (m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? 'File' : plainText(splitQuote(previewText(m.body, m.kind)).rest))
    try {
      const n = new Notification(title, { body: tr(body), icon: who?.avatar_url || './icon.svg', tag: `msg-${m.id}`, silent: !loud || canChime() }) // our sound or the computer's, never both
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
    if (!missed.length || newHere()) return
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
        const n = new Notification(title, { body, icon: icon || './icon.svg', tag: roomId || 'roarme-away', silent: !prefsRef.current.sound || canChime() })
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
  const toldFor = useRef(0)
  useEffect(() => {
    if (!rooms.length || !freshRooms.current) return
    if (!notedAt.current) { notedAt.current = Object.fromEntries(rooms.map((r) => [r.room_id, r.last_message_at || ''])); return }
    // the list as it came from the cloud, not one message put in it by hand (inList): that would use up the lost link
    // before the missed ones are here
    if (toldFor.current === listAt.current) return
    toldFor.current = listAt.current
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
    // the live line brings what changes, so the whole list is asked every 5 minutes; every 45 s only a light question (when
    // did anything last come: roar_pulse), and the list if the answer is news. With the line down, every 20 s as before
    const newest = () => roomsRef.current.reduce((a, r) => Math.max(a, +new Date(r.last_message_at || 0)), 0)
    let asked = Date.now()
    const id = setInterval(async () => {
      if (document.hidden) return
      const now = Date.now()
      if (!lineUp() || now - listAt.current > 300e3) { loadRooms(); return }
      if (now - asked < 44e3) return
      asked = now
      const { data } = await supabase.rpc('roar_pulse')
      if (data && (+new Date(data.at || 0) > newest() || data.n !== roomsRef.current.length)) loadRooms()
    }, 20000)
    // back in front after a while: at once
    const back = () => { if (!document.hidden && Date.now() - listAt.current > 10e3) loadRooms() }
    document.addEventListener('visibilitychange', back)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', back) }
  }, [loadRooms])
  useEffect(() => {
    let redo = 0
    // removeChannel tells the old link 'CLOSED' too: once this link is let go it asks for nothing, or every remake would
    // ask for the next one 3 s later, for ever (found 22 Dec 2026: 88% of all requests)
    let gone = false
    // one change, from either line (liveLine.js): the first to bring it is used
    const take = (ev, by) => {
        if (gone) return
        // with the new line up, the old one only stands guard over messages: the rest would be done twice, the second time late
        if (by === 'old' && ev.table !== 'roar_messages' && lineUp()) return
        if (ev.table === 'roar_members' || ev.table === 'roar_rooms' || ev.table === 'roar_roles') { reloadSoon(); return }
        // a new name, photo or status: read again a moment later, not by everyone in the same instant
        if (ev.table === 'roar_people') { const id = ev.new?.id; if (id && peopleRef.current[id]) setTimeout(() => { if (!gone) loadPeople([id]) }, 300 + Math.random() * 2700); return }
        // my own RoarMe Pro was given or taken back (roarme-pro-gift.sql)
        if (ev.table === 'roar_me_pro') { loadMePro(me); askPawsAgain([me.id]); return }
        // someone read up to here: the ticks, in the list and in the open chat
        if (ev.table === 'roar_reads' && ev.new?.user_id !== me.id) setRooms((list) => (list.some((x) => x.room_id === ev.new.room_id && !x.seen && new Date(ev.new.last_read_at) >= new Date(x.last_message_at)) ? list.map((x) => (x.room_id === ev.new.room_id ? { ...x, seen: true } : x)) : list))
        if (ev.table !== 'roar_messages') { listeners.current.forEach((fn) => fn(ev)); return }
        if (!firstOf(ev, by)) return
        listeners.current.forEach((fn) => fn(ev))
        const m = ev.new
        if (ev.eventType === 'INSERT' && m && !m.file?.imported) inList(m)
        reloadSoon()
        if (ev.eventType === 'UPDATE' && m) fixKept(m)
        if (ev.eventType === 'INSERT' && m && !m.file?.imported) {
          addKept(m)
          // its small picture comes now, so the chat opens with it in place (as Auto-Download allows)
          const g = roomsRef.current.find((r) => r.room_id === m.room_id)?.kind === 'group'
          if (m.file?.thumb && (g ? prefsRef.current.dlGroups !== false : prefsRef.current.dlPrivate !== false)) picShaped(thumbOf(m.file)).catch(() => {})
        }
        if (ev.eventType === 'INSERT' && m && m.user_id !== me.id && !m.file?.imported) { if (notedAt.current) notedAt.current[m.room_id] = m.created_at; notifyRef.current(m) }
    }
    // the new line: my own channel, where the database sends what is for me. Back after a drop, the list and the open chat
    // are read again at once, so what came meanwhile is there
    let up = 0, redoLine = 0, line = null
    const openLine = () => {
      line = joinLine(me.id, (ev) => take(ev, 'direct'), (on) => {
        if (on) { up += 1; peopleAgain(true); if (up > 1 || liveTry) { reloadSoon(); window.dispatchEvent(new Event('roarme-wake')) } return }
        clearTimeout(redoLine)
        redoLine = setTimeout(() => { if (gone) return; if (!up) up = 1; line.leave(); openLine() }, 3000 + Math.random() * 3000)
      })
    }
    openLine()
    // the old line, until the installed apps have the new one
    const old = (ev) => take(ev, 'old')
    const ch = supabase.channel(`roar-${me.id}-${liveTry}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages' }, old)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_members', filter: `user_id=eq.${me.id}` }, old)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_rooms' }, old)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_reactions' }, old)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_pins' }, old)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_roles' }, old)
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
    return () => { gone = true; clearTimeout(redo); clearTimeout(redoLine); line?.leave(); document.removeEventListener('visibilitychange', back); supabase.removeChannel(ch) }
  }, [me.id, reloadSoon, liveTry]) // eslint-disable-line react-hooks/exhaustive-deps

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
  // a request (someone I do not know wrote first, 22 Dec 2026) stands apart until I accept it: no folder, no count, no sound
  const inSight = rooms.filter((r) => (isSavedRoom(r, me.id) ? prefs.savedChat : (!hidden[r.room_id] || r.last_message_at > hidden[r.room_id])))
  const visible = inSight.filter((r) => !r.request)
  const requests = inSight.filter((r) => r.request && !blocks.has((r.members || []).find((id) => id !== me.id)))
  const [reqOpen, setReqOpen] = useState(false)
  const answerRequest = async (r, ok) => {
    const other = (r.members || []).find((id) => id !== me.id)
    if (ok) {
      const { error } = await supabase.rpc('roar_accept_request', { r: r.room_id })
      if (error) { toast(errText(error)); return }
      loadRooms(); return
    }
    if (!(await sure(`Block ${titleOf(r)}? They will not be able to message or call you, or add you to groups.`))) return
    const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: other })
    if (error) { toast(errText(error)); return }
    loadBlocks(); setActiveId(''); toast(`${titleOf(r)} blocked`)
  }
  const unreadAll = visible.filter((r) => !r.archived && !r.muted && !(proOn && isDelivered(proKit.list[r.room_id]))).reduce((a, r) => a + (r.unread || 0), 0)
  useEffect(() => {
    document.title = unreadAll ? `(${unreadAll}) RoarMe` : 'RoarMe'
    window.roarDesktop?.setBadge(prefs.badge === false ? 0 : unreadAll) // the count on the app's icon (Mac/Windows app)
    setBadge(prefs.badge === false ? 0 : unreadAll) // and on the Home Screen icon of a phone
  }, [unreadAll, prefs.badge])
  // fewer unread here, on a computer: the iPhone's number too
  const unreadWas = useRef(0)
  useEffect(() => { if (unreadAll < unreadWas.current && !POP_ROOM) tellSeen(); unreadWas.current = unreadAll }, [unreadAll])
  // a sound picked on another device reaches this one's notifications as it comes (prefSync.js), not at the next start
  const soundsNow = [prefs.sound, prefs.soundKind, prefs.urgentSound, prefs.badge].join()
  const soundsWas = useRef(soundsNow)
  useEffect(() => { if (soundsWas.current !== soundsNow) { soundsWas.current = soundsNow; syncPushSound() } }, [soundsNow])
  // notifications with RoarMe closed: the server keeps knowing this phone; a tapped notification opens its chat
  useEffect(() => { pushSync(prefs.notifyPreview) }, [prefs.notifyPreview])
  useEffect(() => {
    const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null
    if (!sw) return undefined
    const on = (e) => {
      // public/sw.js asks: does this page tell of messages itself?
      if (e.data?.roarAsk !== undefined) { e.ports[0]?.postMessage(!POP_ROOM && lineUp() && (!onPhone() || document.hasFocus()) && (!e.data.roarAsk || e.data.roarAsk === me.id)); return }
      if (e.data?.roarOpen) { if (openMailNote(e.data.roarOpen, e.data.to)) return; if (openForAccount(e.data.to, e.data.roarOpen, me.id)) return; setTab('chats'); setActiveId(e.data.roarOpen) } }
    sw.addEventListener('message', on)
    return () => sw.removeEventListener('message', on)
  }, [])
  useEffect(() => onNotificationTap((room, to) => { if (openMailNote(room, to)) return; if (openForAccount(to, room, me.id)) return; setTab('chats'); setActiveId(room); loadRooms(); setTimeout(() => window.dispatchEvent(new Event('roarme-wake')), 60) }), [loadRooms])
  // the list too, when the app comes back from the background
  useEffect(() => {
    let last = 0
    const back = () => { if (document.hidden || Date.now() - last < 1500) return; last = Date.now(); loadRooms(); peopleAgain() }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [loadRooms, peopleAgain])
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
      if (t.dataset.tab !== folder) { menuTap(); setFolder(t.dataset.tab) }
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
    if (f === 'projects') return r.kind === 'group' && (!!r.project || !!proKit.list[r.room_id])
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
    if (proOn && proKit.unsure(r)) return false // its stage is on its way: not shown in one place and then moved to another
    // a delivered project lives only in PROjects > Archived Projects (Alex, 26 Nov: "nowhere else"); search still finds it
    if (proOn && f !== 'projects' && isDelivered(proKit.list[r.room_id])) return false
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
  }, [visible, folder, q, titleOf, myFolders, pins, proKit.list, proKit.unsure, proOn, prefs.folderExtra, marked, prefs.folderAlone, prefs.folderOrder, hiddenF.join()]) // eslint-disable-line react-hooks/exhaustive-deps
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
      arrowOpen.at = Date.now()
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
    // the page that slid in is already whole: its unread numbers do not pop in again as it lands
    // (.slid-in has that first pop already over; taken off later it does not play again, and a new number still pops)
    const page = swipedTo === folder && t?.querySelector('.rooms:not(.rooms-ghost)')
    if (!page) return undefined
    page.classList.add('slid-in')
    const off = setTimeout(() => page.classList.remove('slid-in'), 700)
    return () => clearTimeout(off)
  }, [folder]) // eslint-disable-line react-hooks/exhaustive-deps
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
      if (e.touches.length !== 1 || n.seekOn) { g = null; return } // the search's page only scrolls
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
          if (id) { menuTap(); setSwipedTo(id); setFolder(id) } else n.goStop(dir)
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
          if (pulled >= PULL_OPEN) { if (pagerNow.current.folder === 'mail') { setPull(2); setTimeout(() => window.location.reload(), 150) } else if (!ohmNow.current) setSearchOpen(true) }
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
      menuTap() // a tap as the folder changes (Alex, 19 Dec; RoarTransfer's since 2 Jan 2027)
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
        if (!(await sure(await leaveWords(r, titleOf(r), me.id, `Delete ${titleOf(r)} and leave the group?`)))) return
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
    const stops = ['contacts', ...(callsTab ? ['calls'] : []), 'chats', ...(mailOn ? ['mail'] : []), ...(tasksOn ? ['tasks'] : []), 'settings']
    const cur = tasksOpen ? 'tasks' : tab === 'media' ? 'settings' : tab === 'chats' && folder === 'mail' && mailOn ? 'mail' : tab
    // Calls' All | Missed come before the pages beside it (Alex, 27 Nov): a slide goes All > Missed > Messages and back
    if (cur === 'calls' && !tasksOpen) {
      if (dir > 0 && callsFilter === 'all') { haptic(8); setCallsFilter('missed'); return }
      if (dir < 0 && callsFilter === 'missed') { haptic(8); setCallsFilter('all'); return }
    }
    const next = stops[stops.indexOf(cur) + dir]
    if (!next) return
    menuTap()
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
  pagerNow.current = { seekOn, allFolders, folder, mailStep, busy: picking || tabsEdit || !!q.trim(), picking, searchOpen: searchOpen || !!q.trim(), searchBusy, pull, goStop } // what the drags on the list read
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
  // they live in callHost.jsx, so the passcode lock does not take them; this lends it the chats, the people and the notes
  const { startCall } = callKit
  callKit.rooms.current = rooms
  useEffect(() => { const mine = { loadPeople, toast }; callKit.chat.current = mine; return () => { if (callKit.chat.current === mine) callKit.chat.current = null } }, [callKit, loadPeople, toast])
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
      copyDrawn(page, ghost)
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
      drafts[r.room_id], cleared[r.room_id], people[r.last_user] ? nameOf(people[r.last_user]) : '', officialIds.includes(other?.id), paws.includes(other?.id),
      marked.includes(r.room_id), pins.includes(r.room_id), tagsOf(r).join('\n'), typingIn[r.room_id] || '', proOn, proKit.list[r.room_id]]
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
    // ghost: the same row on the page that slides in beside the list, which no finger or key reaches
    return (
      <button key={r.room_id} type="button" data-rid={ghost ? undefined : r.room_id} tabIndex={ghost ? -1 : undefined} className={`room${r.room_id === activeId && !picking ? ' on' : ''}${isPicked ? ' picked' : ''}${roomMenu?.r.room_id === r.room_id ? ' menu-on' : ''}`} onClick={() => { if (pressed.current) { pressed.current = false; return } if (Date.now() - rowSkip.current < 450) return; if (Date.now() - closedAt.current < 500) return; if (picking) setPicked((l) => (isPicked ? l.filter((x) => x !== r.room_id) : [...l, r.room_id])); else setActiveId(r.room_id) }} onContextMenu={(e) => !picking && openRoomMenu(e, r)}
        onTouchStart={(e) => { if (picking) { pressed.current = false; return } pressStart(e, r) }} onTouchMove={pressMove} onTouchEnd={pressEnd} onTouchCancel={pressEnd}>
        {picking && <span className={`tick${isPicked ? ' on' : ''}`} />}
        {r.kind === 'group' && proOn && proKit.list[r.room_id] ? <ProjectFolder src={r.avatar_url} name={titleOf(r)} size={prefs.listPreview ? 54 : 48} />
          : <Avatar src={r.kind === 'group' ? r.avatar_url : other?.avatar_url} name={titleOf(r)} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} online={dotOf(other)} size={prefs.listPreview ? 54 : 48} />}
        <span className="room-main">
          <span className="room-top"><strong>{goldName(r.kind === 'direct' && paws.includes(otherOf(r)?.id), titleOf(r))}{r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL}</strong>{prefs.listPreview && r.last_message_at && <small data-raw="">{listTime(r.last_message_at)}</small>}</span>
          <span className="room-bottom"><span className="room-prev">{proOn && proKit.list[r.room_id] && <ProChip p={proKit.list[r.room_id]} />}{preview(r)}</span>{r.muted && <span className="room-muted" title="Muted">{I.bell}</span>}{r.mentions > 0 && <span className="badge at" title="You were mentioned">@</span>}{r.unread > 0 ? <span key={r.unread} className={`badge${r.muted ? ' quiet' : ''}${prefs.peekBadge ? ' peekable' : ''}`} onClick={prefs.peekBadge ? (e) => { e.stopPropagation(); setPeek(r) } : undefined} title={prefs.peekBadge ? 'Preview' : undefined}>{r.unread}</span> : marked.includes(r.room_id) ? <span className={`badge dot${r.muted ? ' quiet' : ''}`} /> : pins.includes(r.room_id) ? <span className="room-pin" title="Pinned">{I.pin}</span> : null}{r.last_user === me.id && !r.last_deleted && !(r.unread > 0) && !marked.includes(r.room_id) && !isSavedRoom(r, me.id) && <i className={`ticks list-ticks${r.seen ? ' seen' : ''}`} title={r.seen ? 'Seen' : 'Sent'}>{r.seen ? I.ticks : I.tick1}</i>}</span>
          {prefs.folderTags && tagsOf(r).length > 0 && <span className="room-tags">{tagsOf(r).map((t) => <span key={t}>{t}</span>)}</span>}
        </span>
      </button>
    )
  }

  const hitRows = (
                <>
                  <div className="hits-head">Messages</div>
                  {hits.map((h) => {
                    const r = rooms.find((x) => x.room_id === h.room_id)
                    if (!r) return null
                    return (
                      <button key={h.id} type="button" className="room hit" onClick={() => { setActiveId(h.room_id); setJump(h.id) }}>
                        <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />
                        <span className="room-main">
                          <span className="room-top"><strong>{goldName(r.kind === 'direct' && paws.includes(otherOf(r)?.id), titleOf(r))}{r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL}</strong><small>{listTime(h.created_at)}</small></span>
                          <span className="room-bottom"><span className="room-prev">{h.user_id === me.id ? 'You: ' : r.kind === 'group' ? `${nameOf(people[h.user_id]).split(' ')[0]}: ` : ''}{mark(h.body)}</span></span>
                        </span>
                      </button>
                    )
                  })}
                </>
              )
  /* What a folder's page holds, the same for the page one is on and for the one that slides in beside it (ghost), so
     nothing changes as it lands (Alex, 2 Jan 2027: a slide to PROjects showed every project, then Archived Projects).
     The sliding one is only as long as the screen; ROARMAIL is never opened twice. */
  const folderPage = (fid, list, ghost = false) => {
    const most = ghost ? Math.ceil(window.innerHeight / 50) : Infinity
    // delivered projects fold away at the foot of PROjects (Alex, 22 Nov, "B"); kept open or shut on the device
    const split = fid === 'projects' && !q.trim()
    const rows = split ? list.filter((r) => !isDelivered(proKit.list[r.room_id])) : list
    const done = split ? list.filter((r) => isDelivered(proKit.list[r.room_id])) : []
    return (
      <>
        {fid !== 'mail' && rooms.length > 0 && !list.length && !(hits.length && !ghost) && (!q.trim() && myFolders.some((f) => f.id === fid)
          // an empty folder of one's own (Alex, 24 Nov, C of https://claude.ai/artifact/GAKLEmbkT2TYJx7eEF8nFP)
          ? <div className="fold-empty">
              <p>This folder is empty.</p>
              <div className="fold-empty-acts">
                <button type="button" className="pill-btn fe-add" onClick={() => editFolder(fid, [], true)}>{I.plus}<span>Add Chats</span></button>
              </div>
            </div>
          : <p className="muted rooms-none">{q.trim() ? 'Nothing found.' : proOn && visible.some(proKit.unsure) ? 'Loading…' : fid === 'archived' ? 'Nothing here in Archived.' : 'Nothing here.'}</p>)}
        {fid === 'all' && !q.trim() && requests.length > 0 && (
          <>
            <button type="button" className={`proj-arch req-row${reqOpen ? ' open' : ''}`} onClick={() => setReqOpen((v) => !v)} aria-expanded={reqOpen}>
              <i className="proj-arch-ico">{REQ_I}</i><span>Message Requests</span><small>{requests.length}</small><i className="proj-arch-chev">{I.right}</i>
            </button>
            {reqOpen && <div className="req-list">{requests.map((r) => roomRow(r, ghost))}</div>}
          </>
        )}
        {rows.slice(0, most).map((r) => roomRow(r, ghost))}
        {done.length > 0 && rows.length < most && (
          <>
            <button type="button" className={`proj-arch pja${archOpen ? ' open' : ''}`} onClick={() => setArchOpen((v) => { try { localStorage.setItem('roarme-proj-arch', v ? '0' : '1') } catch { /* private */ } return !v })} aria-expanded={archOpen}>
              <ShutFolder /><span className="pja-t"><b>Archived Projects</b><small>{`${done.length} delivered`}</small></span><i className="proj-arch-chev">{I.right}</i>
            </button>
            {archOpen && <div className="proj-arch-list">{done.slice(0, most).map((r) => roomRow(r, ghost))}</div>}
          </>
        )}
      </>
    )
  }

  // the open chat is drawn again only when something it is given has changed: its hands below stay the same from one
  // redraw of the app to the next (they always do what the app means now), and its roles are the same list while
  // they are the same roles (Alex, 21 Oct: RoarMe lighter; a toast or a chat elsewhere no longer redraws the open one)
  const roomHands = useRef({})
  roomHands.current = {
    onInfo: () => setModal('info'), onBack: () => setActiveId(''), onAct: (what, arg) => roomAct(what, arg, active),
    onNewGroup: (p) => { setGroupWith(p); setModal('newgroup') }, onTasks: () => showTasks(true),
    onUnblock: () => unblock(otherOf(active)?.id), onAnswer: (ok) => answerRequest(active, ok), onCall: (v) => callRoom(active, v),
  }
  const hands = useMemo(() => Object.fromEntries(Object.keys(roomHands.current).map((k) => [k, (...a) => roomHands.current[k](...a)])), [])
  const activeRoles = useRef([])
  const nowRoles = roles.filter((g) => g.room_id === active?.room_id)
  if (JSON.stringify(nowRoles) !== JSON.stringify(activeRoles.current)) activeRoles.current = nowRoles

  return (
    <div className={`app${intro ? ' intro' : ''}${tasksOpen ? ' tasks-open' : ''}`} style={{ '--side-w': `${sideW}px` }}>
      <span className="side-grip" onPointerDown={drag} onDoubleClick={() => { setSideW(370); try { localStorage.setItem('roarme-side', '370') } catch { /* private window */ } }} title="Drag to widen, double-click to reset" />
      <aside className={`side${seekOn ? ' lsr' : ''}${ohm ? ' ohm' : ''}${mailOn && folder === 'mail' ? ' mail-env' : ''}${mailSlide ? ` mail-${mailSlide}` : ''}`}>
        <div className="side-col" {...onStopTouch}>
        {ohm && <div className="ohm-top"><Wordmark b="ME" /></div>}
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
          ) : ohm && !tabsEdit && (tab === 'chats' || tab === 'contacts') ? (
            <label className="search ohm-find">{I.search}<input ref={tab === 'chats' ? searchRef : undefined} onFocus={() => { if (tab === 'chats') setSeek(true) }} value={tab === 'chats' ? q : cq} onChange={(e) => (tab === 'chats' ? setQ : setCq)(e.target.value)} placeholder="Search" enterKeyHint="search" autoCorrect="off" autoComplete="off" spellCheck={false}
              onKeyDown={(e) => { if (e.key === 'Escape') { if (tab === 'chats') endSeek(); else { setCq(''); e.currentTarget.blur() } } }} />{!seekOn && (tab === 'chats' ? q : cq) && <button type="button" className="set-search-x" onClick={() => (tab === 'chats' ? setQ : setCq)('')} aria-label="Clear">{svg(<path d="M7 7l10 10M17 7L7 17" />, 14)}</button>}</label>
          ) : ohm && tab === 'settings' ? <span className="ohm-slot" ref={setOhmSlot} />
          : <Wordmark b={mailOn && tab === 'chats' && folder === 'mail' ? 'MAIL' : 'ME'} />}</span>
          {picking ? (
            <button type="button" className="pill-btn" onClick={() => setPicked(picked.length === shown.length && shown.length ? [] : shown.map((r) => r.room_id))}>{picked.length === shown.length && shown.length ? 'None' : 'All'}</button>
          ) : ohm && seekOn ? <SearchX q={q} onClear={() => { setQ(''); searchRef.current?.focus() }} onClose={endSeek} /> : (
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
            {!ohm && <div className={`search-wrap${(searchOpen || q.trim()) && !(mailOn && folder === 'mail') ? ' open' : ''}`}><div>
              <label className="search">{I.search}<input ref={searchRef} value={q} onFocus={() => { setSearchOpen(true); setSeek(true) }} enterKeyHint="search" autoCorrect="off" autoComplete="off" spellCheck={false} onChange={(e) => setQ(e.target.value)} placeholder="Search" tabIndex={searchOpen ? 0 : -1}
                onBlur={() => { if (!q.trim() && !seek) setTimeout(() => setSearchOpen(false), 1200) }}
                onKeyDown={(e) => { if (e.key === 'Escape') endSeek() }} /></label>
              {seekOn && <SearchX q={q} onClear={() => { setQ(''); searchRef.current?.focus() }} onClose={endSeek} />}
            </div></div>}
            {seekOn && <ListSearch q={q} kind={seekKind} setKind={setSeekKind} recent={sought.map((id) => visible.find((r) => r.room_id === id)).filter(Boolean)} onClear={clearSought}
              face={(r) => <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} size={49} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />}
              subOf={(r) => (r.kind === 'group' ? `${(r.members || []).length} members` : isSavedRoom(r, me.id) || !otherOf(r) ? '' : lastSeenText(otherOf(r)))} titleOf={titleOf} openRoom={openRoom}
              chats={q.trim() ? shown.map((r) => roomRow(r)) : []} hits={hits.length > 0 && hitRows} lib={lib} people={people} me={me} rooms={visible} onChat={(a, b) => { setActiveId(a); setJump(b) }} onAgain={(id) => { if (id && id === activeId) addSought(id) }} />}
            <div className={`rooms-area${tabsDown && !q.trim() ? ' bottom' : ''}`} onWheel={onListWheel}>
            {!q.trim() && !(mailOn && folder === 'mail') && (
              <div className={`wheel-box${wheeling ? ' on' : ''}${uCount > 0 ? ' u-has' : ''}${folder === 'all' ? ' u-all' : ''}${uShown ? ' u-open' : ''}`}
                onTouchStart={(e) => { const t = e.touches[0]; uTouch.current = e.touches.length === 1 && !editTabs ? { x: t.clientX, y: t.clientY, sl: tabsLens.current?.scrollLeft || 0 } : null }}
                onTouchEnd={(e) => { const u = uTouch.current; uTouch.current = null; if (!u) return; const t = e.changedTouches[0], dx = t.clientX - u.x, dy = t.clientY - u.y; if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return; if (dx > 0 && u.sl <= 2 && uCount > 0 && !uShown) { haptic(8); setUOpen(true) } else if (dx < 0 && uShown && u.x < 140) { setUOpen(false); if (folder === 'unread') setFolder('all') } }}>
              {!wheeling && <button ref={uPop} type="button" className={`round u-pop${folder === 'unread' ? ' u-on' : ''}`} aria-label={uCount > 0 ? `Unread, ${uCount}` : 'Unread'} title="Unread" tabIndex={uShown ? 0 : -1}
                onClick={() => { if (!uShown) { setUOpen(true); return } menuTap(); setFolder(folder === 'unread' ? 'all' : 'unread') }}><i className="u-son" aria-hidden="true" /><i className="u-son" aria-hidden="true" />{uCount > 0 ? <b key={uCount}>{uCount > 99 ? '99+' : uCount}</b> : <i className="u-core" aria-hidden="true" />}</button>}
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
              {folder === 'mail' && <Suspense fallback={null}><MailView me={me} people={people} book={book} /></Suspense>}
              {!seekOn && folderPage(folder, shown)}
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
              {!seekOn && hits.length > 0 && hitRows}
            </div>
            {pageDrag && (
              <div className={`rooms rooms-ghost ${pageDrag.dir > 0 ? 'next' : 'prev'}${prefs.listPreview ? '' : ' no-prev'}`} aria-hidden="true">
                {folderPage(pageDrag.id, listFor(pageDrag.id), true)}
              </div>
            )}
            </div>
            </div>
            </div>
          </>
        )}
        {tab === 'contacts' && (
          <div className="side-scroll contacts" {...contactsTouch} onTouchCancel={contactsTouch.onTouchEnd}>
            {(!ohm || cPull > 0) && <div className={`contacts-top${ohm ? ' ohm-pull' : ''}`}>
              {!ohm && <label className="search">{I.search}<input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Search" /></label>}
              {cPull > 0 && <div className={`ptr ptr-under${cPull >= 1 ? ' ready' : ''}${cPull === 2 ? ' spin' : ''}`} style={{ '--p': Math.min(cPull, 1) }} aria-hidden="true">{svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, 20)}</div>}
            </div>}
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
                    ? drawOurs([x.e && (x.e.job_title || x.e.company) ? [x.e.job_title, x.e.company].filter(Boolean).join(' · ') : (x.p.username ? `@${x.p.username}` : ''), statusOf(x.p) || lastSeenText(x.p)].filter(Boolean).join(' · '))
                    : [x.e.job_title, x.e.company].filter(Boolean).join(' · ') || x.e.phones?.[0]?.value || x.e.emails?.[0]?.value || ''}</span></span>
                </span>
                {cHold?.key === x.key && (() => {
                  const go = (fn) => (e) => { e.stopPropagation(); if (Date.now() - cHold.at < 450) return; setCHold(null); fn() }
                  const tel = x.e?.phones?.[0]?.value
                  return (
                    <div className={`call-cap hold${cHold.out ? ' out' : ''}`} onClick={(e) => e.stopPropagation()}>
                      {x.p ? <>
                        {featOn('calls') && <button type="button" className="round" aria-label="Voice Call" title="Voice Call" onClick={go(() => startCall(x.p, directWith(x.p), false))}>{I.phone}</button>}
                        {featOn('calls') && <button type="button" className="round" aria-label="Video Call" title="Video Call" onClick={go(() => startCall(x.p, directWith(x.p), true))}>{I.video}</button>}
                        <button type="button" className="round" aria-label="Message" title="Message" onClick={go(() => chatWith(x.p))}>{I.chats}</button>
                      </> : tel ? <button type="button" className="round" aria-label="Phone Call" title="Phone Call" onClick={go(() => { location.href = `tel:${tel.replace(/[^\d+]/g, '')}` })}>{I.phone}</button> : null}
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
        {tab === 'calls' && callsTab && (
          <>
          <div className="side-scroll calls">
            <RecentCalls me={me} people={people} loadPeople={loadPeople} toast={toast} filter={callsFilter} editing={callsEdit} clearTick={callsClear} onCall={(p, roomId, video) => startCall(p, roomId || directWith(p), video)} onInfo={infoFromCalls}
              empty={<div className="calls-empty"><span className="side-panel-ico">{I.calls}</span><b>No calls yet</b><p>Call someone with + at the top, or from the phone and camera buttons in a chat.</p></div>} />
          </div>
          </>
        )}
        {tab === 'settings' && <Suspense fallback={<div className="side-scroll" />}><SettingsMenu findAt={ohm ? ohmSlot : null} me={me} setMe={setMe} page={setPage || 'general'} onPage={setSetPage} onRoarMe={officialIds.length && !officialIds.includes(me.id) && !isAdmin ? openRoarMe : null}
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
            {callsTab && <button type="button" className={`foot-calls${tab === 'calls' && !tasksOpen ? ' on' : ''}`} onClick={() => setTab('calls')}>{FOOT_I.calls}<span>Calls</span></button>}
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
          {roomForAccount() && <><hr /><button type="button" role="menuitem" onClick={() => { setAccMenu(null); addAccount() }}>{I.plus}<span>Add Account</span></button></>}
        </div>
      </>, document.body)}
      {pagePull}
      <main className="main">
        <NowPlaying onOpen={(id) => { setTab('chats'); setActiveId(id) }} />
        {tab === 'settings' ? (
          <Suspense fallback={<div className="set-body" />}><SettingsPage page={setPage || 'general'} chosen={!!setPage} onPage={setSetPage} onBack={() => setSetPage('')} onFolderDone={doneFolder} toast={toast} me={me} setMe={setMe} onMedia={() => setTab('media')}
            profile={<Settings me={me} setMe={setMe} inline />} folders={allFolders} onFolders={(m) => (m === 'newfolder' ? editFolder('new') : m.startsWith('folder:') ? editFolder(m.slice(7)) : m.startsWith('delete:') ? deleteFolder(allFolders.find((f) => f.id === m.slice(7))) : openFolders())}
            folderKit={{ folders: myFolders, setFolders: setMyFolders, rooms: visible, titleOf, seed: folderSeed, pickNow: folderPick, face: (r, size = 36) => <Avatar src={r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url} name={titleOf(r)} size={size} group={r.kind === 'group'} saved={isSavedRoom(r, me.id)} />, onDeleted: (id) => { if (folder === id) setFolder('all') } }}
            onFolderMenu={(f, e) => setFolderMenu({ f, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 160) })} /></Suspense>
        ) : tab === 'media' ? (
          <BlurZone><Library data={lib} room={libRoom} people={people} me={me} rooms={visible} titleOf={titleOf} onChat={libChat} onBack={() => setTab('settings')} toast={toast} /></BlurZone>
        ) : active ? (<div className={proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) ? 'prw big' : 'prw-off'}>
          <BlurZone key={`blur-${active.room_id}`} room={active.room_id}><Room key={active.room_id} room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} official={active.kind === 'direct' && officialIds.includes(otherOf(active)?.id)} paws={paws} listen={listen} onRead={readHere} onInfo={hands.onInfo} onBack={hands.onBack}
            rooms={rooms} titleOf={titleOf} toast={toast} jump={jump} onJumped={clearJump} prefs={prefs} clearedAt={cleared[active.room_id]} roles={activeRoles.current}
            onAct={hands.onAct} onNewGroup={hands.onNewGroup} onTasks={tasksOn ? hands.onTasks : null} tasksCount={tasksKit.count}
            blocked={active.kind === 'direct' && blocks.has(otherOf(active)?.id)} onUnblock={hands.onUnblock} onAnswer={hands.onAnswer} onCall={hands.onCall} assetsAside={proOn && !!proKit.map[active.room_id] && (active.role === 'admin' || (Array.isArray(active.channels) ? active.channels : ['prod']).includes('pre'))} wsOpen={wsShown(active.room_id) || poppedWs.includes(active.room_id)} payOn={proOn && active.kind === 'group' && !!proKit.map[active.room_id]} proArtist={proOn ? String((proKit.map[active.room_id]?.fields || []).find((f) => f.k === 'Title')?.v || '').trim() : ''} /></BlurZone>
          {proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) && <Suspense fallback={null}><ProPanel key={`pro-${active.room_id}`} profile={active.kind === 'direct' ? (
            <Suspense fallback={null}><BlurZone room={active.room_id}><Profile inline room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} rooms={rooms} titleOf={titleOf} toast={toast}
              onClose={() => {}} onMessage={() => {}} onOpenRoom={(id) => setActiveId(id)} onChanged={loadRooms} onLeft={() => { setActiveId(''); loadRooms() }} loadPeople={loadPeople}
              blocked={blocks.has(otherOf(active)?.id)} onBlocks={loadBlocks} onCall={(v) => callRoom(active, v)} /></BlurZone></Suspense>
          ) : null} room={active} other={otherOf(active)} project={proKit.map[active.room_id]} kit={proKit} rooms={rooms} titleOf={titleOf} toast={toast}
            onJump={(id) => libChat(active.room_id, id)} onOpenRoom={(id) => { setTab('chats'); setActiveId(id) }} me={me} people={people} title={titleOf(active)} onChanged={loadRooms} /></Suspense>}
        </div>) : (
          <div className="pick">
            <span className="pick-mark"><Wordmark by /></span>
          </div>
        )}
      </main>

      <ReportHost me={me} people={people} blocks={[...blocks]} onBlocks={loadBlocks} toast={toast} />
      {!POP_ROOM && !me.guest && !newHere() && newsDue && <Suspense fallback={null}><WhatsNewHost /></Suspense>}
      {!POP_ROOM && mePro?.gift && proShown(me) && <Suspense fallback={null}><GiftPro me={me} until={mePro.until} /></Suspense>}
      {!POP_ROOM && <LinkHost me={me} setMe={setMe} rooms={rooms} titleOf={titleOf} listed={listed} activeId={activeId} loadRooms={loadRooms} loadPeople={loadPeople} openRoom={openRoom} toast={toast} />}
      <PlayerSheet onOpen={(id) => window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id }))} onShare={(file, roomId) => setSongShare({ file, roomId })} />
      {callAdd && <AddToCall me={me} rooms={rooms.filter((r) => r.kind === 'direct' && !isSavedRoom(r, me.id) && !(r.members || []).includes(callAdd.peer))} titleOf={titleOf} otherOf={otherOf} peer={callAdd.peer} video={callAdd.video} toast={toast} onClose={() => setCallAdd(null)} />}
      {songShare && <ShareSong file={songShare.file} srcRoom={songShare.roomId} pre={songShare.pre} me={me} rooms={rooms} titleOf={titleOf} toast={toast} onClose={() => setSongShare(null)}
        onNewGroup={() => { songHold.current = songShare; setSongShare(null); player.close(); setGroupWith(null); setModal('newgroup') }}
        onShowChat={songShare.roomId ? () => { const id = songShare.roomId; setSongShare(null); player.close(); window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id })) } : null} />}
      <ReminderCards me={me} rooms={rooms} titleOf={titleOf} onOpen={libChat}
        onDue={(r, m) => {
          if (POP_ROOM) return
          if (prefsRef.current.sound) arrive()
          if (!document.hidden || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
          const room = rooms.find((x) => x.room_id === r.room_id)
          try {
            const n = new Notification(tr('Reminder'), { body: `${room ? `${titleOf(room)}: ` : ''}${reminderText(m)}`, icon: './icon.svg', tag: `reminder-${r.id}`, silent: !prefsRef.current.sound || canChime() })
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
      {modal === 'newgroup' && <NewGroup me={me} people={calls} start={groupWith} onClose={() => { setModal(''); setGroupWith(null); if (songHold.current) { setSongShare(songHold.current); songHold.current = null } if (contactHold.current) { setContactShare(contactHold.current); contactHold.current = null } }} onOpen={(id, link) => { setGroupWith(null); if (link) setTimeout(() => openLinkWin(id), 700); const h = songHold.current; songHold.current = null; const c = contactHold.current; contactHold.current = null; if (h) { setModal(''); loadRooms(); setSongShare({ ...h, pre: [id] }) } else if (c) { setModal(''); loadRooms(); setContactShare({ ...c, pre: [id] }) } else openRoom(id) }} />}
      {modal === 'info' && active && <Suspense fallback={null}><BlurZone room={active.room_id}><Profile room={active} me={me} people={people} title={titleOf(active)} other={otherOf(active)} rooms={rooms} titleOf={titleOf} toast={toast}
        onClose={() => { setModal(''); if (infoBack.current) { infoBack.current = false; setActiveId('') } }} onMessage={() => { infoBack.current = false; setModal('') }} onOpenRoom={(id) => { infoBack.current = false; setModal(''); setActiveId(id) }}
        onChanged={loadRooms} onLeft={() => { setActiveId(''); setModal(''); loadRooms() }} loadPeople={loadPeople}
        blocked={active.kind === 'direct' && blocks.has(otherOf(active)?.id)} onBlocks={loadBlocks} onCall={active.kind === 'direct' ? (v) => { setModal(''); callRoom(active, v) } : null} onShareContact={(p) => p && setContactShare({ entry: entryOfPerson(p), person: p })} /></BlurZone></Suspense>}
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
            {proOn && roomMenu.r.kind === 'group' && !proKit.list[roomMenu.r.room_id] && <button type="button" onClick={() => { const r = roomMenu.r; setRoomMenu(null); proKit.save(r.room_id, { status: 'prep', fields: [{ k: 'Artist / Client', v: '' }, { k: 'Title', v: '' }, { k: 'Category', v: '' }], ...wsAllPatch() }).then(() => { toast('Moved to PROjects'); setActiveId(r.room_id); hubLink(r.room_id) }, (e) => toast(errText(e))) }}>{FOOT_I.pro}<span>Make It a Project</span></button>}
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
      {note && <div className="toast" role="status">{note}</div>}
      <UpdateCard ask={!!conf.update} />
      <NoticeBar notice={conf.notice} />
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

/* ---------- one conversation ---------- */
// the official RoarMe account's mark beside its name (Alex, 19 Oct)
const FAV_STAR = svg(FULL.star, 15)
const WHEEL_COPIES = 5, WHEEL_MID = 2 // the folder wheel at the foot: copies of the folders in a row, the middle one the real one
// how far a chat slides open: two buttons on the left (Unread, Pin), three on the right (Mute, Delete, Archive)
const rowW = (side) => (side === 'right' ? 198 : 136) // 50px round buttons, 12px between, 12px at each end (18 Dec 2026)
const ROW_EDGE = 0.175 // of the screen's width, at least 64px, at each side: where a slide opens a chat's buttons
const edgeOf = (x) => { const w = window.innerWidth, e = Math.max(64, w * ROW_EDGE); return x > w - e ? 'r' : x < e ? 'l' : '' }
const ROW_FAR = 0.52 // of the list's width: a slide on a chat longer than this turns the folder instead of opening the buttons
const REORDER = svg(FULL.reorderRows, 16)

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
const FAV_MAX = 5
const GROW_OFF = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" /></svg>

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
