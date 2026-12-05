import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { dropPics, errText, foldHas, nameOf, statusOf, supabase } from './lib.js';
import { Avatar, FOOT_I, I, Lens, Modal, Slide, NAME_COLORS, useTabSwipe, Wordmark, colorOf, revealFrom, svg } from './ui.js';
import { PRESENCE, PresenceDot, StatusSheet } from './status.js';
import { MAX_ACCOUNTS, accounts, addAccount, signOutHere, switchAccount } from './accounts.js';
import { RINGS, SENT, URGENT } from './sounds.js';
import { QrScan } from './qrLogin.js';
import { HALO_ACCENTS, DEFAULTS, folderTint, FONTS, REACTIONS, SOUNDS, TEXT_SIZES, applyMode, chime, inThemeLab, setPrefs, usePrefs } from './prefs.js';
import { WallTiles } from './extras.js';
import { ColorPick } from './themeEditor.js';
import { useWalls, wallLook } from './walls.js';
import { LegalDoc, legalTitle } from './legal.js';
import { checkCode, clearLock, getLock, lockNow, setLockAfter, setLockCode, bioAvailable, bioName, bioOn, bioOff } from './lock.js';
import { LANGS as UI_LANGS, lang, langName, locale } from './i18n.js';
import { Admin } from './admin.js';
import { WhatsNewPage } from './whatsnew.js';
import { ProjectsPage } from './hub.js';
import { MAIL_I, MailPage, MailPromo, MailWord, mailHere, resetMailPrefs } from './mail.js';
import { MyTransfers } from './transfer.js';
import { useNameMarks } from './fancy.js';
import { PhoneField, showPhone, smsErr, toE164, usePhoneAuth } from './phone.js';
import { badgeSupported, inApp, isIOS, isStandalone, onPhone, pushIsOn, pushOff, pushOn, pushSupported, pushTest, syncPushSound } from './push.js';
import { InstallGuide, appVersion, fetchLatest, startDownload, thisComputer, useAppUpdate } from './update.js';
/* Settings as in Telegram (Alex, 16 Oct): a list on the left, the chosen page on the right.
   Anything that needs the database is shown switched off with "Coming soon".
   Tidied on 19 Oct (Alex: "more beautiful, better organised"): the pages in groups, a Chats page for how
   messages are typed and read, every page opening with its icon and one line on what it holds. */
