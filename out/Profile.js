import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { tmlWord } from './tml.js';
import { batteryText } from './battery.js';
import { errText, fold, fileLink, thumbOf, fmtBytes, lastSeenText, nameOf, statusOf, supabase, timeOf, picLink } from './lib.js';
import { Avatar, CropModal, I, Modal, OnTop, svg, useSeen, useTabSwipe } from './ui.js';
import { AudioNote, MediaViewer, MusicTile, isAudioFile } from './extras.js';
import { SOUNDS, chime } from './prefs.js';
import { CopyLink } from './transfer.js';
import { locale } from './i18n.js';
import { ContactEdit } from './contactCard.js';
import { useNameMarks } from './fancy.js';
import { startGroupCall } from './groupcall.js';
import { HubMemberBox } from './hub.js';
import { GroupEndBox } from './groupEnd.js';
const URL_RE = /\bhttps?:\/\/[^\s<>"']+/gi;
const monthOf = (iso) => new Date(iso).toLocaleDateString(locale(), { month: 'long', year: 'numeric' }).toUpperCase();
const isVideo = (m) => /^video\//.test(m.file?.type || '');
const isGif = (m) => /gif/.test(m.file?.type || '');
const isAudio = (m) => m.kind === 'file' && isAudioFile(m.file);
/* A chat's card, as in Telegram (Alex, 16 Oct): the big picture, the name, last seen, Message · Call ·
   Video · More, what we know about the person, and everything shared in the chat by kind. */
// a group member's admin button (Alex, 15 Nov: "round icons"): a shield with a star; lit while they are an admin
// earlier messages: a clock with the hands turned back
const CLOCK_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M3.5 12a8.5 8.5 0 1 0 2.5-6" }), _jsx("path", { d: "M3 4.5V8h3.5" }), _jsx("path", { d: "M12 7.5V12l3 2" })] }), 18);
const ADMIN_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M12 3 4.5 6v5.2c0 4.6 3.1 8.6 7.5 9.8 4.4-1.2 7.5-5.2 7.5-9.8V6z" }), _jsx("path", { d: "m12 8.3 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" })] }), 18);
// the Mute menu's signs (Alex, 15 Nov, from Telegram's): a bell with a z, a speaker crossed or sounding, two sliders
const MUTE_FOR_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M6 16V11a6 6 0 0 1 9-5.2M18 11v5l1.5 2h-15" }), _jsx("path", { d: "M10 20a2 2 0 0 0 4 0M15.5 3h4l-4 4.5h4" })] }), 22);
const SOUND_OFF_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 9.5h3l4.5-4v13L7 14.5H4z" }), _jsx("path", { d: "M3 3l18 18" })] }), 22);
const SOUND_ON_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 9.5h3l4.5-4v13L7 14.5H4z" }), _jsx("path", { d: "M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" })] }), 22);
const CUSTOM_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 7h9M17 7h3M4 17h3M11 17h9" }), _jsx("circle", { cx: "15", cy: "7", r: "2" }), _jsx("circle", { cx: "9", cy: "17", r: "2" })] }), 22);
const BAN_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", "aria-hidden": "true", children: [_jsx("circle", { cx: "12", cy: "12", r: "8.5" }), _jsx("path", { d: "M6 6l12 12" })] });
export default function Profile({ room, me, people, title, other, rooms, titleOf, toast, onClose, onChanged, onLeft, onMessage, onOpenRoom, loadPeople, blocked, onBlocks, onCall, inline = false }) {
    const group = room.kind === 'group';
    const admin = room.role === 'admin';
    // Import from Telegram needs a computer (the export folder is made by Telegram Desktop); in a group, an admin
    const canImport = (!group || admin) && typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches && window.innerWidth > 760;
    const canName = group && admin;
    const [items, setItems] = useState(null);
    const [links, setLinks] = useState([]);
    const [tab, setTab] = useState(group ? 'members' : 'media');
    const [more, setMore] = useState(false);
    const bodyRef = useRef(null);
    // Telegram's way (Alex, 15 Nov): scrolled down to the tabs, the big head folds into a small bar on top (the name, how
    // many of this tab, search) and the tabs stay under it, so the list fills the screen
    const pfRef = useRef(null);
    const tabsRef = useRef(null);
    const [docked, setDocked] = useState(false);
    useEffect(() => {
        const pf = pfRef.current;
        let sc = pf?.parentElement;
        while (sc && sc !== document.body && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY))
            sc = sc.parentElement;
        if (!sc || !tabsRef.current)
            return;
        const check = () => { const t = tabsRef.current; if (t)
            setDocked(t.getBoundingClientRect().top - sc.getBoundingClientRect().top <= (pf.querySelector('.pf-dock')?.offsetHeight || 64) + 2); };
        check();
        sc.addEventListener('scroll', check, { passive: true });
        return () => sc.removeEventListener('scroll', check);
    }, []);
    const [autoOpen, setAutoOpen] = useState(false);
    const AUTO = [[null, 'Off'], [24, 'After 1 day'], [168, 'After 1 week'], [720, 'After 1 month']];
    // the chat does these itself (Chat.jsx listens for roarme-roomact): the profile closes and hands them over
    const toChat = (what, arg) => { setMore(false); onClose(); setTimeout(() => window.dispatchEvent(new CustomEvent('roarme-roomact', { detail: { what, arg, fromProfile: true } })), 80); };
    const shareContact = async () => {
        setMore(false);
        const text = `${title} is on RoarMe: @${other.username}`;
        try {
            if (navigator.share) {
                await navigator.share({ text });
                return;
            }
        }
        catch {
            return;
        }
        try {
            await navigator.clipboard.writeText(`@${other.username}`);
            toast('Username copied');
        }
        catch { /* nothing to do */ }
    };
    const [viewer, setViewer] = useState(null);
    const [name, setName] = useState(room.title);
    const marks = useNameMarks(name, setName);
    const [adding, setAdding] = useState(false);
    // the Mute button's menu (Alex, 15 Nov, from Telegram's): for a while, quiet, this chat's own sound, for ever
    const [muteOpen, setMuteOpen] = useState(false);
    const [soundsOpen, setSoundsOpen] = useState(false); // More > Notifications and Sounds: this chat's sound on / off and its tone
    const [vcOpen, setVcOpen] = useState(false); // a group's Video Chat: start one now, or schedule one
    const [muteSub, setMuteSub] = useState('');
    const [own, setOwn] = useState({});
    useEffect(() => {
        supabase.from('roar_members').select('*').eq('room_id', room.room_id).eq('user_id', me.id).maybeSingle().then(({ data }) => setOwn(data || {}));
    }, [room.room_id, room.muted, me.id]);
    const closeMute = () => { setMuteOpen(false); setMuteSub(''); };
    const muteFor = (hours, off = false) => { closeMute(); window.dispatchEvent(new CustomEvent('roarme-mute', { detail: { room_id: room.room_id, hours, off } })); setTimeout(onChanged, 400); };
    const setOwnPref = async (patch, done) => {
        const { error } = await supabase.from('roar_members').update(patch).eq('room_id', room.room_id).eq('user_id', me.id);
        if (error) {
            setErr(/column/i.test(error.message || '') ? 'This needs one more step on the server (supabase/mute-more.sql).' : errText(error));
            return;
        }
        setOwn((o) => ({ ...o, ...patch }));
        onChanged();
        toast(done);
    };
    const mutedTill = room.muted && own.muted_until && new Date(own.muted_until) > new Date() ? new Date(own.muted_until) : null;
    const [q, setQ] = useState('');
    const [hits, setHits] = useState([]);
    const [err, setErr] = useState('');
    const [busyPic, setBusyPic] = useState(false);
    const [editing, setEditing] = useState(false); // my name and note for them
    const picRef = useRef(null);
    // a new picture: the group's (anyone in it), or my own one for a friend who has none (only I see it)
    const [cropFile, setCropFile] = useState(null); // the picture being adjusted before it is saved
    const pickPic = async (file) => {
        setCropFile(null);
        if (!file)
            return;
        setBusyPic(true);
        setErr('');
        try {
            const path = `${me.id}/${group ? `group-${room.room_id}` : `contact-${other.id}`}-${Date.now()}.jpg`;
            const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: 'image/jpeg' });
            if (up.error)
                throw up.error;
            const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl;
            const { error } = group
                ? await supabase.rpc('roar_set_group_photo', { r: room.room_id, url })
                : await supabase.from('roar_contacts').upsert({ owner: me.id, person: other.id, photo_url: url, updated_at: new Date().toISOString() });
            if (error)
                throw error;
            if (group)
                onChanged();
            else
                loadPeople([other.id]);
            toast(group ? 'Group photo changed' : 'Photo set, only you see it');
        }
        catch (e) {
            setErr(errText(e));
        }
        setBusyPic(false);
    };
    const dropMyPhoto = async () => {
        setMore(false);
        const { error } = await supabase.from('roar_contacts').update({ photo_url: '' }).eq('owner', me.id).eq('person', other.id);
        if (error)
            setErr(errText(error));
        else {
            loadPeople([other.id]);
            toast('Your photo for them is gone');
        }
    };
    const canPic = group || !!other; // my own photo for someone, over theirs too: only I see it
    const dropGroupPhoto = async () => {
        setMore(false);
        if (!window.confirm('Remove the group photo?'))
            return;
        const { error } = await supabase.rpc('roar_set_group_photo', { r: room.room_id, url: '' });
        if (error)
            setErr(errText(error));
        else {
            onChanged();
            toast('Group photo removed');
        }
    };
    const block = async () => {
        setMore(false);
        if (blocked) {
            const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', other.id);
            if (error)
                setErr(errText(error));
            else {
                onBlocks();
                toast(`${nameOf(other)} unblocked`);
            }
            return;
        }
        if (!window.confirm(`Block ${nameOf(other)}? They will not be able to message or call you, or add you to groups.`))
            return;
        const { error } = await supabase.from('roar_blocks').insert({ blocker: me.id, blocked: other.id });
        if (error)
            setErr(errText(error));
        else {
            onBlocks();
            toast(`${nameOf(other)} blocked`);
        }
    };
    const deleteGroup = async () => {
        setMore(false);
        if (!window.confirm(`Delete ${title} for everyone, with all its messages?`))
            return;
        const { error } = await supabase.rpc('roar_delete_group', { r: room.room_id });
        if (error)
            setErr(errText(error));
        else {
            toast('Group deleted');
            onLeft();
        }
    };
    // who is an admin (Alex, 18 Oct): an admin makes others admins or takes it back (supabase/admins.sql)
    const [roles, setRoles] = useState({});
    // the three chats of a PROjects group: an admin chooses who sees which (supabase/project-channels.sql, Alex 22 Nov)
    const [chans, setChans] = useState({});
    // who sees the group's earlier messages (Alex, 23 Nov; supabase/history.sql): null history_from = sees them
    const [hist, setHist] = useState({});
    const [showOld, setShowOld] = useState(true);
    const flipHist = async (p) => {
        const sees = !!hist[p.id];
        setHist((h) => ({ ...h, [p.id]: !sees }));
        const { error } = await supabase.rpc('roar_set_history', { r: room.room_id, u: p.id, sees: !sees });
        if (error) {
            setErr(errText(error));
            loadRoles();
        }
        else
            toast(!sees ? `${nameOf(p)} sees earlier messages` : `${nameOf(p)} sees only messages from when they joined`);
    };
    const flipChan = async (p, k) => {
        const had = chans[p.id] || ['prod'];
        const next = had.includes(k) ? had.filter((x) => x !== k) : [...had, k];
        setChans((c) => ({ ...c, [p.id]: next }));
        const { error } = await supabase.rpc('roar_set_channels', { r: room.room_id, u: p.id, chans: next });
        if (error) {
            setErr(errText(error));
            loadRoles();
        }
    };
    const loadRoles = async () => {
        if (!group)
            return;
        const { data } = await supabase.from('roar_members').select('*').eq('room_id', room.room_id);
        setRoles(Object.fromEntries((data || []).map((x) => [x.user_id, x.role])));
        setChans(Object.fromEntries((data || []).map((x) => [x.user_id, x.channels || ['prod']])));
        setHist(Object.fromEntries((data || []).map((x) => [x.user_id, !x.history_from])));
    };
    useEffect(() => { loadRoles(); }, [room.room_id, (room.members || []).length]); // eslint-disable-line react-hooks/exhaustive-deps
    const setAdmin = async (p, on) => {
        const { error } = await supabase.rpc('roar_set_admin', { r: room.room_id, person: p.id, admin: on });
        if (error) {
            setErr(errText(error));
            return;
        }
        loadRoles();
        if (p.id === me.id)
            onChanged();
        toast(on ? `${nameOf(p)} is now an admin` : p.id === me.id ? 'You are no longer an admin' : `${nameOf(p)} is no longer an admin`);
    };
    const removeMember = async (p) => {
        if (!window.confirm(`Remove ${nameOf(p)} from ${title}?`))
            return;
        const { error } = await supabase.rpc('roar_remove_member', { r: room.room_id, person: p.id });
        if (error)
            setErr(errText(error));
        else {
            onChanged();
            toast(`${nameOf(p)} removed`);
        }
    };
    useEffect(() => {
        let alive = true;
        const tries = { n: 0 };
        const run = () => Promise.all([
            supabase.from('roar_messages').select('id, user_id, kind, file, created_at').eq('room_id', room.room_id).in('kind', ['image', 'file', 'voice']).is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
            supabase.from('roar_messages').select('id, user_id, body, created_at').eq('room_id', room.room_id).ilike('body', '%http%').is('deleted_at', null).order('created_at', { ascending: false }).limit(300),
        ]).then(([a, b]) => {
            if (!alive)
                return;
            // a load cut by the network (the phone locked meanwhile) is tried again quietly, never shown as an error
            if (a.error && /Load failed|Failed to fetch|NetworkError/i.test(a.error.message || '') && tries.n++ < 3) {
                setTimeout(() => { if (alive)
                    run(); }, 1500);
                return;
            }
            if (a.error)
                setErr(errText(a.error));
            setItems(a.data || []);
            setLinks((b.data || []).flatMap((m) => (m.body.match(URL_RE) || []).map((url, i) => ({ id: `${m.id}-${i}`, url, at: m.created_at, by: m.user_id }))));
        });
        run();
        return () => { alive = false; };
    }, [room.room_id]);
    const sets = useMemo(() => {
        // RoarTransfer files have their own tab (Alex, 17 Oct: "Files" became "Transfers"); other files sit under them
        const all = items || [];
        const isTr = (m) => m.file?.bucket === 'roar-transfers';
        const list = all.filter((m) => !isTr(m));
        return {
            transfers: all.filter(isTr),
            media: list.filter((m) => (m.kind === 'image' && !isGif(m)) || isVideo(m)),
            files: list.filter((m) => m.kind === 'file' && !isVideo(m) && !isAudio(m) && !isGif(m)),
            music: list.filter(isAudio),
            voice: list.filter((m) => m.kind === 'voice'),
            gifs: list.filter(isGif),
        };
    }, [items]);
    const common = useMemo(() => (group || !other ? [] : rooms.filter((r) => r.kind === 'group' && (r.members || []).includes(other.id))), [rooms, group, other]);
    // people to add to a group: the people I talk to come first, from the first letter (Alex, 22 Nov: "it should suggest
    // the people I have talked to, with the first letter"); with nothing typed, the ones I talked to last. The server's
    // search joins in from the second letter
    const known = useMemo(() => {
        const ids = [];
        for (const r of [...(rooms || [])].sort((x, y) => String(y.last_message_at || '').localeCompare(String(x.last_message_at || '')))) {
            if (r.kind !== 'direct')
                continue;
            const o = (r.members || []).find((id) => id !== me.id);
            if (o && !ids.includes(o))
                ids.push(o);
        }
        return ids.map((id) => people[id]).filter((p) => p && p.username && p.username !== '…');
    }, [rooms, people, me.id]);
    useEffect(() => {
        if (!adding) {
            setHits([]);
            return;
        }
        const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '');
        const inRoom = (p) => !(room.members || []).includes(p.id);
        const f = fold(t);
        const local = known.filter(inRoom).filter((p) => !f || fold(nameOf(p)).split(/\s+/).some((w) => w.startsWith(f)) || fold(nameOf(p)).startsWith(f) || fold(p.username).startsWith(f)).slice(0, t ? 20 : 8);
        setHits(local);
        if (t.length < 2)
            return;
        let alive = true;
        const id = setTimeout(async () => {
            const { data } = await supabase.from('roar_people').select('id, username, display_name, avatar_url, last_seen').or(`username.ilike.${t.toLowerCase()}%,display_name.ilike.%${t}%`).neq('id', me.id).limit(20);
            if (alive)
                setHits([...local, ...(data || []).filter((p) => inRoom(p) && !local.some((x) => x.id === p.id))].slice(0, 20));
        }, 220);
        return () => { alive = false; clearTimeout(id); };
    }, [q, adding, me.id, room.members, known]);
    const setMine = async (patch, done) => {
        setMore(false);
        const { error } = await supabase.from('roar_members').update(patch).eq('room_id', room.room_id).eq('user_id', me.id);
        if (error)
            setErr(errText(error));
        else {
            onChanged();
            toast(done);
        }
    };
    const rename = async () => {
        if (!name.trim() || name.trim() === room.title)
            return;
        const { error } = await supabase.from('roar_rooms').update({ title: name.trim() }).eq('id', room.room_id);
        if (error)
            setErr(errText(error));
        else
            onChanged();
    };
    const add = async (p) => {
        const { error } = await supabase.rpc('roar_add_members', { r: room.room_id, people: [p.id] });
        if (!error && admin && !showOld)
            await supabase.rpc('roar_set_history', { r: room.room_id, u: p.id, sees: false });
        if (error)
            setErr(errText(error));
        else {
            loadRoles();
            loadPeople([p.id]);
            onChanged();
            setHits((h) => h.filter((x) => x.id !== p.id));
            toast(`${nameOf(p)} added`);
        }
    };
    // Add All Team (Alex, 26 Nov, supabase/hub-team.sql): a project group takes my Hub Members only when I ask
    const [team, setTeam] = useState(null);
    useEffect(() => {
        if (!admin || !room.project)
            return;
        supabase.from('roar_hub_members').select('member').eq('owner', me.id).then(({ data }) => setTeam((data || []).map((x) => x.member)));
    }, [admin, room.project, me.id]);
    const teamOut = (team || []).filter((u) => !(room.members || []).includes(u));
    const addTeam = async () => {
        const { data, error } = await supabase.rpc('roar_add_hub_team', { r: room.room_id });
        if (error) {
            setErr(errText(error));
            return;
        }
        loadRoles();
        loadPeople(teamOut);
        onChanged();
        toast(data ? `${data} added` : 'Everyone is in already');
    };
    const leave = async () => {
        setMore(false);
        if (!window.confirm(`Leave ${title}?`))
            return;
        const { error } = await supabase.rpc('roar_leave', { r: room.room_id });
        if (error)
            setErr(errText(error));
        else
            onLeft();
    };
    const openMedia = async (n) => {
        const list = sets.media;
        const shown = await Promise.all(list.map(async (m) => ({ url: await fileLink(m.file), type: m.file?.type, name: m.file?.name })));
        setViewer({ items: shown, index: n });
    };
    const openFile = async (m) => { const u = await fileLink(m.file); if (u)
        window.open(u, '_blank', 'noopener'); };
    const copy = async (s, what) => { try {
        await navigator.clipboard.writeText(s);
        toast(what);
    }
    catch {
        toast('Copy did not work here');
    } };
    const members = (room.members || []).map((id) => people[id] || { id, username: '…' });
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
        .filter(([k, , n]) => k === 'members' || items === null || n > 0);
    const DOCK_WORDS = { members: ['member', 'members'], media: ['photo or video', 'photos and videos'], transfers: ['transfer', 'transfers'], files: ['file', 'files'], links: ['link', 'links'], music: ['music file', 'music files'], voice: ['voice message', 'voice messages'], gifs: ['GIF', 'GIFs'], groups: ['group in common', 'groups in common'] };
    const dockN = tabs.find(([k]) => k === tab)?.[2] || 0;
    const dockSub = `${dockN.toLocaleString(locale())} ${(DOCK_WORDS[tab] || ['', ''])[dockN === 1 ? 0 : 1]}`;
    // the media grid, one header per month
    const byMonth = useMemo(() => {
        const out = [];
        sets.media.forEach((m, n) => {
            const k = monthOf(m.created_at);
            if (!out.length || out[out.length - 1].k !== k)
                out.push({ k, list: [] });
            out[out.length - 1].list.push({ m, n });
        });
        return out;
    }, [sets.media]);
    const row = (m, icon, label, sub, onClick) => (_jsxs("button", { type: "button", className: "pf-row", onClick: onClick, children: [_jsx("span", { className: "pf-row-ico", children: icon }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: label }), _jsx("small", { children: sub })] })] }, m.id));
    const when = (iso) => `${new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })} · ${timeOf(iso)}`;
    // the chosen tab was empty and is gone: the first that has something
    useEffect(() => { if (tabs.length && !tabs.some(([k]) => k === tab))
        setTab(tabs[0][0]); }, [tabs.map(([k]) => k).join(), tab]); // eslint-disable-line react-hooks/exhaustive-deps
    useTabSwipe(bodyRef, tabs.map(([k]) => k), tab, setTab);
    return (_jsxs(Modal, { title: "", onClose: onClose, wide: true, page: true, inline: inline, children: [_jsxs("div", { className: `pf${docked ? ' pf-docked' : ''}`, ref: pfRef, children: [_jsxs("div", { className: "pf-dock", "aria-hidden": !docked, children: [_jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Back", tabIndex: docked ? 0 : -1, children: _jsx("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("path", { d: "M15 5l-7 7 7 7" }) }) }), _jsxs("span", { className: "pf-dock-title", children: [_jsx("b", { children: title }), _jsx("small", { children: dockSub })] }), _jsx("button", { type: "button", className: "round", onClick: () => { onClose(); window.dispatchEvent(new CustomEvent('roarme-find', { detail: { fromProfile: true } })); }, "aria-label": "Search", tabIndex: docked ? 0 : -1, children: I.search })] }), _jsxs("div", { className: `pf-head${(group ? room.avatar_url : other?.avatar_url) ? ' has-photo' : ''}`, children: [(group ? room.avatar_url : other?.avatar_url) && _jsx("i", { className: "pf-hero", "aria-hidden": "true", style: { backgroundImage: `url("${(group ? room.avatar_url : other?.avatar_url)}")` } }), _jsx("button", { type: "button", className: "pf-back", onClick: onClose, "aria-label": "Back", children: _jsx("svg", { viewBox: "0 0 24 24", width: "24", height: "24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: _jsx("path", { d: "M15 5l-7 7 7 7" }) }) }), (!group ? !!other : canPic) && _jsx("button", { type: "button", className: "pf-edit", onClick: () => (!group ? setEditing(true) : picRef.current?.click()), children: "Edit" }), _jsxs("div", { className: "pf-top", children: [canPic
                                        ? (_jsxs("button", { type: "button", className: `pf-pic${busyPic ? ' busy' : ''}`, onClick: () => picRef.current?.click(), title: group ? 'Change the group photo' : 'Set a photo for them, only you see it', children: [_jsx(Avatar, { src: group ? room.avatar_url : other?.avatar_url, name: title, size: 112, group: group }), _jsx("span", { className: "pf-pic-cam", children: I.camera })] }))
                                        : _jsx(Avatar, { src: group ? room.avatar_url : other?.avatar_url, name: title, size: 112, group: group }), _jsx("input", { ref: picRef, type: "file", accept: "image/*", hidden: true, onChange: (e) => { setCropFile(e.target.files?.[0] || null); e.target.value = ''; } }), soundsOpen && (_jsx(Modal, { title: "Notifications and Sounds", onClose: () => setSoundsOpen(false), children: _jsxs("div", { className: "ns", children: [_jsx("p", { className: "ns-sec", children: "Sound" }), _jsxs("div", { className: "ns-box", children: [_jsxs("button", { type: "button", className: "ns-row", onClick: () => own.silent && setOwnPref({ silent: false }, 'Sound on for this chat'), children: [_jsx("span", { children: "With Sound" }), !own.silent && _jsx("i", { children: I.check })] }), _jsxs("button", { type: "button", className: "ns-row", onClick: () => !own.silent && setOwnPref({ silent: true }, 'Notifications come quietly'), children: [_jsx("span", { children: "Without Sound" }), own.silent && _jsx("i", { children: I.check })] })] }), _jsx("p", { className: "ns-note", children: "Without sound, notifications from this chat still come, quietly." }), _jsx("p", { className: "ns-sec", children: "Tone" }), _jsx("div", { className: `ns-box${own.silent ? ' off' : ''}`, children: [['', 'Default'], ...SOUNDS.map(([k, l]) => [k, l])].map(([k, l]) => (_jsxs("button", { type: "button", className: "ns-row", disabled: !!own.silent, onClick: () => { if (k)
                                                            chime(k); setOwnPref({ sound: k || null }, k ? `${l} for this chat` : 'Default sound for this chat'); }, children: [_jsx("span", { children: l }), (own.sound || '') === k && _jsx("i", { children: I.check })] }, k || 'def'))) }), _jsx("p", { className: "ns-note", children: "Default is the sound chosen in Settings, Notifications and Sounds." })] }) })), cropFile && _jsx(CropModal, { file: cropFile, title: group ? 'Group photo' : `Your photo for ${title}`, onDone: pickPic, onClose: () => setCropFile(null) }), editing && other && _jsx(ContactEdit, { me: me, other: other, blocked: blocked, onBlock: () => { setEditing(false); block(); }, onClose: () => setEditing(false), onSaved: () => { setEditing(false); loadPeople([other.id]); toast('Saved, only you see it'); }, onPhoto: () => { setEditing(false); picRef.current?.click(); }, onDropPhoto: dropMyPhoto }), canName
                                        ? _jsxs("span", { className: "name-row pf-name-row", children: [_jsx("input", { ...marks.inputProps, className: "pf-name-edit", value: name, onChange: (e) => setName(e.target.value), onBlur: (e) => { marks.inputProps.onBlur(e); rename(); }, onKeyDown: (e) => { if (e.key === 'Enter')
                                                        e.currentTarget.blur(); }, title: "Rename the group" }), marks.bar] })
                                        : _jsx("h2", { className: "pf-name", children: tmlWord(title) }), _jsx("p", { className: "pf-sub", children: group ? `${members.length} members` : [statusOf(other), lastSeenText(other), batteryText(other)].filter(Boolean).join(' · ') || ' ' }), !group && other?.nickname && _jsx("p", { className: "pf-sub pf-real", children: `Their name: ${other.real_name || `@${other.username}`}` })] }), _jsxs("div", { className: "pf-acts", children: [_jsxs("button", { type: "button", className: "pf-a-msg", onClick: onMessage, children: [I.chats, _jsx("span", { children: "Message" })] }), _jsxs("button", { type: "button", onClick: () => (group ? (onClose(), startGroupCall(room.room_id, false)) : onCall ? onCall(false) : toast('Calls are for chats between two people')), children: [I.phone, _jsx("span", { children: "Call" })] }), _jsxs("button", { type: "button", className: vcOpen ? 'on' : '', onClick: () => (group ? setVcOpen((v) => !v) : onCall ? onCall(true) : toast('Calls are for chats between two people')), "aria-haspopup": group ? 'menu' : undefined, children: [I.video, _jsx("span", { children: "Video" })] }), group && vcOpen && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setVcOpen(false) }), _jsxs("div", { className: "menu pf-mute-menu", role: "menu", children: [_jsxs("button", { type: "button", onClick: () => { setVcOpen(false); onClose(); startGroupCall(room.room_id, true); }, children: [I.video, _jsx("span", { children: "Start Video Chat" })] }), _jsxs("button", { type: "button", onClick: () => { setVcOpen(false); toChat('schedule'); }, children: [I.timer, _jsx("span", { children: "Schedule Video Chat" })] })] })] })), _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: `pf-a-mute${room.muted ? ' on' : ''}`, onClick: () => { setMuteSub(''); setMuteOpen((v) => !v); }, "aria-pressed": !!room.muted, "aria-haspopup": "menu", title: room.muted ? 'Muted' : 'Mute', children: [room.muted ? I.bellOff : I.bell, _jsx("span", { children: room.muted ? 'Muted' : 'Mute' })] }), muteOpen && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: closeMute }), _jsxs("div", { className: "menu pf-mute-menu", role: "menu", children: [room.muted && _jsxs("button", { type: "button", onClick: () => muteFor(0, true), children: [I.bell, _jsxs("span", { children: ["Unmute", _jsx("small", { className: "pf-m-note", children: mutedTill ? `Muted until ${mutedTill.toLocaleString(locale(), { weekday: mutedTill - Date.now() > 864e5 ? 'short' : undefined, hour: '2-digit', minute: '2-digit' })}` : 'Muted forever' })] })] }), _jsxs("button", { type: "button", onClick: () => setMuteSub((v) => (v === 'for' ? '' : 'for')), children: [MUTE_FOR_I, _jsx("span", { children: "Mute for\u2026" }), _jsx("i", { className: "pf-m-arrow", children: I.right })] }), muteSub === 'for' && [[1, 'For 1 hour'], [8, 'For 8 hours'], [24, 'For 1 day'], [168, 'For 7 days']].map(([h, l]) => _jsx("button", { type: "button", className: "pf-m-sub", onClick: () => muteFor(h), children: _jsx("span", { children: l }) }, h)), !room.muted && _jsxs("button", { type: "button", className: "danger", onClick: () => muteFor(0), children: [I.bellOff, _jsx("span", { children: "Mute Forever" })] })] })] }))] }), _jsxs("button", { type: "button", className: "pf-a-find", onClick: () => { onClose(); window.dispatchEvent(new CustomEvent('roarme-find', { detail: { fromProfile: true } })); }, children: [I.search, _jsx("span", { children: "Search" })] }), _jsxs("span", { className: "pf-more", children: [_jsxs("button", { type: "button", className: more ? 'on' : '', onClick: () => setMore((v) => !v), children: [I.more, _jsx("span", { children: "More" })] }), more && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim", "aria-label": "Close", onClick: () => setMore(false) }), _jsxs("div", { className: "menu pf-menu", children: [_jsxs("button", { type: "button", onClick: () => { setMore(false); setSoundsOpen(true); }, children: [CUSTOM_I, _jsx("span", { children: "Notifications and Sounds" })] }), _jsxs("button", { type: "button", onClick: () => toChat('wallpaper'), children: [I.brush, _jsx("span", { children: "Change Wallpaper" })] }), _jsxs("button", { type: "button", onClick: () => setAutoOpen((v) => !v), children: [I.timer, _jsx("span", { children: "Auto-Delete Messages" }), _jsx("small", { className: "pf-m-val", children: AUTO.find(([h]) => h === (room.auto_delete_hours || null))?.[1] || 'Off' })] }), autoOpen && AUTO.map(([h, l]) => _jsxs("button", { type: "button", className: "pf-m-sub", onClick: () => toChat('auto', h), children: [_jsx("span", { children: l }), (room.auto_delete_hours || null) === h && _jsx("i", { children: I.check })] }, l)), group && room.avatar_url && _jsxs("button", { type: "button", onClick: dropGroupPhoto, children: [I.x, _jsx("span", { children: "Remove Group Photo" })] }), _jsx("hr", {}), !group && other && _jsxs("button", { type: "button", onClick: shareContact, children: [I.forward, _jsx("span", { children: "Share Contact" })] }), !group && other && _jsxs("button", { type: "button", onClick: () => toChat('group'), children: [I.people, _jsx("span", { children: "Create Group" })] }), !group && _jsxs("button", { type: "button", onClick: () => toChat('schedule'), children: [I.timer, _jsx("span", { children: "Schedule Call" })] }), group && _jsxs("button", { type: "button", onClick: () => { setMore(false); setTab('members'); setAdding(true); }, children: [I.people, _jsx("span", { children: "Add People" })] }), group && _jsxs("button", { type: "button", onClick: () => toChat('roles'), children: [I.people, _jsx("span", { children: "Roles for @mentions" })] }), _jsx("hr", {}), _jsxs("button", { type: "button", onClick: () => toChat('export'), children: [I.file, _jsx("span", { children: "Export Chat History" })] }), canImport && _jsxs("button", { type: "button", onClick: () => toChat('import'), children: [I.file, _jsx("span", { children: "Import from Telegram" })] }), _jsxs("button", { type: "button", onClick: () => setMine({ archived: !room.archived }, room.archived ? 'Unarchived' : 'Archived'), children: [I.archive, _jsx("span", { children: room.archived ? 'Unarchive' : 'Archive' })] }), _jsx("hr", {}), !group && other && _jsxs("button", { type: "button", className: "danger", onClick: block, children: [BAN_I, _jsx("span", { children: blocked ? 'Unblock User' : 'Block User' })] }), _jsxs("button", { type: "button", className: "danger", onClick: () => toChat('clear'), children: [I.clear, _jsx("span", { children: "Clear Chat History" })] }), group && _jsxs("button", { type: "button", className: "danger", onClick: leave, children: [I.trash, _jsx("span", { children: "Leave Group" })] }), group && admin && _jsxs("button", { type: "button", className: "danger", onClick: deleteGroup, children: [I.trash, _jsx("span", { children: "Delete Group" })] }), !group && _jsxs("button", { type: "button", className: "danger", onClick: () => toChat('delete'), children: [I.trash, _jsx("span", { children: "Delete Chat" })] })] })] }))] })] })] }), !group && other && (_jsxs("div", { className: "pf-card", children: [_jsxs("button", { type: "button", className: "pf-field", onClick: () => copy(`@${other.username}`, 'Username copied'), title: "Copy", children: [_jsx("small", { children: "username" }), _jsxs("span", { children: ["@", other.username] }), _jsx("i", { children: I.copy })] }), other.bio && _jsxs("div", { className: "pf-field", children: [_jsx("small", { children: "about" }), _jsx("span", { children: other.bio })] }), other.my_note && _jsxs("button", { type: "button", className: "pf-field", onClick: () => setEditing(true), title: "Edit", children: [_jsx("small", { children: "your note \u00B7 only you see it" }), _jsx("span", { className: "pf-note", children: other.my_note }), _jsx("i", { children: I.edit })] })] })), !group && other && _jsx(HubMemberBox, { me: me, personId: other.id, toast: toast }), group && _jsx(GroupEndBox, { roomId: room.room_id, admin: admin }), err && _jsx("p", { className: "auth-err", children: err }), _jsx("nav", { className: "pf-tabs", ref: tabsRef, children: tabs.map(([k, l, n]) => _jsxs("button", { type: "button", className: tab === k ? 'on' : '', onClick: () => setTab(k), children: [l, n > 0 && _jsx("small", { children: n })] }, k)) }), _jsxs("div", { className: "pf-body", ref: bodyRef, "data-tabs-swipe": tabs.findIndex(([k]) => k === tab) > 0 ? 'mid' : 'first', children: [items === null && tab !== 'members' && tab !== 'groups' && _jsx("p", { className: "muted pf-empty", children: "Loading\u2026" }), tab === 'members' && (_jsxs("div", { className: "people", children: [(adding
                                        ? _jsxs("label", { className: "search", children: [I.search, _jsx("input", { autoFocus: true, type: "search", name: "roar-add-people", autoComplete: "off", autoCorrect: "off", autoCapitalize: "off", spellCheck: false, "data-1p-ignore": "", "data-lpignore": "true", value: q, onChange: (e) => setQ(e.target.value), placeholder: "Add people by name" }), _jsx("button", { type: "button", className: "link", onClick: () => { setAdding(false); setQ(''); }, children: "Done" })] })
                                        : _jsxs("button", { type: "button", className: "pf-row", onClick: () => setAdding(true), children: [_jsx("span", { className: "pf-row-ico add", children: I.plus }), _jsx("span", { className: "pf-row-text", children: _jsx("b", { children: "Add people" }) })] })), !adding && admin && room.project && teamOut.length > 0 && _jsxs("button", { type: "button", className: "pf-row", onClick: addTeam, children: [_jsx("span", { className: "pf-row-ico add", children: I.plus }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: "Add All Team" }), _jsxs("small", { children: [teamOut.length, " of your Hub Members, each in their chats"] })] })] }), adding && admin && (_jsxs("label", { className: "pf-row pf-hist-opt", children: [_jsx("span", { className: "pf-row-ico", children: CLOCK_I }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: "Show Earlier Messages" }), _jsx("small", { children: showOld ? 'New people see the whole chat' : 'New people see only what comes after they join' })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: showOld, onChange: (e) => setShowOld(e.target.checked) }), _jsx("span", {})] })] })), hits.map((p) => (_jsxs("button", { type: "button", className: "pf-row", onClick: () => add(p), children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 40 }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), _jsx("span", { className: "pf-tag", children: "Add" })] }, p.id))), members.map((p) => (_jsxs("div", { className: "pf-row", children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 40 }), _jsxs("span", { className: "pf-row-text", children: [_jsxs("b", { children: [p.id === me.id ? 'You' : nameOf(p), roles[p.id] === 'admin' && _jsx("span", { className: "pf-tag pf-admin", children: "Admin" })] }), _jsx("small", { children: p.username !== '…' ? `@${p.username} · ${lastSeenText(p)}` : '' })] }), admin && (roles[p.id] === 'admin'
                                                ? (p.id !== me.id || Object.values(roles).filter((x) => x === 'admin').length > 1) && _jsx("button", { type: "button", className: "round on pf-row-adm", onClick: () => setAdmin(p, false), "aria-label": p.id === me.id ? 'Step Down' : 'Remove Admin', title: p.id === me.id ? 'Step down as admin' : 'Remove as admin', children: ADMIN_I })
                                                : _jsx("button", { type: "button", className: "round pf-row-adm", onClick: () => setAdmin(p, true), "aria-label": "Make Admin", title: "Make admin", children: ADMIN_I })), admin && room.project && roles[p.id] !== 'admin' && (_jsx("span", { className: "pf-chans", role: "group", "aria-label": "Which chats they see", children: [['pre', 'Pre'], ['prod', 'Prod'], ['post', 'Post']].map(([k, l]) => _jsx("button", { type: "button", className: (chans[p.id] || ['prod']).includes(k) ? 'on' : '', "aria-pressed": (chans[p.id] || ['prod']).includes(k), onClick: () => flipChan(p, k), title: `${{ pre: 'Pre Production', prod: 'Production', post: 'Post Production' }[k]} chat`, children: l }, k)) })), admin && p.id !== me.id && roles[p.id] !== 'admin' && _jsx("button", { type: "button", className: `round pf-row-adm pf-row-hist${hist[p.id] === false ? ' off' : ''}`, onClick: () => flipHist(p), "aria-pressed": hist[p.id] !== false, "aria-label": hist[p.id] === false ? 'Show earlier messages' : 'Hide earlier messages', title: hist[p.id] === false ? 'Sees only messages from when they joined. Tap to show earlier messages' : 'Sees earlier messages. Tap to hide them', children: CLOCK_I }), admin && p.id !== me.id && _jsx("button", { type: "button", className: "round danger pf-row-del", onClick: () => removeMember(p), "aria-label": `Remove ${nameOf(p)}`, title: "Remove from the group", children: I.trash })] }, p.id)))] })), tab === 'media' && items && (sets.media.length ? byMonth.map((g) => (_jsxs("div", { children: [_jsx("div", { className: "pf-month", children: g.k }), _jsx("div", { className: "pf-grid", children: g.list.map(({ m, n }) => _jsx(Thumb, { m: m, onClick: () => openMedia(n) }, m.id)) })] }, g.k))) : _jsx("p", { className: "muted pf-empty", children: "No photos or videos yet." })), tab === 'transfers' && items && (sets.transfers.length ? (_jsx(_Fragment, { children: sets.transfers.map((m) => {
                                    const left = new Date(m.file?.expires || 0).getTime() - Date.now();
                                    const gone = left <= 0;
                                    const short = gone ? 'Expired' : left > 864e5 ? `${Math.ceil(left / 864e5)} days left` : left > 36e5 ? `${Math.ceil(left / 36e5)} h left` : 'Last hour';
                                    const ext = ((m.file?.name || '').match(/\.(\w{1,5})$/) || [])[1]?.toUpperCase();
                                    return (_jsxs("div", { className: `pf-tr${gone ? ' gone' : left < 864e5 ? ' soon' : ''}`, children: [_jsxs("button", { type: "button", className: "pf-row", disabled: gone, onClick: async () => { const u = await fileLink(m.file, m.file?.name || 'file'); if (u)
                                                    window.open(u, '_blank', 'noopener'); }, children: [_jsx("span", { className: "pf-row-ico pf-tr-ico", children: I.transfer }), _jsxs("span", { className: "pf-row-text", children: [_jsxs("b", { children: [fmtBytes(m.file?.size), ext ? ` · ${ext}` : ''] }), _jsx("small", { children: when(m.created_at) })] }), _jsxs("span", { className: "pf-tr-left", children: [I.timer, _jsx("span", { children: short })] })] }), !gone && _jsx(CopyLink, { file: m.file, round: true })] }, m.id));
                                }) })) : _jsx("p", { className: "muted pf-empty", children: "No transfers yet." })), tab === 'files' && items && (sets.files.length ? sets.files.map((m) => row(m, I.file, m.file?.name, `${fmtBytes(m.file?.size)} · ${when(m.created_at)}`, () => openFile(m))) : _jsx("p", { className: "muted pf-empty", children: "No files yet." })), tab === 'links' && items && (links.length ? links.map((l) => (_jsxs("a", { className: "pf-row", href: l.url, target: "_blank", rel: "noreferrer", children: [_jsx("span", { className: "pf-row-ico", children: I.link }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: l.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] }), _jsx("small", { children: l.url })] })] }, l.id))) : _jsx("p", { className: "muted pf-empty", children: "No links yet." })), tab === 'music' && items && (sets.music.length ? sets.music.map((m) => (_jsx("div", { className: "pf-row pf-music", children: _jsx(MusicTile, { file: m.file, roomId: m.room_id }) }, m.id))) : _jsx("p", { className: "muted pf-empty", children: "No music yet." })), tab === 'voice' && items && (sets.voice.length ? sets.voice.map((m) => (_jsxs("div", { className: "pf-row", children: [_jsx("span", { className: "pf-row-ico", children: I.mic }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: m.user_id === me.id ? 'You' : nameOf(people[m.user_id]) }), _jsx("small", { children: when(m.created_at) })] }), _jsx(AudioNote, { file: m.file })] }, m.id))) : _jsx("p", { className: "muted pf-empty", children: "No voice messages yet." })), tab === 'gifs' && items && (sets.gifs.length ? _jsx("div", { className: "pf-grid", children: sets.gifs.map((m) => _jsx(Thumb, { m: m, onClick: () => openFile(m) }, m.id)) }) : _jsx("p", { className: "muted pf-empty", children: "No GIFs yet." })), tab === 'groups' && (common.length ? common.map((r) => (_jsxs("button", { type: "button", className: "pf-row", onClick: () => onOpenRoom(r.room_id), children: [_jsx(Avatar, { src: r.avatar_url, name: titleOf(r), size: 40, group: true }), _jsxs("span", { className: "pf-row-text", children: [_jsx("b", { children: titleOf(r) }), _jsxs("small", { children: [(r.members || []).length, " members"] })] })] }, r.room_id))) : _jsx("p", { className: "muted pf-empty", children: "No groups in common." }))] })] }), viewer && _jsx(OnTop, { children: _jsx(MediaViewer, { items: viewer.items, index: viewer.index, onClose: () => setViewer(null) }) })] }));
}
function Thumb({ m, onClick }) {
    const [ref, seen] = useSeen();
    const [url, setUrl] = useState('');
    const [dur, setDur] = useState(0);
    useEffect(() => { if (!seen)
        return undefined; let alive = true; picLink(thumbOf(m.file)).then((u) => { if (alive)
        setUrl(u); }); return () => { alive = false; }; }, [m.file?.path, seen]);
    const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    return (_jsxs("button", { ref: ref, type: "button", className: "pf-thumb", onClick: onClick, children: [url && (isVideo(m) ? _jsx("video", { src: url, muted: true, preload: "metadata", onLoadedMetadata: (e) => setDur(e.currentTarget.duration || 0) }) : _jsx("img", { src: url, alt: "", loading: "lazy" })), isVideo(m) && dur > 0 && _jsx("span", { className: "pf-dur", children: mmss(dur) })] }));
}
