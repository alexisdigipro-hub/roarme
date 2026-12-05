import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { errText, fmtBytes, nameOf, shrinkImage, supabase } from './lib.js';
import { Avatar, I, Lens, svg, useTabSwipe } from './ui.js';
import { locale } from './i18n.js';
import { transferAlive, transferIcon } from './transfer.js';
import { WALL_BUCKET, loadWalls, useWalls, wallUrl } from './walls.js';
const AUTH_DEFAULT = "./assets/auth-bg.jpg";
import { setAuthBg, useAuthBg } from './authBg.js';
/* Admin (Alex, 17 Oct: "only I want to see every user in the database and what files they send"). Settings > Admin,
   shown only to Alex; the database answers only the accounts in roar_admins (supabase/admin.sql), so nobody else gets
   anything even by calling it directly. Names, sizes, types, who and when: never message text, never the files.
   Block and Delete on each account (Alex, 19 Oct; supabase/suspend.sql): Block cuts it off at once and keeps it out,
   Unblock lets it back; Delete removes it for good with its one-to-one chats and everything it sent. */
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
const ago = (iso) => {
    if (!iso)
        return 'never';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    return s < 120 ? 'now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`;
};
const PAGE = 100;
const many = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`;
// round icons on each account (Alex, 19 Oct: a tidier row)
const BLOCK_I = svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "8.5" }), _jsx("path", { d: "m6 6 12 12" })] }), 17);
const UNBLOCK_I = svg(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "8.5" }), _jsx("path", { d: "m8.5 12 2.5 2.5 4.5-5" })] }), 17);
export function Admin() {
    const [tab, setTab] = useState('people');
    // a slide left or right goes to the next tab (Alex, 19 Nov)
    const admRef = useRef(null);
    useTabSwipe(admRef, ['people', 'reports', 'errors', 'service', 'files', 'transfer', 'walls'], tab, setTab);
    const [users, setUsers] = useState(null);
    const [files, setFiles] = useState(null);
    const [more, setMore] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [q, setQ] = useState('');
    const [blocked, setBlocked] = useState(() => new Set());
    const [working, setWorking] = useState(''); // the account a Block or Delete is running on
    const [meId, setMeId] = useState('');
    const [official, setOfficial] = useState([]); // the RoarMe account: never blocked or deleted
    const [openReports, setOpenReports] = useState(0);
    const [newErrors, setNewErrors] = useState(0);
    useEffect(() => {
        supabase.rpc('roar_admin_users').then(({ data, error }) => { if (error)
            setErr(errText(error));
        else
            setUsers(data || []); });
        supabase.rpc('roar_admin_blocked').then(({ data }) => setBlocked(new Set(data || [])));
        supabase.rpc('roar_admin_reports', { open_only: true }).then(({ data }) => setOpenReports((data || []).length));
        supabase.rpc('roar_admin_errors').then(({ data }) => setNewErrors((data || []).filter((e) => !e.seen).length));
        supabase.auth.getUser().then(({ data }) => setMeId(data.user?.id || ''));
        supabase.from('roar_official').select('user_id').then(({ data }) => setOfficial((data || []).map((x) => x.user_id)));
        supabase.rpc('roar_admin_files', { before: null, lim: PAGE }).then(({ data, error }) => {
            if (error)
                setErr(errText(error));
            else {
                setFiles(data || []);
                setMore((data || []).length === PAGE);
            }
        });
    }, []);
    const loadMore = async () => {
        if (!files?.length)
            return;
        setBusy(true);
        const { data, error } = await supabase.rpc('roar_admin_files', { before: files[files.length - 1].created_at, lim: PAGE });
        setBusy(false);
        if (error) {
            setErr(errText(error));
            return;
        }
        setFiles((l) => [...l, ...(data || [])]);
        setMore((data || []).length === PAGE);
    };
    const who = (u) => (u.username ? `@${u.username}` : u.email || 'this account');
    const block = async (u, on) => {
        if (on && !window.confirm(`Block ${who(u)}? They are cut off from RoarMe at once and cannot sign in again until you unblock them.`))
            return;
        setWorking(u.id);
        setErr('');
        const { error } = await supabase.rpc('roar_admin_block', { u: u.id, block: on });
        setWorking('');
        if (error) {
            setErr(errText(error));
            return;
        }
        setBlocked((b) => { const n = new Set(b); if (on)
            n.add(u.id);
        else
            n.delete(u.id); return n; });
    };
    const remove = async (u) => {
        if (!window.confirm(`Delete ${who(u)} for good? Their account, their one-to-one chats and everything they sent are removed. This cannot be undone.`))
            return;
        setWorking(u.id);
        setErr('');
        const { error } = await supabase.rpc('roar_admin_delete', { u: u.id });
        setWorking('');
        if (error) {
            setErr(errText(error));
            return;
        }
        setUsers((l) => l.filter((x) => x.id !== u.id));
    };
    const s = q.trim().toLowerCase();
    const shownUsers = useMemo(() => (users || []).filter((u) => !s || [u.username, u.display_name, u.email].some((x) => (x || '').toLowerCase().includes(s))), [users, s]);
    const shownFiles = useMemo(() => (files || []).filter((f) => !s || [f.name, f.username, f.display_name, f.room_title, f.type].some((x) => (x || '').toLowerCase().includes(s))), [files, s]);
    const totalBytes = (users || []).reduce((a, u) => a + Number(u.bytes || 0), 0);
    const totalFiles = (users || []).reduce((a, u) => a + Number(u.files || 0), 0);
    return (_jsxs("div", { className: "adm", ref: admRef, "data-tabs-swipe": tab === 'people' ? 'first' : 'mid', children: [_jsxs("div", { className: "adm-stats", children: [_jsxs("span", { children: [_jsx("b", { children: users ? users.length : '…' }), _jsx("small", { children: "Accounts" })] }), _jsxs("span", { children: [_jsx("b", { children: users ? totalFiles : '…' }), _jsx("small", { children: "Files sent" })] }), _jsxs("span", { children: [_jsx("b", { children: users ? fmtBytes(totalBytes) : '…' }), _jsx("small", { children: "In chats now" })] })] }), _jsxs("div", { className: "adm-bar", children: [_jsxs(Lens, { className: "seg", dep: tab, children: [_jsx("button", { type: "button", className: tab === 'people' ? 'on' : '', onClick: () => setTab('people'), children: "People" }), _jsxs("button", { type: "button", className: tab === 'reports' ? 'on' : '', onClick: () => setTab('reports'), children: ["Reports", openReports > 0 && _jsx("i", { className: "adm-count", children: openReports })] }), _jsxs("button", { type: "button", className: tab === 'errors' ? 'on' : '', onClick: () => setTab('errors'), children: ["Errors", newErrors > 0 && _jsx("i", { className: "adm-count", children: newErrors })] }), _jsx("button", { type: "button", className: tab === 'service' ? 'on' : '', onClick: () => setTab('service'), children: "Service" }), _jsx("button", { type: "button", className: tab === 'files' ? 'on' : '', onClick: () => setTab('files'), children: "Files" }), _jsx("button", { type: "button", className: tab === 'transfer' ? 'on' : '', onClick: () => setTab('transfer'), children: "RoarTransfer" }), _jsx("button", { type: "button", className: tab === 'walls' ? 'on' : '', onClick: () => setTab('walls'), children: "Wallpapers" })] }), tab !== 'walls' && tab !== 'reports' && tab !== 'errors' && tab !== 'service' && _jsxs("label", { className: "search adm-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: tab === 'people' ? 'Name, @username or email' : tab === 'transfer' ? 'File or person' : 'File, person or group' })] })] }), err && _jsx("p", { className: "adm-err", children: err }), tab === 'people' && (_jsxs("div", { className: "adm-list", children: [!users && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), users && !shownUsers.length && _jsx("p", { className: "muted", children: "Nobody found." }), shownUsers.map((u) => (_jsxs("div", { className: `adm-row adm-person${blocked.has(u.id) ? ' blocked' : ''}`, children: [_jsx(Avatar, { src: u.avatar_url, name: u.username ? nameOf(u) : (u.email || '?'), size: 44 }), _jsxs("span", { className: "adm-main", children: [_jsxs("b", { children: [u.username ? nameOf(u) : 'No username yet', u.username && _jsxs("small", { children: [" @", u.username] }), blocked.has(u.id) && _jsx("em", { className: "adm-tag", children: "Blocked" })] }), _jsx("small", { children: u.email || 'no email' })] }), u.id !== meId && !official.includes(u.id) && (_jsxs("span", { className: "adm-acts", children: [_jsx("button", { type: "button", className: `adm-act${blocked.has(u.id) ? ' on' : ''}`, disabled: working === u.id, onClick: () => block(u, !blocked.has(u.id)), title: blocked.has(u.id) ? 'Unblock' : 'Block', "aria-label": blocked.has(u.id) ? 'Unblock' : 'Block', children: blocked.has(u.id) ? UNBLOCK_I : BLOCK_I }), _jsx("button", { type: "button", className: "adm-act del", disabled: working === u.id, onClick: () => remove(u), title: "Delete", "aria-label": "Delete", children: I.trash })] })), _jsxs("span", { className: "adm-chips", children: [_jsxs("i", { children: ["Joined ", day(u.joined)] }), _jsxs("i", { children: ["Seen ", ago(u.last_seen || u.last_sign_in)] }), _jsx("i", { children: many(u.messages, 'message') }), _jsxs("i", { children: [many(u.files, 'file'), " \u00B7 ", fmtBytes(Number(u.bytes || 0))] }), _jsx("i", { children: many(u.chats, 'chat') })] })] }, u.id)))] })), tab === 'files' && (_jsxs("div", { className: "adm-list", children: [!files && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), files && !shownFiles.length && _jsx("p", { className: "muted", children: "No files." }), shownFiles.map((f) => (_jsxs("div", { className: `adm-row${f.deleted ? ' gone' : ''}`, children: [_jsx("span", { className: `adm-ico${f.transfer ? ' tr' : ''}`, children: f.transfer ? I.transfer : f.kind === 'image' || /^image\//.test(f.type || '') ? I.image : f.kind === 'voice' ? I.mic : /^video\//.test(f.type || '') ? I.play : I.file }), _jsxs("span", { className: "adm-main", children: [_jsx("b", { title: f.name, children: f.kind === 'voice' ? 'Voice message' : f.name || 'File' }), _jsxs("small", { children: [f.username ? `@${f.username}` : 'Someone', " \u00B7 ", f.room_kind === 'group' ? (f.room_title || 'a group') : 'a one-to-one chat', " \u00B7 ", day(f.created_at)] })] }), _jsxs("span", { className: "adm-chips", children: [_jsx("i", { children: fmtBytes(Number(f.size || 0)) }), f.type && _jsx("i", { children: f.type.split('/')[1]?.toUpperCase() || f.type }), f.transfer && _jsxs("i", { className: "tr", children: ["RoarTransfer", f.expires ? ` · until ${day(f.expires)}` : ''] }), f.deleted && _jsx("i", { className: "gone", children: "Deleted" })] })] }, f.id))), more && !s && _jsx("button", { type: "button", className: "btn adm-more", disabled: busy, onClick: loadMore, children: busy ? 'Loading…' : 'More' })] })), tab === 'reports' && _jsx(AdminReports, { onCount: setOpenReports, blockedSet: blocked, onBlock: block }), tab === 'errors' && _jsx(AdminErrors, { onCount: setNewErrors }), tab === 'service' && _jsx(AdminService, { blockedSet: blocked, onBlock: block }), tab === 'transfer' && _jsx(AdminTransfers, { q: s }), tab === 'walls' && _jsx(AdminWalls, {}), _jsx("p", { className: "adm-note muted", children: "Only you see this page. It shows who is on RoarMe and what files they sent (name, size, type, when), never what the messages or the files say." })] }));
}
/* Admin > Reports (Alex, 14 Nov, for the App Store): what people reported, newest first, each with who it is about, why,
   the message's words as they were, and what can be done at once: delete the message for everyone, block the account,
   or mark it looked at. supabase/reports.sql; only the admins get an answer. */
const REASON_WORD = { spam: 'Spam or a scam', abuse: 'Harassment or hate', violence: 'Violence or threats', sexual: 'Sexual content', illegal: 'Something illegal', other: 'Something else' };
function AdminReports({ onCount, blockedSet, onBlock }) {
    const [list, setList] = useState(null);
    const [all, setAll] = useState(false);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState('');
    const load = () => supabase.rpc('roar_admin_reports', { open_only: !all }).then(({ data, error }) => {
        if (error) {
            setErr(errText(error));
            return;
        }
        setList(data || []);
        if (!all)
            onCount?.((data || []).length);
    });
    useEffect(() => { load(); }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
    const done = async (r, on) => {
        setBusy(r.id);
        const { error } = await supabase.rpc('roar_admin_report_done', { r: r.id, done: on });
        setBusy('');
        if (error)
            setErr(errText(error));
        else
            load();
    };
    const removeMsg = async (r) => {
        if (!window.confirm('Delete this message for everyone?'))
            return;
        setBusy(r.id);
        const { error } = await supabase.rpc('roar_admin_delete_message', { m: r.message_id });
        setBusy('');
        if (error)
            setErr(errText(error));
        else
            load();
    };
    const who = (u, n) => (u ? `@${u}` : n || 'Someone');
    return (_jsxs("div", { className: "adm-list", children: [_jsx("div", { className: "adm-rep-top", children: _jsxs(Lens, { className: "seg", dep: all ? 'all' : 'open', children: [_jsx("button", { type: "button", className: !all ? 'on' : '', onClick: () => setAll(false), children: "Open" }), _jsx("button", { type: "button", className: all ? 'on' : '', onClick: () => setAll(true), children: "All" })] }) }), err && _jsx("p", { className: "adm-err", children: err }), !list && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), list && !list.length && _jsx("p", { className: "muted", children: all ? 'No reports yet.' : 'Nothing waiting. Every report has been looked at.' }), (list || []).map((r) => (_jsxs("div", { className: `adm-row adm-rep${r.handled_at ? ' gone' : ''}`, children: [_jsx(Avatar, { src: r.reported_avatar, name: r.reported_name || r.reported_username || '?', size: 44 }), _jsxs("span", { className: "adm-main", children: [_jsxs("b", { "data-raw": "", children: [r.reported_name || 'Account deleted', r.reported_username && _jsxs("small", { children: [" @", r.reported_username] }), r.reported && blockedSet.has(r.reported) && _jsx("em", { className: "adm-tag", children: "Blocked" })] }), _jsxs("small", { children: [REASON_WORD[r.reason] || r.reason, " \u00B7 reported by ", _jsx("span", { "data-raw": "", children: who(r.reporter_username, r.reporter_name) }), " \u00B7 ", day(r.created_at)] })] }), r.message_id && _jsx("p", { className: "adm-rep-words", "data-raw": "", children: r.body || (r.kind === 'text' ? 'Encrypted message: its words are locked' : r.kind === 'image' ? 'Photo' : r.kind === 'voice' ? 'Voice message' : 'File') }), r.note && _jsxs("p", { className: "adm-rep-note", "data-raw": "", children: ["\u201C", r.note, "\u201D"] }), _jsxs("span", { className: "adm-chips", children: [_jsx("i", { children: r.message_id ? 'A message' : 'The person' }), Number(r.others) > 0 && _jsxs("i", { className: "gone", children: [many(r.others, 'other report'), " about them"] }), r.message_id && r.message_gone && _jsx("i", { className: "gone", children: "Message deleted" }), r.handled_at && _jsxs("i", { children: ["Looked at ", day(r.handled_at)] })] }), _jsxs("span", { className: "adm-rep-acts", children: [r.message_id && !r.message_gone && _jsx("button", { type: "button", className: "pill-btn danger", disabled: busy === r.id, onClick: () => removeMsg(r), children: "Delete Message" }), r.reported && !blockedSet.has(r.reported) && _jsx("button", { type: "button", className: "pill-btn danger", disabled: busy === r.id, onClick: () => onBlock({ id: r.reported, username: r.reported_username }, true), children: "Block Account" }), _jsx("button", { type: "button", className: "pill-btn", disabled: busy === r.id, onClick: () => done(r, !r.handled_at), children: r.handled_at ? 'Reopen' : 'Done' })] })] }, r.id)))] }));
}
/* Admin > Errors (Alex, 27 Nov: "when the app breaks for someone, we should know at once"): what went wrong on people's
   devices (src/errlog.js, supabase/app-errors.sql), new ones first: the message, how many times and for how many people,
   when last, on what device and build, where in the app; the code's own trail opens under it. Seen puts one aside. */
function AdminErrors({ onCount }) {
    const [list, setList] = useState(null);
    const [err, setErr] = useState('');
    const [open, setOpen] = useState('');
    const load = () => supabase.rpc('roar_admin_errors').then(({ data, error }) => {
        if (error) {
            setErr(errText(error));
            return;
        }
        setList(data || []);
        onCount?.((data || []).filter((e) => !e.seen).length);
    });
    useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const seen = async (id, on) => {
        const { error } = await supabase.rpc('roar_admin_error_seen', { i: id, s: on });
        if (error)
            setErr(errText(error));
        else
            load();
    };
    const fresh = (list || []).filter((e) => !e.seen).length;
    return (_jsxs("div", { className: "adm-list", children: [fresh > 0 && _jsx("div", { className: "adm-rep-top", children: _jsx("button", { type: "button", className: "pill-btn", onClick: () => seen(null, true), children: "Mark All Seen" }) }), err && _jsx("p", { className: "adm-err", children: err }), !list && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), list && !list.length && _jsx("p", { className: "muted", children: "No errors so far. Everything is running smoothly." }), (list || []).map((e) => (_jsxs("div", { className: `adm-row adm-errr${e.seen ? ' gone' : ''}`, children: [_jsxs("span", { className: "adm-main", children: [_jsx("b", { "data-raw": "", children: e.msg || 'Unknown error' }), _jsxs("small", { children: [many(e.hits, 'time'), " \u00B7 ", Number(e.people) === 1 ? '1 person' : `${e.people} people`, " \u00B7 last ", ago(e.last_at), e.username ? _jsxs(_Fragment, { children: [" \u00B7 ", _jsxs("span", { "data-raw": "", children: ["@", e.username] })] }) : null] }), _jsx("small", { "data-raw": "", children: [e.device, e.place].filter(Boolean).join(' · ') })] }), open === e.id && _jsxs("pre", { className: "adm-err-stack", "data-raw": "", children: [e.stack || 'No trail.', e.build ? `\n\nbuild ${e.build} · first ${day(e.first_at)}` : ''] }), _jsxs("span", { className: "adm-rep-acts", children: [_jsx("button", { type: "button", className: "pill-btn", onClick: () => setOpen(open === e.id ? '' : e.id), children: open === e.id ? 'Hide Details' : 'Details' }), _jsx("button", { type: "button", className: "pill-btn", onClick: () => seen(e.id, !e.seen), children: e.seen ? 'Mark New' : 'Seen' })] })] }, e.id)))] }));
}
/* Admin > Service and Backup (Alex, 27 Nov: "a button that does a general service when I press it ... and a button under
   it that makes a backup"). Run Service asks roar_admin_service (supabase/admin-service.sql): security, attacks, fake
   profiles, spam, health and the data, each a box with a green / yellow / red dot; an account it points at can be blocked
   from its row; Clean Up takes away what is safe to take away. Claude's weekly look at the code writes its own run
   (kind 'weekly'), shown under the boxes. Back Up Now copies every RoarMe table (roar_admin_backup); the newest ten stay,
   one is made by itself every night, and each can be downloaded as one .json file. */
const PUBLIC_OK = ['roar-avatars', 'roar-walls', 'roarref-share', 'roartransfer-brand'];
const SV_DOT = { ok: 'Green', warn: 'Worth a look', bad: 'Needs you' };
function SvBox({ title, state, children }) {
    return (_jsxs("div", { className: `adm-sv adm-sv-${state}`, children: [_jsxs("div", { className: "adm-sv-h", children: [_jsx("i", { className: "adm-sv-dot", "aria-label": SV_DOT[state] }), _jsx("b", { children: title }), _jsx("small", { children: SV_DOT[state] })] }), _jsx("div", { className: "adm-sv-b", children: children })] }));
}
const svWorst = (...xs) => (xs.includes('bad') ? 'bad' : xs.includes('warn') ? 'warn' : 'ok');
function AdminService({ blockedSet, onBlock }) {
    const [rep, setRep] = useState(null);
    const [runs, setRuns] = useState(null);
    const [busy, setBusy] = useState('');
    const [err, setErr] = useState('');
    const [note, setNote] = useState('');
    const [backups, setBackups] = useState(null);
    const loadRuns = () => supabase.rpc('roar_admin_service_runs').then(({ data, error }) => {
        if (error) {
            setErr(errText(error));
            return;
        }
        setRuns(data || []);
        const last = (data || []).find((r) => r.kind === 'button');
        if (last && !rep)
            setRep({ ...last.report, old: true });
    });
    const loadBackups = () => supabase.rpc('roar_admin_backups').then(({ data, error }) => { if (error)
        setErr(errText(error));
    else
        setBackups(data || []); });
    useEffect(() => { loadRuns(); loadBackups(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const run = async () => {
        setBusy('run');
        setErr('');
        setNote('');
        const { data, error } = await supabase.rpc('roar_admin_service');
        setBusy('');
        if (error) {
            setErr(errText(error));
            return;
        }
        setRep(data);
        loadRuns();
    };
    const clean = async () => {
        setBusy('clean');
        const { data, error } = await supabase.rpc('roar_admin_service_clean');
        setBusy('');
        if (error) {
            setErr(errText(error));
            return;
        }
        setNote(`Cleaned up: ${data.push} old notification records, ${data.errors} old errors.`);
        run();
    };
    const backup = async () => {
        setBusy('backup');
        setErr('');
        const { data, error } = await supabase.rpc('roar_admin_backup');
        setBusy('');
        if (error) {
            setErr(errText(error));
            return;
        }
        setNote(`Backup made: ${data.tables} tables, ${data.rows.toLocaleString()} rows, ${fmtBytes(data.bytes)}.`);
        loadBackups();
    };
    const download = async (b) => {
        setBusy(`dl${b.id}`);
        const { data, error } = await supabase.rpc('roar_admin_backup_get', { i: b.id });
        setBusy('');
        if (error || !data) {
            setErr(error ? errText(error) : 'That backup is gone.');
            return;
        }
        const name = `roarme-backup-${new Date(b.at).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
        const file = new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' });
        try {
            if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file] });
                return;
            }
        }
        catch {
            return;
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    const r = rep;
    const S = r?.security || {}, A = r?.attacks || {}, H = r?.health || {}, D = r?.data || {}, SP = r?.spam || {};
    const openBuckets = (S.public_buckets || []).filter((b) => !PUBLIC_OK.includes(b));
    const secState = (S.no_rls || []).length || openBuckets.length ? 'bad' : (S.loose_functions || []).length ? 'warn' : 'ok';
    const atkState = (A.fast_senders || []).length || A.signups_hour >= 20 ? 'bad' : A.signups_day > Math.max(10, (A.signups_avg_day || 0) * 5) ? 'warn' : 'ok';
    const fakeState = (r?.fake || []).some((f) => f.score >= 6) ? 'bad' : (r?.fake || []).length ? 'warn' : 'ok';
    const spamState = (SP.same_text || []).length ? 'bad' : (SP.new_links || []).length ? 'warn' : 'ok';
    const healthState = H.reports_old > 0 || (H.jobs_failed || []).length ? 'bad' : H.errors_new > 0 || H.reports_open > 0 ? 'warn' : 'ok';
    const cleanable = (D.orphan_push || 0) + (D.old_seen_errors || 0);
    const person = (x, why) => (_jsxs("div", { className: "adm-sv-row", children: [_jsxs("span", { children: [_jsx("b", { "data-raw": "", children: x.username ? `@${x.username}` : 'No username' }), _jsx("small", { "data-raw": "", children: why })] }), blockedSet.has(x.id) ? _jsx("em", { className: "adm-tag", children: "Blocked" }) : _jsx("button", { type: "button", className: "pill-btn danger", onClick: () => onBlock({ id: x.id, username: x.username }, true), children: "Block" })] }, x.id + why));
    const weekly = (runs || []).find((x) => x.kind === 'weekly');
    return (_jsxs("div", { className: "adm-list adm-svc", children: [_jsxs("div", { className: "adm-sv-top", children: [_jsx("button", { type: "button", className: "btn btn-main adm-sv-run", disabled: !!busy, onClick: run, children: busy === 'run' ? 'Running…' : 'Run Service' }), _jsx("small", { children: r ? `${r.old ? 'Last run' : 'Ran'} ${ago(r.at)}` : 'Security, attacks, fake profiles, spam and health, in one go.' })] }), err && _jsx("p", { className: "adm-err", children: err }), note && _jsx("p", { className: "adm-sv-note", children: note }), r && _jsxs(_Fragment, { children: [_jsxs(SvBox, { title: "Security", state: secState, children: [_jsx("p", { children: (S.no_rls || []).length ? `Tables without their rules: ${S.no_rls.join(', ')}` : 'Every table is behind its rules.' }), _jsx("p", { children: (S.loose_functions || []).length ? `Functions to tighten: ${S.loose_functions.join(', ')}` : 'Every privileged function is locked to its place.' }), _jsx("p", { children: openBuckets.length ? `Open file stores that should be closed: ${openBuckets.join(', ')}` : 'Only the stores meant to be open are open (profile pictures, wallpapers).' }), _jsxs("p", { children: [S.admins, " admin", S.admins === 1 ? '' : 's', "."] })] }), _jsxs(SvBox, { title: "Attacks", state: atkState, children: [_jsxs("p", { children: ["Sign-ups: ", A.signups_hour, " in the last hour, ", A.signups_day, " today (usually ", A.signups_avg_day, " a day)."] }), (A.fast_senders || []).length ? (A.fast_senders || []).map((x) => person(x, `${x.n} messages in the last hour`)) : _jsx("p", { children: "Nobody is sending at an unusual speed." })] }), _jsx(SvBox, { title: "Fake profiles", state: fakeState, children: (r.fake || []).length ? r.fake.map((x) => person(x, [!x.display_name && 'no name', x.unanswered > 0 && `${x.unanswered} of ${x.dms} chats never answered`, x.blocked_by > 0 && `blocked by ${x.blocked_by}`, x.reported > 0 && `reported ${x.reported}×`, `joined ${ago(x.created_at)}`].filter(Boolean).join(' · '))) : _jsx("p", { children: "No new account looks fake." }) }), _jsxs(SvBox, { title: "Spam", state: spamState, children: [(SP.same_text || []).map((x) => person(x, `the same words in ${x.rooms} chats today: “${x.body}”`)), (SP.new_links || []).map((x) => person(x, `a new account, ${x.n} links today`)), !(SP.same_text || []).length && !(SP.new_links || []).length && _jsx("p", { children: "No spam found today." })] }), _jsxs(SvBox, { title: "Health", state: healthState, children: [_jsxs("p", { children: ["Errors from devices: ", H.errors_new, " new, ", H.errors_week, " this week."] }), _jsxs("p", { children: ["Reports: ", H.reports_open, " waiting", H.reports_old ? `, ${H.reports_old} for over a day (the Terms promise 24 hours)` : '', "."] }), _jsx("p", { children: (H.jobs_failed || []).length ? `Scheduled jobs that failed today: ${H.jobs_failed.map((j) => `${j.jobname} (${j.n})`).join(', ')}` : 'Every scheduled job ran fine today.' }), _jsxs("p", { children: [H.blocked_accounts, " blocked account", H.blocked_accounts === 1 ? '' : 's', "."] })] }), _jsxs(SvBox, { title: "Data", state: cleanable ? 'warn' : 'ok', children: [_jsxs("p", { children: [D.accounts, " accounts (", D.accounts_week, " this week) \u00B7 ", D.chats, " chats \u00B7 ", Number(D.messages).toLocaleString(), " messages (", D.messages_day, " today)"] }), _jsxs("p", { children: ["Files ", D.files_mb, " MB \u00B7 database ", D.db_mb, " MB"] }), cleanable > 0
                                ? _jsxs("div", { className: "adm-sv-row", children: [_jsxs("span", { children: [_jsxs("b", { children: [cleanable, " things to clean up"] }), _jsxs("small", { children: [D.orphan_push, " notification records of gone accounts, ", D.old_seen_errors, " old errors"] })] }), _jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: clean, children: busy === 'clean' ? 'Cleaning…' : 'Clean Up' })] })
                                : _jsx("p", { children: "Nothing left to clean up." })] })] }), _jsx(SvBox, { title: "Weekly Code Check", state: weekly ? (weekly.report?.state || 'ok') : 'warn', children: weekly
                    ? _jsxs(_Fragment, { children: [_jsxs("p", { children: ["Last check ", ago(weekly.at), "."] }), (weekly.report?.lines || []).map((l, i) => _jsx("p", { "data-raw": "", children: l }, i))] })
                    : _jsx("p", { children: "Every Sunday evening Claude checks the code: the smoke test, the stylesheets, security in the code and the libraries, and fixes what it finds. The first check has not run yet." }) }), _jsxs("div", { className: "adm-sv-bk", children: [_jsxs("div", { className: "adm-sv-top", children: [_jsx("button", { type: "button", className: "btn adm-sv-run", disabled: !!busy, onClick: backup, children: busy === 'backup' ? 'Backing up…' : 'Back Up Now' }), _jsx("small", { children: "Every RoarMe table, kept in the database (the newest 10), one made by itself every night. Supabase keeps its own daily backups too." })] }), (backups || []).map((b) => (_jsxs("div", { className: "adm-sv-row", children: [_jsxs("span", { children: [_jsx("b", { children: new Date(b.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }), _jsxs("small", { children: [b.kind === 'auto' ? 'Nightly' : 'By hand', " \u00B7 ", b.tables, " tables \u00B7 ", Number(b.rows).toLocaleString(), " rows \u00B7 ", fmtBytes(b.bytes)] })] }), _jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: () => download(b), children: busy === `dl${b.id}` ? 'Preparing…' : 'Download' })] }, b.id))), backups && !backups.length && _jsx("p", { className: "muted", children: "No backups yet." })] })] }));
}
/* Admin > RoarTransfer (Alex, 21 Oct): the totals, the last 30 days, the kinds of files, who sends the most, and every
   transfer with who sent it, where, how big, how long it stays and how often it was opened and downloaded.
   roar_admin_transfer_stats and roar_admin_transfers answer only the accounts in roar_admins. */