// id, title, colour, icon, the line under the icon at the top of the page, the group in the list
export const PAGES = [
    ['general', 'General', '#8e8e93', svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "3" }), _jsx("path", { d: "M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" })] }), 16), 'The app, what is turned on, the language and the shortcuts.', 1],
    // Features (Alex, 7 Nov: "you have to hunt for Tasks to turn it on"): the parts of RoarMe you can add or take away
    ['features', 'Features', '#ffd60a', svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "4", width: "7", height: "7", rx: "2" }), _jsx("rect", { x: "13", y: "4", width: "7", height: "7", rx: "2" }), _jsx("rect", { x: "4", y: "13", width: "7", height: "7", rx: "2" }), _jsx("path", { d: "M16.5 13.5v6M13.5 16.5h6" })] }), 16), 'Turn on the parts of RoarMe you use. Each one you turn on gets its place in the bar at the foot.', 1],
    ['chats', 'Chats', '#5e5ce6', svg(_jsx("path", { d: "M5 18.5V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8.5z" }), 16), 'Typing and reading, folders, auto-reply, data and storage.', 2],
    ['appearance', 'Appearance', '#40c8e0', svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M14.5 4.5l5 5L11 18l-5-5z" }), _jsx("path", { d: "M6 13c-2 0-3 1.5-3 3.5S2 20 2 20s3.5.5 5-1 1.5-3 0-4" })] }), 16), 'Theme, colours, text and wallpaper.', 1],
    ['notify', 'Notifications and Sounds', '#ff453a', svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" }), _jsx("path", { d: "M10 20a2 2 0 0 0 4 0" })] }), 16), 'What reaches you, and how it sounds.', 1],
    ['language', 'Language', '#bf5af2', svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" })] }), 16), 'The language of RoarMe and of translations.', 1],
    ['transfer', 'RoarTransfer', '#ff6b57', I.transfer, 'Everything you sent with RoarTransfer: where it went, how long it stays, who opened and downloaded it.', 3],
    ['folders', 'Chat Folders', '#a78bfa', I.folder, 'Create folders for different groups of chats and quickly switch between them.', 2],
    ['autoreply', 'Auto-Reply', '#64d2ff', svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M20 12a8 8 0 1 1-3-6.2" }), _jsx("path", { d: "M20 4v5h-5" }), _jsx("path", { d: "M8.5 12.5h7M8.5 9.5h4" })] }), 16), 'An answer that goes out by itself while you are busy.', 2],
    ['data', 'Data and Storage', '#30d158', svg(_jsxs(_Fragment, { children: [_jsx("ellipse", { cx: "12", cy: "6", rx: "7", ry: "3" }), _jsx("path", { d: "M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" })] }), 16), 'How photos are sent and what loads by itself.', 2],
    ['privacy', 'Privacy and Security', '#0a84ff', svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "5", y: "10", width: "14", height: "10", rx: "2" }), _jsx("path", { d: "M8 10V7a4 4 0 0 1 8 0v3" })] }), 16), 'Who sees what, your devices, and how your account stays safe.', 4],
    ['sessions', 'Devices', '#ff9f0a', svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "12", rx: "2" }), _jsx("path", { d: "M8 20h8" })] }), 16), 'Every device signed in to your account.', 4],
];
// the page a page is reached from, for Back and for the way it slides
const PARENT = { keys: 'general' }; // every other page is a door of its own in the menu (Alex, 30 Nov: "easy Settings, nothing hidden")
const parentOf = (id) => (id?.startsWith('folder:') ? 'folders' : PARENT[id] || '');
// pages that are no longer doors of their own in the menu: they open from inside General, Chats or Privacy and Security
const SUBS = {};
const TUCKED = ['transfer'];
// the menu in three boxes (Alex, 30 Nov, from the sample https://claude.ai/artifact/BLmyPid9g1iVDpZJfme1ct): what reaches
// you and who sees you; how chats look and work; the rest
const MENU = [['notify', 'privacy', 'sessions', 'data'], ['chats', 'folders', 'appearance', 'autoreply', 'language'], ['features', 'general']];
export const pageTitle = (id) => (id === 'folder:new' ? 'New Folder' : id?.startsWith('folder:') ? 'Edit Folder' : id === 'profile' ? 'My Profile' : id === 'keys' ? 'Keyboard Shortcuts' : id === 'admin' ? 'Admin' : id === 'news' ? "What's New" : id === 'hub' || id === 'projects' ? 'PROjects' : id === 'mail' ? 'RoarMail' : id === 'tasks' ? 'Tasks' : PAGES.find(([k]) => k === id)?.[1] || 'Settings');
// the top of a page: its icon in its colour and what it holds
// a settings page opens with its title alone (Alex, 12 Nov): the large sign and the line under it are gone
const Hero = () => null;
// plain colours offered on a computer besides the theme's own (hidden on a phone, end of styles.css)
const MORE_COLOURS = ['#e53935', '#d81b60', '#ff4f8b', '#8e24aa', '#5e35b1', '#3949ab', '#1e88e5', '#039be5', '#00acc1', '#00897b', '#43a047', '#7cb342', '#c0ca33', '#fdd835', '#ffb300', '#fb8c00', '#f4511e', '#6d4c41', '#757575', '#546e7a', '#ef9a9a', '#f48fb1', '#ce93d8', '#9fa8da', '#90caf9', '#80deea', '#a5d6a7', '#e6ee9c', '#ffe082', '#ffab91'];
const Switch = ({ on, set, children, hint }) => (_jsxs("label", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: [children, hint && _jsx("small", { children: hint })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: !!on, onChange: (e) => set(e.target.checked) }), _jsx("span", {})] })] }));
const Soon = ({ children, hint = 'Coming soon', arrow }) => (_jsxs("div", { className: "set-row is-off", children: [_jsxs("span", { className: "set-text", children: [children, _jsx("small", { children: hint })] }), arrow ? _jsx("i", { className: "set-chev", children: I.right }) : _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", disabled: true }), _jsx("span", {})] })] }));
const Check = ({ on, onClick, children }) => (_jsxs("button", { type: "button", className: "set-row set-pick", onClick: onClick, children: [_jsx("span", { className: "set-text", children: children }), on && _jsx("i", { className: "set-tick", children: I.check })] }));
const Nav = ({ onClick, children, value }) => (_jsxs("button", { type: "button", className: "set-row set-pick", onClick: onClick, children: [_jsx("span", { className: "set-text", children: children }), value && _jsx("small", { className: "set-val", children: value }), _jsx("i", { className: "set-chev", children: I.right })] }));
// the gold word on the Tasks door, beside PROJECTS and ROARMAIL
const TasksWord = () => _jsx("span", { className: "tab-gold", children: _jsx("b", { children: "TASKS" }) });
const Box = ({ title, note, children }) => (_jsxs("section", { className: "set-sec", children: [title && _jsx("h4", { children: title }), _jsx("div", { className: "set-box", children: children }), note && _jsx("p", { className: "set-note", children: note })] }));
/* Call Settings: which microphone, camera and speakers a call uses */
function CallDevices({ p }) {
    const [list, setList] = useState(null);
    const [asked, setAsked] = useState(false);
    const load = async () => {
        try {
            setList(await navigator.mediaDevices.enumerateDevices());
        }
        catch {
            setList([]);
        }
    };
    useEffect(() => { load(); }, []);
    const ask = async () => {
        try {
            const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            s.getTracks().forEach((t) => t.stop());
        }
        catch { /* said no */ }
        setAsked(true);
        load();
    };
    const of = (kind) => (list || []).filter((d) => d.kind === kind);
    const named = (list || []).some((d) => d.label);
    // a row like every other, the choice in small words and an arrow; the system's own list opens over it (Alex, 24 Nov:
    // the grey system boxes did not match)
    const pick = (kind, key, label) => {
        const devs = of(kind), n = devs.findIndex((d) => d.deviceId === p[key]);
        const now = n < 0 ? "The device's own choice" : devs[n].label || `${label} ${n + 1}`;
        return (_jsxs("label", { className: "set-row set-pick set-devpick", children: [_jsxs("span", { className: "set-text", children: [label, _jsx("small", { children: now })] }), _jsx("i", { className: "set-chev", children: I.right }), _jsxs("select", { value: p[key] || '', onChange: (e) => setPrefs({ [key]: e.target.value }), "aria-label": label, children: [_jsx("option", { value: "", children: "The device's own choice" }), devs.map((d, i) => _jsx("option", { value: d.deviceId, children: d.label || `${label} ${i + 1}` }, d.deviceId || i))] })] }));
    };
    return (_jsxs(Box, { title: "Call devices", note: "What voice and video calls use on this device.", children: [!named && _jsxs("button", { type: "button", className: "set-row set-pick", onClick: ask, children: [_jsxs("span", { className: "set-text", children: ["Show My Devices", _jsx("small", { children: asked ? 'Allow the microphone and camera to see their names' : 'RoarMe asks once for the microphone and camera' })] }), _jsx("i", { className: "set-chev", children: I.right })] }), pick('audioinput', 'micId', 'Microphone'), pick('videoinput', 'camId', 'Camera'), 'setSinkId' in HTMLMediaElement.prototype && pick('audiooutput', 'speakerId', 'Speakers')] }));
}
/* the Mac/Windows app's own settings, when RoarMe runs inside it (desktop/preload.js) */
function useDesktop() {
    const api = typeof window !== 'undefined' ? window.roarDesktop : null;
    const [s, setS] = useState({});
    useEffect(() => { if (api)
        api.getSettings().then(setS); }, [api]);
    return { on: !!api, s, set: async (k, v) => { if (api)
            setS(await api.setSetting(k, v)); } };
}
/* the list in the side panel */
export function SettingsMenu({ me, setMe, page, onPage, onMedia, onRoarMe, onInbox, inboxCount = 0 }) {
    const p = usePrefs();
    const [statusOpen, setStatusOpen] = useState(false);
    // the numbers beside a door: how many devices, how many folders of one's own (Alex, 30 Nov, the sample)
    const [devN, setDevN] = useState(null);
    useEffect(() => { supabase.rpc('roar_my_sessions').then(({ data }) => setDevN(data?.length || null)).catch(() => { }); }, []);
    const foldN = (() => { try {
        return (JSON.parse(localStorage.getItem('roarme-folders') || '[]') || []).length || null;
    }
    catch {
        return null;
    } })();
    const VAL = { sessions: devN, folders: foldN };
    const pres = PRESENCE.find(([k]) => k === (me.presence || 'online')) || PRESENCE[0];
    return (_jsxs("div", { className: "side-scroll set-menu stagger", children: [_jsxs("button", { type: "button", className: `set-me${page === 'profile' ? ' on' : ''}`, onClick: () => onPage('profile'), children: [_jsx(Avatar, { src: me.avatar_url, name: nameOf(me), size: 60 }), _jsxs("span", { className: "set-me-text", children: [_jsx("b", { children: nameOf(me) }), _jsxs("small", { children: ["@", me.username] }), me.bio && _jsx("small", { children: me.bio })] }), _jsx("i", { className: "set-chev", children: I.right })] }), setMe && (_jsx("div", { className: "set-box", children: _jsxs("button", { type: "button", className: "set-row set-pick set-nav st-open", onClick: () => setStatusOpen(true), children: [_jsx(PresenceDot, { k: pres[0] }), _jsxs("span", { className: "set-text", children: [pres[1], statusOf(me) && _jsx("small", { children: statusOf(me) })] }), _jsx("i", { className: "set-chev", children: I.right })] }) })), statusOpen && _jsx(StatusSheet, { me: me, setMe: setMe, onClose: () => setStatusOpen(false) }), _jsx(AccountsBox, { me: me }), onInbox && (_jsx("div", { className: "set-box", children: _jsxs("button", { type: "button", className: "set-row set-pick set-nav", onClick: onInbox, children: [_jsx("span", { className: "nav-ico", style: { '--c': '#d40000' }, children: I.chats }), _jsxs("span", { className: "set-text", children: ["Customer Service", _jsx("small", { children: "Messages and feedback to RoarMe \u00B7 you answer as RoarMe" })] }), inboxCount > 0 && _jsx("i", { className: "set-count", children: inboxCount }), _jsx("i", { className: "set-chev", children: I.right })] }) })), MENU.map((ids, g) => (_jsxs("div", { className: "set-box", children: [g === 2 && onMedia && _jsxs("button", { type: "button", className: "set-row set-pick set-nav", onClick: onMedia, children: [_jsx("span", { className: "nav-ico", style: { '--c': '#ff9f0a' }, children: I.media }), _jsx("span", { className: "set-text", children: "AllMedia" }), _jsx("i", { className: "set-chev", children: I.right })] }), ids.map((k) => PAGES.find((x) => x[0] === k)).filter(Boolean).map(([id, label, c, ico]) => (_jsxs("button", { type: "button", className: `set-row set-pick set-nav${page === id ? ' on' : ''}`, onClick: () => onPage(id), children: [_jsx("span", { className: "nav-ico", style: { '--c': c }, children: ico }), _jsxs("span", { className: "set-text", children: [label, SUBS[id] && _jsx("small", { children: SUBS[id] })] }), VAL[id] != null && _jsx("small", { className: "set-val", "data-raw": "", children: VAL[id] }), id === 'language' && _jsx("small", { className: "set-val", "data-raw": "", children: langName() }), id === 'features' && _jsxs("small", { className: "set-val", children: [[p.callsTab && 'Calls', false].filter(Boolean).flatMap((x, n) => (n ? [' · ', _jsx("span", { children: x }, x)] : [_jsx("span", { children: x }, x)])), !p.callsTab && _jsx("span", { children: "Off" })] }), _jsx("i", { className: "set-chev", children: I.right })] }, id)))] }, g))), (onRoarMe || inThemeLab(me)) && (_jsxs("div", { className: "set-box", children: [onRoarMe && _jsxs("button", { type: "button", className: "set-row set-pick set-nav set-roarme", onClick: onRoarMe, children: [_jsx("span", { className: "nav-ico", style: { '--c': '#d40000' }, children: I.chats }), _jsxs("span", { className: "set-text", children: ["RoarMe \u00B7 Feedback & Help", _jsx("small", { children: "Write to the RoarMe team" })] }), _jsx("i", { className: "set-chev", children: I.right })] }), inThemeLab(me) && _jsxs("button", { type: "button", className: `set-row set-pick set-nav${page === 'admin' ? ' on' : ''}`, onClick: () => onPage('admin'), children: [_jsx("span", { className: "nav-ico", style: { '--c': '#d40000' }, children: I.people }), _jsxs("span", { className: "set-text", children: ["Admin", _jsx("small", { children: "Only you see this" })] }), _jsx("i", { className: "set-chev", children: I.right })] })] })), _jsxs("div", { className: "set-box", children: [_jsxs("button", { type: "button", className: `set-row set-pick set-nav set-proj${page === 'projects' || page === 'hub' ? ' on' : ''}`, onClick: () => onPage('projects'), children: [_jsx("span", { className: "nav-ico set-proj-ico", children: FOOT_I.pro }), _jsxs("span", { className: "set-text", children: [_jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] }), _jsx("small", { children: "Production Hub" })] }), _jsx("i", { className: "set-chev", children: I.right })] }), inThemeLab(me) && _jsxs("button", { type: "button", className: `set-row set-pick set-nav set-proj${page === 'mail' ? ' on' : ''}`, onClick: () => onPage('mail'), children: [_jsx("span", { className: "nav-ico set-proj-ico", children: MAIL_I.mail }), _jsxs("span", { className: "set-text", children: [_jsx(MailWord, {}), _jsx("small", { children: mailHere() ? 'Your mail inside RoarMe' : 'Get the RoarMail app' })] }), _jsx("i", { className: "set-chev", children: I.right })] }), inThemeLab(me) && _jsxs("button", { type: "button", className: `set-row set-pick set-nav set-proj${page === 'tasks' ? ' on' : ''}`, onClick: () => onPage('tasks'), children: [_jsx("span", { className: "nav-ico set-proj-ico", children: FOOT_I.tasks }), _jsxs("span", { className: "set-text", children: [_jsx(TasksWord, {}), _jsx("small", { children: "To-dos, reminders and Remind Me" })] }), _jsx("i", { className: "set-chev", children: I.right })] })] }), _jsx("div", { className: "set-box", children: _jsxs("button", { type: "button", className: `set-row set-pick set-nav${page === 'news' ? ' on' : ''}`, onClick: () => onPage('news'), children: [_jsx("span", { className: "nav-ico", style: { '--c': '#3aa7e8' }, children: svg(_jsx(_Fragment, { children: _jsx("path", { d: "M12 3l2.2 4.8L19 9l-3.6 3.3.9 5L12 15l-4.3 2.3.9-5L5 9l4.8-1.2z" }) }), 16) }), _jsxs("span", { className: "set-text", children: ["What's New", _jsx("small", { children: "Every update, what it brought" })] }), _jsx("i", { className: "set-chev", children: I.right })] }) }), _jsx("div", { className: "set-box", children: _jsxs("button", { type: "button", className: "set-row set-pick set-nav danger", onClick: () => { if (window.confirm(accounts().length > 1 ? 'Sign out of this account? Your other accounts stay.' : 'Sign out of RoarMe on this device?'))
                        signOutHere(); }, children: [_jsx("span", { className: "nav-ico", style: { '--c': '#ff453a' }, children: svg(_jsx("path", { d: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" }), 16) }), _jsx("span", { className: "set-text", children: "Sign Out" })] }) }), _jsxs("p", { className: "set-version", children: [_jsx(Wordmark, { by: true }), _jsx("span", { children: `RoarMe ${appVersion() ? `${appVersion()} ` : ''}· ${!navigator.userAgent.includes('Electron') ? 'web' : /Windows/.test(navigator.userAgent) ? 'Windows app' : 'Mac app'}` })] })] }));
}
/* the page on the right */
export function SettingsPage({ page, chosen, onPage, onBack, onFolderDone, profile, folders, onFolders, onFolderMenu, folderKit, toast, me, setMe }) {
    const p = usePrefs();
    const title = pageTitle(page);
    // going in slides the page from the right, going back up from the left
    const lastPage = useRef(page);
    const goingBack = useMemo(() => parentOf(lastPage.current) === page, [page]); // kept while the page stays, so the slide is not started again
    useEffect(() => { lastPage.current = page; }, [page]);
    return (_jsxs("div", { className: `set-page${chosen ? ' chosen' : ''}`, children: [_jsxs("header", { className: "room-head set-head", children: [parentOf(page)
                        ? _jsx("button", { type: "button", className: "round", onClick: () => onPage(parentOf(page)), "aria-label": "Back", "data-back": "", children: svg(_jsx("path", { d: "M15 5l-7 7 7 7" })) })
                        : _jsx("button", { type: "button", className: "round back", onClick: onBack, "aria-label": "Back", "data-back": "", children: svg(_jsx("path", { d: "M15 5l-7 7 7 7" })) }), _jsx("strong", { children: page === 'projects' || page === 'hub' ? _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] }) : page === 'mail' ? _jsx(MailWord, {}) : page === 'tasks' ? _jsx(TasksWord, {}) : title }), page.startsWith('folder:') && _jsx("button", { type: "button", className: "round set-done", onClick: () => (onFolderDone ? onFolderDone() : onPage('folders')), "aria-label": "Done", title: "Done", children: svg(_jsx("path", { d: "M5 12.5l4.5 4.5L19 7.5" })) })] }), _jsxs("div", { className: `set-body stagger${goingBack ? ' back' : ''}`, children: [_jsx(Hero, { id: page }), page === 'profile' && profile, page === 'general' && _jsxs(_Fragment, { children: [_jsx(General, { p: p, onKeys: () => onPage('keys'), toast: toast }), _jsx(ResetAll, { toast: toast })] }), page === 'features' && _jsx(Features, { p: p, me: me }), page === 'chats' && _jsx(Chats, { p: p }), page === 'keys' && _jsx(Keys, { p: p }), page === 'news' && _jsx(WhatsNewPage, {}), (page === 'hub' || page === 'projects') && _jsx(ProjectsPage, { toast: toast, me: me }), page === 'tasks' && inThemeLab(me) && (_jsx(Box, { note: "Off: nothing of your tasks is lost. They come back when you turn it on. Remind Me in a message's menu is always there for you.", children: _jsx(Switch, { on: p.tasksTab, set: (v) => setPrefs({ tasksTab: v }), hint: "To-dos for you and others, reminders and a calendar, in the bar at the foot", children: "Tasks" }) })), page === 'mail' && inThemeLab(me) && (mailHere() ? _jsx(MailPage, {}) : _jsx(MailPromo, {})), page === 'notify' && _jsx(Notify, { p: p, toast: toast }), page === 'autoreply' && _jsx(AutoReply, { toast: toast }), page === 'privacy' && _jsx(Privacy, { me: me, setMe: setMe, toast: toast }), page === 'data' && _jsx(Data, { p: p, toast: toast }), page === 'sessions' && _jsx(Sessions, { me: me, setMe: setMe, toast: toast }), page === 'appearance' && _jsx(Appearance, { p: p, toast: toast, me: me, setMe: setMe }), page === 'language' && _jsx(Language, { p: p }), page === 'admin' && inThemeLab(me) && _jsx(Admin, {}), page === 'transfer' && _jsx(MyTransfers, { toast: toast }), page === 'folders' && _jsx(Folders, { p: p, folders: folders, onFolders: onFolders, onFolderMenu: onFolderMenu }), page.startsWith('folder:') && folderKit && (READY_FOLDERS[page.slice(7)]
                        ? _jsx(ReadyFolderEdit, { id: page.slice(7), p: p, onDone: () => onPage('folders'), toast: toast }, page)
                        : _jsx(FolderEdit, { id: page.slice(7), kit: folderKit, onDone: () => onPage('folders'), toast: toast }, page))] }, page)] }));
}
/* Check for Updates (Alex, 18 Oct). From 1.4.9 the app itself looks, downloads the new version in the background and
   offers Restart to update; an older app only learns that one is out and gets the download, one last time by hand */
function CheckUpdates({ onDownload }) {
    const desk = typeof window !== 'undefined' ? window.roarDesktop?.update : null;
    const [st, setSt] = useState({ status: 'idle', note: '' });
    useEffect(() => {
        if (!desk)
            return undefined;
        return desk.on((s) => {
            if (s.status === 'downloading')
                setSt({ status: 'busy', note: `Downloading RoarMe ${s.version}… ${s.progress || 0}%` });
            else if (s.status === 'ready')
                setSt({ status: 'ready', note: `RoarMe ${s.version} is ready`, version: s.version });
        });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const check = async () => {
        setSt({ status: 'busy', note: 'Checking…' });
        try {
            if (desk) {
                const s = await desk.check();
                if (s?.status === 'ready')
                    setSt({ status: 'ready', note: `RoarMe ${s.version} is ready`, version: s.version });
                else if (s?.status === 'downloading')
                    setSt({ status: 'busy', note: `Downloading RoarMe ${s.version}… ${s.progress || 0}%` });
                else if (s?.status === 'error')
                    setSt({ status: 'idle', note: `Could not check: ${s.error}` });
                else
                    setSt({ status: 'idle', note: 'You have the newest RoarMe' });
            }
            else {
                const r = await fetchLatest();
                setSt(r.newer ? { status: 'old', note: `RoarMe ${r.version} is out`, version: r.version } : { status: 'idle', note: 'You have the newest RoarMe' });
            }
        }
        catch (e) {
            setSt({ status: 'idle', note: `Could not check: ${e.message}` });
        }
    };
    return (_jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: ["Check for Updates", _jsx("small", { children: st.note || 'Looks for a new version now' })] }), st.status === 'ready' && desk
                ? _jsx("button", { type: "button", className: "btn btn-main btn-sm", onClick: () => { setSt({ ...st, status: 'busy', note: 'Restarting…' }); desk.install(); }, children: "Restart to update" })
                : st.status === 'old'
                    ? _jsx("button", { type: "button", className: "btn btn-main btn-sm", onClick: () => onDownload(thisComputer() || 'mac-arm'), children: "Download" })
                    : _jsx("button", { type: "button", className: "btn btn-sm", disabled: st.status === 'busy', onClick: check, children: st.status === 'busy' ? 'Checking…' : 'Check' })] }));
}
function General({ p, onKeys, toast }) {
    const desk = useDesktop();
    const upd = useAppUpdate();
    const [guide, setGuide] = useState('');
    const get = (kind) => { startDownload(kind); setGuide(kind); };
    return (_jsxs(_Fragment, { children: [guide && _jsx(InstallGuide, { kind: guide, update: desk.on, onClose: () => setGuide('') }), inApp() ? null : !desk.on && onPhone() ? (_jsx(Box, { title: "RoarMe app", note: isStandalone() ? '' : isIOS() ? 'In Safari: Share > Add to Home Screen, then open RoarMe from the Home Screen.' : 'In the browser menu: Add to Home Screen or Install app.', children: _jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: [isStandalone() ? 'On your Home Screen' : 'Add RoarMe to the Home Screen', _jsx("small", { children: isStandalone() ? 'RoarMe opens as an app of its own' : 'An app of its own, with notifications when it is closed' })] }), isStandalone() && _jsx("i", { className: "set-tick", children: I.check })] }) })) : (_jsx(Box, { title: "RoarMe app", note: desk.on ? 'For this computer.' : 'The app keeps RoarMe on for messages and calls with the window closed, and always runs the newest version.', children: desk.on ? (_jsxs(_Fragment, { children: [window.roarDesktop?.store ? (_jsx("div", { className: "set-row", children: _jsxs("span", { className: "set-text", children: ["Version ", upd.installed || '–', _jsx("small", { children: "Updates come from the App Store" })] }) })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: ["Version ", upd.installed || '–', _jsx("small", { children: upd.ready ? `RoarMe ${upd.latest} is out` : upd.latest ? 'Up to date' : 'The newest version is checked when RoarMe opens' })] }), upd.ready && _jsxs("button", { type: "button", className: "btn btn-main set-upd", onClick: () => get(thisComputer() || 'mac-arm'), children: [I.download, _jsx("span", { children: "Download" })] })] }), _jsx(CheckUpdates, { onDownload: get })] })), _jsx(Switch, { on: desk.s.openAtLogin, set: (v) => desk.set('openAtLogin', v), hint: "Starts quietly in the background", children: "Open When the Computer Starts" }), _jsx(Switch, { on: desk.s.keepRunning, set: (v) => desk.set('keepRunning', v), hint: "Closing the window keeps RoarMe on for messages and calls", children: "Keep Running When Closed" })] })) : (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "set-row set-pick", onClick: () => get('mac-arm'), children: [_jsxs("span", { className: "set-text", children: ["Download for Mac (Apple Silicon)", _jsx("small", { children: "M1, M2, M3, M4" })] }), _jsx("i", { className: "set-chev", children: I.download })] }), _jsxs("button", { type: "button", className: "set-row set-pick", onClick: () => get('mac-intel'), children: [_jsx("span", { className: "set-text", children: "Download for Mac (Intel)" }), _jsx("i", { className: "set-chev", children: I.download })] }), _jsxs("button", { type: "button", className: "set-row set-pick", onClick: () => get('win'), children: [_jsx("span", { className: "set-text", children: "Download for Windows" }), _jsx("i", { className: "set-chev", children: I.download })] })] })) })), !onPhone() && (_jsx(Box, { title: "Advanced", children: _jsx(Nav, { onClick: onKeys, value: "\u2318 /", children: "Keyboard Shortcuts" }) }))] }));
}
/* Features (Alex, 7 Nov): Calls and Tasks in one place, each switched on or off with what it does said plainly;
   on, it gets its button in the bar at the foot. Calls keeps the microphone, camera and speakers under it */
