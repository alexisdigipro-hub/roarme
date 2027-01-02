// One open chat: its messages, the writing box, menus, search, recording and sending.
// (out of Chat.jsx, 22 Dec 2026)
import { looking, onLook } from './here.js'
import { Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TRANSFER_BUCKET, dayLabel, dotOf, errText, fileLink, fmtBytes, fold, foldHas, foldRx, haptic, isIPhone, nameOf, picNow, shrinkImage, supabase, thumbOf, timeOf, tusUpload, uploadWithProgress, vidNow, videoPoster } from './lib.js'
import { Avatar, I, Lens, Modal, OnTop, calm, colorOf, svg } from './ui.jsx'
import { createPortal } from 'react-dom'
import { choose, sure } from './sure.jsx'
import { saveMedia } from './saveFile.js'
import { dropMsg, queueMsg, retryMsg, useQueue } from './sendQueue.js'
import { PinSheet } from './pinSheet.jsx'
import { NoticeView, NoticeWriter } from './notice.jsx'
import { tmlWord } from './tml.jsx'
import { LinkCard, firstUrl, linkWords, unfurl } from './linkCard.jsx'
import { GifTile, gifRow, isGifMsg, keepMyGif, klipyOf, myGifRow } from './gif.jsx'
import { ASIDE_TABS, OrdinoCard, OrdinoView, asideTab, isAsset, ordinoOf } from './proCore.jsx'
import { ComposeTools } from './composeTools.jsx'
import { OursOver, besideOurs, cleanOurs, drawOurs, hasOurs, oursCount, packIn } from './ours.jsx'
import { EmojiRow, allTo, emojiAt, nearOf, typedTo } from './emojiRow.jsx'
import { MOJI_ON, Moji, isSticker, mojiCount, mojiOf, mojiSend, mojify } from './moji.jsx'
import { TEXT_SIZES, chime, inThemeLab, isEmojiOnly, rxSix, setPrefs, swapEmoji, useLocal, useOneHand } from './prefs.js'
import { recNow } from './arrive.js'
import { formatText, plainText, splitQuote, withQuote } from './format.jsx'
import { tr } from './i18n.js'
import { AskIn, GuestBar } from './groupLink.jsx'
import { E2E_OFF, E2E_ON, endEncrypted, hasStretchKey, isSealed, openText, previewText, sealText, startEncrypted, systemText, useEncrypted, useOpened, withoutDevice } from './e2e.js'
import { RDR_I, inPlace, lastFive, placeOf, useGlide, useReorder } from './reorder.jsx'
import { BW_LIST, BW_NUM, BW_REDO, BW_UNDO, CHEV_L, CHEV_U, OFFICIAL, SubFly, TOPIC_GENERAL, UNI_MARK, VNOTE_I, arrowOpen, copyMessageTo, goldName, isSavedRoom, selHas } from './chatCommon.jsx'
import { EventCard, ScheduleCall } from './events.jsx'
import { SealAsk } from './sealAsk.jsx'
import { ScheduleMessage, ScheduledList, useScheduled, whenText } from './scheduled.jsx'
import { MiniNow, NowMini, NowPlaying, player } from './player.jsx'
import { PayButton } from './pay.jsx'
import { keepMsgs, keptMsgs, lsGet, lsSet, readMsgs } from './cache.js'
import { onTyping, sendTyping, typingHere } from './typing.js'
import { lineUp } from './liveLine.js'
import { inApp, onPhone } from './push.js'
import { startLive } from './live.js'
import { batteryText, onComputer } from './battery.js'
import { drawMarks, markName } from './fancy.jsx'
import { POP_ROOM, wsDock } from './wsPop.js'
import { CAPSULE_BODY, CapsuleCard, CapsuleWindow, keepWords } from './capsule.jsx'
import { Dynamite, RoaryCard, keptHere, sendRoary } from './roary.jsx'
import { RxPic, RxPick, rxFly, rxPic } from './rx.jsx'
import { GroupCallBar, GroupCallCard, LinkCallCard, joinCall, startGroupCall, useGroupCall } from './groupcall.jsx'
import { RemindMe, addReminder } from './reminders.jsx'
import { report } from './report.jsx'
import { RolesWindow, mentionsMe } from './roles.jsx'
import { PRO_OPEN, chatMax, proFile, proOn } from './mePro.js'
import { featOn, useAppConf } from './appConf.js'
import { chatUpload } from './r2upload.js'
import { Words, askWords, canWord } from './words.jsx'
import { BundleCard, TRANSFER_DAYS, TRANSFER_MAX, TransferMark, TransferWindow } from './transfer.jsx'
import { gbText, plansFor, r2Transfer, transferProNow } from './r2upload.js'
import { useWalls, wallLook } from './walls.js'
import { endsText, useGroupEnd } from './groupEnd.jsx'
import { canCompressVideo, compressVideo, isVideoFile, prepareVideo, releaseVideo } from './videoCompress.js'
import { shrinkNative } from './camera.js'
import { withShape } from './shapes.js'
import { attachLight, cardStill, dropLight, needsLight, readyLight, sameLight } from './light.js'
import { AttachSheet, AudioNote, Cinema, LinkVideo, MediaViewer, MusicTile, NoteTile, SharedMedia, VideoTile, WallTiles, YtViewer, isAudioFile, peaksOf, videoLinkOf } from './extras.jsx'
import { copyDrawn } from './blurMedia.jsx'
import { Collage, DayLine, FileTile, LiveWave, Pic, RecClock, SharedContact, TransferTile, VideoRec } from './chatTiles.jsx'
import { Forward } from './chatShare.jsx'
import { BigWriter, FMT_MARKS, markSel } from './chatWriter.jsx'
import { FULL } from './fullIcons.jsx'

// the map and everything about places load only when one is shown (lighter start, 15 Nov)
// Archived in the folder bar is a sign, not a word (Alex, 22 Nov, D of the sample: a drawer)
// Archived as three binders (Alex, 23 Nov, from a picture of three ring binders)
const RoaryCam = lazy(() => import('./roaryOpen.jsx').then((m) => ({ default: m.RoaryCam })))
const RoaryView = lazy(() => import('./roaryOpen.jsx').then((m) => ({ default: m.RoaryView })))
const LiveCard = lazy(() => import('./share.jsx').then((m) => ({ default: m.LiveCard })))
const LocationCard = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationCard })))
const LocationPicker = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationPicker })))
const LocationView = lazy(() => import('./share.jsx').then((m) => ({ default: m.LocationView })))
const PdfView = lazy(() => import('./pdfview.jsx').then((m) => ({ default: m.PdfView })))
const ChatCalendar = lazy(() => import('./chatCal.jsx'))
const GifPick = lazy(() => import('./gifPick.jsx'))
const PhotoSend = lazy(() => import('./photoSend.jsx').then((m) => ({ default: m.PhotoSend })))
const TelegramImport = lazy(() => import('./tgImport.jsx').then((m) => ({ default: m.TelegramImport })))
const PollCard = lazy(() => import('./poll.jsx').then((m) => ({ default: m.PollCard })))
const LOC_WAIT = <span className="locc"><span className="locc-map" /></span>
// an iMac, beside the name in a chat's head while the other person is on a computer (Alex, 18 Dec 2026)
const PC_I = <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.computer}</svg>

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