function AdminTransfers({ q }) {
    const [st, setSt] = useState(null);
    const [list, setList] = useState(null);
    const [more, setMore] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [who, setWho] = useState(null); // one sender picked from the top list
    const load = (person) => {
        setList(null);
        supabase.rpc('roar_admin_transfers', { before: null, lim: PAGE, who: person?.id || null }).then(({ data, error }) => {
            if (error)
                setErr(errText(error));
            else {
                setList(data || []);
                setMore((data || []).length === PAGE);
            }
        });
    };
    useEffect(() => {
        supabase.rpc('roar_admin_transfer_stats').then(({ data, error }) => { if (error)
            setErr(errText(error));
        else
            setSt(data || {}); });
        load(null);
    }, []);
    const loadMore = async () => {
        if (!list?.length)
            return;
        setBusy(true);
        const { data, error } = await supabase.rpc('roar_admin_transfers', { before: list[list.length - 1].created_at, lim: PAGE, who: who?.id || null });
        setBusy(false);
        if (error) {
            setErr(errText(error));
            return;
        }
        setList((l) => [...l, ...(data || [])]);
        setMore((data || []).length === PAGE);
    };
    const pick = (u) => { const next = who?.id === u.id ? null : u; setWho(next); load(next); };
    const shown = (list || []).filter((t) => !q || [t.name, t.username, t.display_name, t.email, t.room_title, t.type].some((x) => (x || '').toLowerCase().includes(q)));
    const days = st?.days || [];
    const peak = Math.max(1, ...days.map((d) => Number(d.bytes || 0)));
    const KIND = { video: 'Video', image: 'Photos', audio: 'Audio', other: 'Other' };
    return (_jsxs("div", { className: "adm-list", children: [err && _jsx("p", { className: "adm-err", children: err }), _jsxs("div", { className: "adm-stats rt-stats", children: [_jsxs("span", { children: [_jsx("b", { children: st ? st.transfers : '…' }), _jsx("small", { children: "Transfers" })] }), _jsxs("span", { children: [_jsx("b", { children: st ? fmtBytes(Number(st.bytes || 0)) : '…' }), _jsx("small", { children: "Sent in all" })] }), _jsxs("span", { children: [_jsx("b", { children: st ? st.senders : '…' }), _jsx("small", { children: "People sending" })] }), _jsxs("span", { children: [_jsx("b", { children: st ? st.active : '…' }), _jsxs("small", { children: ["Live now \u00B7 ", st ? fmtBytes(Number(st.active_bytes || 0)) : '…'] })] }), _jsxs("span", { children: [_jsx("b", { children: st ? st.week : '…' }), _jsxs("small", { children: ["This week \u00B7 ", st ? fmtBytes(Number(st.week_bytes || 0)) : '…'] })] }), _jsxs("span", { children: [_jsx("b", { children: st ? `${st.opens} / ${st.downloads}` : '…' }), _jsx("small", { children: "Opened / downloaded" })] }), _jsxs("span", { children: [_jsx("b", { children: st ? fmtBytes(Number(st.stored_bytes || 0)) : '…' }), _jsxs("small", { children: ["On the server now \u00B7 ", st ? st.stored : '…', " files"] })] }), _jsxs("span", { children: [_jsx("b", { children: st ? fmtBytes(Number(st.biggest || 0)) : '…' }), _jsx("small", { children: "Biggest file" })] }), _jsxs("span", { children: [_jsx("b", { children: st ? `${st.from_chat} / ${st.from_link}` : '…' }), _jsx("small", { children: "From chats / by email" })] })] }), days.length > 0 && (_jsxs("div", { className: "rt-chart", "aria-label": "The last 30 days", children: [_jsx("div", { className: "rt-bars", children: days.map((d) => _jsx("i", { style: { height: `${Math.max(3, (Number(d.bytes || 0) / peak) * 100)}%` }, title: `${day(d.day)}: ${d.n} · ${fmtBytes(Number(d.bytes || 0))}`, className: Number(d.n) ? '' : 'none' }, d.day)) }), _jsx("small", { children: "The last 30 days, by size sent" })] })), (st?.kinds || []).length > 0 && (_jsx("span", { className: "adm-chips rt-kinds", children: st.kinds.map((k) => _jsxs("i", { children: [KIND[k.kind] || k.kind, " \u00B7 ", k.n, " \u00B7 ", fmtBytes(Number(k.bytes || 0))] }, k.kind)) })), (st?.top || []).length > 0 && (_jsxs(_Fragment, { children: [_jsxs("p", { className: "rt-h", children: ["Who sends the most", who ? ' · tap again to show everyone' : ''] }), _jsx("div", { className: "rt-top", children: st.top.map((u) => (_jsxs("button", { type: "button", className: `adm-row rt-sender${who?.id === u.id ? ' on' : ''}`, onClick: () => pick(u), children: [_jsx(Avatar, { src: u.avatar_url, name: u.username ? nameOf(u) : (u.email || '?'), size: 36 }), _jsxs("span", { className: "adm-main", children: [_jsx("b", { children: u.username ? nameOf(u) : (u.email || 'Someone') }), _jsxs("small", { children: [many(u.n, 'transfer'), " \u00B7 ", fmtBytes(Number(u.bytes || 0)), " \u00B7 ", many(u.downloads, 'download'), " \u00B7 last ", day(u.last)] })] })] }, u.id))) })] })), _jsx("p", { className: "rt-h", children: who ? `Sent by ${who.username ? nameOf(who) : who.email}` : 'Every transfer' }), !list && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), list && !shown.length && _jsx("p", { className: "muted", children: "No transfers." }), shown.map((t) => {
                const alive = transferAlive(t);
                return (_jsxs("div", { className: `adm-row${alive ? '' : ' gone'}`, children: [_jsx("span", { className: "adm-ico tr", children: transferIcon(t.type) }), _jsxs("span", { className: "adm-main", children: [_jsx("b", { title: t.name, children: t.name }), _jsxs("small", { children: [t.username ? `@${t.username}` : (t.email || 'Someone'), " \u00B7 ", t.source === 'link' ? 'by email' : t.room_kind === 'group' ? (t.room_title || 'a group') : 'a private chat', " \u00B7 ", day(t.created_at)] })] }), _jsxs("span", { className: "adm-chips", children: [_jsx("i", { children: fmtBytes(Number(t.size || 0)) }), _jsx("i", { className: alive ? 'tr' : 'gone', children: t.deleted ? 'Deleted' : t.stopped ? 'Stopped' : alive ? `until ${day(t.expires)}` : 'Expired' }), _jsxs("i", { children: [Number(t.opens || 0), " opened \u00B7 ", Number(t.downloads || 0), " downloaded"] })] })] }, t.path));
            }), more && !q && _jsx("button", { type: "button", className: "btn adm-more", disabled: busy, onClick: loadMore, children: busy ? 'Loading…' : 'More' })] }));
}
/* Admin > Wallpapers (Alex, 22 Oct: "upload more, change them, and see the ones there are now"): every wallpaper in the
   order people see it, the built-in ones too. Add Photos uploads one or more (made smaller first, up to 2560 px); on each:
   its name, up and down, Hide (people no longer see it; a chat that has it keeps it), Replace the photo, and Delete for an
   uploaded one. supabase/wallpapers.sql lets only the accounts in roar_admins change any of it. */