function Features({ p, me }) {
    return (_jsxs(_Fragment, { children: [_jsx(Box, { title: "Calls", note: "Voice and video calls, one to one. Off: the Calls tab leaves the bar at the foot; the call buttons in a chat stay.", children: _jsx(Switch, { on: p.callsTab, set: (v) => setPrefs({ callsTab: v }), hint: "Recent calls and Create New Call, in the bar at the foot", children: "Calls Tab" }) }), _jsx(CallDevices, { p: p })] }));
}
/* how messages are typed, sent and read (out of General, 19 Oct) */
function Chats({ p }) {
    const tap = onPhone() ? 'Double tap on a message' : 'Double click on a message';
    return (_jsxs(_Fragment, { children: [_jsx(Box, { title: "Saved Messages", children: _jsxs(Switch, { on: !!p.savedChat, set: (v) => setPrefs({ savedChat: v }), children: ["Show Saved Messages", _jsx("small", { children: "Your own chat, first in the list, for notes, links and anything you forward to yourself" })] }) }), _jsxs(Box, { title: "Typing", children: [onPhone() ? (_jsxs(_Fragment, { children: [_jsxs(Check, { on: !p.enterSendsPhone, onClick: () => setPrefs({ enterSendsPhone: false }), children: ["Send with the Send Button", _jsx("small", { children: "Enter for a new line" })] }), _jsxs(Check, { on: !!p.enterSendsPhone, onClick: () => setPrefs({ enterSendsPhone: true }), children: ["Send with Enter", _jsx("small", { children: "The send button works too" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs(Check, { on: p.enterSends, onClick: () => setPrefs({ enterSends: true }), children: ["Send with Enter", _jsx("small", { children: "Shift + Enter for a new line" })] }), _jsxs(Check, { on: !p.enterSends, onClick: () => setPrefs({ enterSends: false }), children: ["Send with \u2318 / Ctrl + Enter", _jsx("small", { children: "Enter for a new line" })] })] })), _jsx(Switch, { on: !!p.fmtBar, set: (v) => setPrefs({ fmtBar: v }), hint: "Undo, B, I, U, S and lists over the box as you start writing", children: "Formatting Bar" }), _jsx(Switch, { on: p.spell, set: (v) => setPrefs({ spell: v }), children: "Check Spelling While Typing" })] }), _jsx(Box, { title: tap, note: p.doubleTap === 'edit' ? "On someone else's message it replies." : null, children: [['react', 'Add Reaction'], ['reply', 'Reply to Message'], ['edit', 'Edit Message'], ['forward', 'Forward Message']].map(([k, l]) => _jsx(Check, { on: p.doubleTap === k, onClick: () => setPrefs({ doubleTap: k }), children: l }, k)) }), _jsx(Box, { title: "Quick reaction", note: `The reaction a ${onPhone() ? 'double tap' : 'double click'} adds.`, children: _jsx("div", { className: "set-row set-col", children: _jsx(Lens, { className: "seg seg-emoji", dep: p.quick, children: REACTIONS.map((e) => _jsx("button", { type: "button", className: p.quick === e ? 'on' : '', onClick: () => setPrefs({ quick: e }), children: e }, e)) }) }) }), _jsxs(Box, { title: "Messages", children: [_jsx(Switch, { on: p.bigEmoji, set: (v) => setPrefs({ bigEmoji: v }), hint: "A message of only emoji shows them big", children: "Large Emoji" }), _jsx(Switch, { on: p.faces, set: (v) => setPrefs({ faces: v }), hint: "Who wrote what, at a glance", children: "Faces Next to Messages in Groups" })] }), _jsxs(Box, { title: "Chat list", children: [_jsx(Switch, { on: p.listPreview, set: (v) => setPrefs({ listPreview: v }), hint: "The last message under each chat's name", children: "Show Last Message" }), _jsx(Switch, { on: p.peekBadge, set: (v) => setPrefs({ peekBadge: v }), hint: onPhone() ? 'Tap the unread count to read a chat without marking it as read' : 'Click the unread count to read a chat without marking it as read', children: "Preview Chats" })] })] }));
}
function Keys({ p }) {
    const rows = [['⌘K / Ctrl+K', 'Search chats'], ['⌘/ / Ctrl+/', 'Keyboard shortcuts'], ['Enter', p.enterSends ? 'Send' : 'New line'], [p.enterSends ? 'Shift+Enter' : '⌘ / Ctrl+Enter', p.enterSends ? 'New line' : 'Send'], ['↑ in an empty writing box', 'Edit your last message'], ['← →', 'Previous or next folder'], ['↑ ↓', 'Chat above or below in the list'], ['⌥ / Alt + arrows', 'The same while writing'], ['Esc', 'Cancel, close, leave the writing box'], ['Right click on a message', 'Message menu'], ['Right click on a chat', 'Chat menu'], ['Double click', { react: 'Quick reaction', reply: 'Reply', edit: 'Edit', forward: 'Forward' }[p.doubleTap]]];
    return _jsx(Box, { children: rows.map(([k, v]) => _jsxs("div", { className: "set-row keys", children: [_jsx("span", { className: "set-text", children: v }), _jsx("kbd", { children: k })] }, k)) });
}
/* notifications with RoarMe closed on a phone or in a browser (Web Push, src/push.js) */
function PushSwitch({ p, toast }) {
    const [on, setOn] = useState(null);
    const [busy, setBusy] = useState(false);
    const [testing, setTesting] = useState(false);
    useEffect(() => { pushIsOn().then(setOn).catch(() => setOn(false)); }, []);
    if (!pushSupported()) {
        return _jsx(Soon, { hint: isIOS() && !isStandalone() ? 'On iPhone: Share > Add to Home Screen, then open RoarMe from there' : 'This browser cannot get them', children: "Notifications With the App Closed" });
    }
    const set = async (v) => {
        if (busy)
            return;
        setBusy(true);
        try {
            if (v) {
                await pushOn(p.notifyPreview);
                toast('Notifications are on for this device');
            }
            else {
                await pushOff();
                toast('Notifications are off for this device');
            }
            setOn(v);
        }
        catch (e) {
            toast(e?.message || 'That did not work');
        }
        setBusy(false);
    };
    // a test from the server, 5 seconds later, so there is time to close RoarMe or lock the phone
    const test = async () => {
        setTesting(true);
        toast('Close RoarMe now: the test comes in 5 seconds');
        try {
            const res = await pushTest();
            toast(res.map((r) => `${r.device}: ${r.status >= 200 && r.status < 300 ? 'sent ✓' : `${r.status} ${r.said}`}`).join(' · ') || 'No device answered');
        }
        catch (e) {
            toast(e?.message || 'That did not work');
        }
        setTesting(false);
    };
    return (_jsxs(_Fragment, { children: [_jsx(Switch, { on: !!on, set: set, hint: busy ? 'One moment…' : 'New messages reach this device even when RoarMe is closed', children: "Notifications With the App Closed" }), on && (_jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: ["Test Notification", _jsx("small", { children: "Comes 5 seconds after you press, so you can close RoarMe first" })] }), _jsx("button", { type: "button", className: "btn btn-sm", disabled: testing, onClick: test, children: testing ? '…' : 'Send Test' })] }))] }));
}
const URGENT_ALL = [['roar', 'Classic Roar'], ...URGENT];
const SENT_ALL = [['', 'Off'], ...SENT];
const labelOf = (list, k) => (list.find(([x]) => x === k) || [])[1] || '';
// a kind of sound as a list, as the iPhone's Sounds: a tap plays it and picks it, the tick on the chosen one
const SOUND_KINDS = {
    msg: { title: 'Message Sound', key: 'soundKind', start: 'glass', list: () => SOUNDS, note: 'For new messages, here and in notifications. "iPhone" is the iPhone\'s own notification sound.' },
    urgent: { title: 'Mentions and Urgent', key: 'urgentSound', start: 'roar', list: () => URGENT_ALL, note: 'When someone mentions you, or sends an Urgent message.' },
    sent: { title: 'Sound When Sending', key: 'sentSound', start: '', list: () => SENT_ALL, note: 'As your message goes.' },
    ring: { title: 'Ringtone', key: 'ringSound', start: 'classic', list: () => RINGS, note: 'When someone calls you while RoarMe is open. In the iPhone app, with the phone locked, your iPhone\'s own ringtone plays.' },
};
function SoundPick({ kind, p, onClose }) {
    const k = SOUND_KINDS[kind];
    const now = p[k.key] ?? k.start;
    return (_jsx(Modal, { title: k.title, onClose: onClose, children: _jsxs("div", { className: "ns", children: [_jsx("div", { className: "ns-box", children: k.list().map(([v, l]) => (_jsxs("button", { type: "button", className: "ns-row", onClick: () => { setPrefs({ [k.key]: v }); if (kind !== 'sent' && kind !== 'ring')
                            syncPushSound(); if (v)
                            chime(v); }, children: [_jsx("span", { children: l }), now === v && _jsx("i", { children: I.check })] }, v || 'off'))) }), _jsx("p", { className: "ns-note", children: k.note })] }) }));
}
function Notify({ p, toast }) {
    const [soundPick, setSoundPick] = useState(''); // msg | urgent | sent | ring: the list of that kind open
    const desk = useDesktop();
    const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'none' : Notification.permission);
    const ask = async () => { try {
        setPerm(await Notification.requestPermission());
    }
    catch { /* not here */ } };
    return (_jsxs(_Fragment, { children: [_jsxs(Box, { title: "Message notifications", children: [_jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: [onPhone() ? 'Notifications' : 'Desktop Notifications', _jsx("small", { children: perm === 'granted' ? 'On for this browser' : perm === 'denied' ? 'Blocked. Allow them in the browser settings for this site.' : perm === 'none' ? 'This browser has no notifications' : 'Allow RoarMe to show new messages' })] }), perm === 'default' && _jsx("button", { type: "button", className: "btn btn-main btn-sm", onClick: ask, children: "Allow" }), perm === 'granted' && _jsx("i", { className: "set-tick", children: I.check })] }), _jsx(Switch, { on: p.notifyPreview, set: (v) => setPrefs({ notifyPreview: v }), hint: "Off: only the name, never the text", children: "Message Preview" }), desk.on
                        ? _jsx(Switch, { on: desk.s.keepRunning, set: (v) => desk.set('keepRunning', v), hint: "Closing the window keeps RoarMe on, so messages and calls still reach you", children: "Notifications With the App Closed" })
                        : _jsx(PushSwitch, { p: p, toast: toast })] }), _jsxs(Box, { title: "Sounds", children: [_jsx(Switch, { on: p.sound, set: (v) => { setPrefs({ sound: v }); syncPushSound(); if (v)
                            chime(); }, hint: "While RoarMe is open", children: "Sound When a Message Arrives" }), p.sound && _jsx(Nav, { value: labelOf(SOUNDS, p.soundKind || 'glass'), onClick: () => setSoundPick('msg'), children: "Message Sound" }), p.sound && _jsx(Nav, { value: labelOf(URGENT_ALL, p.urgentSound || 'roar'), onClick: () => setSoundPick('urgent'), children: "Mentions and Urgent" }), _jsx(Nav, { value: labelOf(SENT_ALL, p.sentSound || ''), onClick: () => setSoundPick('sent'), children: "Sound When Sending" }), _jsx(Nav, { value: labelOf(RINGS, p.ringSound || 'classic'), onClick: () => setSoundPick('ring'), children: "Ringtone" })] }), soundPick && _jsx(SoundPick, { kind: soundPick, p: p, onClose: () => setSoundPick('') }), _jsx(Box, { title: "Email", children: _jsx(EmailReminders, {}) }), _jsx(Box, { title: "App icon", children: desk.on || badgeSupported() || inApp()
                    ? _jsx(Switch, { on: p.badge !== false, set: (v) => { setPrefs({ badge: v }); syncPushSound(); }, hint: desk.on || inApp() ? '' : 'On the Home Screen icon', children: "Unread Count on the App Icon" })
                    : _jsx(Soon, { hint: isIOS() && !isStandalone() ? 'Add RoarMe to the Home Screen first' : 'Not in this browser', children: "Unread Count on the App Icon" }) })] }));
}
/* Auto-reply (Alex, 18 Oct; supabase/autoreply.sql): someone who writes to you one to one gets your text back by
   itself, once per chat every 12 hours, while it is on (until a time, if one is set) */