/* an admin's own corrections carry no "edited" (Alex, 8 Nov); asked once per start */
let adminAsk = null
const amAdmin = () => (adminAsk ||= supabase.rpc('roar_is_admin').then(({ data }) => data === true, () => false))
// three full dots for Edit as a round sign in Halo (Alex, 12 Nov, from a picture he sent)
// the heart reaction drawn as ours, in the accent (Alex, 14 Nov: "this heart, in the chosen accent")
// a photo or video message whose picture Edit can change (Alex, 21 Nov), and the sign of the button that does it
const mediaMsg = (m) => !!m && !m.sealed && !m.file?.gif && !m.file?.asFile && !m.file?.round && !m.file?.bucket && !m.file?.store && (m.kind === 'image' || /^video\//.test(m.file?.type || ''))
const SWAP_I = svg(FULL.swapTiles, 20)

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
// beside the time of a message still on its way: a clock, or a red mark when it could not go
const SQ_WAIT = <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></svg>
const SQ_NO = <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.4" fill="#ff3b30" stroke="none" /><path d="M8 4.8v3.8M8 11.1v.1" stroke="#fff" /></svg>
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

const OWNERS = new Map()
const DZ_SVG = (d) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const DROP_ZONES = [
  ['file', DZ_SVG(FULL.file), 'Uncompressed'],
  ['quick', DZ_SVG(FULL.bolt), 'Compressed'],
  ['rt', null, ''],
]
const MOVE_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.moveIn}</svg>
const pinShutOf = (id) => { try { const v = JSON.parse(localStorage.getItem('roarme-pin-shut') || '{}')[id]; return typeof v === 'string' ? v : null } catch (e) { return null } }
export const Room = memo(function Room({ room, me, people, title, other, official = false, paws, listen, onRead, onInfo, onBack, rooms, titleOf, toast, jump, onJumped, prefs, clearedAt, onAct, onNewGroup, blocked, onUnblock, onAnswer, onCall, onTasks, tasksCount = 0, roles = [], proArtist = '', assetsAside = false, wsOpen = true, payOn = false }) {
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
  // what is still on its way out stands after them, with a clock (sendQueue.js, 22 Dec 2026)
  const onSent = useCallback((row) => setMsgs((l) => (l.some((x) => x.id === row.id) ? l : [...l, row])), [])
  const waiting = useQueue(room.room_id, onSent)
  const allMsgs = useMemo(() => { if (!waiting.length) return rawMsgs; const have = new Set(rawMsgs.map((x) => x.id)); return [...rawMsgs, ...waiting.filter((x) => !have.has(x.id))] }, [rawMsgs, waiting])
  const msgs = useOpened(allMsgs, room.room_id, me.id, sealOn?.id)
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
  useEffect(() => typingHere(room.room_id), [room.room_id])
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
  const ohm = useOneHand() // One-Hand Mode: the head stands over the writing box and its picture opens a short menu (class ohm-)
  const [handMenu, setHandMenu] = useState(false)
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
  const [gifOpen, setGifOpen] = useState(false) // the window with the GIFs (gifPick.jsx)
  const [gifMake, setGifMake] = useState(null) // a video on its way to being one
  const gifBtn = useRef(null)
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
  useAppConf() // Admin > Controls: what is switched off leaves the chat at once
  const callsOn = featOn('calls'), roariesOn = featOn('roaries'), transferOn = featOn('transfer')
  const [recKept, setRecMode] = useLocal('roarme-rec-mode', 'voice') // voice, video or roary
  const recMode = recKept === 'roary' && !roariesOn ? 'voice' : recKept
  const [roaryCam, setRoaryCam] = useState(false)
  const [roaryUp, setRoaryUp] = useState(null) // the Roary being opened: { m, from }
  const [vrec, setVrec] = useState(null) // the round video being recorded: { started, cam, facing, locked, canFlip }
  useEffect(() => { recNow.on = !!(rec || vrec); return () => { recNow.on = false } }, [rec, vrec]) // no message rings into a recording (arrive.js)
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
  const shownCount = useRef(0)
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
  // the newest 400; in a chat with more, those of the messages loaded are asked by their messages (the server gives at most
  // 1,000 rows, so a chat with more lost the rest: found 24 Dec 2026)
  const manyReacts = useRef(false)
  const smallRoom = useRef(true)
  const loadedIds = useRef([])
  loadedIds.current = rawMsgs.filter((m) => !m.pending).map((m) => m.id)
  const reactsOn = useCallback(async (ids) => {
    const out = []
    for (let i = 0; i < ids.length; i += 50) out.push(supabase.from('roar_reactions').select('message_id, user_id, emoji').in('message_id', ids.slice(i, i + 50)).then(({ data }) => data || []))
    return (await Promise.all(out)).flat()
  }, [])
  const loadReacts = useCallback(async () => {
    const { data } = await supabase.from('roar_reactions').select('message_id, user_id, emoji').eq('room_id', room.room_id).order('created_at', { ascending: false }).limit(400)
    if (!data) return
    data.reverse()
    manyReacts.current = data.length === 400
    if (!manyReacts.current) { setReacts(data); return }
    const mine = new Set(loadedIds.current), extra = await reactsOn([...mine])
    setReacts([...data.filter((x) => !mine.has(x.message_id)), ...extra])
  }, [room.room_id, reactsOn])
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
    // who read what comes by itself on the live line (supabase/many-people.sql), in a chat of up to 30; asked now and then
    // to be sure, more often in a bigger one, and every 15 s while the line is down
    let n = 0
    const id = setInterval(() => { n += 1; if (!document.hidden && n % (!lineUp() ? 1 : smallRoom.current ? 8 : 3) === 0) loadReads() }, 15000)
    return () => clearInterval(id)
  }, [loadReacts, loadReads, loadPins])

  // live messages and reactions for this room
  const readsSoon = useRef(0)
  smallRoom.current = (room.members || []).length <= 30
  useEffect(() => () => clearTimeout(readsSoon.current), [])
  useEffect(() => listen((ev) => {
    if (ev.table === 'roar_pins') { if ((ev.new?.room_id || ev.old?.room_id || room.room_id) === room.room_id) loadPins(); return }
    if (ev.table === 'roar_reactions') {
      const r = ev.new?.room_id ? ev.new : ev.old
      if (r?.room_id !== room.room_id) return
      if (!lineUp()) { loadReacts(); return }
      setReacts((l) => { const rest = l.filter((x) => !(x.message_id === r.message_id && x.user_id === r.user_id)); return ev.eventType === 'DELETE' ? rest : [...rest, { message_id: r.message_id, user_id: r.user_id, emoji: r.emoji }] })
      return
    }
    if (ev.table === 'roar_reads') {
      const x = ev.new
      if (x?.room_id === room.room_id) setReads((o) => (o[x.user_id] && new Date(o[x.user_id]) >= new Date(x.last_read_at) ? o : { ...o, [x.user_id]: x.last_read_at }))
      return
    }
    const m = ev.new
    if (!m || m.room_id !== room.room_id) return
    if (ev.eventType === 'INSERT' && m.kind === 'system' && (m.body === E2E_ON || m.body === E2E_OFF)) reloadSeal()
    // a burst of messages asks once who has read them
    if (ev.eventType === 'INSERT' && m.file?.imported) return // history brought from Telegram: it shows when the chat is read again
    if (ev.eventType === 'INSERT') { setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m])); 
      if (lineUp() && smallRoom.current) { if (m.user_id) setReads((o) => (o[m.user_id] && new Date(o[m.user_id]) >= new Date(m.created_at) ? o : { ...o, [m.user_id]: m.created_at })) } // who writes has read
      else { clearTimeout(readsSoon.current); readsSoon.current = setTimeout(loadReads, 1500) }
    }
    if (ev.eventType === 'UPDATE') setMsgs((list) => list.map((x) => (x.id === m.id ? m : x)))
  }), [listen, room.room_id, loadReacts, loadReads, loadPins, reloadSeal])

  // read: when the newest message is on screen and the window is in front
  const lastId = msgs[msgs.length - 1]?.id
  useEffect(() => {
    if (!lastId || room.request) return // a request read before it is accepted does not tell its sender
    const mark = () => {
      if (!looking()) return // here.js: a chat open behind other windows, or with nobody at the computer, is not read
      supabase.from('roar_members').update({ last_read_at: new Date().toISOString() }).eq('room_id', room.room_id).eq('user_id', me.id).then(onRead)
    }
    mark()
    return onLook(mark)
  }, [lastId, room.room_id, room.request, me.id, onRead])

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
    if (el.scrollTop < 200 && drawnRef.current !== Infinity) { drawMore(Infinity); return }
    if (el.scrollTop < 60 && more && msgs.length && !olderBusy.current) {
      olderBusy.current = true
      const h = el.scrollHeight
      try {
        const older = await load(msgs[0].created_at)
        if (manyReacts.current && older?.length) reactsOn(older.map((m) => m.id)).then((got) => { const has = new Set(got.map((x) => x.message_id)); setReacts((l) => [...l.filter((x) => !has.has(x.message_id)), ...got]) })
        if (older.length) {
          setMsgs((list) => { const have = new Set(list.map((m) => m.id)); return [...older.filter((m) => !have.has(m.id)), ...list] })
          requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h + el.scrollTop })
        }
      } finally { olderBusy.current = false }
    }
  }

  // to a message: from the pinned bar, a quote, a search hit or a copied link
  /* A chat opens with the messages one sees and the rest come right after, a few at a time while nothing else runs (22 Dec
     2026: 60 rows drawn at once held a slow phone for 0.4 s, in the middle of the slide in). The chat stays where it stands:
     what is added is above. Anything that needs a row further up (a search, a quote, a pin) asks for all of them first. */
  const FIRST = 14
  const [drawn, setDrawn] = useState(FIRST)
  const drawnRef = useRef(FIRST)
  const fromEnd = useRef(null)
  const drawMore = useCallback((n) => {
    const el = scrollRef.current
    if (drawnRef.current === Infinity) return
    fromEnd.current = el ? el.scrollHeight - el.scrollTop : null
    drawnRef.current = n; setDrawn(n)
  }, [])
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el && fromEnd.current != null) el.scrollTop = el.scrollHeight - fromEnd.current
    fromEnd.current = null
  }, [drawn])
  useEffect(() => {
    if (drawn === Infinity) return undefined
    const next = () => drawMore(drawnRef.current + 16 >= shownCount.current ? Infinity : drawnRef.current + 16)
    const soon = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 500 }) : (f) => setTimeout(f, 60)
    const off = window.cancelIdleCallback || clearTimeout
    let id = 0
    const t = setTimeout(() => { id = soon(next) }, drawn === FIRST ? 380 : 30)
    return () => { clearTimeout(t); off(id) }
  }, [drawn, drawMore])
  const goTo = useCallback(async (id, opt) => {
    if (drawnRef.current !== Infinity) { drawMore(Infinity); await new Promise((r) => setTimeout(r, 60)) }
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
    if (!replyTo && !editing && Date.now() - arrowOpen.at < 800) return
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
          try { const small = await shrinkImage(file, 1080, 0.8); if (small !== file) meta.thumb = (await upload(small)).path; await withShape(meta, small) } catch { /* the whole photo shows */ }
        }
        if (/^video\//.test(file.type) && !meta.bucket) {
          try { const poster = file.poster || raw.poster || await videoPoster(file, 640); if (poster) { meta.thumb = (await upload(poster)).path; await withShape(meta, poster) } } catch { /* the first frame shows */ }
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
    // it shows at once and goes by itself, now or when the network is back; the tab it was written in goes with it
    const ch = projChans ? chan : topics.length ? chan || TOPIC_GENERAL : null
    queueMsg({ room_id: room.room_id, user_id: me.id, kind: 'text', body: out, reply_to: replyTo?.id || null, ...(extra ? { file: extra } : {}), ...(ch ? { channel: ch } : {}) })
    setReplyTo(null)
  }

  const canSched = !editing && !sealOn && !!text.trim()
  useEffect(() => { if (sealOn) setGifOpen(false) }, [sealOn])
  /* an emoji from the window goes where the words were left. The box may not have the keyboard then, and giving it a caret
     would bring it up on some phones, so the place is kept here until the box is typed in again. */
  const emoAt = useRef(null)
  const nearPicked = useRef(new Set()) // the undrawn ones that one of ours was chosen for, in this message
  const putEmoji = (e) => {
    const el = inputRef.current
    if (emoAt.current > text.length) emoAt.current = text.length
    const a = besideOurs(text, emoAt.current ?? el?.selectionStart ?? text.length), b = Math.max(a, besideOurs(text, emoAt.current ?? el?.selectionEnd ?? text.length))
    // one of ours takes the whole message to its pack, an ordinary one comes in the pack the message has (emojiRow.jsx)
    const pack = packIn(e) || packIn(text)
    const to = (s) => (pack ? allTo(s, pack, packIn(text) ? nearPicked.current : null) : s), left = to(text.slice(0, a) + e)
    emoAt.current = left.length
    setText(left + (hasOurs(e) ? to(text.slice(b)) : text.slice(b)))
    if (a >= text.length) requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight })
    sendTyping(room.room_id, me.id)
  }
  const shutEmoji = () => {
    setGifOpen(false)
    const at = emoAt.current, el = inputRef.current
    emoAt.current = null
    if (at != null && el && !onPhone()) requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = Math.min(at, el.value.length); setCaret(el.selectionStart) })
  }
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
  const upload = async (file, kind, extra = {}, outId = null, viaTransfer = false, stop = null) => {
    const safe = (file.name || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file'
    const path = `${room.room_id}/${crypto.randomUUID()}-${safe}`
    // a sound file the computer did not name (some .wav, .aiff, .flac) gets its type from its ending, so it plays
    const ext = ((file.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase()
    const type = file.type || (ext && isAudioFile({ name: file.name }) ? `audio/${{ mp3: 'mpeg', m4a: 'mp4', aif: 'aiff', oga: 'ogg' }[ext] || ext}` : '')
    const holder = {}
    // a sound file up to 500 MB stays in the chat as a song however big (Alex, 4 Dec: "take big WAVs over 50 MB too")
    const big = isBig(file, viaTransfer)
    if (stop) stop.step = () => holder.abort?.() // sendFiles: one X for the whole way
    if (outId) setOut(outId, { ...(stop ? {} : { holder }), stage: 'up', size: file.size, big })
    // up to 2 GB with RoarMe Pro: its own place, no end, the file as it is (mePro.js)
    if (outId && !viaTransfer && proFile(file, isAudioFile({ name: file.name, type }))) {
      const up = await chatUpload(file, (p) => setOut(outId, { p }), holder)
      setOut(outId, { stage: 'send', p: 1 })
      return { path: up.path, name: file.name, size: up.size, type, store: 'pro', ...extra }
    }
    await (big || file.size > 20e6 ? tusUpload : uploadWithProgress)(big ? TRANSFER_BUCKET : 'roar-files', path, file, type, (p) => { if (outId) setOut(outId, { p }) }, holder)
    if (outId) setOut(outId, { stage: 'send', p: 1 })
    // RoarTransfer: past 100 MB the file goes to its own place and is kept 3 days (Alex, 16 Oct)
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
  const transferCard = async (r, said = '') => {
    // each picture and video with its still, a big video with its light copy as soon as it is made (light.js); a link
    // with a password shows neither
    const files = await Promise.all(r.sent.map(async (f) => ({ name: f.name, size: f.size, type: f.type, token: f.token, ...(r.locked ? {} : await cardStill(room.room_id, f.src)), ...(needsLight(f.src) ? { light: false } : {}) })))
    const head = r.title || (files.length === 1 ? files[0].name : `${files.length} files`)
    const id = await sendCard(`${head}\n${r.url}`, { roartransfer: { v: 1, token: r.token, url: r.url, title: r.title, message: r.message, locked: r.locked, expires: r.expires, files } }, said)
    if (id && !r.locked) r.sent.forEach((f, i) => { if (needsLight(f.src)) attachLight(id, i, room.room_id, f.src) })
    return id
  }
  // the editor's Full Quality (Alex, 24 Dec 2026): the originals by RoarTransfer for the days picked, with the chat's own
  // ring while they go up, then one card in the chat; the RoarTransfer window never opens
  const sendFull = async (files, note, days) => {
    readyLight(files)
    setAttach(null); setErr('')
    stick.current = true
    const id = crypto.randomUUID(), holder = {}
    let stopped = false
    holder.abort = () => { stopped = true; dropLight(files); dropOut(id) }
    setOutbox((l) => [...l, { id, name: files.length === 1 ? files[0].name : `${files.length} files`, size: 0, big: true, preview: '', p: 0, stage: 'prep', holder }])
    try {
      const list = []
      for (const f of files) { if (stopped) break; const w = f.whole ? await f.whole() : f; sameLight(w, f); list.push(w) } // from the iPhone's library: the whole original
      if (stopped) return
      const total = list.reduce((k, f) => k + f.size, 0) || 1
      const { max } = plansFor(transferProNow()).find((x) => x.days === days) || {} // the library's originals are weighed only now
      if (total > max) throw new Error(`This is over ${gbText(max)}, the most you can send at once.`)
      setOut(id, { stage: 'up', size: total })
      const job = r2Transfer({ onProgress: (d) => setOut(id, { p: Math.min(1, d / total) }) })
      holder.abort = () => { stopped = true; job.stop(); dropLight(files); dropOut(id) }
      const r = await job.start(list, { days, message: note, notify: true })
      if (stopped) return
      if (r.errs.length || !r.url) setErr(r.errs.join(' · ') || 'Nothing was sent')
      if (r.url) { setOut(id, { stage: 'send', p: 1 }); await transferCard({ ...r, title: '', message: note, locked: false }) }
    } catch (e) { if (!stopped) setErr(errText(e)) }
    dropOut(id)
  }
  const dropRef = useRef(dropIn)
  dropRef.current = dropIn
  useEffect(() => { const f = (e) => { if (e.detail?.room === room.room_id && e.detail.files?.length) dropRef.current(e.detail.files) }; window.addEventListener('roarme-drop', f); return () => window.removeEventListener('roarme-drop', f) }, [room.room_id])
  // the message of a file that has gone up: a cut line or "too fast" (a hundred photos at once) waits and tries again, with
  // the same id, so it can neither be lost nor come twice
  const addRow = async (row, live) => {
    const id = crypto.randomUUID()
    for (let n = 0; ; n++) {
      live?.()
      const { data, error, status } = await supabase.from('roar_messages').insert({ id, ...row }).select().single()
      if (!error) return data
      if (error.code === '23505') { const got = await supabase.from('roar_messages').select('*').eq('id', id).single(); if (got.data) return got.data }
      const fast = /too fast/i.test(error.message || '')
      if (fast ? n >= 30 : (status && status < 500) || n >= 5) throw error
      await new Promise((ok) => setTimeout(ok, fast ? 3000 : 1000 * (n + 1)))
    }
  }
  const sendFiles = async (files, caption = '', compress = true, viaTransfer = false, hooks = {}) => {
    if (sealOn) { setAttach(null); setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); return }
    // from the attach sheet's File tab: sent exactly as they are, as files (Alex, 15 Nov: photos raw, untouched)
    const asFile = !!hooks.asFile
    if (viaTransfer || asFile) compress = false
    setAttach(null); setErr('')
    const reply = hooks.replyTo || replyTo
    setReplyTo(null)
    stick.current = true
    // Standard quality shrinks videos to 720p first; anything still over 100 MB goes by RoarTransfer, up to 3 GB
    const shrinkVid = (f) => compress && isVideoFile(f) && !f.shrunk && (canCompressVideo() || !!f.nativePath || !!f.libId)
    const ok = files.filter((f) => {
      const most = PRO_OPEN ? 1024 ** 3 : TRANSFER_MAX // what goes by RoarTransfer from here
      if (!transferOn && isBig(f, false) && !shrinkVid(f)) { setErr(`${f.name} is over ${chatMax(isAudioFile({ name: f.name, type: f.type })) / 1e6} MB, the most a chat takes.`); return false }
      if (f.size <= most || (!viaTransfer && proFile(f, isAudioFile({ name: f.name, type: f.type })))) return true
      setErr(proOn() || transferProNow() ? `${f.name} is over ${proOn() ? 2 : 1} GB. Send it with RoarTransfer.` : `${f.name} is over ${most / 1024 ** 3} GB, the most RoarTransfer takes.`)
      return false
    })
    // Safari lets a video play only from inside the tap: each clip is readied now, before anything waits (not one the
    // iPhone itself will make smaller: f.libId is only the video's name in the library, with nothing in it to play)
    const handles = new Map(ok.filter((f) => shrinkVid(f) && canCompressVideo() && !f.libId).map((f) => [f, prepareVideo(f)]))
    if (!compress) readyLight(ok.filter((f) => f.libId || isBig(f, viaTransfer)))
    const tiles = ok.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, big: isBig(f, viaTransfer) && !shrinkVid(f), batch: hooks.batch, preview: '', p: 0, stage: 'prep', holder: {} }))
    ok.forEach((f, i) => {
      if (!/^image\//.test(f.type)) return
      shrinkImage(f, 320, 0.7).then((small) => {
        const id = tiles[i].id
        const u = URL.createObjectURL(small)
        previews.current.set(id, u)
        setOutbox((l) => { if (!l.some((y) => y.id === id)) { dropPreview(id); return l } return l.map((y) => (y.id === id ? { ...y, preview: u } : y)) })
      }).catch(() => {})
    })
    tiles.forEach((t) => { t.holder.abort = () => { t.holder.gone = true; dropOut(t.id); t.holder.step?.() } })
    setOutbox((l) => [...l, ...tiles])
    // three go up side by side (Alex, 24 Dec 2026: "many files"), but they are made smaller one at a time, so a phone never
    // holds three big photos open, and they land in the chat in the order they were picked
    let line = Promise.resolve()
    const alone = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p }
    const landed = ok.map(() => { let done; const p = new Promise((res) => { done = res }); p.done = done; return p })
    const one = async (picked, i) => {
      let raw = picked
      const tile = tiles[i]
      const n = i + 1
      if (hooks.stopped?.()) { dropOut(tile.id); return }
      // the X stops it wherever it is: waiting, being made smaller, going up, or just before it lands (Alex, 27 Dec 2026:
      // "if I cancel it, it should cancel"; the ring went away and the video was sent all the same)
      const x = tile.holder
      const live = () => { if (x.gone) { const e = new Error('Cancelled'); e.cancelled = true; throw e } }
      const turn = async (fn) => { const v = await alone(() => { live(); return fn() }); live(); return v }
      try {
        live()
        // a library video the iPhone made smaller for the editor, sent in HD after all: the whole video is fetched now
        if (!compress && raw.shrunk && raw.whole) { raw = await turn(() => picked.whole()); sameLight(raw, picked); setOut(tile.id, { size: raw.size, big: isBig(raw, viaTransfer) }) }
        const isImg = /^image\/(jpeg|png|webp)$/.test(raw.type)
        // the Gallery tab sends photos at one middle size, quick to send (Alex, 15 Nov: no SD / HD question any more)
        let file = isImg && compress ? await turn(() => shrinkImage(raw, 2048, 0.85)) : raw
        // in the iPhone app the phone makes the video smaller itself, quick, straight from the library with no copy of
        // the whole clip (Alex, 6 Dec 2026); the page's way is the fallback
        let handle = handles.get(raw)
        let fine = !!raw.shrunk // what goes up is light enough to play as it is
        if (compress && !raw.shrunk && (raw.libId || raw.nativePath) && isVideoFile(raw)) {
          setOut(tile.id, { stage: 'shrink', p: 0 })
          const r = await turn(() => {
            const ctl = {}
            x.step = () => { (raw.job || ctl).stop?.() }
            return shrinkNative(raw, (p) => setOut(tile.id, { stage: 'shrink', p }), null, ctl)
          })
          if (r?.file) file = r.file
          fine = !!r
          if (r) { releaseVideo(handle); handle = null }
          else if (raw.libId) {
            // an older build of the app: the whole video after all, then the page's own way
            raw = await turn(() => raw.whole()); file = raw
            handle = canCompressVideo() ? prepareVideo(raw) : null
          }
          setOut(tile.id, { stage: 'prep', p: 0 })
        }
        if (handle) {
          const h = handle
          x.step = () => releaseVideo(h)
          const small = await turn(() => compressVideo(handle, (p) => setOut(tile.id, { stage: 'shrink', p }), { tell: true }))
          if (small?.file) file = small.file
          fine = !!small
          setOut(tile.id, { stage: 'prep', p: 0 })
        }
        const meta = await upload(file, null, {}, tile.id, viaTransfer, x)
        if (meta.bucket && needsLight(file)) meta.light = fine ? 'self' : false
        // a small copy of a photo for the chat itself: a phone no longer opens every photo whole (a 1600 px photo
        // takes about 8 MB once opened); the whole photo still opens full screen (Alex, 21 Oct: RoarMe lighter)
        if (asFile) meta.asFile = true
        if (hooks.editedCopy) meta.editedCopy = true
        if (raw.gif) meta.gif = { src: 'own' }
        if (/^image\/(jpeg|png|webp)$/.test(file.type) && !meta.bucket) {
          try {
            // lighter in the chat (Alex, 15 Nov), yet sharp on an iPhone's screen (21 Nov: "it almost pixelates"): 1080 px at
            // .8; the whole photo opens full screen
            const small = await turn(() => shrinkImage(file, asFile ? 320 : 1080, 0.8))
            if (small !== file) meta.thumb = (await upload(small)).path; await withShape(meta, small)
          } catch { /* the chat shows the whole photo */ }
        }
        // a video shows in the chat as one still frame; the video itself loads only when it is played (Alex, 15 Nov)
        if (/^video\//.test(file.type) && !meta.bucket) {
          try {
            const poster = raw.poster || file.poster || await turn(() => videoPoster(file.shrunk ? file : raw, asFile ? 320 : 640))
            if (poster) { meta.thumb = (await upload(poster)).path; await withShape(meta, poster) }
          } catch { /* the chat reads the video's first frame itself */ }
        }
        stick.current = true
        const last = n === ok.length
        if (i) await landed[i - 1]
        const data = await addRow({
          room_id: room.room_id, user_id: me.id, kind: !asFile && /^image\//.test(file.type) && !/gif|svg/.test(file.type) && !meta.bucket ? 'image' : 'file', body: last ? caption : '',
          file: meta, reply_to: reply?.id || null,
        }, live)
        if (x.gone) { await supabase.from('roar_messages').delete().eq('id', data.id); setMsgs((list) => list.filter((y) => y.id !== data.id)); live() } // pressed in the very instant it landed
        stick.current = true
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
        if (meta.light === false) attachLight(data.id, null, room.room_id, file)
        if (raw.gif) keepMyGif(me.id, raw, meta.tw, meta.th).catch(() => {})
        hooks.onFile?.(meta)
      } catch (e) {
        dropLight([raw, picked])
        if (!e?.cancelled) { setErr(`${raw.name}: ${errText(e)}`); hooks.onError?.(raw.name, errText(e)) }
      }
      releaseVideo(handles.get(picked))
      dropOut(tile.id)
    }
    let next = 0
    const lane = async () => { while (next < ok.length) { const i = next++; try { await one(ok[i], i) } finally { landed[i].done() } } }
    await Promise.all([lane(), lane(), lane()])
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
  // a Roary from its camera (roaryOpen.jsx), into the chat as a voice message goes
  const roaryGo = async (shot) => {
    setRoaryCam(false)
    const tile = { id: crypto.randomUUID(), name: 'Roary', size: shot.blob.size, preview: '', p: 0, stage: 'up', voice: true, holder: {} }
    const reply = replyTo?.id || null
    setOutbox((l) => [...l, tile])
    setReplyTo(null)
    stick.current = true
    try {
      const data = await sendRoary(shot, room.room_id, me.id, reply, (p) => setOut(tile.id, p >= 1 ? { p, stage: 'send' } : { p }), tile.holder)
      stick.current = true
      setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    } catch (e) { if (!e?.cancelled) setErr(errText(e)) }
    dropOut(tile.id)
  }
  const openRoaryCam = () => { if (!navigator.mediaDevices?.getUserMedia) { setErr('This browser cannot open the camera.'); return } setRoaryCam(true) }
  // the microphone / camera / dynamite button: a tap goes to the next, a hold records (the dynamite opens its camera),
  // left throws away, up locks
  const NEXT_REC = { voice: 'video', video: roariesOn ? 'roary' : 'voice', roary: 'voice' }
  const holdStart = (e) => {
    if (e.button) return
    if (recMode === 'roary') {
      const t = setTimeout(() => { done(); haptic(12); openRoaryCam() }, 260)
      const done = () => { clearTimeout(t); window.removeEventListener('pointerup', tap); window.removeEventListener('pointercancel', done) }
      const tap = () => { done(); setRecMode('voice') }
      window.addEventListener('pointerup', tap)
      window.addEventListener('pointercancel', done)
      return
    }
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
      if (!h.on) { clearTimeout(h.t); off(); setRecMode(NEXT_REC[mode] || 'video'); return }
      // the recording starts very soon so a hold answers at once; a touch this short was still a tap
      if (Date.now() - h.d0 < 300) { finish(false); setRecMode(NEXT_REC[mode] || 'video'); return }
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
  // a GIF, KLIPY's (its address) or one of My GIFs (a copy of it), as an answer to the message being answered if any
  const sendGif = async (make) => {
    if (sealOn) return
    const reply = replyTo
    setReplyTo(null); stick.current = true
    try {
      const data = await addRow({ room_id: room.room_id, user_id: me.id, reply_to: reply?.id || null, ...(await make()) })
      stick.current = true
      setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]))
    } catch (e) { setErr(errText(e)) }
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
    return data.id
  }
  // one's own text messages can be changed; a locked one only while its stretch of Encrypted Chat is still on
  // a photo or video of one's own is edited too (its caption, and its picture through the button left of the box)
  const canEdit = (m) => m.user_id === me.id && (m.kind === 'text' || mediaMsg(m)) && !m.file?.capsule && !m.file?.roary && !m.file?.post && !m.file?.gif && (!m.sealed || (m.sealed === sealOn?.id && keyOk && !m.locked))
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
  const textOf = (m) => (isGifMsg(m) ? 'GIF' : m.kind === 'system' ? previewText(m.body, 'system') : m.sealed && !m.body ? 'Encrypted message' : m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? (m.file?.round ? 'Video message' : `${isAudioFile(m.file) ? '🎵 ' : ''}${m.file?.name || 'File'}`) : m.reply_to ? splitQuote(m.body).rest : m.body)
  const copy = async (s, what = 'Copied') => { try { await navigator.clipboard.writeText(s); haptic(6); toast(what) } catch { toast('Copy did not work here') } }
  // the first web address written in a message (Alex, 9 Nov: Copy Link only when the message has one, and it copies that)
  const urlIn = (m) => { const t = textOf(m); return typeof t === 'string' ? (t.match(/\bhttps?:\/\/[^\s<>"')\]]+/i)?.[0] || '').replace(/[.,;:!?]+$/, '') : '' }

  // who has read a message of mine: everyone else whose read mark is past it
  const seenBy = (m) => Object.entries(reads).filter(([uid, at]) => uid !== me.id && at && at >= m.created_at).map(([uid]) => uid)

  // a message that has not left yet has only two things to offer
  const notSent = async (m) => {
    const v = await choose({ icon: 'warn', title: m.failed ? 'Not sent' : 'Waiting to send', text: m.failed ? 'This message could not be sent.' : 'It goes by itself when the connection is back.', choices: [{ v: 'del', label: 'Delete' }, { v: 'go', label: 'Try Again', main: true }] })
    if (v === 'go') retryMsg(m.id)
    if (v === 'del') dropMsg(m.id)
  }
  const openMenu = (e, m) => {
    if (m.deleted_at || picked) return
    e.preventDefault()
    if (m.pending) { notSent(m); return }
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
      let h = parseFloat(getComputedStyle(host).paddingTop) || 0
      for (let n = sc.previousElementSibling; n; n = n.previousElementSibling) {
        const cs = getComputedStyle(n)
        if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none' || +cs.order > 0) continue // an order: it stands under the messages (One-Hand Mode)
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
  }, [room.room_id, ohm])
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
      copyDrawn(row, c)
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
      // what a message takes from its chat, its widths and its text size: without them the copy came out bigger
      for (const v of ['--sw', '--media-w', '--gap-msg', '--fs', 'font-size']) { const x = cs.getPropertyValue(v); if (x) box.style.setProperty(v, x) }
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
    if (m.pending) { notSent(m); return }
    const how = prefs.doubleTap
    if (how === 'edit' && canEdit(m)) { setReplyTo(null); setEditing(m); setText(textOf(m)) }
    else if (how === 'forward') { if (!keptHere(m)) setForward([m]) }
    else if (how === 'reply' || how === 'edit') setReplyTo(m)
    else { react(m, prefs.quick); if (!reactsOf[m.id]?.[prefs.quick]?.mine) rxFly(prefs.quick, e?.clientX, e?.clientY, m.id) }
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
  useEffect(() => { if (!text) { setFmtOpen(false); setTypeMarks([]); setBarOff(false) } }, [text])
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
    emoAt.current = null
    const c = composing.current == null ? cleanOurs(text, v, el.selectionStart) : null
    const r = c ? { t: c.t, caret: c.at } : composing.current == null ? markTyped(text, v) : null
    const k = composing.current == null ? typedTo(text, r ? r.t : v, r ? r.caret : el.selectionStart, nearPicked.current) : null
    if (!r && !k) { setText(v); return }
    const at = k ? k.at : r.caret
    setText(k ? k.t : r.t)
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = at; setCaret(at) })
  }
  /* the Formatting Bar (Alex, 29 Nov, A of https://claude.ai/artifact/3xQPQeGekhXWzsYXnNYkBh): with Settings > Chats > Typing >
     Formatting Bar on, it rises by itself over the box with the first letter, exactly as wide as the box: Undo, Redo · B, I,
     U, S · Bullets, Numbers. Off, the Aa and the bar over selected words stay as they were. */
  const barOn = !!prefs.fmtBar
  const [barOff, setBarOff] = useState(false) // put away with Aa, for this message
  // the message's alignment, set in full-screen writing and kept when it closes, so the writing box shows it and sends it too
  const [boxAlign, setBoxAlign] = useState('left')
  const [boxIn, setBoxIn] = useState(false)
  const barHold = useRef(0)
  /* room for the Formatting Bar (18 Dec 2026, a colleague's screenshot: "when I go to write the last message does not show,
     the bar is over it, it needs a little space"): while the bar stands over the box the message list gets the bar's
     own height more at its foot, and a chat at its newest stays at its newest, so the last message is just over the bar. */
  const barUp = !sealOn && (fmtOpen || !!(text && barOn && boxIn && !barOff))
  const fmtShown = barUp || !!(text && !sealOn && sel)
  // ours for the emoji just written, in a row over the box (emojiRow.jsx)
  const ourHit = !sealOn && !sel && (gifOpen ? onPhone() || window.innerWidth <= 760 : boxIn) && featOn('moji') ? emojiAt(text, Math.min(emoAt.current ?? caret, text.length)) : null
  const putOurs = (w, h) => {
    const near = nearPicked.current, pack = packIn(w), g = nearOf(text, h)
    if (!packIn(text)) near.clear()
    if (g) near.add(g)
    const left = allTo(text.slice(0, h.from), pack, near) + w, el = inputRef.current, at = left.length
    if (emoAt.current != null || document.activeElement !== el) emoAt.current = at
    setText(left + allTo(text.slice(h.to), pack, near)); setCaret(at)
    if (document.activeElement === el) requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = at })
  }
  const flipBar = () => { setFmtOpen(!barUp); setBarOff(barUp); inputRef.current?.focus() }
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
  const photos = useMemo(() => msgs.filter((m) => !m.deleted_at && !m.file?.gif && (m.kind === 'image' || (m.kind === 'file' && /^video\//.test(m.file?.type || '') && !m.file?.asFile && !m.file?.round && !m.file?.bucket))), [msgs])
  const openPhoto = async (m) => {
    const items = await Promise.all(photos.map(async (x) => ({ url: (/^video\//.test(x.file?.type || '') ? vidNow(x.file) : picNow(x.file)) || await fileLink(x.file), type: x.file?.type, name: x.file?.name, thumb: x.kind === 'image' && x.file?.thumb && !picNow(x.file) ? picNow(thumbOf(x.file)) : '', who: x.user_id === me.id ? 'You' : nameOf(people[x.user_id]), at: x.created_at, m: x })))
    setViewer({ items, index: Math.max(0, photos.findIndex((x) => x.id === m.id)) })
  }
  // @username in a message, lit up
  // links that open (in the browser, a new tab) and @usernames lit up, inside a message's text
  const markFound = (s) => withMentions(s).flat(3).flatMap((part, n) => (typeof part !== 'string' || !findRx ? [part]
    : part.split(findRx).map((x, j) => (j % 2 ? <mark key={`f${n}-${j}`} className="find-mark">{x}</mark> : x))))
  // a long link stays on one line and fades out where it is cut, only to the eye (Alex, 5 Dec 2026); tapped or copied it is whole
  const fitLink = (el) => { if (el) el.classList.toggle('cut', el.scrollWidth > el.clientWidth + 1) }
  // a link message with its picture under it keeps to one line: its words fade out under the time when they do not fit (Alex, 5 Dec 2026)
  const fitText = (el) => { if (el) requestAnimationFrame(() => el.classList.toggle('cut', el.scrollWidth > el.clientWidth + 1)) }
  const withMentions = (s) => {
    const parts = String(s).split(tagKey ? /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@[\p{L}\p{N}_]{2,24}|#[\p{L}\p{N}_]{2,24})/gu : /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@[\p{L}\p{N}_]{2,24})/gu)
    return parts.map((p, i) => {
      if (!(i % 2)) return tmlWord(p, true, (x) => drawOurs(x, mojify)) // our own emoji (ours.jsx); THEMADLIONS as its logo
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
  // Reorder (reorder.jsx): the order in hand, until a tap elsewhere settles it: { ids, slots, hands, from }
  const [reo, setReo] = useState(null)
  const shownMsgs = useMemo(() => {
    const base = inPlace(msgs.filter((m) => !m.deleted_at && !hidden.has(m.id) && (!clearedAt || m.created_at > clearedAt) && (!chans || chanOf(m) === chan) && (!tag || (m.body && tagsIn(m.body).includes(tag)))), reo)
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
  }, [msgs, clearedAt, hidden, assetsAside, prefs.proNotes, chan, chans?.join(), tag, reo])
  useGlide(shownMsgs)
  shownCount.current = shownMsgs.length
  // photos and videos in a row from one person stand as one collage (Alex, 15 Dec 2026): the group is worked out here, and
  // whether it shows as a collage or one by one is kept on its first message (roar_messages.collage, null = collage), so
  // whoever presses the small button changes it for everyone in the chat
  const cgOf = useMemo(() => {
    const map = new Map()
    let run = []
    const ok = (m) => !m.deleted_at && !m.asideAsset && !m.sealed && !m.body && !m.reply_to && !m.only_for && !m.file?.gif && !m.file?.imported && !m.file?.editedCopy && !m.file?.fromPanel
      && (m.kind === 'image' || (m.kind === 'file' && /^video\//.test(m.file?.type || '') && !m.file?.asFile && !m.file?.round && !m.file?.bucket))
    const flush = () => { if (run.length > 1) { const g = { lead: run[0], items: run, on: run[0].collage !== false, ids: run.map((x) => x.id).join() }; for (const x of run) map.set(x.id, g) } run = [] }
    for (const m of shownMsgs) {
      const p = run[run.length - 1]
      const fits = ok(m)
      if (fits && p && p.user_id === m.user_id && Math.abs(new Date(m.created_at) - new Date(p.created_at)) <= 5 * 60 * 1000 && new Date(p.created_at).toDateString() === new Date(m.created_at).toDateString()) { run.push(m); continue }
      flush()
      if (fits) run.push(m)
    }
    flush()
    return map
  }, [shownMsgs])
  // while selecting, searching, or going to one of its photos, a group shows one by one
  const cgShown = (g) => g.on && !picked && !reo && find === null && !g.items.some((x) => x.id === flash)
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
  const picking = !!picked || !!reo
  const reoStart = (m) => {
    const l = lastFive(msgs, shownMsgs, m, me.id)
    if (l.length < 2) return
    holdPlace(m.id)
    setReo({ ids: l.map((x) => x.id), slots: l.map(placeOf), hands: [], from: l.map((x) => x.id) })
  }
  // settled: it stands here at once and goes to the others; refused, it goes back to how it was
  const reoEnd = (gone) => {
    const o = reoNow.current
    if (!o) return
    reoNow.current = null
    const did = o.ids.join() !== o.from.join()
    const old = new Map(msgs.filter((x) => o.ids.includes(x.id)).map((x) => [x.id, { ord_at: x.ord_at, reordered: x.reordered }]))
    if (!gone) {
      holdPlace(o.ids[o.ids.length - 1])
      if (did) setMsgs((all) => all.map((x) => { const i = o.ids.indexOf(x.id); return i < 0 ? x : { ...x, ord_at: o.slots[i] === x.created_at ? null : o.slots[i], reordered: x.reordered || o.hands.includes(x.id) || null } }))
      setReo(null)
    }
    if (did) supabase.rpc('roar_reorder', { room: room.room_id, ids: o.ids, hands: o.hands }).then(({ error }) => {
      if (!error || gone) return
      setMsgs((all) => all.map((x) => (old.has(x.id) ? { ...x, ...old.get(x.id) } : x)))
      setErr('The order was not saved. Try again.')
    })
  }
  const reoNow = useRef(null)
  reoNow.current = reo
  const reoLast = useRef(null)
  reoLast.current = reoEnd
  useReorder(scrollRef, reo, setReo, () => reoLast.current())
  useEffect(() => () => reoLast.current(true), []) // left with a slide or by a notification: what was dragged stays dragged
  useLayoutEffect(() => {
    const a = pickAnchor.current, sc = scrollRef.current
    pickAnchor.current = null
    if (!a || !sc) return
    holdNew.current.until = 0
    let stop = false, raf = 0
    const user = () => { stop = true }
    const put = () => {
      if (sc.querySelector('.rdr-ride')) { stop = true; return } // a message in hand (reorder.jsx) moves by the finger alone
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
  hands.current = { onTap, onDouble, onBubble, openMenu, goTo, react, hideForMe, setReplies, flipWide, openPhoto, onCall, setLocView, setOrdView, setCinema, byId, picked, setReplyTo, notSent, setRoaryUp }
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
      if (!bubble || (e.target.closest('a, button, img, video, audio, input, textarea, .quote, .rx') && !e.target.closest('.note, img.pic-img, .link-vid, .unf-out, .cgx, .file.ft, .ry-tnt, .rme'))) return // a round video message and a photo are held like words, a Roary too (Alex, 12 Nov)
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
  // a message slid towards the middle on a phone is answered (Alex, 21 Oct, 27 Dec 2026): mine to the left, another's to the
  // right. It follows the finger, the reply arrow fills in on the side it leaves, and past 56 px letting go starts the reply.
  // Another's starts on the message itself (data-answer, which Chat.jsx's slide-back leaves alone), never at the screen's
  // left edge: from there, and from the empty space beside it, a slide right still goes back
  useEffect(() => {
    const box = scrollRef.current
    if (!box) return undefined
    let g = null
    const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="fi-full" d="' + FULL.reply.props.d + '"/></svg>'
    const start = (e) => {
      g = null
      if (e.touches.length !== 1 || !window.matchMedia('(max-width: 760px)').matches || hands.current.picked) return
      if (e.target.closest?.('.music-main.seekable, .voice-wave.seekable')) return // a song's card is dragged through the song, a voice message that has started through its wave
      const row = e.target.closest?.('[id^="m-"]')
      const msg = row?.querySelector(':scope > .msg')
      const m = row && hands.current.byId[row.id.slice(2)]
      if (!msg || !m || m.deleted_at) return
      const dir = msg.classList.contains('mine') ? -1 : 1
      if (dir > 0 && (e.touches[0].clientX < 30 || !e.target.closest('[data-answer]'))) return
      g = { msg, m, dir, x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', dx: 0, felt: false }
    }
    const move = (e) => {
      if (!g) return
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y
      if (!g.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        g.lock = dx * g.dir > 0 && Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'no'
        if (g.lock === 'x') {
          g.msg.style.transition = 'none'
          g.icon = document.createElement('span')
          g.icon.className = `swipe-reply${g.dir > 0 ? ' from-left' : ''}`
          g.icon.innerHTML = ARROW
          g.msg.parentElement.style.position = 'relative'
          g.msg.parentElement.appendChild(g.icon)
        }
      }
      if (g.lock !== 'x') return
      const a = Math.max(0, dx * g.dir), m = (a > 70 ? 70 + (a - 70) * 0.25 : a) * g.dir // a: how far, whichever the side
      g.dx = a
      g.msg.style.transform = `translate3d(${m}px,0,0)`
      const p = Math.min(1, a / 56)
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
      if (dx >= 56 && !m.pending) hands.current.setReplyTo(m)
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
    const start = find !== null || picked ? 0 : Math.max(0, shownMsgs.length - drawn)
    const list = shownMsgs.map((m, i) => {
      if (i < start) return null
      const prev = shownMsgs[i - 1]
      const quoted = m.reply_to ? byId[m.reply_to] : null
      const rx = reactsOf[m.id]
      const key = [m, prev?.user_id, prev && placeOf(prev), quoted, rx ? JSON.stringify(rx) : '', m.user_id === me.id ? seenBy(m).join() : '',
        !!picked?.includes(m.id), wideIds.has(m.id), hits?.has(m.id) ? `${find}${nowId === m.id ? '*' : ''}` : '', flash === m.id, pinnedSet.has(m.id), replyCount[m.id] || 0, m.file?.groupcall ? `${gcLive === m.file.groupcall.id}|${gcHere}` : '', cgOf.get(m.id) ? `${cgOf.get(m.id).lead.id === m.id ? cgOf.get(m.id).ids : 'in'}|${cgShown(cgOf.get(m.id))}|${cgOf.get(m.id).on}` : '']
      const had = c.rows.get(m.id)
      const el = had && key.every((x, j) => x === had.key[j]) ? had.el : drawMsg(m, i)
      rows.set(m.id, { key, el })
      return el
    })
    c.rows = rows
    return list
  }, [drawn, shownMsgs, peopleLook, picked, prefs, byId, reactsOf, reads, wideIds, find, found, nowId, flash, rolesLook, room.kind, room.room_id, title, autoDl, pinnedSet, replyCount, me, gcLive, gcHere, cgOf, ownerId]) // eslint-disable-line react-hooks/exhaustive-deps
  function drawMsg(m, i) {
          const prev = shownMsgs[i - 1]
          const newDay = !prev || new Date(placeOf(prev)).toDateString() !== new Date(placeOf(m)).toDateString() // the day of its place (reorder.jsx)
          // brought from Telegram under a name that is not a member here: shown as that person's, never as mine
          const ghost = m.file?.imported?.as || ''
          const mine = m.user_id === me.id && !ghost
          const first = newDay || !prev || prev.user_id !== m.user_id || (prev.file?.imported?.as || '') !== ghost || new Date(placeOf(m)) - new Date(placeOf(prev)) > 5 * 60 * 1000
          const who = ghost ? { display_name: ghost } : people[m.user_id]
          const quoted = m.reply_to ? byId[m.reply_to] : null
          const qs = m.reply_to && m.body && !m.deleted_at ? splitQuote(m.body) : null
          const rx = reactsOf[m.id]
          const seen = mine && seenBy(m).length > 0
          const gm = !m.deleted_at && isGifMsg(m), kl = gm && !!klipyOf(m) // a GIF: KLIPY's is a text message whose words are not shown
          const isPicked = picked?.includes(m.id)
          const big = prefs.bigEmoji && m.kind === 'text' && !m.deleted_at && !quoted && (isEmojiOnly(m.body) || !!m.file?.moji)
          const mj = big ? (m.file?.moji ? 1 : mojiCount(m.body)) : 0 // how many of ours, drawn big (RoarMoji)
          const isTransfer = m.kind === 'file' && m.file?.bucket === TRANSFER_BUCKET
          // what the message is, as classes on its bubble, so the themes need no :has() to find it out (Alex, 12 Nov: lighter):
          // rt-b a RoarTransfer card, aud-b a voice message or a song, file-b a file, solo with no words, quote or name over it
          const isAud = m.kind === 'voice' || (m.kind === 'file' && !isTransfer && !m.file?.roartransfer && isAudioFile(m.file))
          const kindCls = `${m.body && /the\s*mad\s*lions/i.test(m.body) ? ' tml-shine' : ''}${m.file?.roartransfer ? ` rt-b${m.file.roartransfer.expires && new Date(m.file.roartransfer.expires) < Date.now() ? ' rt-over' : ''}` : ''}${isAud ? ' aud-b' : ''}${m.kind === 'file' && !isAud && !m.file?.roartransfer && !m.file?.event && !m.file?.location && !m.file?.article && (m.file?.asFile || !/^(image|video)\//.test(m.file?.type || '')) ? ' file-b' : ''}${(!m.body || kl) && !(m.reply_to && byId[m.reply_to] && !byId[m.reply_to].deleted_at) && !(ghost || (m.user_id !== me.id && room.kind === 'group')) ? ' solo' : ''}`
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
                {newDay && <DayLine label={dayLabel(placeOf(m))} onCal={() => setCalOpen(true)} />}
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
                {newDay && <DayLine label={dayLabel(placeOf(m))} onCal={() => setCalOpen(true)} />}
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
                {newDay && <DayLine label={dayLabel(placeOf(m))} onCal={() => setCalOpen(true)} />}
                <div className={`msg-dot${mine ? ' mine' : ''}`}><button type="button" onClick={() => flipDot(m.id)} title="Show" aria-label="Show"><i /></button></div>
              </div>
            )
          }
          // a line in the middle when someone turns Encrypted Chat on or off
          if (m.kind === 'system') {
            return (
              <div key={m.id} id={`m-${m.id}`}>
                {newDay && <DayLine label={dayLabel(placeOf(m))} onCal={() => setCalOpen(true)} />}
                <div className={`sys-note${/ a Roary$/.test(m.body) ? ' ry-note' : ''}`}><span>{/ a Roary$/.test(m.body) ? I.eye : / with the link$/.test(m.body) ? I.person : m.body === E2E_OFF ? I.unlock : I.lock}<b>{mine ? 'You' : nameOf(who)}</b><span>{systemText(m.body)}</span>{mine && / a Roary$/.test(m.body) && <span>{room.kind === 'group' ? 'Everyone here was told.' : 'They were told.'}</span>}{m.body === 'asks to join with the link' && room.role === 'admin' ? <AskIn room={room.room_id} id={m.user_id} known={!!who} /> : <small>{timeOf(m.created_at)}</small>}<button type="button" className="sys-x" onClick={() => hands.current.hideForMe(m)} aria-label="Delete for Me" title="Delete for Me">{I.x}</button></span></div>
              </div>
            )
          }
          // the time and its marks; a file keeps them in its own row, beside the size (FileTile)
          const metaEl = <span className="meta">{m.file?.level === 2 && !m.deleted_at && <i className="lvl-mark l2" title="Urgent">‼️</i>}{m.file?.level === 1 && !m.deleted_at && <i className="lvl-mark" title="Important">❗</i>}{m.file?.quiet && !m.deleted_at && <i className="quiet-mark" title="Sent without sound">{I.bellOff}</i>}{m.file?.auto && <i className="auto-mark" title="Sent by auto-reply">Auto-reply · </i>}{m.sealed && !m.deleted_at && <i className="seal-mark" title="Encrypted">{I.lock}</i>}{pinnedSet.has(m.id) && <i className="pin-mark" title="Pinned">{I.pin}</i>}{m.file?.imported && !m.deleted_at && <i className="tgi-mark" title="Imported from Telegram">imported · </i>}{m.edited_at && !m.deleted_at && 'edited · '}{m.moved_from && !m.deleted_at && moveOn && <i className="mv-mark" title={`Moved from ${m.moved_from}`}>moved · </i>}{(m.reordered || (cgLead && cgOn && cg.items.some((x) => x.reordered))) && !m.deleted_at && <i className="rdr-mark" title="Moved up or down by its sender">reordered · </i>}{timeOf(m.created_at)}{m.pending && <i className={`ticks sq-${m.failed ? 'no' : 'wait'}`} title={m.failed ? 'Not sent' : 'Waiting to send'} onClick={() => hands.current.notSent(m)}>{m.failed ? SQ_NO : SQ_WAIT}</i>}{mine && !m.pending && !m.deleted_at && <i className={`ticks${seen ? ' seen' : ''}`} title={seen ? `Seen by ${seenBy(m).map((u) => nameOf(people[u])).join(', ')}` : 'Sent'}>{seen ? I.ticks : I.tick1}</i>}</span>
          let metaIn = false
          return (
            <div key={m.id} id={`m-${m.id}`}>
              {newDay && <DayLine label={dayLabel(placeOf(m))} onCal={() => setCalOpen(true)} />}
              <div className={`msg${mine ? ' mine' : ''}${first ? ' first' : ''}${new Date(m.created_at).getTime() > bornAt.current - 1500 ? ' fresh' : ''}${flash === m.id ? ' flash' : ''}${isPicked ? ' picked' : ''}${hit ? ' hit' : ''}${hit && nowId === m.id ? ' hit-now' : ''}${!mine && !m.deleted_at && mentionsMe(m.body, me, roles) ? ' at-me' : ''}${wide ? ' wide-media' : ''}${(m.file?.post && !m.deleted_at) || topic ? ' nt-msg' : ''}${topic ? ' tp-msg' : ''}`}
                onClick={picked ? undefined : (e) => hands.current.onTap(e, m)}
                // while selecting, a tap anywhere on a message (a photo, a video, a file, a link, its words) only picks it (Alex, 15 Nov)
                onClickCapture={picked ? (e) => { e.preventDefault(); e.stopPropagation(); if (!m.pending) setPicked((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id])) } : undefined}
                onDoubleClick={(e) => { clearTimeout(tapTimer.current); if (hands.current.onBubble(e)) hands.current.onDouble(m, e) }}
                onContextMenu={(e) => { if (hands.current.onBubble(e)) hands.current.openMenu(e, hands.current.byId[e.target.closest?.('[data-cg]')?.dataset.cg] || m) }}>
                {picked && <span className={`tick${isPicked ? ' on' : ''}`} />}
                {!mine && room.kind === 'group' && prefs.faces && (first ? <button type="button" className="who-ava" aria-label={`Chat with ${nameOf(who)}`} onClick={(e) => { e.stopPropagation(); if (!ghost) toDm(m.user_id) }}><Avatar src={who?.avatar_url} name={nameOf(who)} size={30} /></button> : <span className="av-gap" />)}
                <div className="bubble-col" data-answer={!mine && !m.deleted_at ? '' : undefined}>
                  {m.file?.fromPanel && !m.deleted_at && <button type="button" className="msg-hide" onClick={(e) => { e.stopPropagation(); flipDot(m.id) }} title="Fold into a dot" aria-label="Fold into a dot"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 12h12" /></svg></button>}
                  <div className={`bubble${(m.kind === 'image' || isVideo || isGifFile || gm || vOnly) && !m.deleted_at ? ' pic' : ''}${gm ? ' gfx-b' : ''}${vSolo ? ' solo vid-only' : ''}${isVideo && m.file?.round && !m.deleted_at ? ' note-b' : ''}${!m.deleted_at ? kindCls : ''}${isTransfer && !m.deleted_at ? ' transfer-b' : ''}${m.file?.event && !m.deleted_at ? ' event-b' : ''}${m.file?.location && !m.deleted_at ? ' loc-b' : ''}${m.file?.poll && !m.deleted_at ? ' poll-b' : ''}${m.file?.roary && !m.deleted_at ? ' big-emoji ry-big' : ''}${m.file?.capsule && !m.deleted_at ? ' cap-b' : ''}${ord ? ' event-b ord-b' : ''}${m.deleted_at ? ' gone' : ''}${big ? ` big-emoji${oursCount(m.body) ? ` rme-b${oursCount(m.body) > 1 ? ' rme-n' : ''}` : ''}` : ''}${mj ? ` mj-big mj-${Math.min(mj, 3)}` : ''}${isSticker(m.file?.moji) ? ' mj-stk' : ''}${cgLead ? ' cg-lead' : ''}${cgLead && cgOn ? ' cgx-b' : ''}${(m.file?.post && !m.deleted_at) || topic ? ' nt-b' : ''}`}>
                    {cgLead && !picked && find === null && <button type="button" className="cgx-btn" onClick={(e) => { e.stopPropagation(); setCollage(cg.lead, !cg.on) }} title={cg.on ? 'Show one by one' : 'Show as a collage'} aria-label={cg.on ? 'Show one by one' : 'Show as a collage'}>{cg.on ? CG_ROWS : CG_GRID}</button>}
                    {!mine && (room.kind === 'group' || ghost) && first && !big && <b className={`who${!ghost && ownerId && m.user_id === ownerId ? ' who-own' : ''}`} role="button" tabIndex={0} style={{ '--who': colorOf(ghost || m.user_id) }} onClick={(e) => { e.stopPropagation(); if (!ghost) toDm(m.user_id) }}><span className="who-n">{goldName(!ghost && paws?.includes(m.user_id), nameOf(who))}</span>{!ghost && ownerId && m.user_id === ownerId && <i className="who-tag">admin</i>}</b>}
                    {quoted && !quoted.deleted_at && <span className={`quote${qs?.quote ? ' q-part' : ''}`} onClick={(e) => { e.stopPropagation(); hands.current.goTo(quoted.id) }}><b>{quoted.user_id === me.id ? 'You' : nameOf(people[quoted.user_id])}</b><span>{drawMarks(qs?.quote || textOf(quoted))}</span>{qs?.quote && <i className="q-mark" aria-hidden="true">{I.qmark}</i>}</span>}
                    {m.deleted_at ? <i>Message deleted</i>
                      : topic ? <span className={`tp-line man${topic.t ? '' : ' bare'}`}><i />{topic.t && <b><u />{topic.t}<u /></b>}<i /></span>
                      : m.file?.post ? <NoticeView post={m.file.post} who={room.kind === 'group' ? (mine ? 'You' : nameOf(who)) : ''} color={mine ? '' : colorOf(m.user_id)} at={timeOf(m.created_at)} edited={!!m.edited_at} />
                      : m.file?.capsule ? <CapsuleCard id={m.id} cap={m.file.capsule} mine={mine} />
                      : m.file?.roary ? <RoaryCard m={m} me={me.id} group={room.kind === 'group'} onOpen={(x, from) => hands.current.setRoaryUp({ m: x, from })} />
                      : ord ? <OrdinoCard o={ord} onView={() => hands.current.setOrdView(ord)} />
                      : m.file?.poll ? <Suspense fallback={<div className="poll pl-wait"><b>Poll</b></div>}><PollCard id={m.id} me={me.id} people={people} canStop={room.kind === 'group' && room.role === 'admin'} onError={(t) => setErr(t)} /></Suspense>
                      : m.file?.live ? <Suspense fallback={LOC_WAIT}><LiveCard id={m.id} first={m.file.location} mine={mine} onOpen={(loc) => hands.current.setLocView(loc)} /></Suspense>
                      : m.file?.location ? <Suspense fallback={LOC_WAIT}><LocationCard loc={m.file.location} onOpen={() => hands.current.setLocView(m.file.location)} /></Suspense>
                      : m.file?.roartransfer ? <BundleCard t={m.file.roartransfer} from={title} onCinema={hands.current.setCinema} onView={(f) => setViewer({ items: [{ url: f.url, type: f.type, name: f.name, who: mine ? 'You' : nameOf(who), at: m.created_at }], index: 0 })} />
                      : m.file?.contact ? <SharedContact c={m.file.contact} person={people[m.file.contact.id]} />
                      : m.file?.groupcall?.link ? <LinkCallCard id={m.file.groupcall.id} who={mine ? 'You' : nameOf(who)} onJoin={() => joinCall(m.file.groupcall.id, false, 'Call')} />
                      : m.file?.groupcall ? <GroupCallCard who={mine ? 'You' : nameOf(who)} live={gcLive === m.file.groupcall.id} here={gcLive === m.file.groupcall.id ? gcHere : 0} onJoin={() => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: room.room_id, id: m.file.groupcall.id, video: false } }))} />
                      : m.file?.event ? <EventCard ev={m.file.event} sent={m.created_at} who={title} onJoin={(v) => (room.kind === 'group' ? startGroupCall(room.room_id, v) : hands.current.onCall(v))} />
                      : cgLead && cgOn ? <Collage items={cg.items} onOpen={(x) => hands.current.openPhoto(x)} />
                      : gm ? <GifTile m={m} still={prefs.autoplayGifs === false || !autoDl} />
                      : m.kind === 'image' || isGifFile ? (m.file?.editedCopy ? <span className="ecopy-wrap"><span className="ecopy">{I.edit}Edited copy</span><Pic file={m.file} auto={autoDl} still={isGifFile && prefs.autoplayGifs === false} gif={isGifFile} onOpen={(u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m))} /></span> : <Pic file={m.file} auto={autoDl} still={isGifFile && prefs.autoplayGifs === false} gif={isGifFile} onOpen={(u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m))} />)
                      : m.kind === 'voice' ? <span className="wd-voice"><AudioNote file={m.file} mine={mine} sentAt={m.created_at} /><Words m={m} /></span>
                      : isTransfer ? <TransferTile file={m.file} onCinema={hands.current.setCinema} />
                      : isVideo && m.file?.round ? <NoteTile file={m.file} />
                      : isVideo ? <VideoTile file={m.file} auto={autoDl} play={prefs.autoplayVideos} wide={wide} onWide={() => hands.current.flipWide(m.id)} onCinema={hands.current.setCinema} onOpen={() => hands.current.openPhoto(m)} />
                      : m.kind === 'file' && isAudioFile(m.file) ? <MusicTile file={m.file} from={title} roomId={room.room_id} />
                      : m.kind === 'file' ? (metaIn = true) && <FileTile file={m.file} meta={metaEl} onPdf={(url) => setPdfView({ url, name: m.file?.name })} onView={(url) => setViewer({ items: [{ url, type: m.file?.type, name: m.file?.name, who: mine ? 'You' : nameOf(who), at: m.created_at, m }], index: 0 })} />
                      : null}
                    {!m.deleted_at && m.file?.moji && <span className="text"><Moji k={m.file.moji} /></span>}
                    {!m.deleted_at && m.body && !vOnly && !kl && !m.file?.moji && !m.file?.event && !m.file?.location && !m.file?.roartransfer && !m.file?.poll && !m.file?.capsule && !m.file?.roary && !m.file?.contact && !m.file?.post && !topic && !ord && <span className="text" ref={fitText} style={m.file?.align ? { display: 'block', textAlign: m.file.align } : undefined}>{formatText(qs ? qs.rest : m.body, hit && findRx ? markFound : withMentions)}</span>}
                    {!m.deleted_at && m.kind === 'text' && !m.file?.roary && !kl && <Words m={m} />}
                    {!m.deleted_at && m.sealed && !m.body && <span className="text sealed-none">{m.locked ? 'Encrypted message. This device has no key for it.' : 'Opening…'}</span>}
                    {!vlink && !m.deleted_at && m.kind === 'text' && !m.sealed && !m.file && !m.no_preview && firstUrl(m.body) && <LinkCard url={firstUrl(m.body)} part="in" />}
                    {vOnly && <LinkVideo link={vlink} onCinema={(it) => hands.current.setCinema({ ...it, m, who: m.user_id === me.id ? 'You' : nameOf(people[m.user_id]), at: m.created_at })} />}
                    {/* reactions inside the bubble, on its outer side (Alex, 15 Nov: "never towards the middle, and inside the frame") */}
                    {(rx || replyCount[m.id]) && (
                      <span className="rx rx-in">
                        {rx && Object.entries(rx).map(([e, v]) => <button key={e} type="button" data-rx={e} className={v.mine ? 'on' : ''} title={v.who.map((u) => (u === me.id ? 'You' : nameOf(people[u]))).join(', ')} onClick={(ev) => { ev.stopPropagation(); hands.current.react(m, e) }}>{rxPic(e) ? <RxPic e={e} /> : mojiOf(e) ? <Moji e={e} /> : e}{v.n > 1 && <small>{v.n}</small>}</button>)}
                        {replyCount[m.id] > 0 && <button type="button" className="rx-replies" onClick={(ev) => { ev.stopPropagation(); hands.current.setReplies(m) }}>{I.reply}<small>{replyCount[m.id]}</small></button>}
                      </span>
                    )}
                    {!metaIn && metaEl}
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
  // contains: a touch in the editor, a viewer or a sheet over the chat reaches here too (React passes it up from a portal),
  // and a drag on the video's strip turned the chat under it (Alex, 24 Dec 2026)
  return (
    <div onTouchStart={chanSwipeOn ? (e) => { const t = e.touches[0]; chanTouch.current = e.touches.length === 1 && e.currentTarget.contains(e.target) && !e.target.closest('.bubble, [data-answer], input, textarea, .menu, .seg, .compose-wrap') ? { x: t.clientX, y: t.clientY, at: Date.now() } : null } : undefined}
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
          {DROP_ZONES.filter(([k]) => k !== 'rt' || transferOn).map(([k, ic, t]) => (
            <div key={k} className={`dz3-z${dropZ === k ? ' on' : ''}`} onDragOver={(e) => { e.stopPropagation(); dragOver(e, k) }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); dropTo([...(e.dataTransfer.files || [])], k) }}>
              {k === 'rt' ? <TransferMark /> : <><i>{ic}</i><b>{t}</b></>}
            </div>
          ))}
        </div>
      )}
      <header className={`room-head${callsOpen ? ' calls-open' : ''}${assetsAside ? ' has-proj' : ''}`}>
        <button type="button" className="round back" onClick={onBack} aria-label="Back" data-back="">{svg(<path strokeWidth="2.4" d="M15 5l-7 7 7 7" />)}</button>
        {(
          <>
            <button type="button" className="head-card" onClick={onInfo} title="Info">
              {/* the profile picture, large, tilted and faint, behind the name (Alex, 17 Oct) */}
              {(room.kind === 'group' ? room.avatar_url : other?.avatar_url) && <i className="head-bg" aria-hidden="true" style={{ backgroundImage: `url("${room.kind === 'group' ? room.avatar_url : other?.avatar_url}")` }} />}
              <Avatar src={room.kind === 'group' ? room.avatar_url : other?.avatar_url} name={title} size={40} group={room.kind === 'group'} saved={isSavedRoom(room, me.id)} online={dotOf(other)} />
              <span className="head-text"><strong>{sealOn && <i className="head-lock" title="Encrypted Chat is on">{I.lock}</i>}{goldName(room.kind === 'direct' && other && paws?.includes(other.id), title)}{official && OFFICIAL}{room.kind !== 'group' && batteryText(other) && <i className={`head-batt${other?.battery_charging ? ' charging' : ''}`} title="Battery">{batteryText(other)}</i>}{room.kind !== 'group' && onComputer(other) && <i className="head-batt head-pc" title="On a computer" aria-label="On a computer">{PC_I}</i>}</strong>{typingSub ? <small className="head-typing">{typingSub}<i /><i /><i /></small> : sub && <small>{sub}</small>}</span>
            </button>
            {callsOn && <button type="button" className="round" onClick={() => onCall(false)} aria-label="Voice call" title="Voice call">{I.phone}</button>}
            {callsOn && <button type="button" className="round head-video" onClick={() => onCall(true)} aria-label="Video call" title="Video call">{I.video}</button>}
            <button type="button" className="round head-find" onClick={() => { setFind(''); setFindAt(0) }} aria-label="Search in this chat" title="Search in this chat">{I.search}</button>
            {/* on a phone the chat list (with its Tasks button) is another screen, so Tasks is here too */}
            {onTasks && <button type="button" className="round tasks-btn only-phone" onClick={onTasks} aria-label="Tasks" title="Tasks">{I.tasks}{tasksCount > 0 && <i>{tasksCount > 99 ? '99+' : tasksCount}</i>}</button>}
            {/* a project on a phone: the gold button between the name and the picture opens the project's page (Alex, 22 Nov) */}
            {assetsAside && <span className="prw-sw2 head-sw" role="tablist"><button type="button" className="on" onClick={onInfo} title="Info"><span className="head-sw-name">{proArtist || title}</span></button><button type="button" onClick={() => window.dispatchEvent(new CustomEvent('roarme-pro-open', { detail: { room: room.room_id } }))}><span className="prw-gold">Project</span></button></span>}
            {/* a project on a computer: a round glass button (a window with its right panel, as Safari's sidebar sign; Alex, 22 Nov: "no colour, glass") shows or hides the Workspace at the right (Alex, 22 Nov: the name opens the profile again) */}
            {assetsAside && <button type="button" className={`round head-ws${wsOpen ? ' ws-open' : ''}`} onClick={() => (POP_ROOM ? wsDock() : window.dispatchEvent(new Event('roarme-pro-toggle')))} aria-label={wsOpen ? 'Hide the Workspace' : 'Show the Workspace'} title={wsOpen ? 'Hide the Workspace' : 'Show the Workspace'}>{svg(wsOpen ? FULL.panelOn : FULL.panel)}</button>}
            {nowBarHere && nowShut && !picked && <NowMini onShow={() => { haptic(6); player.open() }} />}
            {pinned && !picked && <button type="button" className="round pin-mini" onClick={openPins} aria-label="Pinned messages" title="Pinned messages">{I.pin}{pinNew && <i />}</button>}
            <span className="plus-wrap">
              {/* Halo shows the picture here, round, in place of ⋯ (Alex, 12 Nov, from a picture he sent); it opens the profile, as the name does */}
              <button type="button" className="head-ava" onClick={() => { if (ohm) { haptic(6); setHandMenu((v) => !v) } else if (isSavedRoom(room, me.id) || !callsOn) onInfo(); else setCallsOpen(true) }} aria-label={isSavedRoom(room, me.id) || !callsOn ? 'Info' : 'Call'} title={isSavedRoom(room, me.id) || !callsOn ? 'Info' : 'Call'}><Avatar src={room.kind === 'group' ? room.avatar_url : other?.avatar_url} name={title} size={44} group={room.kind === 'group'} saved={isSavedRoom(room, me.id)} /></button>
              <span className="head-calls" aria-hidden={!callsOpen}>
                <button type="button" onClick={() => { setCallsOpen(false); onCall(false) }} aria-label="Voice call" title="Voice call" tabIndex={callsOpen ? 0 : -1}>{I.phone}</button>
                <button type="button" onClick={() => { setCallsOpen(false); onCall(true) }} aria-label="Video call" title="Video call" tabIndex={callsOpen ? 0 : -1}>{I.video}</button>
              </span>
              {ohm && handMenu && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setHandMenu(false)} />
                  <div className="menu ohm-menu" onClick={() => setHandMenu(false)}>
                    {/* the nearest to the thumb is the last one */}
                    {!projChans && !room.project && !chans && !sealOn && <button type="button" onClick={newTopic}>{I.plus}<span>New Topic</span></button>}
                    <button type="button" onClick={() => setMedia(true)}>{I.image}<span>Photos, videos & files</span></button>
                    <button type="button" onClick={onInfo}>{I.info}<span>Info</span></button>
                    <button type="button" onClick={() => { setFind(''); setFindAt(0) }}>{I.search}<span>Search</span></button>
                    {callsOn && !isSavedRoom(room, me.id) && <button type="button" onClick={() => onCall(true)}>{I.video}<span>Video call</span></button>}
                    {callsOn && !isSavedRoom(room, me.id) && <button type="button" onClick={() => onCall(false)}>{I.phone}<span>Voice call</span></button>}
                  </div>
                </>
              )}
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
                    {callsOn && <button type="button" onClick={() => { setHeadMenu(false); onCall(true) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.video}<span>Video</span></button>}
                    {callsOn && room.kind !== 'group' && <button type="button" onClick={() => { setHeadMenu(false); setSchedOpen(true) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHeadSub('') }}>{I.timer}<span>Schedule Call</span></button>}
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
      {!projChans && !room.project && !chans && !sealOn && find === null && !picked && !me.guest && (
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

      {me.guest && find === null && <GuestBar />}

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
              <button type="button" className="round" disabled={!picked.length || pickedMsgs.some(keptHere)} onClick={() => setForward(pickedMsgs)} title="Forward">{I.forward}</button>
              {moveOn && <button type="button" className="round" disabled={!pickedMsgs.length || !pickedMsgs.every(canMove)} onClick={(e) => { const at = e.currentTarget.getBoundingClientRect(); setPickMove((x) => (x ? null : at)) }} title="Move to Topic" aria-label="Move to Topic">{MOVE_I}</button>}
              <button type="button" className="round danger" disabled={!pickedMsgs.some((m) => m.user_id === me.id)} onClick={() => { remove(pickedMsgs); pickEnd() }} title="Delete yours">{I.trash}</button>
            </span>
          </div>
        </footer>
      ) : blocked ? (
        <footer className="compose-wrap"><div className="bar blocked-bar"><span>You blocked {title}. They cannot message or call you.</span><button type="button" className="link" onClick={onUnblock}>Unblock</button></div></footer>
      ) : room.request ? (
        <footer className="compose-wrap">
          <div className="req-bar">
            <p>{`${title} wants to message you. They will not know you have read this until you accept.`}</p>
            <div className="req-acts"><button type="button" className="req-no" onClick={() => onAnswer(false)}>Block</button><button type="button" className="req-yes" onClick={() => onAnswer(true)}>Accept</button></div>
          </div>
        </footer>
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
            {gifMake && (
              <Suspense fallback={null}>
                <PhotoSend files={gifMake.files} canGif gifOn caption={gifMake.cap} setCaption={(c) => setGifMake((x) => (x ? { ...x, cap: typeof c === 'function' ? c(x.cap) : c } : x))} onBack={() => setGifMake(null)}
                  onReplace={(i, nf) => setGifMake((x) => (x ? { ...x, files: [nf] } : x))}
                  onSend={(kept, compress) => { const c = gifMake; setGifMake(null); if (kept[0]) sendFiles(kept, c.cap.trim(), compress) }} />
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
            {!editing && !sealOn && <button type="button" className="round" onClick={() => { attachCam.current = true; setAttach([]) }} aria-label="Photo, video or file" title="Add Media">{I.plus}</button>}
            {!editing && !sealOn && transferOn && <button type="button" className={`round compose-transfer${transferHidden ? ' busy' : ''}`} onClick={() => { setTransferOpen(true); setTransferHidden(false) }} aria-label="RoarTransfer" data-tip="transfer" title={transferHidden ? `RoarTransfer: uploading, ${Math.round(transferPct * 100)}%` : 'RoarTransfer'}>{I.transfer}{transferHidden && <i className="rt-pct">{Math.round(transferPct * 100)}%</i>}</button>}
            {/* the $ (Alex, 22 Nov): only in PROjects, My Payment and Expenses straight to the Production Hub */}
            {!editing && !sealOn && payOn && <PayButton room={room} toast={toast} />}
            <span className={`compose-box${replyTo || editing ? ' has-ref' : ''}${sched.list.length ? ' cmt-far' : ''}`}>
              {ownMenu && pasteUp && !sel && !barUp && (
                <span className="clip-row clip-solo" role="menu" aria-label="Edit" onMouseDown={(e) => e.preventDefault()}>
                  {fixBtns}
                  <button type="button" onClick={() => { setPasteUp(false); clip('paste') }}>Paste</button>
                </span>
              )}
              {fmtShown && (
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
              {ourHit && <EmojiRow box={inputRef} text={text} hit={ourHit} high={fmtShown} onPick={putOurs} />}
              <OursOver box={inputRef} text={text} />
              <textarea ref={inputRef} rows={1} value={text} style={boxAlign !== 'left' ? { textAlign: boxAlign } : undefined} enterKeyHint={onPhone() && !prefs.enterSendsPhone ? 'enter' : 'send'} spellCheck={prefs.spell} autoCorrect={prefs.spell ? 'on' : 'off'}
                onChange={(e) => { setPasteUp(false); spellAsk.current++; setFix(null); typeIn(e.target, e.target.value); setCaret(e.target.selectionStart); if (e.target.value.trim()) sendTyping(room.room_id, me.id) }} onKeyUp={(e) => setCaret(e.currentTarget.selectionStart)} onClick={(e) => { setCaret(e.currentTarget.selectionStart); if (ownMenu && Date.now() - focusAt.current > 350 && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) setPasteUp((v) => !v); if (e.currentTarget.selectionStart === e.currentTarget.selectionEnd) spellAt(e.currentTarget.selectionStart, e.currentTarget.selectionEnd) }} onKeyDown={onKey}
                onTouchStart={() => { if (!ownMenu) return; clearTimeout(holdPaste.current); holdPaste.current = setTimeout(() => { const el = inputRef.current; if (el && el.selectionStart === el.selectionEnd) { haptic(12); setPasteUp(true) } }, 500) }} onTouchMove={() => clearTimeout(holdPaste.current)} onTouchEnd={() => clearTimeout(holdPaste.current)}
                onSelect={(e) => readSel(e.currentTarget)} onFocus={() => { emoAt.current = null; focusAt.current = Date.now(); setBoxIn(true); setGifOpen(false); if (ownMenu) clipNative('set', { off: true }).catch(() => {}) }} onCopy={() => setMenuUp(false)} onCut={() => setMenuUp(false)}
                onBlur={() => { setSel(null); setPasteUp(false); spellAsk.current++; setFix(null); selNow.current = null; setMenuUp(false); if (ownMenu) clipNative('set', { off: false }).catch(() => {}); setFmtOpen(false); setTimeout(() => { if (Date.now() - barHold.current > 600 && document.activeElement !== inputRef.current) setBoxIn(false) }, 160) }}
                onCompositionStart={(e) => { composing.current = e.currentTarget.selectionStart }}
                onCompositionEnd={(e) => { const from = composing.current, el = e.currentTarget, v = el.value, to = el.selectionStart; composing.current = null; if (!typeMarks.length || from == null || to <= from) return; let t = v, a = from, b = to; for (const k of typeMarks) { const r = markName(t, a, b, k); t = r.text; a = r.a; b = r.b } setText(t); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = b; setCaret(b) }) }}
                onPaste={(e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); if (sealOn) setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.'); else setAttach(f) } }}
                disabled={!!sealOn && !keyOk} placeholder={sealOn ? 'Encrypted message…' : 'Write a message…'} />
              {tall && !sealOn && <button type="button" className="compose-grow" onMouseDown={(e) => e.preventDefault()} onClick={() => setWriter(true)} aria-label="Write in full screen" title="Write in full screen">{GROW_ON}</button>}
              {sched.list.length > 0 && <button type="button" className="sched-btn" onClick={() => setSchedList(true)} aria-label="Scheduled Messages" title="Scheduled Messages">{I.timer}<i>{sched.list.length}</i></button>}
              {/* emoji, Aa and the lock, always there (Alex, 27 Dec 2026) */}
              <ComposeTools sealed={!!sealOn} emo={gifOpen} fmt={barUp || typeMarks.length > 0} bar={fmtShown} faceRef={gifBtn} onFmt={flipBar} onSeal={() => (sealOn ? turnOff() : askSeal())}
                onEmo={() => { if (gifOpen) shutEmoji(); else { if (onPhone()) inputRef.current?.blur(); setGifOpen(true) } }} />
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
                  onClick={(e) => { if (e.detail === 0) (recMode === 'roary' ? openRoaryCam() : recMode === 'video' ? startVideo(true) : startVoice(true)) }}
                  aria-label={recMode === 'roary' ? 'Roary: hold for the camera, tap for voice' : recMode === 'video' ? (roariesOn ? 'Video message: hold to record, tap for Roary' : 'Video message: hold to record, tap for voice') : 'Voice message: hold to record, tap for video'}
                  title={recMode === 'roary' ? 'Hold for a Roary · Tap for voice' : recMode === 'video' ? (roariesOn ? 'Hold to record video · Tap for Roary' : 'Hold to record video · Tap for voice') : 'Hold to record · Tap for video'}>{recMode === 'roary' ? <Dynamite /> : recMode === 'video' ? VNOTE_I : I.mic}</button>}
          </div>
        )}
        {gifOpen && !sealOn && (
          <Suspense fallback={null}>
            <GifPick me={me} btn={gifBtn} gifs={!editing && featOn('gifs')} ours={featOn('moji')} onEmoji={putEmoji} onClose={shutEmoji} onError={setErr} onGif={(g) => sendGif(() => gifRow(g))} onMine={(x) => sendGif(() => myGifRow(x, room.room_id))}
              onMake={(f) => { setGifOpen(false); setGifMake({ files: [f], cap: '' }) }} />
          </Suspense>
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
      {roaryCam && <Suspense fallback={null}><RoaryCam onClose={() => setRoaryCam(false)} onSend={roaryGo} /></Suspense>}
      {roaryUp && <Suspense fallback={null}><RoaryView key={roaryUp.m.id} m={roaryUp.m} from={roaryUp.from} onClose={() => setRoaryUp(null)} onSay={toast} /></Suspense>}
      {capOpen && <CapsuleWindow text={text.trim()} onClose={() => setCapOpen(false)} onSend={async ({ words, at, place, face }) => {
        const capsule = at ? { at } : { place: { name: place.name || '', lat: place.lat, lng: place.lng, r: place.r } }
        if (face) capsule.face = true
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: CAPSULE_BODY, file: { capsule } }).select().single()
        if (error) return errText(error)
        const { error: e2 } = await supabase.rpc(face ? 'roar_capsule_put_face' : 'roar_capsule_put', { msg: data.id, words, at, la: place?.lat ?? null, lo: place?.lng ?? null, r: place?.r ?? null })
        if (e2) { await supabase.from('roar_messages').delete().eq('id', data.id); return errText(e2) }
        keepWords(data.id, words)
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
            <RxPick list={rxSix(prefs)} mine={reactsOf[menu.m.id]} onPick={(e, x, y) => { const m = menu.m, on = reactsOf[m.id]?.[e]?.mine; react(m, e); if (!on) rxFly(e, x, y, m.id) }} />
            <div className="menu-list">
              <button type="button" onClick={() => { setReplyTo(menu.m); setMenu(null) }}>{I.reply}<span>Reply</span></button>
              {menu.m.body && !menu.m.file?.roary && !klipyOf(menu.m) && <button type="button" onClick={() => { const b = textOf(menu.m); copy(prefs.copyFormat === false ? plainText(b) : b, 'Text copied'); setMenu(null) }}>{I.copy}<span>Copy Text</span></button>}
              {canWord(menu.m) && <button type="button" onClick={() => { const m = menu.m; setMenu(null); askWords(m, textOf(m)).catch((e) => setErr(e.message)) }}>{canWord(menu.m) === 'voice' ? I.edit : I.translate}<span>{canWord(menu.m) === 'voice' ? 'To Text' : 'Translate'}</span></button>}
              {urlIn(menu.m) && <button type="button" onClick={() => { copy(urlIn(menu.m), 'Link copied'); setMenu(null) }}>{I.link}<span>Copy Link</span></button>}
              {/* Remove Preview (Alex, 5 Dec: "for everyone"): the sender takes the link's picture away for the whole chat */}
              {menu.m.user_id === me.id && menu.m.kind === 'text' && !menu.m.file && !menu.m.sealed && !menu.m.deleted_at && firstUrl(menu.m.body) && <button type="button" onClick={async () => {
                const m = menu.m, off = !m.no_preview
                setMenu(null)
                setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: off } : x)))
                const { error } = await supabase.from('roar_messages').update({ no_preview: off }).eq('id', m.id)
                if (error) { setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: !off } : x))); setErr(errText(error)) }
              }}>{I.image}<span>{menu.m.no_preview ? 'Show Preview' : 'Remove Preview'}</span></button>}
              {(menu.m.kind === 'image' || /^video\//.test(menu.m.file?.type || '')) && <button type="button" onClick={async () => { const m = menu.m; setMenu(null); if (m.file?.size > 8e6) toast('Preparing the file…'); try { await saveMedia({ file: m.file }) } catch (e) { setErr(e.message) } }}>{I.download}<span>Save {menu.m.kind === 'image' ? 'Image' : 'Video'}</span></button>}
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
              {!keptHere(menu.m) && <button type="button" onClick={() => { setForward([menu.m]); setMenu(null) }}>{I.forward}<span>Forward</span></button>}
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
              {!room.request && !blocked && lastFive(msgs, shownMsgs, menu.m, me.id).length > 1 && <button type="button" onClick={() => { const m = menu.m; setMenu(null); reoStart(m) }}>{RDR_I}<span>Reorder</span></button>}
              <button type="button" onClick={() => { pickStart(menu.m.id); setMenu(null) }}>{I.select}<span>Select</span></button>
              {/* who has seen one's own message, then the deletes in one order (Alex, 19 Nov): Report above them,
                  Delete for Me, Delete for Everyone (one's own, or anyone's for an admin), Ask to Delete */}
              {menu.m.user_id === me.id && (
                <>
                  <hr />
                  <div className="menu-seen">
                    <i className="ticks seen">{I.ticks}</i>
                    <span>{room.kind === 'direct' ? (seenBy(menu.m).length ? 'Seen' : 'Not seen yet') : `${seenBy(menu.m).length} Seen`}</span>
                    <span className="menu-faces">{seenBy(menu.m).slice(0, 3).map((u) => <Avatar key={u} src={people[u]?.avatar_url} name={nameOf(people[u])} size={28} />)}</span>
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
      {sealAsk && <SealAsk ask={sealAsk} people={people} onClose={() => setSealAsk(null)} onTurnOn={turnOn} />}
      {attach && <AttachSheet initial={attach} cameraFirst={attachCam.current} meId={me.id} onResend={resend} onClose={() => setAttach(null)} onSend={(f, c, comp, asFile) => sendFiles(f, c, comp, false, { asFile })} onFull={sealOn ? undefined : sendFull}
        onTransfer={transferOn ? () => { setTransferHidden(false); setTransferOpen(true) } : undefined} transferSlot={setTransferSlot}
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
            const wasHidden = transferHiddenRef.current
            transferCard(r, wasHidden ? 'RoarTransfer sent' : '')
            // hidden while it uploaded: nothing more to show, the card is in the chat
            if (wasHidden) { setTransferOpen(false); setTransferHidden(false); setTransferPct(0) }
          }} />
      )}
      {media && <SharedMedia roomId={room.room_id} onClose={() => setMedia(false)} onOpen={async (list, index) => { setMedia(false); const items = await Promise.all(list.map(async (x) => ({ url: await fileLink(x.file), type: x.file?.type, name: x.file?.name, file: x.file }))); setViewer({ items, index }) }} />}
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
                <span className="sure-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{FULL.chats}</svg></span>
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
/* A collage (Alex, 15 Dec 2026, version A of the sample, and Telegram's way for an upright first photo): one large and
   the rest small, under it when it is wide and beside it when it is upright; past what fits, "+N" on the last one. A
   tap opens that photo in the viewer, with the others a slide away. */
const CG_GRID = <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="1.5" y="1.5" width="5.6" height="5.6" rx="1.4" /><rect x="8.9" y="1.5" width="5.6" height="5.6" rx="1.4" /><rect x="1.5" y="8.9" width="5.6" height="5.6" rx="1.4" /><rect x="8.9" y="8.9" width="5.6" height="5.6" rx="1.4" /></svg>
const CG_ROWS = <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="2" y="1.5" width="12" height="5.6" rx="1.4" /><rect x="2" y="8.9" width="12" height="5.6" rx="1.4" /></svg>

// the two signs of the chat's search (Alex, 15 Nov, from Telegram's): a calendar with a lens, a person with a lens
const FIND_DAY = svg(FULL.findDay, 22)
const FIND_WHO = svg(FULL.findPerson, 22)

/* RoarTransfer: a big file kept 3 days, then gone; Download saves it under its own name, a video can play
   with the lights off */
// what a chat keeps is mePro.js chatMax (songs 500 MB until Pro opens), with RoarMe Pro 2 GB; past it a file goes through RoarTransfer
const isBig = (f, viaTransfer) => { const song = isAudioFile({ name: f.name, type: f.type }); return viaTransfer || (f.size > chatMax(song) && !proFile(f, song)) }

const GROW_ON = <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" /></svg>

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
