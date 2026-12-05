import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { createPortal } from 'react-dom';
import { Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { tmlWord } from './tml.js';
import { LinkCard, firstUrl } from './linkCard.js';
import { TRANSFER_BUCKET, USERNAME_RE, thumbOf, videoPoster, cleanUsername, tusUpload, uploadWithProgress, dayLabel, errText, fileLink, fmtBytes, lastSeenText, listTime, nameOf, onlineNow, dotOf, statusOf, shrinkImage, supabase, timeOf, haptic, isIPhone, fold, foldHas, foldKeep, foldRx, appUrl, picLink, picNow } from './lib.js';
import { Avatar, CropModal, FOOT_I, I, Lens, Modal, OnTop, Wordmark, burst, calm, colorOf, setNameColor, svg, useLens, useLiquid } from './ui.js';
import { ASIDE_TABS, OrdinoCard, OrdinoView, ProChip, ProPanel, asideTab, isAsset, isDelivered, ordinoOf, proOk, useProjects, wsAllPatch } from './pro.js';
import { Moji, isSticker, mojify, mojiCount, mojiOf, mojiSend } from './moji.js';
import { REACTIONS, TEXT_SIZES, chime, folderTint, getPrefs, haloish, inThemeLab, isEmojiOnly, setPrefs, swapEmoji, useLocal, usePrefs } from './prefs.js';
import { formatText, hasMark, plainText, splitQuote, toggleMark, withQuote } from './format.js';
import { RecentCalls, useCalls, CALL_EDGE } from './calls.js';
import { stayGet, staySet } from './stay.js';
import { tr } from './i18n.js';
import { E2E_OFF, E2E_ON, endEncrypted, hasStretchKey, isSealed, myDevice, openText, previewText, sealText, startEncrypted, systemText, useEncrypted, useOpened, withoutDevice } from './e2e.js';
// Settings and a profile load only when opened (Alex, 21 Oct: RoarMe lighter at start)
// a part that comes only when opened (Settings, the profile, Tasks) is a file of the version the app started with; once a
// newer version is out that file is gone, and the part opened to nothing (Alex, 12 Nov: "where did the settings go?").
// So a part that cannot be fetched starts RoarMe again on the new version, once, instead of leaving a hole
// Saved Messages (Alex, 5 Dec 2026, "3"): one's chat with oneself, a direct chat whose only member is me (roar_open_saved)
export const isSavedRoom = (r, meId) => !!r && r.kind === 'direct' && (r.members || []).length === 1 && r.members[0] === meId;
const part = (load) => lazy(() => load().catch((e) => {
    try {
        const last = Number(sessionStorage.getItem('roarme-fresh') || 0);
        if (Date.now() - last > 20000) {
            sessionStorage.setItem('roarme-fresh', String(Date.now()));
            window.location.reload();
            return new Promise(() => { });
        }
    }
    catch { /* private window */ }
    throw e;
}));
const Profile = part(() => import('./Profile.js'));
const TasksPanel = part(() => import('./tasks.js').then((m) => ({ default: m.TasksPanel })));
const SettingsMenu = part(() => import('./SettingsPages.js').then((m) => ({ default: m.SettingsMenu })));
const SettingsPage = part(() => import('./SettingsPages.js').then((m) => ({ default: m.SettingsPage })));
// fetched quietly a moment after RoarMe opens, so opening Settings never waits on it (Alex, 21 Oct: the foot bar
// jumped to the top for a second while Settings loaded)
if (typeof window !== 'undefined')
    setTimeout(() => { import('./SettingsPages.js'); import('./Profile.js'); }, 2500);
import { Library, LibrarySide, useLibrary } from './media.js';
import { InviteModal, clearInvite, pendingInvite } from './invite.js';
import { EventCard, ScheduleCall } from './events.js';
import { ScheduleMessage, ScheduledList, useScheduled, whenText } from './scheduled.js';
import { MiniNow, NowPlaying, PlayerSheet, player } from './player.js';
import { PayButton } from './pay.js';
import { fixKept, keepMsgs, keptMsgs, lsGet, lsSet, readMsgs } from './cache.js';
import { onTyping, sendTyping, watchTyping } from './typing.js';
import { MAX_ACCOUNTS, accounts, addAccount, openForAccount, switchAccount } from './accounts.js';
import { inApp, onNotificationTap, onPhone, pushFirstTap, pushSync, setBadge } from './push.js';
import { RoarMeInbox, useInboxCount } from './inbox.js';
import { UpdateCard } from './update.js';
import { useFolderSync } from './folderSync.js';
import { BookCard, BookEdit, BookIO, deleteEntry, entryName, entryText, keptBook, loadBook, saveEntry, sortKey } from './book.js';
import { PhoneContactsTail, PhoneFriends, contactsAvailable } from './phone.js';
// the map and everything about places load only when one is shown (lighter start, 15 Nov)
// Archived in the folder bar is a sign, not a word (Alex, 22 Nov, D of the sample: a drawer)
// Archived as three binders (Alex, 23 Nov, from a picture of three ring binders)
const LiveCard = lazy(() => import('./share.js').then((m) => ({ default: m.LiveCard })));
const LocationCard = lazy(() => import('./share.js').then((m) => ({ default: m.LocationCard })));
const LocationPicker = lazy(() => import('./share.js').then((m) => ({ default: m.LocationPicker })));
const LocationView = lazy(() => import('./share.js').then((m) => ({ default: m.LocationView })));
const PdfView = lazy(() => import('./pdfview.js').then((m) => ({ default: m.PdfView })));
const ChatCalendar = lazy(() => import('./chatCal.js'));
const PhotoSend = lazy(() => import('./photoSend.js').then((m) => ({ default: m.PhotoSend })));
const TelegramImport = lazy(() => import('./tgImport.js').then((m) => ({ default: m.TelegramImport })));
const PollCard = lazy(() => import('./poll.js').then((m) => ({ default: m.PollCard })));
const LOC_WAIT = _jsx("span", { className: "locc", children: _jsx("span", { className: "locc-map" }) });
import { resumeLive, startLive } from './live.js';
import { startBattery, stopBattery, batteryText } from './battery.js';
import { taskNotice, useTasks } from './taskCore.js';
import { markName, nameHas, useNameMarks } from './fancy.js';
import { POP_ROOM, wsDock, wsFocus, wsWatch } from './wsPop.js';
import { CAPSULE_BODY, CapsuleCard, CapsuleWindow } from './capsule.js';
import { GroupCallBar, GroupCallCard, GroupCallHost, LinkCallCard, joinCall, startGroupCall, useGroupCall } from './groupcall.js';
import { RemindMe, ReminderCards, addReminder, reminderText } from './reminders.js';
import { ReportHost, report } from './report.js';
import { WhatsNewHost, newsLab } from './whatsnew.js';
import { RolesWindow, mentionsMe } from './roles.js';
import { BundleCard, CopyLink, TRANSFER_DAYS, TRANSFER_MAX, TransferMark, TransferWindow } from './transfer.js';
import { useWalls, wallLook } from './walls.js';
import { hubLink, hubStart, proSwitchLoad, proSwitchNow } from './hub.js';
import { EndRow, endsText, setGroupEnd, useGroupEnd } from './groupEnd.js';
import { MAIL_I, MailView, MailWord, mailBackNow, mailCanBack, mailHere, mailHomeNext, mailSwitchNow, openMailFromUnread, syncMailWatch, useMailUnread } from './mail.js';
import { canCompressVideo, compressVideo, isVideoFile, prepareVideo, releaseVideo } from './videoCompress.js';
import { AttachSheet, AudioNote, Cinema, LinkVideo, MusicTile, isAudioFile, MediaViewer, SharedMedia, VideoTile, NoteTile, WallTiles, videoLinkOf, peaksOf } from './extras.js';
// the moving bars while a voice message records (Alex, 16 Oct): not the real sound, a lively stand-in
/* people by @username or name */
function usePeopleSearch(meId) {
    const [q, setQ] = useState('');
    const [hits, setHits] = useState([]);
    useEffect(() => {
        const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '');
        if (t.length < 2) {
            setHits([]);
            return;
        }
        let alive = true;
        const id = setTimeout(async () => {
            const cols = 'id, username, display_name, avatar_url, bio, last_seen, name_color';
            // the people I saved under a name of my own are found by that name too, and come first (Alex, 14 Nov: "a name I
            // have in my contacts does not come up"): the search asked only for their own name and @username
            const [{ data }, { data: mine }] = await Promise.all([
                supabase.from('roar_people').select(cols).or(`username.ilike.${t.toLowerCase()}%,display_name.imatch.${foldRx(t)}`).neq('id', meId).limit(20),
                supabase.from('roar_contacts').select('person, nickname').filter('nickname', 'imatch', foldRx(t)).limit(20),
            ]);
            const named = Object.fromEntries((mine || []).filter((c) => c.person !== meId).map((c) => [c.person, (c.nickname || '').trim()]));
            const need = Object.keys(named).filter((pid) => !(data || []).some((x) => x.id === pid));
            const more = need.length ? (await supabase.from('roar_people').select(cols).in('id', need)).data || [] : [];
            const all = [...more, ...(data || [])].map((x) => (named[x.id] ? { ...x, display_name: named[x.id] } : x));
            all.sort((x, y) => Number(!named[x.id]) - Number(!named[y.id]));
            if (alive)
                setHits(all.slice(0, 20));
        }, 220);
        return () => { alive = false; clearTimeout(id); };
    }, [q, meId]);
    return [q, setQ, hits];
}
/* ---------- the app ---------- */
// Bring a folder's tab whole into sight in the folder bar (Alex, 23 Nov): clear of the bar's left edge and of
// Archived, which is held over the bar's right end, so a tab chosen by a tap or a slide is never half hidden
// a chat opened by the keyboard's arrows keeps the focus off its writing box, so the next arrow moves on (26 Nov)
let arrowOpenAt = 0;
function showTab(btn) {
    const nav = btn?.parentElement;
    if (!nav || nav.classList.contains('tabs-wheel') || nav.scrollWidth <= nav.clientWidth)
        return;
    const room = 10, right = room;
    const l = btn.offsetLeft, r = l + btn.offsetWidth;
    let to = nav.scrollLeft;
    if (l - room < to)
        to = l - room;
    else if (r + right > to + nav.clientWidth)
        to = r + right - nav.clientWidth;
    to = Math.max(0, Math.min(to, nav.scrollWidth - nav.clientWidth));
    if (Math.abs(to - nav.scrollLeft) > 1)
        nav.scrollTo({ left: to, behavior: 'smooth' });
}
export default function Chat({ me, setMe }) {
    const prefs = usePrefs();
    // RoarMe Pro (Alex, 22 Nov): only on the website on a computer for now; the button in the bar at the foot turns it on and off
    // no Pro button any more (Alex, 22 Nov): a group made a project lives in the gold PROJECTS folder and opens its
    // workspace wherever it is opened; every other chat stays the normal chat
    // PROjects is off unless turned on in Settings > PROjects (Alex, 22 Nov: "off for users; whoever wants turns it on")
    const [proSwitch, setProSwitch] = useState(proSwitchNow);
    useEffect(() => { proSwitchLoad(me.id).catch(() => { }); const f = (e) => setProSwitch(!!e.detail); window.addEventListener('roarme-pro-switch', f); return () => window.removeEventListener('roarme-pro-switch', f); }, [me.id]);
    const proOn = proOk() && proSwitch;
    // RoarMail inside RoarMe (Alex, 24 Nov): a hidden switch only he sees (Settings > RoarMail), kept on the device; on, the gold ROARMAIL folder
    const [mailSwitch, setMailSwitch] = useState(mailSwitchNow);
    useEffect(() => { syncMailWatch(); }, []);
    useEffect(() => { const f = (e) => setMailSwitch(!!e.detail); window.addEventListener('roarme-mail-switch', f); return () => window.removeEventListener('roarme-mail-switch', f); }, []);
    const mailOn = mailHere() && mailSwitch && inThemeLab(me); // ROARMAIL only for the admin again (Alex, 26 Nov: "only me, the admin"; it was open to everyone on a phone from 25 Nov)
    newsLab(inThemeLab(me)); // What's New shows the lines of what is still being built only to who sees it
    // every account's unread mail joins the app's Unread (Alex, 24 Nov), counted and fetched ahead in the background
    const mailUn = useMailUnread(mailOn);
    // Tasks only for the admin (Alex, 26 Nov: "take out tasks too"); a saved tasksTab stays, unused, for everyone else
    const tasksOn = !!prefs.tasksTab && inThemeLab(me);
    const proKit = useProjects(me, true);
    // Production Hub: on starting, tie my project groups and bring the hub's new projects in as groups (hub.jsx)
    useEffect(() => { if (proOn)
        hubStart(); }, [proOn]);
    // on a computer a tap on a project chat's name shows or hides the Workspace beside it (Alex, 22 Nov); kept on the device
    const [archOpen, setArchOpen] = useState(() => { try {
        return localStorage.getItem('roarme-proj-arch') === '1';
    }
    catch {
        return false;
    } });
    const [proShut, setProShut] = useState(() => { try {
        return localStorage.getItem('roarme-pro-shut') === '1';
    }
    catch {
        return false;
    } });
    useEffect(() => {
        const f = () => (popActive.current ? wsFocus(activeNow.current) : setProShut((v) => { try {
            localStorage.setItem('roarme-pro-shut', v ? '0' : '1');
        }
        catch { /* private window */ } return !v; }));
        window.addEventListener('roarme-pro-toggle', f);
        return () => window.removeEventListener('roarme-pro-toggle', f);
    }, []);
    // the chat list and the people kept on the device show at once; the cloud's copy follows (cache.js, Alex, 19 Nov)
    const [rooms, setRooms] = useState(() => lsGet(`rooms-${me.id}`) || []);
    const [people, setPeople] = useState(() => { const p = lsGet(`people-${me.id}`) || {}; Object.values(p).forEach((x) => x?.id && setNameColor(x.id, x.name_color)); return p; }); // id -> profile
    useEffect(() => { if (Object.keys(people).length)
        lsSet(`people-${me.id}`, people, 1500); }, [people, me.id]);
    const [blocks, setBlocks] = useState(() => new Set()); // the people I blocked
    const loadBlocks = useCallback(async () => {
        const { data } = await supabase.from('roar_blocks').select('blocked');
        setBlocks(new Set((data || []).map((b) => b.blocked)));
    }, []);
    useEffect(() => { loadBlocks(); }, [loadBlocks]);
    const unblock = async (id) => { await supabase.from('roar_blocks').delete().eq('blocked', id); loadBlocks(); toast('Unblocked'); };
    const [activeId, setActiveId] = useState(() => POP_ROOM || stayGet('chat', ''));
    // the groups whose Workspace stands in a window of its own (desktop apps, src/wsPop.js): the main window leaves it out
    const [poppedWs, setPoppedWs] = useState([]);
    useEffect(() => wsWatch(setPoppedWs), []);
    // the Workspace's own window names its group in the window's title
    useEffect(() => { if (POP_ROOM) {
        const r = roomsRef.current.find((x) => x.room_id === POP_ROOM);
        if (r?.title)
            document.title = `${r.title} · Workspace`;
    } });
    const popActive = useRef(false);
    popActive.current = poppedWs.includes(activeId);
    const activeNow = useRef('');
    activeNow.current = activeId;
    const wsShown = (id) => (POP_ROOM ? true : !proShut && !poppedWs.includes(id));
    // RoarMe always opens on All (Alex, 18 Oct: it opened on Archived, the folder left last time)
    // a pull to refresh comes back to the folder it was on (stay.js; Alex, 25 Nov)
    const [folder, setFolder] = useState(() => stayGet('folder', 'all'));
    // which step ROARMAIL is on, told by MailView (for the bar at the foot inside it)
    const [mailBack2, setMailBack2] = useState(mailCanBack); // a step inside ROARMAIL that can go back (its back is in the head)
    // a mail page that opens with RoarMe (after a pull to refresh it comes back on the same page) says it can go back before
    // this listens, since a child's effects run first (Alex, 26 Nov: "why no back arrow here"): ask once more here
    useEffect(() => { const f = (e) => setMailBack2(!!e.detail); window.addEventListener('roarme-mail-canback', f); setMailBack2(mailCanBack()); return () => window.removeEventListener('roarme-mail-canback', f); }, []);
    const [mailStep, setMailStep] = useState(() => (stayGet('folder') === 'mail' ? stayGet('mail', { s: 'accs' }).s : '')); // MailView tells it before this listens, after a reload
    // ROARMAIL as a place of its own (Alex, 25 Nov: "it slides, as if you enter another environment"): the folder bar
    // steps out while it is open, the chats come back with a slide the other way; the folder left is remembered
    const mailBack = useRef('all');
    const [mailSlide, setMailSlide] = useState('');
    const lastFolder = useRef(folder);
    useEffect(() => {
        const was = lastFolder.current;
        lastFolder.current = folder;
        if (folder === 'mail' && was !== 'mail') {
            mailBack.current = was;
            setMailSlide('in');
        }
        else if (was === 'mail' && folder !== 'mail')
            setMailSlide('out');
        else
            return undefined;
        const t = setTimeout(() => setMailSlide(''), 420);
        return () => clearTimeout(t);
    }, [folder]);
    const [mailEdit, setMailEdit] = useState(false);
    useEffect(() => {
        const f = (e) => setMailStep(e.detail || '');
        const g = (e) => setMailEdit(!!e.detail);
        window.addEventListener('roarme-mail-step', f);
        window.addEventListener('roarme-mail-edit', g);
        return () => { window.removeEventListener('roarme-mail-step', f); window.removeEventListener('roarme-mail-edit', g); };
    }, []);
    // Unread out of the folder bar (Alex, 23 Nov, https://claude.ai/artifact/HE48Bz3Cb4AnaWyP7VxNBo, "πάμε"): while something is
    // unread a round accent button peeks in from the screen's left edge; a slide right on the bar brings it out whole with the
    // number, pushing only the bar's left end; a tap shows the unread chats, a slide left puts it back
    const [uOpen, setUOpen] = useState(false);
    const uTouch = useRef(null);
    const uPop = useRef(null);
    // the folder bar's box is display: contents, so the button is placed from the bar itself: its top and left, and the
    // place where only a sliver of it shows at the screen's edge
    useEffect(() => {
        const n = tabsLens.current, b = uPop.current;
        if (!n || !b)
            return;
        const r = n.getBoundingClientRect();
        b.style.top = `${n.offsetTop + (n.offsetHeight - 44) / 2}px`;
        b.style.setProperty('--u-in', `${n.offsetLeft - (parseFloat(getComputedStyle(n).marginLeft) || 0)}px`);
        b.style.setProperty('--u-peek', `${n.offsetLeft - r.left - 35}px`);
    });
    const [q, setQ] = useState('');
    const [modal, setModal] = useState(''); // '' | newchat | newgroup | info | folders | newfolder | pickfolder
    const [plus, setPlus] = useState(false);
    // the bar at the foot: contacts | calls | chats | settings. A pull to refresh on Contacts comes back to Contacts
    // (Alex, 15 Nov: it landed on Messages)
    const [tab, setTab] = useState(() => stayGet('tab', 'chats'));
    useEffect(() => { staySet('tab', tab); }, [tab]);
    useEffect(() => { staySet('folder', folder); }, [folder]);
    useEffect(() => { staySet('chat', activeId); }, [activeId]);
    // a tapped mail notification (26 Nov, roar-push: room 'mail:<account>|<path>|<uid>'): that very mail in ROARMAIL;
    // one for another account kept here switches to it first
    const mailOnRef = useRef(mailOn);
    mailOnRef.current = mailOn;
    function openMailNote(room, to) {
        const mm = typeof room === 'string' && room.match(/^mail:([^|]+)\|(.+)\|(\d+)$/);
        if (!mm)
            return false;
        if (to && to !== me.id && accounts().some((a) => a.id === to)) {
            switchAccount(to);
            return true;
        }
        if (!mailOnRef.current)
            return true;
        setTab('chats');
        setActiveId(null);
        openMailFromUnread({ account: mm[1], path: mm[2], uid: Number(mm[3]) });
        return true;
    }
    const inMail = mailOn && tab === 'chats' && folder === 'mail' && !!mailStep; // inside ROARMAIL (its head's ⋯ and +)
    const [callsFilter, setCallsFilter] = useState('all'); // Calls: all | missed (the switch in the head, Alex, 14 Nov)
    const [callsEdit, setCallsEdit] = useState(false); // Calls: the head's ⋯ shows a red minus on every call and + becomes Delete All
    const [callsClear, setCallsClear] = useState(0); // Calls: Delete All asks RecentCalls to clear the list
    useEffect(() => { if (tab !== 'calls')
        setCallsEdit(false); }, [tab]);
    const [cq, setCq] = useState(''); // search in Contacts
    const [picking, setPicking] = useState(false);
    const [tabsEdit, setTabsEdit] = useState(false); // the folder tabs being reordered in place, like Telegram (Alex, 21 Oct)
    const [tabDrag, setTabDrag] = useState(null); // { id, dx, order }: the tab under the finger and the order so far
    const [picked, setPicked] = useState([]);
    const [hits, setHits] = useState([]);
    const [myFolders, setMyFolders] = useLocal('roarme-folders', []);
    useFolderSync(me.id); // the same folders on every device (supabase/folders.sql)
    const [hidden, setHidden] = useLocal('roarme-hidden', {});
    // the long-press preview shows a chat on its own wallpaper, as the chat itself does (Alex, 14 Nov: "not white, the
    // background the messages normally have")
    const [chatWalls] = useLocal('roarme-walls', {});
    const allWalls = useWalls(true);
    const lookOf = (rid) => (prefs.frost ? { 'data-bg': 'frost', style: {} } : wallLook(chatWalls[rid] || prefs.background, allWalls, prefs.wallStrength));
    // per device: chats pinned to the top, history cleared, chats marked unread, a mute that ends, drafts
    const [pins, setPins] = useLocal('roarme-pins', []);
    const [cleared, setCleared] = useLocal('roarme-cleared', {});
    const [marked, setMarked] = useLocal('roarme-marked', []);
    const [muteUntil, setMuteUntil] = useLocal('roarme-mute-until', {});
    const [drafts, setDraftsAll] = useLocal('roarme-drafts', {});
    const [roomMenu, setRoomMenu] = useState(null); // { r, x, y, sub }
    // the chat's long-press view leaves as Telegram's (Alex, 22 Nov): a copy of it stays for a moment, the menu drawing
    // back into its corner and the rest fading, while the real one is already gone
    // The chats run on under the list's head and folders and soften there, as a chat's messages do under its head
    // (Alex, 22 Nov, from Telegram's Chats: "like this on the page where the chats are"): the panel is told how far
    // down the list starts (--under), the stylesheet lets it start at the top and fades and blurs it there
    useLayoutEffect(() => {
        const pg = pagerRef.current;
        const side = pg?.closest('.side');
        if (!pg || !side || typeof ResizeObserver === 'undefined')
            return;
        let now = parseFloat(side.style.getPropertyValue('--under')) || 0;
        let raf = 0;
        const put = () => {
            const h = Math.max(0, Math.round(pg.getBoundingClientRect().top - side.getBoundingClientRect().top + now));
            if (Math.abs(h - now) < 1)
                return;
            now = h;
            side.style.setProperty('--under', `${h}px`);
        };
        const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(put); };
        const ro = new ResizeObserver(soon);
        const watch = () => { ro.disconnect(); ro.observe(side); for (const n of side.children)
            if (n !== pg)
                ro.observe(n); for (const n of side.querySelectorAll('.rooms-area > *'))
            if (n !== pg)
                ro.observe(n); soon(); };
        const mo = new MutationObserver(watch);
        mo.observe(side, { childList: true });
        watch();
        put();
        return () => { cancelAnimationFrame(raf); mo.disconnect(); ro.disconnect(); side.style.removeProperty('--under'); };
    }, [tab, !!q.trim()]); // eslint-disable-line react-hooks/exhaustive-deps
    const ctxOn = !!roomMenu;
    useLayoutEffect(() => {
        if (!ctxOn)
            return;
        const el = document.querySelector('.ctx');
        return () => {
            if (!el || calm())
                return;
            const c = el.cloneNode(true);
            c.classList.add('tgm-out');
            c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
            document.body.appendChild(c);
            setTimeout(() => c.remove(), 180);
        };
    }, [ctxOn]);
    const [peek, setPeek] = useState(null); // a chat looked at without opening it
    const [folderMenu, setFolderMenu] = useState(null); // right click on a folder tab: {f, x, y}
    const [folderChats, setFolderChats] = useState(''); // the folder whose chats are being picked
    // the way RoarMe opens (Alex, 16 Oct): the chats slide in from the left, the conversation rises after them
    const [intro, setIntro] = useState(true);
    useEffect(() => { const t = setTimeout(() => setIntro(false), 1400); return () => clearTimeout(t); }, []);
    const [setPage, setSetPage] = useState(() => stayGet('setPage', ''));
    useEffect(() => { staySet('setPage', setPage); }, [setPage]);
    const [folderSeed, setFolderSeed] = useState([]); // chats a new folder starts with
    // a folder is edited on a page of its own in Settings, like Telegram's (Alex, 16 Oct)
    const openFolders = () => { setModal(''); setTab('settings'); setSetPage('folders'); };
    const folderBack = useRef(''); // the screen a folder was opened for editing from: its tick goes back there
    const [folderPick, setFolderPick] = useState(false); // Add Chats from an empty folder opens the chats picker at once
    const editFolder = (id, seed = [], pickNow = false) => { folderBack.current = tab === 'settings' ? '' : tab; setModal(''); setFolderSeed(seed); setFolderPick(pickNow); setTab('settings'); setSetPage(`folder:${id}`); };
    const doneFolder = () => { document.activeElement?.blur?.(); const back = folderBack.current; folderBack.current = ''; if (back) {
        setSetPage('');
        setTab(back);
    }
    else
        setSetPage('folders'); };
    const tabsLens = useLens(`${tab}|${folder}|${prefs.folderTabs}|${prefs.theme}|${myFolders.length}|${!q.trim()}`);
    // the folder tabs fade at the right edge only while more tabs wait past it (Alex, 21 Oct: the last tab looked shaded)
    useEffect(() => {
        const el = tabsLens.current;
        if (!el)
            return undefined;
        const check = () => { if (el.scrollWidth - el.clientWidth - el.scrollLeft > 4)
            el.dataset.more = '';
        else
            delete el.dataset.more; };
        check();
        el.addEventListener('scroll', check, { passive: true });
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => { el.removeEventListener('scroll', check); ro.disconnect(); };
    }, [tab, prefs.folderTabs, myFolders.length, !q.trim()]); // eslint-disable-line react-hooks/exhaustive-deps
    const [tasksOpen, setTasksOpen] = useState(() => { try {
        return localStorage.getItem('roarme-tasks') === '1';
    }
    catch {
        return false;
    } });
    const footLens = useLens(`${tab}|${prefs.callsTab}|${tasksOn}|${picking}|${tasksOpen}|${inMail}|${mailStep}`); // the Settings page open on the right
    useLiquid(footLens, `${tab}|${picking}|${inMail}|${mailStep}`);
    // holding Settings in the bar at the foot (or a right click on it) shows the accounts on this device, to switch in a
    // tap (Alex, 26 Nov, from Telegram's); the tap that ends the hold does not open Settings
    const [accMenu, setAccMenu] = useState(null);
    const accMenuAt = useRef(0);
    const accTimer = useRef(0);
    const openAccMenu = (el) => { const r = el.getBoundingClientRect(); accMenuAt.current = Date.now(); haptic(20); setAccMenu({ right: Math.max(10, window.innerWidth - r.right), bottom: window.innerHeight - r.top + 10 }); };
    const accHold = {
        onPointerDown: (e) => { const el = e.currentTarget; clearTimeout(accTimer.current); accTimer.current = setTimeout(() => openAccMenu(el), 480); },
        onPointerUp: () => clearTimeout(accTimer.current),
        onPointerLeave: () => clearTimeout(accTimer.current),
        onPointerCancel: () => clearTimeout(accTimer.current),
        onContextMenu: (e) => { e.preventDefault(); clearTimeout(accTimer.current); openAccMenu(e.currentTarget); },
    };
    useLiquid(tabsLens, `${tab}|${prefs.folderTabs}|${prefs.theme}|${myFolders.length}|${!q.trim()}`);
    const [groupWith, setGroupWith] = useState(null); // Create Group from a chat starts with that person in it
    const searchRef = useRef(null);
    // the search box hides and comes out when the list is pulled down at its top (Alex, 17 Oct), as on the iPhone
    const [searchOpen, setSearchOpen] = useState(false);
    useEffect(() => { if (folder === 'mail') {
        setSearchOpen(false);
        setQ('');
    } }, [folder]); // eslint-disable-line react-hooks/exhaustive-deps
    const listAtTop = (e) => (e.target.closest?.('.rooms')?.scrollTop || 0) <= 0;
    const searchBusy = () => !!q.trim() || document.activeElement === searchRef.current;
    const onListWheel = (e) => {
        if (e.deltaY < -4 && listAtTop(e))
            setSearchOpen(true);
        else if (e.deltaY > 4 && !searchBusy())
            setSearchOpen(false);
    };
    // on a phone a swipe to the right on an open page (a chat, a Settings page, AllMedia, the RoarMe inbox…) goes back,
    // like Back at its top (Alex, 19 Oct): the page's own Back button is pressed, so it always goes where Back goes
    useEffect(() => {
        let s = null;
        // only what moves sideways itself keeps the slide (a field, a slider, a row that scrolls sideways, a map); buttons, segments
        // and colour dots do not (Alex, 25 Nov, the third time: "swipe left and right does not work on all pages")
        const NO = 'input, textarea, select, [contenteditable="true"], canvas, .map, .leaflet-container, .viewer, .modal-back, .call, .menu, [data-tabs-swipe="mid"], .prw-phone, .chan-swipe';
        const sideScroll = (t, main) => { for (let n = t; n && n !== main; n = n.parentElement) {
            const ox = getComputedStyle(n).overflowX;
            if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 2)
                return true;
        } return false; };
        // the page follows the finger as it slides (Alex, 9 Nov: "with a slide it goes to the menu"), like an iPhone: let go
        // past about 90 px (a quarter of a phone's width), or with a quick flick, and it goes back; let go before, and it
        // springs back into place (Alex, 9 Nov: a third of the screen was too far, a normal slide sprang back)
        const backOf = (main) => [...main.querySelectorAll('[data-back]')].filter((b) => b.offsetParent).pop();
        const reset = (main, animate) => {
            main.style.transition = animate ? 'transform .28s cubic-bezier(.22,1,.36,1), opacity .28s' : '';
            main.style.transform = '';
            main.style.opacity = '';
            if (animate)
                setTimeout(() => { main.style.transition = ''; }, 300);
        };
        const start = (e) => {
            const main = e.target.closest?.('.main');
            const edge = e.touches[0]?.clientX < 30; // from the screen's left edge it always goes back, as on an iPhone
            s = window.matchMedia('(max-width: 760px)').matches && main && e.touches.length === 1 && !e.target.closest(edge ? 'input, textarea, [contenteditable="true"], .modal-back, .viewer, .call' : NO) && (edge || !sideScroll(e.target, main)) && backOf(main)
                ? { main, x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false } : null;
        };
        const move = (e) => {
            if (!s)
                return;
            const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
            if (!s.on) {
                if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
                    s = null;
                    return;
                } // a scroll
                if (dx < 12 || dx < Math.abs(dy) * 1.5 || window.getSelection?.().toString())
                    return;
                s.on = true;
                s.main.style.transition = 'none';
            }
            const w = s.main.offsetWidth || window.innerWidth;
            const d = Math.max(0, dx);
            s.last = d;
            s.main.style.transform = `translate3d(${d}px,0,0)`;
            s.main.style.opacity = String(1 - Math.min(0.35, (d / w) * 0.5));
        };
        const end = (e) => {
            if (!s)
                return;
            const { main, x, y, t, on } = s;
            s = null;
            const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
            const w = main.offsetWidth || window.innerWidth;
            const go = (dx > Math.min(90, w / 4) && dx > Math.abs(dy)) || (dx > 40 && dx > Math.abs(dy) * 1.5 && Date.now() - t < 280);
            if (!go) {
                if (on)
                    reset(main, true);
                return;
            }
            if (on) {
                main.style.transition = 'transform .18s ease-out, opacity .18s';
                main.style.transform = `translate3d(${w}px,0,0)`;
                main.style.opacity = '0.6';
                setTimeout(() => { backOf(main)?.click(); reset(main, false); }, 170);
            }
            else
                backOf(main)?.click();
        };
        const cancel = () => { if (s?.on)
            reset(s.main, true); s = null; };
        // capture phase: a page's own touch handlers (tabs that slide, a row) can no longer keep the slide back from seeing it.
        // The iPhone may cancel a touch it hands to scrolling: a slide already clearly on its way still goes back.
        const o = { passive: true, capture: true };
        const cancelOr = (e) => { if (s?.on && s.last > Math.min(90, (s.main.offsetWidth || window.innerWidth) / 4)) {
            const m = s.main;
            s = null;
            m.style.transition = 'transform .18s ease-out, opacity .18s';
            m.style.transform = `translate3d(${m.offsetWidth || window.innerWidth}px,0,0)`;
            setTimeout(() => { backOf(m)?.click(); reset(m, false); }, 170);
        }
        else
            cancel(e); };
        document.addEventListener('touchstart', start, o);
        document.addEventListener('touchmove', move, o);
        document.addEventListener('touchend', end, o);
        document.addEventListener('touchcancel', cancelOr, o);
        return () => {
            document.removeEventListener('touchstart', start, o);
            document.removeEventListener('touchmove', move, o);
            document.removeEventListener('touchend', end, o);
            document.removeEventListener('touchcancel', cancelOr, o);
        };
    }, []);
    const [pull, setPull] = useState(0); // how far the list is pulled down for a refresh: 0 to 1 (ready), 2 = reloading
    // Contacts pulled down at the top reloads RoarMe, as the chat list does (Alex, 14 Nov): only the people move, the
    // search stays where it is; the arrow fills, let go when it is full
    const [cPull, setCPull] = useState(0);
    const cDrag = useRef(null);
    const cMove = (el, y, ease) => el.querySelectorAll(':scope > :not(.contacts-top)').forEach((c) => { c.style.transition = ease ? 'transform .3s cubic-bezier(.2,.8,.25,1)' : 'none'; c.style.transform = y ? `translate3d(0,${y}px,0)` : ''; });
    const contactsTouch = {
        onTouchStart: (e) => { const el = e.currentTarget; cDrag.current = el.scrollTop <= 0 && e.touches.length === 1 ? { y: e.touches[0].clientY, x: e.touches[0].clientX, p: 0, felt: false } : null; },
        onTouchMove: (e) => {
            const g = cDrag.current;
            if (!g)
                return;
            const dy = e.touches[0].clientY - g.y, dx = e.touches[0].clientX - g.x;
            if (dy <= 0 || Math.abs(dx) > dy) {
                if (g.p || dy < -6) {
                    cMove(e.currentTarget, 0, true);
                    setCPull(0);
                    cDrag.current = null;
                }
                return;
            }
            cMove(e.currentTarget, Math.round(90 * (1 - Math.exp(-dy / 200))), false);
            const p = Math.max(0, Math.min(1.15, (dy - 60) / 130));
            if (p >= 1 && !g.felt) {
                g.felt = true;
                haptic(8);
            }
            g.p = p;
            setCPull(Math.round(p * 20) / 20);
        },
        onTouchEnd: (e) => {
            const g = cDrag.current;
            cDrag.current = null;
            if (!g)
                return;
            cMove(e.currentTarget, 0, true);
            if (g.p >= 1) {
                setCPull(2);
                setTimeout(() => window.location.reload(), 150);
                return;
            }
            setCPull(0);
        },
    };
    // a pull down to refresh on every other page too (Alex, 25 Nov: "wherever I am, a swipe down refreshes and stays on that
    // page"): Settings and its pages, Calls, Media and the rest; the chat list, Contacts and the mail have their own, and a
    // chat, a window, a sheet or a field are left alone. It reloads, and stay.js brings the same page back.
    const [gPull, setGPull] = useState(0);
    useEffect(() => {
        if (!window.matchMedia('(pointer: coarse)').matches)
            return undefined;
        const SKIP = '.rooms-pager, .contacts, .modal-back, .as-sheet, .room-view, .prw-phone, .bw, .lock, .phx, .rpl, .menu, .ctx, input, textarea, select, [contenteditable], .tabs, .foot';
        // inside ROARMAIL past its home (folders, a list, an open mail) the chat list's own pull does not run: this one does
        const OWN = '.rmx:not(.rmx-accl)';
        const scroller = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) {
            const o = getComputedStyle(n).overflowY;
            if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1)
                return n;
        } return document.scrollingElement; };
        let g = null;
        const start = (e) => {
            g = null;
            if (e.touches.length !== 1 || !e.target.closest || !e.target.closest('.app'))
                return;
            if (e.target.closest(SKIP) && !(e.target.closest(OWN) && !e.target.closest('input, textarea, select, [contenteditable], .menu')))
                return;
            const sc = scroller(e.target);
            if (sc && sc.scrollTop > 0)
                return;
            g = { y: e.touches[0].clientY, x: e.touches[0].clientX, p: 0, felt: false, sure: false };
        };
        const move = (e) => {
            if (!g)
                return;
            const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
            // the first moves of a finger wobble a little every way: decide only once it has gone 10 px (Alex, 25 Nov: the pull
            // never caught on the iPhone, its first move was often a pixel sideways or up)
            if (!g.sure) {
                if (Math.abs(dx) < 10 && Math.abs(dy) < 10)
                    return;
                g.sure = true;
            }
            if (dy <= 0 || Math.abs(dx) > dy) {
                if (g.p)
                    setGPull(0);
                g = null;
                return;
            }
            const p = Math.max(0, Math.min(1.15, (dy - 60) / 130));
            if (p >= 1 && !g.felt) {
                g.felt = true;
                haptic(8);
            }
            g.p = p;
            setGPull(Math.round(p * 20) / 20);
        };
        const end = () => { const x = g; g = null; if (!x)
            return; if (x.p >= 1) {
            setGPull(2);
            setTimeout(() => window.location.reload(), 150);
        }
        else
            setGPull(0); };
        // in the capture phase: a page's own touch handlers (a row's slide, the mail's slide) may stop the touch from going up
        const o = { passive: true, capture: true };
        document.addEventListener('touchstart', start, o);
        document.addEventListener('touchmove', move, o);
        document.addEventListener('touchend', end, o);
        document.addEventListener('touchcancel', end, o);
        return () => { document.removeEventListener('touchstart', start, o); document.removeEventListener('touchmove', move, o); document.removeEventListener('touchend', end, o); document.removeEventListener('touchcancel', end, o); };
    }, []);
    const [note, setNote] = useState('');
    const noteTimer = useRef(0);
    // a notice says something was done (Copied, Muted, Pinned, Saved…): a soft tap with it (Alex, 30 Nov: haptics in many places)
    const toast = useCallback((s) => { if (s)
        haptic(6); setNote(s); clearTimeout(noteTimer.current); noteTimer.current = setTimeout(() => setNote(''), 2200); }, []);
    // a file dropped anywhere outside a chat is never opened by the browser itself (it played songs, showed PDFs)
    useEffect(() => {
        const stop = (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files'))
            e.preventDefault(); };
        window.addEventListener('dragover', stop);
        window.addEventListener('drop', stop);
        return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop); };
    }, []);
    // the official RoarMe account (Alex, 19 Oct; supabase/official.sql): a badge beside its name, and its chat from Settings
    const [officialIds, setOfficialIds] = useState([]);
    useEffect(() => { supabase.from('roar_official').select('user_id').then(({ data }) => setOfficialIds((data || []).map((x) => x.user_id))); }, []);
    const [isAdmin, setIsAdmin] = useState(false);
    useEffect(() => { supabase.rpc('roar_is_admin').then(({ data }) => setIsAdmin(data === true)); }, []);
    const [inboxOpen, setInboxOpen] = useState(false);
    const inboxCount = useInboxCount(isAdmin && officialIds.length > 0 && !inboxOpen);
    const openRoarMe = async () => {
        const { data: r, error } = await supabase.rpc('roar_open_direct', { other: officialIds[0] });
        if (error) {
            toast(errText(error));
            return;
        }
        setTab('chats');
        setActiveId(r);
        loadRooms();
    };
    // a copied message link (#m=<chat>/<message>) opens that chat at that message
    const [jump, setJump] = useState('');
    useEffect(() => {
        const go = () => {
            // a call link (#call=<token>, Alex, 15 Nov): into that call
            const cl = window.location.hash.match(/^#call=([A-Za-z0-9_-]{6,40})$/);
            if (cl) {
                history.replaceState(null, '', window.location.pathname);
                supabase.rpc('roar_call_by_link', { t: cl[1] }).then(({ data, error }) => {
                    if (error || !data) {
                        toast('This call link does not work');
                        return;
                    }
                    if (data.ended) {
                        toast('This call has ended');
                        return;
                    }
                    joinCall(data.id, false, 'Call');
                });
                return;
            }
            const mh = window.location.hash.match(/^#c=(mail:[^&]+)(?:&to=([0-9a-f-]{36}))?$/);
            if (mh) {
                history.replaceState(null, '', window.location.pathname);
                openMailNote(decodeURIComponent(mh[1]), mh[2]);
                return;
            }
            const c = window.location.hash.match(/^#c=([0-9a-f-]{36})(?:&to=([0-9a-f-]{36}))?$/);
            if (c && openForAccount(c[2], c[1], me.id)) {
                history.replaceState(null, '', window.location.pathname);
                return;
            }
            if (c) {
                setTab('chats');
                setActiveId(c[1]);
                history.replaceState(null, '', window.location.pathname);
                return;
            }
            const m = window.location.hash.match(/^#m=([0-9a-f-]{36})\/([0-9a-f-]{36})$/);
            if (!m)
                return;
            setTab('chats');
            setActiveId(m[1]);
            setJump(m[2]);
            history.replaceState(null, '', window.location.pathname);
        };
        go();
        window.addEventListener('hashchange', go);
        return () => window.removeEventListener('hashchange', go);
    }, []);
    const clearJump = useCallback(() => setJump(''), []);
    // Media from all chats: its own tab (Alex, 17 Oct); read fresh each time the tab opens
    const [libRoom, setLibRoom] = useState('');
    const [lib, resetLib] = useLibrary(tab === 'media');
    useEffect(() => { if (tab !== 'media')
        resetLib(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
    const libChat = (roomId, msgId) => { setTab('chats'); setActiveId(roomId); setJump(msgId); };
    useEffect(() => { try {
        localStorage.removeItem('roarme-folder');
    }
    catch { /* private window */ } }, []);
    // ⌘K / Ctrl+K: the search
    useEffect(() => {
        const k = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setTab('chats');
                setSearchOpen(true);
                requestAnimationFrame(() => searchRef.current?.focus());
            }
            if ((e.metaKey || e.ctrlKey) && e.key === '/') {
                e.preventDefault();
                setTab('settings');
                setSetPage('keys');
            }
        };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, []);
    // the chats column: 370px at its narrowest, dragged wider by its right edge, remembered (Alex, 15 Oct)
    const [sideW, setSideW] = useState(() => { try {
        return Math.max(370, Number(localStorage.getItem('roarme-side')) || 370);
    }
    catch {
        return 370;
    } });
    const drag = (e) => {
        e.preventDefault();
        const x0 = e.clientX;
        const w0 = sideW;
        const max = () => Math.max(370, Math.min(720, window.innerWidth - 480));
        let w = w0;
        // while dragging only the width moves, once a frame; the app itself is drawn again once, at the end
        const app = e.currentTarget.closest('.app');
        let frame = 0;
        const move = (ev) => {
            w = Math.round(Math.min(max(), Math.max(370, w0 + ev.clientX - x0)));
            if (!frame)
                frame = requestAnimationFrame(() => { frame = 0; app?.style.setProperty('--side-w', `${w}px`); });
        };
        const up = () => {
            cancelAnimationFrame(frame);
            setSideW(w);
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            document.body.classList.remove('resizing');
            try {
                localStorage.setItem('roarme-side', String(w));
            }
            catch { /* private window */ }
        };
        document.body.classList.add('resizing');
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
    };
    const listeners = useRef(new Set());
    const roomsRef = useRef(rooms);
    roomsRef.current = rooms;
    const activeRef = useRef(activeId);
    activeRef.current = activeId;
    const prefsRef = useRef(prefs);
    prefsRef.current = prefs;
    const loadPeople = useCallback(async (ids) => {
        const want = [...new Set(ids)].filter(Boolean);
        if (!want.length)
            return;
        const [{ data }, { data: mine }] = await Promise.all([
            supabase.from('roar_people').select('*').in('id', want),
            supabase.from('roar_contacts').select('person, photo_url, nickname, note').in('person', want),
        ]);
        // what I set for someone, only for me (Alex, 19 Oct: "edit other people's profiles, shown only to them"):
        // my name for them, my photo for them, my note; their own stay in real_name / real_avatar
        const mineOf = Object.fromEntries((mine || []).map((c) => [c.person, c]));
        if (data) {
            data.forEach((x) => {
                setNameColor(x.id, x.name_color);
                const c = mineOf[x.id] || {};
                x.own_photo = !!x.avatar_url;
                x.real_avatar = x.avatar_url;
                x.real_name = x.display_name;
                x.my_photo = c.photo_url || '';
                x.nickname = (c.nickname || '').trim();
                x.my_note = c.note || '';
                if (x.my_photo)
                    x.avatar_url = x.my_photo;
                if (x.nickname)
                    x.display_name = x.nickname;
            });
            // someone who has not changed keeps the same object, and nobody changed means no re-render at all
            setPeople((p) => {
                const fresh = data.filter((x) => JSON.stringify(p[x.id]) !== JSON.stringify(x));
                return fresh.length ? { ...p, ...Object.fromEntries(fresh.map((x) => [x.id, x])) } : p;
            });
        }
    }, []);
    // the roles of one's groups, for @mentions (src/roles.jsx)
    const [roles, setRoles] = useState([]);
    const rolesRef = useRef([]);
    rolesRef.current = roles;
    const seenRooms = useRef(null);
    const freshRooms = useRef(false); // the list has come from the cloud once (the kept copy does not count)
    const savedAsked = useRef(false);
    const loadRoomsRef = useRef(null);
    const loadRooms = useCallback(async () => {
        const { data, error } = await supabase.rpc('roar_my_rooms');
        if (error)
            return;
        const list = data || [];
        // the pinned message of each chat, and the unread messages that mention one (the @ in the list)
        if (list.length) {
            const ids = list.map((r) => r.room_id);
            const [{ data: pins }, { data: men }, { data: rl }] = await Promise.all([
                supabase.from('roar_rooms').select('id, pinned_message_id, auto_delete_hours').in('id', ids),
                supabase.rpc('roar_my_mentions'),
                supabase.from('roar_roles').select('id, room_id, name, user_ids').in('room_id', ids).order('name'),
            ]);
            const pin = Object.fromEntries((pins || []).map((x) => [x.id, x]));
            const at = Object.fromEntries((men || []).map((x) => [x.room_id, x.n]));
            list.forEach((r) => { r.pinned_message_id = pin[r.room_id]?.pinned_message_id || null; r.auto_delete_hours = pin[r.room_id]?.auto_delete_hours || null; r.mentions = at[r.room_id] || 0; });
            setRoles(rl || []);
        }
        lsSet(`rooms-${me.id}`, list);
        freshRooms.current = true;
        // a chat new to this list (a group the Production Hub made, Alex 22 Nov) may already be a project: read the projects again
        const seen = seenRooms.current;
        if (seen && list.some((r) => !seen.has(r.room_id)))
            proKit.reload();
        seenRooms.current = new Set(list.map((r) => r.room_id));
        // Saved Messages is made the first time the list loads without it while Settings > Chats > Show Saved Messages is on
        if (getPrefs().savedChat && !savedAsked.current && !list.some((r) => isSavedRoom(r, me.id))) {
            savedAsked.current = true;
            supabase.rpc('roar_open_saved').then(({ data }) => { if (data)
                setTimeout(() => loadRoomsRef.current?.(), 50); });
        }
        // chats that did not change keep the same object, and an unchanged list leaves the screen alone
        setRooms((old) => {
            const was = Object.fromEntries(old.map((r) => [r.room_id, r]));
            const next = list.map((r) => (was[r.room_id] && JSON.stringify(was[r.room_id]) === JSON.stringify(r) ? was[r.room_id] : r));
            return next.length === old.length && next.every((r, i) => r === old[i]) ? old : next;
        });
        // words Claude wrote for a chat through the Roar connector (roar_drafts, 4 Dec 2026): they go into that chat's
        // writing box as its draft, after anything already there, and leave the cloud; nothing is ever sent by itself
        supabase.from('roar_drafts').select('room_id, body').then(({ data: cd }) => {
            if (!cd?.length)
                return;
            setDraftsAll((d) => { const n = { ...d }; for (const x of cd)
                n[x.room_id] = n[x.room_id]?.trim() ? `${n[x.room_id]}\n\n${x.body}` : x.body; return n; });
            for (const x of cd)
                window.dispatchEvent(new CustomEvent('roarme-cloud-draft', { detail: x }));
            supabase.from('roar_drafts').delete().in('room_id', cd.map((x) => x.room_id)).then(() => { });
        });
        // only people not known yet; the others are refreshed every 90 seconds
        const known = peopleRef.current || {};
        loadPeople(list.flatMap((r) => r.members || []).filter((id) => !known[id]));
    }, [loadPeople, proKit.reload]); // eslint-disable-line react-hooks/exhaustive-deps
    // a burst of messages reloads the list once; a message read in the open chat (the message, then one's own read mark,
    // then the server's echo of it) is one reload too, not two or three (Alex, 21 Oct: lighter)
    const reloadTimer = useRef(0);
    const reloadSoon = useCallback(() => { clearTimeout(reloadTimer.current); reloadTimer.current = setTimeout(loadRooms, 600); }, [loadRooms]);
    loadRoomsRef.current = loadRooms;
    useEffect(() => { loadRooms(); }, [loadRooms]);
    // Saved Messages turned on in Settings: made now if it is not there yet
    useEffect(() => { if (prefs.savedChat) {
        savedAsked.current = false;
        loadRooms();
    } }, [prefs.savedChat]); // eslint-disable-line react-hooks/exhaustive-deps
    // who is writing in which chat, for the list
    const [typingIn, setTypingIn] = useState({});
    useEffect(() => onTyping(setTypingIn), []);
    const roomIdsKey = rooms.map((r) => r.room_id).join(',');
    useEffect(() => { watchTyping(roomIdsKey ? roomIdsKey.split(',') : [], me.id); }, [roomIdsKey, me.id]);
    // opened from someone's invite link: their chat opens by itself, once
    // (also when the iPhone app, already open, is handed a person's link: roarme-invite from invite.jsx takeInviteUrl)
    useEffect(() => {
        const go = () => {
            const u = pendingInvite();
            if (!u)
                return;
            clearInvite();
            if (u === me.username)
                return;
            supabase.from('roar_people').select('id, username, display_name').eq('username', u).maybeSingle().then(async ({ data: p }) => {
                if (!p)
                    return;
                const { data: r, error } = await supabase.rpc('roar_open_direct', { other: p.id });
                if (!error && r) {
                    setTab('chats');
                    setActiveId(r);
                    loadRooms();
                }
            });
        };
        go();
        window.addEventListener('roarme-invite', go);
        return () => window.removeEventListener('roarme-invite', go);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    // online: a heartbeat on one's own profile
    const peopleRef = useRef(people);
    peopleRef.current = people;
    // only while RoarMe is in front of you (shown and focused) do you count as here: then your phone stays quiet for
    // new messages; hidden, in the background or closed, notifications come (Alex, 18 Oct; roar_push_targets)
    useEffect(() => {
        const beat = () => {
            const here = !document.hidden && document.hasFocus();
            const now = Date.now();
            // a short window (35 s, a beat every 20 s): a phone that loses its network while RoarMe is open cannot say it left,
            // so the phone stays quiet only that long (Alex, 4 Dec: "off Wi-Fi, then on, no notification")
            const patch = here ? { last_seen: new Date(now).toISOString(), active_until: new Date(now + 35e3).toISOString() } : { active_until: new Date(now).toISOString() };
            supabase.from('roar_profiles').update(patch).eq('id', me.id).then(() => { });
        };
        beat();
        myDevice(me.id); // this device's keys for Encrypted Chat, made the first time
        const id = setInterval(() => { if (!document.hidden && document.hasFocus())
            beat(); }, 20 * 1000);
        const ppl = setInterval(() => { if (!document.hidden)
            loadPeople(Object.keys(peopleRef.current)); }, 90 * 1000);
        document.addEventListener('visibilitychange', beat);
        window.addEventListener('focus', beat);
        window.addEventListener('blur', beat);
        window.addEventListener('pagehide', beat);
        window.addEventListener('online', beat);
        return () => {
            clearInterval(id);
            clearInterval(ppl);
            window.removeEventListener('online', beat);
            document.removeEventListener('visibilitychange', beat);
            window.removeEventListener('focus', beat);
            window.removeEventListener('blur', beat);
            window.removeEventListener('pagehide', beat);
        };
    }, [me.id, loadPeople]);
    // each chat's own sound settings (Profile's Mute menu, supabase/mute-more.sql): Disable Sound, Customize
    const chatPrefs = useRef({});
    useEffect(() => {
        supabase.from('roar_members').select('*').eq('user_id', me.id).then(({ data }) => {
            const o = {};
            (data || []).forEach((x) => { o[x.room_id] = { silent: !!x.silent, sound: x.sound || '' }; });
            chatPrefs.current = o;
        });
    }, [rooms, me.id]);
    // a sound and a desktop notification when the window is not looking at that chat
    const notifyRef = useRef(null);
    notifyRef.current = (m) => {
        if (POP_ROOM)
            return; // the Workspace's own window stays quiet: the main window tells
        const room = roomsRef.current.find((r) => r.room_id === m.room_id);
        const atMe = mentionsMe(m.body, me, rolesRef.current.filter((g) => g.room_id === m.room_id));
        // a muted chat stays quiet, unless the message mentions you (@you, @all, @here or a role of yours)
        if (room?.muted && !atMe)
            return;
        // Do Not Disturb (Settings > Status, status.jsx): no sound and no banner while it is on
        if (me.presence === 'dnd')
            return;
        if (!document.hidden && activeRef.current === m.room_id)
            return;
        const own = chatPrefs.current[m.room_id];
        if (prefsRef.current.sound && !own?.silent && !m.file?.quiet)
            chime(atMe || Number(m.file?.level) > 0 ? prefsRef.current.urgentSound || 'roar' : own?.sound || undefined); // a mention or an Important / Urgent message takes its own sound (30 Nov)
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted')
            return;
        const who = peopleRef.current[m.user_id];
        const title = room?.kind === 'group' ? `${room.title}` : nameOf(who);
        const body = !prefsRef.current.notifyPreview ? (atMe ? `${nameOf(who)} mentioned you` : 'New message') : (room?.kind === 'group' ? `${nameOf(who)}${atMe ? ' mentioned you' : ''}: ` : '') + (m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? 'File' : plainText(splitQuote(previewText(m.body, m.kind)).rest));
        try {
            const n = new Notification(title, { body: tr(body), icon: who?.avatar_url || './icon.svg', tag: m.room_id });
            n.onclick = () => { window.focus(); setTab('chats'); setActiveId(m.room_id); n.close(); };
        }
        catch { /* not allowed here */ }
    };
    // back after being away (Alex, 17 Oct): what came while RoarMe was closed comes in as notifications on opening,
    // gathered: one per chat ("3 new messages · the last one"), or a single one when many chats have news
    const awayKey = `roarme-here-${me.id}`;
    const awaySince = useRef(null);
    if (awaySince.current === null) {
        try {
            awaySince.current = localStorage.getItem(awayKey) || '';
        }
        catch {
            awaySince.current = '';
        }
    }
    useEffect(() => {
        const mark = () => { try {
            localStorage.setItem(awayKey, new Date().toISOString());
        }
        catch { /* private window */ } };
        mark();
        const id = setInterval(mark, 15e3);
        window.addEventListener('pagehide', mark);
        return () => { clearInterval(id); window.removeEventListener('pagehide', mark); mark(); };
    }, [awayKey]);
    const caughtUp = useRef(false);
    const [namesLate, setNamesLate] = useState(false);
    useEffect(() => { const t = setTimeout(() => setNamesLate(true), 5000); return () => clearTimeout(t); }, []);
    useEffect(() => {
        if (caughtUp.current || !rooms.length)
            return;
        // the first time (no mark yet) only what came in the last day
        const since = awaySince.current || new Date(Date.now() - 864e5).toISOString();
        const missed = rooms.filter((r) => r.unread > 0 && !r.muted && !r.archived && r.last_user !== me.id && r.last_message_at > since);
        const other = (r) => (r.members || []).find((id) => id !== me.id);
        // wait for the names (a few seconds at most)
        if (!namesLate && missed.some((r) => (r.kind === 'direct' && !people[other(r)]) || (r.kind === 'group' && !people[r.last_user])))
            return;
        caughtUp.current = true;
        if (!missed.length)
            return;
        const total = missed.reduce((a, r) => a + r.unread, 0);
        const nameOfRoom = (r) => (r.kind === 'group' ? r.title : nameOf(people[other(r)]));
        const lastOf = (r) => {
            const what = r.last_deleted ? 'Message deleted' : r.last_kind === 'image' ? 'Photo' : r.last_kind === 'voice' ? 'Voice message' : r.last_kind === 'file' ? 'File' : plainText(splitQuote(previewText(r.last_body || '', r.last_kind)).rest);
            return (r.kind === 'group' ? `${nameOf(people[r.last_user])}: ` : '') + tr(what);
        };
        const preview = prefsRef.current.notifyPreview;
        if (me.presence === 'dnd' || POP_ROOM)
            return;
        if (prefsRef.current.sound)
            chime();
        const show = (title, body, icon, roomId) => {
            try {
                const n = new Notification(title, { body, icon: icon || './icon.svg', tag: roomId || 'roarme-away' });
                n.onclick = () => { window.focus(); setTab('chats'); if (roomId)
                    setActiveId(roomId); n.close(); };
                return true;
            }
            catch {
                return false;
            }
        };
        const can = typeof Notification !== 'undefined' && Notification.permission === 'granted';
        const gathered = `${tr(total === 1 ? '1 new message' : `${total} new messages`)} · ${tr(missed.length === 1 ? 'in 1 chat' : `in ${missed.length} chats`)}`;
        if (!can) {
            toast(gathered);
            return;
        }
        if (missed.length > 4) {
            const names = missed.slice(0, 3).map(nameOfRoom).join(', ');
            show(tr('While you were away'), `${gathered}: ${names}${missed.length > 3 ? ` ${tr(`and ${missed.length - 3} more`)}` : ''}`, '', '');
            return;
        }
        missed.forEach((r) => {
            const count = r.unread === 1 ? '' : tr(`${r.unread} new messages`);
            const body = !preview ? tr(r.unread === 1 ? 'New message' : `${r.unread} new messages`) : count ? `${count} · ${lastOf(r)}` : lastOf(r);
            const icon = r.kind === 'group' ? r.avatar_url : people[other(r)]?.avatar_url;
            show(nameOfRoom(r), body, icon, r.room_id);
        });
    }, [rooms, people, namesLate]); // eslint-disable-line react-hooks/exhaustive-deps
    // live: new and changed messages, reactions, rooms one is added to. The link drops in the background or on a bad
    // network and did not come back, so the list missed new messages and their counts (Alex, 21 Nov: "a message came and
    // nothing shows, show how many he sent"): a dropped link is made again (liveTry), and the list is also asked every
    // 20 s while RoarMe is in front, and whenever it comes back
    const [liveTry, setLiveTry] = useState(0);
    // what came while the link was down (no network, the phone asleep) never arrived live, so it was never told: when the
    // list shows a chat with a newer message than the last one told, its newest message is told now (Alex, 4 Dec)
    const notedAt = useRef(null);
    const lostLink = useRef(false);
    useEffect(() => {
        if (!rooms.length || !freshRooms.current)
            return;
        if (!notedAt.current) {
            notedAt.current = Object.fromEntries(rooms.map((r) => [r.room_id, r.last_message_at || '']));
            return;
        }
        // only after the link was lost while RoarMe was in front: in the background the phone's own notification already told
        const lost = lostLink.current;
        if (!document.hidden)
            lostLink.current = false;
        const late = !lost || document.hidden ? [] : rooms.filter((r) => r.unread > 0 && r.last_user && r.last_user !== me.id && r.last_message_at && r.last_message_at > (notedAt.current[r.room_id] || ''));
        rooms.forEach((r) => { if (r.last_message_at && r.last_message_at > (notedAt.current[r.room_id] || ''))
            notedAt.current[r.room_id] = r.last_message_at; });
        late.slice(0, 5).forEach(async (r) => {
            const { data } = await supabase.from('roar_messages').select('*').eq('room_id', r.room_id).is('deleted_at', null).order('created_at', { ascending: false }).limit(1);
            const m = data?.[0];
            if (m && m.user_id !== me.id && !m.file?.imported)
                notifyRef.current(m);
        });
    }, [rooms]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const off = () => { lostLink.current = true; };
        const on = () => { lostLink.current = true; loadRooms(); setLiveTry((n) => n + 1); };
        window.addEventListener('offline', off);
        window.addEventListener('online', on);
        return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on); };
    }, [loadRooms]);
    useEffect(() => {
        const id = setInterval(() => { if (!document.hidden)
            loadRooms(); }, 20000);
        return () => clearInterval(id);
    }, [loadRooms]);
    useEffect(() => {
        let redo = 0;
        const ch = supabase.channel(`roar-${me.id}-${liveTry}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages' }, (ev) => {
            listeners.current.forEach((fn) => fn(ev));
            reloadSoon();
            const m = ev.new;
            if (ev.eventType === 'UPDATE' && m)
                fixKept(m);
            if (ev.eventType === 'INSERT' && m && m.user_id !== me.id && !m.file?.imported) {
                if (notedAt.current)
                    notedAt.current[m.room_id] = m.created_at;
                notifyRef.current(m);
            }
        })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_members', filter: `user_id=eq.${me.id}` }, reloadSoon)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_rooms' }, reloadSoon)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_reactions' }, (ev) => listeners.current.forEach((fn) => fn(ev)))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_pins' }, (ev) => listeners.current.forEach((fn) => fn(ev)))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_roles' }, reloadSoon)
            .subscribe((status) => {
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                if (!document.hidden)
                    lostLink.current = true;
                clearTimeout(redo);
                redo = setTimeout(() => setLiveTry((n) => n + 1), 3000);
            }
            if (status === 'SUBSCRIBED' && liveTry)
                reloadSoon();
        });
        // back in front with a link that is not joined: make it again
        const back = () => { if (!document.hidden && ch.state !== 'joined')
            setLiveTry((n) => n + 1); };
        document.addEventListener('visibilitychange', back);
        return () => { clearTimeout(redo); document.removeEventListener('visibilitychange', back); supabase.removeChannel(ch); };
    }, [me.id, reloadSoon, liveTry]);
    useEffect(() => {
        const ask = () => { pushFirstTap(getPrefs().notifyPreview); };
        document.addEventListener('click', ask, { once: true });
        return () => document.removeEventListener('click', ask);
    }, []);
    const listen = useCallback((fn) => { listeners.current.add(fn); return () => listeners.current.delete(fn); }, []);
    const [songShare, setSongShare] = useState(null); // the song being shared from the big player: { file, roomId, pre }
    const songHold = useRef(null); // that song, kept while New Group is open, so the sheet comes back with the new group ticked
    const titleOf = useCallback((r) => {
        if (!r)
            return '';
        if (r.kind === 'group')
            return r.title;
        if (isSavedRoom(r, me.id))
            return tr('Saved Messages');
        const other = (r.members || []).find((id) => id !== me.id);
        return nameOf(people[other]);
    }, [people, me.id]);
    const otherOf = (r) => (r?.kind === 'direct' ? people[(r.members || []).find((id) => id !== me.id)] : null);
    // a chat deleted from one's list stays away until something new is written in it
    const visible = rooms.filter((r) => (!hidden[r.room_id] || r.last_message_at > hidden[r.room_id]) && (prefs.savedChat || !isSavedRoom(r, me.id)));
    const unreadAll = visible.filter((r) => !r.archived && !r.muted && !(proOn && isDelivered(proKit.map[r.room_id]))).reduce((a, r) => a + (r.unread || 0), 0);
    useEffect(() => {
        document.title = unreadAll ? `(${unreadAll}) RoarMe` : 'RoarMe';
        window.roarDesktop?.setBadge(prefs.badge === false ? 0 : unreadAll); // the count on the app's icon (Mac/Windows app)
        setBadge(prefs.badge === false ? 0 : unreadAll); // and on the Home Screen icon of a phone
    }, [unreadAll, prefs.badge]);
    // notifications with RoarMe closed: the server keeps knowing this phone; a tapped notification opens its chat
    useEffect(() => { pushSync(prefs.notifyPreview); }, [prefs.notifyPreview]);
    useEffect(() => {
        const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker : null;
        if (!sw)
            return undefined;
        const on = (e) => { if (e.data?.roarOpen) {
            if (openMailNote(e.data.roarOpen, e.data.to))
                return;
            if (openForAccount(e.data.to, e.data.roarOpen, me.id))
                return;
            setTab('chats');
            setActiveId(e.data.roarOpen);
        } };
        sw.addEventListener('message', on);
        return () => sw.removeEventListener('message', on);
    }, []);
    useEffect(() => onNotificationTap((room, to) => { if (openMailNote(room, to))
        return; if (openForAccount(to, room, me.id))
        return; setTab('chats'); setActiveId(room); loadRooms(); setTimeout(() => window.dispatchEvent(new Event('roarme-wake')), 60); }), [loadRooms]);
    // the list too, when the app comes back from the background
    useEffect(() => {
        let last = 0;
        const back = () => { if (document.hidden || Date.now() - last < 1500)
            return; last = Date.now(); loadRooms(); };
        document.addEventListener('visibilitychange', back);
        return () => document.removeEventListener('visibilitychange', back);
    }, [loadRooms]);
    // no paw in the menu bar any more (Alex, 18 Oct: "I don't need it"); an app that still shows it puts it away
    useEffect(() => {
        const d = window.roarDesktop;
        if (d?.getSettings)
            d.getSettings().then((s) => { if (s?.tray)
                d.setSetting('tray', false); }).catch(() => { });
    }, []);
    // the folders are the same with Pro on or off (Alex, 22 Nov: "what was made once stays the same; Pro only changes the groups")
    const BUILTIN = [['all', 'All'], ['unread', 'Unread'], ['groups', 'Groups'], ['archived', 'Archived']];
    // PROJECTS, always there (Alex, 22 Nov): not deleted, not renamed; last until it is moved
    // in the order dragged in Settings > Folders (Alex, 16 Oct); a folder not placed yet goes at the end
    const fOrder = prefs.folderOrder || [];
    // Archived is always last, held at the bar's right end, and never moved (Alex, 22 Nov: "stuck on the menu, the names go behind it")
    // Unread is a round dot held at the bar's left end (Alex, 23 Nov), so always first and always there
    const fRank = (id) => { if (id === 'archived')
        return 1e9; if (id === 'unread')
        return -1; const i = fOrder.indexOf(id); return i < 0 ? 1e3 : i; };
    // the ready-made folders can be renamed and, except All, deleted (Alex, 16 Oct)
    const hiddenF = prefs.hiddenFolders || [];
    const allFolders = [...BUILTIN.filter(([id]) => id === 'all' || id === 'unread' || !hiddenF.includes(id)).map(([id, name]) => ({ id, name: prefs.folderNames?.[id] || name })), ...myFolders.map((f) => ({ ...f, custom: true })), ...(proOn ? [{ id: 'projects', name: 'PROjects', fixed: true }] : [])] // ROARMAIL lives in the bar at the foot, right of Messages (Alex, 25 Nov), not among the folders
        .map((f, i) => ({ f, i })).sort((a, b) => fRank(a.f.id) - fRank(b.f.id) || a.i - b.i).map(({ f }) => f);
    const tabsShown = tabDrag?.order ? tabDrag.order.map((id) => allFolders.find((f) => f.id === id)).filter(Boolean) : allFolders;
    const editTabs = tabsEdit || picking;
    // the folder tabs at the foot as a wheel (Alex, 9 Nov): the chosen folder's pill never moves, it sits in the middle and only
    // takes the width of the word over it while the words turn under it; the row goes round (WHEEL_COPIES copies of the
    // folders, the middle one is the real one, and a settled wheel jumps back to it unseen); the folder that settles in the
    // middle is chosen; both edges fade (styles.css .wheel-box, .tabs-wheel, .wheel-pill)
    // Halo keeps its folders at the foot as a plain bar of words, not the wheel (Alex, 12 Nov)
    const tabsDown = prefs.folderTabs === 'bottom' && prefs.theme !== 'glass'; // Glass keeps its folders at the top (Alex, 12 Nov)
    const wheelOn = tabsDown && !q.trim() && !haloish(prefs.theme);
    const wheeling = wheelOn && !editTabs;
    const pillRef = useRef(null);
    const wheelBtns = (nav) => [...nav.querySelectorAll(':scope > button[data-tab]')];
    const nearMid = (nav) => {
        const mid = nav.scrollLeft + nav.clientWidth / 2;
        let best = null, gap = Infinity;
        for (const b of wheelBtns(nav)) {
            const d = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid);
            if (d < gap) {
                gap = d;
                best = b;
            }
        }
        return { best, gap };
    };
    // the word over the pill is the lit one, and the pill takes its width
    const lightMid = (nav, b) => {
        if (!b)
            return;
        for (const x of nav.querySelectorAll(':scope > button.on'))
            if (x !== b)
                x.classList.remove('on');
        b.classList.add('on');
        const p = pillRef.current;
        if (p) {
            p.style.setProperty('--lw', `${b.offsetWidth}px`);
            p.style.setProperty('--lh', `${b.offsetHeight}px`);
        }
    };
    const twinOf = (nav, b) => nav.querySelector(`:scope > button[data-copy="${WHEEL_MID}"][data-tab="${CSS.escape(b.dataset.tab)}"]`) || b;
    // move the row by whole copies so that b's twin in the middle copy stands where b stood: nothing is seen to move
    const toMiddleCopy = (nav, b) => {
        const t = twinOf(nav, b);
        if (t !== b)
            nav.scrollTo({ left: nav.scrollLeft + t.offsetLeft - b.offsetLeft, behavior: 'instant' });
        return t;
    };
    const centreTab = (smooth = true) => {
        const nav = tabsLens.current;
        const b = nav?.querySelector(`:scope > button[data-copy="${WHEEL_MID}"][data-tab="${CSS.escape(folder)}"]`) || nav?.querySelector(':scope > button.on');
        if (!nav || !b)
            return;
        const left = b.offsetLeft + b.offsetWidth / 2 - nav.clientWidth / 2;
        nav.scrollTo({ left, behavior: smooth && Math.abs(left - nav.scrollLeft) < nav.clientWidth ? 'smooth' : 'instant' });
        if (wheeling)
            lightMid(nav, b);
    };
    useLayoutEffect(() => { if (wheeling && tab === 'chats')
        centreTab(false); }, [wheeling, tab]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (wheelOn && tab === 'chats')
        requestAnimationFrame(() => centreTab(true)); }, [folder, wheelOn, tab, myFolders.length]); // eslint-disable-line react-hooks/exhaustive-deps
    const wheelTimer = useRef(0);
    const wheelFrame = useRef(0);
    const onWheelScroll = (e) => {
        if (!wheeling)
            return;
        const nav = e.currentTarget;
        if (!wheelFrame.current)
            wheelFrame.current = requestAnimationFrame(() => { wheelFrame.current = 0; lightMid(nav, nearMid(nav).best); });
        clearTimeout(wheelTimer.current);
        wheelTimer.current = setTimeout(() => {
            const { best, gap } = nearMid(nav);
            if (!best)
                return;
            if (gap > 2) {
                nav.scrollTo({ left: best.offsetLeft + best.offsetWidth / 2 - nav.clientWidth / 2, behavior: 'smooth' });
                return;
            }
            const t = toMiddleCopy(nav, best);
            lightMid(nav, t);
            if (t.dataset.tab !== folder) {
                haptic(8);
                setFolder(t.dataset.tab);
            }
        }, 140);
    };
    // a tab dragged sideways in the bar: it follows the finger and swaps places as it passes a neighbour's middle
    const tabDown = (e, f) => {
        if (!editTabs || (e.button != null && e.button !== 0) || f.id === 'archived' || f.id === 'unread')
            return;
        const nav = tabsLens.current;
        const el = e.currentTarget;
        const tail = tabsShown.some((x) => x.id === 'archived') ? ['archived'] : [];
        const head = tabsShown.some((x) => x.id === 'unread') ? ['unread'] : [];
        let d = { id: f.id, x0: e.clientX, moved: false, order: tabsShown.map((x) => x.id).filter((id) => id !== 'archived' && id !== 'unread'), shift: 0 };
        const move = (ev) => {
            let off = ev.clientX - d.x0 - d.shift;
            if (!d.moved) {
                if (Math.abs(ev.clientX - d.x0) < 6)
                    return;
                d.moved = true;
            }
            ev.preventDefault();
            if (nav) {
                const r = nav.getBoundingClientRect();
                if (ev.clientX < r.left + 30)
                    nav.scrollLeft -= 8;
                else if (ev.clientX > r.right - 30)
                    nav.scrollLeft += 8;
            }
            const btns = [...(nav?.querySelectorAll('button[data-tab]') || [])];
            const at = d.order.indexOf(d.id);
            const next = btns.find((b) => b.dataset.tab === d.order[at + 1]), prev = btns.find((b) => b.dataset.tab === d.order[at - 1]);
            if (next && off > next.offsetWidth / 2) {
                const o = [...d.order];
                [o[at], o[at + 1]] = [o[at + 1], o[at]];
                d.order = o;
                d.shift += next.offsetWidth;
                off -= next.offsetWidth;
            }
            else if (prev && off < -prev.offsetWidth / 2) {
                const o = [...d.order];
                [o[at - 1], o[at]] = [o[at], o[at - 1]];
                d.order = o;
                d.shift -= prev.offsetWidth;
                off += prev.offsetWidth;
            }
            setTabDrag({ id: d.id, dx: off, order: [...head, ...d.order, ...tail] });
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            if (d.moved) {
                setPrefs({ folderOrder: [...head, ...d.order, ...tail] });
                tabSkip.current = Date.now();
            }
            setTabDrag(null);
            d = null;
        };
        el.setPointerCapture?.(e.pointerId);
        window.addEventListener('pointermove', move, { passive: false });
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };
    useEffect(() => { const f = () => setFolder('mail'); window.addEventListener('roarme-mail-open', f); return () => window.removeEventListener('roarme-mail-open', f); }, []);
    useEffect(() => { if (folder !== 'all' && (hiddenF.includes(folder) || (!proOn && (folder === 'projects' || folder === 'direct')) || (!mailOn && folder === 'mail')))
        setFolder('all'); }, [hiddenF.join(), folder, proOn, mailOn]);
    const fits = (r, f) => {
        if (f === 'archived')
            return r.archived;
        if (r.archived)
            return false;
        // a chat marked as unread by hand belongs here too (Alex, 21 Oct), even when its last message is one's own
        if (f === 'unread')
            return r.unread > 0 || marked.includes(r.room_id) || (prefs.folderExtra?.unread || []).includes(r.room_id);
        if (f === 'groups')
            return r.kind === 'group' || (prefs.folderExtra?.groups || []).includes(r.room_id);
        if (f === 'projects')
            return r.kind === 'group' && (!!r.project || !!proKit.map[r.room_id]);
        if (f === 'mail')
            return false;
        const mine = myFolders.find((x) => x.id === f);
        if (mine) {
            if ((mine.exclude || []).includes(r.room_id))
                return false;
            if (mine.rooms.includes(r.room_id))
                return true;
            const t = mine.types || {};
            if (isSavedRoom(r, me.id))
                return false;
            return (!!t.private && r.kind !== 'group') || (!!t.groups && r.kind === 'group');
        }
        return true;
    };
    /* Each chat in one folder only (Settings > Chat Folders, Alex, 21 Oct): an unread chat sits only in Unread, a chat in a
       folder of one's own only there (the first such folder in the tabs' order), a group otherwise only in Groups, and All
       keeps what is left. Archived stays Archived. Off, a chat shows in every folder it fits, as before. */
    const homeOf = (r) => {
        if (r.archived)
            return 'archived';
        if (isSavedRoom(r, me.id))
            return 'all';
        const has = (id) => allFolders.some((f) => f.id === id);
        if (has('unread') && fits(r, 'unread'))
            return 'unread';
        if (proOn && fits(r, 'projects'))
            return 'projects';
        const own = allFolders.find((f) => f.custom && fits(r, f.id));
        if (own)
            return own.id;
        if (has('groups') && fits(r, 'groups'))
            return 'groups';
        return 'all';
    };
    // with each chat in one folder, Unread is the one folder whose chats All shows too (Alex, 21 Nov: "Unread will be the
    // only folder that shows inside All"); a chat read again goes back to its own folder and leaves All
    const inFolder = (r, f) => {
        // a delivered project lives only in PROjects > Archived Projects (Alex, 26 Nov: "nowhere else"); search still finds it
        if (proOn && f !== 'projects' && isDelivered(proKit.map[r.room_id]))
            return false;
        if (!prefs.folderAlone)
            return fits(r, f);
        const home = homeOf(r);
        return home === f || (f === 'all' && home === 'unread');
    };
    // the pinned chats in the order they were pinned, then the rest
    const pinnedFirst = (list) => {
        const sv = list.filter((r) => isSavedRoom(r, me.id));
        const rest = sv.length ? list.filter((r) => !isSavedRoom(r, me.id)) : list;
        return [...sv, ...rest.filter((r) => pins.includes(r.room_id)).sort((a, b) => pins.indexOf(a.room_id) - pins.indexOf(b.room_id)), ...rest.filter((r) => !pins.includes(r.room_id))];
    };
    const shown = useMemo(() => {
        const t = fold(q.trim());
        const list = visible.filter((r) => (t ? fold(titleOf(r)).includes(t) || fold(otherOf(r)?.username).includes(t.replace(/^@/, '')) : inFolder(r, folder)));
        return pinnedFirst(list);
    }, [visible, folder, q, titleOf, myFolders, pins, proKit.map, proOn, prefs.folderExtra, marked, prefs.folderAlone, prefs.folderOrder, hiddenF.join()]); // eslint-disable-line react-hooks/exhaustive-deps
    // the keyboard's arrows on a computer (Alex, 26 Nov): ← → change folder, ↑ ↓ open the chat above or below in the
    // list; plain arrows only while no field has the cursor, Option / Alt + arrow from anywhere, the writing box too
    const arrowsNow = useRef({});
    arrowsNow.current = { tab, folder, shown, activeId, modal, folders: tabsShown.filter((f) => f.id !== 'unread' && f.id !== 'mail').map((f) => f.id) };
    useEffect(() => {
        const k = (e) => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented)
                return;
            if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.innerWidth <= 760)
                return;
            const n = arrowsNow.current;
            if (n.tab !== 'chats' || n.modal || n.folder === 'mail')
                return;
            const el = document.activeElement;
            const typing = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
            if (typing && !e.altKey)
                return;
            if (document.querySelector('.menu, .menu-list, .ctx, .msg-menu, .modal-back, .lock, .phx, .bw'))
                return;
            e.preventDefault();
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                const at = n.folders.indexOf(n.folder), to = n.folders[at + (e.key === 'ArrowRight' ? 1 : -1)];
                if (!to)
                    return;
                setFolder(to);
                requestAnimationFrame(() => { const b = document.querySelector(`.tabs-scroll > button[data-tab="${CSS.escape(to)}"]`); if (b)
                    showTab(b); });
                return;
            }
            const list = n.shown;
            if (!list.length)
                return;
            const at = list.findIndex((r) => r.room_id === n.activeId);
            const go = at < 0 ? (e.key === 'ArrowDown' ? 0 : list.length - 1) : at + (e.key === 'ArrowDown' ? 1 : -1);
            const r = list[go];
            if (!r)
                return;
            arrowOpenAt = Date.now();
            setActiveId(r.room_id);
            requestAnimationFrame(() => document.querySelector(`.rooms:not(.rooms-ghost) .room[data-rid="${CSS.escape(r.room_id)}"]`)?.scrollIntoView({ block: 'nearest' }));
        };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, []);
    // the chats of another folder, for the page that slides in beside the list while it is dragged
    const listFor = (fid) => {
        const list = visible.filter((r) => inFolder(r, fid));
        return pinnedFirst(list);
    };
    /* On a phone the chat list follows the finger sideways and the next folder slides in beside it, as in
       Telegram (Alex, 21 Oct); let go past a quarter of the width, or flick, and it moves on, else it springs
       back. Past the first or last folder it stretches a little and goes on to the next screen at the foot.
       Native listeners, so a sideways drag can stop the list scrolling and the drag itself never re-renders. */
    const pagerRef = useRef(null);
    // leaving a chat on a phone: the box that had the keyboard is gone without a blur, so the page is told the keyboard
    // is down (html.kb, main.jsx) and goes back to the top; otherwise the bar at the foot hung below the screen (Alex, 21 Oct)
    useEffect(() => {
        if (activeId)
            return;
        const f = document.activeElement;
        if (f && f !== document.body && !f.isConnected)
            f.blur?.();
        document.documentElement.classList.remove('kb');
        window.scrollTo(0, 0);
    }, [activeId]);
    const trackRef = useRef(null);
    const [pageDrag, setPageDrag] = useState(null); // { dir, id }: the folder showing beside the list
    const [swipedTo, setSwipedTo] = useState(''); // a folder reached by a swipe comes in without the row cascade
    const pagerNow = useRef({});
    const tabSkip = useRef(0);
    // a slow slide on one chat shows Telegram's buttons under it (Alex, 21 Oct): to the left Mute and Delete,
    // to the right Unread and Pin; a quick flick still turns the folder
    const [rowActs, setRowActs] = useState(null); // { id, side: 'left' | 'right', top, h }
    const rowNow = useRef(null); // { el, id }: the chat slid open
    const rowSkip = useRef(0);
    const shutRow = () => {
        const o = rowNow.current;
        rowNow.current = null;
        if (o?.el) {
            o.el.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1)';
            o.el.style.transform = '';
            const acts = o.el.parentElement?.querySelector('.row-acts');
            if (acts) {
                acts.style.transition = 'width .28s cubic-bezier(.22,1,.36,1)';
                acts.style.width = '0px';
            }
        }
        setTimeout(() => { o?.el?.classList.remove('slid'); if (!rowNow.current)
            setRowActs(null); }, 280);
    };
    useLayoutEffect(() => {
        const t = trackRef.current;
        if (t) {
            t.style.transition = 'none';
            t.style.transform = '';
        }
    }, [folder]);
    useEffect(() => {
        const el = pagerRef.current;
        if (!el)
            return;
        let g = null;
        const move = (x) => { if (trackRef.current)
            trackRef.current.style.transform = x ? `translate3d(${x}px,0,0)` : ''; };
        const glide = (x, then) => {
            const t = trackRef.current;
            if (!t) {
                then?.();
                return;
            }
            t.style.transition = 'transform .32s cubic-bezier(.22,1,.36,1)'; // a soft ease-out, no snap
            move(x);
            let done = false;
            const fin = () => { if (done)
                return; done = true; t.removeEventListener('transitionend', fin); then?.(); };
            t.addEventListener('transitionend', fin);
            setTimeout(fin, 380);
        };
        // pulled down at the top of the list (Alex, 21 Oct): only that, never together with the sideways drag. With the search
        // closed the list follows the finger with a little resistance and the search opens only past a clear pull, like a
        // magnet; with the search open, the same pull reloads RoarMe (the arrow fills, let go when it is full)
        const PULL_OPEN = 90;
        const sheet = (y, ease) => {
            const list = el.querySelector('.rooms');
            if (!list)
                return;
            list.style.transition = ease ? 'transform .3s cubic-bezier(.2,.8,.25,1)' : 'none';
            list.style.transform = y ? `translate3d(0,${y}px,0)` : '';
        };
        const start = (e) => {
            const n = pagerNow.current;
            if (e.touches.length !== 1) {
                g = null;
                return;
            }
            if (e.target.closest?.('.row-acts')) {
                g = null;
                return;
            } // a tap on Mute, Delete, Unread or Pin
            // inside ROARMAIL past its home a slide goes back or on (mail.jsx), never to another folder, even from the empty
            // space under a short page (Alex, 26 Nov: "on the folders a slide right takes me to Messages")
            if (n.folder === 'mail' && n.mailStep && n.mailStep !== 'accs') {
                g = null;
                return;
            }
            if (e.target.closest?.('.rmx:not(.rmx-accl)') || (!e.target.closest?.('.rmx-accl') && document.querySelector('.rooms .rmx:not(.rmx-accl)'))) {
                g = null;
                return;
            }
            // a call's own slide to Delete starts only at the screen's right edge (Alex, 19 Nov: "from the edge only; in the
            // middle the whole screen moves to another tab"); there the page stays put, and an open Delete is shut first
            if (e.target.closest?.('.call-row') && (e.touches[0].clientX > window.innerWidth - CALL_EDGE || e.target.closest('.call-row.slid, .call-row.armed'))) {
                g = null;
                return;
            }
            if (rowNow.current) {
                shutRow();
                rowSkip.current = Date.now();
                g = null;
                return;
            } // a touch anywhere closes the open chat first
            const phone = window.matchMedia('(max-width: 760px)').matches;
            g = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', dx: 0, t: Date.now(), lx: e.touches[0].clientX, lt: Date.now(), v: 0,
                side: !n.busy && phone, top: (el.querySelector('.rooms')?.scrollTop || 0) <= 0, open: n.searchOpen, phone, pull: 0,
                // a sideways slide on a chat opens its buttons wherever on the chat it starts (Alex, 12 Nov, as iOS: to the left
                // Mute, Delete and Archive, to the right Unread and Pin); a long or a fast one still turns the folder, see end()
                rowEl: phone && !n.picking ? e.target.closest?.('.rooms:not(.rooms-ghost) .room[data-rid]') : null };
        };
        const touchMove = (e) => {
            if (!g)
                return;
            const x = e.touches[0].clientX, dx = x - g.x, dy = e.touches[0].clientY - g.y;
            if (!g.lock) {
                if (Math.abs(dx) < 7 && Math.abs(dy) < 7)
                    return;
                g.lock = Math.abs(dx) > Math.abs(dy) * 1.1 ? (g.side ? 'x' : 'none') : 'y';
                if (g.lock === 'x' && g.rowEl) {
                    g.lock = 'row';
                    g.rs = dx < 0 ? 'right' : 'left';
                    g.w = el.clientWidth || 1;
                    g.rowEl.classList.remove('pressing', 'held'); // a press effect holds its transform and would keep the chat from moving
                    g.rowEl.classList.add('slid');
                    g.rowEl.style.transition = 'none';
                    g.rowEl.style.animation = 'none'; // the list's fade-in animation holds transform and would keep the chat from moving
                    // the buttons lie under the chat, in its own place in the list: the chat slides off them
                    const list = g.rowEl.closest('.rooms'), rr = g.rowEl.getBoundingClientRect(), lr = list.getBoundingClientRect();
                    setRowActs({ id: g.rowEl.dataset.rid, side: g.rs, top: rr.top - lr.top + list.scrollTop, h: rr.height });
                }
                if (g.lock === 'x') {
                    const n = pagerNow.current;
                    const at = n.allFolders.findIndex((f) => f.id === n.folder);
                    g.w = el.clientWidth || 1;
                    g.prev = at < 0 ? '' : n.allFolders[at - 1]?.id || '';
                    g.next = at < 0 ? '' : n.allFolders[at + 1]?.id || '';
                    if (trackRef.current)
                        trackRef.current.style.transition = 'none';
                }
            }
            if (g.lock === 'y') {
                const n = pagerNow.current;
                if (dy < -24 && n.searchOpen && !n.searchBusy()) {
                    setSearchOpen(false);
                    g.open = false;
                }
                if (!g.top || dy <= 0 || n.picking)
                    return;
                if (e.cancelable)
                    e.preventDefault();
                if (!g.open) {
                    g.pull = dy;
                    sheet(Math.round(56 * (1 - Math.exp(-dy / 110))), false); // the list gives a little, then resists
                    if (dy >= PULL_OPEN && !g.felt) {
                        g.felt = true;
                        haptic(8);
                    } // the click of the magnet where it will open
                }
                else if (g.phone) {
                    // the reload wants a long, deliberate pull (Alex, 21 Oct: it got mixed up with the search): the arrow shows after
                    // 120 px and is full at 280 px; the list follows with resistance all the way
                    sheet(Math.round(90 * (1 - Math.exp(-dy / 200))), false);
                    const p = Math.max(0, Math.min(1.15, (dy - 120) / 160));
                    if (p >= 1 && !g.felt) {
                        g.felt = true;
                        haptic(8);
                    }
                    setPull(Math.round(p * 20) / 20); // in steps: the app is drawn again some 20 times a pull, not on every finger move
                }
                return;
            }
            if (g.lock === 'row') {
                if (e.cancelable)
                    e.preventDefault();
                const rs = dx < 0 ? 'right' : 'left';
                if (rs !== g.rs) {
                    g.rs = rs;
                    setRowActs((a) => (a ? { ...a, side: rs } : a));
                }
                const W = rowW(rs);
                const a = Math.abs(dx), m = a > W ? W + (a - W) * 0.25 : a;
                const now = Date.now();
                g.v = (x - g.lx) / Math.max(1, now - g.lt);
                g.lx = x;
                g.lt = now;
                g.dx = dx;
                g.rowEl.style.transform = `translate3d(${Math.sign(dx) * m}px,0,0)`;
                g.rowEl.style.opacity = a > g.w * ROW_FAR ? '.5' : ''; // dimmed past the point where letting go turns the folder
                // a tick as the buttons come out whole, and another past the point where letting go turns the folder (27 Nov)
                const step = a > g.w * ROW_FAR ? 2 : a >= W ? 1 : 0;
                if (step !== (g.step || 0)) {
                    if (step > (g.step || 0))
                        haptic(step === 2 ? 12 : 6);
                    g.step = step;
                }
                const acts = g.rowEl.parentElement?.querySelector('.row-acts');
                if (acts) {
                    acts.style.transition = 'none';
                    acts.style.width = `${m}px`;
                }
                return;
            }
            if (g.lock !== 'x')
                return;
            if (e.cancelable)
                e.preventDefault();
            const now = Date.now();
            g.v = (x - g.lx) / Math.max(1, now - g.lt);
            g.lx = x;
            g.lt = now;
            const dir = dx < 0 ? 1 : -1;
            const id = dir > 0 ? g.next : g.prev;
            if (id && g.shown !== id) {
                g.shown = id;
                setPageDrag({ dir, id });
            }
            g.dx = id ? dx : dx * 0.3; // no folder that way: it only stretches
            move(g.dx);
        };
        const end = () => {
            if (g?.lock === 'row') {
                const { rowEl, dx, w, v } = g;
                g = null;
                rowSkip.current = Date.now();
                rowEl.style.opacity = '';
                // both in one slide, by how far and how fast (Alex, 12 Nov): a short one opens the buttons; past half the width, or
                // a quick flick, the chat goes back and the folder turns as it did before (or the next screen in the bar at the foot)
                if (Math.abs(dx) > w * ROW_FAR || (Math.abs(v) > 0.9 && Math.abs(dx) > 70 && Math.sign(v) === Math.sign(dx))) {
                    rowNow.current = { el: rowEl };
                    shutRow();
                    const n = pagerNow.current;
                    if (n.busy)
                        return;
                    const dir = dx < 0 ? 1 : -1;
                    if (n.folder === 'mail')
                        return;
                    const id = n.allFolders[n.allFolders.findIndex((f) => f.id === n.folder) + dir]?.id;
                    if (id) {
                        setSwipedTo(id);
                        setFolder(id);
                    }
                    else
                        n.goStop(dir);
                    return;
                }
                if (Math.abs(dx) > 56) {
                    // open: the chat and its buttons land on Glass Travel's spring
                    const W = rowW(dx < 0 ? 'right' : 'left');
                    rowEl.style.transition = 'transform .3s cubic-bezier(.25,1.45,.45,1)';
                    rowEl.style.transform = `translate3d(${Math.sign(dx) * W}px,0,0)`;
                    const acts = rowEl.parentElement?.querySelector('.row-acts');
                    if (acts) {
                        acts.style.transition = 'width .3s cubic-bezier(.25,1.45,.45,1)';
                        acts.style.width = `${W}px`;
                    }
                    rowNow.current = { el: rowEl, id: rowEl.dataset.rid };
                }
                else {
                    rowNow.current = { el: rowEl };
                    shutRow();
                }
                return;
            }
            if (g?.lock === 'y') {
                const { pull: pulled, open } = g;
                g = null;
                if (!open) {
                    sheet(0, true);
                    // in ROARMAIL a pull reloads at once and comes back to the same page (stay.js), since the mail has no list search (Alex, 25 Nov)
                    if (pulled >= PULL_OPEN) {
                        if (pagerNow.current.folder === 'mail') {
                            setPull(2);
                            setTimeout(() => window.location.reload(), 150);
                        }
                        else
                            setSearchOpen(true);
                    }
                    return;
                }
                // pulled far enough down with the search open: RoarMe reloads, with any new version (Alex, 19 Oct)
                sheet(0, true);
                const p = pagerNow.current.pull;
                if (p >= 1) {
                    setPull(2);
                    setTimeout(() => window.location.reload(), 150);
                    return;
                }
                if (p)
                    setPull(0);
                return;
            }
            if (!g || g.lock !== 'x') {
                g = null;
                return;
            }
            const { dx, w, v, next, prev } = g;
            g = null;
            const dir = dx < 0 ? 1 : -1;
            const id = dir > 0 ? next : prev;
            // soft and easy (Alex, 21 Oct): the next folder from a fifth of the width, or any light flick that way
            const far = Math.abs(dx) > w * 0.2 || (Math.abs(v) > 0.25 && Math.abs(dx) > 24 && Math.sign(v) === Math.sign(dx));
            if (!id) {
                glide(0, () => setPageDrag(null));
                if (Math.abs(dx) / 0.3 > 120)
                    pagerNow.current.goStop(dir); // past the last folder: the next screen in the bar at the foot
                return;
            }
            if (!far) {
                glide(0, () => setPageDrag(null));
                return;
            }
            glide(-dir * (w + 8), () => {
                setSwipedTo(id);
                setFolder(id);
                setPageDrag(null);
                setTimeout(() => showTab(document.querySelector('.tabs-scroll > button.on')), 30);
            });
        };
        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', touchMove, { passive: false });
        el.addEventListener('touchend', end, { passive: true });
        el.addEventListener('touchcancel', end, { passive: true });
        return () => {
            el.removeEventListener('touchstart', start);
            el.removeEventListener('touchmove', touchMove);
            el.removeEventListener('touchend', end);
            el.removeEventListener('touchcancel', end);
        };
    }, [tab]);
    // messages that match the search, in every chat one is in (the database only gives one's own chats)
    useEffect(() => {
        const t = q.trim();
        if (t.length < 2) {
            setHits([]);
            return;
        }
        let alive = true;
        const id = setTimeout(async () => {
            const { data } = await supabase.from('roar_messages').select('id, room_id, user_id, body, created_at').filter('body', 'imatch', foldRx(t)).is('deleted_at', null).order('created_at', { ascending: false }).limit(60);
            if (alive)
                setHits((data || []).filter((h) => !isSealed(h.body) && h.body !== E2E_ON && h.body !== E2E_OFF));
        }, 260);
        return () => { alive = false; clearTimeout(id); };
    }, [q]);
    const mark = (s) => {
        const t = q.trim();
        const i = foldKeep(s).indexOf(foldKeep(t));
        if (i < 0)
            return s;
        const a = Math.max(0, i - 24);
        return _jsxs(_Fragment, { children: [a > 0 && '…', s.slice(a, i), _jsx("mark", { children: s.slice(i, i + t.length) }), s.slice(i + t.length, i + t.length + 60)] });
    };
    const active = rooms.find((r) => r.room_id === activeId) || null;
    const openRoom = (id) => { setTab('chats'); setActiveId(id); setModal(''); loadRooms(); };
    useEffect(() => { if (activeId && marked.includes(activeId))
        setMarked((l) => l.filter((x) => x !== activeId)); }, [activeId]); // eslint-disable-line react-hooks/exhaustive-deps
    // the profile's Mute menu (Alex, 15 Nov): mute for a while or for ever, or unmute, while the profile stays open
    useEffect(() => {
        const f = async (e) => {
            const { room_id: rid, hours = 0, off = false } = e.detail || {};
            if (!rid)
                return;
            const mine = (patch) => supabase.from('roar_members').update(patch).eq('room_id', rid).eq('user_id', me.id);
            if (off) {
                await mine({ muted: false });
                mine({ muted_until: null }).then(() => { });
                setMuteUntil((m) => { const n = { ...m }; delete n[rid]; return n; });
                toast('Sounds on');
            }
            else {
                await mine({ muted: true });
                mine({ muted_until: hours ? new Date(Date.now() + hours * 3600e3).toISOString() : null }).then(() => { });
                setMuteUntil((m) => ({ ...m, [rid]: hours ? Date.now() + hours * 3600e3 : 0 }));
                toast(hours ? `Muted for ${hours >= 24 ? `${hours / 24} day${hours > 24 ? 's' : ''}` : `${hours} hour${hours > 1 ? 's' : ''}`}` : 'Muted forever');
            }
            loadRooms();
        };
        window.addEventListener('roarme-mute', f);
        return () => window.removeEventListener('roarme-mute', f);
    }, [me.id, loadRooms]); // eslint-disable-line react-hooks/exhaustive-deps
    // a mute for a while ends by itself
    useEffect(() => {
        const check = () => {
            const now = Date.now();
            const done = Object.entries(muteUntil).filter(([, t]) => t && t < now).map(([id]) => id);
            if (!done.length)
                return;
            supabase.from('roar_members').update({ muted: false }).in('room_id', done).eq('user_id', me.id).then(() => loadRooms());
            setMuteUntil((m) => { const n = { ...m }; done.forEach((id) => delete n[id]); return n; });
        };
        check();
        const id = setInterval(check, 30000);
        return () => clearInterval(id);
    }, [muteUntil, me.id, loadRooms]); // eslint-disable-line react-hooks/exhaustive-deps
    // a long press on a chat on a phone opens the same as a right click (Alex, 19 Oct, like Telegram)
    const press = useRef(null);
    const pressed = useRef(false);
    const closedAt = useRef(0); // the menu closed on a touch outside: the click that follows must not open the chat under it
    const pressStart = (e, r) => {
        const t = e.touches[0];
        pressed.current = false;
        clearTimeout(press.current?.timer);
        const row = e.currentTarget;
        row.classList.add('pressing'); // it sinks under the finger, then pops when the menu opens (Alex, 8 Nov)
        press.current = { x: t.clientX, y: t.clientY, row, timer: setTimeout(() => {
                pressed.current = true;
                row.classList.remove('pressing');
                row.classList.add('held');
                setTimeout(() => row.classList.remove('held'), 450);
                haptic(12);
                setRoomMenu({ r, x: 0, y: 0, sub: '', at: Date.now() });
                // the finger is still down: no word under it gets selected (Alex, 21 Oct)
                const clear = () => window.getSelection?.()?.removeAllRanges();
                clear();
                setTimeout(clear, 60);
                setTimeout(clear, 400);
            }, 450) };
    };
    // a long press on a folder tab opens its menu, like Telegram (Alex, 21 Oct)
    const tabHold = useRef(null);
    const tabPress = (f) => ({
        onTouchStart: (e) => {
            const t = e.touches[0], el = e.currentTarget;
            clearTimeout(tabHold.current?.timer);
            tabHold.current = { x: t.clientX, y: t.clientY, fired: false, timer: setTimeout(() => {
                    tabHold.current.fired = true;
                    haptic(12);
                    const clear = () => window.getSelection?.()?.removeAllRanges();
                    clear();
                    setTimeout(clear, 60);
                    setTimeout(clear, 400);
                    const b = el.getBoundingClientRect();
                    const x = Math.max(8, Math.min(b.left, window.innerWidth - 248));
                    // tabs at the foot: the menu opens above them, never over the tab itself
                    setFolderMenu(b.top > window.innerHeight / 2 ? { f, x, bottom: window.innerHeight - b.top + 8, at: Date.now() } : { f, x, y: b.bottom + 8, at: Date.now() });
                }, 450) };
        },
        onTouchMove: (e) => { const h = tabHold.current, t = e.touches[0]; if (h && !h.fired && Math.hypot(t.clientX - h.x, t.clientY - h.y) > 8)
            clearTimeout(h.timer); },
        // the finger lifted after the menu opened: the tap the phone makes of it must not close the menu (Alex, 14 Nov: "it
        // shows for a moment and goes when I lift my finger"), so the menu's guard time starts again from this moment
        onTouchEnd: (e) => { const h = tabHold.current; if (!h)
            return; clearTimeout(h.timer); if (h.fired)
            setFolderMenu((m) => (m ? { ...m, at: Date.now() } : m)); if (h.fired && isIPhone())
            haptic(12); if (h.fired && e.cancelable)
            e.preventDefault(); },
        onTouchCancel: () => clearTimeout(tabHold.current?.timer),
    });
    const deleteFolder = (f) => {
        if (!f || f.id === 'all')
            return;
        if (!window.confirm(`Delete the folder ${f.name}? The chats in it stay.`))
            return;
        if (f.custom)
            setMyFolders((list) => list.filter((x) => x.id !== f.id));
        else
            setPrefs({ hiddenFolders: [...new Set([...(prefs.hiddenFolders || []), f.id])] });
        if (folder === f.id)
            setFolder('all');
        toast('Folder deleted');
    };
    const muteFolder = async (f) => {
        const ids = listFor(f.id).map((r) => r.room_id);
        if (!ids.length) {
            toast('No chats in this folder');
            return;
        }
        const all = listFor(f.id).every((r) => r.muted);
        const { error } = await supabase.from('roar_members').update({ muted: !all }).eq('user_id', me.id).in('room_id', ids);
        if (error) {
            toast(errText(error));
            return;
        }
        if (all)
            setMuteUntil((m) => { const n = { ...m }; ids.forEach((id) => delete n[id]); return n; });
        toast(all ? 'Sounds on' : 'Muted');
        loadRooms();
    };
    const pressMove = (e) => {
        const p = press.current, t = e.touches[0];
        if (p && Math.hypot(t.clientX - p.x, t.clientY - p.y) > 10) {
            clearTimeout(p.timer);
            p.row?.classList.remove('pressing');
            press.current = null;
        }
    };
    // the finger lifting after a long press must not also tap the menu that just opened
    // the finger lifted after the menu opened: its guard time starts again, so the tap the phone makes of that same press
    // picks nothing in the menu or the preview under the finger (Alex, 14 Nov: "when I lift my finger it picks by itself")
    const pressEnd = (e) => { const was = press.current; clearTimeout(was?.timer); was?.row?.classList.remove('pressing'); press.current = null; if (pressed.current && was)
        setRoomMenu((m) => (m ? { ...m, at: Date.now() } : m)); if (pressed.current && was && isIPhone() && e?.type === 'touchend')
        haptic(12); if (pressed.current && was && e?.cancelable)
        e.preventDefault(); }; // an iPhone ticks only as the finger lifts; only a press of this very touch holds the tap back (27 Nov: a long press that opened Select left pressed on, and every later tap was swallowed)
    // the menu of a chat in the list (right click, or a long press on a phone), as in Telegram: the screen blurs, the chat's
    // last messages show on a card (a tap on it opens the chat) and the actions sit under it
    const openRoomMenu = (e, r) => {
        e.preventDefault();
        const w = 230, h = 380;
        const x = Math.min(e.clientX, window.innerWidth - w - 12);
        // the side menus open to the left when there is no room on the right
        // a right click on a computer: only the menu, at the pointer, with Preview Messages in it (Alex, 22 Nov)
        setRoomMenu({ r, x, y: Math.max(12, Math.min(e.clientY, window.innerHeight - h - 12)), sub: '', flip: x + w + 200 > window.innerWidth, mouse: !window.matchMedia('(pointer: coarse)').matches });
    };
    const roomAct = async (what, arg, from) => {
        const r = from || roomMenu?.r;
        setRoomMenu(null);
        if (!r)
            return;
        const mine = (patch) => supabase.from('roar_members').update(patch).eq('room_id', r.room_id).eq('user_id', me.id);
        if (what === 'window')
            window.open(`${window.location.origin}${window.location.pathname}#c=${r.room_id}`, `roarme-${r.room_id}`, 'popup,width=900,height=780');
        if (what === 'pin') {
            const on = pins.includes(r.room_id);
            setPins((l) => (on ? l.filter((x) => x !== r.room_id) : [...l, r.room_id]));
            toast(on ? 'Unpinned' : 'Pinned to the top');
        }
        if (what === 'mute') {
            if (r.muted) {
                await mine({ muted: false });
                mine({ muted_until: null }).then(() => { });
                setMuteUntil((m) => { const n = { ...m }; delete n[r.room_id]; return n; });
                toast('Sounds on');
            }
            else {
                await mine({ muted: true });
                mine({ muted_until: arg ? new Date(Date.now() + arg * 3600e3).toISOString() : null }).then(() => { });
                setMuteUntil((m) => ({ ...m, [r.room_id]: arg ? Date.now() + arg * 3600e3 : 0 }));
                toast(arg ? `Muted for ${arg >= 24 ? `${arg / 24} day${arg > 24 ? 's' : ''}` : `${arg} hour${arg > 1 ? 's' : ''}`}` : 'Muted');
            }
            loadRooms();
        }
        if (what === 'unread') {
            if (r.unread > 0 || marked.includes(r.room_id)) {
                await mine({ last_read_at: new Date().toISOString() });
                setMarked((l) => l.filter((x) => x !== r.room_id));
                toast('Marked as read');
            }
            else {
                await mine({ last_read_at: new Date(new Date(r.last_message_at).getTime() - 1000).toISOString() });
                setMarked((l) => [...new Set([...l, r.room_id])]);
                if (activeId === r.room_id)
                    setActiveId('');
                toast('Marked as unread');
            }
            loadRooms();
        }
        if (what === 'preview')
            setPeek(r);
        if (what === 'archive') {
            await mine({ archived: !r.archived });
            toast(r.archived ? 'Unarchived' : 'Archived');
            loadRooms();
        }
        if (what === 'folder') {
            setMyFolders((list) => list.map((f) => (f.id === arg ? { ...f, rooms: f.rooms.includes(r.room_id) ? f.rooms.filter((x) => x !== r.room_id) : [...f.rooms, r.room_id] } : f)));
        }
        if (what === 'newfolder')
            editFolder('new', [r.room_id]);
        // a chat put by hand into Unread or Groups as well as the ones that are there by themselves
        if (what === 'readyfolder') {
            const extra = { ...(prefs.folderExtra || {}) };
            const l = extra[arg] || [];
            extra[arg] = l.includes(r.room_id) ? l.filter((x) => x !== r.room_id) : [...l, r.room_id];
            setPrefs({ folderExtra: extra });
        }
        if (what === 'clear') {
            if (!window.confirm(`Clear the history of ${titleOf(r)}? It goes for you only. Once everyone in the chat has cleared it, it leaves RoarMe's servers too.`))
                return;
            const at = new Date().toISOString();
            setCleared((c) => ({ ...c, [r.room_id]: at }));
            toast('History cleared');
            // the server knows too, so what everyone has cleared is deleted for good (supabase/cleanup.sql)
            mine({ cleared_at: at }).then(() => { });
        }
        if (what === 'delete') {
            if (r.kind === 'group') {
                if (!window.confirm(`Delete ${titleOf(r)} and leave the group?`))
                    return;
                const { error } = await supabase.rpc('roar_leave', { r: r.room_id });
                if (error) {
                    toast(errText(error));
                    return;
                }
            }
            else {
                if (!window.confirm(`Delete the chat with ${titleOf(r)} from your list? A new message brings it back.`))
                    return;
                const at = new Date().toISOString();
                setHidden((h) => ({ ...h, [r.room_id]: at }));
                setCleared((c) => ({ ...c, [r.room_id]: at }));
                mine({ cleared_at: at }).then(() => { });
            }
            if (activeId === r.room_id)
                setActiveId('');
            setPins((l) => l.filter((x) => x !== r.room_id));
            loadRooms();
        }
    };
    const preview = (r) => {
        // someone writing in this chat right now (Alex, 21 Nov), before anything else
        const tw = typingIn[r.room_id];
        if (tw && tw !== me.id)
            return _jsxs("span", { className: "rty", children: [r.kind === 'group' && people[tw] ? `${nameOf(people[tw]).split(' ')[0]} is typing` : 'typing', _jsx("i", {}), _jsx("i", {}), _jsx("i", {})] });
        if (drafts[r.room_id] && r.room_id !== activeId)
            return _jsxs(_Fragment, { children: [_jsx("span", { className: "draft", children: "Draft:" }), " ", drafts[r.room_id]] });
        if (!prefs.listPreview)
            return '';
        if (cleared[r.room_id] && r.last_message_at <= cleared[r.room_id])
            return '';
        if (!r.last_kind)
            return r.kind === 'group' ? 'Group created' : 'Say hi';
        if (r.last_deleted)
            return '';
        const who = r.last_user === me.id ? 'You: ' : r.kind === 'group' && people[r.last_user] ? `${nameOf(people[r.last_user]).split(' ')[0]}: ` : '';
        const what = r.last_kind === 'image' ? 'Photo' : r.last_kind === 'voice' ? 'Voice message' : r.last_kind === 'file' ? 'File' : plainText(splitQuote(previewText(r.last_body, r.last_kind)).rest);
        return tmlWord(who + what, false);
    };
    // the Unread dot also counts a chat marked as unread (one each), so it lights for those too (Alex, 23 Nov)
    const folderUnread = (f) => visible.filter((r) => inFolder(r, f.id) && !r.muted).reduce((a, r) => a + (r.unread || (f.id === 'unread' && marked.includes(r.room_id) ? 1 : 0)), 0);
    const uCount = folderUnread({ id: 'unread' });
    const uShown = (uOpen && uCount > 0) || folder === 'unread';
    const tagsOf = (r) => myFolders.filter((f) => f.rooms.includes(r.room_id)).map((f) => f.name);
    // Edit: pick chats, then Read / Archive / Folder / Delete for all of them
    const endPick = () => { setPicking(false); setPicked([]); };
    const pickedRooms = rooms.filter((r) => picked.includes(r.room_id));
    const setMine = (ids, patch) => supabase.from('roar_members').update(patch).in('room_id', ids).eq('user_id', me.id);
    const bulkRead = async () => { await setMine(picked, { last_read_at: new Date().toISOString() }); endPick(); loadRooms(); };
    const allArchived = pickedRooms.length > 0 && pickedRooms.every((r) => r.archived);
    const bulkArchive = async () => { await setMine(picked, { archived: !allArchived }); toast(allArchived ? 'Unarchived' : 'Archived'); endPick(); loadRooms(); };
    const bulkDelete = () => {
        if (!window.confirm(`Delete ${picked.length === 1 ? 'this chat' : `${picked.length} chats`} from your list? A new message brings it back.`))
            return;
        const at = new Date().toISOString();
        setHidden((h) => ({ ...h, ...Object.fromEntries(picked.map((id) => [id, at])) }));
        if (picked.includes(activeId))
            setActiveId('');
        endPick();
    };
    const addToFolder = (fid) => { setMyFolders((list) => list.map((f) => (f.id === fid ? { ...f, rooms: [...new Set([...f.rooms, ...picked])] } : f))); setModal(''); toast('Added to the folder'); endPick(); };
    // Contacts: everyone you share a chat with, the most recently seen first (Alex, 16 Oct, as in Telegram)
    const contacts = useMemo(() => {
        const ids = [...new Set(rooms.flatMap((r) => r.members || []))].filter((id) => id !== me.id);
        const seen = (p) => (onlineNow(p) ? Infinity : p.last_seen ? new Date(p.last_seen).getTime() : 0);
        return ids.map((id) => people[id]).filter(Boolean).sort((a, b) => seen(b) - seen(a) || nameOf(a).localeCompare(nameOf(b)));
    }, [rooms, people, me.id]);
    // Tasks (Alex, 18 Oct): the panel stays open while you move between chats, and remembers it on this device
    // a tap on someone in Contacts opens their card (Alex, 21 Oct, like the iPhone's Contacts); favourites come first
    const [card, setCard] = useState('');
    useEffect(() => { const f = (e) => { const id = e.detail?.id; if (!id)
        return; loadPeople([id]); setCard(id); }; window.addEventListener('roarme-card', f); return () => window.removeEventListener('roarme-card', f); }, [loadPeople]);
    useEffect(() => { resumeLive(); }, []); // live locations still running carry on (live.js)
    useEffect(() => { startBattery(me); return stopBattery; }, [me.id, me.privacy?.battery]);
    // back to the chat's profile after a search or an action asked from it
    useEffect(() => { const f = (e) => { if (e.detail) {
        setTab('chats');
        setActiveId(e.detail);
    } }; window.addEventListener('roarme-goroom', f); return () => window.removeEventListener('roarme-goroom', f); }, []);
    useEffect(() => { const f = () => setModal((m) => (m ? m : 'info')); window.addEventListener('roarme-profile', f); return () => window.removeEventListener('roarme-profile', f); }, []);
    const [favs, setFavs] = useLocal('roarme-fav', []);
    // at most five favourites, all in sight in one row (Alex, 5 Dec: "up to 5, fixed, no scrolling sideways")
    const favCountRef = useRef(0);
    const favFull = () => { if (favCountRef.current < FAV_MAX)
        return false; toast('Up to 5 favourites. Remove one first.'); return true; };
    const [contactSort, setContactSort] = useLocal('roarme-contacts-sort', 'seen'); // Contacts: 'seen' (last seen first) or 'name'
    // the address book (book.jsx): kept on the device, fresh from the cloud whenever Contacts is opened
    const [book, setBook] = useState(() => keptBook(me.id));
    const [bookOpen, setBookOpen] = useState(''); // a contact's id: its card
    const [bookEdit, setBookEdit] = useState(null); // {} New Contact, or the contact being edited
    const [bookMerge, setBookMerge] = useState(false); // Merge with iPhone Contact pressed on the card: Edit opens with the merge started
    const [bookIO, setBookIO] = useState(false);
    const [bookGroup, setBookGroup] = useState('');
    useEffect(() => { if (tab === 'contacts')
        loadBook(me.id).then(setBook).catch(() => { }); }, [tab, me.id]);
    const bookGroups = useMemo(() => [...new Set(book.flatMap((e) => e.groups || []))].sort((a, b) => a.localeCompare(b, 'el', { sensitivity: 'base' })), [book]);
    const bookPeople = useMemo(() => new Set(book.map((e) => e.person).filter(Boolean)), [book]);
    // the RoarMe people the book links to, also those with no chat with me yet, so their cards say they are on RoarMe
    useEffect(() => { const ids = [...bookPeople].filter((id) => !people[id]); if (ids.length)
        loadPeople(ids); }, [bookPeople]); // eslint-disable-line react-hooks/exhaustive-deps
    const findPerson = useMemo(() => {
        const f = async (u) => { const { data } = await supabase.from('roar_people').select('*').eq('username', u).maybeSingle(); if (data)
            loadPeople([data.id]); return data || null; };
        f.byId = (id) => people[id] || null;
        return f;
    }, [people]); // eslint-disable-line react-hooks/exhaustive-deps
    const putBook = (saved) => setBook((l) => (l.some((x) => x.id === saved.id) ? l.map((x) => (x.id === saved.id ? saved : x)) : [...l, saved]));
    // Contacts' rows: the address book, then RoarMe people from my chats who are not in it yet
    const cRows = useMemo(() => {
        const seenOf = (p) => (onlineNow(p) ? Infinity : p.last_seen ? new Date(p.last_seen).getTime() : 0);
        const q = cq.trim();
        const b = book.filter((e) => !bookGroup || (e.groups || []).includes(bookGroup)).map((e) => {
            const p = e.person ? people[e.person] || null : null;
            return { key: `b${e.id}`, e, p, name: entryName(e), fav: !!e.favourite || !!(p && favs.includes(p.id)), text: `${entryText(e)} ${p?.username || ''}`, seen: p ? seenOf(p) : -1, sort: sortKey(e) || entryName(e) };
        });
        const r = bookGroup ? [] : contacts.filter((p) => !bookPeople.has(p.id)).map((p) => ({ key: `p${p.id}`, p, name: nameOf(p), fav: favs.includes(p.id), text: `${nameOf(p)} ${p.username}`, seen: seenOf(p), sort: nameOf(p) }));
        const all = [...b, ...r].filter((x) => !q || foldHas(x.text, q));
        const abc = (x, y) => x.sort.localeCompare(y.sort, 'el', { sensitivity: 'base' });
        return all.sort((x, y) => (y.fav - x.fav) || (contactSort === 'name' ? abc(x, y) : (y.seen - x.seen) || abc(x, y)));
    }, [book, bookGroup, bookPeople, contacts, people, favs, cq, contactSort]);
    favCountRef.current = book.filter((e) => e.favourite || (e.person && favs.includes(e.person))).length + contacts.filter((p) => !bookPeople.has(p.id) && favs.includes(p.id)).length;
    const [contactsMenu, setContactsMenu] = useState(''); // Contacts' ⋯ ('sort') or + ('add') menu open
    // a long press on a contact: the calls' capsule of round buttons over the row (Alex, 27 Nov)
    const [cHold, setCHold] = useState(null); // { key, at, out }
    const cHoldT = useRef(null);
    const cHoldAt = useRef(0);
    const cHoldShut = useRef(0);
    const cHoldOpen = (key) => { cHoldAt.current = Date.now(); setCHold({ key, at: Date.now() }); haptic(12); };
    const cHoldClose = () => setCHold((h) => (h ? { ...h, out: true } : h));
    useEffect(() => {
        if (!cHold)
            return undefined;
        if (cHold.out) {
            const t = setTimeout(() => setCHold(null), 220);
            return () => clearTimeout(t);
        }
        const off = (e) => { if (Date.now() - cHold.at < 450)
            return; if (!e.target.closest?.('.call-cap.hold')) {
            cHoldShut.current = Date.now();
            cHoldClose();
        } };
        document.addEventListener('pointerdown', off, true);
        return () => document.removeEventListener('pointerdown', off, true);
    }, [cHold]);
    const cardPerson = card ? people[card] : null;
    const showTasks = (v) => { setTasksOpen(v); try {
        localStorage.setItem('roarme-tasks', v ? '1' : '0');
    }
    catch { /* private window */ } };
    // on a phone the swipe runs on through the bar at the foot (Alex, 19 Oct): Contacts · Calls · Messages and its folders ·
    // Tasks and its tabs · Settings. Coming into Messages or Tasks from the right lands on its last folder or tab.
    const goStop = (dir) => {
        // the same order as the bar: Mail stands between Messages and Settings while it is on (Alex, 25 Nov)
        const stops = ['contacts', ...(prefs.callsTab ? ['calls'] : []), 'chats', ...(mailOn ? ['mail'] : []), ...(tasksOn ? ['tasks'] : []), 'settings'];
        const cur = tasksOpen ? 'tasks' : tab === 'media' ? 'settings' : tab === 'chats' && folder === 'mail' && mailOn ? 'mail' : tab;
        // Calls' All | Missed come before the pages beside it (Alex, 27 Nov): a slide goes All > Missed > Messages and back
        if (cur === 'calls' && !tasksOpen) {
            if (dir > 0 && callsFilter === 'all') {
                setCallsFilter('missed');
                return;
            }
            if (dir < 0 && callsFilter === 'missed') {
                setCallsFilter('all');
                return;
            }
        }
        const next = stops[stops.indexOf(cur) + dir];
        if (!next)
            return;
        if (next === 'tasks') {
            try {
                localStorage.setItem('roarme-tasks-tab', dir > 0 ? 'all' : 'done');
            }
            catch { /* private window */ }
            showTasks(true);
            return;
        }
        if (tasksOpen)
            showTasks(false);
        if (next === 'mail') {
            setTab('chats');
            setFolder('mail');
            return;
        }
        setTab(next);
        if (next === 'calls')
            setCallsFilter(dir > 0 ? 'all' : 'missed');
        if (next === 'chats') {
            // back from Mail: the folder one left for it (Alex, 25 Nov: it landed on Archived); otherwise the near end of the folders
            if (cur === 'mail') {
                setFolder(mailBack.current && mailBack.current !== 'mail' ? mailBack.current : 'all');
                return;
            }
            // coming from Calls or Contacts lands on All, never on Unread; Unread is a slide right from All (Alex, 27 Nov)
            if (dir > 0) {
                setFolder('all');
                return;
            }
            const f = allFolders[allFolders.length - 1];
            if (f)
                setFolder(f.id);
        }
    };
    const goStopRef = useRef(null);
    goStopRef.current = goStop;
    useEffect(() => { const f = (e) => goStopRef.current?.(e.detail > 0 ? 1 : -1); window.addEventListener('roarme-stop', f); return () => window.removeEventListener('roarme-stop', f); }, []);
    pagerNow.current = { allFolders, folder, mailStep, busy: picking || tabsEdit || !!q.trim(), picking, searchOpen: searchOpen || !!q.trim(), searchBusy, pull, goStop }; // what the drags on the list read
    const stopSwipe = useRef(null);
    const onStopTouch = {
        // a call's own slide to Delete (from the screen's right edge, or on a call whose Delete is out) is the call's alone:
        // the screen does not turn under it (Alex, 19 Nov: "it neither deletes nor stays, it goes to the next page")
        onTouchStart: (e) => { const callSlide = e.target.closest?.('.call-row') && (e.touches[0]?.clientX > window.innerWidth - CALL_EDGE || e.target.closest('.call-row.armed, .call-row.slid')); stopSwipe.current = tab !== 'chats' && tab !== 'media' && e.touches.length === 1 && !callSlide && !e.target.closest('.tabs, input, .seg') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; },
        onTouchMove: (e) => { const st = stopSwipe.current; if (st) {
            st.lx = e.touches[0].clientX;
            st.ly = e.touches[0].clientY;
        } },
        onTouchEnd: (e) => {
            const st = stopSwipe.current;
            stopSwipe.current = null;
            if (!st || !window.matchMedia('(max-width: 760px)').matches)
                return;
            const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y;
            if (Math.abs(dx) >= 60 && Math.abs(dx) >= Math.abs(dy) * 1.5)
                goStop(dx < 0 ? 1 : -1);
        },
        // the iPhone cancels a touch it hands to the page's scrolling: a clear sideways slide still turns the screen
        onTouchCancel: () => {
            const st = stopSwipe.current;
            stopSwipe.current = null;
            if (!st || st.lx == null || !window.matchMedia('(max-width: 760px)').matches)
                return;
            const dx = st.lx - st.x, dy = st.ly - st.y;
            if (Math.abs(dx) >= 60 && Math.abs(dx) >= Math.abs(dy) * 1.5)
                goStop(dx < 0 ? 1 : -1);
        },
    };
    const tasksKit = useTasks(me, loadPeople, (kind, t) => { const s = taskNotice(kind, t, peopleRef.current, () => showTasks(true)); if (s)
        toast(s); });
    // Tasks is off until turned on in Settings (Alex, 7 Nov); whoever already has tasks keeps it, once, without asking
    useEffect(() => {
        if (prefs.tasksTab || !tasksKit.tasks.length || !inThemeLab(me))
            return;
        try {
            if ('tasksTab' in (JSON.parse(localStorage.getItem('roarme-prefs')) || {}))
                return;
        }
        catch { /* private window */ }
        setPrefs({ tasksTab: true });
    }, [prefs.tasksTab, tasksKit.tasks.length]);
    // turned off: the panel closes too
    useEffect(() => { if (!tasksOn && tasksOpen)
        showTasks(false); }, [tasksOn]); // eslint-disable-line react-hooks/exhaustive-deps
    const chatWith = async (p) => {
        const r = rooms.find((x) => x.kind === 'direct' && (x.members || []).includes(p.id));
        if (r) {
            setTab('chats');
            setActiveId(r.room_id);
            return;
        }
        const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id });
        if (error)
            toast(errText(error));
        else
            openRoom(data);
    };
    // Wish on the birthday bar: their chat opens with "Happy birthday! 🎂" waiting in the writing box (Alex, 20 Nov)
    const wishBirthday = async (p) => {
        const putDraft = (id) => { try {
            const d = JSON.parse(localStorage.getItem('roarme-drafts')) || {};
            if (!d[id]) {
                d[id] = 'Happy birthday! 🎂';
                localStorage.setItem('roarme-drafts', JSON.stringify(d));
            }
        }
        catch { /* private window */ } };
        const r = rooms.find((x) => x.kind === 'direct' && (x.members || []).includes(p.id));
        if (r) {
            putDraft(r.room_id);
            setTab('chats');
            setActiveId(r.room_id);
            return;
        }
        const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id });
        if (error) {
            toast(errText(error));
            return;
        }
        putDraft(data);
        openRoom(data);
    };
    // a tap on someone's picture or name in a group goes to my chat with them, made if there is none (Alex, 19 Nov)
    const chatWithRef = useRef(chatWith);
    chatWithRef.current = chatWith;
    useEffect(() => { const f = (e) => { const id = e.detail?.id; if (id && id !== me.id)
        chatWithRef.current(peopleRef.current[id] || { id }); }; window.addEventListener('roarme-dm', f); return () => window.removeEventListener('roarme-dm', f); }, [me.id]);
    // voice and video calls (round 3): one call at a time, two people
    const { startCall, screen: callScreen } = useCalls({ me, people: peopleRef, loadPeople, toast });
    const directWith = (p) => rooms.find((r) => r.kind === 'direct' && (r.members || []).includes(p.id))?.room_id || null;
    // the (i) of a call (Alex, 19 Nov): the person's page, the same as a tap on the name in a chat. The chat opens under it
    // (so everything the page does works) and Back from the page comes back to Calls; with no chat with them, their card
    const infoBack = useRef(false);
    // the profile page goes by itself when one goes elsewhere (Alex, 21 Nov: "it stays wherever I go"): a copy of it slides
    // out of the pane while the new place shows
    const infoAt = useRef(null);
    useEffect(() => {
        if (modal !== 'info') {
            infoAt.current = null;
            return;
        }
        if (!infoAt.current) {
            infoAt.current = { id: activeId, tab };
            return;
        }
        if (infoAt.current.id === activeId && infoAt.current.tab === tab)
            return;
        const page = document.querySelector('.modal-back.as-page');
        if (page && page.parentNode) {
            const ghost = page.cloneNode(true);
            ghost.classList.add('pf-leave');
            ghost.style.pointerEvents = 'none';
            page.parentNode.appendChild(ghost);
            setTimeout(() => ghost.remove(), 320);
        }
        infoBack.current = false;
        infoAt.current = null;
        setModal('');
    }, [modal, activeId, tab]);
    const infoFromCalls = (p, roomId) => {
        const id = (roomId && rooms.some((r) => r.room_id === roomId) && roomId) || directWith(p);
        if (!id) {
            window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: p.id } }));
            return;
        }
        infoBack.current = true;
        setActiveId(id);
        setTimeout(() => setModal('info'), 40); // after the chat's pane is on screen, so the page slides into it
    };
    const callRoom = (r, video) => {
        if (!r || r.kind !== 'direct') {
            toast('Group calls come later; for now calls are between two people');
            return;
        }
        startCall(otherOf(r), r.room_id, video);
    };
    const calls = useMemo(() => {
        const ids = [...new Set(rooms.filter((r) => r.kind === 'direct').flatMap((r) => r.members || []))].filter((id) => id !== me.id);
        return ids.map((id) => people[id]).filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    }, [rooms, people, me.id]);
    // one row of the chat list; `ghost` is the copy in the folder sliding in beside the list, never pressed
    // a chat in the list is kept as it was while nothing it shows has changed: typing (the draft is saved every few
    // moments), a toast or a message in another chat no longer draws every chat in the list again (Alex, 21 Oct)
    const roomRows = useRef(new Map());
    const roomRow = (r, ghost = false) => {
        const other = otherOf(r);
        const key = [r, other, dotOf(other), other?.status_text, other?.status_emoji, titleOf(r), picked.includes(r.room_id), picking, r.room_id === activeId, roomMenu?.r.room_id === r.room_id, prefs,
            drafts[r.room_id], cleared[r.room_id], people[r.last_user] ? nameOf(people[r.last_user]) : '', officialIds.includes(other?.id),
            marked.includes(r.room_id), pins.includes(r.room_id), tagsOf(r).join('\n'), typingIn[r.room_id] || ''];
        const id = `${r.room_id}${ghost ? ' ghost' : ''}`;
        const had = roomRows.current.get(id);
        if (had && key.every((x, j) => x === had.key[j]))
            return had.el;
        const el = drawRoom(r, ghost);
        roomRows.current.set(id, { key, el });
        return el;
    };
    const drawRoom = (r, ghost) => {
        const other = otherOf(r);
        const isPicked = picked.includes(r.room_id);
        if (ghost) {
            return (_jsxs("div", { className: "room", "aria-hidden": "true", children: [_jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : other?.avatar_url, name: titleOf(r), group: r.kind === 'group', saved: isSavedRoom(r, me.id), online: dotOf(other), size: prefs.listPreview ? 54 : 48 }), _jsxs("span", { className: "room-main", children: [_jsx("span", { className: "room-top", children: _jsx("strong", { children: tmlWord(titleOf(r)) }) }), _jsxs("span", { className: "room-bottom", children: [_jsx("span", { className: "room-prev", children: preview(r) }), r.unread > 0 && _jsx("span", { className: `badge${r.muted ? ' quiet' : ''}`, children: r.unread })] })] })] }, r.room_id));
        }
        return (_jsxs("button", { type: "button", "data-rid": r.room_id, className: `room${r.room_id === activeId && !picking ? ' on' : ''}${isPicked ? ' picked' : ''}${roomMenu?.r.room_id === r.room_id ? ' menu-on' : ''}`, onClick: () => { if (pressed.current) {
                pressed.current = false;
                return;
            } if (Date.now() - rowSkip.current < 450)
                return; if (Date.now() - closedAt.current < 500)
                return; if (picking)
                setPicked((l) => (isPicked ? l.filter((x) => x !== r.room_id) : [...l, r.room_id]));
            else
                setActiveId(r.room_id); }, onContextMenu: (e) => !picking && openRoomMenu(e, r), onTouchStart: (e) => { if (picking) {
                pressed.current = false;
                return;
            } pressStart(e, r); }, onTouchMove: pressMove, onTouchEnd: pressEnd, onTouchCancel: pressEnd, children: [picking && _jsx("span", { className: `tick${isPicked ? ' on' : ''}` }), _jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : other?.avatar_url, name: titleOf(r), group: r.kind === 'group', saved: isSavedRoom(r, me.id), online: dotOf(other), size: prefs.listPreview ? 54 : 48 }), _jsxs("span", { className: "room-main", children: [_jsxs("span", { className: "room-top", children: [_jsxs("strong", { children: [tmlWord(titleOf(r)), r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL] }), prefs.listPreview && r.last_message_at && _jsx("small", { "data-raw": "", children: listTime(r.last_message_at) })] }), _jsxs("span", { className: "room-bottom", children: [_jsxs("span", { className: "room-prev", children: [proOn && proKit.map[r.room_id] && _jsx(ProChip, { p: proKit.map[r.room_id] }), preview(r)] }), r.muted && _jsx("span", { className: "room-muted", title: "Muted", children: I.bell }), r.mentions > 0 && _jsx("span", { className: "badge at", title: "You were mentioned", children: "@" }), r.unread > 0 ? _jsx("span", { className: `badge${r.muted ? ' quiet' : ''}${prefs.peekBadge ? ' peekable' : ''}`, onClick: prefs.peekBadge ? (e) => { e.stopPropagation(); setPeek(r); } : undefined, title: prefs.peekBadge ? 'Preview' : undefined, children: r.unread }, r.unread) : marked.includes(r.room_id) ? _jsx("span", { className: `badge dot${r.muted ? ' quiet' : ''}` }) : pins.includes(r.room_id) ? _jsx("span", { className: "room-pin", title: "Pinned", children: I.pin }) : null] }), prefs.folderTags && tagsOf(r).length > 0 && _jsx("span", { className: "room-tags", children: tagsOf(r).map((t) => _jsx("span", { children: t }, t)) })] })] }, r.room_id));
    };
    // the open chat is drawn again only when something it is given has changed: its hands below stay the same from one
    // redraw of the app to the next (they always do what the app means now), and its roles are the same list while
    // they are the same roles (Alex, 21 Oct: RoarMe lighter; a toast or a chat elsewhere no longer redraws the open one)
    const roomHands = useRef({});
    roomHands.current = {
        onInfo: () => setModal('info'), onBack: () => setActiveId(''), onAct: (what, arg) => roomAct(what, arg, active),
        onNewGroup: (p) => { setGroupWith(p); setModal('newgroup'); }, onTasks: () => showTasks(true),
        onUnblock: () => unblock(otherOf(active)?.id), onCall: (v) => callRoom(active, v),
    };
    const hands = useMemo(() => Object.fromEntries(Object.keys(roomHands.current).map((k) => [k, (...a) => roomHands.current[k](...a)])), []);
    const activeRoles = useRef([]);
    const nowRoles = roles.filter((g) => g.room_id === active?.room_id);
    if (JSON.stringify(nowRoles) !== JSON.stringify(activeRoles.current))
        activeRoles.current = nowRoles;
    return (_jsxs("div", { className: `app${intro ? ' intro' : ''}${tasksOpen ? ' tasks-open' : ''}`, style: { '--side-w': `${sideW}px` }, children: [_jsx("span", { className: "side-grip", onPointerDown: drag, onDoubleClick: () => { setSideW(370); try {
                    localStorage.setItem('roarme-side', '370');
                }
                catch { /* private window */ } }, title: "Drag to widen, double-click to reset" }), _jsxs("aside", { className: `side${mailOn && folder === 'mail' ? ' mail-env' : ''}${mailSlide ? ` mail-${mailSlide}` : ''}`, children: [_jsxs("div", { className: "side-col", ...onStopTouch, children: [_jsxs("div", { className: "side-head", children: [inMail ? (_jsxs("span", { className: "mail-hl", children: [(mailBack2 || (mailStep && mailStep !== 'accs')) && _jsx("button", { type: "button", className: "round mail-hback", "aria-label": "Back", title: "Back", "data-back": "", onClick: () => { if (mailCanBack())
                                                    mailBackNow();
                                                else
                                                    window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'up' } })); }, children: MAIL_I.back }), _jsxs("button", { type: "button", className: `pill-btn head-edit${mailEdit ? ' on' : ''}`, "aria-label": mailEdit ? 'Done' : 'Edit Mailboxes', title: mailEdit ? 'Done' : 'Edit Mailboxes', onClick: () => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'edit' } })), children: [_jsx("span", { className: "he-word", children: mailEdit ? 'Done' : 'Edit' }), _jsx("span", { className: "he-ico", children: mailEdit ? I.check : DOTS3 })] })] })) : tab === 'calls' && !picking && !tabsEdit ? (_jsxs("button", { type: "button", className: `pill-btn head-edit${callsEdit ? ' on' : ''}`, "aria-label": callsEdit ? 'Done' : 'Edit calls', title: callsEdit ? 'Done' : 'Edit', onClick: () => { setPlus(false); setCallsEdit((v) => !v); }, children: [_jsx("span", { className: "he-word", children: callsEdit ? 'Done' : 'Edit' }), _jsx("span", { className: "he-ico", children: callsEdit ? I.check : DOTS3 })] })) : tab === 'contacts' && !picking && !tabsEdit ? (_jsxs("span", { className: "plus-wrap", children: [_jsxs("button", { type: "button", className: `pill-btn head-edit${contactsMenu === 'sort' ? ' on' : ''}`, "aria-label": "Sort contacts", title: "Sort", onClick: () => { setPlus(false); setContactsMenu((v) => (v === 'sort' ? '' : 'sort')); }, children: [_jsx("span", { className: "he-word", children: "Sort" }), _jsx("span", { className: "he-ico", children: DOTS3 })] }), contactsMenu === 'sort' && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setContactsMenu('') }), _jsxs("div", { className: "menu menu-left contacts-sort", children: [[['seen', 'by Last Seen'], ['name', 'by Name']].map(([k, l]) => _jsx("button", { type: "button", className: `csort${contactSort === k ? ' on' : ''}`, onClick: () => { setContactSort(k); setContactsMenu(''); }, children: _jsx("span", { children: l }) }, k)), _jsx("hr", {}), _jsx("button", { type: "button", onClick: () => { setContactsMenu(''); setBookIO(true); }, children: _jsx("span", { children: "Import and Export" }) })] })] }))] })) : (_jsxs("button", { type: "button", className: "pill-btn head-edit", "aria-label": picking || tabsEdit ? 'Done' : 'Edit', title: picking || tabsEdit ? 'Done' : 'Edit', onClick: () => { setPlus(false); if (picking || tabsEdit) {
                                            endPick();
                                            setTabsEdit(false);
                                        }
                                        else {
                                            setTab('chats');
                                            setPicking(true);
                                        } }, children: [_jsx("span", { className: "he-word", children: picking || tabsEdit ? 'Done' : 'Edit' }), _jsx("span", { className: "he-ico", children: picking || tabsEdit ? I.check : DOTS3 })] })), _jsx("span", { className: "side-brand", children: picking ? (picked.length ? `${picked.length} selected` : 'Select chats') : tab === 'calls' ? (_jsx(Lens, { className: "seg calls-seg", dep: callsFilter, children: [['all', 'All'], ['missed', 'Missed']].map(([k, l]) => _jsx("button", { type: "button", className: callsFilter === k ? 'on' : '', onClick: () => setCallsFilter(k), children: l }, k)) })) : _jsx(Wordmark, { b: mailOn && tab === 'chats' && folder === 'mail' ? 'MAIL' : 'ME' }) }), picking ? (_jsx("button", { type: "button", className: "pill-btn", onClick: () => setPicked(picked.length === shown.length && shown.length ? [] : shown.map((r) => r.room_id)), children: picked.length === shown.length && shown.length ? 'None' : 'All' })) : (_jsx("span", { className: "side-acts", children: _jsxs("span", { className: "plus-wrap", children: [inMail && _jsx("button", { type: "button", className: "round head-mailsearch", "aria-label": "Search Mail", title: "Search Mail", onClick: () => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'search' } })), children: I.search }), inMail ? _jsx("button", { type: "button", className: "round head-newmail", "aria-label": "New Message", title: "New Message", onClick: () => window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'new' } })), children: I.plus })
                                                    : tab === 'calls' && callsEdit ? _jsx("button", { type: "button", className: "pill-btn calls-del-all", onClick: () => setCallsClear((n) => n + 1), children: "Delete All" }) : (_jsx("button", { type: "button", className: `round${plus || contactsMenu === 'add' ? ' on' : ''}`, onClick: () => { if (tab === 'calls') {
                                                            setPlus(false);
                                                            setModal('newcall');
                                                            return;
                                                        } if (tab === 'contacts') {
                                                            setPlus(false);
                                                            setContactsMenu((v) => (v === 'add' ? '' : 'add'));
                                                        }
                                                        else
                                                            setPlus((v) => !v); }, "aria-label": "New", title: tab === 'contacts' ? 'New contact or invite' : 'New chat, group or folder', children: I.plus })), tab === 'contacts' && contactsMenu === 'add' && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setContactsMenu('') }), _jsxs("div", { className: "menu", children: [_jsxs("button", { type: "button", onClick: () => { setContactsMenu(''); setBookEdit({}); }, children: [I.addPerson, _jsx("span", { children: "New Contact" })] }), _jsxs("button", { type: "button", onClick: () => { setContactsMenu(''); setModal('newchat'); }, children: [I.search, _jsx("span", { children: "Find on RoarMe" })] }), _jsxs("button", { type: "button", onClick: () => { setContactsMenu(''); setModal('invite'); }, children: [I.link, _jsx("span", { children: "Invite Friends" })] }), contactsAvailable() && _jsxs("button", { type: "button", onClick: () => { setContactsMenu(''); setModal('phonefriends'); }, children: [I.addPerson, _jsx("span", { children: "Find Friends From Contacts" })] })] })] })), plus && tab !== 'contacts' && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setPlus(false) }), _jsxs("div", { className: "menu", children: [_jsxs("button", { type: "button", onClick: () => { setPlus(false); setModal('newchat'); }, children: [I.person, _jsx("span", { children: "New chat" })] }), _jsxs("button", { type: "button", onClick: () => { setPlus(false); setModal('newgroup'); }, children: [I.people, _jsx("span", { children: "New group" })] }), _jsxs("button", { type: "button", onClick: () => { setPlus(false); editFolder('new'); }, children: [I.folder, _jsx("span", { children: "New folder" })] }), myFolders.length > 0 && _jsxs("button", { type: "button", onClick: () => { setPlus(false); openFolders(); }, children: [I.edit, _jsx("span", { children: "Edit folders" })] })] })] }))] }) }))] }), (tab !== 'chats' || !!q.trim()) && _jsx(NowPlaying, { className: "in-side", onOpen: (id) => { setTab('chats'); setActiveId(id); } }), tab === 'chats' && (_jsxs(_Fragment, { children: [_jsx("div", { className: `search-wrap${(searchOpen || q.trim()) && !(mailOn && folder === 'mail') ? ' open' : ''}`, children: _jsx("div", { children: _jsxs("label", { className: "search", children: [I.search, _jsx("input", { ref: searchRef, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search (\u2318K)", tabIndex: searchOpen ? 0 : -1, onBlur: () => { if (!q.trim())
                                                            setTimeout(() => setSearchOpen(false), 1200); }, onKeyDown: (e) => { if (e.key === 'Escape') {
                                                            setQ('');
                                                            e.currentTarget.blur();
                                                            setSearchOpen(false);
                                                        } } })] }) }) }), _jsxs("div", { className: `rooms-area${tabsDown && !q.trim() ? ' bottom' : ''}`, onWheel: onListWheel, children: [!q.trim() && !(mailOn && folder === 'mail') && (_jsxs("div", { className: `wheel-box${wheeling ? ' on' : ''}${uCount > 0 ? ' u-has' : ''}${folder === 'all' ? ' u-all' : ''}${uShown ? ' u-open' : ''}`, onTouchStart: (e) => { const t = e.touches[0]; uTouch.current = e.touches.length === 1 && !editTabs ? { x: t.clientX, y: t.clientY, sl: tabsLens.current?.scrollLeft || 0 } : null; }, onTouchEnd: (e) => { const u = uTouch.current; uTouch.current = null; if (!u)
                                                    return; const t = e.changedTouches[0], dx = t.clientX - u.x, dy = t.clientY - u.y; if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4)
                                                    return; if (dx > 0 && u.sl <= 2 && uCount > 0 && !uShown) {
                                                    haptic(8);
                                                    setUOpen(true);
                                                }
                                                else if (dx < 0 && uShown && u.x < 140) {
                                                    setUOpen(false);
                                                    if (folder === 'unread')
                                                        setFolder('all');
                                                } }, children: [!wheeling && _jsxs("button", { ref: uPop, type: "button", className: `round u-pop${folder === 'unread' ? ' u-on' : ''}`, "aria-label": uCount > 0 ? `Unread, ${uCount}` : 'Unread', title: "Unread", tabIndex: uShown ? 0 : -1, onClick: () => { if (!uShown) {
                                                            setUOpen(true);
                                                            return;
                                                        } haptic(8); setFolder(folder === 'unread' ? 'all' : 'unread'); }, children: [_jsx("i", { className: "u-son", "aria-hidden": "true" }), _jsx("i", { className: "u-son", "aria-hidden": "true" }), uCount > 0 ? _jsx("b", { children: uCount > 99 ? '99+' : uCount }, uCount) : _jsx("i", { className: "u-core", "aria-hidden": "true" })] }), wheeling && _jsx("i", { ref: pillRef, className: "tabs lens lens-on wheel-pill", "aria-hidden": "true" }), _jsx("nav", { ref: tabsLens, className: `tabs lens tabs-scroll${editTabs ? ' editing' : ''}${wheeling ? ' tabs-wheel' : ''}`, "data-travel": "", onScroll: onWheelScroll, onWheel: (e) => { const el = e.currentTarget; if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX))
                                                            el.scrollLeft += e.deltaY; }, children: (wheeling ? Array.from({ length: WHEEL_COPIES }, (_, k) => k) : [WHEEL_MID]).flatMap((k) => tabsShown.filter((f) => wheeling || f.id !== 'unread').map((f) => {
                                                            const twin = k !== WHEEL_MID;
                                                            const n = folderUnread(f);
                                                            const dragged = tabDrag?.id === f.id;
                                                            return _jsxs("button", { type: "button", "data-tab": f.id, "data-copy": k, title: f.name, "aria-hidden": twin || undefined, tabIndex: twin ? -1 : undefined, className: `${folder === f.id && !twin ? 'on' : ''}${dragged ? ' tab-dragging' : ''}`, style: dragged ? { transform: `translateX(${tabDrag.dx}px)` } : undefined, ...(editTabs ? { onPointerDown: (e) => tabDown(e, f) } : tabPress(f)), onClick: (e) => { if (Date.now() - tabSkip.current < 400)
                                                                    return; if (f.id === 'all' && (folder === 'all' || folder === 'unread') && uCount > 0 && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
                                                                    setUOpen((o) => !(o || folder === 'unread'));
                                                                    if (folder === 'unread')
                                                                        setFolder('all');
                                                                    return;
                                                                } setFolder(f.id); if (wheeling) {
                                                                    const nav = tabsLens.current, t = toMiddleCopy(nav, e.currentTarget);
                                                                    nav.scrollTo({ left: t.offsetLeft + t.offsetWidth / 2 - nav.clientWidth / 2, behavior: 'smooth' });
                                                                }
                                                                else
                                                                    showTab(e.currentTarget); }, onContextMenu: (e) => { e.preventDefault(); setFolderMenu({ f, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 160) }); }, children: [_jsx("span", { className: "tab-ico", children: f.id === 'all' ? I.chats : f.id === 'unread' ? I.unread : f.id === 'groups' ? I.people : f.id === 'direct' ? I.person : f.id === 'projects' ? _jsx("i", { className: "tab-gold-ico", children: FOOT_I.pro }) : f.id === 'mail' ? _jsx("i", { className: "tab-gold-ico", children: MAIL_I.mail }) : f.id === 'archived' ? I.archive : I.folder }), _jsx("span", { className: "tab-name", children: f.id === 'projects' ? _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] }) : f.id === 'mail' ? _jsx(MailWord, {}) : f.id === 'unread' ? _jsx("i", { className: `tab-dot tab-circ${n > 0 ? ' lit' : ''}`, role: "img", "aria-label": n > 0 ? `Unread, ${n}` : 'Unread', title: "Unread", children: _jsx("span", { className: `badge dot${n > 0 ? '' : ' quiet'}` }) }) : f.color ? _jsx("span", { className: "fold-tint", style: folderTint(f.color), children: tmlWord(f.name) }) : tmlWord(f.name) }), editTabs ? (f.id !== 'all' && f.id !== 'projects' && f.id !== 'mail' && f.id !== 'unread' && _jsx("i", { className: "tab-x", role: "button", "aria-label": `Delete ${f.name}`, onPointerDown: (e) => e.stopPropagation(), onClick: (e) => { e.stopPropagation(); deleteFolder(f); }, children: I.x })) : n > 0 && f.id !== 'archived' && f.id !== 'unread' && _jsx("small", { children: n })] }, `${k}:${f.id}`);
                                                        })) })] })), pull > 0 && _jsx("div", { className: `ptr${pull >= 1 ? ' ready' : ''}${pull === 2 ? ' spin' : ''}`, style: { '--p': Math.min(pull, 1) }, "aria-hidden": "true", children: svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M20 12a8 8 0 1 1-2.3-5.6" }), _jsx("path", { d: "M20 4v5h-5" })] }), 20) }), !q.trim() && _jsx(NowPlaying, { className: "in-side under-tabs", onOpen: (id) => { setTab('chats'); setActiveId(id); } }), !q.trim() && _jsx(BirthdayBar, { people: people, me: me, onWish: wishBirthday }), _jsxs("i", { className: "top-haze", "aria-hidden": "true", children: [_jsx("b", {}), _jsx("b", {}), _jsx("b", {})] }), _jsx("div", { className: "rooms-pager", ref: pagerRef, children: _jsxs("div", { className: "rooms-track", ref: trackRef, children: [_jsxs("div", { className: `rooms${swipedTo === folder ? '' : ' stagger'}${prefs.listPreview ? '' : ' no-prev'}`, children: [!rooms.length && (_jsxs("div", { className: "rooms-empty", children: [_jsx("p", { children: "No chats yet." }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => setModal('newchat'), children: "Find someone" })] })), folder === 'mail' && _jsx(MailView, { me: me, people: people, book: book }), folder !== 'mail' && rooms.length > 0 && !shown.length && !hits.length && (!q.trim() && myFolders.some((f) => f.id === folder)
                                                                    // an empty folder of one's own (Alex, 24 Nov, C of https://claude.ai/artifact/GAKLEmbkT2TYJx7eEF8nFP)
                                                                    ? _jsxs("div", { className: "fold-empty", children: [_jsx("p", { children: "This folder is empty." }), _jsx("div", { className: "fold-empty-acts", children: _jsxs("button", { type: "button", className: "pill-btn fe-add", onClick: () => editFolder(folder, [], true), children: [I.plus, _jsx("span", { children: "Add Chats" })] }) })] })
                                                                    : _jsx("p", { className: "muted rooms-none", children: q.trim() ? 'Nothing found.' : folder === 'archived' ? 'Nothing here in Archived.' : 'Nothing here.' })), (folder === 'projects' && !q.trim() ? shown.filter((r) => !isDelivered(proKit.map[r.room_id])) : shown).map((r) => roomRow(r)), folder === 'projects' && !q.trim() && (() => {
                                                                    // delivered projects fold away at the foot of PROjects (Alex, 22 Nov, "B"); kept open or shut on the device
                                                                    const done = shown.filter((r) => isDelivered(proKit.map[r.room_id]));
                                                                    if (!done.length)
                                                                        return null;
                                                                    return (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: `proj-arch${archOpen ? ' open' : ''}`, onClick: () => setArchOpen((v) => { try {
                                                                                    localStorage.setItem('roarme-proj-arch', v ? '0' : '1');
                                                                                }
                                                                                catch { /* private */ } return !v; }), "aria-expanded": archOpen, children: [_jsx("i", { className: "proj-arch-ico", children: I.archive }), _jsx("span", { children: "Archived Projects" }), _jsx("small", { children: done.length }), _jsx("i", { className: "proj-arch-chev", children: I.right })] }), archOpen && _jsx("div", { className: "proj-arch-list", children: done.map((r) => roomRow(r)) })] }));
                                                                })(), rowActs && (() => {
                                                                    const r = rooms.find((x) => x.room_id === rowActs.id);
                                                                    if (!r)
                                                                        return null;
                                                                    const go = (what) => { shutRow(); roomAct(what, what === 'mute' ? 0 : undefined, r); };
                                                                    const unread = r.unread > 0 || marked.includes(r.room_id);
                                                                    return (_jsx("div", { className: `row-acts ${rowActs.side}`, style: { top: rowActs.top, height: rowActs.h }, children: _jsx("div", { className: "ra-in", children: rowActs.side === 'left'
                                                                                ? _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "ra-unread", onClick: () => go('unread'), children: [_jsx("i", { children: I.unread }), _jsx("span", { children: unread ? 'Read' : 'Unread' })] }), _jsxs("button", { type: "button", className: "ra-pin", onClick: () => go('pin'), children: [_jsx("i", { children: I.pin }), _jsx("span", { children: pins.includes(r.room_id) ? 'Unpin' : 'Pin' })] })] })
                                                                                : _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "ra-mute", onClick: () => go('mute'), children: [_jsx("i", { children: r.muted ? I.bell : I.bellOff }), _jsx("span", { children: r.muted ? 'Unmute' : 'Mute' })] }), _jsxs("button", { type: "button", className: "ra-del", onClick: () => go('delete'), children: [_jsx("i", { children: I.trash }), _jsx("span", { children: "Delete" })] }), _jsxs("button", { type: "button", className: "ra-arch", onClick: () => go('archive'), children: [_jsx("i", { children: I.archive }), _jsx("span", { children: r.archived ? 'Unarchive' : 'Archive' })] })] }) }) }));
                                                                })(), hits.length > 0 && (_jsxs(_Fragment, { children: [_jsx("div", { className: "hits-head", children: "Messages" }), hits.map((h) => {
                                                                            const r = rooms.find((x) => x.room_id === h.room_id);
                                                                            if (!r)
                                                                                return null;
                                                                            return (_jsxs("button", { type: "button", className: "room hit", onClick: () => { setActiveId(h.room_id); setJump(h.id); }, children: [_jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url, name: titleOf(r), group: r.kind === 'group', saved: isSavedRoom(r, me.id) }), _jsxs("span", { className: "room-main", children: [_jsxs("span", { className: "room-top", children: [_jsxs("strong", { children: [tmlWord(titleOf(r)), r.kind === 'direct' && officialIds.includes(otherOf(r)?.id) && OFFICIAL] }), _jsx("small", { children: listTime(h.created_at) })] }), _jsx("span", { className: "room-bottom", children: _jsxs("span", { className: "room-prev", children: [h.user_id === me.id ? 'You: ' : r.kind === 'group' ? `${nameOf(people[h.user_id]).split(' ')[0]}: ` : '', mark(h.body)] }) })] })] }, h.id));
                                                                        })] }))] }, folder), pageDrag && (_jsx("div", { className: `rooms rooms-ghost ${pageDrag.dir > 0 ? 'next' : 'prev'}${prefs.listPreview ? '' : ' no-prev'}`, "aria-hidden": "true", children: listFor(pageDrag.id).slice(0, 16).map((r) => roomRow(r, true)) }))] }) })] })] })), tab === 'contacts' && (_jsxs("div", { className: "side-scroll contacts", ...contactsTouch, onTouchCancel: contactsTouch.onTouchEnd, children: [_jsxs("div", { className: "contacts-top", children: [_jsxs("label", { className: "search", children: [I.search, _jsx("input", { value: cq, onChange: (e) => setCq(e.target.value), placeholder: "Search" })] }), cPull > 0 && _jsx("div", { className: `ptr ptr-under${cPull >= 1 ? ' ready' : ''}${cPull === 2 ? ' spin' : ''}`, style: { '--p': Math.min(cPull, 1) }, "aria-hidden": "true", children: svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M20 12a8 8 0 1 1-2.3-5.6" }), _jsx("path", { d: "M20 4v5h-5" })] }), 20) })] }), bookGroups.length > 0 && (_jsxs("div", { className: "bk-groupbar", children: [_jsx("button", { type: "button", className: `bk-chip${bookGroup ? '' : ' on'}`, onClick: () => setBookGroup(''), children: "All" }), bookGroups.map((g) => _jsx("button", { type: "button", className: `bk-chip${bookGroup === g ? ' on' : ''}`, onClick: () => setBookGroup(bookGroup === g ? '' : g), children: g }, g))] })), !cq.trim() && !bookGroup && cRows.some((x) => x.fav) && (_jsx("div", { className: "contacts-favs", children: _jsx("div", { className: "contacts-favs-row", children: cRows.filter((x) => x.fav).slice(0, FAV_MAX).map((x) => (_jsxs("button", { type: "button", className: "contacts-fav", onClick: () => (x.e ? setBookOpen(x.e.id) : setCard(x.p.id)), children: [_jsx(Avatar, { src: x.e?.photo_url || x.p?.avatar_url, name: x.name, online: x.p ? dotOf(x.p) : undefined, size: 62 }), _jsx("span", { children: x.name.split(' ')[0] })] }, x.key))) }) })), _jsx("div", { className: `rooms contacts-list${cq.trim() ? ' searching' : ''}`, children: cRows.map((x) => (_jsxs("div", { className: `room contact${cHold?.key === x.key ? ' has-cap' : ''}`, role: "button", tabIndex: 0, onTouchStart: () => { clearTimeout(cHoldT.current); if (x.p || x.e?.phones?.[0]?.value)
                                                cHoldT.current = setTimeout(() => cHoldOpen(x.key), 480); }, onTouchMove: () => clearTimeout(cHoldT.current), onTouchEnd: () => clearTimeout(cHoldT.current), onTouchCancel: () => clearTimeout(cHoldT.current), onContextMenu: (e) => { e.preventDefault(); if (x.p || x.e?.phones?.[0]?.value)
                                                cHoldOpen(x.key); }, onClick: () => { if (Date.now() - cHoldAt.current < 700 || Date.now() - cHoldShut.current < 500)
                                                return; if (x.e)
                                                setBookOpen(x.e.id);
                                            else
                                                setCard(x.p.id); }, onKeyDown: (ev) => { if (ev.key === 'Enter') {
                                                if (x.e)
                                                    setBookOpen(x.e.id);
                                                else
                                                    setCard(x.p.id);
                                            } }, children: [_jsx(Avatar, { src: x.e?.photo_url || x.p?.avatar_url, name: x.name, online: x.p ? dotOf(x.p) : undefined, size: 34 }), _jsxs("span", { className: "room-main", children: [_jsx("span", { className: "room-top", children: _jsx("strong", { children: tmlWord(x.name) }) }), _jsx("span", { className: "room-bottom", children: _jsx("span", { className: `room-prev${x.p && onlineNow(x.p) ? ' is-online' : ''}`, "data-raw": "", children: x.p
                                                                    ? [x.e && (x.e.job_title || x.e.company) ? [x.e.job_title, x.e.company].filter(Boolean).join(' · ') : (x.p.username ? `@${x.p.username}` : ''), statusOf(x.p) || lastSeenText(x.p)].filter(Boolean).join(' · ')
                                                                    : [x.e.job_title, x.e.company].filter(Boolean).join(' · ') || x.e.phones?.[0]?.value || x.e.emails?.[0]?.value || '' }) })] }), cHold?.key === x.key && (() => {
                                                    const go = (fn) => (e) => { e.stopPropagation(); if (Date.now() - cHold.at < 450)
                                                        return; setCHold(null); fn(); };
                                                    const tel = x.e?.phones?.[0]?.value;
                                                    return (_jsx("div", { className: `call-cap hold${cHold.out ? ' out' : ''}`, onClick: (e) => e.stopPropagation(), children: x.p ? _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "round", "aria-label": "Voice Call", title: "Voice Call", onClick: go(() => startCall(x.p, directWith(x.p), false)), children: I.phoneHeavy }), _jsx("button", { type: "button", className: "round", "aria-label": "Video Call", title: "Video Call", onClick: go(() => startCall(x.p, directWith(x.p), true)), children: I.videoHeavy }), _jsx("button", { type: "button", className: "round", "aria-label": "Message", title: "Message", onClick: go(() => chatWith(x.p)), children: I.chats })] }) : tel ? _jsx("button", { type: "button", className: "round", "aria-label": "Phone Call", title: "Phone Call", onClick: go(() => { location.href = `tel:${tel.replace(/[^\d+]/g, '')}`; }), children: I.phoneHeavy }) : null }));
                                                })()] }, x.key))) }), _jsx(PhoneContactsTail, { q: cq }), !contacts.length && !book.length && _jsxs("div", { className: "calls-empty", children: [_jsx("span", { className: "side-panel-ico", children: I.person }), _jsx("b", { children: "No contacts yet" }), _jsx("p", { children: "People you chat with show up here." }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => setModal('newchat'), children: "Find people" })] })] })), tab === 'calls' && prefs.callsTab && (_jsx(_Fragment, { children: _jsx("div", { className: "side-scroll calls", children: _jsx(RecentCalls, { me: me, people: people, loadPeople: loadPeople, toast: toast, filter: callsFilter, editing: callsEdit, clearTick: callsClear, onCall: (p, roomId, video) => startCall(p, roomId || directWith(p), video), onInfo: infoFromCalls, empty: _jsxs("div", { className: "calls-empty", children: [_jsx("span", { className: "side-panel-ico", children: I.calls }), _jsx("b", { children: "No calls yet" }), _jsx("p", { children: "Call someone with + at the top, or from the phone and camera buttons in a chat." })] }) }) }) })), tab === 'settings' && _jsx(Suspense, { fallback: _jsx("div", { className: "side-scroll" }), children: _jsx(SettingsMenu, { me: me, setMe: setMe, page: setPage || 'general', onPage: setSetPage, onMedia: () => { if (window.matchMedia('(max-width: 760px)').matches)
                                        setSetPage(''); setTab('media'); }, onRoarMe: officialIds.length && !officialIds.includes(me.id) && !isAdmin ? openRoarMe : null, onInbox: isAdmin && officialIds.length ? () => setInboxOpen(true) : null, inboxCount: inboxCount }) }), tab === 'settings' && _jsx("a", { className: "foot-bar-empty", href: "https://www.themadlions.com", target: "_blank", rel: "noopener noreferrer", "aria-label": "THEMADLIONS website", children: _jsxs("span", { children: ["THE", _jsx("b", { children: "MAD" }), "LIONS"] }) }), tab === 'media' && _jsx(LibrarySide, { data: lib, rooms: visible, titleOf: titleOf, room: libRoom, onRoom: setLibRoom, face: (r, size = 36) => _jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url, name: titleOf(r), size: size, group: r.kind === 'group', saved: isSavedRoom(r, me.id) }) })] }), picking ? (_jsxs("nav", { className: "foot bulk", children: [_jsxs("button", { type: "button", className: "danger", disabled: !picked.length, onClick: bulkDelete, children: [I.trash, _jsx("span", { children: "Delete" })] }), _jsxs("button", { type: "button", disabled: !picked.length, onClick: bulkRead, children: [I.read, _jsx("span", { children: "Read" })] }), _jsxs("button", { type: "button", disabled: !picked.length, onClick: () => setModal('pickfolder'), children: [I.folder, _jsx("span", { children: "Move" })] }), _jsxs("button", { type: "button", disabled: !picked.length, onClick: bulkArchive, children: [I.archive, _jsx("span", { children: allArchived ? 'Unarchive' : 'Archive' })] })] })) : (_jsxs("nav", { ref: footLens, className: "foot lens", "data-travel": "", onClickCapture: (e) => { if (tasksOpen && !e.target.closest('.foot-tasks') && window.matchMedia('(max-width: 760px)').matches)
                            showTasks(false); }, children: [_jsxs("button", { type: "button", className: `foot-contacts${tab === 'contacts' && !tasksOpen ? ' on' : ''}`, onClick: () => setTab('contacts'), children: [FOOT_I.contacts, _jsx("span", { children: "Contacts" })] }), prefs.callsTab && _jsxs("button", { type: "button", className: `foot-calls${tab === 'calls' && !tasksOpen ? ' on' : ''}`, onClick: () => setTab('calls'), children: [FOOT_I.calls, _jsx("span", { children: "Calls" })] }), _jsxs("button", { type: "button", className: `foot-main${tab === 'chats' && folder !== 'mail' && !tasksOpen ? ' on' : ''}`, onClick: () => { setTab('chats'); setFolder('all'); }, children: [_jsxs("span", { className: "foot-ico", children: [FOOT_I.messages, unreadAll > 0 && _jsx("i", { children: unreadAll > 99 ? '99+' : unreadAll })] }), _jsx("span", { children: "Messages" })] }), mailOn && _jsxs("button", { type: "button", className: `foot-mail${tab === 'chats' && folder === 'mail' && !tasksOpen ? ' on' : ''}`, onClick: () => { setTab('chats'); mailHomeNext(); if (folder !== 'mail')
                                    setFolder('mail'); }, children: [_jsxs("span", { className: "foot-ico", children: [FOOT_I.mail, mailUn > 0 && _jsx("i", { children: mailUn > 99 ? '99+' : mailUn })] }), _jsx("span", { children: "Mail" })] }), tasksOn && _jsxs("button", { type: "button", className: `foot-tasks${tasksOpen ? ' open on' : ''}`, onClick: () => showTasks(!tasksOpen), title: "Tasks", children: [_jsxs("span", { className: "foot-ico", children: [FOOT_I.tasks, tasksKit.count > 0 && _jsx("i", { className: tasksKit.waiting ? 'ask' : '', children: tasksKit.count > 99 ? '99+' : tasksKit.count })] }), _jsx("span", { children: "Tasks" })] }), _jsxs("button", { type: "button", className: `foot-settings${(tab === 'settings' || tab === 'media') && !tasksOpen ? ' on' : ''}`, ...accHold, onClick: () => { if (Date.now() - accMenuAt.current < 700)
                                    return; setTab('settings'); }, children: [FOOT_I.settings, _jsx("span", { children: "Settings" })] })] }))] }), accMenu && createPortal(_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim acc-veil", "aria-label": "Close", onClick: () => { if (Date.now() - accMenuAt.current > 600)
                            setAccMenu(null); }, onContextMenu: (e) => e.preventDefault() }), _jsxs("div", { className: "menu acc-menu", role: "menu", style: { position: 'fixed', right: accMenu.right, bottom: accMenu.bottom, top: 'auto', left: 'auto' }, children: [[...accounts()].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0)).map((a) => {
                                const mine = a.id === me.id;
                                const nm = mine ? nameOf(me) : a.name || (a.username ? '@' + a.username : a.email);
                                return _jsxs("button", { type: "button", role: "menuitem", className: mine ? 'on' : '', onClick: () => { setAccMenu(null); if (!mine)
                                        switchAccount(a.id); }, children: [_jsx(Avatar, { src: mine ? me.avatar_url : a.avatar, name: nm, size: 22 }), _jsx("span", { children: nm }), mine && _jsx("i", { className: "acc-tick", children: I.check })] }, a.id);
                            }), accounts().length < MAX_ACCOUNTS && _jsxs(_Fragment, { children: [_jsx("hr", {}), _jsxs("button", { type: "button", role: "menuitem", onClick: () => { setAccMenu(null); addAccount(); }, children: [I.plus, _jsx("span", { children: "Add Account" })] })] })] })] }), document.body), gPull > 0 && createPortal(_jsx("div", { className: `ptr ptr-fixed${gPull >= 1 ? ' ready' : ''}${gPull === 2 ? ' spin' : ''}`, style: { '--p': Math.min(gPull, 1) }, "aria-hidden": "true", children: svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M20 12a8 8 0 1 1-2.3-5.6" }), _jsx("path", { d: "M20 4v5h-5" })] }), 20) }), document.body), _jsxs("main", { className: "main", children: [_jsx(NowPlaying, { onOpen: (id) => { setTab('chats'); setActiveId(id); } }), tab === 'settings' ? (_jsx(Suspense, { fallback: _jsx("div", { className: "set-body" }), children: _jsx(SettingsPage, { page: setPage || 'general', chosen: !!setPage, onPage: setSetPage, onBack: () => setSetPage(''), onFolderDone: doneFolder, toast: toast, me: me, setMe: setMe, profile: _jsx(Settings, { me: me, setMe: setMe, inline: true }), folders: allFolders, onFolders: (m) => (m === 'newfolder' ? editFolder('new') : m.startsWith('folder:') ? editFolder(m.slice(7)) : m.startsWith('delete:') ? deleteFolder(allFolders.find((f) => f.id === m.slice(7))) : openFolders()), folderKit: { folders: myFolders, setFolders: setMyFolders, rooms: visible, titleOf, seed: folderSeed, pickNow: folderPick, face: (r, size = 36) => _jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url, name: titleOf(r), size: size, group: r.kind === 'group', saved: isSavedRoom(r, me.id) }), onDeleted: (id) => { if (folder === id)
                                    setFolder('all'); } }, onFolderMenu: (f, e) => setFolderMenu({ f, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 160) }) }) })) : tab === 'media' ? (_jsx(Library, { data: lib, room: libRoom, people: people, me: me, rooms: visible, titleOf: titleOf, onChat: libChat, onBack: () => setTab('settings'), toast: toast })) : active ? (_jsxs("div", { className: proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) ? 'prw big' : 'prw-off', children: [_jsx(Room, { room: active, me: me, people: people, title: titleOf(active), other: otherOf(active), official: active.kind === 'direct' && officialIds.includes(otherOf(active)?.id), listen: listen, onRead: reloadSoon, onInfo: hands.onInfo, onBack: hands.onBack, rooms: rooms, titleOf: titleOf, toast: toast, jump: jump, onJumped: clearJump, prefs: prefs, clearedAt: cleared[active.room_id], roles: activeRoles.current, onAct: hands.onAct, onNewGroup: hands.onNewGroup, onTasks: tasksOn ? hands.onTasks : null, tasksCount: tasksKit.count, blocked: active.kind === 'direct' && blocks.has(otherOf(active)?.id), onUnblock: hands.onUnblock, onCall: hands.onCall, assetsAside: proOn && !!proKit.map[active.room_id] && (active.role === 'admin' || (Array.isArray(active.channels) ? active.channels : ['prod']).includes('pre')), wsOpen: wsShown(active.room_id) || poppedWs.includes(active.room_id), payOn: proOn && active.kind === 'group' && !!proKit.map[active.room_id], proArtist: proOn ? String((proKit.map[active.room_id]?.fields || []).find((f) => f.k === 'Title')?.v || '').trim() : '' }, active.room_id), proOn && active.kind === 'group' && proKit.map[active.room_id] && wsShown(active.room_id) && _jsx(ProPanel, { profile: active.kind === 'direct' ? (_jsx(Suspense, { fallback: null, children: _jsx(Profile, { inline: true, room: active, me: me, people: people, title: titleOf(active), other: otherOf(active), rooms: rooms, titleOf: titleOf, toast: toast, onClose: () => { }, onMessage: () => { }, onOpenRoom: (id) => setActiveId(id), onChanged: loadRooms, onLeft: () => { setActiveId(''); loadRooms(); }, loadPeople: loadPeople, blocked: blocks.has(otherOf(active)?.id), onBlocks: loadBlocks, onCall: (v) => callRoom(active, v) }) })) : null, room: active, other: otherOf(active), project: proKit.map[active.room_id], kit: proKit, rooms: rooms, titleOf: titleOf, toast: toast, onJump: (id) => libChat(active.room_id, id), onOpenRoom: (id) => { setTab('chats'); setActiveId(id); }, me: me, people: people, title: titleOf(active), onChanged: loadRooms }, `pro-${active.room_id}`)] })) : (_jsx("div", { className: "pick", children: _jsx("span", { className: "pick-mark", children: _jsx(Wordmark, { by: true }) }) }))] }), _jsx(ReportHost, { me: me, people: people, blocks: [...blocks], onBlocks: loadBlocks, toast: toast }), !POP_ROOM && _jsx(WhatsNewHost, {}), _jsx(GroupCallHost, { me: me, people: people, rooms: rooms, toast: toast }), _jsx(PlayerSheet, { onOpen: (id) => window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id })), onShare: (file, roomId) => setSongShare({ file, roomId }) }), songShare && _jsx(ShareSong, { file: songShare.file, pre: songShare.pre, me: me, rooms: rooms, titleOf: titleOf, toast: toast, onClose: () => setSongShare(null), onNewGroup: () => { songHold.current = songShare; setSongShare(null); player.close(); setGroupWith(null); setModal('newgroup'); }, onShowChat: songShare.roomId ? () => { const id = songShare.roomId; setSongShare(null); player.close(); window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id })); } : null }), _jsx(ReminderCards, { me: me, rooms: rooms, titleOf: titleOf, onOpen: libChat, onDue: (r, m) => {
                    if (POP_ROOM)
                        return;
                    if (prefsRef.current.sound)
                        chime();
                    if (!document.hidden || typeof Notification === 'undefined' || Notification.permission !== 'granted')
                        return;
                    const room = rooms.find((x) => x.room_id === r.room_id);
                    try {
                        const n = new Notification(tr('Reminder'), { body: `${room ? `${titleOf(room)}: ` : ''}${reminderText(m)}`, icon: './icon.svg', tag: `reminder-${r.id}` });
                        n.onclick = () => { window.focus(); libChat(r.room_id, r.message_id); n.close(); };
                    }
                    catch { /* not allowed here */ }
                } }), tasksOpen && _jsx(Suspense, { fallback: null, children: _jsx(TasksPanel, { me: me, people: people, contacts: contacts, kit: tasksKit, toast: toast, onClose: () => showTasks(false), onEdge: goStop, rooms: rooms, titleOf: titleOf, onOpenChat: (roomId, msgId) => { if (msgId)
                        libChat(roomId, msgId);
                    else {
                        setTab('chats');
                        setActiveId(roomId);
                    } } }) }), modal === 'invite' && _jsx(InviteModal, { me: me, toast: toast, onClose: () => setModal('') }), inboxOpen && _jsx(RoarMeInbox, { onClose: () => setInboxOpen(false) }), modal === 'newchat' && _jsx(NewChat, { me: me, onClose: () => setModal(''), onOpen: openRoom }), modal === 'phonefriends' && _jsx(PhoneFriends, { onClose: () => setModal(''), onOpen: openRoom }), modal === 'newcall' && _jsx(NewCall, { me: me, people: calls, phoneBook: book, toast: toast, onClose: () => setModal(''), onCall: (p, v) => { setModal(''); startCall(p, directWith(p), v); } }), modal === 'newgroup' && _jsx(NewGroup, { me: me, people: calls, start: groupWith, onClose: () => { setModal(''); setGroupWith(null); if (songHold.current) {
                    setSongShare(songHold.current);
                    songHold.current = null;
                } }, onOpen: (id) => { setGroupWith(null); const h = songHold.current; songHold.current = null; if (h) {
                    setModal('');
                    loadRooms();
                    setSongShare({ ...h, pre: [id] });
                }
                else
                    openRoom(id); } }), modal === 'info' && active && _jsx(Suspense, { fallback: null, children: _jsx(Profile, { room: active, me: me, people: people, title: titleOf(active), other: otherOf(active), rooms: rooms, titleOf: titleOf, toast: toast, onClose: () => { setModal(''); if (infoBack.current) {
                        infoBack.current = false;
                        setActiveId('');
                    } }, onMessage: () => { infoBack.current = false; setModal(''); }, onOpenRoom: (id) => { infoBack.current = false; setModal(''); setActiveId(id); }, onChanged: loadRooms, onLeft: () => { setActiveId(''); setModal(''); loadRooms(); }, loadPeople: loadPeople, blocked: active.kind === 'direct' && blocks.has(otherOf(active)?.id), onBlocks: loadBlocks, onCall: active.kind === 'direct' ? (v) => { setModal(''); callRoom(active, v); } : null }) }), cardPerson && (() => {
                // one card for everyone (Alex, 30 Nov): a RoarMe person in my contacts shows their entry, anyone else an entry made
                // from them, with Add to Contacts
                const p = cardPerson;
                const had = book.find((x) => x.person === p.id);
                const parts = nameOf(p).split(' ');
                const e = had || { first_name: parts.shift() || '', last_name: parts.join(' '), person: p.id, notes: p.my_note || '', photo_url: p.my_photo ? p.avatar_url || '' : '', phones: [], emails: [], websites: [], socials: [], addresses: [], groups: [], favourite: favs.includes(p.id) };
                const isBlocked = blocks.has(p.id);
                return (_jsx(BookCard, { me: me, entry: e, person: p, toast: toast, inBook: !!had, onClose: () => setCard(''), blocked: isBlocked, onBlock: async () => {
                        if (isBlocked) {
                            const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', p.id);
                            if (error)
                                toast(errText(error));
                            else {
                                loadBlocks();
                                toast(`${nameOf(p)} unblocked`);
                            }
                            return;
                        }
                        if (!window.confirm(`Block ${nameOf(p)}? They will not be able to message or call you, or add you to groups.`))
                            return;
                        const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: p.id });
                        if (error)
                            toast(errText(error));
                        else {
                            loadBlocks();
                            toast(`${nameOf(p)} blocked`);
                        }
                    }, onMessage: () => { setCard(''); chatWith(p); }, onCall: (v) => { setCard(''); startCall(p, directWith(p), v); }, onAddBook: () => { setCard(''); setBookEdit({ first_name: e.first_name, last_name: e.last_name, person: p.id, notes: e.notes, photo_url: e.photo_url }); }, onEdit: (o) => { setBookMerge(!!o?.merge); setCard(''); setBookEdit(had || { first_name: e.first_name, last_name: e.last_name, person: p.id, notes: e.notes, photo_url: e.photo_url }); }, onFav: had
                        ? async () => { if (!had.favourite && favFull())
                            return; try {
                            putBook(await saveEntry(me.id, { ...had, favourite: !had.favourite }));
                            toast(had.favourite ? 'Removed from Favourites' : 'Added to Favourites');
                        }
                        catch (x) {
                            toast(errText(x));
                        } }
                        : () => { const on = favs.includes(p.id); if (!on && favFull())
                            return; setFavs(on ? favs.filter((x) => x !== p.id) : [...favs, p.id]); toast(on ? 'Removed from Favourites' : 'Added to Favourites'); }, onDelete: had ? async () => { if (!window.confirm(`Delete ${entryName(had)} from your contacts?`))
                        return; try {
                        await deleteEntry(me.id, had.id);
                        setBook((l) => l.filter((x) => x.id !== had.id));
                        setCard('');
                        toast('Contact deleted');
                    }
                    catch (x) {
                        toast(errText(x));
                    } } : null }));
            })(), bookOpen && book.find((e) => e.id === bookOpen) && (() => {
                const e = book.find((x) => x.id === bookOpen);
                const p = e.person ? people[e.person] || null : null;
                return (_jsx(BookCard, { me: me, entry: e, person: p, toast: toast, onClose: () => setBookOpen(''), blocked: p ? blocks.has(p.id) : false, onBlock: p ? async () => {
                        if (blocks.has(p.id)) {
                            const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', p.id);
                            if (error)
                                toast(errText(error));
                            else {
                                loadBlocks();
                                toast(`${nameOf(p)} unblocked`);
                            }
                            return;
                        }
                        if (!window.confirm(`Block ${nameOf(p)}? They will not be able to message or call you, or add you to groups.`))
                            return;
                        const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: p.id });
                        if (error)
                            toast(errText(error));
                        else {
                            loadBlocks();
                            toast(`${nameOf(p)} blocked`);
                        }
                    } : null, onEdit: (o) => { setBookMerge(!!o?.merge); setBookOpen(''); setBookEdit(e); }, onMessage: () => { setBookOpen(''); if (p)
                        chatWith(p); }, onCall: (v) => { setBookOpen(''); if (p)
                        startCall(p, directWith(p), v); }, onInvite: () => { setBookOpen(''); setModal('invite'); }, onFav: async () => { if (!e.favourite && favFull())
                        return; try {
                        putBook(await saveEntry(me.id, { ...e, favourite: !e.favourite }));
                        toast(e.favourite ? 'Removed from Favourites' : 'Added to Favourites');
                    }
                    catch (x) {
                        toast(errText(x));
                    } }, onDelete: async () => { if (!window.confirm(`Delete ${entryName(e)} from your contacts?`))
                        return; try {
                        await deleteEntry(me.id, e.id);
                        setBook((l) => l.filter((x) => x.id !== e.id));
                        setBookOpen('');
                        toast('Contact deleted');
                    }
                    catch (x) {
                        toast(errText(x));
                    } } }));
            })(), bookEdit && _jsx(BookEdit, { me: me, autoMerge: bookMerge, entry: bookEdit.id || bookEdit.person || bookEdit.first_name ? bookEdit : null, allGroups: bookGroups, findPerson: findPerson, onClose: () => { setBookEdit(null); setBookMerge(false); }, toneRoom: bookEdit.person ? directWith({ id: bookEdit.person }) : null, onDelete: bookEdit.id ? async () => { const e = bookEdit; if (!window.confirm(`Delete ${entryName(e)} from your contacts?`))
                    return; try {
                    await deleteEntry(me.id, e.id);
                    setBook((l) => l.filter((x) => x.id !== e.id));
                    setBookEdit(null);
                    setBookOpen('');
                    toast('Contact deleted');
                }
                catch (x) {
                    toast(errText(x));
                } } : null, onSaved: async (saved) => {
                    putBook(saved);
                    setBookEdit(null);
                    setBookOpen(saved.id);
                    toast('Contact saved');
                    // a contact who is on RoarMe: the name, photo and notes I gave them also go to my side of RoarMe (roar_contacts), so
                    // the chats, calls and notifications show them the same way
                    if (saved.person) {
                        const nm = entryName(saved);
                        await supabase.from('roar_contacts').upsert({ owner: me.id, person: saved.person, nickname: nm === 'No name' ? '' : nm, note: saved.notes || '', ...(saved.photo_url ? { photo_url: saved.photo_url } : {}), updated_at: new Date().toISOString() });
                        loadPeople([saved.person]);
                    }
                } }), bookIO && _jsx(BookIO, { me: me, book: book, groups: bookGroups, toast: toast, onDone: setBook, onClose: () => setBookIO(false) }), modal === 'pickfolder' && (_jsx(Modal, { title: "Add to a folder", onClose: () => setModal(''), children: myFolders.length ? (_jsx("div", { className: "people", children: myFolders.map((f) => _jsxs("button", { type: "button", className: "person", onClick: () => addToFolder(f.id), children: [_jsx("span", { className: "file-ico", children: I.folder }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: tmlWord(f.name) }), _jsxs("small", { children: [f.rooms.length, " chats"] })] })] }, f.id)) })) : (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", children: "You have no folders yet." }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => editFolder('new'), children: "Make a folder" })] })) })), roomMenu && (_jsx(OnTop, { children: _jsx("div", { className: `ctx${roomMenu.mouse && !roomMenu.peek ? ' at' : ''}`, onClick: () => { if (!roomMenu.at || Date.now() - roomMenu.at > 450)
                        setRoomMenu(null); }, onPointerDown: (e) => { if (e.target === e.currentTarget && (!roomMenu.at || Date.now() - roomMenu.at > 450)) {
                        e.preventDefault();
                        closedAt.current = Date.now();
                        setRoomMenu(null);
                    } }, onContextMenu: (e) => { e.preventDefault(); setRoomMenu(null); }, children: _jsxs("div", { className: "ctx-stack", style: roomMenu.mouse && !roomMenu.peek ? { '--cx': `${roomMenu.x}px`, '--cy': `${roomMenu.y}px` } : undefined, onClick: (e) => { e.stopPropagation(); if (e.target === e.currentTarget && (!roomMenu.at || Date.now() - roomMenu.at > 450))
                            setRoomMenu(null); }, onClickCapture: (e) => { if (roomMenu.at && Date.now() - roomMenu.at < 450) {
                            e.stopPropagation();
                            e.preventDefault();
                        } }, children: [(!roomMenu.mouse || roomMenu.peek) && (_jsxs("div", { className: "ctx-card", role: "button", tabIndex: 0, onClick: () => { const r = roomMenu.r; setRoomMenu(null); setActiveId(r.room_id); }, children: [_jsxs("span", { className: "ctx-head", children: [_jsx("b", { children: titleOf(roomMenu.r) }), _jsx("small", { children: roomMenu.r.kind === 'group' ? 'Group' : otherOf(roomMenu.r) ? lastSeenText(otherOf(roomMenu.r)) : '' })] }), (() => {
                                        const lk = lookOf(roomMenu.r.room_id);
                                        return (_jsx("div", { className: "room-view ctx-wall", "data-bg": lk['data-bg'], "data-img": lk['data-img'], "data-own": lk['data-own'], "data-wop": lk['data-wop'], style: lk.style, children: _jsx(PeekList, { room: roomMenu.r, me: me, people: people, clearedAt: cleared[roomMenu.r.room_id] }) }));
                                    })()] })), !(roomMenu.mouse && roomMenu.peek) && _jsxs("div", { className: "room-menu menu-list ctx-menu", children: [roomMenu.mouse && !roomMenu.peek && _jsxs("button", { type: "button", onClick: (e) => { e.stopPropagation(); setRoomMenu((m) => ({ ...m, peek: true, sub: '' })); }, children: [I.chats, _jsx("span", { children: "Preview Messages" })] }), _jsxs("button", { type: "button", onClick: () => roomAct('pin'), children: [I.pin, _jsx("span", { children: pins.includes(roomMenu.r.room_id) ? 'Unpin' : 'Pin' })] }), proOn && roomMenu.r.kind === 'group' && !proKit.map[roomMenu.r.room_id] && _jsxs("button", { type: "button", onClick: () => { const r = roomMenu.r; setRoomMenu(null); proKit.save(r.room_id, { status: 'prep', fields: [{ k: 'Artist / Client', v: '' }, { k: 'Title', v: '' }, { k: 'Category', v: '' }], ...wsAllPatch() }).then(() => { toast('Moved to PROjects'); setActiveId(r.room_id); hubLink(r.room_id); }, (e) => toast(errText(e))); }, children: [FOOT_I.pro, _jsx("span", { children: "Make It a Project" })] }), roomMenu.r.muted
                                        ? _jsxs("button", { type: "button", onClick: () => roomAct('mute'), children: [I.bell, _jsx("span", { children: "Unmute" })] })
                                        : (_jsxs("div", { className: `has-sub${roomMenu.sub === 'mute' ? ' open' : ''}`, onPointerEnter: (e) => { if (e.pointerType === 'mouse') {
                                                const at = e.currentTarget.getBoundingClientRect();
                                                setRoomMenu((m) => ({ ...m, sub: 'mute', subAt: at }));
                                            } }, children: [_jsxs("button", { type: "button", onClick: (e) => { const at = e.currentTarget.parentElement.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: m.sub === 'mute' ? '' : 'mute', subAt: at })); }, children: [I.bellOff, _jsx("span", { children: "Mute" }), _jsx("i", { className: "sub-arrow", children: I.right })] }), roomMenu.sub === 'mute' && (_jsxs(SubFly, { at: roomMenu.subAt, children: [_jsx("button", { type: "button", onClick: () => roomAct('mute', 1), children: _jsx("span", { children: "For 1 hour" }) }), _jsx("button", { type: "button", onClick: () => roomAct('mute', 8), children: _jsx("span", { children: "For 8 hours" }) }), _jsx("button", { type: "button", onClick: () => roomAct('mute', 24), children: _jsx("span", { children: "For 1 day" }) }), _jsx("button", { type: "button", onClick: () => roomAct('mute', 168), children: _jsx("span", { children: "For 7 days" }) }), _jsx("button", { type: "button", onClick: () => roomAct('mute', 0), children: _jsx("span", { children: "Forever" }) })] }))] })), _jsxs("button", { type: "button", onClick: () => roomAct('unread'), onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                            setRoomMenu((m) => ({ ...m, sub: '' })); }, children: [I.unread, _jsx("span", { children: roomMenu.r.unread > 0 || marked.includes(roomMenu.r.room_id) ? 'Mark As Read' : 'Mark As Unread' })] }), _jsx("hr", {}), _jsxs("button", { type: "button", onClick: () => roomAct('archive'), children: [I.archive, _jsx("span", { children: roomMenu.r.archived ? 'Unarchive' : 'Archive' })] }), _jsxs("div", { className: `has-sub${roomMenu.sub === 'folder' ? ' open' : ''}`, onPointerEnter: (e) => { if (e.pointerType === 'mouse') {
                                            const at = e.currentTarget.getBoundingClientRect();
                                            setRoomMenu((m) => ({ ...m, sub: 'folder', subAt: at }));
                                        } }, children: [_jsxs("button", { type: "button", onClick: (e) => { const at = e.currentTarget.parentElement.getBoundingClientRect(); setRoomMenu((m) => ({ ...m, sub: m.sub === 'folder' ? '' : 'folder', subAt: at })); }, children: [I.folder, _jsx("span", { children: "Add to Folder" }), _jsx("i", { className: "sub-arrow", children: I.right })] }), roomMenu.sub === 'folder' && (_jsxs(SubFly, { at: roomMenu.subAt, children: [allFolders.filter((f) => f.id !== 'all' && f.id !== 'mail').map((f) => {
                                                        const r = roomMenu.r;
                                                        const on = f.custom ? f.rooms.includes(r.room_id) : f.id === 'archived' ? r.archived : (prefs.folderExtra?.[f.id] || []).includes(r.room_id);
                                                        const fixed = f.id === 'groups' && r.kind === 'group';
                                                        return _jsxs("button", { type: "button", disabled: fixed, onClick: () => roomAct(f.custom ? 'folder' : f.id === 'archived' ? 'archive' : 'readyfolder', f.id), children: [_jsx("span", { children: f.id === 'projects' ? _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] }) : f.name }), (on || fixed) && _jsx("i", { className: "sub-check", children: I.check })] }, f.id);
                                                    }), _jsx("hr", {}), _jsxs("button", { type: "button", onClick: () => roomAct('newfolder'), children: [I.plus, _jsx("span", { children: "New folder" })] })] }))] }), _jsx("hr", {}), _jsxs("button", { type: "button", className: "danger", onClick: () => roomAct('delete'), onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                            setRoomMenu((m) => ({ ...m, sub: '' })); }, children: [I.trash, _jsx("span", { children: roomMenu.r.kind === 'group' ? 'Delete and Leave' : 'Delete Chat' })] })] })] }) }) })), folderMenu && (() => {
                const allMuted = listFor(folderMenu.f.id).length > 0 && listFor(folderMenu.f.id).every((r) => r.muted);
                const folderMute = _jsxs("button", { type: "button", onClick: () => { const f = folderMenu.f; setFolderMenu(null); muteFolder(f); }, children: [allMuted ? I.bell : I.bellOff, _jsx("span", { children: allMuted ? 'Unmute All' : 'Mute All' })] });
                const folderReorder = _jsxs(_Fragment, { children: [_jsx("hr", {}), _jsxs("button", { type: "button", onClick: () => { setFolderMenu(null); setTab('chats'); setTabsEdit(true); }, children: [REORDER, _jsx("span", { children: "Reorder Tabs" })] })] });
                return (_jsxs(OnTop, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => { if (!folderMenu.at || Date.now() - folderMenu.at > 500)
                                setFolderMenu(null); }, onContextMenu: (e) => { e.preventDefault(); if (!folderMenu.at || Date.now() - folderMenu.at > 500)
                                setFolderMenu(null); } }), _jsx("div", { className: "room-menu folder-menu menu-list", style: folderMenu.bottom != null ? { left: folderMenu.x, bottom: folderMenu.bottom, top: 'auto' } : { left: folderMenu.x, top: folderMenu.y }, children: folderMenu.f.id === 'projects' ? (_jsxs(_Fragment, { children: [folderMute, folderReorder] })) : folderMenu.f.custom ? (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", onClick: () => { const f = folderMenu.f; setFolderMenu(null); editFolder(f.id); }, children: [I.edit, _jsx("span", { children: "Edit Folder" })] }), _jsxs("button", { type: "button", onClick: () => { setFolderChats(folderMenu.f.id); setFolderMenu(null); }, children: [I.plus, _jsx("span", { children: "Add Chats" })] }), folderMute, _jsx("hr", {}), _jsxs("button", { type: "button", className: "danger", onClick: () => {
                                            const f = folderMenu.f;
                                            setFolderMenu(null);
                                            if (!window.confirm(`Delete the folder ${f.name}? The chats in it stay.`))
                                                return;
                                            setMyFolders((list) => list.filter((x) => x.id !== f.id));
                                            if (folder === f.id)
                                                setFolder('all');
                                            toast('Folder deleted');
                                        }, children: [I.trash, _jsx("span", { children: "Delete" })] }), folderReorder] })) : (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", onClick: () => { const f = folderMenu.f; setFolderMenu(null); editFolder(f.id); }, children: [I.edit, _jsx("span", { children: "Edit Folder" })] }), _jsxs("button", { type: "button", onClick: () => { setFolderMenu(null); editFolder('new'); }, children: [I.plus, _jsx("span", { children: "New Folder" })] }), folderMenu.f.id !== 'archived' && folderMute, folderMenu.f.id !== 'all' && folderMenu.f.id !== 'unread' && (_jsxs(_Fragment, { children: [_jsx("hr", {}), _jsxs("button", { type: "button", className: "danger", onClick: () => {
                                                    const f = folderMenu.f;
                                                    setFolderMenu(null);
                                                    if (!window.confirm(`Delete the folder ${f.name}? The chats in it stay.`))
                                                        return;
                                                    setPrefs({ hiddenFolders: [...new Set([...(prefs.hiddenFolders || []), f.id])] });
                                                    if (folder === f.id)
                                                        setFolder('all');
                                                    toast('Folder deleted');
                                                }, children: [I.trash, _jsx("span", { children: "Delete" })] })] })), folderReorder] })) })] }));
            })(), folderChats && (() => {
                const f = myFolders.find((x) => x.id === folderChats);
                if (!f)
                    return null;
                const flip = (id) => setMyFolders((list) => list.map((x) => (x.id === f.id ? { ...x, rooms: x.rooms.includes(id) ? x.rooms.filter((y) => y !== id) : [...x.rooms, id] } : x)));
                return (_jsx(Modal, { title: `Chats in ${f.name}`, onClose: () => setFolderChats(''), foot: _jsx("button", { type: "button", className: "btn btn-main", onClick: () => setFolderChats(''), children: "Done" }), children: _jsx("div", { className: "people", children: visible.map((r) => (_jsxs("button", { type: "button", className: "person", onClick: () => flip(r.room_id), children: [_jsx(Avatar, { src: r.kind === 'group' ? r.avatar_url : otherOf(r)?.avatar_url, name: titleOf(r), size: 40, group: r.kind === 'group', saved: isSavedRoom(r, me.id) }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: tmlWord(titleOf(r)) }), _jsx("small", { children: r.kind === 'group' ? 'Group' : 'Private chat' })] }), _jsx("span", { className: `tick${f.rooms.includes(r.room_id) ? ' on' : ''}` })] }, r.room_id))) }) }));
            })(), peek && _jsx(Peek, { room: peek, me: me, people: people, title: titleOf(peek), clearedAt: cleared[peek.room_id], onClose: () => setPeek(null), onOpen: () => { setActiveId(peek.room_id); setPeek(null); } }), callScreen, note && _jsx("div", { className: "toast", role: "status", children: note }), _jsx(UpdateCard, {})] }));
}
/* Preview: a chat's last messages, looked at without opening it (so nothing is marked read) */
function Peek({ room, me, people, title, clearedAt, onClose, onOpen }) {
    return (_jsx(Modal, { title: title, onClose: onClose, foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: onClose, children: "Close" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: onOpen, children: "Open chat" })] }), children: _jsx(PeekList, { room: room, me: me, people: people, clearedAt: clearedAt }) }));
}
// the last messages of a chat, newest at the foot, read without marking anything read
function PeekList({ room, me, people, clearedAt }) {
    const [list, setList] = useState(null);
    const box = useRef(null);
    useEffect(() => {
        supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at', { ascending: false }).limit(30)
            .then(({ data }) => setList((data || []).filter((m) => !clearedAt || m.created_at > clearedAt).reverse()));
    }, [room.room_id, clearedAt]);
    useLayoutEffect(() => { if (box.current)
        box.current.scrollTop = box.current.scrollHeight; }, [list]);
    return (_jsxs("div", { className: "peek", ref: box, children: [list === null && _jsx("p", { className: "muted", children: "Loading\u2026" }), list && !list.length && _jsx("p", { className: "muted", children: "No messages." }), (list || []).map((m) => (_jsxs("div", { className: `peek-msg${m.user_id === me.id ? ' mine' : ''}`, children: [room.kind === 'group' && m.user_id !== me.id && _jsx("b", { style: { color: colorOf(m.user_id) }, children: nameOf(people[m.user_id]) }), _jsx("span", { children: m.kind === 'image' ? '📷 Photo' : m.kind === 'voice' ? '🎤 Voice message' : m.kind === 'file' ? (m.file?.round ? '📹 Video message' : `📎 ${m.file?.name || 'File'}`) : splitQuote(previewText(m.body, m.kind)).rest }), _jsx("small", { children: timeOf(m.created_at) })] }, m.id)))] }));
}
/* an admin's own corrections carry no "edited" (Alex, 8 Nov); asked once per start */
let adminAsk = null;
const amAdmin = () => (adminAsk ||= supabase.rpc('roar_is_admin').then(({ data }) => data === true, () => false));
/* ---------- one conversation ---------- */
// the official RoarMe account's mark beside its name (Alex, 19 Oct)
const FAV_STAR = svg(_jsx("path", { d: "m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" }), 15);
// three full dots for Edit as a round sign in Halo (Alex, 12 Nov, from a picture he sent)
// the heart reaction drawn as ours, in the accent (Alex, 14 Nov: "this heart, in the chosen accent")
const RX_HEART = _jsx("svg", { className: "rx-heart", viewBox: "0 0 24 24", "aria-hidden": "true", children: _jsx("path", { d: "M12 21s-7.5-4.6-9.6-9C.9 8.6 3 4.6 6.9 4.5c2.1 0 3.6 1.1 5.1 2.9 1.5-1.8 3-2.9 5.1-2.9 3.9.1 6 4.1 4.5 7.5C19.5 16.4 12 21 12 21z" }) });
// a photo or video message whose picture Edit can change (Alex, 21 Nov), and the sign of the button that does it
const mediaMsg = (m) => !!m && !m.sealed && !m.file?.asFile && !m.file?.round && !m.file?.bucket && (m.kind === 'image' || /^video\//.test(m.file?.type || ''));
const SWAP_I = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3.5", y: "3.5", width: "8", height: "8", rx: "2" }), _jsx("rect", { x: "12.5", y: "12.5", width: "8", height: "8", rx: "2" }), _jsx("path", { d: "M15 4.5h2.5a3 3 0 0 1 3 3V10M18.5 8l2 2 2-2M9 19.5H6.5a3 3 0 0 1-3-3V14M5.5 16l-2-2-2 2" })] }), 20);
const LOCK_OPEN = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "5", y: "10.5", width: "14", height: "10", rx: "2.6" }), _jsx("path", { d: "M8.5 10.5V7.5a3.5 3.5 0 0 1 6.9-.8" })] }), 16); // Encrypted Chat off
const DOTS3 = _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "currentColor", "aria-hidden": "true", children: [_jsx("circle", { cx: "5", cy: "12", r: "2.8" }), _jsx("circle", { cx: "12", cy: "12", r: "2.8" }), _jsx("circle", { cx: "19", cy: "12", r: "2.8" })] });
const WHEEL_COPIES = 5, WHEEL_MID = 2; // the folder wheel at the foot: copies of the folders in a row, the middle one the real one
// how far a chat slides open: two buttons on the left (Unread, Pin), three on the right (Mute, Delete, Archive)
const rowW = (side) => (side === 'right' ? 228 : 156);
const ROW_FAR = 0.52; // of the list's width: a slide on a chat longer than this turns the folder instead of opening the buttons
const REORDER = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "6", rx: "2" }), _jsx("path", { d: "M5 15v4M12 15v4M19 15v4M3.5 15h17" })] }), 16);
const OFFICIAL = _jsx("i", { className: "official", title: "Official RoarMe account", "aria-label": "Official", children: svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M12 2.5l2.4 1.8 3-.1.9 2.8 2.4 1.8-.9 2.8.9 2.8-2.4 1.8-.9 2.8-3-.1L12 21.5l-2.4-1.8-3 .1-.9-2.8L3.3 15.2l.9-2.8-.9-2.8 2.4-1.8.9-2.8 3 .1z", fill: "currentColor", stroke: "none" }), _jsx("path", { d: "M8.5 12.2l2.3 2.3 4.7-4.8", stroke: "#fff", strokeWidth: "2.2" })] }), 15) });
/* A message that is deleted dissolves and the ones under it close the gap (Alex, 12 Nov), before it leaves the list.
   back() puts it as it was if the deleting failed. */
function vanish(ids) {
    haptic(14); // a firmer tap as a message is taken away (27 Nov)
    const els = ids.map((id) => document.getElementById(`m-${id}`)).filter(Boolean);
    const back = () => els.forEach((el) => { el.classList.remove('msg-out', 'msg-out-go'); el.style.height = ''; });
    if (!els.length || calm())
        return { done: Promise.resolve(), back };
    els.forEach((el) => { el.style.height = `${el.offsetHeight}px`; el.classList.add('msg-out'); });
    requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el) => el.classList.add('msg-out-go'))));
    return { done: new Promise((r) => setTimeout(r, 430)), back };
}
// a group's sender: their picture or name opens my chat with them (the main Chat answers roarme-dm)
const toDm = (id) => { if (id)
    window.dispatchEvent(new CustomEvent('roarme-dm', { detail: { id } })); };
// a fresh list of messages, with every one that did not change kept as the object already on screen
function sameMsgs(prev, got) {
    if (!prev?.length)
        return got;
    const had = new Map(prev.map((m) => [m.id, m]));
    let all = prev.length === got.length;
    const out = got.map((m, i) => {
        const o = had.get(m.id);
        if (o && JSON.stringify(o) === JSON.stringify(m)) {
            if (prev[i] !== o)
                all = false;
            return o;
        }
        all = false;
        return m;
    });
    // a message that came live while the fresh copy was on its way stays
    const ids = new Set(got.map((m) => m.id)), lastAt = got[got.length - 1]?.created_at;
    const extra = lastAt ? prev.filter((m) => !ids.has(m.id) && m.created_at > lastAt) : [];
    return all && !extra.length ? prev : [...out, ...extra];
}
// the three chats and their stage colours (Pre orange, Production red, Post violet; version A of the sample, Alex 22 Nov)
const CHANS = [['pre', 'Pre Production', '#d48806'], ['prod', 'Production', '#e5483f'], ['post', 'Post Production', '#7b4dff']];
const Room = memo(function Room({ room, me, people, title, other, official = false, listen, onRead, onInfo, onBack, rooms, titleOf, toast, jump, onJumped, prefs, clearedAt, onAct, onNewGroup, blocked, onUnblock, onCall, onTasks, tasksCount = 0, roles = [], proArtist = '', assetsAside = false, wsOpen = true, payOn = false }) {
    // a PROjects group is three chats (Alex, 22 Nov): PRE PRODUCTION, PRODUCTION, POST PRODUCTION; one sees the tabs the
    // group's admins gave them (roar_my_rooms channels; the server holds it, supabase/project-channels.sql). A new message goes
    // into the tab that is open: the server reads roar_members.cur_channel, which is set here as a tab is chosen
    const chans = room.kind === 'group' && room.project && Array.isArray(room.channels) && room.channels.length ? room.channels : null;
    // what was sent from the project's Workspace shows in the chat; each person may fold one into a dot (Alex, 22 Nov)
    const [dots, setDots] = useState(() => { try {
        return new Set(JSON.parse(localStorage.getItem(`roarme-dots-${room.room_id}`) || '[]'));
    }
    catch {
        return new Set();
    } });
    const flipDot = (id) => setDots((d) => { const n = new Set(d); if (n.has(id))
        n.delete(id);
    else
        n.add(id); try {
        localStorage.setItem(`roarme-dots-${room.room_id}`, JSON.stringify([...n].slice(-500)));
    }
    catch { /* private window */ } return n; });
    const chanTouch = useRef(null);
    const [chanPick, setChan] = useState(() => { try {
        return localStorage.getItem(`roarme-chan-${room.room_id}`) || '';
    }
    catch {
        return '';
    } });
    const chan = chans ? (chans.includes(chanPick) ? chanPick : chans[0]) : null;
    const chanSwipeOn = !!(chans && chans.length > 1) && window.matchMedia('(max-width: 760px)').matches;
    useEffect(() => {
        if (!chan)
            return;
        try {
            localStorage.setItem(`roarme-chan-${room.room_id}`, chan);
        }
        catch { /* private window */ }
        supabase.from('roar_members').update({ cur_channel: chan }).eq('room_id', room.room_id).eq('user_id', me.id).then(() => { });
    }, [chan, room.room_id, me.id]);
    const [rawMsgs, setMsgs] = useState(() => keptMsgs(room.room_id) || []); // the chat's last messages kept on the device show at once (cache.js)
    // Encrypted Chat (Alex, 17 Oct): whether it is on here, and the messages with the locked ones opened on this device
    const [sealOn, reloadSeal] = useEncrypted(room.room_id);
    const msgs = useOpened(rawMsgs, room.room_id, me.id, sealOn?.id);
    const [keyOk, setKeyOk] = useState(true);
    useEffect(() => {
        let alive = true;
        if (sealOn)
            hasStretchKey(sealOn.id, me.id).then((ok) => { if (alive)
                setKeyOk(ok); });
        else
            setKeyOk(true);
        return () => { alive = false; };
    }, [sealOn, me.id]);
    const [sealAsk, setSealAsk] = useState(null); // the Turn on window: { missing, busy }
    const [more, setMore] = useState(true);
    // an unsent message waits for you, per chat (shown in the list as Draft:)
    const [, setDrafts] = useLocal('roarme-drafts', {});
    const [text, setText] = useState(() => { try {
        return (JSON.parse(localStorage.getItem('roarme-drafts')) || {})[room.room_id] || '';
    }
    catch {
        return '';
    } });
    // the others see "typing…" in their list until the box is empty again (sent, or wiped)
    useEffect(() => { if (!text.trim())
        sendTyping(room.room_id, me.id, false); }, [text, room.room_id, me.id]);
    useEffect(() => () => sendTyping(room.room_id, me.id, false), [room.room_id, me.id]);
    // while typing it is kept quietly on the device (the list does not show this chat's own draft while it is open, so
    // nothing needs drawing again); on leaving the chat the list is told, and shows Draft: (Alex, 21 Oct: lighter)
    const withDraft = (d, t) => {
        const has = !!t.trim();
        if (!has && !(room.room_id in d))
            return d;
        const n = { ...d };
        if (has)
            n[room.room_id] = t;
        else
            delete n[room.room_id];
        return n;
    };
    const textNow = useRef(text);
    textNow.current = text;
    // a draft Claude wrote for this chat while it is open joins the box at once (the list's loadRooms takes it in)
    useEffect(() => {
        const on = (e) => { if (e.detail?.room_id !== room.room_id)
            return; const b = e.detail.body; setText((t) => (t.trim() ? `${t}\n\n${b}` : b)); };
        window.addEventListener('roarme-cloud-draft', on);
        return () => window.removeEventListener('roarme-cloud-draft', on);
    }, [room.room_id]);
    useEffect(() => {
        const id = setTimeout(() => {
            try {
                const d = JSON.parse(localStorage.getItem('roarme-drafts')) || {};
                const n = withDraft(d, text);
                if (n !== d)
                    localStorage.setItem('roarme-drafts', JSON.stringify(n));
            }
            catch { /* private window */ }
        }, 400);
        return () => clearTimeout(id);
    }, [text, room.room_id]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => setDrafts((d) => withDraft(d, textNow.current)), [room.room_id]); // eslint-disable-line react-hooks/exhaustive-deps
    const [caret, setCaret] = useState(0);
    const [replyTo, setReplyTo] = useState(null);
    const [quote, setQuote] = useState(''); // the words picked from replyTo (Quote), '' for a whole reply
    const [quotePick, setQuotePick] = useState(null); // the message whose words are being picked, on a phone
    const [selBar, setSelBar] = useState(null); // { m, text, x, y }: words selected in a message, on a computer
    useEffect(() => { if (!replyTo)
        setQuote(''); }, [replyTo]);
    const [editing, setEditing] = useState(null);
    // a photo or video message's picture changed in Edit (Alex, 21 Nov): Edit Photo (the editor on it) or Replace Photo
    const [editFile, setEditFile] = useState(null); // { file, compress }
    const [editMedia, setEditMedia] = useState(null); // the files the editor is open on
    const [copyEdit, setCopyEdit] = useState(null); // { m, files, cap }: someone else's photo in the editor, sent back as a reply (Alex, 21 Nov)
    const [editMenu, setEditMenu] = useState(null); // where the small menu stands
    const [savingMedia, setSavingMedia] = useState(false);
    const replacePick = useRef(null);
    useEffect(() => { setEditFile(null); setEditMenu(null); }, [editing]);
    // scheduled messages (Alex, 18 Oct): hold Send or right click it; the clock in the box lists what waits
    const sched = useScheduled(room.room_id, me.id);
    const [schedNew, setSchedNew] = useState(false);
    const [remindFor, setRemindFor] = useState(null); // Remind Me on a message (src/reminders.jsx)
    const [tgOpen, setTgOpen] = useState(false); // Import from Telegram (src/tgImport.jsx)
    const [rolesOpen, setRolesOpen] = useState(false); // the group's roles for @mentions (src/roles.jsx)
    const [pinTab, setPinTab] = useState('all'); // in the pinned window: everything, or the files only
    const [schedEdit, setSchedEdit] = useState(null);
    const [schedList, setSchedList] = useState(false);
    const holdT = useRef(null);
    const held = useRef(false);
    // Send's long press opens a menu (Without Sound, Schedule, Locked); a slide up picks how important it is (Alex, 20 Nov)
    const [sendMenu, setSendMenu] = useState(null);
    const [capOpen, setCapOpen] = useState(false);
    const [lvl, setLvl] = useState(null);
    const slide = useRef(null);
    const sendBtn = useRef(null);
    const sendBtnRect = () => sendBtn.current?.getBoundingClientRect();
    // Delete for Me, and asking someone to delete what they wrote (Alex, 18 Oct; supabase/delete-asks.sql)
    // what I deleted for myself is kept on the device too, so a kept copy of the chat never flashes it (Alex, 19 Nov)
    const [hidden, setHidden] = useState(() => new Set(lsGet(`hides-${room.room_id}`) || []));
    // the chat's calendar, from a tap on a day's chip (Alex, 25 Nov; src/chatCal.jsx)
    const [calOpen, setCalOpen] = useState(false);
    const afterClear = (n, everyone) => {
        supabase.from('roar_msg_hides').select('message_id').eq('room_id', room.room_id).then(({ data }) => { if (data)
            setHidden(new Set(data.map((x) => x.message_id))); });
        load().then((got) => setMsgs((prev) => sameMsgs(prev, got)));
        toast(`${n} ${n > 1 ? 'days' : 'day'} cleared${everyone ? ' for both' : ' for you'}`);
    };
    const [asks, setAsks] = useState([]);
    useEffect(() => { lsSet(`hides-${room.room_id}`, [...hidden], 200); }, [hidden, room.room_id]);
    useEffect(() => {
        let alive = true;
        setAsks([]);
        supabase.from('roar_msg_hides').select('message_id').eq('room_id', room.room_id).then(({ data }) => { if (alive && data)
            setHidden((h) => { const n = new Set(data.map((x) => x.message_id)); return n.size === h.size && [...n].every((x) => h.has(x)) ? h : n; }); });
        supabase.from('roar_delete_asks').select('*').eq('room_id', room.room_id).eq('status', 'pending').then(({ data }) => { if (alive)
            setAsks(data || []); });
        const ch = supabase.channel(`roar-asks-${room.room_id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_delete_asks', filter: `room_id=eq.${room.room_id}` }, (ev) => {
            const a = ev.new;
            if (!a?.id)
                return;
            setAsks((l) => (a.status === 'pending' ? [...l.filter((x) => x.id !== a.id), a] : l.filter((x) => x.id !== a.id)));
            if (ev.eventType === 'UPDATE' && a.asked_by === me.id && a.status !== 'pending') {
                const who = nameOf(people[a.owner]);
                toast(a.status === 'accepted' ? `${who} deleted the message` : `${who} kept the message`);
            }
        })
            .subscribe();
        return () => { alive = false; supabase.removeChannel(ch); };
    }, [room.room_id]); // eslint-disable-line react-hooks/exhaustive-deps
    const hideForMe = async (m) => {
        setMenu(null);
        const out = vanish([m.id]);
        const { error } = await supabase.from('roar_msg_hides').upsert({ user_id: me.id, message_id: m.id, room_id: room.room_id });
        await out.done;
        if (error) {
            out.back();
            setErr(errText(error));
        }
        else
            setHidden((h) => new Set([...h, m.id]));
    };
    const askDelete = async (m) => {
        setMenu(null);
        const { data, error } = await supabase.rpc('roar_ask_delete', { msg: m.id });
        if (error) {
            setErr(errText(error));
            return;
        }
        setAsks((l) => [...l.filter((x) => x.id !== data), { id: data, message_id: m.id, room_id: room.room_id, asked_by: me.id, owner: m.user_id, status: 'pending' }]);
        toast(`Asked ${nameOf(people[m.user_id])} to delete it`);
    };
    const answerAsk = async (a, accept) => {
        setAsks((l) => l.filter((x) => x.id !== a.id));
        const { error } = await supabase.rpc('roar_answer_delete', { ask: a.id, accept });
        if (error) {
            setErr(errText(error));
            return;
        }
        if (accept)
            setMsgs((all) => all.map((x) => (x.id === a.message_id ? { ...x, deleted_at: new Date().toISOString(), body: '' } : x)));
        toast(accept ? 'Deleted for everyone' : 'Kept');
    };
    const [busy, setBusy] = useState('');
    const [err, setErr] = useState('');
    const [viewer, setViewer] = useState(null); // { items, index }
    const [menu, setMenu] = useState(null); // { m, x, y }
    const [wideIds, setWideIds] = useState(() => new Set()); // videos widened across the chat
    const [cinema, setCinema] = useState(null); // lights off: { kind: 'file' | 'embed', src, at }
    const flipWide = (id) => setWideIds((s) => { const n = new Set(s); if (n.has(id))
        n.delete(id);
    else
        n.add(id); return n; });
    const [headMenu, setHeadMenu] = useState(false);
    // the picture in the chat's head turns into a capsule of Call and Video (Alex, 15 Nov: the name already opens the
    // profile, so the picture does something of its own); a tap anywhere else or a few seconds turn it back
    const [callsOpen, setCallsOpen] = useState(false);
    useEffect(() => {
        if (!callsOpen)
            return undefined;
        const away = (e) => { if (!e.target.closest?.('.head-calls, .head-ava'))
            setCallsOpen(false); };
        const t = setTimeout(() => setCallsOpen(false), 6000);
        document.addEventListener('pointerdown', away, true);
        return () => { clearTimeout(t); document.removeEventListener('pointerdown', away, true); };
    }, [callsOpen]);
    const [picked, setPicked] = useState(null); // null, or the ids picked with Select
    const [forward, setForward] = useState(null); // the messages being forwarded
    const [replies, setReplies] = useState(null); // the message whose replies are listed
    const [reacts, setReacts] = useState([]); // { message_id, user_id, emoji }
    const [reads, setReads] = useState({}); // user id -> last_read_at
    const [flash, setFlash] = useState('');
    const [find, setFind] = useState(null); // null, or the words looked for in this chat
    const [findAt, setFindAt] = useState(0);
    // a group's video chat (groupcall.jsx): the bar over the chat and the cards it left
    const gc = useGroupCall(room.room_id, me.id, room.kind === 'group');
    const gcLive = gc.call?.id || '';
    const gcHere = gc.here.length;
    const joinGc = () => gc.call && window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: room.room_id, id: gc.call.id, video: false } }));
    // Telegram's way (Alex, 15 Nov): the search takes the head's place; under it, over the keyboard, a date to jump to and a person to look in
    const [findWho, setFindWho] = useState(''); // only this person's messages
    const [whoOpen, setWhoOpen] = useState(false);
    const dateRef = useRef(null);
    useEffect(() => { if (find === null) {
        setFindWho('');
        setWhoOpen(false);
    } }, [find]);
    const [attach, setAttach] = useState(null); // files waiting in the send window
    const attachCam = useRef(false); // the + opened the sheet: the camera comes first (Alex, 21 Nov)
    useEffect(() => { if (!attach)
        attachCam.current = false; }, [attach]);
    const [media, setMedia] = useState(false);
    const [headSub, setHeadSub] = useState(''); // Mute › or Auto-Delete › open in the ⋯ menu
    // the profile's Search and Chat Options (Halo, whose head has no ⋯) reach this chat's search and menu
    const roomActs = useRef({}); // what the profile's More menu asks of this chat, filled before it is drawn
    const backToPf = useRef(false); // a search or an action asked from the profile: reopen the profile once it is done
    const [backTick, setBackTick] = useState(0);
    useEffect(() => {
        // what came from the profile goes back to it when done (Alex, 15 Nov: X on the search, or a More item, landed in the chat)
        const fromPf = (e) => { if (e.detail?.fromProfile) {
            backToPf.current = true;
            setBackTick((n) => n + 1);
        } };
        const f = (e) => { fromPf(e); setFind(''); setFindAt(0); };
        const m = () => { setHeadSub(''); setHeadMenu(true); };
        const a = (e) => { if (!['delete', 'group'].includes(e.detail?.what))
            fromPf(e); roomActs.current[e.detail?.what]?.(e.detail?.arg); };
        window.addEventListener('roarme-find', f);
        window.addEventListener('roarme-headmenu', m);
        window.addEventListener('roarme-roomact', a);
        return () => { window.removeEventListener('roarme-find', f); window.removeEventListener('roarme-headmenu', m); window.removeEventListener('roarme-roomact', a); };
    }, []);
    const [walls, setWalls] = useLocal('roarme-walls', {}); // a wallpaper of its own, per chat
    const wall = walls[room.room_id] || prefs.background;
    const wallList = useWalls(true);
    // a built-in, one's own colour or one's own photo (Alex, 8 Nov); in Frost every chat stands on Frost's own wall
    const look = prefs.frost ? { 'data-bg': 'frost', style: {} } : wallLook(wall, wallList, prefs.wallStrength);
    const [wallPick, setWallPick] = useState(false);
    const [rec, setRec] = useState(null); // { started }
    const [outbox, setOutbox] = useState([]); // { id, name, preview, p, stage, holder }
    const recRef = useRef(null);
    // Telegram's way (Alex, 12 Nov): a tap on the microphone turns it into the camera and back; holding it records a voice
    // or a round video message, sliding left throws it away, sliding up locks it so the hand can let go
    const [recMode, setRecMode] = useLocal('roarme-rec-mode', 'voice');
    const [vrec, setVrec] = useState(null); // the round video being recorded: { started, cam, facing, locked, canFlip }
    const vRef = useRef(null);
    const [holdDx, setHoldDx] = useState(0);
    const stopRef = useRef({});
    const scrollRef = useRef(null);
    // the keyboard comes up or goes down (main.jsx roarme-kb-move): the messages keep their distance from the bottom while
    // the page changes height, so the last one rises with the writing box over the keyboard (Alex, 15 Nov)
    useEffect(() => {
        let raf = 0;
        const f = () => {
            const el = scrollRef.current;
            if (!el)
                return;
            const fromBottom = Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight);
            const until = performance.now() + 520;
            cancelAnimationFrame(raf);
            const hold = () => { el.scrollTop = el.scrollHeight - el.clientHeight - fromBottom; if (performance.now() < until)
                raf = requestAnimationFrame(hold); };
            raf = requestAnimationFrame(hold);
        };
        window.addEventListener('roarme-kb-move', f);
        return () => { window.removeEventListener('roarme-kb-move', f); cancelAnimationFrame(raf); };
    }, []);
    const inputRef = useRef(null);
    const [transferOpen, setTransferOpen] = useState(false);
    // RoarTransfer stands in the attach sheet's Transfer tab (Alex, 15 Nov): the sheet hands its place here
    const [transferSlot, setTransferSlot] = useState(undefined);
    // the people a contact can be shared from (the attach sheet's Contact tab): everyone in my chats
    const shareable = useMemo(() => [...new Set((rooms || []).flatMap((r) => r.members || []))].filter((id) => id !== me.id).map((id) => people[id]).filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [rooms, people, me.id]);
    // a RoarTransfer that is uploading with its window hidden, and how far it has got (Alex, 22 Oct)
    const [transferHidden, setTransferHidden] = useState(false);
    const [transferPct, setTransferPct] = useState(0);
    const transferHiddenRef = useRef(false);
    transferHiddenRef.current = transferHidden;
    const stick = useRef(true);
    const holdNew = useRef({ until: 0, user: false }); // the first moments of a chat stay at its newest message (see below)
    const holdingNew = () => !holdNew.current.user && performance.now() < holdNew.current.until;
    const PAGE = 60;
    const load = useCallback(async (before) => {
        let req = supabase.from('roar_messages').select('*').eq('room_id', room.room_id).order('created_at', { ascending: false }).limit(PAGE);
        if (before)
            req = req.lt('created_at', before);
        const { data } = await req;
        const got = (data || []).reverse();
        setMore(got.length === PAGE);
        return got;
    }, [room.room_id]);
    useEffect(() => {
        stick.current = true;
        let alive = true;
        let fresh = false;
        if (!keptMsgs(room.room_id))
            readMsgs(room.room_id).then((c) => { if (alive && !fresh && c?.length)
                setMsgs((m) => (m.length ? m : c)); });
        // the fresh copy keeps every message that did not change as the same object, so those rows are not drawn again,
        // and it lands after the chat's slide in, not in the middle of it (Alex, 19 Nov: "the animations stick as I go in")
        const born = performance.now();
        let wait = 0;
        load().then((got) => {
            fresh = true;
            const put = () => { if (alive)
                setMsgs((prev) => sameMsgs(prev, got)); };
            const left = 360 - (performance.now() - born);
            if (left > 0 && keptMsgs(room.room_id))
                wait = setTimeout(put, left);
            else
                put();
        });
        return () => { alive = false; clearTimeout(wait); };
    }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
    // back from the background (Alex, 21 Nov: "a notification comes with the phone locked, I go in and the message is not
    // there, I must go out and in again"): the iPhone froze the app and its live link, so on waking, or opening from a
    // notification, the open chat fetches its newest messages at once instead of waiting for the link to come back
    useEffect(() => {
        let last = 0;
        const wake = () => {
            if (document.hidden || Date.now() - last < 1500)
                return;
            last = Date.now();
            load().then((got) => setMsgs((prev) => sameMsgs(prev, got)));
            loadReacts();
            loadReads();
        };
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('focus', wake);
        window.addEventListener('roarme-wake', wake);
        return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); window.removeEventListener('roarme-wake', wake); };
    }, [load]);
    // what the chat shows is kept on the device for next time (its last 60)
    useEffect(() => { if (rawMsgs.length)
        keepMsgs(room.room_id, rawMsgs.filter((m) => !hidden.has(m.id))); }, [rawMsgs, hidden, room.room_id]);
    // reactions and how far each person has read
    const loadReacts = useCallback(() => supabase.from('roar_reactions').select('message_id, user_id, emoji').eq('room_id', room.room_id).then(({ data }) => setReacts(data || [])), [room.room_id]);
    // who has read up to where: the same answer again changes nothing on screen
    const loadReads = useCallback(() => supabase.from('roar_members').select('user_id, last_read_at').eq('room_id', room.room_id).then(({ data }) => {
        const n = Object.fromEntries((data || []).map((x) => [x.user_id, x.last_read_at]));
        setReads((o) => (JSON.stringify(o) === JSON.stringify(n) ? o : n));
    }), [room.room_id]);
    // pinned messages: as many as one likes, each with a pin on it; the bar opens them all in a window (Alex, 16 Oct)
    const [pinRows, setPinRows] = useState([]);
    const [pinView, setPinView] = useState(false);
    const [schedOpen, setSchedOpen] = useState(false);
    useEffect(() => {
        if (!backToPf.current)
            return undefined;
        if (find !== null || wallPick || schedOpen || rolesOpen || sealAsk)
            return undefined;
        const t = setTimeout(() => { if (backToPf.current) {
            backToPf.current = false;
            window.dispatchEvent(new Event('roarme-profile'));
        } }, 420);
        return () => clearTimeout(t);
    }, [backTick, find, wallPick, schedOpen, rolesOpen, sealAsk]);
    const [locOpen, setLocOpen] = useState(false);
    const [locView, setLocView] = useState(null);
    const [ordView, setOrdView] = useState(null); // an ordino opened from its card in the chat
    const [pdfView, setPdfView] = useState(null); // a PDF opened inside RoarMe
    // the message box grows with what is written, wrapped lines too; past a few lines a corner button makes it big
    // (Alex, 17 Oct, as on Telegram) and it shrinks back once the message is sent
    const [bigBox] = useState(false);
    // the box's corner button opens the whole screen for writing (Alex, 15 Nov, from Telegram's): BigWriter
    const [writer, setWriter] = useState(false);
    const [tall, setTall] = useState(false);
    // typing on (more letters, no fewer lines) only ever grows the box: it is measured as it is, without first being
    // squashed to nothing, which made the phone lay out the whole chat twice on every letter (Alex, 21 Oct: lighter)
    const sized = useRef({ text: null, big: null });
    useLayoutEffect(() => {
        const el = inputRef.current;
        if (!el)
            return;
        // the corner button shows from the third line (Alex, 15 Nov: "after two lines, at the third")
        const pastTwo = (t, full) => { const cs = getComputedStyle(t); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35 || 20; return full > lh * 2 + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 4; };
        const was = sized.current;
        const lines = (s) => s.split('\n').length;
        const grew = was.big === bigBox && was.text !== null && text.length >= was.text.length && lines(text) >= lines(was.text);
        sized.current = { text, big: bigBox };
        const max = bigBox ? Math.round(window.innerHeight * 0.55) : 200;
        // an empty box is always one line: measured while the chat was narrow (a project's chat beside its Workspace, a
        // slide in), the placeholder wrapped and the box kept two lines' height (Alex, 26 Nov)
        if (!text && !bigBox) {
            el.style.height = '';
            setTall(false);
            return;
        }
        if (grew) {
            const full = el.scrollHeight;
            if (!bigBox && full > el.clientHeight)
                el.style.height = `${Math.min(max, full)}px`;
            setTall(pastTwo(el, full));
            return;
        }
        el.style.height = 'auto';
        const full = el.scrollHeight;
        el.style.height = `${bigBox ? max : Math.min(max, full)}px`;
        setTall(pastTwo(el, full));
    }, [text, bigBox]);
    const [pinExtra, setPinExtra] = useState({});
    const loadPins = useCallback(() => supabase.from('roar_pins').select('message_id, pinned_by, pinned_at').eq('room_id', room.room_id).order('pinned_at').then(({ data }) => setPinRows(data || [])), [room.room_id]);
    useEffect(() => {
        loadReacts();
        loadReads();
        loadPins();
        const id = setInterval(() => { if (!document.hidden)
            loadReads(); }, 15000);
        return () => clearInterval(id);
    }, [loadReacts, loadReads, loadPins]);
    // live messages and reactions for this room
    const readsSoon = useRef(0);
    useEffect(() => () => clearTimeout(readsSoon.current), []);
    useEffect(() => listen((ev) => {
        if (ev.table === 'roar_pins') {
            if ((ev.new?.room_id || ev.old?.room_id || room.room_id) === room.room_id)
                loadPins();
            return;
        }
        if (ev.table === 'roar_reactions') {
            const r = ev.new?.room_id ? ev.new : ev.old;
            if (r?.room_id === room.room_id)
                loadReacts();
            return;
        }
        const m = ev.new;
        if (!m || m.room_id !== room.room_id)
            return;
        if (ev.eventType === 'INSERT' && m.kind === 'system' && (m.body === E2E_ON || m.body === E2E_OFF))
            reloadSeal();
        // a burst of messages asks once who has read them
        if (ev.eventType === 'INSERT' && m.file?.imported)
            return; // history brought from Telegram: it shows when the chat is read again
        if (ev.eventType === 'INSERT') {
            setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
            clearTimeout(readsSoon.current);
            readsSoon.current = setTimeout(loadReads, 1500);
        }
        if (ev.eventType === 'UPDATE')
            setMsgs((list) => list.map((x) => (x.id === m.id ? m : x)));
    }), [listen, room.room_id, loadReacts, loadReads, loadPins, reloadSeal]);
    // read: when the newest message is on screen and the window is in front
    const lastId = msgs[msgs.length - 1]?.id;
    useEffect(() => {
        if (!lastId)
            return;
        const mark = () => {
            if (document.hidden)
                return;
            supabase.from('roar_members').update({ last_read_at: new Date().toISOString() }).eq('room_id', room.room_id).eq('user_id', me.id).then(onRead);
        };
        mark();
        document.addEventListener('visibilitychange', mark);
        return () => document.removeEventListener('visibilitychange', mark);
    }, [lastId, room.room_id, me.id, onRead]);
    // keep to the bottom unless one has scrolled up to read
    useLayoutEffect(() => {
        const el = scrollRef.current;
        if (el && stick.current)
            el.scrollTop = el.scrollHeight;
    }, [msgs, outbox.length]);
    // a voice message, photo or video takes its full height only once it has loaded: while one is at the bottom, the chat
    // follows it, so the newest message is never left half under the writing box (Alex, 14 Nov)
    useEffect(() => {
        const el = scrollRef.current;
        if (!el || typeof ResizeObserver === 'undefined')
            return;
        let last = el.scrollHeight;
        // the first moments of a chat (Alex, 19 Nov: "it opened up there, not at the bottom"): while photos load and grow,
        // the chat stays at its newest message until the finger or the wheel moves it
        holdNew.current = { until: performance.now() + 2500, user: false };
        const mine = () => { holdNew.current.user = true; };
        el.addEventListener('touchstart', mine, { passive: true });
        el.addEventListener('wheel', mine, { passive: true });
        const ro = new ResizeObserver(() => {
            const h = el.scrollHeight;
            if (h > last && (stick.current || holdingNew())) {
                stick.current = true;
                el.scrollTop = h;
            }
            last = h;
        });
        const watch = () => { for (const c of el.children)
            ro.observe(c); };
        watch();
        const mo = new MutationObserver(watch);
        mo.observe(el, { childList: true });
        return () => { ro.disconnect(); mo.disconnect(); el.removeEventListener('touchstart', mine); el.removeEventListener('wheel', mine); };
    }, [room.room_id]);
    const [down, setDown] = useState(false);
    const downRef = useRef(false);
    const toLatest = () => { const el = scrollRef.current; if (!el)
        return; stick.current = true; el.scrollTo({ top: el.scrollHeight, behavior: calm() ? 'auto' : 'smooth' }); };
    const olderBusy = useRef(false); // one page of older messages at a time, however fast the scroll events come
    const onScroll = async (e) => {
        const el = e.currentTarget;
        if (holdingNew()) {
            stick.current = true;
            if (el.scrollHeight - el.scrollTop - el.clientHeight > 2)
                el.scrollTop = el.scrollHeight;
            return;
        }
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        // far enough up, the round arrow back to the newest messages shows over the microphone (Alex, 19 Nov)
        const far = el.scrollHeight - el.scrollTop - el.clientHeight > 600;
        if (far !== downRef.current) {
            downRef.current = far;
            setDown(far);
        }
        if (menu)
            setMenu(null);
        if (selBar)
            setSelBar(null);
        // back at the bottom of a long chat: the oldest pages read on the way up are let go, and come back if needed
        // (Alex, 21 Oct: RoarMe lighter; a chat scrolled far back no longer keeps every message in memory)
        if (stick.current && msgs.length > 240 && !find && !picked) {
            setMsgs((list) => list.slice(-150));
            setMore(true);
        }
        if (el.scrollTop < 60 && more && msgs.length && !olderBusy.current) {
            olderBusy.current = true;
            const h = el.scrollHeight;
            try {
                const older = await load(msgs[0].created_at);
                if (older.length) {
                    setMsgs((list) => { const have = new Set(list.map((m) => m.id)); return [...older.filter((m) => !have.has(m.id)), ...list]; });
                    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h + el.scrollTop; });
                }
            }
            finally {
                olderBusy.current = false;
            }
        }
    };
    // to a message: from the pinned bar, a quote, a search hit or a copied link
    const goTo = useCallback(async (id, opt) => {
        holdNew.current.user = true; // going to one message: the newest no longer holds the chat
        let el = document.getElementById(`m-${id}`);
        if (!el) {
            const at = (await supabase.from('roar_messages').select('created_at').eq('id', id).maybeSingle()).data?.created_at;
            if (at) {
                const { data } = await supabase.from('roar_messages').select('*').eq('room_id', room.room_id).gte('created_at', at).order('created_at').limit(400);
                if (data?.length) {
                    stick.current = false;
                    setMsgs((list) => { const have = new Set(list.map((x) => x.id)); return [...list, ...data.filter((x) => !have.has(x.id))].sort((a, b) => a.created_at.localeCompare(b.created_at)); });
                }
                await new Promise((r) => setTimeout(r, 80));
                el = document.getElementById(`m-${id}`);
            }
        }
        if (!el) {
            toast('That message is no longer here.');
            return;
        }
        stick.current = false;
        // a day from the chat's calendar (Alex, 26 Nov: "show me strongly where it starts"): its date chip comes to the middle
        // lit in the accent, and every message of that day glows for a moment, the first one most of all
        const day = opt?.day ? el.querySelector(':scope > .day') : null;
        (day || el).scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (opt?.day) {
            const rows = [el];
            for (let n = el.nextElementSibling; n && !n.querySelector(':scope > .day'); n = n.nextElementSibling)
                if (n.id?.startsWith('m-'))
                    rows.push(n);
            day?.classList.add('day-hl');
            rows.forEach((w) => w.querySelector(':scope > .msg')?.classList.add('day-glow'));
            setTimeout(() => { day?.classList.remove('day-hl'); rows.forEach((w) => w.querySelector(':scope > .msg')?.classList.remove('day-glow')); }, 3000);
        }
        setFlash(id);
        setTimeout(() => setFlash((f) => (f === id ? '' : f)), 2400);
    }, [room.room_id, toast]);
    useEffect(() => { if (jump && msgs.length) {
        goTo(jump);
        onJumped();
    } }, [jump, msgs.length, goTo, onJumped]);
    // on a phone, opening a chat no longer brings the keyboard up (Alex, 21 Oct): the box takes the focus there only for a reply or an edit
    useEffect(() => {
        if (find !== null)
            return;
        if (window.matchMedia('(pointer: coarse)').matches && !replyTo && !editing)
            return;
        if (!replyTo && !editing && Date.now() - arrowOpenAt < 800)
            return;
        inputRef.current?.focus();
    }, [room.room_id, replyTo, editing, find]);
    // the people of this chat, for @mentions
    const members = useMemo(() => (room.members || []).filter((id) => id !== me.id).map((id) => people[id]).filter(Boolean), [room.members, people, me.id]);
    const mentionQ = useMemo(() => {
        const before = text.slice(0, caret);
        const m = before.match(/(?:^|\s)@([\p{L}\p{N}_.]{0,24})$/u);
        return m ? m[1].toLowerCase() : null;
    }, [text, caret]);
    // @all, @here and the group's roles first, then its people (Alex, 20 Oct: mentions as in Slack, src/roles.jsx)
    const mentionHits = mentionQ === null || room.kind !== 'group' ? [] : [
        ...[['all', 'Everyone', 'Everyone in this group'], ['here', 'Online now', 'Who is in RoarMe right now']].filter(([n]) => n.startsWith(mentionQ)).map(([n, label, sub]) => ({ key: n, name: n, label, sub: `@${n} · ${sub}`, special: true })),
        ...roles.filter((g) => g.name.includes(mentionQ)).map((g) => ({ key: g.id, name: g.name, label: `@${g.name}`, sub: g.user_ids.length === 1 ? 'Role · 1 person' : `Role · ${g.user_ids.length} people`, special: true })),
        ...members.filter((p) => foldHas(nameOf(p), mentionQ) || foldHas(p.username, mentionQ)).map((p) => ({ key: p.id, name: p.username, label: nameOf(p), sub: `@${p.username}`, p })),
    ].slice(0, 8);
    const pickMention = (p) => {
        const before = text.slice(0, caret).replace(/@([\p{L}\p{N}_.]{0,24})$/u, `@${p.name} `);
        const next = before + text.slice(caret);
        setText(next);
        requestAnimationFrame(() => { const el = inputRef.current; if (el) {
            el.focus();
            el.selectionStart = el.selectionEnd = before.length;
            setCaret(before.length);
        } });
    };
    const send = async ({ quiet = false, level = 0, align = boxAlign } = {}) => {
        const body = prefs.autoEmoji ? swapEmoji(text.trim()) : text.trim();
        if (!body && !(editing && editFile))
            return;
        haptic(6); // a soft tap as the message leaves (Alex, 27 Nov: micro-vibrations where there were none)
        if (prefs.sentSound && !quiet)
            chime(prefs.sentSound); // Settings > Notifications and Sounds > Sound When Sending (30 Nov)
        setErr('');
        // while Encrypted Chat is on the text is locked here, before it leaves the device
        const kept = editing?.reply_to ? splitQuote(editing.body).quote : '';
        const full = editing ? (kept ? withQuote(kept, body) : body) : replyTo && quote ? withQuote(quote, body) : body;
        let out = full;
        const stretch = editing ? editing.sealed : sealOn?.id;
        if (stretch) {
            try {
                out = await sealText(full, stretch, room.room_id, me.id);
            }
            catch (e) {
                setErr(errText(e));
                return;
            }
            if (out.length > 20000) {
                setErr('Too long for one encrypted message. Send it in two parts.');
                return;
            }
        }
        if (editing && editFile) {
            // the new picture first: put up like any photo or video, then set on the same message
            if (savingMedia)
                return;
            setSavingMedia(true);
            try {
                const raw = editFile.file;
                const file = /^image\/(jpeg|png|webp)$/.test(raw.type) && editFile.compress ? await shrinkImage(raw, 2048, 0.85) : raw;
                const meta = await upload(file);
                if (/^image\/(jpeg|png|webp)$/.test(file.type) && !meta.bucket) {
                    try {
                        const small = await shrinkImage(file, 1080, 0.8);
                        if (small !== file)
                            meta.thumb = (await upload(small)).path;
                    }
                    catch { /* the whole photo shows */ }
                }
                if (/^video\//.test(file.type) && !meta.bucket) {
                    try {
                        const poster = file.poster || raw.poster || await videoPoster(file, 640);
                        if (poster)
                            meta.thumb = (await upload(poster)).path;
                    }
                    catch { /* the first frame shows */ }
                }
                const kind = /^image\//.test(file.type) && !/gif|svg/.test(file.type) && !meta.bucket ? 'image' : 'file';
                const { error } = await supabase.rpc('roar_replace_media', { msg: editing.id, f: meta, k: kind });
                if (error)
                    throw error;
                const stamp = new Date().toISOString();
                setMsgs((list) => list.map((x) => (x.id === editing.id ? { ...x, file: meta, kind, edited_at: stamp } : x)));
            }
            catch (e) {
                setErr(errText(e));
                setSavingMedia(false);
                return;
            }
            setSavingMedia(false);
        }
        if (editing) {
            const quiet = await amAdmin();
            const stamp = quiet ? editing.edited_at || null : new Date().toISOString();
            const { error } = await supabase.from('roar_messages').update({ body: out, edited_at: editFile ? new Date().toISOString() : stamp }).eq('id', editing.id);
            if (error) {
                setErr(errText(error));
                return;
            }
            setMsgs((list) => list.map((x) => (x.id === editing.id ? { ...x, body: out, edited_at: stamp } : x)));
            setEditing(null);
            setText('');
            return;
        }
        setText('');
        stick.current = true;
        // Without Sound (file.quiet) and Important / Urgent (file.level 1 / 2) ride on the message; roar-push reads them
        // a message laid out from full-screen writing keeps its alignment (file.align, Alex, 29 Nov)
        const al = align === 'center' || align === 'right' ? align : '';
        setBoxAlign('left');
        const extra = quiet || level || al ? { ...(quiet ? { quiet: true } : {}), ...(level ? { level } : {}), ...(al ? { align: al } : {}) } : null;
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, body: out, reply_to: replyTo?.id || null, ...(extra ? { file: extra } : {}) }).select().single();
        setReplyTo(null);
        if (error) {
            setErr(errText(error));
            setText(body);
            return;
        }
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
    };
    const canSched = !editing && !sealOn && !!text.trim();
    const scheduleIt = async ({ body, at, repeat }) => {
        const out = prefs.autoEmoji ? swapEmoji(body) : body;
        const e = await sched.add({ body: replyTo && quote ? withQuote(quote, out) : out, replyTo: replyTo?.id, at, repeat });
        if (e)
            return e;
        setSchedNew(false);
        setText('');
        setReplyTo(null);
        toast(`Scheduled for ${whenText(at.toISOString())}`);
        return '';
    };
    // what is on its way up: one tile each, with a ring that fills (Alex, 16 Oct)
    const setOut = (id, patch) => setOutbox((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    // the little pictures of photos on their way up: made small (a phone photo shown whole takes some 48 MB), and let go
    // when the photo is sent, or when the chat is left halfway (Alex, 21 Oct: RoarMe lighter)
    const previews = useRef(new Map());
    const left = useRef(false);
    useEffect(() => { left.current = false; return () => { left.current = true; previews.current.forEach((u) => URL.revokeObjectURL(u)); previews.current.clear(); }; }, []);
    const dropPreview = (id) => { const u = previews.current.get(id); if (u) {
        URL.revokeObjectURL(u);
        previews.current.delete(id);
    } };
    const dropOut = (id) => { dropPreview(id); setOutbox((l) => l.filter((y) => y.id !== id)); };
    const upload = async (file, kind, extra = {}, outId = null, viaTransfer = false) => {
        const safe = (file.name || 'file').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-80) || 'file';
        const path = `${room.room_id}/${crypto.randomUUID()}-${safe}`;
        // a sound file the computer did not name (some .wav, .aiff, .flac) gets its type from its ending, so it plays
        const ext = ((file.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase();
        const type = file.type || (ext && isAudioFile({ name: file.name }) ? `audio/${{ mp3: 'mpeg', m4a: 'mp4', aif: 'aiff', oga: 'ogg' }[ext] || ext}` : '');
        const holder = {};
        // a sound file up to AUDIO_MAX stays in the chat as a song however big (Alex, 4 Dec: "take big WAVs over 50 MB too")
        const big = isBig(file, viaTransfer);
        if (outId)
            setOut(outId, { holder, stage: 'up', size: file.size, big });
        await (big || file.size > SMALL_MAX ? tusUpload : uploadWithProgress)(big ? TRANSFER_BUCKET : 'roar-files', path, file, type, (p) => { if (outId)
            setOut(outId, { p }); }, holder);
        if (outId)
            setOut(outId, { stage: 'send', p: 1 });
        // RoarTransfer: past 50 MB the file goes to its own place and is kept 3 days (Alex, 16 Oct)
        const tr = big ? { bucket: TRANSFER_BUCKET, expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {};
        return { path, name: file.name, size: file.size, type, ...tr, ...extra };
    };
    // viaTransfer: the RoarTransfer button beside the clip (Alex, 16 Oct) sends the files as they are, any size up to 3 GB
    // hooks: the RoarTransfer window follows its own files (batch), can stop them, and hears each one sent
    // whatever is dropped on the chat (or, in Pro, on the workspace beside it) goes straight up into the chat, no window
    // (Alex, 22 Nov: "anything I drop in the chat, upload it, recognise it; not a window, not playing it")
    const dropIn = (files) => {
        if (!files.length)
            return;
        if (sealOn) {
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return;
        }
        toast(files.length === 1 ? `Sending ${files[0].name}` : `Sending ${files.length} files`);
        sendFiles(files, '', true);
    };
    const dropRef = useRef(dropIn);
    dropRef.current = dropIn;
    useEffect(() => { const f = (e) => { if (e.detail?.room === room.room_id && e.detail.files?.length)
        dropRef.current(e.detail.files); }; window.addEventListener('roarme-drop', f); return () => window.removeEventListener('roarme-drop', f); }, [room.room_id]);
    const sendFiles = async (files, caption = '', compress = true, viaTransfer = false, hooks = {}) => {
        if (sealOn) {
            setAttach(null);
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return;
        }
        // from the attach sheet's File tab: sent exactly as they are, as files (Alex, 15 Nov: photos raw, untouched)
        const asFile = !!hooks.asFile;
        if (viaTransfer || asFile)
            compress = false;
        setAttach(null);
        setErr('');
        const reply = hooks.replyTo || replyTo;
        setReplyTo(null);
        stick.current = true;
        // Standard quality shrinks videos to 720p first; anything still over 50 MB goes by RoarTransfer, up to 3 GB
        const shrinkVid = (f) => compress && isVideoFile(f) && canCompressVideo();
        const ok = files.filter((f) => { if (f.size > TRANSFER_MAX) {
            setErr(`${f.name} is over 3 GB, the most RoarTransfer takes.`);
            return false;
        } return true; });
        // Safari lets a video play only from inside the tap: each clip is readied now, before anything waits
        const handles = new Map(ok.filter(shrinkVid).map((f) => [f, prepareVideo(f)]));
        const tiles = ok.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, big: isBig(f, viaTransfer) && !shrinkVid(f), batch: hooks.batch, preview: '', p: 0, stage: 'prep' }));
        ok.forEach((f, i) => {
            if (!/^image\//.test(f.type))
                return;
            shrinkImage(f, 320, 0.7).then((small) => {
                const id = tiles[i].id;
                if (left.current)
                    return;
                const u = URL.createObjectURL(small);
                previews.current.set(id, u);
                setOutbox((l) => { if (!l.some((y) => y.id === id)) {
                    dropPreview(id);
                    return l;
                } return l.map((y) => (y.id === id ? { ...y, preview: u } : y)); });
            }).catch(() => { });
        });
        setOutbox((l) => [...l, ...tiles]);
        let n = 0;
        for (const raw of ok) {
            const tile = tiles[n];
            n += 1;
            if (hooks.stopped?.()) {
                dropOut(tile.id);
                continue;
            }
            const isImg = /^image\/(jpeg|png|webp)$/.test(raw.type);
            try {
                // the Gallery tab sends photos at one middle size, quick to send (Alex, 15 Nov: no SD / HD question any more)
                let file = isImg && compress ? await shrinkImage(raw, 2048, 0.85) : raw;
                if (handles.get(raw)) {
                    const small = await compressVideo(handles.get(raw), (p) => setOut(tile.id, { stage: 'shrink', p }));
                    if (small?.file)
                        file = small.file;
                    setOut(tile.id, { stage: 'prep', p: 0 });
                }
                const meta = await upload(file, null, {}, tile.id, viaTransfer);
                // a small copy of a photo for the chat itself: a phone no longer opens every photo whole (a 1600 px photo
                // takes about 8 MB once opened); the whole photo still opens full screen (Alex, 21 Oct: RoarMe lighter)
                if (asFile)
                    meta.asFile = true;
                if (hooks.editedCopy)
                    meta.editedCopy = true;
                if (/^image\/(jpeg|png|webp)$/.test(file.type) && !meta.bucket) {
                    try {
                        // lighter in the chat (Alex, 15 Nov), yet sharp on an iPhone's screen (21 Nov: "it almost pixelates"): 1080 px at
                        // .8; the whole photo opens full screen
                        const small = await shrinkImage(file, asFile ? 320 : 1080, 0.8);
                        if (small !== file)
                            meta.thumb = (await upload(small)).path;
                    }
                    catch { /* the chat shows the whole photo */ }
                }
                // a video shows in the chat as one still frame; the video itself loads only when it is played (Alex, 15 Nov)
                if (/^video\//.test(file.type) && !meta.bucket) {
                    try {
                        const poster = raw.poster || file.poster || await videoPoster(raw, asFile ? 320 : 640);
                        if (poster)
                            meta.thumb = (await upload(poster)).path;
                    }
                    catch { /* the chat reads the video's first frame itself */ }
                }
                stick.current = true;
                const last = n === ok.length;
                const { data, error } = await supabase.from('roar_messages').insert({
                    room_id: room.room_id, user_id: me.id, kind: !asFile && /^image\//.test(file.type) && !/gif|svg/.test(file.type) && !meta.bucket ? 'image' : 'file', body: last ? caption : '',
                    file: meta, reply_to: reply?.id || null,
                }).select().single();
                if (error)
                    throw error;
                stick.current = true;
                setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
                hooks.onFile?.(meta);
            }
            catch (e) {
                if (!e?.cancelled) {
                    setErr(`${raw.name}: ${errText(e)}`);
                    hooks.onError?.(raw.name, errText(e));
                }
            }
            releaseVideo(handles.get(raw));
            dropOut(tile.id);
        }
        hooks.onEnd?.();
    };
    // voice messages: record, then send or throw away
    const canVoice = typeof window !== 'undefined' && !!window.MediaRecorder && !!navigator.mediaDevices?.getUserMedia;
    const startVoice = async (locked = true) => {
        if (sealOn) {
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return;
        }
        try {
            if (prefs.pauseOnRec !== false)
                window.dispatchEvent(new CustomEvent('roarme-play', { detail: null })); // what is playing stops while recording
            const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
            const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
            const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
            const chunks = [];
            mr.ondataavailable = (e) => { if (e.data.size)
                chunks.push(e.data); };
            const started = Date.now();
            recRef.current = { mr, stream, chunks, type: mr.mimeType || type || 'audio/webm', started };
            mr.start(250);
            setRec({ started, stream, locked });
        }
        catch {
            setErr('The microphone is not allowed. Allow it in the browser to send voice messages.');
        }
    };
    const stopVoice = (keep) => {
        const r = recRef.current;
        setRec(null);
        if (!r)
            return;
        const started = r.started || Date.now();
        r.mr.onstop = async () => {
            r.stream.getTracks().forEach((t) => t.stop());
            recRef.current = null;
            if (!keep || Date.now() - started < 700)
                return; // a slip of the finger is not a message
            const dur = Math.max(1, Math.round((Date.now() - started) / 1000));
            const ext = /mp4/.test(r.type) ? 'm4a' : 'webm';
            const file = new File(r.chunks, `voice-${Date.now()}.${ext}`, { type: r.type.split(';')[0] });
            const tile = { id: crypto.randomUUID(), name: 'Voice message', size: file.size, preview: '', p: 0, stage: 'prep', voice: true };
            setOutbox((l) => [...l, tile]);
            stick.current = true;
            try {
                // its waveform rides with it, so nobody has to work it out again (Alex, 8 Nov)
                const peaks = await file.arrayBuffer().then((b) => peaksOf(b)).catch(() => null);
                const meta = await upload(file, 'voice', peaks ? { dur, peaks } : { dur }, tile.id);
                stick.current = true;
                const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'voice', body: '', file: meta, reply_to: replyTo?.id || null }).select().single();
                if (error)
                    throw error;
                setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
                setReplyTo(null);
            }
            catch (e) {
                if (!e?.cancelled)
                    setErr(errText(e));
            }
            dropOut(tile.id);
        };
        r.mr.stop();
    };
    // a round video message: the camera drawn square into a canvas (so the camera can be turned while it records), with
    // the microphone's sound; at most a minute
    const camOf = (facing) => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 720 }, height: { ideal: 720 } }, audio: false });
    const startVideo = async (locked = true) => {
        if (sealOn) {
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return;
        }
        let mic = null;
        try {
            if (prefs.pauseOnRec !== false)
                window.dispatchEvent(new CustomEvent('roarme-play', { detail: null }));
            // one question for both (Alex, 12 Nov: the iPhone asked twice, every time)
            const both = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } } });
            mic = new MediaStream(both.getAudioTracks());
            const cam = new MediaStream(both.getVideoTracks());
            const video = document.createElement('video');
            video.muted = true;
            video.playsInline = true;
            video.setAttribute('playsinline', '');
            video.srcObject = cam;
            await video.play().catch(() => { });
            const S = 480;
            const canvas = document.createElement('canvas');
            canvas.width = S;
            canvas.height = S;
            const g = canvas.getContext('2d');
            const v = { cam, mic, video, canvas, facing: 'user', raf: 0, chunks: [] };
            const draw = () => {
                v.raf = requestAnimationFrame(draw);
                const vw = v.video.videoWidth;
                const vh = v.video.videoHeight;
                if (!vw || !vh)
                    return;
                const side = Math.min(vw, vh);
                g.save();
                if (v.facing === 'user') {
                    g.translate(S, 0);
                    g.scale(-1, 1);
                }
                g.drawImage(v.video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, S, S);
                g.restore();
            };
            draw();
            v.canFlip = !!canvas.captureStream;
            const out = new MediaStream([...(v.canFlip ? canvas.captureStream(30) : cam).getVideoTracks(), ...mic.getAudioTracks()]);
            const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
            const mr = new MediaRecorder(out, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 1200000 });
            v.mr = mr;
            v.type = mr.mimeType || type || 'video/webm';
            mr.ondataavailable = (e) => { if (e.data.size)
                v.chunks.push(e.data); };
            mr.start(250);
            v.started = Date.now();
            vRef.current = v;
            setVrec({ started: v.started, cam, facing: 'user', locked, canFlip: v.canFlip, flash: false });
        }
        catch {
            mic?.getTracks().forEach((t) => t.stop());
            setErr('The camera is not allowed. Allow the camera and the microphone to send video messages.');
        }
    };
    const flipCam = async () => {
        const v = vRef.current;
        if (!v?.canFlip)
            return;
        const facing = v.facing === 'user' ? 'environment' : 'user';
        try {
            const cam = await camOf(facing);
            v.cam.getTracks().forEach((t) => t.stop());
            v.cam = cam;
            v.facing = facing;
            v.video.srcObject = cam;
            await v.video.play().catch(() => { });
            if (v.flash && facing !== 'user')
                cam.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ torch: true }] }).catch(() => { });
            setVrec((x) => x && { ...x, cam, facing });
        }
        catch { /* the other camera is not there */ }
    };
    // the flash: the back camera's light where the phone lets a page turn it on; with the front camera the screen goes white
    const flashCam = () => {
        const v = vRef.current;
        if (!v)
            return;
        const on = !v.flash;
        v.flash = on;
        if (v.facing !== 'user')
            v.cam.getVideoTracks()[0]?.applyConstraints?.({ advanced: [{ torch: on }] }).catch(() => { });
        setVrec((x) => x && { ...x, flash: on });
    };
    const stopVideo = (keep) => {
        const v = vRef.current;
        setVrec(null);
        if (!v)
            return;
        vRef.current = null;
        v.mr.onstop = async () => {
            cancelAnimationFrame(v.raf);
            v.cam.getTracks().forEach((t) => t.stop());
            v.mic.getTracks().forEach((t) => t.stop());
            const secs = (Date.now() - v.started) / 1000;
            if (!keep || secs < 0.7)
                return;
            const dur = Math.max(1, Math.round(secs));
            const ext = /mp4/.test(v.type) ? 'mp4' : 'webm';
            const file = new File(v.chunks, `Video message.${ext}`, { type: v.type.split(';')[0] });
            const tile = { id: crypto.randomUUID(), name: 'Video message', size: file.size, preview: '', p: 0, stage: 'prep', voice: true };
            setOutbox((l) => [...l, tile]);
            stick.current = true;
            try {
                const meta = await upload(file, 'file', { dur, round: true }, tile.id);
                stick.current = true;
                const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'file', body: '', file: meta, reply_to: replyTo?.id || null }).select().single();
                if (error)
                    throw error;
                setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
                setReplyTo(null);
            }
            catch (e) {
                if (!e?.cancelled)
                    setErr(errText(e));
            }
            dropOut(tile.id);
        };
        v.mr.stop();
    };
    stopRef.current = { voice: stopVoice, video: stopVideo };
    useEffect(() => {
        if (!vrec)
            return undefined;
        const id = setTimeout(() => stopRef.current.video(true), Math.max(0, 60000 - (Date.now() - vrec.started)));
        return () => clearTimeout(id);
    }, [vrec?.started]); // eslint-disable-line react-hooks/exhaustive-deps
    // leaving the chat throws away what is being recorded
    useEffect(() => () => { if (vRef.current)
        stopRef.current.video(false); if (recRef.current)
        stopRef.current.voice(false); }, []);
    // the iPhone shows its magnifier and starts choosing text when a finger rests on the button (Alex, 12 Nov); a touch
    // that is not passed on stops it, and the pointer events that do the recording still come
    const noLoupe = useCallback((el) => { if (el && !el.dataset.noLoupe) {
        el.dataset.noLoupe = '1';
        el.addEventListener('touchstart', (e) => { if (e.cancelable)
            e.preventDefault(); }, { passive: false });
    } }, []);
    // the microphone / camera button: a tap swaps them, a hold records, left throws away, up locks
    const holdStart = (e) => {
        if (e.button)
            return;
        if (!canVoice) {
            setErr('This browser cannot record voice messages.');
            return;
        }
        const mode = recMode;
        const h = { x: e.clientX, y: e.clientY, on: false, end: false, locked: false, p: null, d0: Date.now() };
        try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
        }
        catch { /* fine */ }
        const off = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
        const finish = (keep) => {
            if (h.end)
                return;
            h.end = true;
            off();
            setHoldDx(0);
            // the phone asked for the camera or the microphone meanwhile and the finger had to answer: keep it recording, locked
            const asked = keep && !h.ready;
            Promise.resolve(h.p).then(() => {
                if (asked && Date.now() - h.t0 > 900) {
                    if (mode === 'video')
                        setVrec((x) => x && { ...x, locked: true });
                    else
                        setRec((x) => x && { ...x, locked: true });
                }
                else
                    stopRef.current[mode](keep);
            });
        };
        const lock = () => {
            h.locked = true;
            off();
            setHoldDx(0);
            Promise.resolve(h.p).then(() => { if (mode === 'video')
                setVrec((x) => x && { ...x, locked: true });
            else
                setRec((x) => x && { ...x, locked: true }); });
        };
        const move = (ev) => {
            if (!h.on)
                return;
            const dx = ev.clientX - h.x;
            const dy = ev.clientY - h.y;
            if (dx < -110)
                finish(false);
            else if (dy < -80)
                lock();
            else
                setHoldDx(Math.min(0, dx));
        };
        const up = () => {
            if (!h.on) {
                clearTimeout(h.t);
                off();
                setRecMode(mode === 'video' ? 'voice' : 'video');
                return;
            }
            // the recording starts very soon so a hold answers at once; a touch this short was still a tap
            if (Date.now() - h.d0 < 300) {
                finish(false);
                setRecMode(mode === 'video' ? 'voice' : 'video');
                return;
            }
            finish(true);
        };
        const cancel = () => { clearTimeout(h.t); if (h.on)
            finish(false);
        else
            off(); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        h.t = setTimeout(() => { h.on = true; h.t0 = Date.now(); haptic?.(); h.p = Promise.resolve(mode === 'video' ? startVideo(false) : startVoice(false)).then(() => { h.ready = true; }); }, 130);
    };
    // an admin can delete anyone's message for everyone (Alex, 8 Nov: spam, insults); never edit it
    const [admin, setAdmin] = useState(false);
    useEffect(() => { amAdmin().then(setAdmin); }, []);
    const adminRemove = async (m) => {
        setMenu(null);
        if (!window.confirm('Delete this message for everyone, as admin?'))
            return;
        const { error } = await supabase.rpc('roar_admin_delete_message', { m: m.id });
        if (error) {
            setErr(errText(error));
            return;
        }
        await vanish([m.id]).done;
        setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, deleted_at: new Date().toISOString(), body: '' } : x)));
        toast('Deleted for everyone');
    };
    const remove = async (list) => {
        const ids = list.filter((m) => m.user_id === me.id).map((m) => m.id);
        if (!ids.length)
            return;
        const at = new Date().toISOString();
        const out = vanish(ids);
        const { error } = await supabase.from('roar_messages').update({ deleted_at: at, body: '' }).in('id', ids);
        await out.done;
        if (error) {
            out.back();
            setErr(errText(error));
        }
        else
            setMsgs((all) => all.map((x) => (ids.includes(x.id) ? { ...x, deleted_at: at, body: '' } : x)));
    };
    const react = async (m, emojiChar) => {
        haptic(8);
        setMenu(null);
        const mine = reacts.find((r) => r.message_id === m.id && r.user_id === me.id);
        if (mine?.emoji === emojiChar) {
            setReacts((list) => list.filter((r) => !(r.message_id === m.id && r.user_id === me.id)));
            await supabase.from('roar_reactions').delete().eq('message_id', m.id).eq('user_id', me.id);
        }
        else {
            setReacts((list) => [...list.filter((r) => !(r.message_id === m.id && r.user_id === me.id)), { message_id: m.id, user_id: me.id, emoji: emojiChar }]);
            const { error } = await supabase.from('roar_reactions').upsert({ message_id: m.id, room_id: room.room_id, user_id: me.id, emoji: emojiChar }, { onConflict: 'message_id,user_id' });
            if (error) {
                setErr(errText(error));
                loadReacts();
            }
        }
    };
    const pin = async (m) => {
        setMenu(null);
        const on = pinRows.some((p) => p.message_id === m.id);
        setPinRows((l) => (on ? l.filter((p) => p.message_id !== m.id) : [...l, { message_id: m.id, pinned_by: me.id, pinned_at: new Date().toISOString() }]));
        const { error } = on
            ? await supabase.from('roar_pins').delete().eq('message_id', m.id)
            : await supabase.from('roar_pins').insert({ message_id: m.id, room_id: room.room_id });
        if (error)
            setErr(errText(error));
        else
            toast(on ? 'Unpinned' : 'Pinned');
        loadPins();
    };
    const unpinAll = async () => {
        setPinView(false);
        setPinRows([]);
        const { error } = await supabase.from('roar_pins').delete().eq('room_id', room.room_id);
        if (error)
            setErr(errText(error));
        else
            toast('All unpinned');
        loadPins();
    };
    // a file sent before, sent again into this chat from the attach sheet's recent files (Alex, 12 Nov)
    const resend = async (m) => {
        if (sealOn) {
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return false;
        }
        const { data, error } = await copyMessageTo(m, room.room_id, me.id);
        if (error) {
            setErr(errText(error));
            return false;
        }
        stick.current = true;
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
        return true;
    };
    // a message that shows as a card (a scheduled call, a place, an article): its text in body, the card's details in file
    // a poll (Alex, 15 Nov): the message (its words are the question, for the list and notifications), then the poll's row
    const sendPoll = async (poll) => {
        if (sealOn) {
            setAttach(null);
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return false;
        }
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: `📊 ${poll.question}`, file: { poll: true } }).select().single();
        if (error) {
            setErr(errText(error));
            return false;
        }
        const { error: e2 } = await supabase.from('roar_polls').insert({ message_id: data.id, room_id: room.room_id, created_by: me.id, ...poll });
        if (e2) {
            await supabase.from('roar_messages').delete().eq('id', data.id);
            setErr(/roar_polls/.test(e2.message || '') ? 'Polls are not ready yet (supabase/polls.sql).' : errText(e2));
            return false;
        }
        stick.current = true;
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
        return true;
    };
    // a live location (Alex, 15 Nov): the message, then its row in roar_live that this phone keeps moving (live.js)
    const sendLive = async ({ lat, lng, acc, hours }) => {
        if (sealOn) {
            setAttach(null);
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return;
        }
        const until = hours ? new Date(Date.now() + hours * 3600e3).toISOString() : null;
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: 'Live Location', file: { live: { until }, location: { lat, lng, z: 16, name: 'Live Location', addr: '' } } }).select().single();
        if (error) {
            setErr(errText(error));
            return;
        }
        const { error: e2 } = await supabase.from('roar_live').insert({ message_id: data.id, room_id: room.room_id, user_id: me.id, lat, lng, acc, until });
        if (e2)
            setErr('Live location is not ready yet (supabase/live-location.sql).');
        else
            startLive(data.id, until);
        setAttach(null);
        stick.current = true;
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
    };
    const sendCard = async (body, file, done, close) => {
        if (sealOn) {
            close?.();
            setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
            return false;
        }
        const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body, file }).select().single();
        if (error) {
            setErr(errText(error));
            return false;
        }
        close?.();
        stick.current = true;
        setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
        if (file?.event)
            window.dispatchEvent(new Event('roarme-cal')); // the calendar under Tasks shows it at once
        if (done)
            toast(done);
        return true;
    };
    // one's own text messages can be changed; a locked one only while its stretch of Encrypted Chat is still on
    // a photo or video of one's own is edited too (its caption, and its picture through the button left of the box)
    const canEdit = (m) => m.user_id === me.id && (m.kind === 'text' || mediaMsg(m)) && !m.file?.capsule && (!m.sealed || (m.sealed === sealOn?.id && keyOk && !m.locked));
    const askSeal = async () => {
        setSealAsk({ missing: null });
        const missing = await withoutDevice(room.members || []).catch(() => []);
        setSealAsk((a) => (a ? { ...a, missing: missing.filter((id) => id !== me.id) } : a));
    };
    const turnOn = async () => {
        setSealAsk((a) => ({ ...a, busy: true }));
        try {
            await startEncrypted(room.room_id, room.members || [], me.id);
            setSealAsk(null);
            toast('Encrypted Chat is on');
        }
        catch (e) {
            setSealAsk(null);
            setErr(errText(e));
        }
        reloadSeal();
    };
    const turnOff = async () => {
        try {
            await endEncrypted(room.room_id);
            toast('Encrypted Chat is off');
        }
        catch (e) {
            setErr(errText(e));
        }
        reloadSeal();
    };
    const textOf = (m) => (m.kind === 'system' ? previewText(m.body, 'system') : m.sealed && !m.body ? 'Encrypted message' : m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? (m.file?.round ? 'Video message' : `${isAudioFile(m.file) ? '🎵 ' : ''}${m.file?.name || 'File'}`) : m.reply_to ? splitQuote(m.body).rest : m.body);
    const copy = async (s, what = 'Copied') => { try {
        await navigator.clipboard.writeText(s);
        haptic(6);
        toast(what);
    }
    catch {
        toast('Copy did not work here');
    } };
    // the first web address written in a message (Alex, 9 Nov: Copy Link only when the message has one, and it copies that)
    const urlIn = (m) => { const t = textOf(m); return typeof t === 'string' ? (t.match(/\bhttps?:\/\/[^\s<>"')\]]+/i)?.[0] || '').replace(/[.,;:!?]+$/, '') : ''; };
    // who has read a message of mine: everyone else whose read mark is past it
    const seenBy = (m) => Object.entries(reads).filter(([uid, at]) => uid !== me.id && at && at >= m.created_at).map(([uid]) => uid);
    const openMenu = (e, m) => {
        if (m.deleted_at || picked)
            return;
        e.preventDefault();
        const w = 250, h = 500;
        const x = Math.min(e.clientX, window.innerWidth - w - 12);
        const y = Math.max(70, Math.min(e.clientY, window.innerHeight - h - 12));
        setMenu({ m, x, y });
    };
    // the menu always fits on the screen (Alex, 8 Nov: "always inside the edges of the screen"): once it is drawn it is
    // measured, the reactions above the list too, without its opening zoom, and moved in from every edge, clear of the
    // clock and the home bar; taller than the screen, its list scrolls (styles.css)
    // Messages run on under the chat's head and soften there (Alex, 22 Nov, from Telegram's head: "this blur and fade,
    // not cut as ours"): the room is told how tall everything above the messages is (--under: the head, Now playing,
    // the pinned message), the stylesheet lets the list start that much higher and fades and blurs it there
    useLayoutEffect(() => {
        const sc = scrollRef.current;
        const host = sc?.parentElement;
        if (!sc || !host || typeof ResizeObserver === 'undefined')
            return;
        let ro = null;
        const put = () => {
            let h = 0;
            for (let n = sc.previousElementSibling; n; n = n.previousElementSibling) {
                const cs = getComputedStyle(n);
                if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none')
                    continue;
                h += n.offsetHeight + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
            }
            host.style.setProperty('--under', `${Math.round(h)}px`);
        };
        const watch = () => {
            ro?.disconnect();
            ro = new ResizeObserver(put);
            for (let n = sc.previousElementSibling; n; n = n.previousElementSibling)
                ro.observe(n);
            put();
        };
        const mo = new MutationObserver(watch);
        mo.observe(host, { childList: true });
        watch();
        return () => { mo.disconnect(); ro?.disconnect(); };
    }, [room.room_id]);
    const menuRef = useRef(null);
    useLayoutEffect(() => {
        const el = menuRef.current;
        if (!menu || !el)
            return;
        const safe = (() => {
            const p = document.createElement('div');
            p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
            document.body.appendChild(p);
            const c = getComputedStyle(p);
            const v = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
            p.remove();
            return v;
        })();
        const vw = window.visualViewport?.width || window.innerWidth;
        const vh = window.visualViewport?.height || window.innerHeight;
        const w = Math.max(el.offsetWidth, el.scrollWidth, ...[...el.children].map((c) => c.offsetWidth));
        const h = el.offsetHeight;
        let left = Math.max(8 + safe.l, Math.min(menu.x, vw - w - 8 - safe.r));
        let top = Math.max(8 + safe.t, Math.min(menu.y, vh - h - 8 - safe.b));
        // As Telegram's (Alex, 21 Nov): the pressed message stays sharp over the blurred chat (a copy of its row laid over
        // the veil, under the menu, taking no touches), the reactions stand right over it and the menu right under it, on
        // the message's own side; when they would not fit, the message moves up or down with them. A message too tall
        // for that keeps its place and the menu stands where the finger was, as before.
        let box = null;
        const rx = el.querySelector('.rx-pick');
        if (rx)
            rx.style.marginBottom = '';
        const row = document.getElementById(`m-${menu.m.id}`)?.querySelector('.msg');
        if (row) {
            const r = row.getBoundingClientRect();
            const cs = getComputedStyle(row);
            const c = row.cloneNode(true);
            c.classList.remove('fresh', 'flash', 'hit', 'hit-now');
            c.querySelectorAll('.held, .pressing').forEach((n) => n.classList.remove('held', 'pressing'));
            c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
            c.querySelectorAll('video, audio').forEach((v) => { v.removeAttribute('autoplay'); v.muted = true; });
            c.style.paddingLeft = cs.paddingLeft;
            c.style.paddingRight = cs.paddingRight;
            c.style.margin = '0';
            box = document.createElement('div');
            box.className = 'msg-lift';
            box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px`;
            box.appendChild(c);
            document.body.appendChild(box);
            // measured on the copy, which stands still at the very same place: the real message is sunk or mid-pop under the
            // finger just then (scaled), and its size read small, so the menu rode over the message's foot (Alex, 22 Nov)
            const b = (c.querySelector('.bubble') || c).getBoundingClientRect();
            const room = vh - 24 - safe.t - safe.b;
            if (!mouse && rx && h + b.height + 8 <= room) {
                rx.style.marginBottom = `${b.height + 8}px`;
                const mine = row.classList.contains('mine');
                el.dataset.side = mine ? 'r' : 'l';
                left = Math.max(8 + safe.l, Math.min(mine ? b.right - w : b.left, vw - w - 8 - safe.r));
                const want = b.top - rx.offsetHeight - 8;
                top = Math.max(8 + safe.t, Math.min(want, vh - (h + b.height + 8) - 8 - safe.b));
                // the message glides to its new place (Telegram's way), it does not jump
                if (top !== want) {
                    const dy = top - want;
                    if (calm())
                        box.style.top = `${r.top + dy}px`;
                    else
                        requestAnimationFrame(() => requestAnimationFrame(() => { if (box)
                            box.style.transform = `translateY(${dy}px)`; }));
                }
            }
        }
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        // leaving, as Telegram's: a copy of the menu draws back into its corner and fades, the reactions and the veil fade,
        // the message glides home; the real ones are already gone, so nothing waits on this
        return () => {
            if (calm()) {
                box?.remove();
                return;
            }
            const out = el.cloneNode(true);
            out.classList.add('tgm-out');
            const veil = document.createElement('div');
            veil.className = 'scrim blur msg-veil tgm-out';
            document.body.append(veil, out);
            if (box) {
                box.style.transform = '';
                box.classList.add('tgm-home');
            }
            const gone = box;
            setTimeout(() => { out.remove(); veil.remove(); gone?.remove(); }, 180);
        };
    }, [menu]);
    // The menu opens only on a message itself (Alex, 16 Oct): a right click on it with a mouse, a long press on it on a
    // touch screen (11 Nov: no longer a tap); a click on the empty space beside it does nothing. A double click is the quick reaction;
    // a photo, a link or a button inside it does its own thing.
    const tapTimer = useRef(0);
    const mouse = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const onBubble = (e) => !!e.target.closest?.('.bubble');
    const heldAt = useRef(0); // a long press just opened the menu: the click of the finger lifting does nothing more
    const liftGuard = useRef(0); // until then a click on the menu or its scrim is the finger lifting, not a choice
    const lifting = () => Date.now() < liftGuard.current;
    // a simple tap on a message opens nothing (Alex, 11 Nov): on a touch screen the menu comes only with a long press
    const onTap = () => { };
    const autoDl = room.kind === 'group' ? prefs.dlGroups !== false : prefs.dlPrivate !== false;
    const bornAt = useRef(Date.now()); // messages newer than the opening of the chat fly in
    const onDouble = (m, e) => {
        if (m.deleted_at || picked)
            return;
        const how = prefs.doubleTap;
        if (how === 'edit' && canEdit(m)) {
            setReplyTo(null);
            setEditing(m);
            setText(textOf(m));
        }
        else if (how === 'forward') {
            if (!m.sealed)
                setForward([m]);
        }
        else if (how === 'reply' || how === 'edit')
            setReplyTo(m);
        else {
            react(m, prefs.quick);
            if (!reactsOf[m.id]?.[prefs.quick]?.mine)
                burst(prefs.quick, e?.clientX, e?.clientY);
        }
    };
    // Quote (Alex, 31 Oct, after Telegram): words selected in one message with the mouse get a small bar, Copy and Quote;
    // on a phone, where messages are not selectable, the menu's Quote opens the message to pick the words from
    useEffect(() => {
        const el = scrollRef.current;
        if (!el || !mouse)
            return undefined;
        const elOf = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
        const up = () => setTimeout(() => {
            const s = window.getSelection();
            const t = s && !s.isCollapsed ? s.toString().trim() : '';
            const a = t && elOf(s.anchorNode)?.closest('.bubble .text');
            const row = a && a === elOf(s.focusNode)?.closest('.bubble .text') ? a.closest('[id^="m-"]') : null;
            const m = row && hands.current.byId[row.id.slice(2)];
            if (!m || m.deleted_at || m.kind !== 'text') {
                setSelBar(null);
                return;
            }
            const r = s.getRangeAt(0).getBoundingClientRect();
            setSelBar({ m, text: t, x: Math.max(90, Math.min(r.left + r.width / 2, window.innerWidth - 90)), y: Math.max(70, r.top) });
        }, 0);
        const gone = () => { const s = window.getSelection(); if (!s || s.isCollapsed)
            setSelBar(null); };
        el.addEventListener('mouseup', up);
        document.addEventListener('selectionchange', gone);
        return () => { el.removeEventListener('mouseup', up); document.removeEventListener('selectionchange', gone); };
    }, [room.room_id]); // eslint-disable-line react-hooks/exhaustive-deps
    const quoteIt = (m, words) => {
        setEditing(null);
        setReplyTo(m);
        setQuote(words.trim());
        setSelBar(null);
        setQuotePick(null);
        window.getSelection()?.removeAllRanges();
        requestAnimationFrame(() => inputRef.current?.focus());
    };
    // the small format bar: it shows over the box while some text is selected (Alex, 16 Oct)
    const [sel, setSel] = useState(null);
    const readSel = (el) => {
        const n = el && el.selectionEnd > el.selectionStart ? { a: el.selectionStart, b: el.selectionEnd } : null;
        // the phone's Cut / Copy menu comes with a new choice of words and goes once a button of ours is pressed, so the bar
        // steps up only for a choice the finger has just made (Alex, 29 Nov: "it moved for no reason")
        const o = selNow.current;
        if (!n)
            setMenuUp(false);
        else if (!o || o.a !== n.a || o.b !== n.b)
            setMenuUp(!barTap.current && !inApp());
        selNow.current = n;
        setSel(n);
        // the phone's own menu may still come up with a choice of words: our own stands, the phone's is told to go
        if (n && ownMenuRef.current) {
            clipNativeRef.current?.('hide').catch(() => { });
            setTimeout(() => clipNativeRef.current?.('hide').catch(() => { }), 250);
        }
    };
    const selNow = useRef(null);
    const ownMenuRef = useRef(false);
    const clipNativeRef = useRef(null);
    const [menuUp, setMenuUp] = useState(false);
    const barTap = useRef(false);
    // Paste with nothing chosen (Alex, 5 Dec: "it does not give me Paste though I copied from elsewhere"): the phone's own menu is off
    // while the box has the cursor, so a second tap on the box (or a hold on it) brings our Paste, as iOS does on the caret
    const [pasteUp, setPasteUp] = useState(false);
    const focusAt = useRef(0);
    const holdPaste = useRef(0);
    // inside the iPhone app the phone's own Cut / Copy / Paste menu is off while the box has the cursor
    // (mobile/ios-app/RoarMenu.swift), and ours stands over the Formatting Bar (Alex, 29 Nov)
    const clipNative = (m, args = {}) => { const C = window.Capacitor; try {
        return (C?.Plugins?.RoarMenu?.[m]?.(args) || C?.nativePromise?.('RoarMenu', m, args) || Promise.reject(new Error('no')));
    }
    catch (e) {
        return Promise.reject(e);
    } };
    const ownMenu = inApp();
    ownMenuRef.current = ownMenu;
    clipNativeRef.current = clipNative;
    const clip = async (what) => {
        const el = inputRef.current;
        if (!el)
            return;
        const a = el.selectionStart, b = el.selectionEnd;
        const picked = text.slice(a, b);
        if (what !== 'paste') {
            if (!picked)
                return;
            await clipNative('copy', { text: picked }).catch(() => navigator.clipboard?.writeText?.(picked));
            haptic(6);
            if (what === 'cut') {
                const v = text.slice(0, a) + text.slice(b);
                setText(v);
                requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a; readSel(el); });
            }
            else
                requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = b; readSel(el); });
            return;
        }
        let got = '';
        try {
            got = (await clipNative('paste'))?.text || '';
        }
        catch {
            try {
                got = await navigator.clipboard.readText();
            }
            catch { /* nothing to paste */ }
        }
        if (!got)
            return;
        const v = text.slice(0, a) + got + text.slice(b);
        setText(v);
        requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + got.length; readSel(el); });
    };
    // inside the iPhone app a long press that picks words may not reach React's onSelect, so the page's own selectionchange
    // and the finger's release read the choice too (Alex, 29 Nov: the bar stayed under the phone's Cut / Copy menu)
    useEffect(() => {
        const look = () => { const el = inputRef.current; if (el && document.activeElement === el)
            readSel(el); };
        const later = () => setTimeout(look, 350);
        document.addEventListener('selectionchange', look);
        document.addEventListener('touchend', later, true);
        return () => { document.removeEventListener('selectionchange', look); document.removeEventListener('touchend', later, true); };
    });
    /* the "Aa" button in the box (Alex, 29 Nov: "an easier way for the bar to come out"): it opens the bar with nothing
       selected; B, I, U or S then mark what is typed from there on until pressed again (typeMarks), selected words as before */
    const [fmtOpen, setFmtOpen] = useState(false);
    const [typeMarks, setTypeMarks] = useState([]);
    const composing = useRef(null); // where the keyboard's composition started (Greek accents), marked once it ends
    useEffect(() => { if (!text) {
        setFmtOpen(false);
        setTypeMarks([]);
    } }, [text]);
    const markTyped = (prev, next) => {
        if (!typeMarks.length || next.length <= prev.length)
            return null;
        let a = 0;
        while (a < prev.length && prev[a] === next[a])
            a++;
        let e = 0;
        while (e < prev.length - a && prev[prev.length - 1 - e] === next[next.length - 1 - e])
            e++;
        const b = next.length - e;
        if (b <= a)
            return null;
        let t = next, ra = a, rb = b;
        for (const k of typeMarks) {
            const r = markName(t, ra, rb, k);
            t = r.text;
            ra = r.a;
            rb = r.b;
        }
        return { t, caret: rb };
    };
    const typeIn = (el, v) => {
        const r = composing.current == null ? markTyped(text, v) : null;
        if (!r) {
            setText(v);
            return;
        }
        setText(r.t);
        requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = r.caret; setCaret(r.caret); });
    };
    /* the Formatting Bar (Alex, 29 Nov, A of https://claude.ai/artifact/3xQPQeGekhXWzsYXnNYkBh): with Settings > Chats > Typing >
       Formatting Bar on, it rises by itself over the box with the first letter, exactly as wide as the box: Undo, Redo · B, I,
       U, S · Bullets, Numbers. Off, the Aa and the bar over selected words stay as they were. */
    const barOn = !!prefs.fmtBar;
    // the message's alignment, set in full-screen writing and kept when it closes, so the writing box shows it and sends it too
    const [boxAlign, setBoxAlign] = useState('left');
    const [boxIn, setBoxIn] = useState(false);
    const barHold = useRef(0);
    const hist = useRef({ past: [text], at: 0, t: 0, skip: false });
    useEffect(() => {
        const h = hist.current;
        if (h.skip) {
            h.skip = false;
            return;
        }
        if (!text) {
            hist.current = { past: [''], at: 0, t: 0, skip: false };
            setBoxAlign('left');
            return;
        }
        if (h.past[h.at] === text)
            return;
        const now = Date.now();
        // letters typed close together are one step; a pause or a mark starts the next
        if (now - h.t < 700 && h.at > 0 && h.at === h.past.length - 1)
            h.past[h.at] = text;
        else {
            h.past = h.past.slice(0, h.at + 1);
            h.past.push(text);
            if (h.past.length > 100)
                h.past.shift();
            h.at = h.past.length - 1;
        }
        h.t = now;
    }, [text]);
    const histGo = (d) => {
        const h = hist.current, i = h.at + d;
        if (i < 0 || i >= h.past.length)
            return;
        h.at = i;
        h.skip = true;
        h.t = 0;
        const v = h.past[i];
        setText(v);
        const el = inputRef.current;
        if (el)
            requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = v.length; });
    };
    const NUM_RX = /^\d+\. /;
    const listBox = (kind) => {
        const el = inputRef.current;
        if (!el)
            return;
        const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1;
        let b = text.indexOf('\n', el.selectionEnd);
        if (b < 0)
            b = text.length;
        const lines = text.slice(a, b).split('\n');
        const has = (l) => (kind === 'ul' ? l.startsWith('• ') : NUM_RX.test(l));
        const on = lines.every(has);
        const bare = (l) => l.replace(/^• /, '').replace(NUM_RX, '');
        const block = lines.map((l, i) => (on ? bare(l) : (kind === 'ul' ? `• ${bare(l)}` : `${i + 1}. ${bare(l)}`))).join('\n');
        hist.current.t = 0;
        const next = text.slice(0, a) + block + text.slice(b);
        setText(next);
        requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + block.length; setCaret(a + block.length); });
    };
    // Enter on a "• " or "3. " line goes on with the next one; an empty one ends the list
    const listEnter = (e) => {
        const el = e.currentTarget;
        const p = el.selectionStart;
        const a = text.lastIndexOf('\n', p - 1) + 1;
        const line = text.slice(a, p);
        const num = line.match(/^(\d+)\. /);
        if (!line.startsWith('• ') && !num)
            return false;
        e.preventDefault();
        if (line === '• ' || (num && line === num[0])) {
            const v = text.slice(0, a) + text.slice(p);
            setText(v);
            requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a; });
            return true;
        }
        const lead = num ? `${+num[1] + 1}. ` : '• ';
        const v = `${text.slice(0, p)}\n${lead}${text.slice(el.selectionEnd)}`;
        setText(v);
        requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = p + 1 + lead.length; setCaret(p + 1 + lead.length); });
        return true;
    };
    const applyMark = (mark) => {
        const el = inputRef.current;
        if (!el)
            return;
        const k = UNI_MARK[mark];
        if (k && el.selectionStart === el.selectionEnd) {
            setTypeMarks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l.filter((x) => !(k === 'b' && x === 'i') && !(k === 'i' && x === 'b')), k]));
            return;
        }
        const r = markSel(el, text, mark);
        if (!r)
            return;
        const { next, caretA, caretB } = r;
        setText(next);
        requestAnimationFrame(() => { el.focus(); el.selectionStart = caretA; el.selectionEnd = caretB; readSel(el); });
    };
    const onKey = (e) => {
        // Cmd/Ctrl + B bold, I italic, U underline, E code, Shift+X strike, Shift+P spoiler, around what is selected
        const fmtKey = (e.metaKey || e.ctrlKey) && ({ b: '**', i: '_', u: '__', e: '`', ...(e.shiftKey ? { x: '~~', p: '||' } : {}) })[e.key.toLowerCase()];
        if (fmtKey && e.currentTarget) {
            e.preventDefault();
            applyMark(fmtKey);
            return;
        }
        if (mentionHits.length && (e.key === 'Enter' || e.key === 'Tab')) {
            e.preventDefault();
            pickMention(mentionHits[0]);
            return;
        }
        // a phone sends with the arrow and Enter is a new line, unless chosen otherwise (Alex, 15 Nov; prefs.enterSendsPhone)
        const enterSends = onPhone() ? !!prefs.enterSendsPhone : prefs.enterSends;
        const sendKey = enterSends ? e.key === 'Enter' && !e.shiftKey : e.key === 'Enter' && (e.metaKey || e.ctrlKey);
        if (sendKey) {
            e.preventDefault();
            send();
            return;
        }
        if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && listEnter(e))
            return;
        // with nothing to cancel, Esc lets the writing box go, so the keyboard's arrows move about the chats (26 Nov)
        if (e.key === 'Escape') {
            if (!replyTo && !editing)
                e.currentTarget.blur();
            setReplyTo(null);
            if (editing) {
                setEditing(null);
                setText('');
            }
        }
        if (e.key === 'ArrowUp' && !text && !e.altKey) {
            const mine = [...msgs].reverse().find((m) => canEdit(m) && !m.deleted_at);
            if (mine) {
                e.preventDefault();
                setEditing(mine);
                setText(mine.body);
            }
        }
    };
    // looking for words in this chat
    const found = useMemo(() => {
        const t = fold((find || '').trim());
        if (!t && !findWho)
            return [];
        return msgs.filter((m) => !m.deleted_at && m.kind !== 'system' && (!findWho || m.user_id === findWho) && (!t || (m.body && fold(m.body).includes(t)))).map((m) => m.id);
    }, [find, msgs, findWho]);
    // the first message of a chosen day (or the nearest after it)
    const goDay = (v) => {
        if (!v)
            return;
        const from = new Date(`${v}T00:00:00`).getTime();
        const m = msgs.find((x) => !x.deleted_at && new Date(x.created_at).getTime() >= from) || msgs[msgs.length - 1];
        if (m)
            goTo(m.id);
    };
    const pickDay = () => { const el = dateRef.current; if (!el)
        return; try {
        el.showPicker ? el.showPicker() : el.click();
    }
    catch {
        el.click();
    } };
    useEffect(() => { if (found.length) {
        const id = found[found.length - 1 - Math.min(findAt, found.length - 1)];
        if (id)
            goTo(id);
    } }, [found, findAt]); // eslint-disable-line react-hooks/exhaustive-deps
    // the one found now, and the words themselves marked in every found message (Alex, 12 Nov: "show where it is")
    const nowId = find && found.length ? found[found.length - 1 - Math.min(findAt, found.length - 1)] : '';
    const findRx = useMemo(() => { const t = (find || '').trim(); try {
        return t ? new RegExp(`(${foldRx(t)})`, 'giu') : null;
    }
    catch {
        return null;
    } }, [find]);
    const byId = useMemo(() => Object.fromEntries(msgs.map((m) => [m.id, m])), [msgs]);
    const replyCount = useMemo(() => { const n = {}; msgs.forEach((m) => { if (m.reply_to && !m.deleted_at)
        n[m.reply_to] = (n[m.reply_to] || 0) + 1; }); return n; }, [msgs]);
    const reactsOf = useMemo(() => {
        const out = {};
        for (const r of reacts) {
            const per = (out[r.message_id] = out[r.message_id] || {});
            const e = (per[r.emoji] = per[r.emoji] || { n: 0, mine: false, who: [] });
            e.n += 1;
            e.who.push(r.user_id);
            if (r.user_id === me.id)
                e.mine = true;
        }
        return out;
    }, [reacts, me.id]);
    // the full-screen viewer pages through the chat's photos and videos (a video opens there too, Alex, 21 Nov)
    const photos = useMemo(() => msgs.filter((m) => !m.deleted_at && (m.kind === 'image' || (m.kind === 'file' && /^video\//.test(m.file?.type || '') && !m.file?.asFile && !m.file?.round && !m.file?.bucket))), [msgs]);
    const openPhoto = async (m) => {
        const items = await Promise.all(photos.map(async (x) => ({ url: await fileLink(x.file), type: x.file?.type, name: x.file?.name, who: x.user_id === me.id ? 'You' : nameOf(people[x.user_id]), at: x.created_at, m: x })));
        setViewer({ items, index: Math.max(0, photos.findIndex((x) => x.id === m.id)) });
    };
    // @username in a message, lit up
    // links that open (in the browser, a new tab) and @usernames lit up, inside a message's text
    const markFound = (s) => withMentions(s).flatMap((part, n) => (typeof part !== 'string' || !findRx ? [part]
        : part.split(findRx).map((x, j) => (j % 2 ? _jsx("mark", { className: "find-mark", children: x }, `f${n}-${j}`) : x))));
    const withMentions = (s) => {
        const parts = String(s).split(/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|@[\p{L}\p{N}_]{2,24})/gu);
        return parts.map((p, i) => {
            if (!(i % 2))
                return tmlWord(p, true, mojify); // our own emoji in place of the phone's (RoarMoji); THEMADLIONS as its logo
            if (p.startsWith('@'))
                return _jsx("span", { className: `mention${mentionsMe(p, me, roles) ? ' me' : ''}`, children: p }, i);
            const tail = (p.match(/[.,;:!?)\]]+$/) || [''])[0];
            const url = tail ? p.slice(0, -tail.length) : p;
            return _jsxs("span", { children: [_jsx("a", { className: "msg-link", href: url.startsWith('www.') ? `https://${url}` : url, target: "_blank", rel: "noreferrer noopener", onClick: (e) => e.stopPropagation(), children: url }), tail] }, i);
        });
    };
    // a chat with one person shows only the name; @username and last seen are in the profile (Alex, 14 Nov). Groups keep their count
    const endsAt = useGroupEnd(room.room_id, room.kind === 'group');
    const sub = endsAt ? endsText(endsAt) : room.kind === 'group' && !room.project ? `${(room.members || []).length} ${(room.members || []).length === 1 ? 'member' : 'members'}` : '';
    // "typing…" under the name in the head too, small (Alex, 21 Nov: "everywhere, but discreetly")
    const [typer, setTyper] = useState('');
    useEffect(() => onTyping((m) => setTyper((t) => (m[room.room_id] || '') === t ? t : (m[room.room_id] || ''))), [room.room_id]);
    const typingSub = typer && typer !== me.id ? (room.kind === 'group' && people[typer] ? `${nameOf(people[typer]).split(' ')[0]} is typing` : 'typing') : '';
    // the dots at the foot come into sight when the chat is already at its newest message
    useEffect(() => {
        if (!typingSub)
            return;
        const el = scrollRef.current;
        if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160)
            requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    }, [typingSub]); // eslint-disable-line react-hooks/exhaustive-deps
    // a scheduled call in this chat: a notice when it starts (while the app is open)
    useEffect(() => {
        const timers = msgs.filter((m) => m.file?.event && !m.deleted_at).map((m) => {
            const wait = new Date(m.file.event.start).getTime() - Date.now();
            if (wait <= 0 || wait > 864e5)
                return null;
            return setTimeout(() => {
                toast(`Starting now: ${m.file.event.title}`);
                try {
                    if (typeof Notification !== 'undefined' && Notification.permission === 'granted')
                        new Notification('RoarMe', { body: `Starting now: ${m.file.event.title}` });
                }
                catch { /* not allowed here */ }
            }, wait);
        }).filter(Boolean);
        return () => timers.forEach(clearTimeout);
    }, [msgs]); // eslint-disable-line react-hooks/exhaustive-deps
    // pinned messages older than what is loaded are fetched on their own
    useEffect(() => {
        const missing = pinRows.map((p) => p.message_id).filter((id) => !byId[id] && !pinExtra[id]);
        if (!missing.length)
            return;
        supabase.from('roar_messages').select('*').in('id', missing).then(({ data }) => { if (data?.length)
            setPinExtra((x) => ({ ...x, ...Object.fromEntries(data.map((m) => [m.id, m])) })); });
    }, [pinRows, byId]); // eslint-disable-line react-hooks/exhaustive-deps -- byId too: a long chat trimmed back can drop an old pinned one
    const pinExtraList = useMemo(() => Object.values(pinExtra), [pinExtra]);
    const pinOpened = useOpened(pinExtraList, room.room_id, me.id, sealOn?.id);
    const pinOpenedById = useMemo(() => Object.fromEntries(pinOpened.map((m) => [m.id, m])), [pinOpened]);
    const pinnedSet = useMemo(() => new Set(pinRows.map((p) => p.message_id)), [pinRows]);
    const pinnedList = pinRows.map((p) => byId[p.message_id] || pinOpenedById[p.message_id]).filter((m) => m && !m.deleted_at);
    const pinned = pinnedList[pinnedList.length - 1] || null;
    // photos, videos, voice, files and transfers, for the Files tab of the pinned window (Alex, 20 Oct)
    const isPinFile = (m) => m.kind === 'image' || m.kind === 'file' || m.kind === 'voice';
    // a deleted message simply goes, with nothing left in its place (Alex, 16 Oct)
    // in a Pro project the chat keeps only the talk and every photo, video and file goes to the panel at the side (Alex,
    // 22 Nov: "when it becomes a project, no materials stay in the chat, only the conversations"); a caption stays as words
    // what the Pro panel took away for me leaves the chat at once too
    useEffect(() => { const f = (e) => { if (e.detail?.room === room.room_id)
        setHidden((h) => new Set([...h, e.detail.id])); }; window.addEventListener('roarme-hide', f); return () => window.removeEventListener('roarme-hide', f); }, [room.room_id]);
    const shownMsgs = useMemo(() => {
        const base = msgs.filter((m) => !m.deleted_at && !hidden.has(m.id) && (!clearedAt || m.created_at > clearedAt) && (!chans || (m.channel || 'pre') === chan));
        if (!assetsAside)
            return base;
        // the small lines are off unless turned on in the project's settings (Alex, 22 Nov: "I don't want them shown, but a setting")
        const notes = !!prefs.proNotes;
        // in its place a small line says what went where ("Nefeli · 2 photos and videos · in Media"), one line for a run
        // of things from the same person; a tap on it opens that tab
        const out = [];
        for (const m of base) {
            if (!isAsset(m) || m.file?.fromPanel) {
                out.push(m);
                continue;
            }
            const t = asideTab(m);
            if (!notes) {
                if ((m.kind === 'image' || m.kind === 'file') && (m.body || '').trim())
                    out.push({ ...m, kind: 'text', file: null, asideAsset: true });
                continue;
            }
            const last = out[out.length - 1];
            if (last?.asideNote && last.user_id === m.user_id)
                last.asideNote = { ...last.asideNote, [t]: (last.asideNote[t] || 0) + 1 };
            else
                out.push({ id: `aside-${m.id}`, room_id: m.room_id, user_id: m.user_id, created_at: m.created_at, kind: 'aside', asideNote: { [t]: 1 } });
            if ((m.kind === 'image' || m.kind === 'file') && (m.body || '').trim())
                out.push({ ...m, kind: 'text', file: null, asideAsset: true });
        }
        return out;
    }, [msgs, clearedAt, hidden, assetsAside, prefs.proNotes, chan, chans?.join()]);
    // what others ask me to delete, one at a time, above the writing box
    const askForMe = asks.filter((a) => a.owner === me.id && msgs.some((m) => m.id === a.message_id && !m.deleted_at));
    const askedByMe = new Set(asks.filter((a) => a.asked_by === me.id).map((a) => a.message_id));
    const pickedMsgs = picked ? msgs.filter((m) => picked.includes(m.id)) : [];
    const act = (what, arg) => { setHeadMenu(false); onAct(what, arg); };
    // messages here go by themselves after a day, a week or a month
    const setAutoDelete = async (hours) => {
        setHeadMenu(false);
        const { error } = await supabase.rpc('roar_set_auto_delete', { r: room.room_id, hours });
        if (error) {
            toast(errText(error));
            return;
        }
        onRead();
        toast(hours ? `Messages go after ${hours === 24 ? '1 day' : hours === 168 ? '1 week' : '1 month'}` : 'Auto-delete off');
    };
    // the whole chat as a text file: date, time, who, what (deleted and cleared messages left out)
    const exportChat = async () => {
        setHeadMenu(false);
        toast('Preparing the file…');
        let all = [];
        for (let from = 0;; from += 1000) {
            const { data, error } = await supabase.from('roar_messages').select('user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at').range(from, from + 999);
            if (error) {
                toast(errText(error));
                return;
            }
            all = all.concat(data || []);
            if (!data || data.length < 1000)
                break;
        }
        if (clearedAt)
            all = all.filter((m) => m.created_at > clearedAt);
        // Encrypted Chat: the locked messages this device can open go in as text, the lines on and off as words
        all = await Promise.all(all.map(async (m) => (m.kind === 'system' ? { ...m, body: previewText(m.body, 'system') }
            : isSealed(m.body) ? { ...m, body: (await openText(m.body, room.room_id, me.id)) ?? '[Encrypted message]' } : m)));
        const two = (n) => String(n).padStart(2, '0');
        const when = (s) => { const d = new Date(s); return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`; };
        const what = (m) => (m.kind === 'image' ? `[Photo${m.file?.name ? `: ${m.file.name}` : ''}]${m.body ? ` ${m.body}` : ''}` : m.kind === 'voice' ? '[Voice message]' : m.kind === 'file' ? `[File: ${m.file?.name || 'file'}]${m.body ? ` ${m.body}` : ''}` : m.body);
        const lines = all.map((m) => `[${when(m.created_at)}] ${m.user_id === me.id ? nameOf(me) : nameOf(people[m.user_id]) || 'Someone'}: ${what(m)}`);
        const text = `RoarMe · ${title}\nExported ${when(new Date().toISOString())} · ${all.length} messages\n\n${lines.join('\n')}\n`;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        a.download = `RoarMe - ${title.replace(/[\\/:*?"<>|]/g, '')}.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    /* The messages, drawn again only when something they show changes (Alex, 21 Oct: RoarMe lighter): typing in the box
       below no longer redraws every message. Their buttons call the newest handlers through `hands`. */
    const hands = useRef({});
    hands.current = { onTap, onDouble, onBubble, openMenu, goTo, react, hideForMe, setReplies, flipWide, openPhoto, onCall, setLocView, setOrdView, setCinema, byId, picked, setReplyTo };
    // Holding a message on a phone (Alex, 8 Nov: "when I hold it, a small pop-up so I know it took it"): the bubble gives
    // under the finger at once, and after 420 ms it pops, the phone ticks and the menu opens while the finger is still down.
    // Moving the finger (a scroll, a swipe to reply) lets it go. A short tap opens nothing (11 Nov).
    useEffect(() => {
        const box = scrollRef.current;
        if (!box || mouse)
            return undefined;
        let h = null;
        // an iPhone ticks only as the finger lifts (Safari's rule), so there the menu opens on the lift, with the tick;
        // elsewhere it opens at 420 ms with the finger still down, with the buzz
        const ios = isIPhone();
        const show = (x) => {
            haptic(12);
            heldAt.current = Date.now();
            window.roarHeldAt = heldAt.current; // a round video under the finger does not also start playing
            clearTimeout(tapTimer.current);
            hands.current.openMenu({ preventDefault() { }, clientX: x.x, clientY: x.y }, x.m);
            window.getSelection?.()?.removeAllRanges();
        };
        const drop = () => { if (!h)
            return; clearTimeout(h.timer); clearTimeout(h.sink); h.bubble.classList.remove('pressing'); h = null; };
        const lift = () => {
            if (h?.ready) {
                const x = h;
                h = null;
                show(x);
                liftGuard.current = Date.now() + 400;
                return;
            }
            if (liftGuard.current === Infinity)
                liftGuard.current = Date.now() + 400;
            drop();
        };
        const start = (e) => {
            drop();
            if (e.touches.length !== 1 || hands.current.picked)
                return;
            const bubble = e.target.closest?.('.bubble');
            if (!bubble || (e.target.closest('a, button, img, video, audio, input, textarea, .quote, .rx') && !e.target.closest('.note, img.pic-img')))
                return; // a round video message and a photo are held like words (Alex, 12 Nov)
            const row = bubble.closest('[id^="m-"]');
            const m = row && hands.current.byId[row.id.slice(2)];
            if (!m || m.deleted_at)
                return;
            const t = e.touches[0];
            // a quick tap shows nothing; only a finger that stays makes it sink, then pop as the menu opens (Alex, 15 Nov)
            h = { bubble, m, x: t.clientX, y: t.clientY, sink: setTimeout(() => bubble.classList.add('pressing'), 160), timer: setTimeout(() => {
                    const b = h.bubble;
                    b.classList.remove('pressing');
                    b.classList.remove('held');
                    void b.offsetWidth;
                    b.classList.add('held');
                    setTimeout(() => b.classList.remove('held'), 450);
                    heldAt.current = Date.now();
                    if (ios) {
                        h.ready = true;
                        return;
                    } // the menu and the tick wait for the finger to lift
                    liftGuard.current = Infinity;
                    const x = h;
                    h = null;
                    show(x);
                }, 420) };
        };
        const move = (e) => { if (h && !h.ready && Math.hypot(e.touches[0].clientX - h.x, e.touches[0].clientY - h.y) > 10)
            drop(); };
        box.addEventListener('touchstart', start, { passive: true });
        box.addEventListener('touchmove', move, { passive: true });
        box.addEventListener('touchend', lift, { passive: true });
        box.addEventListener('touchcancel', lift, { passive: true });
        return () => {
            drop();
            box.removeEventListener('touchstart', start);
            box.removeEventListener('touchmove', move);
            box.removeEventListener('touchend', lift);
            box.removeEventListener('touchcancel', lift);
        };
    }, [mouse]); // eslint-disable-line react-hooks/exhaustive-deps
    // a message slid to the left on a phone is answered, like Telegram (Alex, 21 Oct): the bubble follows the finger,
    // the reply arrow fills in on its right, and past 56 px letting go starts the reply
    useEffect(() => {
        const box = scrollRef.current;
        if (!box)
            return undefined;
        let g = null;
        const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4"/></svg>';
        const start = (e) => {
            g = null;
            if (e.touches.length !== 1 || !window.matchMedia('(max-width: 760px)').matches || hands.current.picked)
                return;
            const row = e.target.closest?.('[id^="m-"]');
            const msg = row?.querySelector(':scope > .msg');
            const m = row && hands.current.byId[row.id.slice(2)];
            if (!msg || !m || m.deleted_at)
                return;
            g = { msg, m, x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', dx: 0, felt: false };
        };
        const move = (e) => {
            if (!g)
                return;
            const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
            if (!g.lock) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8)
                    return;
                g.lock = dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'no';
                if (g.lock === 'x') {
                    g.msg.style.transition = 'none';
                    g.icon = document.createElement('span');
                    g.icon.className = 'swipe-reply';
                    g.icon.innerHTML = ARROW;
                    g.msg.parentElement.style.position = 'relative';
                    g.msg.parentElement.appendChild(g.icon);
                }
            }
            if (g.lock !== 'x')
                return;
            const a = Math.min(0, dx), m = a < -70 ? -70 + (a + 70) * 0.25 : a;
            g.dx = a;
            g.msg.style.transform = `translate3d(${m}px,0,0)`;
            const p = Math.min(1, -a / 56);
            g.icon.style.opacity = String(p);
            g.icon.style.transform = `translateY(-50%) scale(${0.6 + p * 0.4})`;
            if (p >= 1 && !g.felt) {
                g.felt = true;
                haptic(8);
                g.icon.classList.add('ready');
            }
            if (p < 1 && g.felt) {
                g.felt = false;
                g.icon.classList.remove('ready');
            }
        };
        const end = () => {
            if (!g || g.lock !== 'x') {
                g = null;
                return;
            }
            const { msg, icon, dx, m } = g;
            g = null;
            msg.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1)';
            msg.style.transform = '';
            icon.style.transition = 'opacity .2s';
            icon.style.opacity = '0';
            setTimeout(() => icon.remove(), 250);
            if (dx <= -56)
                hands.current.setReplyTo(m);
        };
        box.addEventListener('touchstart', start, { passive: true });
        // passive: the scroll never waits for this; a sideways pull is kept from the page by touch-action: pan-y (styles.css)
        box.addEventListener('touchmove', move, { passive: true });
        box.addEventListener('touchend', end, { passive: true });
        box.addEventListener('touchcancel', end, { passive: true });
        return () => {
            box.removeEventListener('touchstart', start);
            box.removeEventListener('touchmove', move);
            box.removeEventListener('touchend', end);
            box.removeEventListener('touchcancel', end);
        };
    }, [room.room_id]);
    // each message's row is kept as it was while nothing it shows has changed: a new message, a reaction or a "seen"
    // draws that one row again, not every message in the chat (Alex, 21 Oct: RoarMe lighter, "try harder")
    const rowCache = useRef({ look: null, rows: new Map() });
    const peopleLook = useMemo(() => Object.values(people).map((p) => `${p.id}:${nameOf(p)}:${p.avatar_url || ''}:${p.name_color || ''}`).join('|'), [people]);
    const rolesLook = JSON.stringify(roles); // a new list on every redraw of the app, the same roles
    const msgList = useMemo(() => {
        const c = rowCache.current;
        const look = [peopleLook, !!picked, prefs, rolesLook, room.kind, room.room_id, title, autoDl, me];
        if (!c.look || look.some((x, i) => x !== c.look[i])) {
            c.look = look;
            c.rows = new Map();
        }
        const hits = find ? new Set(found) : null;
        const rows = new Map();
        const list = shownMsgs.map((m, i) => {
            const prev = shownMsgs[i - 1];
            const quoted = m.reply_to ? byId[m.reply_to] : null;
            const rx = reactsOf[m.id];
            const key = [m, prev?.user_id, prev?.created_at, quoted, rx ? JSON.stringify(rx) : '', m.user_id === me.id ? seenBy(m).join() : '',
                !!picked?.includes(m.id), wideIds.has(m.id), hits?.has(m.id) ? `${find}${nowId === m.id ? '*' : ''}` : '', flash === m.id, pinnedSet.has(m.id), replyCount[m.id] || 0, m.file?.groupcall ? `${gcLive === m.file.groupcall.id}|${gcHere}` : ''];
            const had = c.rows.get(m.id);
            const el = had && key.every((x, j) => x === had.key[j]) ? had.el : drawMsg(m, i);
            rows.set(m.id, { key, el });
            return el;
        });
        c.rows = rows;
        return list;
    }, [shownMsgs, peopleLook, picked, prefs, byId, reactsOf, reads, wideIds, find, found, nowId, flash, rolesLook, room.kind, room.room_id, title, autoDl, pinnedSet, replyCount, me, gcLive, gcHere]); // eslint-disable-line react-hooks/exhaustive-deps
    function drawMsg(m, i) {
        const prev = shownMsgs[i - 1];
        const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
        // brought from Telegram under a name that is not a member here: shown as that person's, never as mine
        const ghost = m.file?.imported?.as || '';
        const mine = m.user_id === me.id && !ghost;
        const first = newDay || !prev || prev.user_id !== m.user_id || (prev.file?.imported?.as || '') !== ghost || new Date(m.created_at) - new Date(prev.created_at) > 5 * 60 * 1000;
        const who = ghost ? { display_name: ghost } : people[m.user_id];
        const quoted = m.reply_to ? byId[m.reply_to] : null;
        const qs = m.reply_to && m.body && !m.deleted_at ? splitQuote(m.body) : null;
        const rx = reactsOf[m.id];
        const seen = mine && seenBy(m).length > 0;
        const isPicked = picked?.includes(m.id);
        const big = prefs.bigEmoji && m.kind === 'text' && !m.deleted_at && !quoted && (isEmojiOnly(m.body) || !!m.file?.moji);
        const mj = big ? (m.file?.moji ? 1 : mojiCount(m.body)) : 0; // how many of ours, drawn big (RoarMoji)
        const isTransfer = m.kind === 'file' && m.file?.bucket === TRANSFER_BUCKET;
        // what the message is, as classes on its bubble, so the themes need no :has() to find it out (Alex, 12 Nov: lighter):
        // rt-b a RoarTransfer card, aud-b a voice message or a song, file-b a file, solo with no words, quote or name over it
        const isAud = m.kind === 'voice' || (m.kind === 'file' && !isTransfer && !m.file?.roartransfer && isAudioFile(m.file));
        const kindCls = `${m.body && /the\s*mad\s*lions/i.test(m.body) ? ' tml-shine' : ''}${m.file?.roartransfer ? ' rt-b' : ''}${isAud ? ' aud-b' : ''}${m.kind === 'file' && !isAud && !m.file?.roartransfer && !m.file?.event && !m.file?.location && !m.file?.article && (m.file?.asFile || !/^(image|video)\//.test(m.file?.type || '')) ? ' file-b' : ''}${!m.body && !(m.reply_to && byId[m.reply_to] && !byId[m.reply_to].deleted_at) && !(ghost || (m.user_id !== me.id && room.kind === 'group')) ? ' solo' : ''}`;
        const isVideo = m.kind === 'file' && !isTransfer && !m.file?.asFile && /^video\//.test(m.file?.type || '');
        const ord = !m.deleted_at && ordinoOf(m); // an ordino sent from Pro: a card with View and the link with Copy (Alex, 22 Nov)
        const isGifFile = m.kind === 'file' && !isTransfer && !m.file?.asFile && /gif/.test(m.file?.type || '');
        const vlink = !m.deleted_at && m.kind === 'text' ? videoLinkOf(m.body) : null;
        // a message that is only a YouTube / Vimeo link shows only the video's picture, with no frame, as a photo (Alex, 5 Dec 2026)
        const vOnly = !!vlink && !m.sealed && /^\s*https?:\/\/\S+\s*$/.test(m.body || '');
        const vSolo = vOnly && !(m.reply_to && byId[m.reply_to] && !byId[m.reply_to].deleted_at) && !(ghost || (m.user_id !== me.id && room.kind === 'group'));
        const wide = wideIds.has(m.id);
        const hit = find && found.includes(m.id);
        // what went to the project's panel (Pro)
        if (m.asideNote) {
            const n = m.asideNote, ks = Object.keys(n);
            const said = ks.map((k) => `${n[k]} ${ASIDE_TABS[k][n[k] > 1 ? 2 : 1]}`).join(', ');
            return (_jsxs("div", { id: `m-${m.id}`, children: [newDay && _jsx("div", { className: "day", children: _jsx("span", { role: "button", tabIndex: 0, className: "day-chip", onClick: () => setCalOpen(true), onKeyDown: (e) => { if (e.key === 'Enter')
                                setCalOpen(true); }, title: "Calendar", children: dayLabel(m.created_at) }) }), _jsx("div", { className: "aside-note", children: _jsxs("button", { type: "button", onClick: () => window.dispatchEvent(new CustomEvent('roarme-pro-tab', { detail: { room: room.room_id, tab: ks[0] } })), children: [_jsx("b", { children: mine ? 'You' : nameOf(who) }), _jsx("span", { children: said }), _jsxs("i", { children: ["in ", ASIDE_TABS[ks[0]][0]] })] }) })] }, m.id));
        }
        // a notice for one person (Alex, 22 Nov, C): a slim line in the middle, its kind's colour as a dot, an x that
        // takes it away for me; a tap opens the project's tasks. Nobody else gets it (roar_messages.only_for)
        if (m.file?.notice) {
            if (m.only_for && m.only_for !== me.id)
                return null;
            const nk = m.file.notice.k;
            const nt = nk === 'assign' ? `${mine ? 'You' : nameOf(who)} put you on a task` : nk === 'done' ? `${mine ? 'You' : nameOf(who)} marked your task done` : nk === 'due' ? 'A task of yours is due tomorrow' : 'Notice';
            return (_jsxs("div", { id: `m-${m.id}`, children: [newDay && _jsx("div", { className: "day", children: _jsx("span", { role: "button", tabIndex: 0, className: "day-chip", onClick: () => setCalOpen(true), onKeyDown: (e) => { if (e.key === 'Enter')
                                setCalOpen(true); }, title: "Calendar", children: dayLabel(m.created_at) }) }), _jsxs("div", { className: `ntc ntc-${nk}`, role: "button", tabIndex: 0, onClick: () => window.dispatchEvent(new CustomEvent('roarme-pro-tab', { detail: { room: room.room_id, tab: 'tasks' } })), children: [_jsx("i", { className: "ntc-dot" }), _jsxs("span", { className: "ntc-tx", children: [_jsxs("b", { children: [nt, ":"] }), " ", m.file.notice.title || ''] }), _jsx("button", { type: "button", className: "ntc-x", onClick: (e) => { e.stopPropagation(); hideForMe(m); }, "aria-label": "Dismiss", title: "Dismiss", children: _jsx("svg", { viewBox: "0 0 24 24", width: "11", height: "11", fill: "none", stroke: "currentColor", strokeWidth: "2.4", strokeLinecap: "round", children: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }) }) })] })] }, m.id));
        }
        // sent from the Workspace and folded into a dot by me
        if (m.file?.fromPanel && dots.has(m.id) && !m.deleted_at) {
            return (_jsxs("div", { id: `m-${m.id}`, children: [newDay && _jsx("div", { className: "day", children: _jsx("span", { role: "button", tabIndex: 0, className: "day-chip", onClick: () => setCalOpen(true), onKeyDown: (e) => { if (e.key === 'Enter')
                                setCalOpen(true); }, title: "Calendar", children: dayLabel(m.created_at) }) }), _jsx("div", { className: `msg-dot${mine ? ' mine' : ''}`, children: _jsx("button", { type: "button", onClick: () => flipDot(m.id), title: "Show", "aria-label": "Show", children: _jsx("i", {}) }) })] }, m.id));
        }
        // a line in the middle when someone turns Encrypted Chat on or off
        if (m.kind === 'system') {
            return (_jsxs("div", { id: `m-${m.id}`, children: [newDay && _jsx("div", { className: "day", children: _jsx("span", { role: "button", tabIndex: 0, className: "day-chip", onClick: () => setCalOpen(true), onKeyDown: (e) => { if (e.key === 'Enter')
                                setCalOpen(true); }, title: "Calendar", children: dayLabel(m.created_at) }) }), _jsx("div", { className: "sys-note", children: _jsxs("span", { children: [m.body === E2E_OFF ? I.unlock : I.lock, _jsx("b", { children: mine ? 'You' : nameOf(who) }), _jsx("span", { children: systemText(m.body) }), _jsx("small", { children: timeOf(m.created_at) }), _jsx("button", { type: "button", className: "sys-x", onClick: () => hands.current.hideForMe(m), "aria-label": "Delete for Me", title: "Delete for Me", children: I.x })] }) })] }, m.id));
        }
        return (_jsxs("div", { id: `m-${m.id}`, children: [newDay && _jsx("div", { className: "day", children: _jsx("span", { role: "button", tabIndex: 0, className: "day-chip", onClick: () => setCalOpen(true), onKeyDown: (e) => { if (e.key === 'Enter')
                            setCalOpen(true); }, title: "Calendar", children: dayLabel(m.created_at) }) }), _jsxs("div", { className: `msg${mine ? ' mine' : ''}${first ? ' first' : ''}${new Date(m.created_at).getTime() > bornAt.current - 1500 ? ' fresh' : ''}${flash === m.id ? ' flash' : ''}${isPicked ? ' picked' : ''}${hit ? ' hit' : ''}${hit && nowId === m.id ? ' hit-now' : ''}${!mine && !m.deleted_at && mentionsMe(m.body, me, roles) ? ' at-me' : ''}${wide ? ' wide-media' : ''}`, onClick: picked ? undefined : (e) => hands.current.onTap(e, m), 
                    // while selecting, a tap anywhere on a message (a photo, a video, a file, a link, its words) only picks it (Alex, 15 Nov)
                    onClickCapture: picked ? (e) => { e.preventDefault(); e.stopPropagation(); setPicked((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : [...l, m.id])); } : undefined, onDoubleClick: (e) => { clearTimeout(tapTimer.current); if (hands.current.onBubble(e))
                        hands.current.onDouble(m, e); }, onContextMenu: (e) => { if (hands.current.onBubble(e))
                        hands.current.openMenu(e, m); }, children: [picked && _jsx("span", { className: `tick${isPicked ? ' on' : ''}` }), !mine && room.kind === 'group' && prefs.faces && (first ? _jsx("button", { type: "button", className: "who-ava", "aria-label": `Chat with ${nameOf(who)}`, onClick: (e) => { e.stopPropagation(); if (!ghost)
                                toDm(m.user_id); }, children: _jsx(Avatar, { src: who?.avatar_url, name: nameOf(who), size: 30 }) }) : _jsx("span", { className: "av-gap" })), _jsxs("div", { className: "bubble-col", children: [m.file?.fromPanel && !m.deleted_at && _jsx("button", { type: "button", className: "msg-hide", onClick: (e) => { e.stopPropagation(); flipDot(m.id); }, title: "Fold into a dot", "aria-label": "Fold into a dot", children: _jsx("svg", { viewBox: "0 0 24 24", width: "12", height: "12", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", children: _jsx("path", { d: "M6 12h12" }) }) }), _jsxs("div", { className: `bubble${(m.kind === 'image' || isVideo || isGifFile || vOnly) && !m.deleted_at ? ' pic' : ''}${vSolo ? ' solo vid-only' : ''}${isVideo && m.file?.round && !m.deleted_at ? ' note-b' : ''}${!m.deleted_at ? kindCls : ''}${isTransfer && !m.deleted_at ? ' transfer-b' : ''}${m.file?.event && !m.deleted_at ? ' event-b' : ''}${m.file?.location && !m.deleted_at ? ' loc-b' : ''}${m.file?.poll && !m.deleted_at ? ' poll-b' : ''}${ord ? ' event-b ord-b' : ''}${m.deleted_at ? ' gone' : ''}${big ? ' big-emoji' : ''}${mj ? ` mj-big mj-${Math.min(mj, 3)}` : ''}${isSticker(m.file?.moji) ? ' mj-stk' : ''}`, children: [!mine && (room.kind === 'group' || ghost) && first && !big && _jsx("b", { className: "who", role: "button", tabIndex: 0, style: { '--who': colorOf(ghost || m.user_id) }, onClick: (e) => { e.stopPropagation(); if (!ghost)
                                                toDm(m.user_id); }, children: nameOf(who) }), quoted && !quoted.deleted_at && _jsxs("span", { className: `quote${qs?.quote ? ' q-part' : ''}`, onClick: (e) => { e.stopPropagation(); hands.current.goTo(quoted.id); }, children: [_jsx("b", { children: quoted.user_id === me.id ? 'You' : nameOf(people[quoted.user_id]) }), _jsx("span", { children: qs?.quote || textOf(quoted) }), qs?.quote && _jsx("i", { className: "q-mark", "aria-hidden": "true", children: I.qmark })] }), m.deleted_at ? _jsx("i", { children: "Message deleted" })
                                            : m.file?.capsule ? _jsx(CapsuleCard, { id: m.id, cap: m.file.capsule, mine: mine })
                                                : ord ? _jsx(OrdinoCard, { o: ord, onView: () => hands.current.setOrdView(ord) })
                                                    : m.file?.poll ? _jsx(Suspense, { fallback: _jsx("div", { className: "poll pl-wait", children: _jsx("b", { children: "Poll" }) }), children: _jsx(PollCard, { id: m.id, me: me.id, people: people, canStop: room.kind === 'group' && room.role === 'admin', onError: (t) => setErr(t) }) })
                                                        : m.file?.live ? _jsx(Suspense, { fallback: LOC_WAIT, children: _jsx(LiveCard, { id: m.id, first: m.file.location, mine: mine, onOpen: (loc) => hands.current.setLocView(loc) }) })
                                                            : m.file?.location ? _jsx(Suspense, { fallback: LOC_WAIT, children: _jsx(LocationCard, { loc: m.file.location, onOpen: () => hands.current.setLocView(m.file.location) }) })
                                                                : m.file?.roartransfer ? _jsx(BundleCard, { t: m.file.roartransfer })
                                                                    : m.file?.contact ? _jsx(SharedContact, { c: m.file.contact, person: people[m.file.contact.id] })
                                                                        : m.file?.groupcall?.link ? _jsx(LinkCallCard, { id: m.file.groupcall.id, who: mine ? 'You' : nameOf(who), onJoin: () => joinCall(m.file.groupcall.id, false, 'Call') })
                                                                            : m.file?.groupcall ? _jsx(GroupCallCard, { who: mine ? 'You' : nameOf(who), live: gcLive === m.file.groupcall.id, here: gcLive === m.file.groupcall.id ? gcHere : 0, onJoin: () => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: room.room_id, id: m.file.groupcall.id, video: false } })) })
                                                                                : m.file?.event ? _jsx(EventCard, { ev: m.file.event, sent: m.created_at, who: title, onJoin: (v) => (room.kind === 'group' ? startGroupCall(room.room_id, v) : hands.current.onCall(v)) })
                                                                                    : m.kind === 'image' || isGifFile ? (m.file?.editedCopy ? _jsxs("span", { className: "ecopy-wrap", children: [_jsxs("span", { className: "ecopy", children: [I.edit, "Edited copy"] }), _jsx(Pic, { file: m.file, auto: autoDl, still: isGifFile && prefs.autoplayGifs === false, gif: isGifFile, onOpen: (u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m)) })] }) : _jsx(Pic, { file: m.file, auto: autoDl, still: isGifFile && prefs.autoplayGifs === false, gif: isGifFile, onOpen: (u) => (isGifFile ? window.open(u, '_blank', 'noopener') : hands.current.openPhoto(m)) }))
                                                                                        : m.kind === 'voice' ? _jsx(AudioNote, { file: m.file })
                                                                                            : isTransfer ? _jsx(TransferTile, { file: m.file, onCinema: hands.current.setCinema })
                                                                                                : isVideo && m.file?.round ? _jsx(NoteTile, { file: m.file })
                                                                                                    : isVideo ? _jsx(VideoTile, { file: m.file, auto: autoDl, play: prefs.autoplayVideos, wide: wide, onWide: () => hands.current.flipWide(m.id), onCinema: hands.current.setCinema, onOpen: () => hands.current.openPhoto(m) })
                                                                                                        : m.kind === 'file' && isAudioFile(m.file) && !m.file?.asFile ? _jsx(MusicTile, { file: m.file, from: title, roomId: room.room_id })
                                                                                                            : m.kind === 'file' ? _jsx(FileTile, { file: m.file, onPdf: (url) => setPdfView({ url, name: m.file?.name }), onView: (url) => setViewer({ items: [{ url, type: m.file?.type, name: m.file?.name, who: mine ? 'You' : nameOf(who), at: m.created_at, m }], index: 0 }) })
                                                                                                                : null, !m.deleted_at && m.file?.moji && _jsx("span", { className: "text", children: _jsx(Moji, { k: m.file.moji }) }), !m.deleted_at && m.body && !vOnly && !m.file?.moji && !m.file?.event && !m.file?.location && !m.file?.roartransfer && !m.file?.poll && !m.file?.capsule && !m.file?.contact && !ord && _jsx("span", { className: "text", style: m.file?.align ? { display: 'block', textAlign: m.file.align } : undefined, children: formatText(qs ? qs.rest : m.body, hit && findRx ? markFound : withMentions) }), !m.deleted_at && m.sealed && !m.body && _jsx("span", { className: "text sealed-none", children: m.locked ? 'Encrypted message. This device has no key for it.' : 'Opening…' }), !vlink && !m.deleted_at && m.kind === 'text' && !m.sealed && !m.file && !m.no_preview && firstUrl(m.body) && _jsx(LinkCard, { url: firstUrl(m.body) }), vOnly && _jsx(LinkVideo, { link: vlink, onCinema: hands.current.setCinema }), (rx || replyCount[m.id]) && (_jsxs("span", { className: "rx rx-in", children: [rx && Object.entries(rx).map(([e, v]) => _jsxs("button", { type: "button", className: v.mine ? 'on' : '', title: v.who.map((u) => (u === me.id ? 'You' : nameOf(people[u]))).join(', '), onClick: (ev) => { ev.stopPropagation(); hands.current.react(m, e); }, children: [mojiOf(e) ? _jsx(Moji, { e: e }) : e === '❤️' ? RX_HEART : e, v.n > 1 && _jsx("small", { children: v.n })] }, e)), replyCount[m.id] > 0 && _jsxs("button", { type: "button", className: "rx-replies", onClick: (ev) => { ev.stopPropagation(); hands.current.setReplies(m); }, children: [I.reply, _jsx("small", { children: replyCount[m.id] })] })] })), _jsxs("span", { className: "meta", children: [m.file?.level === 2 && !m.deleted_at && _jsx("i", { className: "lvl-mark l2", title: "Urgent", children: "\u203C\uFE0F" }), m.file?.level === 1 && !m.deleted_at && _jsx("i", { className: "lvl-mark", title: "Important", children: "\u2757" }), m.file?.quiet && !m.deleted_at && _jsx("i", { className: "quiet-mark", title: "Sent without sound", children: I.bellOff }), m.file?.auto && _jsx("i", { className: "auto-mark", title: "Sent by auto-reply", children: "Auto-reply \u00B7 " }), m.sealed && !m.deleted_at && _jsx("i", { className: "seal-mark", title: "Encrypted", children: I.lock }), pinnedSet.has(m.id) && _jsx("i", { className: "pin-mark", title: "Pinned", children: I.pin }), m.file?.imported && !m.deleted_at && _jsx("i", { className: "tgi-mark", title: "Imported from Telegram", children: "imported \u00B7 " }), m.edited_at && !m.deleted_at && 'edited · ', timeOf(m.created_at), mine && !m.deleted_at && _jsx("i", { className: `ticks${seen ? ' seen' : ''}`, title: seen ? `Seen by ${seenBy(m).map((u) => nameOf(people[u])).join(', ')}` : 'Sent', children: seen ? I.ticks : I.tick1 })] })] }), vlink && !vOnly && _jsxs(_Fragment, { children: [_jsx("span", { className: "link-line", "aria-hidden": "true" }), _jsx(LinkVideo, { link: vlink, onCinema: hands.current.setCinema })] })] })] })] }, m.id));
    }
    roomActs.current = {
        wallpaper: () => setWallPick(true), seal: () => (sealOn ? turnOff() : askSeal()), group: () => other && onNewGroup(other), schedule: () => setSchedOpen(true),
        export: () => exportChat(), auto: (h) => setAutoDelete(h ?? null), clear: () => act('clear'), roles: () => setRolesOpen(true), delete: () => act('delete'), import: () => setTgOpen(true),
    };
    return (_jsxs("div", { onTouchStart: chanSwipeOn ? (e) => { const t = e.touches[0]; chanTouch.current = e.touches.length === 1 && !e.target.closest('.bubble, input, textarea, .menu, .seg, .compose-wrap') ? { x: t.clientX, y: t.clientY, at: Date.now() } : null; } : undefined, onTouchEnd: chanSwipeOn ? (e) => {
            const s0 = chanTouch.current;
            chanTouch.current = null;
            if (!s0)
                return;
            const t = e.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y;
            if (Date.now() - s0.at > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6)
                return;
            // slide through the project's chats, then to the project or back to the list (Alex, 22 Nov: "swipe right and left everywhere")
            const list = CHANS.map(([k]) => k).filter((k) => chans.includes(k)), i = list.indexOf(chan);
            if (dx < 0) {
                if (i < list.length - 1)
                    setChan(list[i + 1]);
                else
                    window.dispatchEvent(new CustomEvent('roarme-pro-open', { detail: { room: room.room_id } }));
            }
            else if (i > 0)
                setChan(list[i - 1]);
            else
                onBack?.();
        } : undefined, className: `room-view${chanSwipeOn ? ' chan-swipe' : ''}${find !== null ? ' finding' : ''}${prefs.compact ? ' compact' : ''}${prefs.frost || wall === (prefs.appBackground || prefs.background) && (!prefs.appBackground || (prefs.appWallStrength ?? prefs.wallStrength) === prefs.wallStrength) ? ' same-wall' : ''}`, "data-bg": look['data-bg'], "data-img": look['data-img'], "data-own": look['data-own'], "data-wop": look['data-wop'], style: { '--fs': `${TEXT_SIZES[prefs.textSize] || 14.5}px`, ...look.style }, onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); if (e.dataTransfer.files?.length)
            dropIn([...e.dataTransfer.files]);
        else {
            const t = e.dataTransfer.getData('text/plain');
            if (t)
                setText((v) => (v ? `${v} ${t}` : t));
        } }, children: [_jsxs("header", { className: `room-head${callsOpen ? ' calls-open' : ''}${assetsAside ? ' has-proj' : ''}`, children: [_jsx("button", { type: "button", className: "round back", onClick: onBack, "aria-label": "Back", "data-back": "", children: svg(_jsx("path", { d: "M15 5l-7 7 7 7" })) }), (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "head-card", onClick: onInfo, title: "Info", children: [(room.kind === 'group' ? room.avatar_url : other?.avatar_url) && _jsx("i", { className: "head-bg", "aria-hidden": "true", style: { backgroundImage: `url("${room.kind === 'group' ? room.avatar_url : other?.avatar_url}")` } }), _jsx(Avatar, { src: room.kind === 'group' ? room.avatar_url : other?.avatar_url, name: title, size: 40, group: room.kind === 'group', saved: isSavedRoom(room, me.id), online: dotOf(other) }), _jsxs("span", { className: "head-text", children: [_jsxs("strong", { children: [sealOn && _jsx("i", { className: "head-lock", title: "Encrypted Chat is on", children: I.lock }), tmlWord(title), official && OFFICIAL, room.kind !== 'group' && batteryText(other) && _jsx("i", { className: `head-batt${other?.battery_charging ? ' charging' : ''}`, title: "Battery", children: batteryText(other) })] }), typingSub ? _jsxs("small", { className: "head-typing", children: [typingSub, _jsx("i", {}), _jsx("i", {}), _jsx("i", {})] }) : sub && _jsx("small", { children: sub })] })] }), _jsx("button", { type: "button", className: "round", onClick: () => onCall(false), "aria-label": "Voice call", title: "Voice call", children: I.phone }), _jsx("button", { type: "button", className: "round head-video", onClick: () => onCall(true), "aria-label": "Video call", title: "Video call", children: I.video }), _jsx("button", { type: "button", className: "round head-find", onClick: () => { setFind(''); setFindAt(0); }, "aria-label": "Search in this chat", title: "Search in this chat", children: I.search }), onTasks && _jsxs("button", { type: "button", className: "round tasks-btn only-phone", onClick: onTasks, "aria-label": "Tasks", title: "Tasks", children: [I.tasks, tasksCount > 0 && _jsx("i", { children: tasksCount > 99 ? '99+' : tasksCount })] }), assetsAside && _jsxs("span", { className: "prw-sw2 head-sw", role: "tablist", children: [_jsx("button", { type: "button", className: "on", onClick: onInfo, title: "Info", children: _jsx("span", { className: "head-sw-name", children: proArtist || title }) }), _jsx("button", { type: "button", onClick: () => window.dispatchEvent(new CustomEvent('roarme-pro-open', { detail: { room: room.room_id } })), children: _jsx("span", { className: "prw-gold", children: "Project" }) })] }), assetsAside && _jsx("button", { type: "button", className: `round head-ws${wsOpen ? ' ws-open' : ''}`, onClick: () => (POP_ROOM ? wsDock() : window.dispatchEvent(new Event('roarme-pro-toggle'))), "aria-label": wsOpen ? 'Hide the Workspace' : 'Show the Workspace', title: wsOpen ? 'Hide the Workspace' : 'Show the Workspace', children: svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3.5", y: "5", width: "17", height: "14", rx: "3" }), _jsx("path", { d: "M14.5 5v14" }), wsOpen && _jsx("path", { className: "ws-fill", d: "M14.5 5h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-3z" })] })) }), _jsxs("span", { className: "plus-wrap", children: [_jsx("button", { type: "button", className: "head-ava", onClick: () => (isSavedRoom(room, me.id) ? onInfo() : setCallsOpen(true)), "aria-label": isSavedRoom(room, me.id) ? 'Info' : 'Call', title: isSavedRoom(room, me.id) ? 'Info' : 'Call', children: _jsx(Avatar, { src: room.kind === 'group' ? room.avatar_url : other?.avatar_url, name: title, size: 44, group: room.kind === 'group', saved: isSavedRoom(room, me.id) }) }), _jsxs("span", { className: "head-calls", "aria-hidden": !callsOpen, children: [_jsx("button", { type: "button", onClick: () => { setCallsOpen(false); onCall(false); }, "aria-label": "Voice call", title: "Voice call", tabIndex: callsOpen ? 0 : -1, children: I.phone }), _jsx("button", { type: "button", onClick: () => { setCallsOpen(false); onCall(true); }, "aria-label": "Video call", title: "Video call", tabIndex: callsOpen ? 0 : -1, children: I.video })] }), _jsx("button", { type: "button", className: `round head-more${headMenu ? ' on' : ''}`, onClick: () => { setHeadSub(''); setHeadMenu((v) => !v); }, "aria-label": "More", title: "More", children: I.more }), headMenu && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setHeadMenu(false) }), _jsxs("div", { className: "menu head-menu", onMouseLeave: () => setHeadSub(''), children: [_jsxs("button", { type: "button", className: "only-phone", onClick: () => { setHeadMenu(false); setFind(''); setFindAt(0); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.search, _jsx("span", { children: "Search" })] }), room.kind === 'group' && room.role === 'admin' && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); onInfo(); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.edit, _jsx("span", { children: "Edit" })] }), _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); onInfo(); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.info, _jsx("span", { children: "Info" })] }), _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); if (sealOn)
                                                            turnOff();
                                                        else
                                                            askSeal(); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [sealOn ? I.unlock : I.lock, _jsx("span", { children: sealOn ? 'Turn Off Encrypted Chat' : 'Encrypted Chat' })] }), room.muted
                                                        ? _jsxs("button", { type: "button", onClick: () => act('mute'), onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                                setHeadSub(''); }, children: [I.bell, _jsx("span", { children: "Unmute" })] })
                                                        : (_jsxs("div", { className: `has-sub${headSub === 'mute' ? ' open' : ''}`, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                                setHeadSub('mute'); }, children: [_jsxs("button", { type: "button", onClick: () => setHeadSub((s) => (s === 'mute' ? '' : 'mute')), children: [I.bellOff, _jsx("span", { children: "Mute" }), _jsx("i", { className: "sub-arrow", children: I.right })] }), headSub === 'mute' && (_jsx("div", { className: "sub-menu menu-list", children: [[1, 'For 1 hour'], [8, 'For 8 hours'], [24, 'For 1 day'], [168, 'For 7 days'], [0, 'Forever']].map(([h, l]) => _jsx("button", { type: "button", onClick: () => act('mute', h), children: _jsx("span", { children: l }) }, h)) }))] })), _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); onCall(true); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.video, _jsx("span", { children: "Video" })] }), room.kind !== 'group' && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setSchedOpen(true); }, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.timer, _jsx("span", { children: "Schedule Call" })] }), room.kind !== 'group' && other && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); onNewGroup(other); }, children: [I.people, _jsx("span", { children: "Create Group" })] }), _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setMedia(true); }, children: [I.image, _jsx("span", { children: "Photos, videos & files" })] }), pinned && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setPinView(true); }, children: [I.pin, _jsx("span", { children: "Pinned messages" })] }), !sealOn && !editing && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setSchedNew(true); }, children: [I.timer, _jsx("span", { children: "Schedule Message" })] }), room.kind === 'group' && _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setRolesOpen(true); }, children: [I.people, _jsx("span", { children: "Roles for @mentions" })] }), _jsxs("button", { type: "button", onClick: () => { setHeadMenu(false); setWallPick(true); }, children: [I.brush, _jsx("span", { children: "Change Wallpaper" })] }), _jsxs("button", { type: "button", onClick: exportChat, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.file, _jsx("span", { children: "Export Chat History" })] }), _jsx("hr", {}), _jsxs("div", { className: `has-sub${headSub === 'auto' ? ' open' : ''}`, onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub('auto'); }, children: [_jsxs("button", { type: "button", onClick: () => setHeadSub((s) => (s === 'auto' ? '' : 'auto')), children: [I.timer, _jsx("span", { children: "Auto-Delete Messages" }), _jsx("i", { className: "sub-arrow", children: I.right })] }), headSub === 'auto' && (_jsxs("div", { className: "sub-menu menu-list", children: [[[null, 'Off'], [24, 'After 1 day'], [168, 'After 1 week'], [720, 'After 1 month']].map(([h, l]) => _jsxs("button", { type: "button", onClick: () => setAutoDelete(h), children: [_jsx("span", { children: l }), (room.auto_delete_hours || null) === h && _jsx("i", { className: "sub-check", children: I.check })] }, l)), _jsx("p", { className: "sub-note", children: room.kind === 'group' ? 'Admins choose, for everyone in the group' : 'For both of you' })] }))] }), _jsxs("button", { type: "button", onClick: () => act('clear'), onPointerEnter: (e) => { if (e.pointerType === 'mouse')
                                                            setHeadSub(''); }, children: [I.clear, _jsx("span", { children: "Clear Chat History" })] }), _jsxs("button", { type: "button", className: "danger", onClick: () => act('delete'), children: [I.trash, _jsx("span", { children: room.kind === 'group' ? 'Delete and Leave' : 'Delete Chat' })] })] })] }))] })] }))] }), find !== null && (_jsxs("div", { className: "findtop", children: [_jsxs("label", { className: "findbar", children: [I.search, findWho && _jsxs("button", { type: "button", className: "find-chip", onClick: () => setFindWho(''), "aria-label": "Any person", children: [findWho === me.id ? 'You' : nameOf(people[findWho]), I.x] }), _jsx("input", { autoFocus: true, value: find, onChange: (e) => { setFind(e.target.value); setFindAt(0); }, placeholder: "Search this chat", enterKeyHint: "search", onKeyDown: (e) => { if (e.key === 'Escape')
                                    setFind(null); if (e.key === 'Enter')
                                    setFindAt((n) => (found.length ? (n + 1) % found.length : 0)); } })] }), _jsx("button", { type: "button", className: "round", onClick: () => setFind(null), "aria-label": "Close", children: I.x })] })), chans && chans.length > 1 && find === null && (_jsx("div", { className: "ch-tabs", role: "tablist", "aria-label": "Chats of the project", children: _jsxs("span", { className: "ch-box", children: [_jsx(Lens, { className: "seg ch-seg", dep: chan, children: CHANS.filter(([k]) => chans.includes(k)).map(([k, l, c]) => {
                                const n = chan === k ? 0 : msgs.filter((m) => (m.channel || 'pre') === k && m.user_id !== me.id && !m.deleted_at && room.last_read_at && m.created_at > room.last_read_at).length;
                                return _jsxs("button", { type: "button", role: "tab", "aria-selected": chan === k, className: chan === k ? 'on' : '', style: { '--c': c }, onClick: () => setChan(k), children: [_jsx("i", { className: "ch-dot" }), l, n > 0 && _jsx("sup", { children: n > 99 ? '99+' : n })] }, k);
                            }) }), !window.matchMedia('(max-width: 760px)').matches && _jsx(MiniNow, {})] }) })), room.kind === 'group' && find === null && _jsx(GroupCallBar, { call: gc.call, here: gc.here, people: people, me: me, inIt: gc.here.includes(me.id), onJoin: joinGc }), find === null && !(chans && chans.length > 1 && !window.matchMedia('(max-width: 760px)').matches) && _jsx(NowPlaying, { className: "in-room", onOpen: (id) => window.dispatchEvent(new CustomEvent('roarme-goroom', { detail: id })) }), pinned && !picked && (_jsxs("div", { className: "pinbar", role: "button", tabIndex: 0, onClick: () => setPinView(true), title: "All pinned messages", children: [_jsxs("span", { className: "pinbar-main", children: [_jsx("b", { children: pinnedList.length > 1 ? `Pinned messages · ${pinnedList.length}` : 'Pinned message' }), _jsx("span", { children: textOf(pinned) })] }), _jsxs("span", { className: "pinbar-ico", children: [I.pin, pinnedList.length > 1 && _jsx("i", { children: pinnedList.length })] })] })), _jsxs("i", { className: "top-haze", "aria-hidden": "true", children: [_jsx("b", {}), _jsx("b", {}), _jsx("b", {})] }), _jsxs("div", { className: `scroll${picked ? ' picking' : ''}`, ref: scrollRef, onScroll: onScroll, children: [!shownMsgs.length && _jsx("p", { className: "empty", children: "No messages yet." }), msgList, outbox.map((o) => {
                        const c = 2 * Math.PI * 19;
                        return (_jsx("div", { className: "msg mine first out", children: _jsx("div", { className: "bubble-col", children: _jsxs("div", { className: `bubble outbox${o.preview ? ' has-pic' : ''}`, children: [o.preview && _jsx("img", { src: o.preview, alt: "" }), _jsxs("span", { className: "out-row", children: [_jsxs("span", { className: "ring", title: o.stage === 'up' ? `${Math.round(o.p * 100)}%` : '', children: [_jsxs("svg", { viewBox: "0 0 44 44", width: "44", height: "44", "aria-hidden": "true", children: [_jsx("circle", { cx: "22", cy: "22", r: "19", className: "ring-track" }), _jsx("circle", { cx: "22", cy: "22", r: "19", className: `ring-fill${o.stage !== 'up' ? ' spin' : ''}`, strokeDasharray: c, strokeDashoffset: o.stage === 'up' ? c * (1 - o.p) : c * 0.72 })] }), _jsx("button", { type: "button", className: "ring-x", onClick: () => { o.holder?.abort?.(); if (!o.holder?.abort)
                                                                dropOut(o.id); }, "aria-label": "Stop", title: "Stop", children: I.x })] }), _jsxs("span", { className: "out-text", children: [o.big && _jsxs("em", { className: "tr-tag", children: [I.transfer, _jsx("span", { children: "RoarTransfer" })] }), _jsx("b", { children: o.name }), _jsx("small", { children: o.stage === 'shrink' ? `Making it smaller · ${Math.round(o.p * 100)}%` : o.stage === 'prep' ? 'Preparing…' : o.stage === 'send' ? 'Sending…' : `${Math.round(o.p * 100)}% · ${fmtBytes(o.size * o.p)} of ${fmtBytes(o.size)}` })] })] })] }) }) }, o.id));
                    }), typingSub && find === null && (_jsx("div", { className: "msg ty-row first", "aria-label": typingSub, children: _jsxs("div", { className: "bubble-col", children: [room.kind === 'group' && people[typer] && _jsx("span", { className: "ty-who", children: nameOf(people[typer]).split(' ')[0] }), _jsxs("div", { className: "bubble ty-bubble", children: [_jsx("i", {}), _jsx("i", {}), _jsx("i", {})] })] }) }))] }), find !== null && (_jsxs("div", { className: "findfoot", children: [_jsxs("span", { className: "find-tools", children: [_jsx("button", { type: "button", onClick: pickDay, "aria-label": "Go to a date", title: "Go to a date", children: FIND_DAY }), _jsx("button", { type: "button", className: findWho ? 'on' : '', onClick: () => setWhoOpen((o) => !o), "aria-label": "Messages from a person", title: "Messages from a person", children: FIND_WHO }), _jsx("input", { ref: dateRef, type: "date", className: "find-date", tabIndex: -1, "aria-hidden": "true", max: new Date().toISOString().slice(0, 10), onChange: (e) => { goDay(e.target.value); e.target.value = ''; } })] }), (find.trim() || findWho) && (_jsxs("span", { className: "find-count", children: [_jsx("small", { children: found.length ? `${Math.min(findAt, found.length - 1) + 1} of ${found.length}` : 'No results' }), _jsx("button", { type: "button", onClick: () => setFindAt((n) => (found.length ? (n + 1) % found.length : 0)), disabled: found.length < 2, "aria-label": "Older", children: I.up }), _jsx("button", { type: "button", onClick: () => setFindAt((n) => (found.length ? (n - 1 + found.length) % found.length : 0)), disabled: found.length < 2, "aria-label": "Newer", children: I.down })] })), whoOpen && (_jsx("div", { className: "menu find-who", children: [me.id, ...members.map((p) => p.id)].map((id) => (_jsxs("button", { type: "button", className: findWho === id ? 'on' : '', onClick: () => { setFindWho(findWho === id ? '' : id); setFindAt(0); setWhoOpen(false); }, children: [_jsx(Avatar, { src: people[id]?.avatar_url || (id === me.id ? me.avatar_url : ''), name: id === me.id ? nameOf(me) : nameOf(people[id]), size: 24 }), _jsx("span", { children: id === me.id ? 'You' : nameOf(people[id]) })] }, id))) }))] })), picked ? (_jsx("footer", { className: "compose-wrap pick-foot", children: _jsxs("div", { className: "pick-bar", children: [_jsx("button", { type: "button", className: "pill-btn", onClick: () => setPicked(null), children: "Cancel" }), _jsxs("strong", { children: [picked.length, " selected"] }), _jsxs("span", { className: "head-pick-acts", children: [_jsx("button", { type: "button", className: "round", disabled: !picked.length, onClick: () => copy(pickedMsgs.map(textOf).join('\n'), 'Copied'), title: "Copy", children: I.copy }), _jsx("button", { type: "button", className: "round", disabled: !picked.length || pickedMsgs.some((m) => m.sealed), onClick: () => setForward(pickedMsgs), title: "Forward", children: I.forward }), _jsx("button", { type: "button", className: "round danger", disabled: !pickedMsgs.some((m) => m.user_id === me.id), onClick: () => { remove(pickedMsgs); setPicked(null); }, title: "Delete yours", children: I.trash })] })] }) })) : blocked ? (_jsx("footer", { className: "compose-wrap", children: _jsxs("div", { className: "bar blocked-bar", children: [_jsxs("span", { children: ["You blocked ", title, ". They cannot message or call you."] }), _jsx("button", { type: "button", className: "link", onClick: onUnblock, children: "Unblock" })] }) })) : (_jsxs("footer", { className: "compose-wrap", children: [down && _jsx(ToLatest, { onGo: toLatest }), (busy || err) && _jsxs("div", { className: `bar${err ? ' bar-err' : ''}`, children: [_jsx("span", { children: err || busy }), err && _jsx("button", { type: "button", onClick: () => setErr(''), "aria-label": "Close", children: I.x })] }), sealOn && (_jsxs("div", { className: `e2e-bar${keyOk ? '' : ' no-key'}`, children: [_jsx("i", { className: "e2e-ico", children: I.lock }), _jsxs("span", { className: "e2e-text", children: [_jsx("b", { children: "Encrypted Chat" }), _jsx("small", { children: keyOk ? 'Only the devices in this chat can read what is written now.' : 'This device has no key for it, so it cannot read or write here while it is on.' })] }), _jsxs("button", { type: "button", className: "btn e2e-off", onClick: turnOff, title: "Turn off Encrypted Chat", children: [I.unlock, _jsx("span", { children: "Turn off" })] })] })), askForMe.length > 0 && (() => {
                        const a = askForMe[0];
                        const m = msgs.find((x) => x.id === a.message_id);
                        return (_jsxs("div", { className: "ask-bar", children: [_jsxs("button", { type: "button", className: "ask-text", onClick: () => goTo(a.message_id), children: [_jsxs("b", { children: [nameOf(people[a.asked_by]), " asks to delete your message", askForMe.length > 1 ? ` (1 of ${askForMe.length})` : ''] }), _jsx("span", { children: m ? textOf(m) : '' })] }), _jsx("button", { type: "button", className: "btn", onClick: () => answerAsk(a, false), children: "Decline" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => answerAsk(a, true), children: "Accept" })] }));
                    })(), mentionHits.length > 0 && (_jsx("div", { className: "mention-pick", children: mentionHits.map((h) => _jsxs("button", { type: "button", onMouseDown: (e) => { e.preventDefault(); pickMention(h); }, children: [h.special ? _jsx("span", { className: "mention-at", children: "@" }) : _jsx(Avatar, { src: h.p.avatar_url, name: h.label, size: 28 }), _jsx("b", { children: h.label }), _jsx("small", { children: h.sub })] }, h.key)) })), vrec && _jsx(VideoRec, { vrec: vrec, holdDx: holdDx, onFlip: vrec.canFlip ? flipCam : null, onFlash: flashCam, onCancel: () => stopVideo(false), onSend: () => stopVideo(true) }), rec?.locked ? (_jsxs("div", { className: "compose rec", children: [_jsx("span", { className: "rec-dot" }), _jsx(RecClock, { started: rec.started }), _jsx(LiveWave, { stream: rec.stream }), _jsx("button", { type: "button", className: "round danger", onClick: () => stopVoice(false), "aria-label": "Throw away", title: "Throw away", children: I.trash }), _jsx("button", { type: "button", className: "round send ready", onClick: () => stopVoice(true), "aria-label": "Send", title: "Send", children: I.send })] })) : (_jsxs("div", { className: "compose", children: [rec && !rec.locked && (_jsxs("div", { className: "rec-over", "aria-live": "polite", children: [_jsx("span", { className: "rec-dot" }), _jsx(RecClock, { started: rec.started }), _jsxs("span", { className: "rec-slide", style: { transform: `translateX(${holdDx}px)`, opacity: 1 + holdDx / 140 }, children: [CHEV_L, _jsx("span", { children: "Slide to cancel" })] }), _jsx("span", { className: "rec-hold", children: I.mic }), _jsxs("span", { className: "rec-lock", children: [I.lock, CHEV_U] })] })), _jsx("input", { ref: replacePick, type: "file", accept: "image/*,video/*", hidden: true, onChange: (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f)
                                    setEditMedia([f]); } }), editMenu && (_jsxs(OnTop, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setEditMenu(null) }), _jsxs("div", { className: "menu edit-media-menu", style: { position: 'fixed', left: Math.max(8, editMenu.left), bottom: editMenu.bottom, top: 'auto', right: 'auto', height: 'auto' }, children: [_jsxs("button", { type: "button", onClick: async () => {
                                                    setEditMenu(null);
                                                    if (editFile) {
                                                        setEditMedia([editFile.file]);
                                                        return;
                                                    }
                                                    try {
                                                        const url = await fileLink(editing.file);
                                                        const b = await (await fetch(url)).blob();
                                                        setEditMedia([new File([b], editing.file?.name || 'photo.jpg', { type: editing.file?.type || b.type || 'image/jpeg' })]);
                                                    }
                                                    catch (er) {
                                                        setErr(errText(er));
                                                    }
                                                }, children: [I.edit, _jsx("span", { children: /^video\//.test((editFile?.file || editing?.file)?.type || '') ? 'Edit Video' : 'Edit Photo' })] }), _jsxs("button", { type: "button", onClick: () => { setEditMenu(null); replacePick.current?.click(); }, children: [SWAP_I, _jsx("span", { children: "Replace Photo or Video" })] })] })] })), copyEdit && (_jsx(Suspense, { fallback: null, children: _jsx(PhotoSend, { files: copyEdit.files, caption: copyEdit.cap, setCaption: (c) => setCopyEdit((x) => (x ? { ...x, cap: typeof c === 'function' ? c(x.cap) : c } : x)), onBack: () => setCopyEdit(null), onReplace: (i, nf) => setCopyEdit((x) => (x ? { ...x, files: x.files.map((f, k) => (k === i ? nf : f)) } : x)), onSend: (kept, compress) => { const c = copyEdit; setCopyEdit(null); if (kept[0])
                                        sendFiles(kept, c.cap.trim(), compress, false, { replyTo: c.m, editedCopy: true }); } }) })), editMedia && (_jsx(Suspense, { fallback: null, children: _jsx(PhotoSend, { files: editMedia, caption: text, setCaption: setText, onBack: () => setEditMedia(null), onReplace: (i, nf) => setEditMedia((l) => l.map((x, k) => (k === i ? nf : x))), onSend: (kept, compress) => { if (kept[0])
                                        setEditFile({ file: kept[0], compress }); setEditMedia(null); } }) })), editing && mediaMsg(editing) && _jsx("button", { type: "button", className: "round edit-media-btn", disabled: savingMedia, onClick: (e) => { const r = e.currentTarget.getBoundingClientRect(); setEditMenu({ left: r.left, bottom: window.innerHeight - r.top + 8 }); }, "aria-label": "Change Photo", title: "Change Photo", children: SWAP_I }), !editing && !sealOn && _jsx("button", { type: "button", className: "round", onClick: () => { attachCam.current = true; setAttach([]); }, "aria-label": "Photo, video or file", title: "Photo, video or file", children: I.plus }), !editing && !sealOn && _jsxs("button", { type: "button", className: `round compose-transfer${transferHidden ? ' busy' : ''}`, onClick: () => { setTransferOpen(true); setTransferHidden(false); }, "aria-label": "RoarTransfer", title: transferHidden ? `RoarTransfer: uploading, ${Math.round(transferPct * 100)}%` : 'RoarTransfer: big files as they are, one link for all, 1 day up to 5 GB or 3 days up to 3 GB', children: [I.transfer, transferHidden && _jsxs("i", { className: "rt-pct", children: [Math.round(transferPct * 100), "%"] })] }), !editing && !sealOn && payOn && _jsx(PayButton, { room: room, toast: toast }), _jsxs("span", { className: `compose-box${replyTo || editing ? ' has-ref' : ''}`, children: [ownMenu && pasteUp && !sel && !(text && !sealOn && ((barOn && boxIn) || fmtOpen)) && (_jsx("span", { className: "clip-row clip-solo", role: "menu", "aria-label": "Edit", onMouseDown: (e) => e.preventDefault(), children: _jsx("button", { type: "button", onClick: () => { setPasteUp(false); clip('paste'); }, children: "Paste" }) })), text && !sealOn && ((barOn && boxIn) || fmtOpen || sel) && (_jsxs("span", { className: `fmt-bar fmt-full${sel && menuUp ? " sel-up" : ""}`, role: "toolbar", "aria-label": "Format", onMouseDown: (e) => e.preventDefault(), onPointerDown: () => { barHold.current = Date.now(); barTap.current = true; setMenuUp(false); setTimeout(() => { barTap.current = false; }, 400); }, children: [_jsxs("span", { className: "fmt-g", children: [_jsx("button", { type: "button", onClick: () => histGo(-1), disabled: hist.current.at === 0, "aria-label": "Undo", title: "Undo", children: BW_UNDO }), _jsx("button", { type: "button", onClick: () => histGo(1), disabled: hist.current.at >= hist.current.past.length - 1, "aria-label": "Redo", title: "Redo", children: BW_REDO })] }), _jsx("span", { className: "fmt-g", children: [...FMT_MARKS.slice(0, 4), FMT_MARKS[5]].map(([mark, label, face, keys]) => (_jsx("button", { type: "button", className: (sel ? selHas(text, sel.a, sel.b, mark) : typeMarks.includes(UNI_MARK[mark])) ? 'on' : '', onClick: () => applyMark(mark), "aria-label": label, title: `${label} (${keys})`, children: face }, mark))) }), _jsxs("span", { className: "fmt-g", children: [_jsx("button", { type: "button", onClick: () => listBox('ul'), "aria-label": "Bullets", title: "Bullets", children: BW_LIST }), _jsx("button", { type: "button", onClick: () => listBox('ol'), "aria-label": "Numbers", title: "Numbers", children: BW_NUM })] }), ownMenu && (sel || pasteUp) && (_jsxs("span", { className: "clip-row", role: "menu", "aria-label": "Edit", children: [sel && _jsx("button", { type: "button", onClick: () => clip('cut'), children: "Cut" }), sel && _jsx("button", { type: "button", onClick: () => clip('copy'), children: "Copy" }), _jsx("button", { type: "button", onClick: () => { setPasteUp(false); clip('paste'); }, children: "Paste" })] }))] })), (replyTo || editing) && (_jsxs("span", { className: "compose-ref", style: { '--ref': editing ? 'var(--accent)' : replyTo.user_id === me.id ? 'var(--accent)' : colorOf(replyTo.user_id) }, children: [_jsx("span", { className: "compose-ref-ico", children: editing ? I.edit : quote ? I.qmark : I.reply }), _jsxs("span", { className: "compose-ref-text", children: [_jsx("b", { children: editing ? 'Edit message' : quote ? `Quote from ${replyTo.user_id === me.id ? 'yourself' : nameOf(people[replyTo.user_id])}` : `Reply to ${replyTo.user_id === me.id ? 'yourself' : nameOf(people[replyTo.user_id])}` }), _jsx("span", { children: editing && editFile ? (/^video\//.test(editFile.file.type) ? 'New video' : 'New photo') : !editing && quote ? quote : textOf(editing || replyTo) })] }), _jsx("button", { type: "button", className: "compose-ref-x", onClick: () => { setReplyTo(null); if (editing) {
                                                    setEditing(null);
                                                    setText('');
                                                } }, "aria-label": "Cancel", children: I.x })] })), _jsx("textarea", { ref: inputRef, rows: 1, value: text, style: boxAlign !== 'left' ? { textAlign: boxAlign } : undefined, enterKeyHint: onPhone() && !prefs.enterSendsPhone ? 'enter' : 'send', spellCheck: prefs.spell, autoCorrect: prefs.spell ? 'on' : 'off', onChange: (e) => { setPasteUp(false); typeIn(e.target, e.target.value); setCaret(e.target.selectionStart); if (e.target.value.trim())
                                            sendTyping(room.room_id, me.id); }, onKeyUp: (e) => setCaret(e.currentTarget.selectionStart), onClick: (e) => { setCaret(e.currentTarget.selectionStart); if (ownMenu && Date.now() - focusAt.current > 350 && e.currentTarget.selectionStart === e.currentTarget.selectionEnd)
                                            setPasteUp((v) => !v); }, onKeyDown: onKey, onTouchStart: () => { if (!ownMenu)
                                            return; clearTimeout(holdPaste.current); holdPaste.current = setTimeout(() => { const el = inputRef.current; if (el && el.selectionStart === el.selectionEnd)
                                            setPasteUp(true); }, 500); }, onTouchMove: () => clearTimeout(holdPaste.current), onTouchEnd: () => clearTimeout(holdPaste.current), onSelect: (e) => readSel(e.currentTarget), onFocus: () => { focusAt.current = Date.now(); setBoxIn(true); if (ownMenu)
                                            clipNative('set', { off: true }).catch(() => { }); }, onCopy: () => setMenuUp(false), onCut: () => setMenuUp(false), onBlur: () => { setSel(null); setPasteUp(false); selNow.current = null; setMenuUp(false); if (ownMenu)
                                            clipNative('set', { off: false }).catch(() => { }); setFmtOpen(false); setTimeout(() => { if (Date.now() - barHold.current > 600 && document.activeElement !== inputRef.current)
                                            setBoxIn(false); }, 160); }, onCompositionStart: (e) => { composing.current = e.currentTarget.selectionStart; }, onCompositionEnd: (e) => { const from = composing.current, el = e.currentTarget, v = el.value, to = el.selectionStart; composing.current = null; if (!typeMarks.length || from == null || to <= from)
                                            return; let t = v, a = from, b = to; for (const k of typeMarks) {
                                            const r = markName(t, a, b, k);
                                            t = r.text;
                                            a = r.a;
                                            b = r.b;
                                        } setText(t); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = b; setCaret(b); }); }, onPaste: (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) {
                                            e.preventDefault();
                                            if (sealOn)
                                                setErr('While Encrypted Chat is on, only text can be sent. Turn it off to send photos, files, places and voice messages.');
                                            else
                                                setAttach(f);
                                        } }, disabled: !!sealOn && !keyOk, placeholder: sealOn ? 'Encrypted message…' : 'Write a message…' }), tall && !sealOn && _jsx("button", { type: "button", className: "compose-grow", onMouseDown: (e) => e.preventDefault(), onClick: () => setWriter(true), "aria-label": "Write in full screen", title: "Write in full screen", children: GROW_ON }), sched.list.length > 0 && _jsxs("button", { type: "button", className: "sched-btn", onClick: () => setSchedList(true), "aria-label": "Scheduled Messages", title: "Scheduled Messages", children: [I.timer, _jsx("i", { children: sched.list.length })] }), (text || fmtOpen) && !sealOn && !barOn && _jsx("button", { type: "button", className: `emoji-btn fmt-toggle${fmtOpen || typeMarks.length ? ' on' : ''}`, onMouseDown: (e) => e.preventDefault(), onClick: () => { setFmtOpen((v) => !v); inputRef.current?.focus(); }, "aria-label": "Formatting", title: "Bold, italic, underline\u2026", children: "Aa" }), _jsx("button", { type: "button", className: `emoji-btn seal-btn${sealOn ? ' on' : ''}`, onClick: () => (sealOn ? turnOff() : askSeal()), "aria-label": sealOn ? 'Turn off Encrypted Chat' : 'Turn on Encrypted Chat', title: sealOn ? 'Encrypted Chat is on' : 'Encrypted Chat', children: sealOn ? I.lock : LOCK_OPEN })] }), text.trim() || editing || sealOn
                                ? _jsx("button", { ref: sendBtn, type: "button", className: `round send${text.trim() || editing ? ' ready' : ''}`, onClick: () => { if (held.current) {
                                        held.current = false;
                                        return;
                                    } send(); }, onContextMenu: (e) => { if (canSched) {
                                        e.preventDefault();
                                        clearTimeout(holdT.current);
                                        slide.current = null;
                                        setLvl(null);
                                        setSendMenu(e.currentTarget.getBoundingClientRect());
                                    } }, onPointerDown: (e) => {
                                        held.current = false;
                                        clearTimeout(holdT.current);
                                        slide.current = null;
                                        if (!canSched)
                                            return;
                                        const btn = e.currentTarget;
                                        slide.current = { y: e.clientY, on: false, n: 0 };
                                        try {
                                            btn.setPointerCapture(e.pointerId);
                                        }
                                        catch { /* not this pointer */ }
                                        holdT.current = setTimeout(() => { if (slide.current?.on)
                                            return; slide.current = null; held.current = true; haptic(12); setSendMenu(btn.getBoundingClientRect()); }, 450);
                                    }, onPointerMove: (e) => {
                                        const s = slide.current;
                                        if (!s)
                                            return;
                                        const dy = s.y - e.clientY;
                                        if (!s.on && dy > 16) {
                                            s.on = true;
                                            clearTimeout(holdT.current);
                                            setLvl(0);
                                        }
                                        if (!s.on)
                                            return;
                                        const n = dy > 120 ? 2 : dy > 56 ? 1 : 0;
                                        if (n !== s.n) {
                                            s.n = n;
                                            haptic(n ? 14 : 6);
                                            setLvl(n);
                                        }
                                    }, onPointerUp: () => { clearTimeout(holdT.current); const s = slide.current; slide.current = null; if (s?.on) {
                                        held.current = true;
                                        setLvl(null);
                                        send({ level: s.n });
                                    } }, onPointerCancel: () => { clearTimeout(holdT.current); slide.current = null; setLvl(null); }, "aria-label": editing ? 'Save' : 'Send', title: editing ? 'Save (Enter)' : 'Send (Enter) · hold for more · slide up for Important', children: editing ? I.check : I.send }, "send")
                                : _jsx("button", { type: "button", ref: noLoupe, className: `round rec-btn${recMode === 'video' ? ' vmode' : ''}${rec || vrec ? ' holding' : ''}`, onPointerDown: holdStart, onContextMenu: (e) => e.preventDefault(), onClick: (e) => { if (e.detail === 0)
                                        (recMode === 'video' ? startVideo(true) : startVoice(true)); }, "aria-label": recMode === 'video' ? 'Video message: hold to record, tap for voice' : 'Voice message: hold to record, tap for video', title: recMode === 'video' ? 'Hold to record a video message · tap for voice' : 'Hold to record a voice message · tap for video', children: recMode === 'video' ? VNOTE_I : I.mic }, "rec")] }))] })), lvl !== null && sendBtnRect() && createPortal(_jsx("div", { className: "send-lvl", style: { '--sl-x': `${sendBtnRect().left + sendBtnRect().width / 2}px`, '--sl-y': `${sendBtnRect().top}px`, '--sl-r': `${Math.max(10, window.innerWidth - sendBtnRect().right)}px` }, "aria-hidden": "true", children: [[2, '‼️', 'Urgent'], [1, '❗', 'Important'], [0, '', 'Normal']].map(([n, e, w]) => _jsxs("span", { className: `send-lvl-step l${n}${lvl === n ? ' on' : ''}`, children: [e && _jsx("i", { children: e }), w] }, n)) }), document.body), sendMenu && createPortal(_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", style: { zIndex: 60 }, "aria-label": "Close", onClick: () => setSendMenu(null) }), _jsxs("div", { className: "menu send-menu", style: { '--sm-r': `${Math.max(8, window.innerWidth - sendMenu.right)}px`, '--sm-b': `${Math.max(8, window.innerHeight - sendMenu.top + 8)}px` }, children: [_jsxs("button", { type: "button", onClick: () => { setSendMenu(null); send({ quiet: true }); }, children: [I.bellOff, _jsx("span", { children: "Send Without Sound" })] }), _jsxs("button", { type: "button", onClick: () => { setSendMenu(null); setSchedNew(true); }, children: [I.timer, _jsx("span", { children: "Schedule Message" })] }), _jsxs("button", { type: "button", onClick: () => { setSendMenu(null); setCapOpen(true); }, children: [I.lock, _jsx("span", { children: "Send Locked Message" })] })] })] }), document.body), capOpen && _jsx(CapsuleWindow, { text: text.trim(), onClose: () => setCapOpen(false), onSend: async ({ words, at, place }) => {
                    const capsule = at ? { at } : { place: { name: place.name || '', lat: place.lat, lng: place.lng, r: place.r } };
                    const { data, error } = await supabase.from('roar_messages').insert({ room_id: room.room_id, user_id: me.id, kind: 'text', body: CAPSULE_BODY, file: { capsule } }).select().single();
                    if (error)
                        return errText(error);
                    const { error: e2 } = await supabase.rpc('roar_capsule_put', { msg: data.id, words, at, la: place?.lat ?? null, lo: place?.lng ?? null, r: place?.r ?? null });
                    if (e2) {
                        await supabase.from('roar_messages').delete().eq('id', data.id);
                        return errText(e2);
                    }
                    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
                    stick.current = true;
                    setText('');
                    setCapOpen(false);
                    return '';
                } }), schedNew && _jsx(ScheduleMessage, { body: text.trim(), onClose: () => setSchedNew(false), onSave: scheduleIt }), schedEdit && _jsx(ScheduleMessage, { item: schedEdit, onClose: () => setSchedEdit(null), onSave: async (v) => { const e = await sched.move(schedEdit.id, v); if (!e) {
                    setSchedEdit(null);
                    toast(`Scheduled for ${whenText(v.at.toISOString())}`);
                } return e; } }), remindFor && _jsx(RemindMe, { preview: textOf(remindFor), onClose: () => setRemindFor(null), onSave: async (at) => { const e = await addReminder(room.room_id, remindFor.id, at); if (!e) {
                    setRemindFor(null);
                    toast(`Reminder set for ${whenText(at.toISOString())}`);
                } return e; } }), tgOpen && _jsx(Suspense, { fallback: null, children: _jsx(TelegramImport, { room: room, me: me, people: people, onClose: () => setTgOpen(false), onDone: (n) => { if (n) {
                        toast(`${n.toLocaleString()} messages imported from Telegram`);
                        window.dispatchEvent(new Event('roarme-wake'));
                    } } }) }), rolesOpen && _jsx(RolesWindow, { room: room, roles: roles, people: people, me: me, toast: toast, onClose: () => setRolesOpen(false) }), schedList && !schedEdit && _jsx(ScheduledList, { sched: sched, toast: toast, onEdit: setSchedEdit, onClose: () => setSchedList(false) }), selBar && (_jsx(OnTop, { children: _jsxs("span", { className: "sel-bar", style: { left: selBar.x, top: selBar.y }, onMouseDown: (e) => e.preventDefault(), children: [_jsxs("button", { type: "button", onClick: () => { copy(selBar.text, 'Text copied'); setSelBar(null); }, children: [I.copy, _jsx("span", { children: "Copy" })] }), _jsxs("button", { type: "button", className: "on", onClick: () => quoteIt(selBar.m, selBar.text), children: [I.qmark, _jsx("span", { children: "Quote" })] })] }) })), quotePick && _jsx(QuotePick, { text: textOf(quotePick), who: quotePick.user_id === me.id ? 'You' : nameOf(people[quotePick.user_id]), onQuote: (w) => quoteIt(quotePick, w), onClose: () => setQuotePick(null) }), menu && (_jsxs(OnTop, { children: [_jsx("button", { type: "button", className: "scrim blur msg-veil", "aria-label": "Close", onClick: () => { if (!lifting())
                            setMenu(null); }, onContextMenu: (e) => { e.preventDefault(); setMenu(null); } }), _jsxs("div", { ref: menuRef, className: "msg-menu", style: { left: menu.x, top: menu.y }, onClick: (e) => { if (e.target === e.currentTarget && !lifting())
                            setMenu(null); }, onClickCapture: (e) => { if (lifting()) {
                            e.stopPropagation();
                            e.preventDefault();
                        } }, children: [_jsx("div", { className: "rx-pick", children: REACTIONS.map((e) => _jsx("button", { type: "button", className: reactsOf[menu.m.id]?.[e]?.mine ? 'on' : '', onClick: (ev) => { if (!reactsOf[menu.m.id]?.[e]?.mine)
                                        burst(e, ev.clientX, ev.clientY); react(menu.m, e); }, children: mojiOf(e) ? _jsx(Moji, { e: e }) : e }, e)) }), _jsxs("div", { className: "menu-list", children: [_jsxs("button", { type: "button", onClick: () => { setReplyTo(menu.m); setMenu(null); }, children: [I.reply, _jsx("span", { children: "Reply" })] }), menu.m.body && _jsxs("button", { type: "button", onClick: () => { const b = textOf(menu.m); copy(prefs.copyFormat === false ? plainText(b) : b, 'Text copied'); setMenu(null); }, children: [I.copy, _jsx("span", { children: "Copy Text" })] }), urlIn(menu.m) && _jsxs("button", { type: "button", onClick: () => { copy(urlIn(menu.m), 'Link copied'); setMenu(null); }, children: [I.link, _jsx("span", { children: "Copy Link" })] }), menu.m.user_id === me.id && menu.m.kind === 'text' && !menu.m.file && !menu.m.sealed && !menu.m.deleted_at && firstUrl(menu.m.body) && _jsxs("button", { type: "button", onClick: async () => {
                                            const m = menu.m, off = !m.no_preview;
                                            setMenu(null);
                                            setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: off } : x)));
                                            const { error } = await supabase.from('roar_messages').update({ no_preview: off }).eq('id', m.id);
                                            if (error) {
                                                setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, no_preview: !off } : x)));
                                                setErr(errText(error));
                                            }
                                        }, children: [I.image, _jsx("span", { children: menu.m.no_preview ? 'Show Preview' : 'Remove Preview' })] }), (menu.m.kind === 'image' || /^video\//.test(menu.m.file?.type || '')) && _jsxs("button", { type: "button", onClick: async () => { const m = menu.m; setMenu(null); if (m.kind === 'image')
                                            openPhoto(m);
                                        else {
                                            const u = await fileLink(m.file);
                                            if (u)
                                                setViewer({ items: [{ url: u, type: m.file?.type, name: m.file?.name }], index: 0 });
                                        } }, children: [I.download, _jsxs("span", { children: ["Save ", menu.m.kind === 'image' ? 'Image' : 'Video'] })] }), replyCount[menu.m.id] > 0 && _jsxs("button", { type: "button", onClick: () => { setReplies(menu.m); setMenu(null); }, children: [I.reply, _jsxs("span", { children: ["View ", replyCount[menu.m.id], " ", replyCount[menu.m.id] === 1 ? 'Reply' : 'Replies'] })] }), _jsx("hr", {}), menu.m.user_id !== me.id && mediaMsg(menu.m) && !menu.m.deleted_at && !sealOn && _jsxs("button", { type: "button", onClick: async () => {
                                            const m = menu.m;
                                            setMenu(null);
                                            try {
                                                const url = await fileLink(m.file);
                                                const b = await (await fetch(url)).blob();
                                                setCopyEdit({ m, cap: '', files: [new File([b], m.file?.name || 'photo.jpg', { type: m.file?.type || b.type || 'image/jpeg' })] });
                                            }
                                            catch (er) {
                                                setErr(errText(er));
                                            }
                                        }, children: [I.edit, _jsx("span", { children: "Edit" })] }), canEdit(menu.m) && !menu.m.file?.event && !menu.m.file?.location && !menu.m.file?.roartransfer && _jsxs("button", { type: "button", onClick: () => { setEditing(menu.m); setText(textOf(menu.m)); setMenu(null); }, children: [I.edit, _jsx("span", { children: "Edit" })] }), _jsxs("button", { type: "button", onClick: () => pin(menu.m), children: [I.pin, _jsx("span", { children: pinnedSet.has(menu.m.id) ? 'Unpin' : 'Pin' })] }), inThemeLab(me) && _jsxs("button", { type: "button", onClick: () => { setRemindFor(menu.m); setMenu(null); }, children: [I.bell, _jsx("span", { children: "Remind Me" })] }), !menu.m.sealed && _jsxs("button", { type: "button", onClick: () => { setForward([menu.m]); setMenu(null); }, children: [I.forward, _jsx("span", { children: "Forward" })] }), _jsxs("button", { type: "button", onClick: () => { setPicked([menu.m.id]); setMenu(null); }, children: [I.select, _jsx("span", { children: "Select" })] }), menu.m.user_id === me.id && (_jsxs(_Fragment, { children: [_jsx("hr", {}), _jsxs("div", { className: "menu-seen", children: [_jsx("i", { className: "ticks seen", children: I.ticks }), _jsx("span", { children: room.kind === 'direct' ? (seenBy(menu.m).length ? 'Seen' : 'Not seen yet') : `${seenBy(menu.m).length} Seen` }), _jsx("span", { className: "menu-faces", children: seenBy(menu.m).slice(0, 3).map((u) => _jsx(Avatar, { src: people[u]?.avatar_url, name: nameOf(people[u]), size: 22 }, u)) })] })] })), _jsx("hr", {}), menu.m.user_id && menu.m.user_id !== me.id && menu.m.kind !== 'system' && _jsxs("button", { type: "button", className: "danger", onClick: () => { report({ message: menu.m }); setMenu(null); }, children: [I.flag, _jsx("span", { children: "Report" })] }), _jsxs("button", { type: "button", onClick: () => hideForMe(menu.m), children: [I.trash, _jsx("span", { children: "Delete for Me" })] }), menu.m.user_id === me.id && _jsxs("button", { type: "button", className: "danger", onClick: () => { if (window.confirm('Delete this message for everyone?'))
                                            remove([menu.m]); setMenu(null); }, children: [I.trash, _jsx("span", { children: "Delete for Everyone" })] }), admin && menu.m.user_id && menu.m.user_id !== me.id && menu.m.kind !== 'system' && _jsxs("button", { type: "button", className: "danger", onClick: () => adminRemove(menu.m), children: [I.trash, _jsx("span", { children: "Delete for Everyone" })] }), menu.m.user_id && menu.m.user_id !== me.id && (askedByMe.has(menu.m.id)
                                        ? _jsxs("button", { type: "button", disabled: true, children: [I.timer, _jsxs("span", { children: ["Waiting for ", nameOf(people[menu.m.user_id])] })] })
                                        : _jsxs("button", { type: "button", className: "danger", onClick: () => askDelete(menu.m), children: [I.trash, _jsx("span", { children: "Ask to Delete" })] }))] })] })] })), replies && (_jsx(Modal, { title: "Replies", onClose: () => setReplies(null), children: _jsx("div", { className: "people", children: msgs.filter((x) => x.reply_to === replies.id && !x.deleted_at).map((x) => (_jsxs("button", { type: "button", className: "person", onClick: () => { setReplies(null); goTo(x.id); }, children: [_jsx(Avatar, { src: people[x.user_id]?.avatar_url, name: nameOf(people[x.user_id]), size: 36 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: x.user_id === me.id ? 'You' : nameOf(people[x.user_id]) }), _jsx("small", { children: textOf(x) })] }), _jsx("small", { className: "muted", children: timeOf(x.created_at) })] }, x.id))) }) })), sealAsk && (_jsx(Modal, { title: "Encrypted Chat", onClose: () => setSealAsk(null), foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: () => setSealAsk(null), children: "Cancel" }), _jsxs("button", { type: "button", className: "btn btn-main", disabled: !!sealAsk.busy || sealAsk.missing === null, onClick: turnOn, children: [I.lock, _jsx("span", { children: sealAsk.busy ? 'Turning on…' : 'Turn on' })] })] }), children: _jsxs("div", { className: "inst", children: [_jsx("p", { className: "inst-lead", children: "End-to-end encryption for this chat. While it is on, what is written is locked on the device before it is sent, and only the devices of the people in this chat can open it. Not even RoarMe's server can read it." }), _jsxs("ul", { className: "inst-steps", children: [_jsxs("li", { children: [_jsx("i", { children: I.unlock }), _jsxs("span", { children: [_jsx("b", { children: "On for a while" }), _jsx("small", { children: "Turn it off whenever you like and the chat goes back to normal. What was sent while it was on stays locked." })] })] }), _jsxs("li", { children: [_jsx("i", { children: I.devices }), _jsxs("span", { children: [_jsx("b", { children: "These devices only" }), _jsx("small", { children: "The computers, phones and browsers each of you uses now. A device added later cannot read these messages." })] })] }), _jsxs("li", { children: [_jsx("i", { children: I.chats }), _jsxs("span", { children: [_jsx("b", { children: "Text only, for now" }), _jsx("small", { children: "Photos, files, places and voice messages wait until it is off. Calls work as always." })] })] })] }), sealAsk.missing?.length > 0 && (_jsxs("p", { className: "e2e-warn", children: [I.info, _jsxs("span", { children: [_jsx("b", { children: sealAsk.missing.map((id) => nameOf(people[id])).join(', ') }), _jsx("small", { children: "Not on the new RoarMe yet, so they cannot read these messages. Ask them to open RoarMe first, then turn it on." })] })] }))] }) })), attach && _jsx(AttachSheet, { initial: attach, cameraFirst: attachCam.current, meId: me.id, onResend: resend, onClose: () => setAttach(null), onSend: (f, c, comp, asFile) => sendFiles(f, c, comp, false, { asFile }), onTransfer: () => { setTransferHidden(false); setTransferOpen(true); }, transferSlot: setTransferSlot, onLocation: (location) => sendCard(location.name, { location }, '', () => setAttach(null)), onLive: sendLive, onPoll: sendPoll, onMoji: (k) => { const x = mojiSend(k); if (x)
                    sendCard(x.body, x.file, '', () => setAttach(null)); }, contacts: shareable, onContact: (p) => sendCard(nameOf(p), { contact: { id: p.id, username: p.username, name: nameOf(p), avatar: p.avatar_url || '' } }, '', () => setAttach(null)) }), transferOpen && (_jsx(TransferWindow, { title: title, hidden: transferHidden, slot: transferSlot, onHide: () => { setTransferHidden(true); if (transferSlot)
                    setAttach(null); }, onProgress: setTransferPct, onClose: () => { setTransferOpen(false); setTransferHidden(false); setTransferPct(0); if (transferSlot)
                    setAttach(null); }, onSent: (r) => {
                    // one card in the chat for the whole transfer (its files live on roartransfer.com, in Cloudflare R2)
                    const files = r.sent.map((f) => ({ name: f.name, size: f.size, type: f.type, token: f.token }));
                    const head = r.title || (files.length === 1 ? files[0].name : `${files.length} files`);
                    const wasHidden = transferHiddenRef.current;
                    sendCard(`${head}\n${r.url}`, { roartransfer: { v: 1, token: r.token, url: r.url, title: r.title, message: r.message, locked: r.locked, expires: r.expires, files } }, wasHidden ? 'RoarTransfer sent' : '');
                    // hidden while it uploaded: nothing more to show, the card is in the chat
                    if (wasHidden) {
                        setTransferOpen(false);
                        setTransferHidden(false);
                        setTransferPct(0);
                    }
                } })), media && _jsx(SharedMedia, { roomId: room.room_id, onClose: () => setMedia(false), onOpen: async (list, index) => { setMedia(false); const items = await Promise.all(list.map(async (x) => ({ url: await fileLink(x.file), type: x.file?.type, name: x.file?.name }))); setViewer({ items, index }); } }), wallPick && (_jsxs(Modal, { title: "Chat wallpaper", onClose: () => setWallPick(false), foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: () => { setPrefs({ background: wall }); setWalls({}); setWallPick(false); toast('Wallpaper set for all chats'); }, children: "Use for all chats" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => setWallPick(false), children: "Done" })] }), children: [_jsx("p", { className: "muted", children: "For this chat only, on this computer." }), _jsx(WallTiles, { value: wall, toast: toast, onPick: (k) => setWalls((w) => ({ ...w, [room.room_id]: k })) })] })), writer && _jsx(BigWriter, { text: text, setText: setText, align: boxAlign, setAlign: setBoxAlign, onClose: () => { setWriter(false); requestAnimationFrame(() => inputRef.current?.focus()); }, onSend: (o) => { setWriter(false); send(o); }, onAttach: () => { setWriter(false); setAttach([]); } }), schedOpen && _jsx(ScheduleCall, { who: title, onClose: () => setSchedOpen(false), onSend: (event) => sendCard(event.title, { event }, 'Call scheduled', () => setSchedOpen(false)) }), locOpen && _jsx(Suspense, { fallback: null, children: _jsx(LocationPicker, { onClose: () => setLocOpen(false), onSend: (location) => sendCard(location.name, { location }, '', () => setLocOpen(false)) }) }), locView && _jsx(Suspense, { fallback: null, children: _jsx(LocationView, { loc: locView, onClose: () => setLocView(null) }) }), ordView && _jsx(OrdinoView, { o: ordView, onClose: () => setOrdView(null) }), pinView && (_jsxs(Modal, { title: pinnedList.length === 1 ? '1 pinned message' : `${pinnedList.length} pinned messages`, onClose: () => setPinView(false), foot: pinnedList.length > 1 ? _jsxs("button", { type: "button", className: "btn btn-danger pins-all", onClick: unpinAll, children: [I.pin, _jsx("span", { children: "Unpin all" })] }) : null, children: [!pinnedList.length && _jsx("p", { className: "empty", children: "Nothing pinned yet. Pin a message from its menu." }), pinnedList.some(isPinFile) && (_jsxs("div", { className: "squick pin-tabs", children: [_jsxs("button", { type: "button", className: pinTab === 'all' ? 'on' : '', onClick: () => setPinTab('all'), children: ["All \u00B7 ", pinnedList.length] }), _jsxs("button", { type: "button", className: pinTab === 'files' ? 'on' : '', onClick: () => setPinTab('files'), children: ["Files \u00B7 ", pinnedList.filter(isPinFile).length] })] })), _jsx("div", { className: "pins", children: [...pinnedList].reverse().filter((m) => pinTab !== 'files' || isPinFile(m)).map((m) => {
                            const who = people[m.user_id];
                            return (_jsxs("div", { className: "pin-row", role: "button", tabIndex: 0, onClick: () => { setPinView(false); goTo(m.id); }, children: [_jsx(Avatar, { src: who?.avatar_url, name: nameOf(who), size: 34 }), _jsxs("span", { className: "pin-text", children: [_jsxs("span", { className: "pin-top", children: [_jsx("b", { children: m.user_id === me.id ? 'You' : nameOf(who) }), _jsxs("small", { children: [dayLabel(m.created_at), " \u00B7 ", timeOf(m.created_at)] })] }), _jsx("span", { className: "pin-body", children: m.kind === 'text' ? formatText(m.body) : _jsxs(_Fragment, { children: [m.kind === 'image' ? '📷 ' : m.kind === 'voice' ? '🎤 ' : '📎 ', textOf(m)] }) })] }), _jsx("button", { type: "button", className: "pin-un", onClick: (e) => { e.stopPropagation(); pin(m); }, "aria-label": "Unpin", title: "Unpin", children: I.x })] }, m.id));
                        }) })] })), forward && _jsx(Forward, { msgs: forward, me: me, rooms: rooms, titleOf: titleOf, fromRoom: room.room_id, onClose: () => setForward(null), onDone: (n) => { setForward(null); setPicked(null); toast(n > 1 ? `${n} messages forwarded` : 'Forwarded'); } }), calOpen && _jsx(Suspense, { fallback: null, children: _jsx(ChatCalendar, { room: room, other: room.kind === 'group' ? '' : title, onGo: (id) => goTo(id, { day: true }), onClose: () => setCalOpen(false), onCleared: afterClear }) }), pdfView && _jsx(OnTop, { children: _jsx(Suspense, { fallback: null, children: _jsx(PdfView, { url: pdfView.url, name: pdfView.name, onClose: () => setPdfView(null) }) }) }), viewer && _jsx(OnTop, { children: _jsx(MediaViewer, { items: viewer.items, index: viewer.index, onClose: () => setViewer(null), onShow: (m) => { setViewer(null); setTimeout(() => hands.current.goTo(m.id), 60); }, onReply: (m) => { setViewer(null); setReplyTo(m); requestAnimationFrame(() => inputRef.current?.focus()); }, onDelete: (it) => {
                        // the bin in the photo viewer (Alex, 12 Nov): one's own photo goes for everyone, someone else's only for oneself
                        const m = it.m;
                        if (!m)
                            return;
                        const mine = m.user_id === me.id;
                        if (!window.confirm(mine ? 'Delete this photo for everyone?' : 'Delete this photo for you?'))
                            return;
                        setViewer(null);
                        if (mine)
                            remove([m]);
                        else
                            hideForMe(m);
                    } }) }), cinema && _jsx(OnTop, { children: _jsx(Cinema, { item: cinema, onClose: () => setCinema(null) }) })] }));
});
/* Forward: pick a chat, the messages go there as copies (a photo or file is copied into that chat) */
// a sent message copied into another chat (or the same one): its file is copied in storage under that chat, a transfer
// gets a new 3 days, a photo's small copy goes along. Used by Forward and by the attach sheet's recent files (Alex, 12 Nov)
async function copyMessageTo(m, roomId, meId) {
    let file = m.file || null;
    if (file?.path) {
        const to = `${roomId}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`;
        const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to);
        if (error)
            return { error };
        file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) };
        if (file.thumb) {
            const tTo = `${roomId}/${crypto.randomUUID()}-thumb.jpg`;
            const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo);
            file = { ...file, thumb: tErr ? undefined : tTo };
        }
    }
    return supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file }).select().single();
}
/* Share a song from the big player (Alex, 18 Nov, from Telegram's Share with): a sheet over the player with the chats
   as round pictures to tick (a search over them), Send puts a copy of the song in each ticked chat, and the round
   button at the top hands the file to the phone's own share sheet (Mail, Messages, AirDrop, Save to Files); on a
   computer it downloads it. */
const RPS_OUT = _jsx("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M12 15V4M8 7.5 12 3.5l4 4M6.5 11H6a2 2 0 0 0-2 2v5.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-.5" }) });
const RPS_CHAT = _jsx("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.2 3.4V16A2.5 2.5 0 0 1 5 13.5z" }) });
const RPS_TICK = _jsx("svg", { viewBox: "0 0 24 24", width: "13", height: "13", fill: "none", stroke: "currentColor", strokeWidth: "3", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M5 12.5l4.5 4.5L19 7.5" }) });
function ShareSong({ file, pre, me, rooms, titleOf, toast, onClose, onNewGroup, onShowChat }) {
    const [q, setQ] = useState('');
    const [picked, setPicked] = useState(pre || []);
    const [busy, setBusy] = useState(''); // 'send' | 'out'
    const [err, setErr] = useState('');
    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape')
            onClose(); };
        document.addEventListener('keydown', k);
        return () => document.removeEventListener('keydown', k);
    }, [onClose]);
    const list = rooms.filter((r) => !q.trim() || foldHas(titleOf(r), q.trim()));
    const tick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const send = async () => {
        if (!picked.length || busy)
            return;
        setBusy('send');
        setErr('');
        let n = 0;
        for (const id of picked) {
            const { error } = await copyMessageTo({ kind: 'file', body: '', file }, id, me.id);
            if (error)
                setErr(errText(error));
            else
                n += 1;
        }
        setBusy('');
        if (n) {
            toast?.(n > 1 ? `Sent to ${n} chats` : 'Sent');
            onClose();
        }
    };
    // to another app: the file itself through the phone's share sheet; a computer saves it
    const out = async () => {
        if (busy)
            return;
        setBusy('out');
        setErr('');
        try {
            const url = await fileLink(file);
            const blob = await (await fetch(url)).blob();
            const f = new File([blob], file?.name || 'audio', { type: file?.type || blob.type || 'application/octet-stream' });
            if (navigator.canShare?.({ files: [f] })) {
                await navigator.share({ files: [f] });
            }
            else {
                const u = URL.createObjectURL(f);
                const a = document.createElement('a');
                a.href = u;
                a.download = f.name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(u), 4000);
            }
        }
        catch (e) {
            if (e?.name !== 'AbortError')
                setErr("Couldn't share the file. Try again.");
        }
        setBusy('');
    };
    return createPortal(_jsx("div", { className: "rps-back", onMouseDown: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("div", { className: "rps", role: "dialog", "aria-label": "Share with", children: [_jsxs("div", { className: "rps-head", children: [_jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", title: "Close", children: I.x }), _jsxs("span", { className: "rps-title", children: [_jsx("b", { children: "Share with" }), _jsx("small", { children: picked.length ? `${picked.length} selected` : 'Select chats' })] }), _jsx("button", { type: "button", className: `round${busy === 'out' ? ' rps-wait' : ''}`, onClick: out, disabled: !!busy, "aria-label": "Share to Another App", title: "Share to Another App", children: RPS_OUT })] }), _jsxs("label", { className: "search rps-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search", autoCorrect: "off", spellCheck: false })] }), _jsxs("div", { className: "rps-acts", children: [_jsxs("button", { type: "button", className: "rps-act", onClick: onNewGroup, disabled: !!busy, children: [I.people, _jsx("span", { children: "New Group" })] }), _jsxs("button", { type: "button", className: "rps-act", onClick: onShowChat, disabled: !onShowChat || !!busy, children: [RPS_CHAT, _jsx("span", { children: "Show in Chat" })] })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsxs("div", { className: "rps-grid", children: [list.map((r) => {
                            const on = picked.includes(r.room_id);
                            return (_jsxs("button", { type: "button", className: `rps-chat${on ? ' on' : ''}`, "aria-pressed": on, onClick: () => tick(r.room_id), children: [_jsxs("span", { className: "rps-face", children: [_jsx(Avatar, { src: r.avatar_url, name: titleOf(r), size: 58, group: r.kind === 'group', saved: isSavedRoom(r, me.id) }), on && _jsx("i", { className: "rps-tick", children: RPS_TICK })] }), _jsx("small", { children: tmlWord(titleOf(r)) })] }, r.room_id));
                        }), !list.length && _jsx("p", { className: "rps-none", children: "No chats found" })] }), _jsx("button", { type: "button", className: "rps-send", disabled: !picked.length || !!busy, onClick: send, children: busy === 'send' ? 'Sending…' : picked.length > 1 ? `Send to ${picked.length} Chats` : 'Send' })] }) }), document.body);
}
/* A submenu that opens beside its row, not inside the menu (Alex, 18 Nov: "not under it in the same menu, at the side"):
   it stands on the page itself (the menu scrolls and would cut it), at the row's right, or at its left where the right
   has no room (a phone, where the menu sits at the screen's right edge), and stays inside the screen. */
/* the round arrow back to the newest messages (Alex, 19 Nov: "as big as the microphone, right above it"): it takes the
   microphone's (or Send's) own place and size, measured, so it stands exactly over it */
function ToLatest({ onGo }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const place = () => {
            const el = ref.current;
            const f = el?.parentElement;
            const b = f?.querySelector('.rec-btn, .compose .send, .send');
            if (!el || !f || !b)
                return;
            // as variables the stylesheet uses with !important, since the glass rules for round buttons outrank inline sizes
            // (Alex, 19 Nov: the arrow came out squashed and cut at the edge)
            // its own size, not what shows while it pops back after a send (a scale), and its centre, which a scale keeps
            const fr = f.getBoundingClientRect(), br = b.getBoundingClientRect();
            const d = Math.round(Math.min(b.offsetWidth, b.offsetHeight)) || 44;
            const mid = br.left + br.width / 2;
            el.style.setProperty('--tl-d', `${d}px`);
            el.style.setProperty('--tl-r', `${Math.round(fr.right - mid - d / 2)}px`);
        };
        place();
        const t = setTimeout(place, 450); // once more, after the microphone's own pop has settled
        return () => clearTimeout(t);
    }, []);
    return _jsx("button", { ref: ref, type: "button", className: "round to-latest", onClick: onGo, "aria-label": "Go to the newest messages", title: "Go to the newest messages", children: I.down });
}
function SubFly({ at: at0, children }) {
    const ref = useRef(null);
    const [pos, setPos] = useState(null);
    useLayoutEffect(() => {
        const el = ref.current;
        let at = at0;
        if (!el || !at)
            return;
        const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, gap = 6;
        // sides from the whole menu (a row's own box may be narrower than the menu), the height from the row
        const mb = document.querySelector('.ctx .ctx-menu')?.getBoundingClientRect();
        at = mb ? { top: at.top, bottom: at.bottom, left: mb.left, right: mb.right } : at;
        const right = at.right + gap + w <= vw - 8, leftSide = !right && at.left - gap - w >= 8;
        if (right || leftSide) {
            const left = right ? at.right + gap : at.left - gap - w;
            setPos({ left, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: `${right ? 'left' : 'right'} top` });
            return;
        }
        // a phone: the menu stands at the left, so the choices come out at its right, as narrow as the room there (Alex, 19 Nov)
        const room = vw - 8 - (at.right + gap);
        if (room >= 120) {
            setPos({ left: at.right + gap, width: room, top: Math.max(8, Math.min(at.top - 6, vh - 8 - h)), origin: 'left top' });
            return;
        }
        // no room at either side (a phone): it floats just under the row, its right edge on the row's arrow, so the row stays seen
        const below = at.bottom + 4 + h <= vh - 8;
        setPos({ left: Math.max(8, Math.min(at.right - w, vw - 8 - w)), top: below ? at.bottom + 4 : Math.max(8, at.top - 4 - h), origin: `right ${below ? 'top' : 'bottom'}` });
    }, [at0?.top, at0?.left]);
    return createPortal(_jsx("div", { ref: ref, className: `sub-menu menu-list sub-fly${pos ? ' on' : ''}`, style: pos ? { left: pos.left, top: pos.top, transformOrigin: pos.origin, ...(pos.width ? { width: pos.width, minWidth: 0 } : {}) } : undefined, onClick: (e) => e.stopPropagation(), children: children }), document.body);
}
function Forward({ msgs, me, rooms, titleOf, fromRoom, onClose, onDone }) {
    const [q, setQ] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const list = rooms.filter((r) => !q.trim() || foldHas(titleOf(r), q.trim()));
    const send = async (r) => {
        setBusy(true);
        setErr('');
        let n = 0;
        for (const m of msgs.filter((x) => !x.deleted_at)) {
            let file = m.file || null;
            if (file?.path) {
                const to = `${r.room_id}/${crypto.randomUUID()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`;
                const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to);
                if (error) {
                    setErr(errText(error));
                    continue;
                }
                file = { ...file, path: to, ...(file.bucket ? { expires: new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString() } : {}) };
                // the photo's small copy goes along too; without it the chat simply shows the whole photo
                if (file.thumb) {
                    const tTo = `${r.room_id}/${crypto.randomUUID()}-thumb.jpg`;
                    const { error: tErr } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.thumb, tTo);
                    file = { ...file, thumb: tErr ? undefined : tTo };
                }
            }
            const { error } = await supabase.from('roar_messages').insert({ room_id: r.room_id, user_id: me.id, kind: m.kind === 'system' ? 'text' : m.kind, body: m.body, file });
            if (error)
                setErr(errText(error));
            else
                n += 1;
        }
        setBusy(false);
        if (n)
            onDone(n);
    };
    return (_jsxs(Modal, { title: "Forward to\u2026", onClose: onClose, children: [_jsxs("label", { className: "search", children: [I.search, _jsx("input", { autoFocus: true, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search chats" })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsx("div", { className: "people", children: list.map((r) => (_jsxs("button", { type: "button", className: "person", disabled: busy, onClick: () => send(r), children: [_jsx(Avatar, { src: r.avatar_url, name: titleOf(r), size: 40, group: r.kind === 'group', saved: isSavedRoom(r, me.id) }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: tmlWord(titleOf(r)) }), _jsx("small", { children: r.room_id === fromRoom ? 'This chat' : r.kind === 'group' ? `${(r.members || []).length} ${(r.members || []).length === 1 ? 'member' : 'members'}` : 'Chat' })] })] }, r.room_id))) })] }));
}
/* a photo or GIF in a message; with automatic download off (or a GIF set not to move) it waits for a tap */
const url0 = (go, file) => (go ? picNow(thumbOf(file)) : '');
function Pic({ file, onOpen, auto = true, still = false, gif = false }) {
    const [go, setGo] = useState(auto && !still);
    const [url, setUrl] = useState(() => (auto && !still ? picNow(file) || picNow(thumbOf(file)) : ''));
    const [ready, setReady] = useState(() => !!url0(auto && !still, file));
    const [tall, setTall] = useState(false); // taller than 4:5: shown as 4:5, cut at top and bottom (Alex, 15 Nov)
    const [sharp, setSharp] = useState(false); // the thumb has shown: now the whole photo in its place
    useEffect(() => { if (!go)
        return undefined; let alive = true; picLink(picNow(file) ? file : thumbOf(file)).then((u) => { if (alive)
        setUrl(u); }); return () => { alive = false; }; }, [file?.path, go]);
    // the thumb (640 px on photos sent before) is soft on an iPhone's screen (Alex, 21 Nov: "it almost pixelates"), so once
    // it has shown, the whole photo (at most 2048 px, kept on the device like the thumb) takes its place
    useEffect(() => {
        if (!sharp || !file?.thumb || file.size > 8e6 || picNow(file) === url)
            return undefined;
        let alive = true;
        picLink(file).then((u) => { if (alive && u)
            setUrl(u); });
        return () => { alive = false; };
    }, [sharp, file?.path]);
    if (!go)
        return _jsxs("button", { type: "button", className: "load-tap", onClick: (e) => { e.stopPropagation(); setGo(true); }, children: [gif ? I.play : I.image, _jsxs("span", { children: [gif ? 'GIF' : 'Photo', " \u00B7 ", fmtBytes(file?.size)] }), _jsxs("small", { children: ["Tap to ", gif ? 'play' : 'load'] })] });
    return url ? _jsx("img", { className: `pic-img${ready ? ' ready' : ''}${tall ? ' tall' : ''}`, src: url, alt: file?.name || '', loading: "lazy", decoding: "async", onLoad: (e) => { const t = e.currentTarget; setTall(t.naturalHeight > t.naturalWidth * 1.25); setReady(true); setSharp(true); }, draggable: false, onClick: (e) => { e.stopPropagation(); if (Date.now() - (window.roarHeldAt || 0) < 800)
            return; onOpen(url); } }) : _jsx("span", { className: "pic-wait" });
}
/* a file in a message, as Telegram's (Alex, 15 Nov): a square with its picture (or its kind) and a round download
   sign, the name in the accent and the size; a tap downloads it first, with a ring that fills, then opens it (a photo
   or a video in the app's viewer; anything else in the browser, or saved on a computer) */
const FT_EXT = { pdf: '#ff3b30', doc: '#2f7cf6', docx: '#2f7cf6', xls: '#34c759', xlsx: '#34c759', csv: '#34c759', ppt: '#ff9500', pptx: '#ff9500', zip: '#8e8e93', rar: '#8e8e93', '7z': '#8e8e93', mov: '#5856d6', mp4: '#5856d6', png: '#af52de', jpg: '#af52de', jpeg: '#af52de', heic: '#af52de', tif: '#af52de', tiff: '#af52de', dng: '#af52de', mp3: '#ff2d55', wav: '#ff2d55', m4a: '#ff2d55', drp: '#00a1e4' };
const fileDone = new Map(); // path -> a link to the downloaded copy, for this visit
const FT_DOWN = _jsx("svg", { viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M12 5v13M6 12.5l6 6 6-6" }) });
function FileTile({ file, onView, onPdf }) {
    const key = file?.path || '';
    const [thumb, setThumb] = useState('');
    const [p, setP] = useState(fileDone.has(key) ? 1 : -1); // -1 not downloaded, 0..1 downloading, 1 here
    const [got, setGot] = useState(0);
    const ext = (/\.([a-z0-9]{1,5})$/i.exec(file?.name || '')?.[1] || '').toLowerCase();
    const media = /^(image\/(jpeg|png|webp|gif|heic|heif)|video\/)/.test(file?.type || '') || /^(jpe?g|png|webp|gif|heic|heif|mov|mp4|m4v)$/.test(ext);
    useEffect(() => { if (!file?.thumb)
        return undefined; let alive = true; picLink(thumbOf(file)).then((u) => { if (alive)
        setThumb(u); }); return () => { alive = false; }; }, [file?.thumb]);
    const open = async (url) => {
        if (media && onView) {
            onView(url);
            return;
        }
        if (onPdf && (ext === 'pdf' || file?.type === 'application/pdf')) {
            onPdf(url);
            return;
        } // opens inside RoarMe (pdfview.jsx)
        // on a phone the file goes to the phone's own share sheet (Save to Files, AirDrop, another app) instead of a page
        // that shows the website's address (Alex, 15 Nov)
        try {
            const blob = await (await fetch(url)).blob();
            const f = new File([blob], file?.name || 'file', { type: file?.type || blob.type || 'application/octet-stream' });
            if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) {
                await navigator.share({ files: [f] });
                return;
            }
        }
        catch (e) {
            if (e?.name === 'AbortError')
                return;
        }
        if (inApp()) {
            const u = await fileLink(file);
            if (u)
                window.open(u, '_blank', 'noopener');
            return;
        }
        const a = document.createElement('a');
        a.href = url;
        a.download = file?.name || 'file';
        document.body.appendChild(a);
        a.click();
        a.remove();
    };
    const tap = async (e) => {
        e.stopPropagation();
        if (p >= 0 && p < 1)
            return;
        if (fileDone.has(key)) {
            open(fileDone.get(key));
            return;
        }
        const u = await fileLink(file);
        if (!u)
            return;
        setP(0);
        try {
            const r = await fetch(u);
            if (!r.ok || !r.body)
                throw new Error('download');
            const total = Number(r.headers.get('content-length')) || file?.size || 0;
            const reader = r.body.getReader();
            const parts = [];
            let n = 0;
            for (;;) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                parts.push(value);
                n += value.length;
                setGot(n);
                if (total)
                    setP(Math.min(0.99, n / total));
            }
            const url = URL.createObjectURL(new Blob(parts, { type: file?.type || 'application/octet-stream' }));
            fileDone.set(key, url);
            setP(1);
            open(url);
        }
        catch {
            setP(-1);
            window.open(u, '_blank', 'noopener');
        }
    };
    const R = 20;
    const C = 2 * Math.PI * R;
    return (_jsxs("button", { type: "button", className: `file ft${p === 1 ? ' here' : ''}`, onClick: tap, title: p === 1 ? 'Open' : 'Download', children: [_jsxs("span", { className: "ft-box", style: { '--tint': FT_EXT[ext] || '#8e8e93' }, children: [thumb ? _jsx("img", { src: thumb, alt: "", loading: "lazy", draggable: false }) : _jsx("b", { className: "ft-ext", children: ext ? ext.slice(0, 4) : I.file }), thumb && ext && _jsx("small", { className: "ft-kind", children: ext.slice(0, 4) })] }), _jsxs("span", { className: "file-text", children: [_jsx("b", { children: file?.name }), _jsx("small", { children: p >= 0 && p < 1 ? `${fmtBytes(got)} of ${fmtBytes(file?.size)}` : fmtBytes(file?.size) })] }), _jsx("i", { className: `ft-go ft-end${p === 1 ? ' here' : ''}`, children: p >= 0 && p < 1 ? _jsxs("svg", { viewBox: "0 0 48 48", width: "48", height: "48", "aria-hidden": "true", children: [_jsx("circle", { cx: "24", cy: "24", r: R, fill: "none", stroke: "currentColor", strokeOpacity: ".25", strokeWidth: "3" }), _jsx("circle", { cx: "24", cy: "24", r: R, fill: "none", stroke: "currentColor", strokeWidth: "3", strokeLinecap: "round", strokeDasharray: C, strokeDashoffset: C * (1 - Math.max(0.03, p)), transform: "rotate(-90 24 24)" })] }) : p === 1 ? I.right : FT_DOWN })] }));
}
/* the format bar's buttons: the mark, its name, what the button shows, its keys */
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl+';
/* recording by holding (Alex, 12 Nov, from Telegram): the signs, the clock to the hundredth and the round video's window */
const CHEV_L = _jsx("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M15 5l-7 7 7 7" }) });
const CHEV_U = _jsx("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M5 15l7-7 7 7" }) });
const VNOTE_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("rect", { x: "3.5", y: "3.5", width: "17", height: "17", rx: "5" }), _jsx("circle", { cx: "12", cy: "12", r: "4" })] });
const FLIP_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M4 8h3l2-3h6l2 3h3v11H4z" }), _jsx("path", { d: "M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2M14.5 9.5v1.7h-1.7M9.5 16.5v-1.7h1.7" })] });
const FLASH_I = _jsx("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M13 3 5 13.5h6L10 21l8-10.5h-6z" }) });
const FLASH_OFF_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M13 3 5 13.5h6L10 21l8-10.5h-6z" }), _jsx("path", { d: "M4 4l16 16" })] });
function RecClock({ started }) {
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const id = setInterval(() => setNow(Date.now()), 50); return () => clearInterval(id); }, []);
    const ms = Math.max(0, now - started);
    const s = Math.floor(ms / 1000);
    return _jsxs("b", { className: "rec-clock", children: [Math.floor(s / 60), ":", String(s % 60).padStart(2, '0'), ",", String(Math.floor((ms % 1000) / 10)).padStart(2, '0')] });
}
function VideoRec({ vrec, holdDx, onFlip, onFlash, onCancel, onSend }) {
    const ref = useRef(null);
    useEffect(() => { const v = ref.current; if (v && vrec.cam) {
        v.srcObject = vrec.cam;
        v.play?.().catch(() => { });
    } }, [vrec.cam]);
    const [now, setNow] = useState(Date.now());
    useEffect(() => { const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id); }, []);
    const R = 49;
    const C = 2 * Math.PI * R;
    const p = Math.min(1, (now - vrec.started) / 60000);
    return createPortal(_jsxs("div", { className: `vrec${vrec.locked ? ' locked' : ''}${vrec.flash && vrec.facing === 'user' ? ' flash' : ''}`, children: [_jsxs("div", { className: `vrec-circle${vrec.facing === 'user' ? ' mirror' : ''}`, children: [_jsx("video", { ref: ref, muted: true, playsInline: true, autoPlay: true }), _jsx("svg", { className: "vrec-ring", viewBox: "0 0 100 100", "aria-hidden": "true", children: _jsx("circle", { cx: "50", cy: "50", r: R, strokeDasharray: C, strokeDashoffset: C * (1 - p) }) })] }), _jsxs("div", { className: "vrec-tools", children: [onFlip && _jsx("button", { type: "button", className: "round", onClick: onFlip, "aria-label": "Turn the camera", children: FLIP_I }), _jsx("button", { type: "button", className: `round${vrec.flash ? ' on' : ''}`, onClick: onFlash, "aria-label": "Flash", children: vrec.flash ? FLASH_I : FLASH_OFF_I })] }), _jsxs("div", { className: "vrec-bar", children: [_jsx("span", { className: "rec-dot" }), _jsx(RecClock, { started: vrec.started }), vrec.locked
                        ? _jsx("button", { type: "button", className: "vrec-cancel", onClick: onCancel, children: "Cancel" })
                        : _jsxs("span", { className: "rec-slide", style: { transform: `translateX(${holdDx}px)`, opacity: 1 + holdDx / 140 }, children: [CHEV_L, _jsx("span", { children: "Slide to cancel" })] })] }), vrec.locked
                ? _jsx("button", { type: "button", className: "vrec-hold vrec-send", onClick: onSend, "aria-label": "Send", children: I.send })
                : _jsx("span", { className: "vrec-hold", children: VNOTE_I }), !vrec.locked && _jsxs("span", { className: "rec-lock vrec-lock", children: [I.lock, CHEV_U] })] }), document.body);
}
/* the line while recording (Alex, 17 Oct: "can it really read the sound? and more minimal"): the microphone's real
   loudness, one thin bar every 80 ms sliding in from the right; silence is a row of dots */
function LiveWave({ stream }) {
    const ref = useRef(null);
    useEffect(() => {
        const cv = ref.current;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!cv || !stream || !AC)
            return undefined;
        const ac = new AC();
        const an = ac.createAnalyser();
        an.fftSize = 1024;
        ac.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const levels = [];
        let raf = 0;
        let last = 0;
        let peak = 0;
        const draw = (t) => {
            raf = requestAnimationFrame(draw);
            an.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
                const x = (buf[i] - 128) / 128;
                sum += x * x;
            }
            peak = Math.max(peak, Math.sqrt(sum / buf.length));
            if (t - last < 80)
                return;
            last = t;
            levels.push(Math.min(1, Math.sqrt(peak) * 1.7));
            peak = 0;
            const dpr = window.devicePixelRatio || 1;
            const w = cv.clientWidth;
            const h = cv.clientHeight;
            if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
                cv.width = Math.round(w * dpr);
                cv.height = Math.round(h * dpr);
            }
            const g = cv.getContext('2d');
            g.setTransform(dpr, 0, 0, dpr, 0, 0);
            g.clearRect(0, 0, w, h);
            g.fillStyle = getComputedStyle(cv).color;
            const step = 5;
            while (levels.length > Math.floor(w / step))
                levels.shift();
            levels.forEach((l, i) => {
                const bh = Math.max(2, Math.round(l * h));
                const x = w - (levels.length - i) * step;
                g.beginPath();
                g.roundRect ? g.roundRect(x, (h - bh) / 2, 2, bh, 1) : g.rect(x, (h - bh) / 2, 2, bh);
                g.fill();
            });
        };
        raf = requestAnimationFrame(draw);
        return () => { cancelAnimationFrame(raf); ac.close().catch(() => { }); };
    }, [stream]);
    return _jsx("canvas", { ref: ref, className: "rec-wave", role: "img", "aria-label": "Recording\u2026" });
}
// the two signs of the chat's search (Alex, 15 Nov, from Telegram's): a calendar with a lens, a person with a lens
const FIND_DAY = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M11 20H7a3.5 3.5 0 0 1-3.5-3.5v-9A3.5 3.5 0 0 1 7 4h10a3.5 3.5 0 0 1 3.5 3.5V11M3.5 9.5h17M8 2.5v3M16 2.5v3" }), _jsx("circle", { cx: "16.5", cy: "16.5", r: "3.2" }), _jsx("path", { d: "M19 19l2 2" })] }), 22);
const FIND_WHO = svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "10", cy: "7.5", r: "3.8" }), _jsx("path", { d: "M3.5 20c0-3.6 2.9-6.5 6.5-6.5 1 0 1.9.2 2.7.6" }), _jsx("circle", { cx: "16.5", cy: "16.5", r: "3.2" }), _jsx("path", { d: "M19 19l2 2" })] }), 22);
/* a contact shared from the attach sheet (Alex, 15 Nov, as Telegram's): the picture, name and @username; a tap opens
   their card (Message, Call), which the app's window event roarme-card answers */
function SharedContact({ c, person }) {
    const name = person ? nameOf(person) : c.name;
    return (_jsxs("span", { className: "sc-card sc3", role: "button", tabIndex: 0, onClick: (e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: c.id } })); }, children: [_jsx(Avatar, { src: person?.avatar_url || c.avatar, name: name, size: 48 }), _jsxs("span", { className: "sc2-text", children: [_jsx("b", { children: name }), _jsxs("small", { children: ["@", person?.username || c.username] })] }), _jsx("i", { className: "sc3-go", children: I.right })] }));
}
/* Writing in full screen (Alex, 15 Nov, from Telegram's): the same words as the writing box, the whole screen to write
   them, X (back to the chat, the words kept), Undo and Redo on top; at the foot a glass bar: B, I, U, S around what is
   chosen, a list (each chosen line starts with "• "), the clip and Send. Enter is a new line here. */
// the box's helpers shared by full-screen writing: marks what was just typed, lists on chosen lines, Enter in a list
function markTypedText(prev, next, marks) {
    if (!marks.length || next.length <= prev.length)
        return null;
    let a = 0;
    while (a < prev.length && prev[a] === next[a])
        a++;
    let e = 0;
    while (e < prev.length - a && prev[prev.length - 1 - e] === next[next.length - 1 - e])
        e++;
    const b = next.length - e;
    if (b <= a)
        return null;
    let t = next, ra = a, rb = b;
    for (const k of marks) {
        const r = markName(t, ra, rb, k);
        t = r.text;
        ra = r.a;
        rb = r.b;
    }
    return { t, caret: rb };
}
const NUM_LINE = /^\d+\. /;
function listLines(text, s0, s1, kind) {
    const a = text.lastIndexOf('\n', s0 - 1) + 1;
    let b = text.indexOf('\n', s1);
    if (b < 0)
        b = text.length;
    const lines = text.slice(a, b).split('\n');
    const has = (l) => (kind === 'ul' ? l.startsWith('• ') : NUM_LINE.test(l));
    const on = lines.every(has);
    const bare = (l) => l.replace(/^• /, '').replace(NUM_LINE, '');
    const block = lines.map((l, i) => (on ? bare(l) : (kind === 'ul' ? `• ${bare(l)}` : `${i + 1}. ${bare(l)}`))).join('\n');
    return { next: text.slice(0, a) + block + text.slice(b), caret: a + block.length };
}
function listNewLine(text, p, end) {
    const a = text.lastIndexOf('\n', p - 1) + 1;
    const line = text.slice(a, p);
    const num = line.match(/^(\d+)\. /);
    if (!line.startsWith('• ') && !num)
        return null;
    if (line === '• ' || (num && line === num[0]))
        return { next: text.slice(0, a) + text.slice(p), caret: a };
    const lead = num ? `${+num[1] + 1}. ` : '• ';
    return { next: `${text.slice(0, p)}\n${lead}${text.slice(end)}`, caret: p + 1 + lead.length };
}
/* Writing in full screen (Alex, 15 Nov) wears the same Formatting Bar as the writing box (Alex, 29 Nov: "the same bar on
   this page too"): Undo · Redo | B · I · U · S | Bullets · Numbers, with + at its left and Send at its right. */
function BigWriter({ text, setText, onClose, onSend, onAttach, align = 'left', setAlign = () => { } }) {
    const ref = useRef(null);
    const past = useRef([text]);
    const at = useRef(0);
    const lastPush = useRef(0);
    const [, tick] = useState(0);
    const [marks, setMarks] = useState([]);
    const [sel, setSel] = useState(null);
    useEffect(() => { const el = ref.current; if (el) {
        el.focus();
        el.selectionStart = el.selectionEnd = el.value.length;
    } }, []);
    const put = (next, a, b, push = true) => {
        setText(next);
        if (push) {
            const now = Date.now();
            if (now - lastPush.current > 700 || at.current !== past.current.length - 1) {
                past.current = past.current.slice(0, at.current + 1);
                past.current.push(next);
                at.current++;
            }
            else
                past.current[at.current] = next;
            lastPush.current = now;
            tick((n) => n + 1);
        }
        if (a != null)
            wantSel.current = [a, b ?? a];
    };
    // the cursor goes where it should in the same paint as the new words, so a letter typed at once lands after it
    const wantSel = useRef(null);
    useLayoutEffect(() => { const w = wantSel.current, el = ref.current; if (!w || !el)
        return; wantSel.current = null; el.focus(); el.selectionStart = w[0]; el.selectionEnd = w[1]; }, [text]);
    const undo = () => { if (at.current > 0) {
        at.current--;
        lastPush.current = 0;
        setText(past.current[at.current]);
        tick((n) => n + 1);
    } };
    const redo = () => { if (at.current < past.current.length - 1) {
        at.current++;
        lastPush.current = 0;
        setText(past.current[at.current]);
        tick((n) => n + 1);
    } };
    const mark = (m) => {
        const el = ref.current;
        if (!el)
            return;
        const k = UNI_MARK[m];
        if (k && el.selectionStart === el.selectionEnd) {
            setMarks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l.filter((x) => !(k === 'b' && x === 'i') && !(k === 'i' && x === 'b')), k]));
            return;
        }
        const r = markSel(el, text, m);
        if (!r)
            return;
        lastPush.current = 0;
        put(r.next, r.caretA, r.caretB);
    };
    const list = (kind) => { const el = ref.current; if (!el)
        return; const r = listLines(text, el.selectionStart, el.selectionEnd, kind); lastPush.current = 0; put(r.next, r.caret); };
    // a quote: "▎ " at the start of the chosen lines, plain letters that read as a quote everywhere (again takes it off)
    const quoteIt = () => {
        const el = ref.current;
        if (!el)
            return;
        const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1;
        let b = text.indexOf('\n', el.selectionEnd);
        if (b < 0)
            b = text.length;
        const lines = text.slice(a, b).split('\n');
        const on = lines.every((l) => l.startsWith('▎ '));
        const block = lines.map((l) => (on ? l.replace(/^▎ /, '') : l.startsWith('▎ ') ? l : `▎ ${l}`)).join('\n');
        lastPush.current = 0;
        put(text.slice(0, a) + block + text.slice(b), a + block.length);
    };
    const onKey = (e) => {
        if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey)
            return;
        const el = e.currentTarget;
        const r = listNewLine(text, el.selectionStart, el.selectionEnd);
        if (!r)
            return;
        e.preventDefault();
        put(r.next, r.caret);
    };
    const composing = useRef(null); // the text as it was when a keyboard composition (Greek accents) began
    const typed = (el, v) => {
        const r = composing.current != null ? null : markTypedText(text, v, marks);
        if (r)
            put(r.t, r.caret);
        else
            put(v);
    };
    const readSel = (el) => setSel(el.selectionEnd > el.selectionStart ? { a: el.selectionStart, b: el.selectionEnd } : null);
    const on = (m) => (sel ? selHas(text, sel.a, sel.b, m) : marks.includes(UNI_MARK[m]));
    return createPortal(_jsxs("div", { className: "bw", role: "dialog", "aria-label": "Write", children: [_jsx("div", { className: "bw-top", children: _jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", title: "Back to the chat", children: I.x }) }), _jsx("textarea", { ref: ref, className: "bw-text", style: { textAlign: align }, value: text, onChange: (e) => typed(e.target, e.target.value), onKeyDown: onKey, onSelect: (e) => readSel(e.currentTarget), onCompositionStart: () => { composing.current = text; }, onCompositionEnd: (e) => { const was = composing.current ?? ''; composing.current = null; const r = markTypedText(was, e.currentTarget.value, marks); if (r)
                    put(r.t, r.caret); }, placeholder: "Write a message\u2026" }), _jsxs("div", { className: "bw-foot", children: [_jsx("button", { type: "button", className: "round", onClick: onAttach, "aria-label": "Photo, video or file", title: "Photo, video or file", children: I.plus }), _jsxs("span", { className: "fmt-bar fmt-full bw-fmt two", role: "toolbar", "aria-label": "Format", onMouseDown: (e) => e.preventDefault(), children: [_jsxs("span", { className: "fmt-line", children: [_jsxs("span", { className: "fmt-g", style: { flex: '2 1 0' }, children: [_jsx("button", { type: "button", onClick: undo, disabled: at.current === 0, "aria-label": "Undo", title: "Undo", children: BW_UNDO }), _jsx("button", { type: "button", onClick: redo, disabled: at.current >= past.current.length - 1, "aria-label": "Redo", title: "Redo", children: BW_REDO })] }), _jsx("span", { className: "fmt-g", style: { flex: '4 1 0' }, children: FMT_MARKS.slice(0, 4).map(([m, label, face]) => _jsx("button", { type: "button", className: on(m) ? 'on' : '', onClick: () => mark(m), "aria-label": label, title: label, children: face }, m)) })] }), _jsxs("span", { className: "fmt-line", children: [_jsxs("span", { className: "fmt-g", style: { flex: '3 1 0' }, children: [_jsx("button", { type: "button", onClick: () => mark('||'), "aria-label": "Spoiler", title: "Spoiler", children: FMT_MARKS[5][2] }), _jsx("button", { type: "button", onClick: () => mark('`'), "aria-label": "Code", title: "Code", children: FMT_MARKS[4][2] }), _jsx("button", { type: "button", onClick: quoteIt, "aria-label": "Quote", title: "Quote", children: _jsx("span", { className: "fmt-q", children: "\u201C" }) })] }), _jsx("span", { className: "fmt-g", style: { flex: '3 1 0' }, children: [['left', 'Align Left', BW_AL], ['center', 'Centre', BW_AC], ['right', 'Align Right', BW_AR]].map(([k, label, ic]) => _jsx("button", { type: "button", className: align === k ? 'on' : '', onClick: () => setAlign(k), "aria-label": label, title: label, children: ic }, k)) }), _jsxs("span", { className: "fmt-g", style: { flex: '2 1 0' }, children: [_jsx("button", { type: "button", onClick: () => list('ul'), "aria-label": "Bullets", title: "Bullets", children: BW_LIST }), _jsx("button", { type: "button", onClick: () => list('ol'), "aria-label": "Numbers", title: "Numbers", children: BW_NUM })] })] })] }), _jsx("button", { type: "button", className: "round send ready", onClick: () => onSend({ align }), disabled: !text.trim(), "aria-label": "Send", children: I.send })] })] }), document.body);
}
const BW_UNDO = svg(_jsx("path", { d: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" }), 22);
const BW_NUM = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M10 6h10M10 12h10M10 18h10" }), _jsx("path", { d: "M4 5h1.5v4M4 9h3", strokeWidth: "1.4" }), _jsx("path", { d: "M4 14.5c.4-.6 2.6-.7 2.6.6 0 1-2.6 1.7-2.6 3h2.8", strokeWidth: "1.4" })] }), 22);
const BW_AL = svg(_jsx("path", { d: "M4 6h16M4 12h10M4 18h14" }), 22);
const BW_AC = svg(_jsx("path", { d: "M4 6h16M7 12h10M5 18h14" }), 22);
const BW_AR = svg(_jsx("path", { d: "M4 6h16M10 12h10M6 18h14" }), 22);
const BW_REDO = svg(_jsx("path", { d: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" }), 22);
const BW_LIST = svg(_jsx("path", { d: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" }), 22);
/* B, I, U and S in the writing box show at once, with no ** or _ to see (Alex, 26 Nov: "not the asterisks, just make it
   bold where you write"): the chosen letters become Unicode's bold / italic letters or take its combining lines, as names
   do (fancy.jsx), so the message is plain text that reads styled everywhere. Code and spoiler keep their marks. */
const UNI_MARK = { '**': 'b', _: 'i', __: 'u', '~~': 's' };
function markSel(el, text, mark) {
    const k = UNI_MARK[mark];
    if (!k)
        return toggleMark(el, text, mark);
    const a = el.selectionStart, b = el.selectionEnd;
    if (a === b)
        return null;
    const r = markName(text, a, b, k);
    return { next: r.text, caretA: r.a, caretB: r.b };
}
const selHas = (text, a, b, mark) => (UNI_MARK[mark] ? nameHas(text.slice(a, b), UNI_MARK[mark]) : hasMark(text, a, b, mark));
const FMT_MARKS = [
    ['**', 'Bold', _jsx("b", { children: "B" }, "b"), `${MOD}B`],
    ['_', 'Italic', _jsx("i", { children: "I" }, "i"), `${MOD}I`],
    ['__', 'Underline', _jsx("u", { children: "U" }, "u"), `${MOD}U`],
    ['~~', 'Strikethrough', _jsx("s", { children: "S" }, "s"), `${MOD}Shift+X`],
    ['`', 'Code', _jsx("span", { className: "fmt-mono", children: '</>' }, "c"), `${MOD}E`],
    ['||', 'Spoiler', _jsx("span", { className: "fmt-blur", children: "Aa" }, "p"), `${MOD}Shift+P`],
];
/* RoarTransfer: a big file kept 3 days, then gone; Download saves it under its own name, a video can play
   with the lights off */
const SMALL_MAX = 50e6;
const FAV_MAX = 5;
// sound files go into the chat (roar-files, kept) up to 500 MB; anything else past 50 MB goes through RoarTransfer
const AUDIO_MAX = 500 * 1024 * 1024;
const isBig = (f, viaTransfer) => viaTransfer || (f.size > SMALL_MAX && !(isAudioFile({ name: f.name, type: f.type }) && f.size <= AUDIO_MAX));
function TransferTile({ file, onCinema }) {
    // a fresher card (Alex, 17 Oct): no file name; the RoarTransfer mark big on top with the time left, the size as the
    // headline with the file's kind, a thin line that empties as the 3 days run out, then Download, link and Play
    const left = new Date(file?.expires || 0).getTime() - Date.now();
    const gone = left <= 0;
    const short = gone ? 'Expired' : left > 864e5 ? `${Math.ceil(left / 864e5)} days left` : left > 36e5 ? `${Math.ceil(left / 36e5)} h left` : 'Last hour';
    const share = gone ? 0 : Math.min(1, left / (TRANSFER_DAYS * 864e5));
    const type = file?.type || '';
    const isVid = /^video\//.test(type);
    const kind = isVid ? 'Video' : /^image\//.test(type) ? 'Image' : /^audio\//.test(type) ? 'Audio' : /pdf|word|document|text|sheet|presentation/.test(type) ? 'Document' : 'File';
    const ext = ((file?.name || '').match(/\.(\w{1,5})$/) || [])[1]?.toUpperCase();
    const [busy, setBusy] = useState(false);
    const get = async (e) => {
        e.stopPropagation();
        setBusy(true);
        const u = await fileLink(file, file?.name || 'file');
        setBusy(false);
        if (u) {
            const a = document.createElement('a');
            a.href = u;
            a.download = file?.name || '';
            a.rel = 'noopener';
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
    };
    const play = async (e) => { e.stopPropagation(); const u = await fileLink(file); if (u)
        onCinema({ kind: 'file', src: u, at: 0 }); };
    return (_jsxs("span", { className: `file transfer trx${gone ? ' gone' : left < 864e5 ? ' soon' : ''}`, onClick: (e) => e.stopPropagation(), children: [_jsx("span", { className: "trx-head", children: _jsx(TransferMark, {}) }), _jsxs("span", { className: "trx-hero", children: [_jsx("i", { className: "trx-type", children: isVid ? I.play : kind === 'Image' ? I.image : I.file }), _jsxs("span", { className: "trx-size", children: [_jsx("b", { children: fmtBytes(file?.size) }), _jsx("small", { children: ext ? `${ext} · ${kind}` : kind })] })] }), _jsxs("span", { className: "trx-timeline", children: [_jsx("span", { className: "trx-time", title: short, children: _jsx("i", { style: { width: `${share * 100}%` } }) }), _jsxs("span", { className: "trx-left", children: [I.timer, _jsx("span", { children: short })] })] }), !gone && (_jsxs("span", { className: "trx-acts", children: [_jsxs("button", { type: "button", className: "trx-get", disabled: busy, onClick: get, children: [I.download, _jsx("span", { children: busy ? 'Opening…' : 'Download' })] }), _jsx(CopyLink, { file: file, round: true }), isVid && onCinema && _jsx("button", { type: "button", className: "trx-round", onClick: play, title: "Play", "aria-label": "Play", children: I.play })] }))] }));
}
const GROW_ON = _jsx("svg", { viewBox: "0 0 24 24", width: "17", height: "17", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" }) });
const GROW_OFF = _jsx("svg", { viewBox: "0 0 24 24", width: "17", height: "17", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4" }) });
/* ---------- new chat, new group ---------- */
function PersonRow({ p, right, onClick }) {
    return (_jsxs("button", { type: "button", className: "person", onClick: onClick, children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 40, online: dotOf(p) }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), right] }));
}
function NewChat({ me, onClose, onOpen }) {
    const [q, setQ, hits] = usePeopleSearch(me.id);
    const [err, setErr] = useState('');
    const open = async (p) => {
        const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id });
        if (error)
            setErr(errText(error));
        else
            onOpen(data);
    };
    return (_jsxs(Modal, { title: "New chat", onClose: onClose, children: [_jsxs("label", { className: "search", children: [I.search, _jsx("input", { autoFocus: true, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Find people by @username or name" })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsxs("div", { className: "people", children: [q.trim().length >= 2 && !hits.length && _jsx("p", { className: "muted", children: "No one found." }), hits.map((p) => _jsx(PersonRow, { p: p, onClick: () => open(p) }, p.id))] })] }));
}
/* New Call (Alex, 14 Nov, from Telegram's): the search on top, the people in letter order under their letters, and the
   letters down the right side to jump to one; a call or a video call from each row */
const telLink = (v) => `tel:${String(v || '').replace(/[^\d+]/g, '')}`;
function NewCall({ me, people, toast, onClose, onCall, phoneBook = [] }) {
    const [q, setQ] = useState('');
    const box = useRef(null);
    // Telegram's New Call (Alex, 15 Nov): New Group Call (pick people, each gets the call in their chat with Join) and
    // Create Call Link (a link anyone signed in can open to join); both are calls of no group (supabase/group-calls.sql)
    const [mode, setMode] = useState(''); // '' | 'pick' | 'link'
    const [picked, setPicked] = useState([]);
    const [video, setVideo] = useState(true);
    const [link, setLink] = useState(null); // { id, url }
    const [busy, setBusy] = useState(false);
    const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#'; };
    const shown = q.trim() ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, q.trim())) : people;
    const groups = [];
    for (const p of shown) {
        const l = letterOf(p);
        const g = groups[groups.length - 1];
        if (g && g.l === l)
            g.list.push(p);
        else
            groups.push({ l, list: [p] });
    }
    // every number of every contact in the address book, for a call through the phone (the carrier)
    const phoneShown = phoneBook.flatMap((e) => (e.phones || []).map((ph) => ({ e, tel: ph.value, label: ph.label })))
        .filter((x) => !q.trim() || foldHas(`${entryName(x.e)} ${x.tel} ${x.e.company || ''}`, q.trim()))
        .sort((a, b) => entryName(a.e).localeCompare(entryName(b.e), 'el', { sensitivity: 'base' }));
    const toggle = (p) => setPicked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]));
    const makeLink = async () => {
        setBusy(true);
        const { data, error } = await supabase.rpc('roar_call_link_create', { v: true });
        setBusy(false);
        if (error || !data) {
            toast(/function|does not exist/i.test(error?.message || '') ? 'Call links need one more step on the server (supabase/group-calls.sql).' : errText(error));
            return;
        }
        setLink({ id: data.id, url: `${appUrl()}#call=${data.token}` });
        setMode('link');
    };
    const copyLink = async () => { try {
        await navigator.clipboard.writeText(link.url);
        toast('Link copied');
    }
    catch {
        toast('Copy did not work here');
    } };
    const shareLink = async () => { try {
        await navigator.share({ title: 'RoarMe call', url: link.url });
    }
    catch {
        copyLink();
    } };
    const callPicked = async () => {
        if (!picked.length)
            return;
        setBusy(true);
        const { data, error } = await supabase.rpc('roar_call_link_create', { v: video });
        if (error || !data) {
            setBusy(false);
            toast(/function|does not exist/i.test(error?.message || '') ? 'Group calls need one more step on the server (supabase/group-calls.sql).' : errText(error));
            return;
        }
        // each one gets the call in their chat with me, with Join (and a notification, as for any message)
        await Promise.all(picked.map(async (pid) => {
            const { data: rid } = await supabase.rpc('roar_open_direct', { other: pid });
            if (rid)
                await supabase.from('roar_messages').insert({ room_id: rid, user_id: me.id, kind: 'text', body: video ? 'Video call' : 'Call', file: { groupcall: { id: data.id, video, link: data.token } } });
        }));
        setBusy(false);
        onClose();
        joinCall(data.id, video, picked.length === 1 ? nameOf(people.find((p) => p.id === picked[0])) : `${picked.length + 1} people`);
    };
    return (_jsx(Modal, { title: mode === 'pick' ? 'New Group Call' : mode === 'link' ? 'Call Link' : 'New Call', onClose: onClose, children: mode === 'link' && link ? (_jsxs("div", { className: "nc-link", children: [_jsx("i", { className: "nc-link-ico", children: I.link }), _jsx("p", { children: "Anyone with this link can join the call. Send it in any chat or app." }), _jsx("button", { type: "button", className: "nc-link-url", onClick: copyLink, children: link.url.replace(/^https?:\/\//, '') }), _jsxs("div", { className: "nc-link-acts", children: [_jsxs("button", { type: "button", className: "btn", onClick: copyLink, children: [I.copy, _jsx("span", { children: "Copy" })] }), typeof navigator !== 'undefined' && navigator.share && _jsxs("button", { type: "button", className: "btn", onClick: shareLink, children: [I.forward, _jsx("span", { children: "Share" })] }), _jsxs("button", { type: "button", className: "btn btn-main", onClick: () => { onClose(); joinCall(link.id, true, 'Call'); }, children: [I.video, _jsx("span", { children: "Join Now" })] })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("label", { className: "search nc-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search" })] }), !mode && !q.trim() && (_jsxs("div", { className: "nc-starts", children: [_jsxs("button", { type: "button", className: "nc-start", onClick: () => setMode('pick'), children: [_jsx("i", { children: I.people }), _jsx("span", { children: "New Group Call" })] }), _jsxs("button", { type: "button", className: "nc-start", onClick: makeLink, disabled: busy, children: [_jsx("i", { children: I.link }), _jsx("span", { children: "Create Call Link" })] })] })), _jsx("div", { className: "nc-wrap", children: _jsxs("div", { className: "people nc-list", ref: box, children: [!shown.length && _jsx("p", { className: "muted", children: q.trim() ? 'No one by that name.' : 'No contacts yet.' }), groups.map((g) => (_jsxs("div", { className: "nc-group", children: [_jsx("div", { className: "nc-letter", "data-letter": g.l, children: g.l }), g.list.map((p) => (_jsxs("div", { className: `person call-row${mode === 'pick' && picked.includes(p.id) ? ' on' : ''}`, onClick: mode === 'pick' ? () => toggle(p) : undefined, children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 34, online: dotOf(p) }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), mode === 'pick'
                                                ? _jsx("i", { className: `nc-tick${picked.includes(p.id) ? ' on' : ''}`, children: picked.includes(p.id) && I.check })
                                                : _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "round", onClick: () => onCall(p, false), "aria-label": "Voice call", children: I.phone }), _jsx("button", { type: "button", className: "round", onClick: () => onCall(p, true), "aria-label": "Video call", children: I.video })] })] }, p.id)))] }, g.l))), mode !== 'pick' && phoneShown.length > 0 && (_jsxs("div", { className: "nc-group nc-phonebook", children: [_jsx("div", { className: "nc-letter", children: "Phone Calls" }), phoneShown.map(({ e, tel, label }) => (_jsxs("a", { className: "person call-row", href: telLink(tel), children: [_jsx(Avatar, { src: e.photo_url, name: entryName(e), size: 34 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: entryName(e) }), _jsx("small", { children: `${label} · ${tel}` })] }), _jsx("span", { className: "round nc-tel", "aria-label": "Phone call", children: I.phone })] }, `${e.id}${tel}`)))] }))] }) }), mode === 'pick' && (_jsxs("div", { className: "nc-pickbar", children: [_jsx("button", { type: "button", className: `round${video ? ' on' : ''}`, onClick: () => setVideo((v) => !v), "aria-label": video ? 'With video' : 'Voice only', title: video ? 'With video' : 'Voice only', children: video ? I.video : I.phone }), _jsx("button", { type: "button", className: "btn btn-main", disabled: !picked.length || busy, onClick: callPicked, children: busy ? '…' : picked.length ? `Call ${picked.length} ${picked.length === 1 ? 'person' : 'people'}` : 'Choose people' })] }))] })) }));
}
// New Group on one page (Alex, 29 Nov, from Telegram's two steps: "keep it all one page"; sample
// https://claude.ai/artifact/1yvgE7ngf2xUbhNmjToZJM): the head (back, New Group with how many are picked, Create), the
// picture and the name, Auto-Delete Messages and Temporary Group, the search with the picked as chips, and the people
// of my chats in letter order with a circle each and the letters down the right side
const NG_AUTO = [[null, 'Off'], [24, '1 day'], [168, '1 week'], [720, '1 month']];
function NewGroup({ me, start, people = [], onClose, onOpen }) {
    const [title, setTitle] = useState('');
    const marks = useNameMarks(title, setTitle);
    const [picked, setPicked] = useState(start ? [start] : []);
    const [q, setQ, hits] = usePeopleSearch(me.id);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [ends, setEnds] = useState(''); // a group deleted at a set date and time (Alex, 28 Nov)
    const [auto, setAuto] = useState(null); // Auto-Delete Messages, in hours
    // the group's picture, chosen before the group exists (Alex, 18 Nov): adjusted as any picture, put on once it is made
    const [pic, setPic] = useState(null);
    const [cropFile, setCropFile] = useState(null);
    const picRef = useRef(null);
    const box = useRef(null);
    const picUrl = useMemo(() => (pic ? URL.createObjectURL(pic) : ''), [pic]);
    useEffect(() => () => { if (picUrl)
        URL.revokeObjectURL(picUrl); }, [picUrl]);
    const isOn = (p) => picked.some((x) => x.id === p.id);
    const toggle = (p) => setPicked((list) => (list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [...list, p]));
    // the people of my chats, filtered by the search; from two letters the server's answers join them
    const t = q.trim();
    const mine = t ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, t)) : people;
    const more = t ? hits.filter((h) => !mine.some((p) => p.id === h.id)) : [];
    const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#'; };
    const groups = [];
    for (const p of mine) {
        const l = letterOf(p);
        const g = groups[groups.length - 1];
        if (g && g.l === l)
            g.list.push(p);
        else
            groups.push({ l, list: [p] });
    }
    if (more.length)
        groups.push({ l: 'On RoarMe', list: more, far: true });
    const jump = (l) => box.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const create = async () => {
        if (!title.trim()) {
            setErr('Give the group a name.');
            return;
        }
        if (ends && new Date(ends).getTime() < Date.now() + 5 * 6e4) {
            setErr('Pick an end at least 5 minutes from now.');
            return;
        }
        setBusy(true);
        const { data, error } = await supabase.rpc('roar_create_group', { group_title: title.trim(), people: picked.map((p) => p.id) });
        if (error) {
            setBusy(false);
            setErr(errText(error));
            return;
        }
        if (ends)
            await setGroupEnd(data, ends);
        if (auto)
            await supabase.rpc('roar_set_auto_delete', { r: data, hours: auto });
        if (pic) {
            // a picture that fails to go up does not hold the group back
            try {
                const path = `${me.id}/group-${data}-${Date.now()}.jpg`;
                const up = await supabase.storage.from('roar-avatars').upload(path, pic, { contentType: 'image/jpeg' });
                if (!up.error)
                    await supabase.rpc('roar_set_group_photo', { r: data, url: supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl });
            }
            catch { /* the group is made; the picture can be set from its profile */ }
        }
        setBusy(false);
        onOpen(data);
    };
    const row = (p) => (_jsxs("button", { type: "button", className: `ng2-p${isOn(p) ? ' on' : ''}`, onClick: () => toggle(p), children: [_jsx("span", { className: `tick${isOn(p) ? ' on' : ''}` }), _jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 40, online: dotOf(p) }), _jsxs("span", { className: "ng2-pt", children: [_jsx("b", { children: nameOf(p) }), _jsx("small", { children: statusOf(p) || lastSeenText(p) || (p.username ? `@${p.username}` : '') })] })] }, p.id));
    return (_jsxs(Modal, { title: "New Group", onClose: onClose, children: [_jsxs("div", { className: "ng ng2", children: [_jsxs("div", { className: "ng2-head", children: [_jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Back", children: I.left }), _jsxs("div", { className: "ng2-ttl", children: [_jsx("b", { children: "New Group" }), _jsxs("small", { children: [picked.length, " selected"] })] }), _jsx("button", { type: "button", className: `ng2-go${title.trim() ? ' ready' : ''}`, onClick: create, disabled: busy, children: busy ? '…' : 'Create' })] }), _jsxs("div", { className: "ng2-card ng-top", children: [_jsx("button", { type: "button", className: `ng-pic${pic ? ' has' : ''}`, onClick: () => picRef.current?.click(), "aria-label": pic ? 'Change the group photo' : 'Add a group photo', title: pic ? 'Change the group photo' : 'Add a group photo', children: pic ? _jsx("img", { src: picUrl, alt: "" }) : I.camera }), _jsx("input", { ref: picRef, type: "file", accept: "image/*", hidden: true, onChange: (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f)
                                    setCropFile(f); } }), _jsx("input", { ...marks.inputProps, className: "ng2-name", value: title, onChange: (e) => setTitle(e.target.value), placeholder: "Group Name", maxLength: 80, "aria-label": "Group name" })] }), marks.bar, _jsxs("div", { className: "ng2-card ng2-set", children: [_jsxs("div", { className: "ng2-row", children: [_jsx("span", { children: "Auto-Delete Messages" }), _jsxs("span", { className: "ng2-val", children: [NG_AUTO.find(([h]) => h === auto)?.[1] || 'Off', _jsx("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", children: _jsx("path", { d: "M8 9l4-4 4 4M8 15l4 4 4-4" }) })] }), _jsx("select", { value: auto ?? '', onChange: (e) => setAuto(e.target.value ? Number(e.target.value) : null), "aria-label": "Auto-Delete Messages", children: NG_AUTO.map(([h, l]) => _jsx("option", { value: h ?? '', children: l }, l)) })] }), _jsx(EndRow, { value: ends, onChange: setEnds })] }), _jsx("p", { className: "ng2-hint", children: "Auto-Delete removes messages for everyone after the time you pick." }), _jsxs("label", { className: "ng2-search", children: [picked.map((p) => _jsxs("button", { type: "button", className: "ng2-chip", onClick: (e) => { e.preventDefault(); toggle(p); }, children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 20 }), _jsx("span", { children: nameOf(p).split(' ')[0] })] }, p.id)), _jsx("input", { type: "search", name: "roar-add-people", autoComplete: "off", autoCorrect: "off", autoCapitalize: "off", spellCheck: false, "data-1p-ignore": "", "data-lpignore": "true", value: q, onChange: (e) => setQ(e.target.value), placeholder: "Who would you like to add?" })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsxs("div", { className: "ng2-wrap", children: [_jsxs("div", { className: "ng2-list", ref: box, children: [!groups.length && _jsx("p", { className: "muted ng2-none", children: t ? 'No one by that name.' : 'Search for people by name or @username.' }), groups.map((g) => (_jsxs("div", { className: "ng2-group", children: [_jsx("div", { className: "ng2-letter", "data-letter": g.l, children: g.l }), g.list.map(row)] }, g.l)))] }), !t && groups.length > 1 && _jsx("div", { className: "nc-index ng2-index", children: groups.map((g) => _jsx("button", { type: "button", onClick: () => jump(g.l), children: g.l }, g.l)) })] })] }), cropFile && _jsx(CropModal, { file: cropFile, title: "Group photo", onDone: (f) => { setCropFile(null); if (f)
                    setPic(f); }, onClose: () => setCropFile(null) })] }));
}
const BD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/* ---------- you: picture, name, username, about ---------- */
function Settings({ me, setMe, onClose, inline = false }) {
    const [name, setName] = useState(me.display_name);
    const [username, setUsername] = useState(me.username);
    const [bio, setBio] = useState(me.bio);
    // Birthday (Alex, 20 Nov): day and month, the year only if one wants (shown to nobody else), seen by My Contacts or Nobody
    const [bd, setBd] = useState(() => ({ d: me.birth_day || '', m: me.birth_month || '', y: me.birth_year || '', vis: me.birthday_vis || 'contacts' }));
    const [err, setErr] = useState('');
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(false);
    const picRef = useRef(null);
    const save = async (patch) => {
        setErr('');
        setSaved(false);
        const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id);
        if (error) {
            setErr(errText(error));
            return false;
        }
        const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).single();
        setMe(data);
        setSaved(true);
        return true;
    };
    const saveAll = async () => {
        if (!USERNAME_RE.test(username)) {
            setErr('Username: 3 to 24 characters, small letters, numbers and _.');
            return;
        }
        setBusy(true);
        const y = Number(bd.y) || null;
        if (y && (y < 1900 || y > new Date().getFullYear())) {
            setErr('Birthday: the year looks wrong.');
            setBusy(false);
            return;
        }
        const both = bd.d && bd.m;
        await save({ display_name: name.trim(), username, bio: bio.trim(), birth_day: both ? Number(bd.d) : null, birth_month: both ? Number(bd.m) : null, birth_year: both ? y : null, birthday_vis: bd.vis });
        setBusy(false);
    };
    const [cropFile, setCropFile] = useState(null); // a picture being adjusted before it is saved
    const pickPic = async (file) => {
        setCropFile(null);
        if (!file)
            return;
        const path = `${me.id}/avatar-${Date.now()}.jpg`;
        const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: file.type || 'image/jpeg' });
        if (up.error) {
            setErr(errText(up.error));
            return;
        }
        const { data } = supabase.storage.from('roar-avatars').getPublicUrl(path);
        save({ avatar_url: data.publicUrl });
    };
    const fields = (_jsxs(_Fragment, { children: [_jsxs("div", { className: "info-top", children: [_jsxs("button", { type: "button", className: "pic-pick", onClick: () => picRef.current?.click(), title: "Change your picture", children: [_jsx(Avatar, { src: me.avatar_url, name: nameOf(me), size: 96 }), _jsx("span", { children: "Change" })] }), _jsx("input", { ref: picRef, type: "file", accept: "image/*", hidden: true, onChange: (e) => { setCropFile(e.target.files?.[0] || null); e.target.value = ''; } }), cropFile && _jsx(CropModal, { file: cropFile, title: "Your photo", onDone: pickPic, onClose: () => setCropFile(null) }), me.avatar_url && _jsx("button", { type: "button", className: "link danger-link pic-remove", onClick: () => { if (window.confirm('Remove your profile photo?'))
                            save({ avatar_url: '' }); }, children: "Remove photo" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Name" }), _jsx("input", { className: "input", value: name, onChange: (e) => setName(e.target.value), placeholder: "Shown on your messages" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "Username" }), _jsxs("div", { className: "input-at", children: [_jsx("i", { children: "@" }), _jsx("input", { className: "input", value: username, onChange: (e) => setUsername(cleanUsername(e.target.value)) })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { children: "About" }), _jsx("textarea", { className: "input", rows: 3, value: bio, onChange: (e) => setBio(e.target.value), placeholder: "A line about you" })] }), _jsxs("div", { className: "field bday-field", children: [_jsx("span", { children: "Birthday" }), _jsxs("div", { className: "bday-in", children: [_jsxs("select", { className: "input", value: bd.d, onChange: (e) => setBd({ ...bd, d: e.target.value }), "aria-label": "Day", children: [_jsx("option", { value: "", children: "Day" }), Array.from({ length: 31 }, (_, i) => _jsx("option", { value: i + 1, children: i + 1 }, i))] }), _jsxs("select", { className: "input", value: bd.m, onChange: (e) => setBd({ ...bd, m: e.target.value }), "aria-label": "Month", children: [_jsx("option", { value: "", children: "Month" }), BD_MONTHS.map((n, i) => _jsx("option", { value: i + 1, children: n }, n))] }), _jsx("input", { className: "input", inputMode: "numeric", maxLength: 4, value: bd.y, onChange: (e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') }), placeholder: "Year", "aria-label": "Year (only you see it)" })] }), _jsxs("div", { className: "seg bday-vis", children: [_jsx("button", { type: "button", className: bd.vis === 'contacts' ? 'on' : '', onClick: () => setBd({ ...bd, vis: 'contacts' }), children: "My Contacts" }), _jsx("button", { type: "button", className: bd.vis === 'nobody' ? 'on' : '', onClick: () => setBd({ ...bd, vis: 'nobody' }), children: "Nobody" })] }), _jsx("small", { className: "bday-note", children: "Your contacts get a reminder on the day. The year is only for you." })] }), err && _jsx("p", { className: "auth-err", children: err })] }));
    const acts = _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-danger", onClick: () => supabase.auth.signOut(), children: "Sign out" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: saveAll, disabled: busy, children: busy ? '…' : saved ? 'Saved' : 'Save' })] });
    if (inline) {
        return (_jsxs("div", { className: "side-settings", children: [_jsx("h3", { children: "Your profile" }), fields, _jsx("div", { className: "side-settings-acts", children: acts })] }));
    }
    return _jsx(Modal, { title: "Your profile", onClose: onClose, foot: acts, children: fields });
}
/* Quote on a phone: the message opened in a window with its text selectable; Quote takes the words selected,
   or the whole message when nothing is selected */
function QuotePick({ text, who, onQuote, onClose }) {
    const box = useRef(null);
    const picked = () => {
        const s = window.getSelection();
        const t = s && !s.isCollapsed && box.current?.contains(s.anchorNode) ? s.toString().trim() : '';
        onQuote(t || text);
    };
    return (_jsxs(Modal, { title: "Quote", onClose: onClose, foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: onClose, children: "Cancel" }), _jsxs("button", { type: "button", className: "btn btn-main", onClick: picked, children: [I.qmark, _jsx("span", { children: "Quote" })] })] }), children: [_jsx("p", { className: "quote-hint", children: "Select the words to quote, or quote the whole message." }), _jsxs("div", { className: "quote-pick", ref: box, children: [_jsx("b", { children: who }), _jsx("div", { className: "quote-pick-text", children: text })] })] }));
}
/* Birthdays, version B (Alex, 20 Nov): a slim bar at the top of Messages on the day, "Today is X's birthday" with Wish.
   Only people whose birthday roar_people shows me (they keep it for My Contacts, supabase/birthdays-battery.sql).
   The X hides it until tomorrow (localStorage roarme-bday-seen). */
function BirthdayBar({ people, me, onWish }) {
    const today = new Date();
    const key = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
    const [seen, setSeen] = useLocal('roarme-bday-seen', '');
    const list = Object.values(people || {}).filter((p) => p && p.id !== me.id && p.birth_day === today.getDate() && p.birth_month === today.getMonth() + 1);
    if (!list.length || seen === key)
        return null;
    const first = list[0];
    return (_jsxs("div", { className: "bday-pill bd-in", children: [_jsx("span", { className: "bday-ico", "aria-hidden": "true", children: "\uD83C\uDF82" }), _jsxs("span", { className: "bday-t", children: ["Today is ", _jsx("b", { children: nameOf(first) }), list.length > 1 ? ` and ${list.length - 1} more` : '', list.length > 1 ? ' have birthdays' : '’s birthday'] }), _jsx("button", { type: "button", className: "bday-go", onClick: () => onWish(first), children: "Wish" }), _jsx("button", { type: "button", className: "bday-x", onClick: () => setSeen(key), "aria-label": "Hide until tomorrow", children: I.x })] }));
}