const pad2 = (n) => String(n).padStart(2, '0');
const localIn = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
function AutoReply({ toast }) {
    const [row, setRow] = useState(null); // null loading · false not available · the saved settings
    const [body, setBody] = useState('');
    const load = async () => {
        const { data, error } = await supabase.from('roar_autoreply').select('enabled, body, away_only, until').maybeSingle();
        if (error) {
            setRow(false);
            return;
        }
        const r = data || { enabled: false, body: '', away_only: false, until: null };
        setRow(r);
        setBody(r.body);
    };
    useEffect(() => { load(); }, []);
    const save = async (patch, done) => {
        const next = { ...row, ...patch };
        setRow(next);
        const { data: { user } } = await supabase.auth.getUser();
        const { error } = await supabase.from('roar_autoreply').upsert({ user_id: user.id, ...next, updated_at: new Date().toISOString() });
        if (error) {
            toast(errText(error));
            load();
        }
        else if (done)
            toast(done);
    };
    if (row === null)
        return _jsx("p", { className: "muted pf-empty", children: "Loading\u2026" });
    if (row === false)
        return _jsx(Box, { children: _jsx(Soon, { hint: "Not available right now", children: "Auto-Reply" }) });
    const over = row.until && new Date(row.until) < new Date();
    const on = row.enabled && !over;
    return (_jsxs(_Fragment, { children: [_jsxs(Box, { note: "Someone who writes to you in a one-to-one chat gets this back by itself, once per chat every 12 hours. Groups never get it.", children: [_jsx(Switch, { on: on, set: (v) => { if (v && !body.trim()) {
                            toast('Write the reply first');
                            return;
                        } save({ enabled: v, body: body.trim(), ...(v && over ? { until: null } : {}) }, v ? 'Auto-reply is on' : 'Auto-reply is off'); }, hint: on ? 'On' : over ? 'Ended by itself' : 'Off', children: "Auto-Reply" }), _jsxs("div", { className: "set-row set-col", children: [_jsx("span", { className: "set-text", children: "Message" }), _jsx("textarea", { className: "set-area", rows: 3, maxLength: 2000, value: body, onChange: (e) => setBody(e.target.value), placeholder: "I am on set today. I will get back to you after 20:00." }), body.trim() !== (row.body || '') && _jsx("button", { type: "button", className: "btn btn-main btn-sm set-save", onClick: () => save({ body: body.trim(), ...(body.trim() ? {} : { enabled: false }) }, 'Saved'), children: "Save" })] })] }), _jsxs(Box, { children: [_jsx(Switch, { on: row.away_only, set: (v) => save({ away_only: v }), hint: "Only while RoarMe has not been open on any of your devices for 10 minutes", children: "Only When I'm Away" }), _jsx(Switch, { on: !!row.until, set: (v) => save({ until: v ? new Date(Date.now() + 864e5).toISOString() : null }), hint: "It turns itself off at that time", children: "Turn Off By Itself" }), row.until && (_jsxs("div", { className: "set-row", children: [_jsx("span", { className: "set-text", children: "Until" }), _jsx("input", { className: "set-when", type: "datetime-local", value: localIn(new Date(row.until)), onChange: (e) => { const d = new Date(e.target.value); if (!Number.isNaN(d.getTime()))
                                    save({ until: d.toISOString() }); } })] }))] })] }));
}
/* Email reminders (Alex, 18 Oct; supabase/email.sql): from noreply@themadlions.com when there are new messages and
   one has been away, at most one every 3 hours, never the text. On unless turned off here or from the email's own link */