const BUILT_IN = ['soft', 'dots', 'grid', 'night', 'ocean', 'dusk', 'forest', 'ember'];
const HIDE_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M3 3l18 18" }), _jsx("path", { d: "M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" }), _jsx("path", { d: "M9.9 9.9a3 3 0 0 0 4.2 4.2" })] }), 17);
const SWAP_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 8h13l-3-3" }), _jsx("path", { d: "M20 16H7l3 3" })] }), 17);
// the sign-in and sign-up page's background, for everyone (Alex, 26 Nov): a photo of one's own, or the built-in streaks
function AuthBgBox() {
    const now = useAuthBg();
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const pick = useRef(null);
    const run = async (fn) => { setBusy(true); setErr(''); try {
        await fn();
    }
    catch (e) {
        setErr(errText(e));
    } setBusy(false); };
    const put = (file) => run(async () => {
        const img = await shrinkImage(file, 2560, 0.86);
        const ext = (img.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        const path = `auth/${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from(WALL_BUCKET).upload(path, img, { contentType: img.type, cacheControl: '31536000' });
        if (error)
            throw error;
        await setAuthBg(path);
    });
    const back = () => { if (window.confirm('Use the original background on the sign-in page again?'))
        run(() => setAuthBg(null)); };
    const look = { backgroundImage: `url("${now || AUTH_DEFAULT}")` };
    return (_jsxs("div", { className: "adm-abg", children: [_jsx("div", { className: "adm-abg-pic", style: look, "aria-label": "On a phone" }), _jsx("div", { className: "adm-abg-pic wide", style: look, "aria-label": "On a computer" }), _jsxs("div", { className: "adm-abg-txt", children: [_jsx("strong", { children: "Sign-in Background" }), _jsx("small", { children: now ? 'Your photo, on the sign-in and sign-up page for everyone.' : 'The original streaks. Pick a photo to show it to everyone on the sign-in and sign-up page.' }), err && _jsx("small", { className: "adm-err", children: err }), _jsxs("div", { className: "adm-abg-acts", children: [_jsx("button", { type: "button", className: "btn btn-main", disabled: busy, onClick: () => pick.current?.click(), children: busy ? 'Uploading…' : now ? 'Change Picture' : 'Choose Picture' }), now && _jsx("button", { type: "button", className: "btn", disabled: busy, onClick: back, children: "Use the Original" })] }), _jsx("input", { ref: pick, type: "file", accept: "image/jpeg,image/png,image/webp,image/avif", hidden: true, onChange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f)
                            put(f); } })] })] }));
}
function AdminWalls() {
    const walls = useWalls(true);
    const [busy, setBusy] = useState('');
    const [err, setErr] = useState('');
    const [names, setNames] = useState({});
    const pickRef = useRef(null);
    const swapRef = useRef(null);
    const swapKey = useRef('');
    const run = async (what, fn) => {
        setBusy(what);
        setErr('');
        try {
            await fn();
        }
        catch (e) {
            setErr(errText(e));
        }
        await loadWalls();
        setBusy('');
    };
    const put = async (key, file) => {
        const img = await shrinkImage(file, 2560, 0.86);
        const ext = (img.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        const path = `${key}/${Date.now()}.${ext}`;
        const { error } = await supabase.storage.from(WALL_BUCKET).upload(path, img, { contentType: img.type, cacheControl: '31536000' });
        if (error)
            throw error;
        return path;
    };
    const add = (files) => run('add', async () => {
        let pos = walls.reduce((m, w) => Math.max(m, w.position), -1);
        for (const f of files) {
            if (!/^image\//.test(f.type))
                continue;
            const key = `img-${crypto.randomUUID().slice(0, 8)}`;
            const path = await put(key, f);
            const name = f.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Wallpaper';
            const { error } = await supabase.from('roar_wallpapers').insert({ key, name, path, position: ++pos });
            if (error)
                throw error;
        }
    });
    const swap = (w, file) => run(w.key, async () => {
        const path = await put(w.key, file);
        const { error } = await supabase.from('roar_wallpapers').update({ path, updated_at: new Date().toISOString() }).eq('key', w.key);
        if (error)
            throw error;
        if (w.path)
            await supabase.storage.from(WALL_BUCKET).remove([w.path]);
    });
    const patch = (w, fields) => run(w.key, async () => {
        const { error } = await supabase.from('roar_wallpapers').update({ ...fields, updated_at: new Date().toISOString() }).eq('key', w.key);
        if (error)
            throw error;
    });
    const rename = (w) => {
        const name = (names[w.key] ?? w.name).trim().slice(0, 40);
        if (!name || name === w.name) {
            setNames((n) => ({ ...n, [w.key]: undefined }));
            return;
        }
        patch(w, { name }).then(() => setNames((n) => ({ ...n, [w.key]: undefined })));
    };
    const move = (i, d) => {
        const j = i + d;
        if (j < 0 || j >= walls.length)
            return;
        const order = walls.map((w) => w.key);
        [order[i], order[j]] = [order[j], order[i]];
        run(walls[i].key, async () => {
            for (const [n, key] of order.entries()) {
                const w = walls.find((x) => x.key === key);
                if (w.position !== n) {
                    const { error } = await supabase.from('roar_wallpapers').update({ position: n }).eq('key', key);
                    if (error)
                        throw error;
                }
            }
        });
    };
    const remove = (w) => {
        if (!window.confirm(`Delete the wallpaper "${w.name}" for good? A chat that uses it goes back to plain.`))
            return;
        run(w.key, async () => {
            const { error } = await supabase.from('roar_wallpapers').delete().eq('key', w.key);
            if (error)
                throw error;
            if (w.path)
                await supabase.storage.from(WALL_BUCKET).remove([w.path]);
        });
    };
    const shown = walls.filter((w) => !w.hidden).length;
    return (_jsxs("div", { className: "adm-list", children: [_jsx(AuthBgBox, {}), err && _jsx("p", { className: "adm-err", children: err }), _jsxs("div", { className: "adm-walls-head", children: [_jsxs("span", { className: "muted", children: [walls.length, " wallpapers \u00B7 ", shown, " shown to people"] }), _jsxs("button", { type: "button", className: "btn btn-main adm-walls-add", disabled: busy === 'add', onClick: () => pickRef.current?.click(), children: [I.image, _jsx("span", { children: busy === 'add' ? 'Uploading…' : 'Add Photos' })] }), _jsx("input", { ref: pickRef, type: "file", accept: "image/jpeg,image/png,image/webp,image/gif,image/avif", multiple: true, hidden: true, onChange: (e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length)
                            add(f); } }), _jsx("input", { ref: swapRef, type: "file", accept: "image/jpeg,image/png,image/webp,image/gif,image/avif", hidden: true, onChange: (e) => { const f = e.target.files[0]; e.target.value = ''; const w = walls.find((x) => x.key === swapKey.current); if (f && w)
                            swap(w, f); } })] }), _jsx("div", { className: "adm-walls", children: walls.map((w, i) => (_jsxs("div", { className: `adm-wall${w.hidden ? ' off' : ''}${busy === w.key ? ' busy' : ''}`, children: [_jsxs("div", { className: `wall-tile adm-wall-pic${w.path ? ' img' : ''}`, "data-bg": w.key, style: w.path ? { backgroundImage: `url("${wallUrl(w.path)}")` } : undefined, children: [_jsx("i", { className: "wall-b", children: "Hi!" }), _jsx("i", { className: "wall-b mine", children: "Hello \uD83D\uDC4B" }), w.hidden && _jsx("em", { className: "adm-tag", children: "Hidden" })] }), _jsx("input", { className: "input adm-wall-name", value: names[w.key] ?? w.name, maxLength: 40, "aria-label": "Name", onChange: (e) => setNames((n) => ({ ...n, [w.key]: e.target.value })), onBlur: () => rename(w), onKeyDown: (e) => { if (e.key === 'Enter')
                                e.currentTarget.blur(); } }), _jsxs("span", { className: "adm-wall-acts", children: [_jsx("button", { type: "button", className: "adm-act", disabled: !!busy || i === 0, onClick: () => move(i, -1), title: "Move up", "aria-label": "Move up", children: I.up }), _jsx("button", { type: "button", className: "adm-act", disabled: !!busy || i === walls.length - 1, onClick: () => move(i, 1), title: "Move down", "aria-label": "Move down", children: I.down }), _jsx("button", { type: "button", className: `adm-act${w.hidden ? ' on' : ''}`, disabled: !!busy, onClick: () => patch(w, { hidden: !w.hidden }), title: w.hidden ? 'Show' : 'Hide', "aria-label": w.hidden ? 'Show' : 'Hide', children: w.hidden ? I.eye : HIDE_I }), _jsx("button", { type: "button", className: "adm-act", disabled: !!busy, onClick: () => { swapKey.current = w.key; swapRef.current?.click(); }, title: w.path ? 'Replace photo' : 'Use a photo', "aria-label": "Replace photo", children: SWAP_I }), !BUILT_IN.includes(w.key) && _jsx("button", { type: "button", className: "adm-act del", disabled: !!busy, onClick: () => remove(w), title: "Delete", "aria-label": "Delete", children: I.trash })] })] }, w.key))) })] }));
}