function EmailReminders() {
    const [on, setOn] = useState(null);
    useEffect(() => {
        supabase.from('roar_email_prefs').select('enabled').maybeSingle().then(({ data, error }) => setOn(error ? null : data ? data.enabled : true));
    }, []);
    const set = async (v) => {
        setOn(v);
        const { data: { user } } = await supabase.auth.getUser();
        const { data, error } = await supabase.from('roar_email_prefs').update({ enabled: v }).eq('user_id', user.id).select('user_id');
        const e2 = !error && !data?.length ? (await supabase.from('roar_email_prefs').insert({ user_id: user.id, enabled: v })).error : error;
        if (e2)
            setOn(!v);
    };
    if (on === null)
        return _jsx(Soon, { hint: "Not available right now", children: "Email Me About Unread Messages" });
    return _jsx(Switch, { on: on, set: set, hint: "When you have been away, at most one every 3 hours. Never the text of a message", children: "Email Me About Unread Messages" });
}
/* Two-Step Verification: an authenticator app (Google Authenticator, 1Password, Authy…) gives a code after the password */
function TwoStep({ toast }) {
    const [state, setState] = useState(null); // null loading · { on, factorId } · { setup: { id, qr, secret } }
    const [code, setCode] = useState('');
    const [err, setErr] = useState('');
    const load = async () => {
        const { data } = await supabase.auth.mfa.listFactors();
        const f = (data?.totp || []).find((x) => x.status === 'verified');
        setState(f ? { on: true, factorId: f.id } : { on: false });
    };
    useEffect(() => { load(); }, []);
    const start = async () => {
        setErr('');
        // leftovers from a setup that was not finished
        const { data: all } = await supabase.auth.mfa.listFactors();
        for (const f of (all?.all || []).filter((x) => x.status !== 'verified'))
            await supabase.auth.mfa.unenroll({ factorId: f.id });
        const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `RoarMe ${new Date().toISOString().slice(0, 16)}` });
        if (error) {
            setErr(errText(error));
            return;
        }
        setState({ setup: { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret } });
    };
    const confirm = async () => {
        setErr('');
        const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: state.setup.id, code: code.trim() });
        if (error) {
            setErr(errText(error));
            return;
        }
        setCode('');
        toast('Two-step verification is on');
        load();
    };
    const turnOff = async () => {
        if (!window.confirm('Turn off two-step verification? Signing in will need only your password.'))
            return;
        const { error } = await supabase.auth.mfa.unenroll({ factorId: state.factorId });
        if (error) {
            toast(errText(error));
            return;
        }
        await supabase.auth.refreshSession();
        toast('Two-step verification is off');
        load();
    };
    return (_jsxs(Box, { title: "Two-step verification", note: "After your password, RoarMe also asks for a 6-digit code from an authenticator app on your phone.", children: [state === null && _jsx("div", { className: "set-row", children: _jsx("span", { className: "set-text muted", children: "Loading\u2026" }) }), state?.on === true && (_jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: ["Two-Step Verification", _jsx("small", { children: "On \u00B7 an authenticator app is linked" })] }), _jsx("button", { type: "button", className: "btn btn-sm btn-danger", onClick: turnOff, children: "Turn off" })] })), state?.on === false && _jsx(Nav, { onClick: start, value: "Off", children: "Two-Step Verification" }), state?.setup && (_jsxs("div", { className: "set-row set-col mfa-setup", children: [_jsxs("span", { className: "set-text", children: ["1. Scan this with your authenticator app", _jsx("small", { children: "Or type the key by hand" })] }), _jsx("img", { className: "mfa-qr", src: state.setup.qr, alt: "QR code for your authenticator app" }), _jsx("code", { className: "mfa-secret", children: state.setup.secret }), _jsx("span", { className: "set-text", children: "2. Type the 6-digit code it shows" }), _jsx("input", { className: "input mfa-code", inputMode: "numeric", autoComplete: "one-time-code", value: code, onChange: (e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6)), placeholder: "123456" }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => { setState({ on: false }); setCode(''); }, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: code.length !== 6, onClick: confirm, children: "Turn on" })] })] })), err && _jsx("div", { className: "set-row", children: _jsx("p", { className: "auth-err", children: err }) })] }));
}
/* Passcode Lock: a code on this device; RoarMe locks itself after a while away */
function Passcode({ toast }) {
    const [lock, setL] = useState(getLock);
    const [form, setForm] = useState(null); // null · { a, b, old }
    const [canBio, setCanBio] = useState(false);
    useEffect(() => { bioAvailable().then(setCanBio); }, []);
    useEffect(() => {
        const on = () => setL(getLock());
        window.addEventListener('roarme-lock', on);
        return () => window.removeEventListener('roarme-lock', on);
    }, []);
    const save = async () => {
        if (!/^\d{4,8}$/.test(form.a)) {
            toast('4 to 8 digits');
            return;
        }
        if (form.a !== form.b) {
            toast('The two codes do not match');
            return;
        }
        if (lock && !(await checkCode(form.old))) {
            toast('The current passcode is not right');
            return;
        }
        await setLockCode(form.a, lock?.after || 5);
        setForm(null);
        toast(lock ? 'Passcode changed' : 'Passcode on');
    };
    // Turn Passcode Off asks for the code in a field of its own (Alex, 20 Nov: it did nothing in the Mac app, where
    // window.prompt never opens)
    const [offCode, setOffCode] = useState(null);
    const off = async () => {
        if (!(await checkCode(offCode || ''))) {
            toast('The passcode is not right');
            return;
        }
        setOffCode(null);
        clearLock();
        toast('Passcode off');
    };
    return (_jsxs(Box, { title: "Passcode lock", note: "Kept on this device only. If you forget it, sign out and in again.", children: [!form && !lock && _jsx(Nav, { onClick: () => setForm({ a: '', b: '', old: '' }), value: "Off", children: "Passcode Lock" }), !form && lock && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: ["Lock After", _jsx("small", { children: "Away from RoarMe, or not touching it, this long" })] }), _jsx(Lens, { className: "seg", dep: lock.after, children: [[1, '1 min'], [5, '5 min'], [60, '1 hour'], [300, '5 hours']].map(([v, t]) => _jsx("button", { type: "button", className: lock.after === v ? 'on' : '', onClick: () => setLockAfter(v), children: t }, v)) })] }), canBio && _jsxs("button", { type: "button", className: "set-row set-pick", onClick: async () => {
                            if (lock.bio) {
                                bioOff();
                                toast(`${bioName()} off`);
                            }
                            else {
                                try {
                                    if (await bioOn())
                                        toast(`${bioName()} on`);
                                }
                                catch {
                                    toast(`${bioName()} was not turned on`);
                                }
                            }
                        }, children: [_jsxs("span", { className: "set-text", children: ["Unlock with ", bioName(), _jsx("small", { children: "Instead of the code; the code still works" })] }), _jsx("span", { className: "set-val", children: lock.bio ? 'On' : 'Off' })] }), _jsx("button", { type: "button", className: "set-row set-pick", onClick: lockNow, children: _jsx("span", { className: "set-text", children: "Lock Now" }) }), _jsx("button", { type: "button", className: "set-row set-pick", onClick: () => setForm({ a: '', b: '', old: '' }), children: _jsx("span", { className: "set-text", children: "Change Passcode" }) }), offCode === null
                        ? _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: () => { setForm(null); setOffCode(''); }, children: _jsx("span", { className: "set-text", children: "Turn Passcode Off" }) })
                        : (_jsxs("div", { className: "set-row set-col", children: [_jsx("input", { className: "input", type: "password", inputMode: "numeric", autoFocus: true, value: offCode, onChange: (e) => setOffCode(e.target.value.replace(/\D/g, '').slice(0, 8)), placeholder: "Current passcode", onKeyDown: (e) => e.key === 'Enter' && off() }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setOffCode(null), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-danger", onClick: off, disabled: !offCode, children: "Turn Off" })] })] }))] })), form && (_jsxs("div", { className: "set-row set-col", children: [lock && _jsx("input", { className: "input", type: "password", inputMode: "numeric", value: form.old, onChange: (e) => setForm((f) => ({ ...f, old: e.target.value.replace(/\D/g, '') })), placeholder: "Current passcode" }), _jsx("input", { className: "input", type: "password", inputMode: "numeric", autoFocus: true, value: form.a, onChange: (e) => setForm((f) => ({ ...f, a: e.target.value.replace(/\D/g, '').slice(0, 8) })), placeholder: "New passcode, 4 to 8 digits" }), _jsx("input", { className: "input", type: "password", inputMode: "numeric", value: form.b, onChange: (e) => setForm((f) => ({ ...f, b: e.target.value.replace(/\D/g, '').slice(0, 8) })), placeholder: "Once more", onKeyDown: (e) => e.key === 'Enter' && save() }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setForm(null), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: save, children: "Save" })] })] }))] }));
}
/* my profile changed in the database, read back through roar_people */
export async function saveMe(me, setMe, patch) {
    const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id);
    if (error)
        return errText(error);
    const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).single();
    if (data)
        setMe(data);
    return '';
}
/* Your phone number (Alex, 14 Nov): add or change it with an SMS code, and whether people who have it in their
   contacts find you on RoarMe (supabase/contacts-find.sql). The number is shown while phone sign-in is on, or to whoever
   already has one; Let People Find Me always (by email too). */
function PhoneNumber({ toast }) {
    const phoneOn = usePhoneAuth();
    const [phone, setPhone] = useState(null); // null loading · '' none · the number
    const [findable, setFindable] = useState(true);
    const [edit, setEdit] = useState({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' });
    const load = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        setPhone(user?.phone_confirmed_at ? user.phone || '' : '');
        const { data, error } = await supabase.rpc('roar_findable');
        if (!error && typeof data === 'boolean')
            setFindable(data);
    };
    useEffect(() => { load(); }, []);
    if (phone === null)
        return null;
    const showNumber = phoneOn || !!phone;
    const up = (patch) => setEdit((s) => ({ ...s, ...patch }));
    const send = async () => {
        const p = toE164(edit.cc, edit.num);
        if (p.replace(/\D/g, '').length < 8) {
            up({ err: 'Type your mobile number.' });
            return;
        }
        up({ busy: true, err: '' });
        const { error } = await supabase.auth.updateUser({ phone: p });
        up(error ? { busy: false, err: smsErr(error) } : { busy: false, sent: p, code: '' });
    };
    const verify = async () => {
        up({ busy: true, err: '' });
        const { error } = await supabase.auth.verifyOtp({ phone: edit.sent, token: edit.code, type: 'phone_change' });
        if (error) {
            up({ busy: false, err: smsErr(error), code: '' });
            return;
        }
        setEdit({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' });
        toast('Phone number saved');
        load();
    };
    const setFind = async (v) => {
        setFindable(v);
        const { error } = await supabase.rpc('roar_set_findable', { on_: v });
        toast(error ? errText(error) : 'Saved');
    };
    const findSwitch = _jsx(Switch, { on: findable, set: setFind, hint: "People who have your email or number in their phone's contacts see you are on RoarMe", children: "Let People Find Me" });
    if (!showNumber)
        return _jsx(Box, { title: "Finding Friends", note: "Only a coded form of your email is kept for this; nobody sees the address itself.", children: findSwitch });
    return (_jsxs(Box, { title: "Phone Number", note: "Only a coded form of your email and number is kept for finding friends; nobody sees them.", children: [phone && !edit.open && _jsxs("div", { className: "set-row", children: [_jsxs("span", { className: "set-text", children: ["Your Number", _jsx("small", { "data-raw": "", children: showPhone(phone) })] }), _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => up({ open: true }), children: "Change" })] }), !phone && !edit.open && _jsx(Nav, { onClick: () => up({ open: true }), children: "Add Phone Number" }), edit.open && (_jsxs("div", { className: "set-row set-col", children: [!edit.sent
                        ? _jsxs(_Fragment, { children: [_jsxs("span", { className: "set-text", children: ["New number", _jsx("small", { children: "We send a 6-digit code by SMS" })] }), _jsx(PhoneField, { cc: edit.cc, setCc: (cc) => up({ cc }), num: edit.num, setNum: (num) => up({ num }), autoFocus: true })] })
                        : _jsxs(_Fragment, { children: [_jsxs("span", { className: "set-text", children: ["Code", _jsx("small", { "data-raw": "", children: showPhone(edit.sent) })] }), _jsx("input", { className: "input mfa-code", inputMode: "numeric", autoComplete: "one-time-code", autoFocus: true, value: edit.code, onChange: (e) => up({ code: e.target.value.replace(/\D/g, '').slice(0, 6) }), placeholder: "123456" })] }), edit.err && _jsx("p", { className: "auth-err", children: edit.err }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setEdit({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' }), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: edit.busy || (edit.sent && edit.code.length !== 6), onClick: edit.sent ? verify : send, children: edit.busy ? '…' : edit.sent ? 'Save' : 'Send the Code' })] })] })), findSwitch] }));
}
function Privacy({ me, setMe, toast }) {
    const [pw, setPw] = useState({ a: '', b: '', open: false, busy: false, err: '' });
    const priv = me.privacy || {};
    const setPriv = async (k, v) => {
        const e = await saveMe(me, setMe, { privacy: { ...priv, [k]: v } });
        toast(e || 'Saved');
    };
    const [blocks, setBlocks] = useState([]);
    const loadBlocks = async () => {
        const { data } = await supabase.from('roar_blocks').select('blocked');
        const ids = (data || []).map((b) => b.blocked);
        if (!ids.length) {
            setBlocks([]);
            return;
        }
        const { data: ppl } = await supabase.from('roar_people').select('id, username, display_name, avatar_url').in('id', ids);
        setBlocks(ppl || []);
    };
    useEffect(() => { loadBlocks(); }, []);
    const unblock = async (b) => {
        const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', b.id);
        if (error)
            toast(errText(error));
        else {
            toast(`${nameOf(b)} unblocked`);
            loadBlocks();
        }
    };
    const [gone, setGone] = useState({ open: false, typed: '', busy: false });
    const [legal, setLegal] = useState('');
    const deleteMe = async () => {
        setGone((g) => ({ ...g, busy: true }));
        const { error } = await supabase.rpc('roar_delete_me');
        if (error) {
            toast(errText(error));
            setGone((g) => ({ ...g, busy: false }));
            return;
        }
        await supabase.auth.signOut();
    };
    const save = async () => {
        if (pw.a.length < 8) {
            setPw((s) => ({ ...s, err: 'At least 8 characters.' }));
            return;
        }
        if (pw.a !== pw.b) {
            setPw((s) => ({ ...s, err: 'The two do not match.' }));
            return;
        }
        setPw((s) => ({ ...s, busy: true, err: '' }));
        const { error } = await supabase.auth.updateUser({ password: pw.a });
        if (error) {
            setPw((s) => ({ ...s, busy: false, err: errText(error) }));
            return;
        }
        setPw({ a: '', b: '', open: false, busy: false, err: '' });
        toast('Password changed');
    };
    return (_jsxs(_Fragment, { children: [_jsx(Box, { title: "Who can see and reach me", note: "My contacts: people you have a chat with.", children: [['last_seen', 'Last Seen and Online'], ['photo', 'Profile Photo'], ['groups', 'Who Can Add Me to Groups'], ['calls', 'Who Can Call Me'], ['battery', 'Share Battery', 'nobody']].map(([k, l, def = 'everybody']) => (_jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: [l, k === 'battery' && _jsx("small", { children: "Your battery level on your profile, updated while RoarMe is open" })] }), _jsx(Lens, { className: "seg", dep: priv[k] || def, children: [['everybody', 'Everybody'], ['contacts', 'My contacts'], ['nobody', 'Nobody']].map(([v, t]) => _jsx("button", { type: "button", className: (priv[k] || def) === v ? 'on' : '', onClick: () => setPriv(k, v), children: t }, v)) })] }, k))) }), _jsxs(Box, { title: "Blocked users", note: blocks.length ? 'They cannot message or call you, or add you to groups.' : 'To block someone, open their profile from your chat with them.', children: [blocks.map((b) => (_jsxs("div", { className: "set-row", children: [_jsx(Avatar, { src: b.avatar_url, name: nameOf(b), size: 36 }), _jsxs("span", { className: "set-text", children: [nameOf(b), _jsxs("small", { children: ["@", b.username] })] }), _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => unblock(b), children: "Unblock" })] }, b.id))), !blocks.length && _jsx("div", { className: "set-row", children: _jsx("span", { className: "set-text muted", children: "Nobody is blocked" }) })] }), _jsx(PhoneNumber, { toast: toast }), _jsx(Box, { title: "Password", children: !pw.open
                    ? _jsx(Nav, { onClick: () => setPw((s) => ({ ...s, open: true })), children: "Change Password" })
                    : (_jsxs("div", { className: "set-row set-col", children: [_jsx("span", { className: "set-text", children: "New password" }), _jsx("input", { className: "input", type: "password", autoFocus: true, value: pw.a, onChange: (e) => setPw((s) => ({ ...s, a: e.target.value })), placeholder: "At least 8 characters", autoComplete: "new-password" }), _jsx("input", { className: "input", type: "password", value: pw.b, onChange: (e) => setPw((s) => ({ ...s, b: e.target.value })), placeholder: "Once more", autoComplete: "new-password", onKeyDown: (e) => e.key === 'Enter' && save() }), pw.err && _jsx("p", { className: "auth-err", children: pw.err }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setPw({ a: '', b: '', open: false, busy: false, err: '' }), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: save, disabled: pw.busy, children: pw.busy ? '…' : 'Save' })] })] })) }), _jsx(TwoStep, { toast: toast }), _jsx(Passcode, { toast: toast }), _jsxs(Box, { title: "Legal", note: "No ads, no trackers, no selling of your data.", children: [_jsx(Nav, { onClick: () => setLegal('privacy'), children: legalTitle('privacy') }), _jsx(Nav, { onClick: () => setLegal('terms'), children: legalTitle('terms') })] }), legal && _jsx(Modal, { title: legalTitle(legal), onClose: () => setLegal(''), wide: true, children: _jsx(LegalDoc, { doc: legal }) }), _jsx(Box, { title: "Account", note: "Your profile, chats and pictures go for good. Messages you sent in groups stay, without your name.", children: !gone.open
                    ? _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: () => setGone({ open: true, typed: '', busy: false }), children: _jsx("span", { className: "set-text", children: "Delete My Account" }) })
                    : (_jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: ["Type your username to confirm", _jsxs("small", { children: ["@", me.username] })] }), _jsx("input", { className: "input", autoFocus: true, value: gone.typed, onChange: (e) => setGone((g) => ({ ...g, typed: e.target.value })), placeholder: me.username }), _jsxs("span", { className: "set-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: () => setGone({ open: false, typed: '', busy: false }), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-danger", disabled: gone.typed.replace(/^@/, '') !== me.username || gone.busy, onClick: deleteMe, children: gone.busy ? '…' : 'Delete for good' })] })] })) })] }));
}
// how much room RoarMe's saved data takes on this device, and a way to empty what can be fetched again
function Storage({ toast }) {
    const [use, setUse] = useState(null);
    const look = () => navigator.storage?.estimate?.().then((e) => setUse(e?.usage ?? null)).catch(() => setUse(null));
    useEffect(() => { look(); }, []);
    const clear = async () => {
        try {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
        }
        catch { /* no cache storage here */ }
        try {
            sessionStorage.clear();
        }
        catch { /* private window */ }
        await dropPics(); // the pictures kept on the device (lib.js picLink)
        await look();
        toast?.('Cache cleared');
    };
    const mb = use == null ? '' : use > 1e9 ? `${(use / 1e9).toFixed(1)} GB` : `${Math.max(0.1, use / 1e6).toFixed(1)} MB`;
    return (_jsxs(Box, { title: "Storage", note: "What RoarMe keeps on this device to open faster. Your chats and files stay safe on the server.", children: [_jsxs("div", { className: "set-row", children: [_jsx("span", { className: "set-text", children: "Storage Usage" }), _jsx("small", { className: "set-val", "data-raw": "", children: mb || '…' })] }), _jsx("button", { type: "button", className: "set-row set-pick", onClick: clear, children: _jsxs("span", { className: "set-text", children: ["Clear Cache", _jsx("small", { children: "Frees the room; things load again when you open them" })] }) })] }));
}
function Data({ p, toast }) {
    return (_jsxs(_Fragment, { children: [_jsx(Storage, { toast: toast }), _jsxs(Box, { title: "Sending", children: [_jsx(Switch, { on: p.compress, set: (v) => setPrefs({ compress: v }), hint: "Photos go smaller and faster. You can change it each time you send.", children: "Compress Photos" }), _jsx(Switch, { on: p.largePhotos, set: (v) => setPrefs({ largePhotos: v }), hint: "2560 px instead of 1600 px", children: "Send Large Photos" })] }), _jsxs(Box, { title: "Automatic media download", children: [_jsx(Switch, { on: p.dlPrivate !== false, set: (v) => setPrefs({ dlPrivate: v }), hint: "Off: a photo or video loads when you tap it", children: "In Private Chats" }), _jsx(Switch, { on: p.dlGroups !== false, set: (v) => setPrefs({ dlGroups: v }), hint: "Off: a photo or video loads when you tap it", children: "In Groups" })] }), _jsxs(Box, { title: "Auto-play media", children: [_jsx(Switch, { on: p.autoplayVideos, set: (v) => setPrefs({ autoplayVideos: v }), hint: "Silent, on a loop, as they come into view", children: "Videos" }), _jsx(Switch, { on: p.autoplayGifs !== false, set: (v) => setPrefs({ autoplayGifs: v }), hint: "Off: a GIF moves when you tap it", children: "GIFs" })] }), _jsxs(Box, { title: "Other", children: [_jsx(Switch, { on: p.pauseOnRec !== false, set: (v) => setPrefs({ pauseOnRec: v }), hint: "A song or a voice message that is playing stops while you record", children: "Pause Music While Recording" }), _jsx(Switch, { on: !!p.callLessData, set: (v) => setPrefs({ callLessData: v }), hint: "Video calls go out smaller (360p), for weak networks. From your next call", children: "Use Less Data for Calls" })] })] }));
}
const DEV_PHONE = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "7", y: "2.5", width: "10", height: "19", rx: "2.5" }), _jsx("path", { d: "M11 18.5h2" })] }), 18);
const DEV_MAC = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "12", rx: "2" }), _jsx("path", { d: "M8 20h8" })] }), 18);
const DEV_WEB = svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" })] }), 18);
const DEV_QR = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "3", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "14", y: "3", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "3", y: "14", width: "7", height: "7", rx: "1.5" }), _jsx("path", { d: "M14 14h3v3M21 14v7h-4" })] }), 22);
// a computer with RoarMe open on it, drawn in the app's own colours
const DEV_LAPTOP = (_jsxs("svg", { className: "dev-laptop", viewBox: "0 0 170 110", "aria-hidden": "true", children: [_jsx("rect", { x: "25", y: "6", width: "120", height: "78", rx: "7", fill: "#2b2b30" }), _jsx("rect", { x: "31", y: "12", width: "108", height: "66", rx: "3", fill: "#dff1fd" }), _jsx("rect", { x: "31", y: "12", width: "32", height: "66", fill: "#fff" }), _jsx("circle", { cx: "38", cy: "22", r: "3", fill: "#3aa7e8" }), _jsx("circle", { cx: "38", cy: "32", r: "3", fill: "#f0a35c" }), _jsx("circle", { cx: "38", cy: "42", r: "3", fill: "#7b4dff" }), _jsx("circle", { cx: "38", cy: "52", r: "3", fill: "#30d158" }), _jsx("rect", { x: "44", y: "20", width: "14", height: "3", rx: "1.5", fill: "#c9c9cf" }), _jsx("rect", { x: "44", y: "30", width: "12", height: "3", rx: "1.5", fill: "#c9c9cf" }), _jsx("rect", { x: "44", y: "40", width: "14", height: "3", rx: "1.5", fill: "#c9c9cf" }), _jsx("rect", { x: "44", y: "50", width: "10", height: "3", rx: "1.5", fill: "#c9c9cf" }), _jsx("rect", { x: "70", y: "22", width: "40", height: "9", rx: "4.5", fill: "#fff" }), _jsx("rect", { x: "90", y: "36", width: "42", height: "9", rx: "4.5", fill: "#3aa7e8" }), _jsx("rect", { x: "70", y: "50", width: "34", height: "9", rx: "4.5", fill: "#fff" }), _jsx("rect", { x: "96", y: "64", width: "36", height: "9", rx: "4.5", fill: "#3aa7e8" }), _jsx("path", { d: "M10 88h150l-8 14H18z", fill: "#c7c7cc" }), _jsx("rect", { x: "70", y: "90", width: "30", height: "4", rx: "2", fill: "#a8a8ad" })] }));
const deviceOf = (u = navigator.userAgent) => {
    u = u || '';
    const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Device';
    const br = /Electron\//.test(u) ? 'RoarMe app' : /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Browser';
    return { os, br };
};
const ago = (iso) => {
    const m = (Date.now() - new Date(iso).getTime()) / 60000;
    return m < 2 ? 'now' : m < 60 ? `${Math.round(m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
};
function Sessions({ me, setMe, toast }) {
    const [list, setList] = useState(null);
    const load = async () => {
        const { data, error } = await supabase.rpc('roar_my_sessions');
        setList(error ? [] : data || []);
    };
    useEffect(() => { load(); }, []);
    const here = (list || []).find((x) => x.current);
    const others = (list || []).filter((x) => !x.current);
    const endOne = async (x) => {
        const d = deviceOf(x.user_agent);
        if (!window.confirm(`Sign out ${d.os} · ${d.br}?`))
            return;
        const { error } = await supabase.rpc('roar_end_session', { sid: x.id });
        if (error)
            toast(errText(error));
        else {
            toast('Signed out there');
            load();
        }
    };
    const endOthers = async () => {
        if (!window.confirm('Sign out on every other device? This one stays signed in.'))
            return;
        const { error } = await supabase.auth.signOut({ scope: 'others' });
        toast(error ? errText(error) : 'All other devices are signed out');
        load();
    };
    const days = Number(me.privacy?.session_days) || 180;
    const setDays = async (v) => { const e = await saveMe(me, setMe, { privacy: { ...(me.privacy || {}), session_days: v } }); toast(e || 'Saved'); };
    const row = (x, mine) => {
        const d = deviceOf(x?.user_agent);
        const phone = /iPhone|Android/.test(d.os);
        return (_jsxs("div", { className: "set-row set-dev", children: [_jsx("span", { className: "nav-ico dev-ico", style: { '--c': phone ? '#0a84ff' : d.br === 'RoarMe app' ? '#30d158' : '#5e5ce6' }, children: phone ? DEV_PHONE : d.br === 'RoarMe app' ? DEV_MAC : DEV_WEB }), _jsxs("span", { className: "set-text", children: [_jsxs("b", { children: [d.os, " \u00B7 ", d.br] }), _jsx("small", { children: [x?.ip, x && !mine ? `active ${ago(x.last_active)}` : ''].filter(Boolean).join(' · ') || ' ' })] }), mine ? _jsx("small", { className: "set-online", children: "online" }) : _jsx("button", { type: "button", className: "btn btn-sm btn-danger", onClick: () => endOne(x), children: "Sign out" })] }, x?.id || 'here'));
    };
    const [scan, setScan] = useState(false);
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "dev-top", children: [DEV_LAPTOP, _jsx("p", { children: "Sign in to RoarMe on your computer or on roarme.app by scanning a QR code." }), onPhone() && _jsxs("button", { type: "button", className: "btn btn-main dev-link", onClick: () => setScan(true), children: [DEV_QR, _jsx("span", { children: "Link a Device" })] }), !onPhone() && _jsx("small", { children: "On the computer choose Sign in with QR Code, then use Link a Device here on your phone." })] }), scan && _jsx(QrScan, { onClose: () => { setScan(false); load(); }, toast: toast }), _jsxs(Box, { title: "This device", children: [row(here || null, true), others.length > 0 && _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: endOthers, children: _jsxs("span", { className: "set-text", children: ["Sign Out All Other Devices", _jsx("small", { children: "Signs you out everywhere except here" })] }) })] }), _jsxs(Box, { title: "Active devices", children: [list === null && _jsx("div", { className: "set-row", children: _jsx("span", { className: "set-text muted", children: "Loading\u2026" }) }), list && !others.length && _jsx("div", { className: "set-row", children: _jsx("span", { className: "set-text muted", children: "No other devices" }) }), others.map((x) => row(x, false))] }), _jsx(Box, { title: "Sign out old devices by itself", note: "A device that has not opened RoarMe for this long is signed out by itself.", children: _jsxs("div", { className: "set-row set-col", children: [_jsx("span", { className: "set-text", children: "If Inactive For" }), _jsx(Lens, { className: "seg", dep: days, children: [[30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']].map(([v, t]) => _jsx("button", { type: "button", className: days === v ? 'on' : '', onClick: () => setDays(v), children: t }, v)) })] }) })] }));
}
// what Reset Appearance puts back
const LOOK_KEYS = ['theme', 'mode', 'accent', 'accentHex', 'myBubble', 'theirBubble', 'bubbleR', 'chatTheme', 'font', 'textSize', 'uiText', 'listPanel', 'listPanelOp', 'listPanelFill', 'listPanelGrain', 'contactShape', 'listShape', 'density', 'radius', 'compact', 'background', 'appBackground', 'appWallStrength', 'accentOpacity', 'wallStrength', 'glassBubbles', 'motion', 'focusRings', 'lite'];
const hasChatWalls = () => { try {
    return Object.keys(JSON.parse(localStorage.getItem('roarme-walls') || '{}')).length > 0;
}
catch {
    return false;
} };
// the size of every letter in RoarMe (Alex, 13 Nov): the number follows the hand, the app changes when the hand lets go,
// so the slider does not move under the finger while it is dragged
function AppTextSize({ p }) {
    const at = Math.min(130, Math.max(85, Number(p.uiText) || 100));
    const [v, setV] = useState(at);
    useEffect(() => setV(at), [at]);
    return (_jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: ["App Text Size", _jsx("small", { children: `${v}%` }), _jsx("small", { children: "All of RoarMe's letters; it changes when you let go" })] }), _jsxs("div", { className: "set-size", children: [_jsx("small", { children: "A" }), _jsx(Slide, { min: 85, max: 130, step: 5, value: at, onChange: setV, onDone: (n) => setPrefs({ uiText: n }), "aria-label": "App Text Size" }), _jsx("b", { children: "A" })] })] }));
}
function Appearance({ p, toast, me, setMe }) {
    const [accentPick, setAccentPick] = useState(false);
    // one page, no tabs (Alex, 22 Nov, version A of https://claude.ai/artifact/C7LfJgv4JLwTeQh9iJdekw): one preview on top
    // shows everything changed under it, then three small boxes, Colour, Messages and App
    const look = wallLook(p.background, useWalls(true), p.wallStrength);
    const pickName = (c) => saveMe(me, setMe, { name_color: c }).then((e) => toast(e || 'Saved'));
    const allPv = (_jsx("div", { className: "apx-pvbox", "aria-hidden": "true", children: _jsxs("div", { className: `set-preview live apx-all${p.compact ? ' compact' : ''}`, "data-bg": look['data-bg'], "data-img": look['data-img'], "data-own": look['data-own'], "data-wop": look['data-wop'], style: { ...look.style, '--fs': `${TEXT_SIZES[p.textSize] || 14.5}px` }, children: [_jsxs("span", { className: "pv-head", children: [_jsx("i", { className: "pv-ava", children: "GK" }), _jsxs("span", { children: [_jsx("b", { children: "Giorgos" }), _jsx("small", { children: "online" })] })] }), _jsx("span", { className: "pv", children: "Are we shooting at 10?" }), _jsx("span", { className: "pv mine", children: "Yes, on set at 10 \uD83D\uDC4D" }), _jsxs("span", { className: "pv-compose", children: [_jsx("span", { children: "Write a message\u2026" }), _jsx("i", {})] }), _jsxs("span", { className: "apx-pvlist", children: [_jsx("i", { className: "apx-pvav", children: "NS" }), _jsxs("span", { children: [_jsx("b", { children: "Night Shoot" }), _jsx("small", { children: "Nefeli: Call sheet is up" })] }), _jsx("em", { children: "3" })] }), _jsxs("span", { className: "apx-pvfoot", children: [_jsx("i", { className: "on" }), _jsx("i", {}), _jsx("i", {}), _jsx("i", {})] })] }) }));
    // Day and Night as a small capsule right under the preview, no title of its own (Alex, 22 Nov: "centred and compact")
    const modeRow = (_jsx("div", { className: "set-row apx-mode", "aria-label": "Day and Night", children: _jsx(Lens, { className: "seg", dep: `${p.mode}${p.theme}`, children: [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']].map(([k, l]) => _jsx("button", { type: "button", className: p.mode === k ? 'on' : '', onClick: (e) => revealFrom(e, () => { applyMode(k)(); setPrefs({ mode: k }); }), children: l }, k)) }) }));
    return (_jsxs(_Fragment, { children: [allPv, _jsxs("div", { className: "apx-one", children: [_jsxs(Box, { title: "Colour", children: [modeRow, _jsxs("div", { className: "set-row set-col apx-colour", children: [_jsx("span", { className: "apx-cap", children: "Colour" }), _jsxs("div", { className: "accents halo-accents", children: [_jsx("button", { type: "button", className: `acc acc-halo${!HALO_ACCENTS.some(([k]) => k === p.accent) && !(p.accent === 'h-custom' && p.accentHex) ? ' on' : ''}`, style: { '--c': '#f47318', background: 'linear-gradient(135deg, #ff9a3c, #f47318)' }, title: "Orange", onClick: () => setPrefs({ accent: '', accentHex: '' }), children: _jsx("small", { children: "Orange" }) }), HALO_ACCENTS.map(([k, l, c, , [x, y]]) => _jsx("button", { type: "button", className: `acc acc-halo${p.accent === k ? ' on' : ''}`, style: { '--c': c, background: `linear-gradient(135deg, ${x}, ${y})` }, title: l, onClick: () => setPrefs({ accent: k, accentHex: '' }), children: _jsx("small", { children: l }) }, k)), MORE_COLOURS.map((h) => _jsx("button", { type: "button", className: `acc acc-halo acc-more${p.accent === 'h-custom' && (p.accentHex || '').toLowerCase() === h ? ' on' : ''}`, style: { '--c': h, background: h }, title: h.toUpperCase(), onClick: () => setPrefs({ accent: 'h-custom', accentHex: h }) }, h)), _jsx("button", { type: "button", className: `acc acc-halo acc-any${p.accent === 'h-custom' && p.accentHex && !(window.matchMedia?.('(min-width: 761px) and (pointer: fine)').matches && MORE_COLOURS.includes(p.accentHex.toLowerCase())) ? ' on' : ''}`, style: p.accent === 'h-custom' && p.accentHex ? { '--c': p.accentHex, background: p.accentHex } : { '--c': '#8a8a96' }, title: "Any colour", onClick: () => setAccentPick(true), children: _jsx("small", { children: "Any colour" }) }), accentPick && _jsx(ColorPick, { title: "Colour", value: p.accent === 'h-custom' && p.accentHex ? p.accentHex.toUpperCase() : '#3AA7E8', onSet: (h) => setPrefs({ accent: 'h-custom', accentHex: h }), onClose: () => setAccentPick(false) })] })] })] }), _jsxs(Box, { title: "Messages", children: [_jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: ["Message Text Size", _jsx("small", { children: `${TEXT_SIZES[p.textSize] || 14.5} px` })] }), _jsxs("div", { className: "set-size", children: [_jsx("small", { children: "A" }), _jsx(Slide, { min: 0, max: TEXT_SIZES.length - 1, step: 1, value: p.textSize, onChange: (n) => setPrefs({ textSize: n }), "aria-label": "Text Size" }), _jsx("b", { children: "A" })] })] }), _jsx(Switch, { on: p.compact, set: (v) => setPrefs({ compact: v }), children: "Compact Messages" }), _jsxs("div", { className: "set-row set-col", children: [_jsxs("span", { className: "set-text", children: ["Message Corners", _jsx("small", { children: p.bubbleR ? (p.bubbleR <= 1 ? 'Square' : `${p.bubbleR} px`) : "The theme's own" })] }), _jsx(Slide, { min: 1, max: 25, step: 1, value: p.bubbleR || 17, onChange: (n) => setPrefs({ bubbleR: n }), "aria-label": "Message Corners" }), _jsxs("span", { className: "range-labels", children: [_jsx("small", { children: "Square" }), _jsx("small", { children: "Round" })] }), !!p.bubbleR && _jsx("button", { type: "button", className: "pill-btn corners-own", onClick: () => setPrefs({ bubbleR: 0 }), children: "Theme's Own" })] }), _jsxs("div", { className: "set-row set-col", children: [_jsx("span", { className: "set-text", children: "Wallpaper" }), _jsx(WallTiles, { value: p.background, toast: toast, onPick: (k) => setPrefs({ background: k }) })] }), _jsxs("div", { className: "set-row set-col apx-name", children: [_jsxs("span", { className: "set-text", children: ["Name Colour", _jsx("small", { children: "How your name shows to others in groups" })] }), _jsxs("div", { className: "accents", children: [_jsx("button", { type: "button", className: `acc acc-auto${!me.name_color ? ' on' : ''}`, title: "Automatic", onClick: () => pickName(''), children: _jsx("small", { children: "Auto" }) }), NAME_COLORS.filter((c) => c !== '#aed581').map((c) => _jsx("button", { type: "button", className: `acc${me.name_color === c ? ' on' : ''}`, style: { '--c': c }, onClick: () => pickName(c), children: _jsx("small", { children: c }) }, c))] })] })] }), _jsxs(Box, { title: "App", children: [_jsx(AppTextSize, { p: p }), _jsxs("div", { className: "set-row apx-line", children: [_jsx("span", { className: "set-text", children: "Font" }), _jsx("select", { className: "input set-select", value: p.font || 'system', onChange: (e) => setPrefs({ font: e.target.value }), children: FONTS.map(([k, l, f]) => _jsx("option", { value: k, style: { fontFamily: f }, children: l }, k)) })] }), _jsxs("div", { className: "set-row apx-line", children: [_jsx("span", { className: "set-text", children: "Spacing" }), _jsx(Lens, { className: "seg", dep: p.density || 'standard', children: [['relaxed', 'Relaxed'], ['standard', 'Standard'], ['tight', 'Tight']].map(([k, l]) => _jsx("button", { type: "button", className: (p.density || 'standard') === k ? 'on' : '', onClick: () => setPrefs({ density: k }), children: l }, k)) })] }), _jsxs("div", { className: "set-row apx-line", children: [_jsx("span", { className: "set-text", children: "Contacts" }), _jsx(Lens, { className: "seg", dep: p.contactShape === 'plain' || !p.contactShape ? 'plain' : 'pill', children: [['plain', 'Plain'], ['pill', 'Capsule']].map(([k, l]) => _jsx("button", { type: "button", className: ((p.contactShape || 'plain') === 'plain' ? 'plain' : 'pill') === k ? 'on' : '', onClick: () => setPrefs({ contactShape: k }), children: l }, k)) })] }), _jsx(Switch, { on: p.lite, set: (v) => setPrefs({ lite: v }), hint: "No animations and no glass blur, easier on the battery", children: "Power Saving Mode" }), _jsx("button", { type: "button", className: "set-row set-pick danger", disabled: LOOK_KEYS.every((k) => JSON.stringify(p[k]) === JSON.stringify(DEFAULTS[k])) && !hasChatWalls(), onClick: () => {
                                    if (!window.confirm('Reset the look of RoarMe on this device?'))
                                        return;
                                    setPrefs(Object.fromEntries(LOOK_KEYS.map((k) => [k, DEFAULTS[k]])));
                                    try {
                                        localStorage.removeItem('roarme-walls');
                                    }
                                    catch { /* private window */ }
                                    toast('The look is back to how RoarMe starts');
                                }, children: _jsx("span", { className: "set-text", children: "Reset Appearance" }) })] })] })] }));
}
// Reset All Settings (Alex, 26 Nov: "a reset somewhere in Settings that takes you to the first settings in everything"):
// the look, notifications and sounds, chats, Data and Storage, calls and ROARMAIL's settings go back to how RoarMe starts,
// for this account on this device. Kept: the language, the folders (their order, names, hidden ones), the one-time
// moves of old settings, and everything that is not a setting (chats, contacts, accounts, mail accounts, the passcode).
const RESET_KEEP = ['lang', 'folderOrder', 'folderNames', 'hiddenFolders', 'folderExtra', 'folderTags', 'pro'];
function ResetAll({ toast }) {
    const go = () => {
        if (!window.confirm('Reset all settings? The look, notifications and sounds, chats, data and mail settings go back to how RoarMe starts. Your chats, contacts, folders and accounts stay.'))
            return;
        let raw = {};
        try {
            raw = JSON.parse(localStorage.getItem('roarme-prefs') || '{}') || {};
        }
        catch { /* private window */ }
        const next = { ...DEFAULTS };
        for (const [k, v] of Object.entries(raw))
            if (RESET_KEEP.includes(k) || !(k in DEFAULTS))
                next[k] = v;
        try {
            localStorage.setItem('roarme-prefs', JSON.stringify(next));
            localStorage.removeItem('roarme-walls');
        }
        catch { /* private window */ }
        window.dispatchEvent(new Event('roarme-prefs'));
        resetMailPrefs();
        syncPushSound();
        toast('All settings are back to how RoarMe starts');
    };
    return (_jsx(Box, { note: "The look, notifications and sounds, chats, Data and Storage, and calls go back to how RoarMe starts. The language, your folders, chats, contacts and accounts stay as they are.", children: _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: go, children: _jsx("span", { className: "set-text", children: "Reset All Settings" }) }) }));
}
function Language({ p }) {
    const ui = lang();
    const setUi = (k) => { if (k === ui)
        return; setPrefs({ lang: k }); setTimeout(() => window.location.reload(), 150); };
    return (_jsx(_Fragment, { children: _jsx(Box, { title: "Interface language", note: "RoarMe restarts in the language you pick.", children: UI_LANGS.map(([k, a, b]) => _jsxs(Check, { on: ui === k, onClick: () => setUi(k), children: [_jsx("span", { "data-raw": "", children: b }), _jsx("small", { "data-raw": "", children: a })] }, k)) }) }));
}
/* the ready-made folders: name, icon, what they hold. They can be renamed, and all but All deleted (Alex, 16 Oct) */
const READY_FOLDERS = {
    all: ['All', I.chats, 'Every chat'],
    unread: ['Unread', I.unread, 'Chats with unread messages'],
    groups: ['Groups', I.people, 'Every group'],
    archived: ['Archived', I.archive, 'Chats you archived'],
};
function ReadyFolderEdit({ id, p, onDone, toast }) {
    const [name, setName] = useState(p.folderNames?.[id] || READY_FOLDERS[id][0]);
    const keep = (v) => {
        setName(v);
        const names = { ...(p.folderNames || {}) };
        if (v.trim() && v.trim() !== READY_FOLDERS[id][0])
            names[id] = v.trim();
        else
            delete names[id];
        setPrefs({ folderNames: names });
    };
    const remove = () => {
        if (!window.confirm(`Delete the folder ${name.trim() || READY_FOLDERS[id][0]}? The chats in it stay.`))
            return;
        setPrefs({ hiddenFolders: [...new Set([...(p.hiddenFolders || []), id])] });
        toast?.('Folder deleted');
        onDone();
    };
    return (_jsxs(_Fragment, { children: [_jsx(Box, { title: "Folder name", note: `A ready-made folder: ${READY_FOLDERS[id][2].toLowerCase()}.`, children: _jsx("div", { className: "set-row", children: _jsx("input", { className: "fold-name", value: name, onChange: (e) => keep(e.target.value), placeholder: READY_FOLDERS[id][0], maxLength: 40 }) }) }), id !== 'all' && (_jsx(Box, { note: "It can be brought back from Recommended folders.", children: _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: remove, children: _jsx("span", { className: "set-text", children: "Delete Folder" }) }) }))] }));
}
/* One folder, like Telegram's folder settings (Alex, 16 Oct): its name, the chats and kinds of chats it
   includes, the chats it leaves out, and Delete. Every change is kept at once; a new folder is kept as soon
   as it has a name. */
function FolderEdit({ id, kit, onDone, toast }) {
    const [fid] = useState(() => (id === 'new' ? crypto.randomUUID() : id));
    const saved = kit.folders.find((f) => f.id === fid);
    const [draft, setDraft] = useState(() => (saved ? { exclude: [], types: {}, ...saved } : { id: fid, name: '', rooms: kit.seed || [], exclude: [], types: {} }));
    const [pick, setPick] = useState(() => (kit.pickNow && id !== 'new' ? 'in' : '')); // 'in' | 'out': the chats picker; an empty folder's Add Chats opens it at once
    const [q, setQ] = useState('');
    const first = useRef(true);
    const marks = useNameMarks(draft.name, (v) => setDraft((d) => ({ ...d, name: v })));
    const [paint, setPaint] = useState(false);
    const [anyPick, setAnyPick] = useState(false);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            if (saved)
                return;
        }
        if (!draft.name.trim())
            return;
        const clean = { ...draft, name: draft.name.trim() };
        kit.setFolders((list) => (list.some((f) => f.id === fid) ? list.map((f) => (f.id === fid ? clean : f)) : [...list, clean]));
    }, [draft]);
    if (id !== 'new' && !saved)
        return _jsx("p", { className: "muted", children: "This folder is gone." });
    const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
    const roomOf = (rid) => kit.rooms.find((r) => r.room_id === rid);
    const types = draft.types || {};
    const flipChat = (rid, side) => {
        const inn = draft.rooms.includes(rid), out = draft.exclude.includes(rid);
        if (side === 'in')
            set({ rooms: inn ? draft.rooms.filter((x) => x !== rid) : [...draft.rooms, rid], exclude: draft.exclude.filter((x) => x !== rid) });
        else
            set({ exclude: out ? draft.exclude.filter((x) => x !== rid) : [...draft.exclude, rid], rooms: draft.rooms.filter((x) => x !== rid) });
    };
    const remove = () => {
        if (!saved && !draft.name.trim()) {
            onDone();
            return;
        }
        if (!window.confirm(`Delete the folder ${draft.name.trim() || ''}? The chats in it stay.`))
            return;
        kit.setFolders((list) => list.filter((f) => f.id !== fid));
        kit.onDeleted?.(fid);
        toast?.('Folder deleted');
        onDone();
    };
    const chatRow = (rid, side) => {
        const r = roomOf(rid);
        if (!r)
            return null;
        return (_jsxs("div", { className: "set-row fold-chat", children: [kit.face(r, 32), _jsx("span", { className: "set-text", "data-raw": "", children: kit.titleOf(r) }), _jsx("button", { type: "button", className: "fold-x", onClick: () => flipChat(rid, side), "aria-label": "Remove", title: "Remove", children: I.x })] }, rid));
    };
    const typeRow = (k, label, ico) => (_jsxs("div", { className: "set-row fold-chat", children: [_jsx("span", { className: "fold-type", children: ico }), _jsx("span", { className: "set-text", children: label }), _jsx("button", { type: "button", className: "fold-x", onClick: () => set({ types: { ...types, [k]: false } }), "aria-label": "Remove", title: "Remove", children: I.x })] }, k));
    const t = q.trim();
    const list = kit.rooms.filter((r) => !t || foldHas(kit.titleOf(r), t));
    return (_jsxs(_Fragment, { children: [_jsxs(Box, { title: "Folder name", children: [_jsxs("div", { className: "set-row name-row", children: [_jsx("input", { ...marks.inputProps, className: `fold-name${draft.color ? ' fold-tint' : ''}`, style: folderTint(draft.color), value: draft.name, onChange: (e) => set({ name: e.target.value }), placeholder: "Folder name", autoFocus: !saved, maxLength: 120 }), marks.bar, _jsx("button", { type: "button", className: `round fold-cbtn${paint ? ' open' : ''}`, onMouseDown: (e) => e.preventDefault(), onClick: () => setPaint((v) => !v), "aria-label": "Name colour", title: "Name colour", "aria-expanded": paint, children: _jsx("i", { style: draft.color ? { background: folderTint(draft.color)['--fc'] } : undefined }) })] }), paint && (_jsxs("div", { className: "fold-pal", role: "group", "aria-label": "Name colour", children: [_jsx("button", { type: "button", className: `fold-sw fold-sw-def${!draft.color ? ' on' : ''}`, onClick: () => { set({ color: '' }); setPaint(false); }, title: "Default", "aria-label": "Default", children: _jsx("i", {}) }), HALO_ACCENTS.map(([k, l, c]) => _jsx("button", { type: "button", className: `fold-sw${draft.color === k ? ' on' : ''}`, style: { '--c': c }, onClick: () => { set({ color: k }); setPaint(false); }, title: l, "aria-label": l, children: _jsx("i", {}) }, k)), _jsx("button", { type: "button", className: `fold-sw fold-sw-any${draft.color?.startsWith('#') ? ' on' : ''}`, style: draft.color?.startsWith('#') ? { '--c': draft.color } : undefined, onClick: () => setAnyPick(true), title: "Any colour", "aria-label": "Any colour", children: _jsx("i", {}) })] })), anyPick && _jsx(ColorPick, { title: "Colour", value: draft.color?.startsWith('#') ? draft.color.toUpperCase() : '#3AA7E8', onSet: (h) => { set({ color: h }); setPaint(false); }, onClose: () => setAnyPick(false) })] }), _jsxs(Box, { title: "Included chats", note: "Choose the chats that will appear in this folder.", children: [_jsxs("button", { type: "button", className: "set-row set-pick set-add", onClick: () => { setQ(''); setPick('in'); }, children: [_jsx("i", { className: "fold-plus", children: I.plus }), _jsx("span", { className: "set-text", children: "Add Chats" })] }), types.private && typeRow('private', 'Private chats', I.person), types.groups && typeRow('groups', 'Groups', I.people), draft.rooms.map((rid) => chatRow(rid, 'in'))] }), _jsx(Box, { children: _jsx("button", { type: "button", className: "set-row set-pick danger", onClick: remove, children: _jsx("span", { className: "set-text", children: saved ? 'Delete Folder' : 'Cancel' }) }) }), pick && (_jsxs(Modal, { title: pick === 'in' ? 'Included chats' : 'Excluded chats', onClose: () => setPick(''), foot: _jsx("button", { type: "button", className: "btn btn-main", onClick: () => setPick(''), children: "Done" }), children: [_jsxs("label", { className: "search fold-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search chats", autoFocus: true })] }), _jsxs("div", { className: "people", children: [list.map((r) => {
                                const on = (pick === 'in' ? draft.rooms : draft.exclude).includes(r.room_id);
                                return (_jsxs("button", { type: "button", className: "person", onClick: () => flipChat(r.room_id, pick), children: [kit.face(r, 40), _jsxs("span", { className: "person-text", children: [_jsx("b", { "data-raw": "", children: kit.titleOf(r) }), _jsx("small", { children: r.kind === 'group' ? 'Group' : 'Private chat' })] }), _jsx("span", { className: `tick${on ? ' on' : ''}` })] }, r.room_id));
                            }), !list.length && _jsx("p", { className: "muted", children: "Nothing found." })] })] }))] }));
}
/* Drag a folder up or down to change the order of the tabs; a right click on one opens Edit / Delete
   (Alex, 16 Oct). The order is kept in prefs.folderOrder and the chat list's tabs follow it. */
function Folders({ p, folders, onFolders, onFolderMenu }) {
    const [list, setList] = useState(folders);
    const listRef = useRef(list);
    listRef.current = list;
    const key = folders.map((f) => `${f.id}:${f.name}:${f.rooms?.length || 0}`).join('|');
    useEffect(() => { if (!drag.current?.moved)
        setList(folders); }, [key]);
    const drag = useRef(null);
    const rowsRef = useRef(null);
    const [dragId, setDragId] = useState('');
    const [dy, setDy] = useState(0);
    useEffect(() => { if (drag.current)
        drag.current.lock = false; }, [list]); // a swap waits for the rows to move
    // slide a folder to the left and Delete shows behind it, like Telegram (Alex, 21 Oct); All cannot go
    const [swipe, setSwipe] = useState({ id: '', x: 0, open: false });
    const DEL_W = 88;
    const down = (e, f) => {
        if (e.button !== 0)
            return;
        if (swipe.open && swipe.id !== f.id)
            setSwipe({ id: '', x: 0, open: false });
        const base = swipe.open && swipe.id === f.id ? -DEL_W : 0;
        // on a phone a folder moves up or down only from its grip (Alex, 24 Nov: "the folders do not drag up and down"): the
        // row lets the page scroll (touch-action pan-y), so a vertical slide that starts on it is the page's; the grip takes
        // the finger itself (touch-action none) and the page's scroll is held while it drags
        const grip = e.pointerType === 'mouse' || !!e.target.closest?.('.fold-grip');
        drag.current = { id: f.id, y0: e.clientY, x0: e.clientX, moved: false, side: false, base, grip };
        const hold = (ev) => { if (drag.current?.moved && !drag.current.side)
            ev.preventDefault(); };
        const move = (ev) => {
            const d = drag.current;
            if (!d)
                return;
            let off = ev.clientY - d.y0;
            const sx = ev.clientX - d.x0;
            if (d.side) {
                ev.preventDefault();
                setSwipe({ id: d.id, x: Math.max(-DEL_W - 30, Math.min(0, d.base + sx)), open: false });
                return;
            }
            if (!d.moved && f.id !== 'all' && Math.abs(sx) > 8 && Math.abs(sx) > Math.abs(off) * 1.2) {
                d.side = true;
                d.moved = true;
                return;
            }
            if (!d.moved) {
                if (Math.abs(off) < 6)
                    return;
                if (!d.grip) {
                    up();
                    return;
                }
                d.moved = true;
                setDragId(d.id);
            }
            ev.preventDefault();
            if (d.lock) {
                setDy(off);
                return;
            }
            // pass a neighbour's middle and the two swap places
            const rows = [...(rowsRef.current?.querySelectorAll('[data-fid]') || [])];
            const at = rows.findIndex((r) => r.dataset.fid === d.id);
            const next = rows[at + 1], prev = rows[at - 1];
            if ((next && off > next.offsetHeight / 2) || (prev && off < -prev.offsetHeight / 2))
                d.lock = true;
            if (next && off > next.offsetHeight / 2) {
                d.y0 += next.offsetHeight;
                off -= next.offsetHeight;
                setList((l) => { const n = [...l]; const i = n.findIndex((x) => x.id === d.id); [n[i], n[i + 1]] = [n[i + 1], n[i]]; return n; });
            }
            else if (prev && off < -prev.offsetHeight / 2) {
                d.y0 -= prev.offsetHeight;
                off += prev.offsetHeight;
                setList((l) => { const n = [...l]; const i = n.findIndex((x) => x.id === d.id); [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; });
            }
            setDy(off);
        };
        const up = () => {
            window.removeEventListener('touchmove', hold);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            const d = drag.current;
            setDragId('');
            setDy(0);
            if (d?.side) {
                setSwipe((w) => (w.x < -DEL_W / 2 ? { id: d.id, x: -DEL_W, open: true } : { id: '', x: 0, open: false }));
                setTimeout(() => { drag.current = null; }, 0);
                return;
            }
            if (d?.moved) {
                setPrefs({ folderOrder: listRef.current.map((x) => x.id) });
                setTimeout(() => { drag.current = null; }, 0); // the click that ends a drag opens nothing
            }
            else
                drag.current = null;
        };
        window.addEventListener('touchmove', hold, { passive: false });
        window.addEventListener('pointermove', move, { passive: false });
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };
    return (_jsxs(_Fragment, { children: [_jsxs(Box, { title: "Folders", note: onPhone() ? 'Drag a folder to change the order of the tabs. Tap one to edit it.' : 'Drag a folder to change the order of the tabs. Click one to edit it, right click for more.', children: [_jsx("div", { ref: rowsRef, className: "fold-rows", children: list.map((f) => {
                            const sx = swipe.id === f.id ? swipe.x : 0;
                            return (_jsxs("div", { "data-fid": f.id, className: `fold-swipe${dragId === f.id ? ' dragging' : ''}`, style: dragId === f.id ? { transform: `translateY(${dy}px)` } : undefined, children: [sx < 0 && _jsxs("button", { type: "button", className: "fold-del", style: { width: Math.max(DEL_W, -sx) }, onClick: () => { setSwipe({ id: '', x: 0, open: false }); onFolders(`delete:${f.id}`); }, children: [I.trash, _jsx("span", { children: "Delete" })] }), _jsxs("button", { type: "button", className: `set-row set-pick fold-row${f.custom ? '' : ' set-fixed'}${dragId === f.id ? ' dragging' : ''}`, style: sx ? { transform: `translateX(${sx}px)`, transition: drag.current?.side ? 'none' : undefined } : undefined, onPointerDown: (e) => down(e, f), onContextMenu: (e) => { e.preventDefault(); onFolderMenu?.(f, e); }, onClick: () => { if (drag.current?.moved)
                                            return; if (swipe.open) {
                                            setSwipe({ id: '', x: 0, open: false });
                                            return;
                                        } onFolders(`folder:${f.id}`); }, children: [_jsx("span", { className: "fold-grip", "aria-hidden": "true", children: svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "9", cy: "6", r: "1.2" }), _jsx("circle", { cx: "15", cy: "6", r: "1.2" }), _jsx("circle", { cx: "9", cy: "12", r: "1.2" }), _jsx("circle", { cx: "15", cy: "12", r: "1.2" }), _jsx("circle", { cx: "9", cy: "18", r: "1.2" }), _jsx("circle", { cx: "15", cy: "18", r: "1.2" })] })) }), _jsx("span", { className: "fold-ico", children: f.id === 'all' ? I.chats : f.id === 'unread' ? I.unread : f.id === 'groups' ? I.people : f.id === 'archived' ? I.archive : f.id === 'mail' ? MAIL_I.mail : I.folder }), _jsxs("span", { className: "set-text", children: [f.id === 'projects' ? _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] }) : f.id === 'mail' ? _jsx(MailWord, {}) : f.color ? _jsx("span", { className: "fold-tint", style: folderTint(f.color), children: f.name }) : f.name, f.custom && _jsx("small", { children: `${f.rooms.length} chat${f.rooms.length === 1 ? '' : 's'}` })] }), f.custom && _jsxs(_Fragment, { children: [_jsx("i", { className: "fold-dot", style: { background: colorOf(f.id) } }), _jsx("i", { className: "set-chev", children: I.right })] })] })] }, f.id));
                        }) }), _jsxs("button", { type: "button", className: "set-row set-pick set-add", onClick: () => onFolders('newfolder'), children: [_jsx("span", { className: "set-text", children: "Add a Custom Folder" }), _jsx("i", { className: "set-chev", children: I.right })] })] }), (p.hiddenFolders || []).length > 0 && (_jsx(Box, { title: "Recommended folders", note: "Ready-made folders you deleted. Add one to bring it back.", children: (p.hiddenFolders || []).filter((id) => READY_FOLDERS[id]).map((id) => (_jsxs("div", { className: "set-row", children: [_jsx("span", { className: "fold-ico", children: READY_FOLDERS[id][1] }), _jsxs("span", { className: "set-text", children: [p.folderNames?.[id] || READY_FOLDERS[id][0], _jsx("small", { children: READY_FOLDERS[id][2] })] }), _jsx("button", { type: "button", className: "btn btn-sm", onClick: () => setPrefs({ hiddenFolders: (p.hiddenFolders || []).filter((x) => x !== id) }), children: "Add" })] }, id))) })), _jsx(Box, { children: _jsx(Switch, { on: !!p.folderAlone, set: (v) => setPrefs({ folderAlone: v }), hint: "An unread chat shows only in Unread, a chat you put in a folder only there, a group only in Groups; All keeps the rest", children: "Each Chat in One Folder" }) }), _jsx(Box, { children: _jsx(Switch, { on: p.folderTags, set: (v) => setPrefs({ folderTags: v }), hint: "The folder names of each chat, in the chat list", children: "Show Folder Tags" }) })] }));
}
// the accounts on this device (Alex, 26 Nov, from Telegram's Settings): the one in use with a tick, the others a tap
// away (accounts.js switchAccount), and Add Account while there is room
const ADD_ACC_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("circle", { cx: "10", cy: "8", r: "3.6" }), _jsx("path", { d: "M3.5 19.5c.8-3.4 3.4-5.2 6.5-5.2 1.3 0 2.5.3 3.5.9M18 14v6M15 17h6" })] });
function AccountsBox({ me }) {
    const [list, setList] = useState(accounts);
    const [busy, setBusy] = useState('');
    useEffect(() => { const f = () => setList(accounts()); window.addEventListener('roarme-accounts', f); return () => window.removeEventListener('roarme-accounts', f); }, []);
    const rows = [...list].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0));
    return (_jsxs("div", { className: "set-box set-accs", children: [rows.map((a) => {
                const mine = a.id === me.id;
                const name = mine ? nameOf(me) : a.name || (a.username ? '@' + a.username : a.email);
                return (_jsxs("button", { type: "button", className: `set-row set-pick set-acc${mine ? ' on' : ''}`, disabled: !!busy && !mine, onClick: () => { if (mine)
                        return; setBusy(a.id); switchAccount(a.id); }, children: [_jsx(Avatar, { src: mine ? me.avatar_url : a.avatar, name: name, size: 30 }), _jsxs("span", { className: "set-text", children: [name, !mine && a.username && _jsxs("small", { children: ["@", a.username] })] }), mine ? _jsx("i", { className: "set-tick", children: I.check }) : busy === a.id ? _jsx("i", { className: "set-acc-wait" }) : null] }, a.id));
            }), list.length < MAX_ACCOUNTS && (_jsxs("button", { type: "button", className: "set-row set-pick set-acc-add", disabled: !!busy, onClick: () => { setBusy('add'); addAccount(); }, children: [_jsx("span", { className: "nav-ico set-acc-plus", children: ADD_ACC_I }), _jsx("span", { className: "set-text", children: "Add Account" })] }))] }));
}
