import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { POP_ROOM, wsCan, wsDock, wsOpen } from './wsPop.js';
import { createPortal } from 'react-dom';
import { Avatar, CropModal, I, Lens, Modal } from './ui.js';
import { AUDIO_EXT, mmss, player, shapeOf, usePlayer, useWave } from './player.js';
import { errText, fileLink, nameOf, picLink, shrinkImage, supabase } from './lib.js';
import { hubCall, hubLink, hubMe, hubPull, hubSoon, hubState } from './hub.js';
import { HubCalendar } from './hubCal.js';
import { getPrefs, setPrefs, usePrefs } from './prefs.js';
const PollCard = lazy(() => import('./poll.js').then((m) => ({ default: m.PollCard })));
const PdfView = lazy(() => import('./pdfview.js').then((m) => ({ default: m.PdfView })));
/* RoarMe Pro (Alex, 22 Nov, from the sample https://claude.ai/artifact/HzxD32EAhTGsWVS7QPs4dT, "Pro grouped"): the same
   chat, with a group able to be a project. Only on the website on a computer for now (not the iPhone app, not the Mac
   apps). The chat list stays the chat list (Projects and Direct join its folders, a project shows its stage); the open
   chat keeps everything it has, and a panel at its right holds the project: stage, due date, brief, fields, its files in
   folders and its tasks. Turning Pro off hides all of this; the rows in roar_pro_projects stay (supabase/pro.sql). */
// everywhere: the website, the computer apps and the iPhone app (Alex, 22 Nov: "put it out everywhere")
export const proOk = () => typeof window !== 'undefined';
// a screen too narrow for the chat and the workspace side by side: they become two pages (Alex, 22 Nov, version B)
const NARROW = '(max-width: 760px)'; // a phone; a computer's narrow window keeps the workspace beside the chat (Alex, 22 Nov)
function useNarrow() {
    const [n, setN] = useState(() => window.matchMedia(NARROW).matches);
    useEffect(() => { const q = window.matchMedia(NARROW); const f = () => setN(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
    return n;
}
// a project's stages: these to start, renamed, added or taken away per project (Alex, 22 Nov: "the names will change")
export const DEFAULT_STAGES = [{ id: 'dev', name: 'Development', c: '#8a8f98' }, { id: 'prep', name: 'Pre-production', c: '#d48806' }, { id: 'shoot', name: 'Shooting', c: '#e5483f' }, { id: 'post', name: 'Post-production', c: '#7b4dff' }, { id: 'done', name: 'Delivered', c: '#14a37f' }];
const STAGE_COLOURS = ['#8a8f98', '#d48806', '#e5483f', '#7b4dff', '#14a37f', '#3a8ee6', '#d6338a', '#0f6e7a'];
export const stagesOf = (p) => (Array.isArray(p?.stages) && p.stages.length ? p.stages : DEFAULT_STAGES);
// a project at its Delivered stage (by name, or the starting stages' last one) sits in Archived Projects (Alex, 22 Nov)
export const isDelivered = (p) => { if (!p)
    return false; const st = stagesOf(p).find((s) => s.id === p.status); return st ? /^delivered$/i.test((st.name || '').trim()) || st.id === 'done' : false; };
// the stages one picks from: not Development (before a project starts) or Delivered (Mark as Delivered, Alex 22 Nov)
const edgeStage = (st) => st.id === 'dev' || st.id === 'done' || /^(development|delivered)$/i.test((st.name || '').trim());
export const pickStages = (p) => stagesOf(p).filter((st) => !edgeStage(st));
const doneStage = (p) => stagesOf(p).find((st) => st.id === 'done' || /^delivered$/i.test((st.name || '').trim()));
export const stageOf = (p) => stagesOf(p).find((s) => s.id === p?.status) || stagesOf(p)[0];
export const ProChip = ({ p }) => { const s = stageOf(p); return _jsx("span", { className: "prj-chip", style: { '--pc': s.c }, children: s.name }); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
// a project's first facts (Alex, 22 Nov: "artist / client, apart title, apart category"; Budget stays); Add Field adds more
const FIELD_START = ['Artist / Client', 'Title', 'Category']; // no Budget (Alex, 22 Nov)
const CATEGORIES = ['Music Video', 'Commercial', 'Feature Film', 'Short Film', 'Documentary', 'TV Series', 'Branded Content', 'Photoshoot', 'Live Event'];
// every project I can see, live
/* one Workspace background for every project (Alex, 25 Nov: "a setting for all; a project can still have its own"):
   roar_profiles.ws_bg_all / ws_bg_all_op, kept on the device too. A project with no background of its own shows it; the
   projects I run that follow it get it written into roar_pro_projects, so everyone in them sees it. 'none' = this
   project wants no background at all. */
const WSALL_KEY = 'roarme-wsbg-all';
export const wsAllNow = () => { try {
    return JSON.parse(localStorage.getItem(WSALL_KEY) || 'null');
}
catch {
    return null;
} };
const keepWsAll = (v) => { try {
    localStorage.setItem(WSALL_KEY, JSON.stringify(v));
}
catch { /* private window */ } window.dispatchEvent(new Event('roarme-wsbg-all')); };
export const wsAllPatch = () => { const v = wsAllNow(); return v?.url ? { ws_bg: v.url, ws_bg_op: v.op ?? 40 } : {}; };
async function wsAllLoad(meId) {
    const { data: rows, error } = await supabase.rpc('roar_ws_bg_all'); // roar_profiles is not readable column by column
    const data = rows?.[0];
    if (error || !data)
        return;
    const v = data.url ? { url: data.url, op: data.op ?? 40 } : null;
    if (JSON.stringify(v) !== JSON.stringify(wsAllNow()))
        keepWsAll(v);
}
export function useWsAll(meId) {
    const [v, setV] = useState(wsAllNow);
    useEffect(() => {
        const f = () => setV(wsAllNow());
        window.addEventListener('roarme-wsbg-all', f);
        if (meId)
            wsAllLoad(meId).catch(() => { });
        return () => window.removeEventListener('roarme-wsbg-all', f);
    }, [meId]);
    return v;
}
async function wsAllSet(meId, v) {
    const prev = wsAllNow();
    const { error } = await supabase.from('roar_profiles').update({ ws_bg_all: v?.url || null, ws_bg_all_op: v?.op ?? 40 }).eq('id', meId);
    if (error)
        throw error;
    keepWsAll(v);
    const { data } = await supabase.from('roar_members').select('room_id').eq('user_id', meId).eq('role', 'admin');
    const ids = (data || []).map((x) => x.room_id);
    if (!ids.length)
        return;
    const { data: ps } = await supabase.from('roar_pro_projects').select('room_id, ws_bg').in('room_id', ids);
    const follow = (ps || []).filter((p) => !p.ws_bg || (prev?.url && p.ws_bg === prev.url)).map((p) => p.room_id);
    if (follow.length)
        await supabase.from('roar_pro_projects').update({ ws_bg: v?.url || null, ws_bg_op: v?.op ?? 40 }).in('room_id', follow);
}
export function useProjects(me, on) {
    const [map, setMap] = useState({});
    const load = useCallback(async () => {
        const { data, error } = await supabase.from('roar_pro_projects').select('*');
        if (!error)
            setMap(Object.fromEntries((data || []).map((p) => [p.room_id, p])));
    }, []);
    useEffect(() => {
        if (!on)
            return undefined;
        load();
        const ch = supabase.channel(`roar-pro-projects-${me.id}-${Date.now()}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_pro_projects' }, (ev) => {
            if (ev.eventType === 'DELETE')
                setMap((m) => { const n = { ...m }; delete n[ev.old.room_id]; return n; });
            // a live change leaves out big unchanged columns (the hub's songs, ordinos, scouts with photos): what it does not
            // carry is kept, so the songs no longer show and then vanish (Alex, 22 Nov)
            else if (ev.new?.room_id)
                setMap((m) => ({ ...m, [ev.new.room_id]: { ...(m[ev.new.room_id] || {}), ...Object.fromEntries(Object.entries(ev.new).filter(([, v]) => v !== undefined)) } }));
        })
            .subscribe();
        // back in front (the phone froze the live link meanwhile): read them again
        const wake = () => { if (document.visibilityState === 'visible')
            load(); };
        document.addEventListener('visibilitychange', wake);
        return () => { supabase.removeChannel(ch); document.removeEventListener('visibilitychange', wake); };
    }, [on, me.id, load]);
    const save = useCallback(async (roomId, patch) => {
        setMap((m) => ({ ...m, [roomId]: { ...(m[roomId] || {}), room_id: roomId, ...patch } }));
        const { data, error } = await supabase.from('roar_pro_projects').upsert({ room_id: roomId, ...patch }, { onConflict: 'room_id' }).select().single();
        if (error) {
            load();
            throw error;
        }
        setMap((m) => ({ ...m, [roomId]: data }));
        if (['scouts', 'tasks', 'status', 'due', 'fields'].some((k) => k in patch))
            hubSoon(roomId);
        return data;
    }, [load]);
    const remove = useCallback(async (roomId) => {
        // Stop Being a Project unlinks it from the Production Hub first; the hub's project stays (Alex, 22 Nov)
        try {
            if (await hubState(roomId, true))
                await hubCall({ action: 'unlink', room: roomId });
        }
        catch { /* not linked, or the hub is away */ }
        const { error } = await supabase.from('roar_pro_projects').delete().eq('room_id', roomId);
        if (error)
            throw error;
        setMap((m) => { const n = { ...m }; delete n[roomId]; return n; });
    }, []);
    return { map, save, remove, reload: load };
}
/* ---------- files in folders ---------- */
const EXT = (f) => ((f?.name || '').match(/\.(\w+)$/) || [])[1]?.toLowerCase() || '';
const DOCS = /^(pdf|docx?|pages|txt|rtf|odt|xlsx?|numbers|csv|pptx?|key|fdx|fountain|celtx|md)$/;
const folderOf = (m) => {
    const f = m.file || {}, t = f.type || '', e = EXT(f);
    if (m.kind === 'image' || /^image\//.test(t) || /^(jpe?g|png|heic|webp|gif|tiff?|dng|raw|psd)$/.test(e))
        return 'photos';
    if (/^video\//.test(t) || /^(mov|mp4|m4v|avi|mkv|mxf|braw|r3d)$/.test(e))
        return 'videos';
    if (/^audio\//.test(t) || /^(wav|mp3|m4a|aiff?|flac|ogg)$/.test(e))
        return 'audio';
    if (DOCS.test(e) || /pdf|word|text|sheet|presentation/.test(t))
        return 'docs';
    return 'other';
};
// what goes to the side in a project (Alex, 22 Nov: "voice stays in the chat, all the rest and the maps too go to the
// right"): photos, videos, round videos, documents, sound files, places, live locations, polls and contacts. Text, voice
// messages, call cards, scheduled calls and locked messages stay in the chat.
export const isAsset = (m) => {
    const f = m.file;
    if (!f || m.kind === 'voice')
        return false;
    if ((m.kind === 'image' || m.kind === 'file') && f.path)
        return true;
    // a scheduled meeting and a group call's card stay in the chat (tap to join); the Workspace has no Calls tab since
    // 25 Nov (its three buttons are on the Overview)
    return !!(f.location || f.live || f.poll || f.contact);
};
// the tabs things go to, with the words for one and for many (the line left in the chat)
export const ASIDE_TABS = { media: ['Media', 'photo or video', 'photos and videos'], files: ['Files', 'file', 'files'], music: ['Music', 'song or sound', 'songs and sounds'], places: ['Places', 'place', 'places'], polls: ['Polls', 'poll', 'polls'], contacts: ['Contacts', 'contact', 'contacts'], calls: ['Calls', 'call', 'calls'] };
// which tab of the project a message went to
export const asideTab = (m) => {
    const f = m.file || {};
    if (f.groupcall || f.event)
        return 'calls';
    if (f.location || f.live)
        return 'places';
    if (f.poll)
        return 'polls';
    if (f.contact)
        return 'contacts';
    return isMediaMsg(m) ? 'media' : 'files';
};
const isFileMsg = (m) => (m.kind === 'image' || m.kind === 'file') && !!m.file?.path && !m.file.groupcall;
const isMediaMsg = (m) => isFileMsg(m) && (folderOf(m) === 'photos' || folderOf(m) === 'videos');
const FOLDERS = [['docs', 'Documents'], ['photos', 'Photos'], ['videos', 'Videos'], ['audio', 'Audio'], ['other', 'Other']];
const tagOf = (m) => (EXT(m.file) || (m.kind === 'image' ? 'jpg' : 'file')).slice(0, 4).toUpperCase();
const sizeText = (n) => (!n ? '' : n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
function useRoomFiles(roomId) {
    const [files, setFiles] = useState(null);
    useEffect(() => {
        let gone = false, timer = 0;
        setFiles(null);
        const load = () => supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', roomId).not('file', 'is', null)
            .is('deleted_at', null).order('created_at', { ascending: false }).limit(500)
            .then(({ data }) => { if (!gone)
            setFiles((data || []).filter(isAsset)); });
        load();
        // what is sent or deleted while the panel is open shows here at once
        const ch = supabase.channel(`pro-files-${roomId}-${Date.now()}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages', filter: `room_id=eq.${roomId}` }, () => { clearTimeout(timer); timer = setTimeout(load, 700); })
            .subscribe();
        return () => { gone = true; clearTimeout(timer); supabase.removeChannel(ch); };
    }, [roomId]);
    return files;
}
function Thumb({ m }) {
    const [src, setSrc] = useState('');
    const pic = folderOf(m) === 'photos' || m.file?.thumb;
    useEffect(() => {
        let gone = false;
        if (pic)
            picLink(m.file).then((u) => { if (!gone && u)
                setSrc(u); }).catch(() => { });
        return () => { gone = true; };
    }, [m.id]);
    return _jsx("i", { className: `prj-tag prj-k-${folderOf(m)}`, children: src ? _jsx("img", { src: src, alt: "" }) : tagOf(m) });
}
async function openFile(m) {
    // the computer apps open a link in the browser themselves; a blank window first would go nowhere there
    if (window.roarDesktop) {
        const u = await fileLink(m.file).catch(() => '');
        if (u)
            window.open(u, '_blank');
        return;
    }
    const w = window.open('', '_blank');
    try {
        const u = await fileLink(m.file);
        if (w)
            w.location.href = u;
        else
            window.location.assign(u);
    }
    catch {
        if (w)
            w.close();
    }
}
function Files({ files, onJump, aside = false }) {
    const [open, setOpen] = useState('');
    if (!files)
        return _jsx("p", { className: "prj-quiet", children: "Loading\u2026" });
    files = files.filter(isFileMsg);
    if (!files.length)
        return _jsx("p", { className: "prj-quiet", children: "Nothing shared yet. Files and photos sent here gather in folders." });
    const by = Object.fromEntries(FOLDERS.map(([k]) => [k, files.filter((m) => folderOf(m) === k)]));
    return (_jsx("div", { className: "prj-folders", children: FOLDERS.filter(([k]) => by[k].length).map(([k, label]) => (_jsxs("div", { className: `prj-folder${open === k ? ' open' : ''}`, children: [_jsxs("button", { type: "button", className: "prj-frow", onClick: () => setOpen(open === k ? '' : k), children: [_jsx("span", { className: `prj-fico prj-k-${k}`, children: I.folder }), _jsx("b", { children: label }), _jsx("small", { children: by[k].length }), _jsx("span", { className: "prj-car", children: I.right })] }), open === k && (_jsx("div", { className: "prj-flist", children: by[k].slice(0, 60).map((m) => (_jsxs("button", { type: "button", className: "prj-file", onClick: () => (aside ? openFile(m) : onJump(m.id)), title: aside ? 'Open' : 'Show in chat', children: [_jsx(Thumb, { m: m }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: m.file.name || (m.kind === 'image' ? 'Photo' : 'File') }), aside && m.body?.trim() && _jsx("em", { children: m.body.trim() }), _jsx("small", { children: [sizeText(m.file.size), new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ') })] })] }, m.id))) }))] }, k))) }));
}
/* ---------- places, polls and contacts at the side ---------- */
// a place opens in Google Maps (Alex, 22 Nov)
const mapUrl = (l) => `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
// a link to a map (Alex, 22 Nov: "Google Maps links, like https://maps.app.goo.gl/…, go to Places; the link stays in the chat")
const MAP_RX = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.apple\.com|(www\.)?openstreetmap\.org)/i;
export const isMapLink = (u) => MAP_RX.test(u);
const mapName = (u) => {
    const m = u.match(/\/place\/([^/@?]+)/) || u.match(/[?&]q=([^&]+)/);
    if (m) {
        try {
            return decodeURIComponent(m[1].replace(/\+/g, ' '));
        }
        catch { /* left as it is */ }
    }
    return /apple/i.test(u) ? 'Apple Maps' : /openstreetmap/i.test(u) ? 'OpenStreetMap' : 'Google Maps';
};
// a small bin on most things in the workspace (Alex, 22 Nov: "a small bin, it asks twice, and it deletes")
const Trash = ({ onClick, className = '' }) => (onClick ? _jsx("button", { type: "button", className: `round prw-trash ${className}`, onClick: (e) => { e.preventDefault(); e.stopPropagation(); onClick(); }, title: "Delete", "aria-label": "Delete", children: I.trash }) : null);
// a button at the right of a map link or a place: Add to Location Scout (Alex, 22 Nov), or Added once it is there
const AddScout = ({ onAdd, has }) => (onAdd ? _jsxs("button", { type: "button", className: `pill-btn prw-addscout${has ? ' done' : ''}`, disabled: has, onClick: onAdd, children: [has ? I.check : I.plus, _jsx("span", { children: has ? 'In Location Scout' : 'Add to Location Scout' })] }) : null);
function Places({ list, maps = [], people = {}, me, onAdd, hasUrl = () => false, onDrop, share }) {
    return (_jsxs("div", { className: "prj-list", children: [maps.map(({ u, m }, i) => (_jsxs("div", { className: "prw-link", children: [_jsxs("a", { className: "prj-row", href: u, target: "_blank", rel: "noopener noreferrer", title: u, children: [_jsx("i", { className: "prj-tag prj-k-place", children: I.place }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: mapName(u) }), _jsx("small", { children: [m.user_id === me?.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0], new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].join(' · ') })] })] }), _jsx(AddScout, { has: hasUrl(u), onAdd: onAdd && (() => onAdd({ name: mapName(u), mapsUrl: u, address: '' })) }), share && share({ link: u }), _jsx(Trash, { onClick: onDrop && (() => onDrop(m, 'this message with the link')) })] }, `${m.id}-${i}`))), list.map((m) => {
                const l = m.file.location || {};
                const live = !!m.file.live;
                const on = live && (!m.file.live.until || new Date(m.file.live.until) > new Date());
                const row = (_jsxs("a", { className: "prj-row", href: mapUrl(l), target: "_blank", rel: "noopener noreferrer", title: "Open the map", children: [_jsx("i", { className: "prj-tag prj-k-place", children: I.place }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: live ? 'Live Location' : l.name || 'Place' }), _jsx("small", { children: [live ? (on ? 'Sharing now' : 'Ended') : l.addr, new Date(m.created_at).toLocaleDateString([], { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ') })] }), on && _jsx("span", { className: "prj-live" })] }, m.id));
                return _jsxs("div", { className: "prw-link", children: [row, onAdd && !live && _jsx(AddScout, { has: hasUrl(mapUrl(l)), onAdd: () => onAdd({ name: l.name || 'Place', address: l.addr || '', mapsUrl: mapUrl(l), lat: l.lat, lon: l.lng }) }), share && !live && share({ msg: m }), _jsx(Trash, { onClick: onDrop && (() => onDrop(m, 'this place')) })] }, m.id);
            })] }));
}
function Contacts({ list, people, onDrop, share }) {
    return (_jsx("div", { className: "prj-list", children: list.map((m) => {
            const c = m.file.contact, p = people[c.id];
            return (_jsxs("div", { className: "prw-link", children: [_jsxs("button", { type: "button", className: "prj-row", onClick: () => window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: c.id } })), children: [_jsx(Avatar, { src: p?.avatar_url || c.avatar, name: p ? nameOf(p) : c.name, size: 32 }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: p ? nameOf(p) : c.name }), _jsxs("small", { children: ["@", p?.username || c.username] })] })] }), share && share({ msg: m }), _jsx(Trash, { onClick: onDrop && (() => onDrop(m, 'this contact')) })] }, m.id));
        }) }));
}
/* ---------- a section that folds ---------- */
function Section({ id, title, count, children, extra }) {
    const key = `roarme-pro-${id}`;
    const [open, setOpen] = useState(() => { try {
        return localStorage.getItem(key) !== '0';
    }
    catch {
        return true;
    } });
    const flip = () => { setOpen(!open); try {
        localStorage.setItem(key, open ? '0' : '1');
    }
    catch { /* private window */ } };
    return (_jsxs("section", { className: `prj-sec${open ? ' open' : ''}`, children: [_jsxs("div", { className: "prj-sechead", children: [_jsxs("button", { type: "button", className: "prj-secbtn", onClick: flip, children: [_jsx("span", { className: "prj-car", children: I.right }), _jsx("span", { children: title }), count != null && _jsx("small", { children: count })] }), extra] }), open && _jsx("div", { className: "prj-secbody", children: children })] }));
}
/* ---------- text that saves when it lets go ---------- */
function Field({ value, onSave, placeholder, area = false, className = '', list }) {
    const [v, setV] = useState(value || '');
    const ref = useRef(null);
    useEffect(() => { if (document.activeElement !== ref.current)
        setV(value || ''); }, [value]);
    useEffect(() => { if (area && ref.current) {
        ref.current.style.height = 'auto';
        ref.current.style.height = `${ref.current.scrollHeight}px`;
    } }, [v, area]);
    const done = () => { if ((v || '') !== (value || ''))
        onSave(v); };
    const P = { ref, value: v, placeholder, className, list, onChange: (e) => setV(e.target.value), onBlur: done, onKeyDown: (e) => { if (e.key === 'Enter' && (!area || e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            e.currentTarget.blur();
        } if (e.key === 'Escape') {
            setV(value || '');
            setTimeout(() => e.target.blur());
        } } };
    return area ? _jsx("textarea", { rows: 2, ...P }) : _jsx("input", { ...P });
}
/* ---------- tasks ---------- */
/* ---------- the panel ---------- */
function ProInner({ room, other, project, kit, rooms, titleOf, toast, onJump, onOpenRoom, me, people = {} }) {
    const files = useRoomFiles(room.room_id);
    // notices for one person (Alex, 22 Nov): put on a task, or a task of theirs marked done by someone else; a slim line in
    // a chat of the project that person sees, with the message sound, seen by nobody else (roar_messages.only_for)
    const noticeTasks = (before = [], after = []) => {
        const old = Object.fromEntries((before || []).map((t) => [t.id, t]));
        const rows = [];
        for (const t of after || []) {
            const o = old[t.id];
            const added = (t.who || []).filter((u) => u !== me.id && !(o?.who || []).includes(u));
            added.forEach((u) => rows.push({ u, k: 'assign', t }));
            if (o && o.s !== 'done' && t.s === 'done')
                (t.who || []).filter((u) => u !== me.id).forEach((u) => rows.push({ u, k: 'done', t }));
        }
        if (!rows.length)
            return;
        supabase.from('roar_members').select('user_id, role, channels').eq('room_id', room.room_id).in('user_id', [...new Set(rows.map((r) => r.u))]).then(({ data }) => {
            const by = Object.fromEntries((data || []).map((m) => [m.user_id, m]));
            const ins = rows.filter((r) => by[r.u]).map(({ u, k, t }) => {
                const m = by[u];
                const ch = m.role === 'admin' || (m.channels || ['prod']).includes('pre') ? 'pre' : (m.channels || ['prod'])[0];
                const words = k === 'assign' ? 'put you on a task' : 'marked your task done';
                return { room_id: room.room_id, user_id: me.id, kind: 'text', body: `${nameOf(me) || 'Someone'} ${words}: ${t.t || ''}`, channel: ch, only_for: u, file: { notice: { k, task: t.id, title: t.t || '' } } };
            });
            if (ins.length)
                supabase.from('roar_messages').insert(ins).then(({ error }) => { if (error)
                    console.warn('notice', error.message); });
        });
    };
    const save = (patch) => {
        if (patch && Array.isArray(patch.tasks))
            noticeTasks(project.tasks, patch.tasks);
        return kit.save(room.room_id, patch).catch((e) => toast(errText(e)));
    };
    if (room.kind !== 'group') {
        const together = rooms.filter((r) => r.kind === 'group' && kit.map[r.room_id] && other && (r.members || []).includes(other.id));
        return (_jsxs(_Fragment, { children: [_jsx(Section, { id: "together", title: "Projects together", count: together.length, children: together.length ? together.map((r) => (_jsxs("button", { type: "button", className: "prj-link", onClick: () => onOpenRoom(r.room_id), children: [_jsx("b", { children: titleOf(r) }), _jsx(ProChip, { p: kit.map[r.room_id] })] }, r.room_id))) : _jsxs("p", { className: "prj-quiet", children: ["No projects with ", other ? nameOf(other).split(' ')[0] : 'them', " yet."] }) }), _jsx(Section, { id: "files", title: "Shared files", count: files ? files.filter(isFileMsg).length : null, children: _jsx(Files, { files: files, onJump: onJump }) })] }));
    }
    if (!project) {
        return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "prj-make", children: [_jsx("span", { className: "prj-make-ico", children: I.folder }), _jsx("b", { children: "Make this group a project" }), _jsx("p", { children: "A stage, a due date, a brief, its files in folders and its tasks, beside the chat. The chat stays as it is." }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => save({ status: 'prep', fields: FIELD_START.map((k) => ({ k, v: '' })), ...wsAllPatch() }).then(() => hubLink(room.room_id)), children: "Make It a Project" })] }), _jsx(Section, { id: "files", title: "Files", count: files ? files.filter(isFileMsg).length : null, children: _jsx(Files, { files: files, onJump: onJump }) })] }));
    }
    // a project shows the workspace instead (Work)
    return null;
}
/* ===================================================================================================================
   The project's workspace (Alex, 22 Nov, from the sample https://claude.ai/artifact/AKd1UNfScaixsPqkoaQqSg: "yes, let's
   go"): in a project the panel is the main thing and the chat a narrow column beside it. One row on top: the name,
   the stage as one button (a menu of stages, Rename Stages), the date as a button whose name changes (Shoot Date, Due
   Date, ... or one's own) and the people. Under it tabs: Overview, Media, Files, Location Scout, Calls, Links, Tags,
   and Polls, Places, Contacts when there are any, and Tasks.
   =================================================================================================================== */
const URL_RX = /https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]/g;
const day = (d) => new Date(d).toLocaleDateString([], { day: 'numeric', month: 'short' });
// everything the workspace shows from the chat: messages with something attached, and text with links or #tags
function useRoomStuff(roomId) {
    const [stuff, setStuff] = useState({ assets: null, words: [] });
    useEffect(() => {
        let gone = false, timer = 0;
        setStuff({ assets: null, words: [] });
        const load = async () => {
            const [a, w, h] = await Promise.all([
                supabase.from('roar_messages').select('id, user_id, kind, body, file, created_at').eq('room_id', roomId).not('file', 'is', null).is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
                supabase.from('roar_messages').select('id, user_id, kind, body, created_at').eq('room_id', roomId).eq('kind', 'text').ilike('body', '%http%').is('deleted_at', null).order('created_at', { ascending: false }).limit(600),
                supabase.from('roar_msg_hides').select('message_id').eq('room_id', roomId),
            ]);
            const hid = new Set((h.data || []).map((x) => x.message_id));
            const keep = (l) => (l || []).filter((m) => !hid.has(m.id));
            if (!gone)
                setStuff({ assets: keep(a.data).filter(isAsset), words: keep(w.data) });
        };
        load();
        const ch = supabase.channel(`pro-stuff-${roomId}-${Date.now()}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roar_messages', filter: `room_id=eq.${roomId}` }, () => { clearTimeout(timer); timer = setTimeout(load, 700); })
            .subscribe();
        return () => { gone = true; clearTimeout(timer); supabase.removeChannel(ch); };
    }, [roomId]);
    return stuff;
}
/* ---------- a big viewer for photos and videos ---------- */
function Viewer({ items, index, onClose, people = {}, me }) {
    const [i, setI] = useState(index);
    const [src, setSrc] = useState('');
    const m = items[i];
    useEffect(() => {
        let gone = false;
        setSrc('');
        if (m)
            fileLink(m.file).then((u) => { if (!gone)
                setSrc(u); }).catch(() => { });
        return () => { gone = true; };
    }, [m]);
    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape')
            onClose(); if (e.key === 'ArrowRight')
            setI((n) => Math.min(items.length - 1, n + 1)); if (e.key === 'ArrowLeft')
            setI((n) => Math.max(0, n - 1)); };
        window.addEventListener('keydown', k);
        return () => window.removeEventListener('keydown', k);
    }, [items.length, onClose]);
    if (!m)
        return null;
    const video = folderOf(m) === 'videos';
    const who = m.user_id === me?.id ? 'You' : nameOf(people[m.user_id]);
    return createPortal(_jsxs("div", { className: "prv", onClick: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: [_jsx("button", { type: "button", className: "round prv-x", onClick: onClose, "aria-label": "Close", children: I.x }), i > 0 && _jsx("button", { type: "button", className: "round prv-prev", onClick: () => setI(i - 1), "aria-label": "Previous", children: I.right }), i < items.length - 1 && _jsx("button", { type: "button", className: "round prv-next", onClick: () => setI(i + 1), "aria-label": "Next", children: I.right }), _jsx("div", { className: "prv-stage", children: src ? (video ? _jsx("video", { src: src, controls: true, autoPlay: true, playsInline: true }, src) : _jsx("img", { src: src, alt: "" })) : _jsx("span", { className: "prv-wait" }) }), _jsxs("div", { className: "prv-cap", children: [_jsx("b", { children: m.file.name || (video ? 'Video' : 'Photo') }), _jsxs("small", { children: [who, " \u00B7 ", day(m.created_at), " \u00B7 ", i + 1, " of ", items.length] }), m.body?.trim() && _jsx("p", { children: m.body.trim() })] })] }), document.body);
}
// a video with no still of its own: one small frame is taken from it once (320 px), kept on the device, and shown in
// place of the video, so Media does not load and play whole videos (Alex, 22 Nov: "slow, and they play by themselves")
const vStills = new Map();
function videoStill(file) {
    const key = `roarme-vthumb-${file.path || file.url}`;
    if (vStills.has(key))
        return vStills.get(key);
    let kept = '';
    try {
        kept = localStorage.getItem(key) || '';
    }
    catch { /* private window */ }
    if (kept) {
        const p = Promise.resolve(kept);
        vStills.set(key, p);
        return p;
    }
    const p = fileLink(file).then((u) => new Promise((done) => {
        if (!u) {
            done('');
            return;
        }
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        v.crossOrigin = 'anonymous';
        const stop = setTimeout(() => { v.removeAttribute('src'); v.load(); done(''); }, 15000);
        v.onloadeddata = () => { try {
            v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
        }
        catch { /* not seekable */ } };
        v.onseeked = () => {
            try {
                const w = 320, h = Math.round(320 * (v.videoHeight || 9) / (v.videoWidth || 16));
                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                c.getContext('2d').drawImage(v, 0, 0, w, h);
                const d = c.toDataURL('image/jpeg', 0.7);
                try {
                    localStorage.setItem(key, d);
                }
                catch { /* full */ }
                done(d);
            }
            catch {
                done('');
            }
            clearTimeout(stop);
            v.removeAttribute('src');
            v.load();
        };
        v.onerror = () => { clearTimeout(stop); done(''); };
        v.src = u;
    }));
    vStills.set(key, p);
    return p;
}
function Tile({ m, onOpen, onDrop, share }) {
    const [src, setSrc] = useState('');
    useEffect(() => {
        let gone = false;
        const vid = folderOf(m) === 'videos' && !m.file.thumb;
        (vid ? videoStill(m.file) : picLink(m.file)).then((u) => { if (!gone && u)
            setSrc(u); }).catch(() => { });
        return () => { gone = true; };
    }, [m.id]);
    const video = folderOf(m) === 'videos';
    return (_jsxs("span", { className: "prw-tilewrap", children: [_jsxs("button", { type: "button", className: `prw-tile${m.file.round ? ' round' : ''}`, onClick: onOpen, title: m.file.name || '', children: [src ? _jsx("img", { src: src, alt: "", loading: "lazy" }) : _jsx("i", { className: "prw-tile-ph" }), video && _jsx("span", { className: "prw-play", children: _jsx("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "currentColor", children: _jsx("path", { d: "M8 5.5v13l11-6.5z" }) }) }), _jsx("span", { className: "prw-tile-meta", children: m.file.name && !m.file.round ? m.file.name : day(m.created_at) })] }), share && share({ msg: m }, 'on-pic share-pic'), _jsx(Trash, { className: "on-pic", onClick: onDrop && (() => onDrop(m, video ? 'this video' : 'this photo')) })] }));
}
/* ---------- small menus that hang from a button ---------- */
function Stages({ project, save, onClose }) {
    const [list, setList] = useState(() => stagesOf(project).map((s) => ({ ...s })));
    const put = (i, patch) => setList((l) => l.map((s, n) => (n === i ? { ...s, ...patch } : s)));
    return (_jsx(Modal, { title: "Stages", onClose: onClose, foot: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn", onClick: () => setList(DEFAULT_STAGES.map((s) => ({ ...s }))), children: "Reset" }), _jsx("button", { type: "button", className: "btn btn-main", onClick: () => { const clean = list.map((s) => ({ ...s, name: s.name.trim().slice(0, 30) || 'Stage' })); save({ stages: clean, ...(clean.some((s) => s.id === project.status) ? {} : { status: clean[0].id }) }); onClose(); }, children: "Save" })] }), children: _jsxs("div", { className: "prw-stages", children: [list.map((s, i) => (_jsxs("div", { className: "prw-stage-row", children: [_jsx("button", { type: "button", className: "prw-dotbtn", style: { '--pc': s.c }, onClick: () => put(i, { c: STAGE_COLOURS[(STAGE_COLOURS.indexOf(s.c) + 1) % STAGE_COLOURS.length] }), "aria-label": "Change colour", title: "Change colour" }), _jsx("input", { value: s.name, maxLength: 30, onChange: (e) => put(i, { name: e.target.value }) }), list.length > 1 && _jsx("button", { type: "button", className: "round prw-del", onClick: () => setList((l) => l.filter((_, n) => n !== i)), "aria-label": "Remove stage", children: I.trash })] }, s.id))), list.length < 10 && _jsxs("button", { type: "button", className: "pill-btn prj-kvadd", onClick: () => setList((l) => [...l, { id: uid().slice(0, 8), name: 'New Stage', c: STAGE_COLOURS[l.length % STAGE_COLOURS.length] }]), children: [I.plus, _jsx("span", { children: "Add Stage" })] })] }) }));
}
/* ---------- Location Scout ---------- */
const SCOUT_ST = [['option', 'Option', '#d48806'], ['confirmed', 'Confirmed', '#14a37f'], ['rejected', 'Rejected', '#e5483f']];
const scoutSt = (k) => SCOUT_ST.find((x) => x[0] === k) || SCOUT_ST[0];
const mapSearch = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
async function putPhotos(roomId, files) {
    const out = [];
    for (const raw of files) {
        if (!/^image\//.test(raw.type) && !/^video\//.test(raw.type))
            continue;
        const f = /^image\/(jpeg|png|webp)$/.test(raw.type) ? await shrinkImage(raw, 2048, 0.85).catch(() => raw) : raw;
        if (f.size > 50e6)
            continue;
        const safe = (raw.name || 'photo').normalize('NFKD').replace(/[^\w.-]+/g, '_').slice(-60);
        const path = `${roomId}/scout-${uid()}-${safe}`;
        const { error } = await supabase.storage.from('roar-files').upload(path, f, { contentType: f.type || raw.type });
        if (error)
            throw error;
        // a lighter copy the TML Hub takes (its pictures are at most 2 MB)
        let small;
        if (/^image\//.test(f.type || raw.type)) {
            try {
                const sm = await shrinkImage(raw, 1600, 0.8);
                const sp = `${roomId}/scout-small-${uid()}.jpg`;
                const r2 = await supabase.storage.from('roar-files').upload(sp, sm, { contentType: sm.type || 'image/jpeg' });
                if (!r2.error)
                    small = sp;
            }
            catch { /* the hub takes the photo itself */ }
        }
        out.push({ path, name: raw.name, type: f.type || raw.type, size: f.size, ...(small ? { small } : {}) });
    }
    return out;
}
function ScoutPhoto({ p, className = '', onClick }) {
    const [src, setSrc] = useState('');
    // a hub photo carries its small picture (thumb) beside the whole one (url): the small one for tiles
    useEffect(() => { let gone = false; picLink(p.thumb && !p.path ? { url: p.thumb } : p).then((u) => { if (!gone && u)
        setSrc(u); }).catch(() => { }); return () => { gone = true; }; }, [p.path || p.thumb || p.url]);
    const pic = src ? _jsx("img", { src: src, alt: "", loading: "lazy" }) : _jsx("i", { className: "prw-tile-ph" });
    // with nothing to do on a tap it is a plain picture: inside a row that is itself a button, a button broke the page's
    // layout (the Overview's Location Scout list threw its picture and status out of the box, Alex, 22 Nov)
    if (!onClick)
        return _jsx("span", { className: `prw-sph ${className}`, children: pic });
    return _jsx("button", { type: "button", className: `prw-sph ${className}`, onClick: onClick, children: pic });
}
function ScoutEdit({ item, onSave, onDelete, onClose, roomId, toast }) {
    const [x, setX] = useState(item);
    const [busy, setBusy] = useState(false);
    const pick = useRef(null);
    const set = (patch) => setX((v) => ({ ...v, ...patch }));
    return (_jsx(Modal, { title: item.name ? 'Edit Location' : 'New Location', onClose: onClose, foot: _jsxs(_Fragment, { children: [onDelete && _jsx("button", { type: "button", className: "btn danger", onClick: onDelete, children: "Delete" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: busy, onClick: () => onSave({ ...x, name: (x.name || '').trim().slice(0, 80) || 'Location' }), children: "Save" })] }), children: _jsxs("div", { className: "prw-form", children: [_jsxs("label", { children: [_jsx("span", { children: "Name" }), _jsx("input", { value: x.name || '', maxLength: 80, placeholder: "Kypseli corner", onChange: (e) => set({ name: e.target.value }), autoFocus: true })] }), _jsxs("label", { children: [_jsx("span", { children: "Address" }), _jsx("input", { value: x.address ?? x.addr ?? '', maxLength: 160, placeholder: "Street, area, city", onChange: (e) => set({ address: e.target.value, addr: undefined }) })] }), _jsxs("div", { className: "prw-formrow", children: [_jsx("span", { children: "Type" }), _jsx(Lens, { className: "seg", dep: x.type || 'Interior', children: ['Interior', 'Exterior', 'Both'].map((k) => _jsx("button", { type: "button", className: (x.type || 'Interior') === k ? 'on' : '', onClick: () => set({ type: k }), children: k }, k)) })] }), _jsxs("div", { className: "prw-formrow", children: [_jsx("span", { children: "Status" }), _jsx(Lens, { className: "seg", dep: x.st, children: SCOUT_ST.map(([k, l]) => _jsx("button", { type: "button", className: x.st === k ? 'on' : '', onClick: () => set({ st: k }), children: l }, k)) })] }), _jsxs("label", { children: [_jsx("span", { children: "Contact" }), _jsx("input", { value: x.contact || '', maxLength: 120, placeholder: "Who to ask for", onChange: (e) => set({ contact: e.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Phone" }), _jsx("input", { value: x.phone || '', maxLength: 40, placeholder: "+30 \u2026", onChange: (e) => set({ phone: e.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Map link" }), _jsx("input", { value: x.mapsUrl || '', maxLength: 500, placeholder: "https://maps.app.goo.gl/\u2026", onChange: (e) => set({ mapsUrl: e.target.value.trim() }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Permit" }), _jsx("input", { value: x.permit || '', maxLength: 120, placeholder: "Asked, granted, dates", onChange: (e) => set({ permit: e.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Notes" }), _jsx("textarea", { rows: 3, value: x.notes || '', maxLength: 1000, placeholder: "Power, sound, light, parking\u2026", onChange: (e) => set({ notes: e.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { children: "Tags" }), _jsx("input", { value: (x.tags || []).join(', '), maxLength: 200, placeholder: "rooftop, night, street", onChange: (e) => set({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12) }) })] }), _jsxs("div", { className: "prw-formrow top", children: [_jsx("span", { children: "Photos" }), _jsxs("div", { className: "prw-sgrid", children: [(x.photos || []).map((p, n) => (_jsxs("span", { className: "prw-sgrid-it", children: [_jsx(ScoutPhoto, { p: p }), _jsx("button", { type: "button", className: "round prw-del", onClick: () => set({ photos: x.photos.filter((_, k) => k !== n) }), "aria-label": "Remove photo", children: I.x })] }, p.path))), _jsx("button", { type: "button", className: "prw-sadd", disabled: busy, onClick: () => pick.current?.click(), children: busy ? '…' : I.plus }), _jsx("input", { ref: pick, type: "file", accept: "image/*,video/*", multiple: true, hidden: true, onChange: async (e) => { const fs = [...e.target.files]; e.target.value = ''; if (!fs.length)
                                        return; setBusy(true); try {
                                        const got = await putPhotos(roomId, fs);
                                        setX((v) => ({ ...v, photos: [...(v.photos || []), ...got].slice(0, 40) }));
                                    }
                                    catch (er) {
                                        toast(errText(er));
                                    } setBusy(false); } })] })] })] }) }));
}
function Scout({ project, save, room, toast, onView, share }) {
    const list = Array.isArray(project.scouts) ? project.scouts : [];
    const [edit, setEdit] = useState(null);
    // Cards or List (Alex, 22 Nov), kept on the device
    const [mode, setMode] = useState(() => { try {
        return localStorage.getItem('roarme-scout-mode') || 'cards';
    }
    catch {
        return 'cards';
    } });
    const pickMode = (m) => { setMode(m); try {
        localStorage.setItem('roarme-scout-mode', m);
    }
    catch { /* private window */ } };
    const put = (next) => save({ scouts: next });
    const step = (x) => put(list.map((y) => (y.id === x.id ? { ...y, st: SCOUT_ST[(SCOUT_ST.findIndex((s) => s[0] === y.st) + 1) % SCOUT_ST.length][0] } : y)));
    const where = (x) => x.address || x.addr || '';
    const mapOf = (x) => (x.mapsUrl || where(x) ? x.mapsUrl || mapSearch(where(x)) : '');
    const fresh = () => setEdit({ id: uid(), name: '', address: '', type: 'Interior', st: 'option', contact: '', phone: '', notes: '', mapsUrl: '', tags: [], photos: [] });
    const status = (x) => { const [, label, c] = scoutSt(x.st); return _jsx("button", { type: "button", className: "prj-chip prw-st", style: { '--pc': c }, onClick: () => step(x), title: "Change status", children: label }); };
    const mapBtn = (x) => (mapOf(x) ? _jsx("a", { className: "round prw-ibtn", href: mapOf(x), target: "_blank", rel: "noopener noreferrer", title: "Open in Google Maps", "aria-label": "Open in Google Maps", children: I.place }) : null);
    const editBtn = (x) => _jsx("button", { type: "button", className: "round prw-ibtn", onClick: () => setEdit(x), title: "Edit", "aria-label": "Edit", children: I.edit });
    const dropBtn = (x) => _jsx(Trash, { className: "prw-ibtn", onClick: () => { if (window.confirm(`Delete ${x.name || 'this location'} from Location Scout?`) && window.confirm('Are you sure? Its photos and notes go too.'))
            put(list.filter((y) => y.id !== x.id)); } });
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "prw-scouthead", children: [_jsx(Lens, { className: "seg prw-seg", dep: mode, children: [['cards', 'Cards'], ['list', 'List']].map(([k, l]) => _jsx("button", { type: "button", className: mode === k ? 'on' : '', onClick: () => pickMode(k), children: l }, k)) }), _jsxs("button", { type: "button", className: "pill-btn prw-boxbtn", onClick: fresh, children: [I.plus, _jsx("span", { children: "New Location" })] })] }), !list.length && _jsx("p", { className: "prj-quiet", children: "No locations yet. New Location, or Add to Location Scout from a map link in Places." }), mode === 'cards' ? (_jsx("div", { className: "prw-cards", children: list.map((x) => {
                    const ph = x.photos || [];
                    return (_jsxs("article", { className: "prw-card", children: [_jsxs("div", { className: "prw-cover", children: [ph[0] ? _jsx(ScoutPhoto, { p: ph[0], className: "cover", onClick: () => onView(ph, 0) }) : _jsxs("button", { type: "button", className: "prw-cover-empty", onClick: () => setEdit(x), children: [TAB_I.scout, _jsx("span", { children: "Add photos" })] }), status(x), ph.length > 1 && _jsxs("span", { className: "prw-count", children: [I.image, ph.length] })] }), _jsxs("div", { className: "prw-card-in", children: [_jsxs("div", { className: "prw-card-top", children: [_jsxs("button", { type: "button", className: "prw-card-title", onClick: () => setEdit(x), children: [_jsx("h3", { children: x.name }), where(x) && _jsx("small", { children: where(x) })] }), _jsxs("span", { className: "prw-card-btns", children: [share && share({ scout: x }), mapBtn(x), editBtn(x), dropBtn(x)] })] }), _jsxs("span", { className: "prw-card-meta", children: [_jsx("i", { className: "type", children: x.type || 'Interior' }), (x.contact || x.phone) && _jsx("i", { children: [x.contact, x.phone].filter(Boolean).join(' · ') }), (x.tags || []).map((t) => _jsx("i", { children: t }, t))] })] })] }, x.id));
                }) })) : list.length > 0 && (_jsx("div", { className: "prw-slist", children: list.map((x) => {
                    const ph = x.photos || [];
                    return (_jsxs("div", { className: "prw-srow", children: [ph[0] ? _jsx(ScoutPhoto, { p: ph[0], className: "prw-sthumb", onClick: () => onView(ph, 0) }) : _jsx("button", { type: "button", className: "prw-sthumb empty", onClick: () => setEdit(x), children: TAB_I.scout }), _jsxs("button", { type: "button", className: "prw-stext", onClick: () => setEdit(x), children: [_jsx("b", { children: x.name }), _jsx("small", { children: [where(x), x.type || 'Interior'].filter(Boolean).join(' · ') })] }), _jsx("span", { className: "prw-scontact", children: [x.contact, x.phone].filter(Boolean).join(' · ') }), status(x), _jsxs("span", { className: "prw-card-btns", children: [share && share({ scout: x }), mapBtn(x), editBtn(x), dropBtn(x)] })] }, x.id));
                }) })), edit && _jsx(ScoutEdit, { item: edit, roomId: room.room_id, toast: toast, onClose: () => setEdit(null), onDelete: list.some((y) => y.id === edit.id) ? () => { if (window.confirm(`Delete ${edit.name || 'this location'}?`)) {
                    put(list.filter((y) => y.id !== edit.id));
                    setEdit(null);
                } } : null, onSave: (x) => { put(list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x]); setEdit(null); } })] }));
}
/* ---------- Calls ---------- */
// the three call buttons as a slim strip under the Workspace's tabs on the Overview (Alex, 25 Nov)
function CallStrip({ roomId }) {
    const go = (video) => window.dispatchEvent(new CustomEvent('roarme-gcall', { detail: { room: roomId, video } }));
    return (_jsxs("div", { className: "prw-callstrip", children: [_jsxs("button", { type: "button", className: "btn btn-main", onClick: () => go(true), children: [I.video, _jsx("span", { children: "Video Chat" })] }), _jsxs("button", { type: "button", className: "btn", onClick: () => go(false), children: [I.phone, _jsx("span", { children: "Voice Call" })] }), _jsxs("button", { type: "button", className: "btn", onClick: () => window.dispatchEvent(new CustomEvent('roarme-roomact', { detail: { what: 'schedule' } })), children: [I.calendar, _jsx("span", { children: "Schedule" })] })] }));
}
/* ---------- Links and Tags ---------- */
function Links({ words, people, me, onJump, onDrop, share }) {
    const list = words.flatMap((m) => [...new Set(String(m.body).match(URL_RX) || [])].filter((u) => !isMapLink(u)).map((u) => ({ u, m })));
    if (!list.length)
        return _jsx("p", { className: "prj-quiet", children: "No links yet. Links sent in the chat stay there and gather here too." });
    return (_jsx("div", { className: "prj-list prw-links", children: list.map(({ u, m }, i) => {
            let host = u;
            try {
                host = new URL(u).hostname.replace(/^www\./, '');
            }
            catch { /* not a full address */ }
            return (_jsxs("div", { className: "prw-link", children: [_jsxs("a", { className: "prj-row", href: u, target: "_blank", rel: "noopener noreferrer", children: [_jsx("i", { className: "prj-tag prj-k-docs", children: host.slice(0, 1).toUpperCase() }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: host }), _jsx("small", { children: u })] })] }), _jsxs("button", { type: "button", className: "pill-btn prw-goto", onClick: () => onJump(m.id), children: [m.user_id === me.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0], " \u00B7 ", day(m.created_at)] }), share && share({ link: u }), _jsx(Trash, { onClick: onDrop && (() => onDrop(m, 'this message with the link')) })] }, `${m.id}-${i}`));
        }) }));
}
/* ---------- tasks on a board ---------- */
// Tasks as the TML Hub's (Alex, 22 Nov: "doing and done not as columns, inside each task, in list mode"): one list; each
// task has its own circle (done), its status as a tinted pill (To do, In progress, Blocked, Done), a due date, a priority,
// who it is for (@ in the words, or the face button) and subtasks; Completed folds away at the foot.
export const TASK_ST = [['todo', 'To do', '#8e8e93'], ['doing', 'In progress', '#3a86d8'], ['blocked', 'Blocked', '#e5484d'], ['done', 'Done', '#14a37f']];
const stOf = (s) => TASK_ST.find((x) => x[0] === s) || TASK_ST[0];
const PRI = [['normal', 'Normal'], ['high', 'High'], ['urgent', 'Urgent']];
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dueText = (d) => { if (!d)
    return ''; const t = todayIso(); if (d === t)
    return 'Today'; const x = new Date(`${d}T12:00`); const s = x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }); return d < t ? `Overdue, ${s}` : s; };
function Board({ list, onChange, members = [], people = {}, me }) {
    // @ in a new task finds the group's members and puts the chosen one on it (Alex, 22 Nov); the task keeps who in t.who (ids)
    const [add, setAdd] = useState('');
    const [who, setWho] = useState([]);
    const [pick, setPick] = useState(0);
    const [openSubs, setOpenSubs] = useState(() => new Set());
    const [showDone, setShowDone] = useState(false);
    const [whoMenu, setWhoMenu] = useState(null);
    const [edit, setEdit] = useState(null); // { id, text }
    const inp = useRef(null);
    const person = (id) => people[id] || (id === me?.id ? me : null);
    const nm = (id) => (id === me?.id ? nameOf(me) : nameOf(people[id]));
    const at = (add.match(/(?:^|\s)@([^\s@]*)$/) || [])[1];
    const fold = (x) => String(x || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const hits = at === undefined ? [] : members.filter((id) => fold(nm(id)).includes(fold(at)) || fold(person(id)?.username).includes(fold(at))).slice(0, 6);
    const choose = (id) => {
        const name = nm(id).split(' ')[0];
        setAdd((v) => v.replace(/@([^\s@]*)$/, `@${name} `));
        setWho((l) => (l.includes(id) ? l : [...l, id]));
        setPick(0);
        setTimeout(() => inp.current?.focus(), 0);
    };
    const submit = () => {
        const t = add.trim();
        if (!t)
            return;
        const named = who.filter((id) => t.includes(`@${nm(id).split(' ')[0]}`));
        onChange([...list, { id: uid(), t: t.slice(0, 200), s: 'todo', ...(named.length ? { who: named } : {}) }]);
        setAdd('');
        setWho([]);
    };
    const patch = (id, v) => onChange(list.map((x) => (x.id === id ? { ...x, ...v } : x)));
    const flip = (id) => setOpenSubs((o) => { const n = new Set(o); if (n.has(id))
        n.delete(id);
    else
        n.add(id); return n; });
    const words = (t) => String(t.t).split(/(@[^\s@]+)/g).map((w, n) => (w.startsWith('@') ? _jsx("b", { className: "prj-at", children: w }, n) : w));
    const t0 = todayIso();
    const rank = { urgent: 0, high: 1 };
    const open = list.filter((t) => t.s !== 'done').map((t, i) => [t, i]).sort((a, b) => (rank[a[0].pri] ?? 2) - (rank[b[0].pri] ?? 2) || a[1] - b[1]).map((x) => x[0]);
    const done = list.filter((t) => t.s === 'done');
    const row = (t) => {
        const st = stOf(t.s);
        const subs = Array.isArray(t.subs) ? t.subs : [];
        const late = t.due && t.due < t0 && t.s !== 'done';
        return (_jsxs("li", { className: `tk-row${t.s === 'done' ? ' done' : ''}${t.pri && t.pri !== 'normal' ? ` p-${t.pri}` : ''}`, children: [_jsx("button", { type: "button", className: "tk-check", onClick: () => patch(t.id, { s: t.s === 'done' ? 'todo' : 'done' }), "aria-label": t.s === 'done' ? 'Mark as not done' : 'Mark as done', children: t.s === 'done' && I.check }), _jsxs("div", { className: "tk-main", children: [edit?.id === t.id
                            ? _jsx("input", { className: "tk-edit", autoFocus: true, value: edit.text, maxLength: 200, onChange: (e) => setEdit({ id: t.id, text: e.target.value }), onBlur: () => { if (edit.text.trim())
                                    patch(t.id, { t: edit.text.trim() }); setEdit(null); }, onKeyDown: (e) => { if (e.key === 'Enter')
                                    e.currentTarget.blur(); if (e.key === 'Escape')
                                    setEdit(null); } })
                            : _jsx("div", { className: "tk-title", onClick: () => setEdit({ id: t.id, text: t.t }), children: words(t) }), _jsxs("div", { className: "tk-meta", children: [_jsxs("label", { className: "tk-pill", style: { '--pc': st[2] }, title: "Status", children: [_jsx("i", { className: "tk-dot" }), _jsx("span", { children: st[1] }), _jsx("select", { value: st[0], onChange: (e) => patch(t.id, { s: e.target.value }), "aria-label": "Status", children: TASK_ST.map(([k, l]) => _jsx("option", { value: k, children: l }, k)) })] }), _jsxs("label", { className: `tk-pill plain${t.due ? '' : ' unset'}${late ? ' late' : ''}`, title: "Due date", children: [_jsx("span", { children: t.due ? dueText(t.due) : 'Due date' }), _jsx("input", { type: "date", value: t.due || '', onChange: (e) => patch(t.id, { due: e.target.value || undefined }), "aria-label": "Due date" })] }), _jsxs("label", { className: `tk-pill plain${t.pri && t.pri !== 'normal' ? ` pri-${t.pri}` : ' unset'}`, title: "Priority", children: [_jsx("span", { children: t.pri && t.pri !== 'normal' ? PRI.find((x) => x[0] === t.pri)[1] : 'Priority' }), _jsx("select", { value: t.pri || 'normal', onChange: (e) => patch(t.id, { pri: e.target.value === 'normal' ? undefined : e.target.value }), "aria-label": "Priority", children: PRI.map(([k, l]) => _jsx("option", { value: k, children: l }, k)) })] }), _jsxs("span", { className: "tk-whowrap", children: [_jsx("button", { type: "button", className: `tk-pill plain tk-who${(t.who || []).length ? '' : ' unset'}`, onClick: () => setWhoMenu(whoMenu === t.id ? null : t.id), title: "Assigned to", children: (t.who || []).length ? _jsxs(_Fragment, { children: [_jsx("span", { className: "prj-twho", children: t.who.slice(0, 3).map((id) => _jsx(Avatar, { src: person(id)?.avatar_url, name: nm(id), size: 18 }, id)) }), _jsx("span", { children: t.who.length === 1 ? nm(t.who[0]).split(' ')[0] : `${t.who.length} people` })] }) : _jsx("span", { children: "Nobody" }) }), whoMenu === t.id && (_jsxs(_Fragment, { children: [_jsx("span", { className: "tk-veil", onClick: () => setWhoMenu(null) }), _jsx("span", { className: "menu tk-whomenu", children: members.map((id) => { const on = (t.who || []).includes(id); return _jsxs("button", { type: "button", className: on ? 'on' : '', onClick: () => { const next = on ? t.who.filter((x) => x !== id) : [...(t.who || []), id]; patch(t.id, { who: next.length ? next : undefined }); }, children: [_jsx(Avatar, { src: person(id)?.avatar_url, name: nm(id), size: 22 }), _jsx("span", { className: "grow", children: nm(id) }), on && I.check] }, id); }) })] }))] }), _jsx("button", { type: "button", className: `tk-pill plain${subs.length ? '' : ' unset'}${openSubs.has(t.id) ? ' on' : ''}`, onClick: () => flip(t.id), title: "Subtasks", children: _jsx("span", { children: subs.length ? `${subs.filter((x) => x.d).length}/${subs.length} subtasks` : 'Subtasks' }) })] }), openSubs.has(t.id) && (_jsxs("ul", { className: "tk-subs", children: [subs.map((x) => (_jsxs("li", { className: x.d ? 'done' : '', children: [_jsx("button", { type: "button", className: "tk-check sm", onClick: () => patch(t.id, { subs: subs.map((y) => (y.id === x.id ? { ...y, d: !y.d } : y)) }), "aria-label": x.d ? 'Mark as not done' : 'Mark as done', children: x.d && I.check }), _jsx("span", { className: "grow", children: x.t }), _jsx("button", { type: "button", className: "tk-del", onClick: () => patch(t.id, { subs: subs.filter((y) => y.id !== x.id) }), "aria-label": "Remove subtask", title: "Remove", children: I.x })] }, x.id))), _jsx("li", { className: "tk-subadd", children: _jsx("input", { placeholder: "Add a subtask", maxLength: 160, autoFocus: !subs.length, onKeyDown: (e) => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) {
                                            patch(t.id, { subs: [...subs, { id: uid(), t: v, d: false }] });
                                            e.currentTarget.value = '';
                                        } } }) })] }))] }), _jsx("button", { type: "button", className: "tk-del", onClick: () => onChange(list.filter((x) => x.id !== t.id)), "aria-label": "Delete task", title: "Delete", children: I.x })] }, t.id));
    };
    return (_jsxs("div", { className: "prw-board-wrap tk", children: [_jsxs("form", { className: "prj-add", onSubmit: (e) => { e.preventDefault(); if (hits.length) {
                    choose(hits[Math.min(pick, hits.length - 1)]);
                    return;
                } submit(); }, children: [_jsxs("span", { className: "prj-addwrap", children: [_jsx("input", { ref: inp, value: add, onChange: (e) => { setAdd(e.target.value); setPick(0); }, placeholder: "Add a task \u00B7 @ to give it to someone", maxLength: 200, onKeyDown: (e) => { if (!hits.length)
                                    return; if (e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    setPick((p) => (p + 1) % hits.length);
                                }
                                else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    setPick((p) => (p - 1 + hits.length) % hits.length);
                                }
                                else if (e.key === 'Escape')
                                    setAdd((v) => v.replace(/@([^\s@]*)$/, '')); } }), hits.length > 0 && (_jsx("span", { className: "prj-atlist", role: "listbox", children: hits.map((id, n) => _jsxs("button", { type: "button", className: n === pick ? 'on' : '', onMouseDown: (e) => e.preventDefault(), onClick: () => choose(id), children: [_jsx(Avatar, { src: person(id)?.avatar_url, name: nm(id), size: 24 }), _jsx("span", { children: nm(id) })] }, id)) }))] }), _jsx("button", { type: "submit", className: "round", "aria-label": "Add task", disabled: !add.trim(), children: I.plus })] }), open.length > 0 ? _jsx("ul", { className: "tk-list", children: open.map(row) }) : _jsx("p", { className: "prj-quiet", children: done.length ? 'Everything is done.' : 'No tasks yet.' }), done.length > 0 && (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "tk-donebar", onClick: () => setShowDone((v) => !v), children: [_jsx("span", { className: `tk-chev${showDone ? ' on' : ''}`, children: I.right }), "Completed"] }), showDone && _jsx("ul", { className: "tk-list tk-completed", children: done.map(row) })] }))] }));
}
/* ---------- the tabs as a menu: a line sign over the word, spread across (Alex, 22 Nov: "like a menu") ---------- */
const tsv = (d) => _jsx("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: d });
// the words under the signs on a computer, short enough for eight side by side (Alex, 22 Nov: "words, like a menu, with the sign")
const TAB_SHORT = { scout: 'Locations', calls: 'Calls' };
const TAB_I = {
    overview: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3.5", y: "3.5", width: "7", height: "7", rx: "2" }), _jsx("rect", { x: "13.5", y: "3.5", width: "7", height: "7", rx: "2" }), _jsx("rect", { x: "3.5", y: "13.5", width: "7", height: "7", rx: "2" }), _jsx("rect", { x: "13.5", y: "13.5", width: "7", height: "7", rx: "2" })] })),
    media: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "4.5", width: "18", height: "15", rx: "3" }), _jsx("circle", { cx: "9", cy: "10", r: "1.8" }), _jsx("path", { d: "m21 16-5-5-8.5 8.5" })] })),
    files: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M7 3h7l5 5v13H7z" }), _jsx("path", { d: "M14 3v5h5M10 13h6M10 17h4" })] })),
    music: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M9 18V5.5l11-2V16" }), _jsx("circle", { cx: "6.5", cy: "18", r: "2.5" }), _jsx("circle", { cx: "17.5", cy: "16", r: "2.5" })] })),
    scout: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M9 4.5 3.5 6.6v13l5.5-2.1 6 2.1 5.5-2.1v-13L15 6.6z" }), _jsx("path", { d: "M9 4.5v13M15 6.6v13" })] })), // a folded map (Alex, 22 Nov: "the camera does not say location")
    calls: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "6", width: "12.5", height: "12", rx: "3" }), _jsx("path", { d: "m15.5 10.5 5-3v9l-5-3" })] })),
    links: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" }), _jsx("path", { d: "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" })] })),
    polls: tsv(_jsx("path", { d: "M5 20V12M10 20V5M15 20v-9M20 20V8" })),
    places: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z" }), _jsx("circle", { cx: "12", cy: "10", r: "2.4" })] })),
    contacts: tsv(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "8", r: "3.8" }), _jsx("path", { d: "M4.5 20.5a7.5 7.5 0 0 1 15 0" })] })),
    tasks: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "3.5", width: "16", height: "17", rx: "3.5" }), _jsx("path", { d: "m8 9 1.6 1.6L12.5 7.8M8 15l1.6 1.6 2.9-2.8M14.5 9.5H16M14.5 15.5H16" })] })),
    admin: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3.5", y: "6.5", width: "17", height: "13", rx: "3" }), _jsx("path", { d: "M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5M3.5 12h17M12 11v2.5" })] })),
    stats: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 20h16" }), _jsx("rect", { x: "5.5", y: "11", width: "3", height: "6.5", rx: "1" }), _jsx("rect", { x: "10.5", y: "6", width: "3", height: "11.5", rx: "1" }), _jsx("rect", { x: "15.5", y: "13.5", width: "3", height: "4", rx: "1" })] })),
};
const OPTIONAL = [['scout', 'Location Scout'], ['tasks', 'Tasks'], ['links', 'Links'], ['stats', 'Stats']];
const hiddenKey = (roomId) => `roarme-pro-hide-${roomId}`;
/* ---------- a document read inside RoarMe (Alex, 22 Nov: "tap a document and read it, a preview of the text"):
   a PDF in RoarMe's PDF viewer, a Word file's words (read from the .docx itself, on the device), plain text as it is ---------- */
const TEXT_EXT = /^(txt|md|csv|tsv|json|srt|vtt|fountain|log|xml|html?|rtf)$/;
async function unzipEntry(buf, want) {
    const dv = new DataView(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50)
        e -= 1;
    if (e < 0)
        return null;
    const count = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < count; i += 1) {
        const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), at = dv.getUint32(p + 42, true);
        const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
        if (name === want) {
            const data = new Uint8Array(buf, at + 30 + dv.getUint16(at + 26, true) + dv.getUint16(at + 28, true), size);
            if (method === 0)
                return new TextDecoder().decode(data);
            return new Response(new Blob([data]).stream().pipeThrough(new window.DecompressionStream('deflate-raw'))).text();
        }
        p += 46 + nl + el + cl;
    }
    return null;
}
const unxml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const docxParas = (xml) => xml.split(/<\/w:p>/).map((p) => ({
    head: /<w:pStyle w:val="(Heading|Title)/i.test(p),
    t: unxml(p.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').match(/<w:t[^>]*>[^<]*<\/w:t>|\t|\n/g)?.map((x) => x.replace(/<[^>]+>/g, '')).join('') || ''),
})).filter((x, i, a) => x.t.trim() || (i > 0 && a[i - 1].t.trim()));
function DocView({ m, onClose }) {
    const ext = EXT(m.file);
    const pdf = ext === 'pdf' || m.file.type === 'application/pdf';
    const [url, setUrl] = useState('');
    const [doc, setDoc] = useState(null); // { paras } | { text } | { none }
    useEffect(() => {
        let gone = false;
        fileLink(m.file).then(async (u) => {
            if (gone)
                return;
            setUrl(u);
            if (pdf)
                return;
            try {
                if (ext === 'docx') {
                    const buf = await (await fetch(u)).arrayBuffer();
                    const xml = await unzipEntry(buf, 'word/document.xml');
                    if (!gone)
                        setDoc(xml ? { paras: docxParas(xml) } : { none: true });
                }
                else if (TEXT_EXT.test(ext) || /^text\//.test(m.file.type || '')) {
                    const t = await (await fetch(u)).text();
                    if (!gone)
                        setDoc({ text: t.slice(0, 400000) });
                }
                else
                    setDoc({ none: true });
            }
            catch {
                if (!gone)
                    setDoc({ none: true });
            }
        }).catch(() => { if (!gone)
            setDoc({ none: true }); });
        return () => { gone = true; };
    }, [m.id]);
    useEffect(() => { const k = (e) => { if (e.key === 'Escape')
        onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
    if (pdf)
        return url ? createPortal(_jsx(Suspense, { fallback: null, children: _jsx(PdfView, { url: url, name: m.file.name, onClose: onClose }) }), document.body) : null;
    const save = async () => { const u = await fileLink(m.file, m.file.name || 'file'); if (u)
        window.open(u, '_blank'); };
    return createPortal(_jsx("div", { className: "prd", onClick: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("div", { className: "prd-card", children: [_jsxs("div", { className: "prd-head", children: [_jsx("i", { className: `prj-tag prj-k-${folderOf(m)}`, children: tagOf(m) }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: m.file.name || 'File' }), _jsx("small", { children: sizeText(m.file.size) })] }), _jsxs("button", { type: "button", className: "pill-btn", onClick: save, children: [I.down, _jsx("span", { children: "Download" })] }), _jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", children: I.x })] }), _jsx("div", { className: "prd-body", children: !doc ? _jsx("span", { className: "prv-wait dark" })
                        : doc.paras ? _jsx("article", { className: "prd-page", children: doc.paras.map((x, i) => (x.head ? _jsx("h3", { children: x.t }, i) : _jsx("p", { children: x.t || ' ' }, i))) })
                            : doc.text != null ? _jsx("pre", { className: "prd-page prd-pre", children: doc.text })
                                : _jsxs("div", { className: "prd-none", children: [TAB_I.files, _jsx("b", { children: "No preview for this kind of file" }), _jsx("p", { children: "Download it to open it on your computer." }), _jsx("button", { type: "button", className: "btn btn-main", onClick: save, children: "Download" })] }) })] }) }), document.body);
}
/* ---------- Roardino inside RoarMe (Alex, 22 Nov: "tap there, the ordino app pops up, you make it and it stays here"):
   themadlions.com/roardino/?embed=1 in a window; it asks, RoarMe hands it this account's short-lived access token (never
   the refresh token), and its Send hands back the ordino's link and details, kept in the project (ordinos). ---------- */
const ROARDINO = 'https://themadlions.com';
function OrdinoWindow({ onClose, onSent }) {
    const frame = useRef(null);
    useEffect(() => {
        const hand = async () => {
            const { data } = await supabase.auth.getSession();
            const t = data?.session?.access_token;
            if (t)
                frame.current?.contentWindow?.postMessage({ type: 'roardino:session', access_token: t }, ROARDINO);
        };
        const on = (e) => {
            if (e.origin !== ROARDINO || e.source !== frame.current?.contentWindow)
                return;
            const d = e.data || {};
            if (d.type === 'roardino:ready')
                hand();
            if (d.type === 'roardino:send' && d.ordino?.url && /^https:\/\//.test(d.ordino.url)) {
                const o = d.ordino;
                onSent({ url: String(o.url).slice(0, 600), token: String(o.token || '').slice(0, 80), title: String(o.title || '').slice(0, 120), artist: String(o.artist || '').slice(0, 120), label: String(o.label || '').slice(0, 60), date: String(o.date || '').slice(0, 20), call: String(o.call || '').slice(0, 20), place: String(o.place || '').slice(0, 120), accent: /^#[0-9a-f]{3,8}$/i.test(o.accent || '') ? o.accent : '#d40000' });
            }
        };
        window.addEventListener('message', on);
        const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'TOKEN_REFRESHED')
            hand(); });
        return () => { window.removeEventListener('message', on); sub?.subscription?.unsubscribe(); };
    }, [onSent]);
    useEffect(() => { const k = (e) => { if (e.key === 'Escape')
        onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
    return createPortal(_jsx("div", { className: "prd", onClick: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("div", { className: "prd-card prw-ordwin", children: [_jsxs("div", { className: "prd-head", children: [_jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: "Roardino" }), _jsx("small", { children: "Make the ordino, then press Send to keep it in this project" })] }), _jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", children: I.x })] }), _jsx("iframe", { ref: frame, className: "prw-ordframe", src: `${ROARDINO}/roardino/?embed=1`, title: "Roardino", allow: "clipboard-write" })] }) }), document.body);
}
/* ---------- Stats: the whole chat in numbers (Alex, 22 Nov: "the statistics of the whole chat, made nicely, and more") ----------
   the newest 5,000 messages, counted on the device; bars in the accent (one series, one hue), a hover names each one */
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function Stats({ room, people, me, project, compact = false }) {
    const [rows, setRows] = useState(null);
    useEffect(() => {
        let gone = false;
        setRows(null);
        (async () => {
            const all = [];
            for (let from = 0; from < 5000; from += 1000) {
                const { data, error } = await supabase.from('roar_messages').select('user_id, kind, body, file, created_at').eq('room_id', room.room_id).is('deleted_at', null).order('created_at', { ascending: false }).range(from, from + 999);
                if (error || !data)
                    break;
                all.push(...data);
                if (data.length < 1000)
                    break;
            }
            if (!gone)
                setRows(all.filter((m) => m.kind !== 'system'));
        })();
        return () => { gone = true; };
    }, [room.room_id]);
    if (!rows)
        return _jsx("p", { className: "prj-quiet", children: "Counting\u2026" });
    if (!rows.length)
        return _jsx("p", { className: "prj-quiet", children: "No messages yet." });
    const media = rows.filter((m) => isFileMsg(m) && isMediaMsg(m)).length;
    const files = rows.filter((m) => isFileMsg(m) && !isMediaMsg(m)).length;
    const voice = rows.filter((m) => m.kind === 'voice');
    const voiceMin = Math.round(voice.reduce((a, m) => a + (Number(m.file?.dur) || 0), 0) / 60);
    const links = rows.reduce((a, m) => a + ((m.kind === 'text' && String(m.body || '').match(URL_RX)) || []).length, 0);
    const bytes = rows.reduce((a, m) => a + (isFileMsg(m) ? Number(m.file.size) || 0 : 0), 0);
    const first = rows[rows.length - 1].created_at;
    const days = new Set(rows.map((m) => new Date(m.created_at).toDateString())).size;
    const by = {};
    rows.forEach((m) => { by[m.user_id] = (by[m.user_id] || 0) + 1; });
    const talkers = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const top = talkers[0]?.[1] || 1;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const month = Array.from({ length: 30 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - 29 + i); return { d, n: 0 }; });
    const hours = Array(24).fill(0);
    const week = Array(7).fill(0);
    rows.forEach((m) => {
        const t = new Date(m.created_at);
        hours[t.getHours()] += 1;
        week[t.getDay()] += 1;
        const k = Math.floor((today - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
        if (k >= 0 && k < 30)
            month[29 - k].n += 1;
    });
    const mMax = Math.max(1, ...month.map((x) => x.n)), hMax = Math.max(1, ...hours);
    const busyHour = hours.indexOf(Math.max(...hours)), busyDay = week.indexOf(Math.max(...week));
    const tasks = Array.isArray(project.tasks) ? project.tasks : [];
    const scouts = Array.isArray(project.scouts) ? project.scouts : [];
    const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]));
    const KPI = [['Messages', rows.length.toLocaleString()], ['Photos and videos', media], ['Files', files], ['Voice messages', voice.length, voiceMin ? `${voiceMin} min` : ''], ['Links', links], ['Shared', sizeText(bytes) || '0 KB'], ['Days active', days, `since ${day(first)}`]];
    return (_jsxs("div", { className: `prs${compact ? ' compact' : ''}`, children: [_jsx("div", { className: "prs-kpis", children: KPI.map(([l, v, sub]) => _jsxs("div", { className: "prs-kpi", children: [_jsx("b", { children: v }), _jsx("span", { children: l }), sub && _jsx("small", { children: sub })] }, l)) }), _jsxs("div", { className: "prs-grid", children: [_jsxs("div", { className: "prw-box", children: [_jsx("h4", { children: "Who Writes Most" }), _jsx("div", { className: "prs-people", children: talkers.slice(0, 8).map(([id, n]) => (_jsxs("div", { className: "prs-person", title: `${nameFor(id)}: ${n} messages`, children: [_jsx(Avatar, { src: people[id]?.avatar_url, name: nameOf(people[id]), size: 28 }), _jsx("span", { className: "prs-pname", children: nameFor(id) }), _jsx("span", { className: "prs-track", children: _jsx("i", { style: { width: `${Math.max(2, (n / top) * 100)}%` } }) }), _jsx("b", { children: n })] }, id))) })] }), _jsxs("div", { className: "prw-box", children: [_jsx("h4", { children: "Last 30 Days" }), _jsx("div", { className: "prs-cols", children: month.map((x, i) => _jsx("span", { className: "prs-col", title: `${x.d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}: ${x.n} messages`, children: _jsx("i", { style: { height: `${x.n ? Math.max(4, (x.n / mMax) * 100) : 0}%` } }) }, i)) }), _jsxs("div", { className: "prs-axis", children: [_jsx("span", { children: month[0].d.toLocaleDateString([], { day: 'numeric', month: 'short' }) }), _jsx("span", { children: "Today" })] })] }), _jsxs("div", { className: "prw-box", children: [_jsx("h4", { children: "By Hour" }), _jsx("div", { className: "prs-cols hours", children: hours.map((n, h) => _jsx("span", { className: `prs-col${h === busyHour ? ' top' : ''}`, title: `${String(h).padStart(2, '0')}:00: ${n} messages`, children: _jsx("i", { style: { height: `${n ? Math.max(4, (n / hMax) * 100) : 0}%` } }) }, h)) }), _jsxs("div", { className: "prs-axis four", children: [_jsx("span", { children: "00" }), _jsx("span", { children: "06" }), _jsx("span", { children: "12" }), _jsx("span", { children: "18" })] }), _jsxs("p", { className: "prs-note", children: ["Busiest at ", _jsxs("b", { children: [String(busyHour).padStart(2, '0'), ":00"] }), ", most on ", _jsxs("b", { children: [WEEKDAYS[busyDay], "s"] })] })] }), _jsxs("div", { className: "prw-box", children: [_jsx("h4", { children: "The Project" }), _jsxs("div", { className: "prs-proj", children: [_jsxs("div", { children: [_jsx("span", { children: "Tasks done" }), _jsxs("b", { children: [tasks.filter((t) => t.s === 'done').length, " of ", tasks.length] }), _jsx("span", { className: "prs-track", children: _jsx("i", { style: { width: `${tasks.length ? (tasks.filter((t) => t.s === 'done').length / tasks.length) * 100 : 0}%` } }) })] }), _jsxs("div", { children: [_jsx("span", { children: "Locations confirmed" }), _jsxs("b", { children: [scouts.filter((x) => x.st === 'confirmed').length, " of ", scouts.length] }), _jsx("span", { className: "prs-track", children: _jsx("i", { style: { width: `${scouts.length ? (scouts.filter((x) => x.st === 'confirmed').length / scouts.length) * 100 : 0}%` } }) })] }), _jsxs("div", { children: [_jsx("span", { children: "Ordinos" }), _jsx("b", { children: (project.ordinos || []).length })] }), _jsxs("div", { children: [_jsx("span", { children: "Members" }), _jsx("b", { children: (room.members || []).length })] })] })] })] }), rows.length >= 5000 && _jsx("p", { className: "prj-quiet", children: "Counted from the newest 5,000 messages." })] }));
}
/* ---------- the Overview's cover (Alex, 22 Nov: "make this page much more beautiful"): the newest photo behind, darkened,
   the category and the stage, Artist and Title large, how long until the date, and the brief written on it ---------- */
// the cover's pictures, in turn with the arrows (Alex, 22 Nov: "the group's picture, switched left and right, and one I upload,
// with crop and zoom"): one's own cover, the group's photo, then the project's newest photos
const MOVE_I = _jsx("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" }) });
const CROP_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M6 2v14a2 2 0 0 0 2 2h14" }), _jsx("path", { d: "M18 22V8a2 2 0 0 0-2-2H2" })] });
// a big sound turned into an MP3 on the device (Alex, 22 Nov: "make it an MP3 and copy it here, a file of this chat"):
// lamejs, kept in public/vendor (no code from another site at run time), loaded only when needed; 192 kbps
let lameP = null;
const loadLame = () => (lameP ||= new Promise((ok, no) => {
    if (window.lamejs?.Mp3Encoder) {
        ok(window.lamejs);
        return;
    }
    const sc = document.createElement('script');
    sc.src = new URL('vendor/lame.min.js', document.baseURI).href;
    sc.onload = () => (window.lamejs?.Mp3Encoder ? ok(window.lamejs) : no(new Error('No encoder')));
    sc.onerror = () => { lameP = null; no(new Error('The encoder could not load')); };
    document.head.appendChild(sc);
}));
async function toMp3(blob) {
    const lame = await loadLame();
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    let buf;
    try {
        buf = await ac.decodeAudioData(await blob.arrayBuffer());
    }
    finally {
        ac.close?.();
    }
    const ch = Math.min(2, buf.numberOfChannels);
    const enc = new lame.Mp3Encoder(ch, buf.sampleRate, 192);
    const L = buf.getChannelData(0), Rr = ch > 1 ? buf.getChannelData(1) : null;
    const toI16 = (f, a, b) => { const o = new Int16Array(b - a); for (let i = a; i < b; i++) {
        const v = Math.max(-1, Math.min(1, f[i]));
        o[i - a] = v < 0 ? v * 0x8000 : v * 0x7fff;
    } return o; };
    const out = [];
    const STEP = 1152 * 40;
    for (let i = 0; i < L.length; i += STEP) {
        const e = Math.min(L.length, i + STEP);
        const d = Rr ? enc.encodeBuffer(toI16(L, i, e), toI16(Rr, i, e)) : enc.encodeBuffer(toI16(L, i, e));
        if (d.length)
            out.push(d);
        if ((i / STEP) % 25 === 0)
            await new Promise((r) => setTimeout(r, 0));
    }
    const end = enc.flush();
    if (end.length)
        out.push(end);
    return new Blob(out, { type: 'audio/mpeg' });
}
function Hero({ room, me, project, dateName, fields, onCover, toast, banner = true }) {
    // the cover: one's own picture, else the Production Hub's, else the theme's colour; 'none' = no picture even with the hub's
    // (Alex, 22 Nov). One settings button opens a small menu: Change Photo, Reposition, Crop, Remove
    const bg = project.cover === 'none' ? '' : (project.cover || project.hub_cover || '');
    const [crop, setCrop] = useState(null);
    const [busy, setBusy] = useState(false);
    const [menu, setMenu] = useState(false);
    const [moving, setMoving] = useState(null); // { x, y } while repositioning
    const pick = useRef(null);
    const drag = useRef(null);
    const pos = moving || project.cover_pos || { x: 50, y: 50 };
    const upload = async (f) => {
        setCrop(null);
        if (!f)
            return;
        setBusy(true);
        try {
            const path = `${me.id}/cover-${room.room_id}-${Date.now()}.jpg`;
            const up = await supabase.storage.from('roar-avatars').upload(path, f, { contentType: 'image/jpeg' });
            if (up.error)
                throw up.error;
            const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl;
            onCover({ cover: url, cover_pick: 0, cover_pos: null });
        }
        catch (e) {
            toast(errText(e));
        }
        setBusy(false);
    };
    // crop the picture there is now (one's own or the hub's): fetched and handed to the cropper as a file
    const recrop = async () => {
        setMenu(false);
        try {
            const b = await (await fetch(bg)).blob();
            setCrop(new File([b], 'cover.jpg', { type: b.type || 'image/jpeg' }));
        }
        catch {
            toast('Could not open the picture');
        }
    };
    // reposition: drag the picture, Done keeps where it stands (background-position in %)
    const down = (e) => { if (!moving || e.target.closest('.prw-hero-tools'))
        return; drag.current = { x: e.clientX, y: e.clientY, p: moving, w: e.currentTarget.offsetWidth, h: e.currentTarget.offsetHeight }; e.currentTarget.setPointerCapture?.(e.pointerId); };
    const move = (e) => { const d = drag.current; if (!d)
        return; const cl = (v) => Math.max(0, Math.min(100, v)); setMoving({ x: cl(d.p.x - ((e.clientX - d.x) / d.w) * 100), y: cl(d.p.y - ((e.clientY - d.y) / d.h) * 200) }); };
    const up = () => { drag.current = null; };
    const val = (k) => (fields.find((f) => f.k === k)?.v || '').trim();
    const artist = val('Artist / Client'), work = val('Title');
    return (_jsx(_Fragment, { children: banner && _jsxs("section", { className: `prw-hero wide${bg ? ' has-bg' : ''}${moving ? ' moving' : ''}`, onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, children: [bg && _jsx("i", { className: "prw-hero-bg", style: { backgroundImage: `url(${bg})`, backgroundPosition: `${pos.x}% ${pos.y}%` } }, bg), _jsxs("span", { className: "prw-hero-tools", children: [moving ? (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "pill-btn prw-hero-pill", onClick: () => setMoving(null), children: "Cancel" }), _jsx("button", { type: "button", className: "pill-btn prw-hero-pill on", onClick: () => { onCover({ cover_pos: moving }); setMoving(null); }, children: "Done" })] })) : (_jsxs("span", { className: "prw-hero-menuwrap", children: [_jsx("button", { type: "button", className: "round prw-hero-btn", disabled: busy, onClick: (e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(menu ? false : { top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) }); }, "aria-label": "Cover settings", title: "Cover settings", "aria-expanded": !!menu, children: I.gear }), menu && createPortal(_jsxs(_Fragment, { children: [_jsx("span", { className: "prw-hero-veil", onClick: () => setMenu(false) }), _jsxs("div", { className: "menu prw-hero-menu", style: { top: menu.top, right: menu.right }, children: [_jsxs("button", { type: "button", onClick: () => { setMenu(false); pick.current?.click(); }, children: [I.image, _jsx("span", { children: bg ? 'Change Photo' : 'Add a Photo' })] }), bg && _jsxs("button", { type: "button", onClick: () => { setMenu(false); setMoving({ ...(project.cover_pos || { x: 50, y: 50 }) }); }, children: [MOVE_I, _jsx("span", { children: "Reposition" })] }), bg && _jsxs("button", { type: "button", onClick: recrop, children: [CROP_I, _jsx("span", { children: "Crop" })] }), bg && _jsxs(_Fragment, { children: [_jsx("hr", {}), _jsxs("button", { type: "button", className: "danger", onClick: () => { setMenu(false); if (window.confirm('Remove the cover? The banner goes back to its colour.'))
                                                                onCover({ cover: project.hub_cover ? 'none' : null, cover_pos: null }); }, children: [I.trash, _jsx("span", { children: "Remove" })] })] }), !bg && project.cover === 'none' && project.hub_cover && _jsxs("button", { type: "button", onClick: () => { setMenu(false); onCover({ cover: null, cover_pos: null }); }, children: [I.image, _jsx("span", { children: "Use the Hub's Picture" })] })] })] }), document.body)] })), _jsx("input", { ref: pick, type: "file", accept: "image/*", hidden: true, onChange: (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f)
                                setCrop(f); } })] }), moving && _jsx("span", { className: "prw-hero-hint", children: "Drag the picture" }), _jsx("div", { className: "prw-hero-in", children: _jsx("h2", { children: artist || work ? _jsxs(_Fragment, { children: [artist, artist && work && _jsx("span", { className: "prw-hero-sep", children: " \u2013 " }), work && _jsx("em", { children: work })] }) : room.title }) }), crop && _jsx(CropModal, { file: crop, wide: 3, title: "Project cover", onDone: upload, onClose: () => setCrop(null) })] }) }));
}
const BACK_I = tsv(_jsx("path", { d: "M15 5l-7 7 7 7" }));
const SWAP_I = tsv(_jsx("path", { d: "M7 7h12M15 3l4 4-4 4M17 17H5M9 13l-4 4 4 4" }));
const SEND_I = tsv(_jsx("path", { d: "M4 12 20 4l-5 16-3.5-6.5z" }));
const FWD_I = tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M14 5l6 6-6 6" }), _jsx("path", { d: "M20 11H9a5 5 0 0 0-5 5v3" })] }));
// an ordino message in the chat: sent with file.ordino, or (sent before that) the text "📋 Label: Title / when / link"
// the ordino's name with its artist (Alex, 22 Nov: "we want the name too: Ιουλία Καλλιμάνη – INTRO VIDEO")
export const ordName = (o, artist = '') => [o.artist || artist, o.title].filter(Boolean).join(' – ') || 'Ordino';
const ORD_URL = /https:\/\/themadlions\.com\/roardino\/\?t=[\w-]+/;
export function ordinoOf(m) {
    if (m.file?.ordino?.url)
        return m.file.ordino;
    if (m.kind !== 'text' || !String(m.body || '').startsWith('📋'))
        return null;
    const url = (String(m.body).match(ORD_URL) || [])[0];
    if (!url)
        return null;
    const lines = String(m.body).split('\n').map((x) => x.trim()).filter(Boolean);
    const head = lines[0].replace(/^📋\s*/, '');
    const cut = head.indexOf(': ');
    return { url, label: cut > 0 ? head.slice(0, cut) : 'Ordino', title: cut > 0 ? head.slice(cut + 2) : head, when: lines.length > 2 ? lines[1] : '' };
}
// its card: the label, the title, the day / call / place, View for everyone, and the link with Copy
export function OrdinoCard({ o, onView }) {
    const [done, setDone] = useState(false);
    const when = o.when || [o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ');
    const copy = async (e) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(o.url);
        }
        catch {
            const t = document.createElement('textarea');
            t.value = o.url;
            document.body.appendChild(t);
            t.select();
            try {
                document.execCommand('copy');
            }
            catch { /* nothing more to try */ }
            t.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
    };
    return (_jsxs("span", { className: "ordc", style: { '--oa': o.accent || '#d4a017' }, onClick: (e) => e.stopPropagation(), children: [_jsxs("span", { className: "ordc-top", children: [_jsx("i", { className: "ordc-ico", children: TAB_I.files }), _jsxs("span", { className: "ordc-text", children: [_jsx("span", { className: "ordc-label", children: o.label || 'Ordino' }), _jsx("b", { children: ordName(o) }), when && _jsx("small", { children: when })] })] }), _jsx("button", { type: "button", className: "ordc-view", onClick: (e) => { e.stopPropagation(); onView(); }, children: "View the Ordino" }), _jsxs("span", { className: "ordc-link", children: [_jsx("a", { href: o.url, target: "_blank", rel: "noopener noreferrer", onClick: (e) => e.stopPropagation(), children: o.url.replace(/^https:\/\//, '') }), _jsxs("button", { type: "button", className: "ordc-copy", onClick: copy, children: [done ? I.check : COPY_I, _jsx("span", { children: done ? 'Copied' : 'Copy' })] })] })] }));
}
const COPY_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "14", height: "14", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("rect", { x: "8", y: "8", width: "12", height: "12", rx: "3" }), _jsx("path", { d: "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" })] });
// the ordino read inside RoarMe, its own published page in a window
export function OrdinoView({ o, onClose, onSend }) {
    useEffect(() => { const k = (e) => { if (e.key === 'Escape')
        onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
    return createPortal(_jsx("div", { className: "prd", onClick: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("div", { className: "prd-card prw-ordwin", children: [_jsxs("div", { className: "prd-head", children: [_jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: ordName(o) }), _jsx("small", { children: o.label || 'Ordino' })] }), onSend && _jsxs("button", { type: "button", className: "pill-btn", onClick: onSend, children: [FWD_I, _jsx("span", { children: "Send to\u2026" })] }), _jsxs("a", { className: "pill-btn", href: o.url, target: "_blank", rel: "noopener noreferrer", children: [I.right, _jsx("span", { children: "Open" })] }), _jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", children: I.x })] }), _jsx("iframe", { className: "prw-ordframe", src: o.url, title: o.title || 'Ordino' })] }) }), document.body);
}
// pick chats to send to: groups first, this chat marked
const CHAN_NAME = { pre: 'Pre Production', prod: 'Production', post: 'Post Production' };
const CHAN_C = { pre: '#d48806', prod: '#e5483f', post: '#7b4dff' };
// the share arrow's menu (Alex, 22 Nov): this project's three chats, so you know where it goes, then another chat or person
function ShareMenu({ at, chans, onClose, onChan, onOther }) {
    const w = 290;
    const left = Math.max(10, Math.min(window.innerWidth - w - 10, (at?.right ?? window.innerWidth / 2) - w));
    const below = (at?.bottom ?? 100) + 6;
    const up = below + 220 > window.innerHeight;
    const style = { '--sl': `${left}px`, '--sw': `${w}px`, '--st': up ? 'auto' : `${below}px`, '--sb': up ? `${window.innerHeight - (at?.top ?? 0) + 6}px` : 'auto' };
    return createPortal(_jsxs("div", { className: "prw-portal prw-share-portal", children: [_jsx("span", { className: "prw-scrim", onClick: onClose }), _jsxs("div", { className: "menu prw-share-menu", style: style, onClick: (e) => e.stopPropagation(), children: [_jsx("small", { className: "prw-share-cap", children: "Send to" }), chans ? ['pre', 'prod', 'post'].filter((c) => chans.includes(c)).map((c) => _jsxs("button", { type: "button", onClick: () => onChan(c), children: [_jsx("i", { className: "prw-share-dot", style: { '--c': CHAN_C[c] } }), _jsx("span", { children: CHAN_NAME[c] })] }, c))
                        : _jsxs("button", { type: "button", onClick: () => onChan(null), children: [SEND_I, _jsx("span", { children: "This Chat" })] }), _jsx("hr", {}), _jsxs("button", { type: "button", onClick: onOther, children: [FWD_I, _jsx("span", { children: "Another Chat or Person\u2026" })] })] })] }), document.body);
}
function SendPick({ rooms, titleOf, here, onClose, onSend, title = 'Send the Ordino', people = {}, me = {} }) {
    const [q, setQ] = useState('');
    const [pick, setPick] = useState([]);
    const [busy, setBusy] = useState(false);
    const list = rooms.filter((r) => !r.archived).filter((r) => !q.trim() || titleOf(r).toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'group' ? -1 : 1));
    const flip = (id) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    return (_jsxs(Modal, { title: title, onClose: onClose, foot: _jsx("div", { className: "prw-sendfoot", children: _jsx("button", { type: "button", className: "btn btn-main", disabled: !pick.length || busy, onClick: async () => { setBusy(true); try {
                    await onSend(pick);
                }
                finally {
                    setBusy(false);
                } }, children: busy ? 'Sending…' : pick.length ? `Send to ${pick.length}` : 'Send' }) }), children: [_jsx("input", { className: "prw-sendq", value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search chats", autoFocus: true }), _jsx("div", { className: "prw-sendlist", children: list.map((r) => (_jsxs("button", { type: "button", className: `prw-sendrow${pick.includes(r.room_id) ? ' on' : ''}`, onClick: () => flip(r.room_id), children: [_jsx(Avatar, { src: r.avatar_url || (r.kind === 'direct' ? people[(r.members || []).find((id) => id !== me.id)]?.avatar_url : ''), name: titleOf(r), size: 34, group: r.kind === 'group' }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: titleOf(r) }), _jsx("small", { children: r.room_id === here ? 'This chat' : r.kind === 'group' ? `${(r.members || []).length} members` : 'Direct' })] }), _jsx("i", { className: "prw-check", children: pick.includes(r.room_id) && I.check })] }, r.room_id))) })] }));
}
/* ---------- a song as a slim bar (Alex, 22 Nov: "like the ordino, a small box, the song with its waveform, play; it keeps
   playing when the chat changes and when the phone is locked; and send it as the other chats do"): the one player of the
   app plays it (so it goes on across chats, in the big player and on the lock screen); its waveform fills as it plays and
   a tap on it goes to that moment ---------- */
/* ---------- the song's waveform, 1 of the sample (Alex, 22 Nov): 1px bars every 2px, mirrored round the middle, the
   played part in the accent's pair, the rest a faint ink; drawn on a canvas at the screen's own sharpness ---------- */
function FineWave({ peaks, frac }) {
    const cv = useRef(null);
    const [w, setW] = useState(0);
    useEffect(() => { const el = cv.current; if (!el)
        return undefined; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect(); }, []);
    useEffect(() => {
        const el = cv.current;
        if (!el || !w || !peaks?.length)
            return;
        const r = window.devicePixelRatio || 1, H = el.clientHeight;
        el.width = Math.round(w * r);
        el.height = Math.round(H * r);
        const g = el.getContext('2d');
        g.setTransform(r, 0, 0, r, 0, 0);
        g.clearRect(0, 0, w, H);
        const st = getComputedStyle(el);
        const a1 = st.getPropertyValue('--halo-mine-top').trim() || st.getPropertyValue('--accent').trim() || '#3aa7e8';
        const a2 = st.getPropertyValue('--halo-mine').trim() || a1;
        const grad = g.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, a1);
        grad.addColorStop(1, a2);
        const n = Math.max(8, Math.floor(w / 2)), mid = H / 2, px = w * frac, step = peaks.length / n;
        for (let i = 0; i < n; i++) {
            let v = 0;
            for (let j = Math.floor(i * step); j < Math.max(Math.floor(i * step) + 1, Math.floor((i + 1) * step)); j++)
                v = Math.max(v, peaks[Math.min(peaks.length - 1, j)] || 0);
            const x = i * 2 + 0.5, h = Math.max(0.75, v * (mid - 1));
            const done = x < px;
            g.globalAlpha = done ? 1 : 0.32;
            g.fillStyle = done ? grad : st.color;
            g.fillRect(x, mid - h, 1, h * 2);
        }
    }, [peaks, frac, w]);
    return _jsx("canvas", { ref: cv, className: "prw-fine", "aria-hidden": "true" });
}
function SongBar({ m, from, roomId, who, onSendHere, onSendTo, onDrop }) {
    const p = usePlayer();
    const [url, setUrl] = useState('');
    useEffect(() => { let alive = true; fileLink(m.file).then((u) => { if (alive)
        setUrl(u); }).catch(() => { }); return () => { alive = false; }; }, [m.file?.path, m.file?.url]);
    const key = m.file.path || m.file.hubId;
    const mine = p.key === key;
    const playing = mine && p.playing;
    const frac = mine && p.dur ? p.at / p.dur : 0;
    const real = useWave(m.file, 240);
    const peaks = real || shapeOf(key);
    const name = (m.file.name || 'Audio').replace(AUDIO_EXT, '');
    const ext = ((m.file.name || '').match(AUDIO_EXT) || [])[1]?.toUpperCase() || 'AUDIO';
    const go = () => { if (url)
        player.toggle({ key, url, title: name, from, roomId, file: m.file }); };
    const seek = (e) => { if (!mine || !p.dur) {
        go();
        return;
    } const r = e.currentTarget.getBoundingClientRect(); player.seek((e.clientX - r.left) / r.width); };
    return (_jsxs("div", { className: `prw-song${playing ? ' on' : ''}`, children: [_jsx("button", { type: "button", className: "prw-song-play", onClick: go, disabled: !url, "aria-label": playing ? 'Pause' : 'Play', children: playing ? _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "currentColor", children: [_jsx("rect", { x: "6.5", y: "5", width: "4", height: "14", rx: "1.2" }), _jsx("rect", { x: "13.5", y: "5", width: "4", height: "14", rx: "1.2" })] }) : _jsx("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "currentColor", children: _jsx("path", { d: "M8 5.5v13l11-6.5z" }) }) }), _jsxs("span", { className: "prw-song-mid", children: [_jsxs("span", { className: "prw-song-top", children: [_jsx("b", { children: name }), _jsxs("small", { children: [ext, " \u00B7 ", sizeText(m.file.size), who ? ` · ${who}` : ''] })] }), _jsx("span", { className: "prw-wave fine", onClick: seek, role: "slider", "aria-label": "Position", "aria-valuenow": Math.round(frac * 100), tabIndex: 0, children: _jsx(FineWave, { peaks: peaks, frac: frac }) })] }), _jsx("span", { className: "prw-song-time", children: mine ? `${mmss(p.at)} / ${p.dur ? mmss(p.dur) : '–:––'}` : '' }), _jsxs("span", { className: "prw-ordacts", children: [onSendHere && _jsx("button", { type: "button", className: "round prw-ibtn", onClick: onSendHere, title: "Send to This Chat", "aria-label": "Send to This Chat", children: SEND_I }), onSendTo && _jsx("button", { type: "button", className: "round prw-ibtn", onClick: onSendTo, title: "Send to\u2026", "aria-label": "Send to\u2026", children: FWD_I }), onDrop && _jsx(Trash, { className: "prw-ibtn", onClick: onDrop })] })] }));
}
/* ---------- Admin, for the group's admins (Alex, 22 Nov: "budget, entering expenses, who worked and their fees, and the
   statistics a little more gathered below"): roar_pro_admin, read and written only by the group's admins ---------- */
const EXP_CATS = ['Equipment', 'Location', 'Crew', 'Transport', 'Food', 'Post-production', 'Props and Wardrobe', 'Other'];
const today = () => new Date().toISOString().slice(0, 10);
/* ---------- Admin's parts that fold away with an arrow (Alex, 22 Nov), kept open or shut on the device ---------- */
function Fold({ id, title, children }) {
    const key = `roarme-pra-fold-${id}`;
    const [open, setOpen] = useState(() => { try {
        return localStorage.getItem(key) !== '0';
    }
    catch {
        return true;
    } });
    const flip = () => { const v = !open; setOpen(v); try {
        localStorage.setItem(key, v ? '1' : '0');
    }
    catch { /* private window */ } };
    return (_jsxs("section", { className: `pra-fold${open ? ' open' : ''}`, children: [_jsxs("button", { type: "button", className: "pra-fold-h", onClick: flip, "aria-expanded": open, children: [_jsx("span", { children: title }), _jsx("i", { className: "pra-chev", children: I.right })] }), open && _jsx("div", { className: "pra-fold-b", children: children })] }));
}
/* ---------- People: who came in, how often, for how long, what they sent (Alex, 22 Nov) ---------- */
const spent = (s) => { const m = Math.round((Number(s) || 0) / 60); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim(); };
const ago = (t) => { if (!t)
    return ''; const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 2 ? 'now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
function Team({ room, people, me }) {
    const [stats, setStats] = useState(null);
    useEffect(() => {
        let gone = false;
        supabase.rpc('roar_visit_stats', { r: room.room_id }).then(({ data }) => { if (!gone)
            setStats(Array.isArray(data) ? Object.fromEntries(data.map((x) => [x.user_id, x])) : {}); }, () => { if (!gone)
            setStats({}); });
        return () => { gone = true; };
    }, [room.room_id]);
    const ids = room.members || [];
    if (!ids.length)
        return null;
    const has = stats && Object.keys(stats).length > 0;
    const rows = ids.map((id) => ({ id, v: stats?.[id] })).sort((a, b) => (Number(b.v?.secs) || 0) - (Number(a.v?.secs) || 0));
    const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]) || 'Member');
    return (_jsxs("div", { className: "prw-box wide prw-team", children: [_jsxs("div", { className: "prw-boxhead", children: [_jsxs("h4", { children: ["Team", _jsx("small", { children: ids.length })] }), has && _jsxs("span", { className: "prw-team-cols", children: [_jsx("span", { children: "Visits" }), _jsx("span", { children: "Time in" })] })] }), _jsx("div", { className: "prw-team-list", children: rows.map(({ id, v }) => (_jsxs("div", { className: "prw-team-row", children: [_jsx(Avatar, { src: people[id]?.avatar_url || (id === me.id ? me.avatar_url : ''), name: id === me.id ? nameOf(me) : nameFor(id), size: 24 }), _jsx("b", { children: nameFor(id) }), _jsx("small", { children: v?.last_at ? ago(v.last_at) : has ? 'not in yet' : '' }), has && _jsxs("span", { className: "prw-team-cols", children: [_jsx("span", { children: Number(v?.opens) || 0 }), _jsx("span", { children: v?.secs ? spent(Number(v.secs)).replace('under a minute', '<1 min') : '–' })] })] }, id))) })] }));
}
function People({ room, people, me }) {
    const [rows, setRows] = useState(null);
    useEffect(() => {
        let gone = false;
        (async () => {
            const [{ data: v }, { data: msgs }] = await Promise.all([
                supabase.rpc('roar_visit_stats', { r: room.room_id }),
                supabase.from('roar_messages').select('user_id').eq('room_id', room.room_id).is('deleted_at', null).neq('kind', 'system').limit(5000),
            ]);
            const sent = {};
            (msgs || []).forEach((m) => { sent[m.user_id] = (sent[m.user_id] || 0) + 1; });
            const by = Object.fromEntries((v || []).map((x) => [x.user_id, x]));
            const ids = [...new Set([...(room.members || []), ...Object.keys(by)])];
            const list = ids.map((id) => ({ id, opens: Number(by[id]?.opens) || 0, secs: Number(by[id]?.secs) || 0, days: Number(by[id]?.days) || 0, week: Number(by[id]?.week_opens) || 0, last: by[id]?.last_at, sent: sent[id] || 0 }))
                .sort((a, b) => b.secs - a.secs || b.opens - a.opens || b.sent - a.sent);
            if (!gone)
                setRows(list);
        })().catch(() => { if (!gone)
            setRows([]); });
        return () => { gone = true; };
    }, [room.room_id, room.members]);
    if (!rows)
        return _jsx("p", { className: "prj-quiet", children: "Counting\u2026" });
    if (!rows.length)
        return _jsx("p", { className: "prj-quiet", children: "No one yet." });
    const top = Math.max(1, ...rows.map((r) => r.secs));
    const nameFor = (id) => (id === me.id ? 'You' : nameOf(people[id]) || 'Member');
    return (_jsxs("div", { className: "prp", children: [rows.map((r) => (_jsxs("div", { className: "prp-row", children: [_jsx(Avatar, { src: people[r.id]?.avatar_url || (r.id === me.id ? me.avatar_url : ''), name: r.id === me.id ? nameOf(me) : nameFor(r.id), size: 34 }), _jsxs("span", { className: "prp-who", children: [_jsx("b", { children: nameFor(r.id) }), _jsx("small", { children: r.last ? `Last in ${ago(r.last)}` : 'Not in yet' })] }), _jsx("span", { className: "prp-bar", children: _jsx("i", { style: { width: `${r.secs ? Math.max(3, (r.secs / top) * 100) : 0}%` } }) }), _jsxs("span", { className: "prp-nums", children: [_jsxs("span", { children: [_jsx("b", { children: r.opens }), _jsx("small", { children: r.opens === 1 ? 'visit' : 'visits' })] }), _jsxs("span", { children: [_jsx("b", { children: r.secs ? spent(r.secs).replace('under a minute', '<1 min') : '0 min' }), _jsx("small", { children: "time in" })] }), _jsxs("span", { children: [_jsx("b", { children: r.sent }), _jsx("small", { children: r.sent === 1 ? 'message' : 'messages' })] }), _jsxs("span", { children: [_jsx("b", { children: r.week }), _jsx("small", { children: "this week" })] })] })] }, r.id))), _jsx("p", { className: "prp-note", children: "Counted since 22 November 2026, while the project is open and in sight." })] }));
}
function Admin({ room, people, me, project, toast }) {
    // the group's admins, and the members they let in (access), see this; only the group's admins choose who
    const boss = room.role === 'admin';
    const [row, setRow] = useState(undefined);
    const [exp, setExp] = useState({ what: '', amount: '', cat: 'Equipment', date: today(), by: '' });
    const [man, setMan] = useState({ name: '', role: '', fee: '' });
    useEffect(() => {
        let gone = false;
        supabase.from('roar_pro_admin').select('*').eq('room_id', room.room_id).maybeSingle().then(({ data, error }) => { if (!gone)
            setRow(error ? null : data || (boss ? { room_id: room.room_id, budget: null, currency: 'EUR', expenses: [], crew: [], access: [] } : null)); });
        return () => { gone = true; };
    }, [room.room_id]);
    const save = async (patch) => {
        const next = { ...row, ...patch };
        setRow(next);
        const body = { budget: next.budget, currency: next.currency || 'EUR', expenses: next.expenses || [], crew: next.crew || [], ...(boss ? { access: next.access || [] } : {}) };
        const { error } = boss ? await supabase.from('roar_pro_admin').upsert({ room_id: room.room_id, ...body }, { onConflict: 'room_id' })
            : await supabase.from('roar_pro_admin').update(body).eq('room_id', room.room_id);
        if (error)
            toast(errText(error));
    };
    if (row === undefined)
        return _jsx("p", { className: "prj-quiet", children: "Loading\u2026" });
    if (row === null)
        return _jsx("p", { className: "prj-quiet", children: "Only the group's admins can see this." });
    const cur = row.currency || 'EUR';
    const money = (n) => { try {
        return new Intl.NumberFormat([], { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(Number(n) || 0);
    }
    catch {
        return `${Math.round(Number(n) || 0)} ${cur}`;
    } };
    const expenses = Array.isArray(row.expenses) ? row.expenses : [];
    const crew = Array.isArray(row.crew) ? row.crew : [];
    const spent = expenses.reduce((a, x) => a + (Number(x.amount) || 0), 0);
    const fees = crew.reduce((a, x) => a + (Number(x.fee) || 0), 0);
    const unpaid = crew.filter((x) => !x.paid).reduce((a, x) => a + (Number(x.fee) || 0), 0);
    const budget = Number(row.budget) || 0;
    const used = spent + fees;
    const left = budget - used;
    const byCat = EXP_CATS.map((c) => [c, expenses.filter((x) => x.cat === c).reduce((a, x) => a + (Number(x.amount) || 0), 0)]).filter(([, n]) => n > 0);
    const names = (room.members || []).map((id) => nameOf(people[id])).filter(Boolean);
    return (_jsxs("div", { className: "pra", children: [boss && (room.members || []).some((id) => id !== me.id) && (_jsxs("div", { className: "prw-box pra-access", children: [_jsxs("div", { className: "prw-boxhead", children: [_jsx("h4", { children: "Who Sees Admin" }), _jsx("small", { className: "pra-total", children: "The group's admins always do" })] }), _jsx("div", { className: "pra-people", children: (room.members || []).filter((id) => id !== me.id).map((id) => {
                            const on = (row.access || []).includes(id);
                            return _jsxs("button", { type: "button", className: `pra-person${on ? ' on' : ''}`, onClick: () => save({ access: on ? (row.access || []).filter((x) => x !== id) : [...(row.access || []), id] }), children: [_jsx(Avatar, { src: people[id]?.avatar_url, name: nameOf(people[id]), size: 26 }), _jsx("span", { children: nameOf(people[id]) }), _jsx("i", { className: "prw-check", children: on && I.check })] }, id);
                        }) })] })), _jsxs("div", { className: "pra-sum", children: [_jsxs("label", { className: "pra-tile budget", children: [_jsx("span", { children: "Budget" }), _jsxs("span", { className: "pra-money", children: [_jsx("input", { type: "number", min: "0", step: "50", value: row.budget ?? '', placeholder: "0", onChange: (e) => setRow({ ...row, budget: e.target.value === '' ? null : Number(e.target.value) }), onBlur: () => save({ budget: row.budget }) }), _jsx("select", { value: cur, onChange: (e) => save({ currency: e.target.value }), children: ['EUR', 'USD', 'GBP'].map((c) => _jsx("option", { children: c }, c)) })] })] }), _jsxs("div", { className: "pra-tile", children: [_jsx("span", { children: "Expenses" }), _jsx("b", { children: money(spent) })] }), _jsxs("div", { className: "pra-tile", children: [_jsx("span", { children: "Fees" }), _jsx("b", { children: money(fees) }), unpaid > 0 && _jsxs("small", { children: [money(unpaid), " unpaid"] })] }), _jsxs("div", { className: `pra-tile${left < 0 ? ' over' : ''}`, children: [_jsx("span", { children: left < 0 ? 'Over budget' : 'Left' }), _jsx("b", { children: money(Math.abs(left)) })] })] }), budget > 0 && _jsx("span", { className: "prs-track pra-bar", title: `${Math.round((used / budget) * 100)}% of the budget`, children: _jsx("i", { style: { width: `${Math.min(100, (used / budget) * 100)}%` }, className: used > budget ? 'over' : '' }) }), _jsxs("div", { className: "pra-grid", children: [_jsxs("div", { className: "prw-box", children: [_jsxs("div", { className: "prw-boxhead", children: [_jsx("h4", { children: "Expenses" }), _jsx("small", { className: "pra-total", children: money(spent) })] }), _jsxs("form", { className: "pra-form", onSubmit: (e) => { e.preventDefault(); const a = Number(exp.amount); if (!exp.what.trim() || !a)
                                    return; save({ expenses: [{ id: uid(), what: exp.what.trim().slice(0, 120), amount: a, cat: exp.cat, date: exp.date, by: exp.by.trim().slice(0, 60) }, ...expenses] }); setExp({ ...exp, what: '', amount: '' }); }, children: [_jsx("input", { className: "w2", value: exp.what, onChange: (e) => setExp({ ...exp, what: e.target.value }), placeholder: "What", maxLength: 120 }), _jsx("input", { type: "number", min: "0", step: "0.01", value: exp.amount, onChange: (e) => setExp({ ...exp, amount: e.target.value }), placeholder: "Amount" }), _jsx("select", { value: exp.cat, onChange: (e) => setExp({ ...exp, cat: e.target.value }), children: EXP_CATS.map((c) => _jsx("option", { children: c }, c)) }), _jsx("input", { type: "date", value: exp.date, onChange: (e) => setExp({ ...exp, date: e.target.value }) }), _jsx("input", { list: "pra-names", value: exp.by, onChange: (e) => setExp({ ...exp, by: e.target.value }), placeholder: "Paid by", maxLength: 60 }), _jsx("button", { type: "submit", className: "round pra-add", "aria-label": "Add expense", disabled: !exp.what.trim() || !Number(exp.amount), children: I.plus })] }), byCat.length > 0 && _jsx("div", { className: "pra-cats", children: byCat.map(([c, n]) => _jsxs("span", { children: [_jsx("b", { children: money(n) }), c] }, c)) }), _jsxs("div", { className: "pra-list", children: [expenses.map((x) => (_jsxs("div", { className: "pra-row", children: [_jsxs("span", { className: "pra-what", children: [_jsx("b", { children: x.what }), _jsx("small", { children: [x.cat, x.date && new Date(x.date).toLocaleDateString([], { day: 'numeric', month: 'short' }), x.by].filter(Boolean).join(' · ') })] }), _jsx("b", { className: "pra-amt", children: money(x.amount) }), _jsx(Trash, { onClick: () => { if (window.confirm(`Delete ${x.what}?`))
                                                    save({ expenses: expenses.filter((y) => y.id !== x.id) }); } })] }, x.id))), !expenses.length && _jsx("p", { className: "prj-quiet", children: "No expenses yet." })] })] }), _jsxs("div", { className: "prw-box", children: [_jsxs("div", { className: "prw-boxhead", children: [_jsx("h4", { children: "Who Worked" }), _jsx("small", { className: "pra-total", children: money(fees) })] }), _jsxs("form", { className: "pra-form crew", onSubmit: (e) => { e.preventDefault(); if (!man.name.trim())
                                    return; save({ crew: [...crew, { id: uid(), name: man.name.trim().slice(0, 80), role: man.role.trim().slice(0, 60), fee: Number(man.fee) || 0, paid: false }] }); setMan({ name: '', role: '', fee: '' }); }, children: [_jsx("input", { list: "pra-names", value: man.name, onChange: (e) => setMan({ ...man, name: e.target.value }), placeholder: "Name", maxLength: 80 }), _jsx("input", { value: man.role, onChange: (e) => setMan({ ...man, role: e.target.value }), placeholder: "Role (DoP, Gaffer\u2026)", maxLength: 60 }), _jsx("input", { type: "number", min: "0", step: "10", value: man.fee, onChange: (e) => setMan({ ...man, fee: e.target.value }), placeholder: "Fee" }), _jsx("button", { type: "submit", className: "round pra-add", "aria-label": "Add person", disabled: !man.name.trim(), children: I.plus })] }), _jsxs("div", { className: "pra-list", children: [crew.map((x) => (_jsxs("div", { className: `pra-row${x.paid ? ' paid' : ''}`, children: [_jsxs("span", { className: "pra-what", children: [_jsx("b", { children: x.name }), _jsx("small", { children: x.role || '—' })] }), _jsx("b", { className: "pra-amt", children: money(x.fee) }), _jsx("button", { type: "button", className: `pra-paid${x.paid ? ' on' : ''}`, onClick: () => save({ crew: crew.map((y) => (y.id === x.id ? { ...y, paid: !y.paid } : y)) }), children: x.paid ? _jsxs(_Fragment, { children: [I.check, "Paid"] }) : 'Unpaid' }), _jsx(Trash, { onClick: () => { if (window.confirm(`Delete ${x.name}?`))
                                                    save({ crew: crew.filter((y) => y.id !== x.id) }); } })] }, x.id))), !crew.length && _jsx("p", { className: "prj-quiet", children: "No one added yet." })] })] })] }), _jsx("datalist", { id: "pra-names", children: names.map((n) => _jsx("option", { value: n }, n)) }), _jsx(Fold, { id: "people", title: "People", children: _jsx(People, { room: room, people: people, me: me }) }), _jsx(Fold, { id: "numbers", title: "The Chat in Numbers", children: _jsx(Stats, { room: room, people: people, me: me, project: project, compact: true }) })] }));
}
/* ---------- the project's settings, a page of its own (Alex, 22 Nov: "the gear opens a page with all of it, the details'
   fields set from there, only the written ones on the Overview; navigation inside, back and with a swipe") ---------- */
const SET_I = {
    banner: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "3" }), _jsx("path", { d: "m3 16 5-5 4 4 3-3 6 6" }), _jsx("circle", { cx: "16", cy: "9", r: "1.6" })] })),
    hub: tsv(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "3" }), _jsx("circle", { cx: "5", cy: "6", r: "2" }), _jsx("circle", { cx: "19", cy: "6", r: "2" }), _jsx("circle", { cx: "12", cy: "20", r: "2" }), _jsx("path", { d: "M6.6 7.3 9.7 10M17.4 7.3 14.3 10M12 15v3" })] })),
    details: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "4", width: "16", height: "16", rx: "3" }), _jsx("path", { d: "M8 9h8M8 13h8M8 17h5" })] })),
    stages: tsv(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "6", cy: "12", r: "2.2" }), _jsx("circle", { cx: "12", cy: "12", r: "2.2" }), _jsx("circle", { cx: "18", cy: "12", r: "2.2" })] })),
    date: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "5", width: "16", height: "15", rx: "3" }), _jsx("path", { d: "M8 3v4M16 3v4M4 10h16" })] })),
    tabs: tsv(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "6", width: "18", height: "12", rx: "6" }), _jsx("circle", { cx: "9", cy: "12", r: "2" })] })),
    side: tsv(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 6h10M4 12h7M4 18h10" }), _jsx("path", { d: "M17 9l3 3-3 3" })] })),
    back: tsv(_jsx("path", { d: "M15 5l-7 7 7 7" })),
    up: tsv(_jsx("path", { d: "M6 15l6-6 6 6" })),
    down: tsv(_jsx("path", { d: "M6 9l6 6 6-6" })),
};
// the project's details in its settings (Alex, 22 Nov: "take Budget and Add Field out, gathered, in one line if they fit")
const MAIN_FIELDS = ['Artist / Client', 'Title', 'Category'];
// who sees which chat, in Project Settings (Alex, 22 Nov: "on the desktop I could not find the members list"): every member with
// Pre · Prod · Post (admins see all three); only the group's admins change them (roar_set_channels, project-channels.sql)
function MembersChats({ room, me, people, boss, toast, onClose }) {
    const [rows, setRows] = useState(null);
    const load = useCallback(async () => {
        const { data } = await supabase.from('roar_members').select('user_id, role, channels').eq('room_id', room.room_id);
        setRows(data || []);
    }, [room.room_id]);
    useEffect(() => { load(); }, [load]);
    // Add All Team (Alex, 26 Nov, supabase/hub-team.sql): my Hub Members, each in their category, in one tap; a new project
    // group no longer takes them by itself
    const [team, setTeam] = useState(null);
    const [extra, setExtra] = useState({});
    useEffect(() => {
        if (!boss)
            return;
        supabase.from('roar_hub_members').select('member').eq('owner', me.id).then(({ data }) => setTeam((data || []).map((x) => x.member)));
    }, [boss, me.id]);
    const missing = (team || []).filter((u) => rows && !rows.some((r) => r.user_id === u));
    const [adding, setAdding] = useState(false);
    const addTeam = async () => {
        setAdding(true);
        const { data, error } = await supabase.rpc('roar_add_hub_team', { r: room.room_id });
        setAdding(false);
        if (error) {
            toast(errText(error));
            return;
        }
        const ids = missing.filter((u) => !people[u]);
        if (ids.length) {
            const { data: ps } = await supabase.from('roar_people').select('*').in('id', ids);
            setExtra((x) => { const n = { ...x }; for (const q of ps || [])
                n[q.id] = q; return n; });
        }
        toast(data ? `${data} added` : 'Everyone is in already');
        load();
    };
    const flip = async (r, k) => {
        const had = r.channels || ['prod'];
        const next = had.includes(k) ? had.filter((x) => x !== k) : [...had, k];
        setRows((list) => list.map((x) => (x.user_id === r.user_id ? { ...x, channels: next } : x)));
        const { error } = await supabase.rpc('roar_set_channels', { r: room.room_id, u: r.user_id, chans: next });
        if (error) {
            toast(errText(error));
            load();
        }
    };
    if (!rows)
        return null;
    const list = [...rows].sort((a, b) => (a.role === 'admin') - (b.role === 'admin') || nameOf(people[a.user_id]).localeCompare(nameOf(people[b.user_id])));
    return (_jsxs(_Fragment, { children: [_jsx("small", { className: "prs2-cap", children: "Who Sees Which Chat" }), _jsx("div", { className: "prs2-box", children: list.map((r) => {
                    const p = people[r.user_id] || extra[r.user_id] || {};
                    const ch = r.role === 'admin' ? ['pre', 'prod', 'post'] : (r.channels || ['prod']);
                    return (_jsxs("div", { className: "prs2-row prs2-member", children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 32 }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: r.user_id === me.id ? 'You' : nameOf(p) }), _jsx("small", { children: r.role === 'admin' ? 'Admin · sees every chat' : ch.includes('pre') ? 'Sees the Workspace' : 'Chat only' })] }), _jsx("span", { className: "pf-chans", children: [['pre', 'Pre'], ['prod', 'Prod'], ['post', 'Post']].map(([k, l]) => _jsx("button", { type: "button", className: ch.includes(k) ? 'on' : '', disabled: !boss || r.role === 'admin', "aria-pressed": ch.includes(k), onClick: () => flip(r, k), children: l }, k)) })] }, r.user_id));
                }) }), _jsxs("div", { className: "prs2-chips", children: [_jsxs("button", { type: "button", className: "on", onClick: () => { onClose?.(); setTimeout(() => window.dispatchEvent(new Event('roarme-profile')), 60); }, children: [I.plus || '+', "Add People"] }), boss && missing.length > 0 && _jsx("button", { type: "button", disabled: adding, onClick: addTeam, children: adding ? 'Adding…' : `Add All Team (${missing.length})` })] }), !boss && _jsx("p", { className: "prs2-hint", children: "Only an admin of the group can change who sees which chat." })] }));
}
// the Workspace's own background (Alex, 22 Nov: "upload any background, with opacity and crop; the rest of the group
// that sees it sees it too"): a picture cropped on the device, kept in roar-avatars under my folder, its address and
// strength in roar_pro_projects (ws_bg, ws_bg_op), so everyone with the Workspace sees the same
function WsBackground({ room = {}, me = {}, project = {}, save, toast }) {
    const [crop, setCrop] = useState(null); // { file, to: 'this' | 'all' }
    const [busy, setBusy] = useState('');
    const all = useWsAll(me.id);
    const own = project.ws_bg && project.ws_bg !== 'none' && project.ws_bg !== all?.url ? project.ws_bg : null;
    const following = !own && project.ws_bg !== 'none' && !!all?.url;
    const [op, setOp] = useState(project.ws_bg_op ?? 40);
    useEffect(() => { setOp(project.ws_bg_op ?? 40); }, [project.ws_bg_op]);
    const [aop, setAop] = useState(all?.op ?? 40);
    useEffect(() => { setAop(all?.op ?? 40); }, [all?.op]);
    const t = useRef(null);
    const pick = useRef(null);
    const pickTo = useRef('this');
    const upload = async (f) => {
        const to = crop?.to || 'this';
        setCrop(null);
        if (!f)
            return;
        setBusy(to);
        try {
            const path = `${me.id}/wsbg-${to === 'all' ? 'all' : room.room_id}-${Date.now()}.jpg`;
            const up = await supabase.storage.from('roar-avatars').upload(path, f, { contentType: 'image/jpeg' });
            if (up.error)
                throw up.error;
            const url = supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl;
            if (to === 'all') {
                await wsAllSet(me.id, { url, op: all?.op ?? 40 });
                toast?.('Background set for all projects');
            }
            else {
                save({ ws_bg: url });
                toast?.('Background set for this project');
            }
        }
        catch (e) {
            toast?.(errText(e));
        }
        setBusy('');
    };
    const reCrop = async (url, to) => { try {
        const r = await fetch(url);
        const b = await r.blob();
        setCrop({ file: new File([b], 'bg.jpg', { type: b.type || 'image/jpeg' }), to });
    }
    catch {
        toast?.('Could not open the picture');
    } };
    const strength = (v) => { setOp(v); clearTimeout(t.current); t.current = setTimeout(() => save({ ws_bg_op: v }), 350); };
    const allStrength = (v) => { setAop(v); clearTimeout(t.current); t.current = setTimeout(() => wsAllSet(me.id, { url: all.url, op: v }).catch((e) => toast?.(errText(e))), 350); };
    const setAll = async (v, msg) => { setBusy('all'); try {
        await wsAllSet(me.id, v);
        if (msg)
            toast?.(msg);
    }
    catch (e) {
        toast?.(errText(e));
    } setBusy(''); };
    const open = (to) => { pickTo.current = to; pick.current?.click(); };
    return (_jsxs("div", { className: "prs2-wsbg", children: [_jsx("input", { ref: pick, type: "file", accept: "image/*", hidden: true, onChange: (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f)
                    setCrop({ file: f, to: pickTo.current }); } }), _jsxs("div", { className: "prs2-row prs2-wsbg-top", children: [_jsx("i", { className: "prs2-ic", children: SET_I.banner }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Background \u00B7 This Project" }), _jsx("small", { children: own ? 'Its own, everyone in the Workspace sees it' : following ? 'The one for all projects' : project.ws_bg === 'none' ? 'None here' : 'A picture behind the Workspace' })] }), (own || following) && _jsx("span", { className: "prs2-wsbg-thumb", style: { backgroundImage: `url("${own || all.url}")` } })] }), _jsxs("div", { className: "prs2-wsbg-acts", children: [_jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: () => open('this'), children: busy === 'this' ? 'Uploading…' : own ? 'Change' : 'Own Picture' }), own && _jsx("button", { type: "button", className: "pill-btn", onClick: () => reCrop(own, 'this'), children: "Crop" }), own && all?.url && _jsx("button", { type: "button", className: "pill-btn", onClick: () => save({ ws_bg: null }), children: "Use the One for All" }), own && !all?.url && _jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: () => setAll({ url: own, op: project.ws_bg_op ?? 40 }, 'Now on all projects'), children: "Use for All Projects" }), (own || following) && _jsx("button", { type: "button", className: "pill-btn danger", onClick: () => save({ ws_bg: all?.url ? 'none' : null }), children: all?.url ? 'None Here' : 'Remove' }), project.ws_bg === 'none' && all?.url && _jsx("button", { type: "button", className: "pill-btn", onClick: () => save({ ws_bg: null }), children: "Use the One for All" })] }), own && _jsxs("label", { className: "prs2-wsbg-op", children: [_jsx("span", { children: "Opacity" }), _jsx("input", { type: "range", min: "5", max: "100", step: "5", value: op, onChange: (e) => strength(Number(e.target.value)) }), _jsxs("b", { children: [op, "%"] })] }), _jsxs("div", { className: "prs2-row prs2-wsbg-top", children: [_jsx("i", { className: "prs2-ic", children: SET_I.banner }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Background \u00B7 All Projects" }), _jsx("small", { children: all?.url ? 'Every project without its own' : 'One picture for every project' })] }), all?.url && _jsx("span", { className: "prs2-wsbg-thumb", style: { backgroundImage: `url("${all.url}")` } })] }), _jsxs("div", { className: "prs2-wsbg-acts", children: [_jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: () => open('all'), children: busy === 'all' ? 'Saving…' : all?.url ? 'Change' : 'Upload' }), own && all?.url && own !== all.url && _jsx("button", { type: "button", className: "pill-btn", disabled: !!busy, onClick: () => setAll({ url: own, op: project.ws_bg_op ?? 40 }, 'This one is now on all projects'), children: "Use This Project's" }), all?.url && _jsx("button", { type: "button", className: "pill-btn", onClick: () => reCrop(all.url, 'all'), children: "Crop" }), all?.url && _jsx("button", { type: "button", className: "pill-btn danger", disabled: !!busy, onClick: () => setAll(null, 'Removed from all projects'), children: "Remove" })] }), all?.url && _jsxs("label", { className: "prs2-wsbg-op", children: [_jsx("span", { children: "Opacity" }), _jsx("input", { type: "range", min: "5", max: "100", step: "5", value: aop, onChange: (e) => allStrength(Number(e.target.value)) }), _jsxs("b", { children: [aop, "%"] })] }), crop && _jsx(CropModal, { file: crop.file, wide: 0.8, title: "Background", onDone: upload, onClose: () => setCrop(null) })] }));
}
function ProSettings({ start = 'home', roomId, room = {}, me = {}, people = {}, boss, toast, project, save, fields, setField, hidden, flipTab, adminIn, notesOn, bannerOn, dateName, onStop, onClose }) {
    const [stack, setStack] = useState([start]); // the pages walked into; back goes one step out
    const page = stack[stack.length - 1];
    const [dir, setDir] = useState(1);
    const go = (p) => { setDir(1); setStack((l) => [...l, p]); };
    const back = () => { if (stack.length < 2)
        onClose();
    else {
        setDir(-1);
        setStack((l) => l.slice(0, -1));
    } };
    const backRef = useRef(back);
    backRef.current = back;
    const box = useRef(null);
    // Escape and a slide to the right go one step back
    useEffect(() => {
        const k = (e) => { if (e.key === 'Escape') {
            e.stopPropagation();
            backRef.current();
        } };
        document.addEventListener('keydown', k, true);
        const el = box.current;
        let s = null;
        const ts = (e) => { const t = e.touches[0]; s = e.touches.length === 1 && !e.target.closest?.('input, textarea, select') ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; };
        const te = (e) => { if (!s)
            return; const t = e.changedTouches[0]; const dx = t.clientX - s.x, dy = t.clientY - s.y; const quick = Date.now() - s.t < 600; s = null; if (dx > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && quick)
            backRef.current(); };
        el?.addEventListener('touchstart', ts, { passive: true });
        el?.addEventListener('touchend', te);
        return () => { document.removeEventListener('keydown', k, true); el?.removeEventListener('touchstart', ts); el?.removeEventListener('touchend', te); };
    }, []);
    const [list, setList] = useState(() => stagesOf(project).map((x) => ({ ...x })));
    const put = (i, patch) => setList((l) => l.map((x, n) => (n === i ? { ...x, ...patch } : x)));
    const keepStages = (next) => { setList(next); const clean = next.map((x) => ({ ...x, name: (x.name || '').trim().slice(0, 30) || 'Stage' })); save({ stages: clean, ...(clean.some((x) => x.id === project.status) ? {} : { status: clean[0].id }) }); };
    const titles = { home: 'Project Settings', info: 'Project Info', stages: 'Stages', hub: 'Production Hub' };
    const [hubMine, setHubMine] = useState(null);
    useEffect(() => { hubMe().then(setHubMine, () => { }); }, []);
    const [hub, setHub] = useState(undefined); // undefined while asking, null when not linked
    const [hubBusy, setHubBusy] = useState(false);
    useEffect(() => { let gone = false; hubState(roomId, true).then((x) => { if (!gone)
        setHub(x); }, () => { if (!gone)
        setHub(null); }); return () => { gone = true; }; }, [roomId, page]);
    const hubDo = async (body, ok) => { setHubBusy(true); try {
        const r = await hubCall({ room: roomId, ...body });
        setHub(await hubState(roomId, true));
        if (r?.error)
            toast(r.error);
        else if (ok)
            toast(ok);
    }
    catch (e) {
        toast(e.message || 'The hub did not answer');
    } setHubBusy(false); };
    const row = (k, label, sub, onClick) => _jsxs("button", { type: "button", className: "prs2-row", onClick: onClick, children: [_jsx("i", { className: "prs2-ic", children: SET_I[k] }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: label }), sub && _jsx("small", { children: sub })] }), _jsx("span", { className: "prs2-go", children: I.right })] });
    return (_jsxs("div", { ref: box, className: "prs2", role: "dialog", "aria-label": titles[page], children: [_jsxs("div", { className: "prs2-head", children: [_jsx("button", { type: "button", className: "round prs2-back", onClick: back, "aria-label": stack.length < 2 ? 'Close' : 'Back', title: stack.length < 2 ? 'Close' : 'Back', children: stack.length < 2 ? I.x : SET_I.back }), _jsx("b", { children: titles[page] }), _jsx("span", { className: "prs2-gap" })] }), _jsxs("div", { className: `prs2-body ${dir > 0 ? 'fwd' : 'bwd'}`, children: [page === 'home' && (_jsxs(_Fragment, { children: [_jsx("div", { className: "prs2-box", children: isDelivered(project)
                                    ? _jsxs("button", { type: "button", className: "prs2-row", onClick: () => save({ status: (pickStages(project).slice(-1)[0] || stagesOf(project)[0]).id }), children: [_jsx("i", { className: "prs2-ic", children: I.archive || I.check }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Back to Active" }), _jsx("small", { children: "Delivered, in Archived Projects" })] })] })
                                    : doneStage(project) && _jsxs("button", { type: "button", className: "prs2-row", onClick: () => save({ status: doneStage(project).id }), children: [_jsx("i", { className: "prs2-ic", children: I.check }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Mark as Delivered" }), _jsx("small", { children: "It moves to Archived Projects" })] })] }) }), _jsx("small", { className: "prs2-cap", children: "Details" }), _jsx("datalist", { id: "prs2-cats", children: CATEGORIES.map((c) => _jsx("option", { value: c }, c)) }), _jsx("div", { className: "prs2-box prs2-trio", children: MAIN_FIELDS.map((k) => {
                                    const i = fields.findIndex((f) => f.k === k);
                                    const f = i >= 0 ? fields[i] : { k, v: '' };
                                    return (_jsxs("label", { className: "prs2-cell", children: [_jsx("small", { children: k }), _jsx(Field, { className: "prs2-fv", value: f.v, placeholder: "Not written", list: k === 'Category' ? 'prs2-cats' : undefined, onSave: (v) => (i >= 0 ? setField(i, { v: v.slice(0, 200) }) : save({ fields: [...fields, { k, v: v.slice(0, 200) }] })) })] }, k));
                                }) }), _jsx("small", { className: "prs2-cap", children: "Stage" }), _jsx("div", { className: "prs2-chips", children: pickStages(project).map((x) => _jsxs("button", { type: "button", className: project.status === x.id ? 'on' : '', style: { '--pc': x.c }, onClick: () => save({ status: x.id }), children: [_jsx("i", { className: "prw-dot" }), x.name] }, x.id)) }), _jsx("small", { className: "prs2-cap", children: dateName }), _jsx("div", { className: "prs2-box", children: _jsxs("label", { className: "prs2-row prs2-dateline", children: [_jsx("span", { className: "prs2-t", children: _jsx("b", { children: project.due ? new Date(`${project.due}T12:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Not set' }) }), _jsx("input", { type: "date", value: project.due || '', onChange: (e) => save({ due: e.target.value || null }), "aria-label": dateName }), project.due && _jsx("button", { type: "button", className: "pill-btn prs2-clear", onClick: (e) => { e.preventDefault(); save({ due: null }); }, children: "Clear" })] }) }), room.members?.length > 0 && _jsx(MembersChats, { room: room, me: me, people: people, boss: boss, toast: toast, onClose: onClose }), _jsx("small", { className: "prs2-cap", children: "Tabs" }), _jsx("div", { className: "prs2-chips prs2-tabchips", children: OPTIONAL.map(([k, l]) => (k === 'stats' && adminIn ? ['admin', 'Admin'] : [k, l])).map(([k, l]) => _jsxs("button", { type: "button", className: hidden.includes(k) ? '' : 'on', "aria-pressed": !hidden.includes(k), onClick: () => flipTab(k), children: [TAB_I[k], l] }, k)) }), _jsx("small", { className: "prs2-cap", children: "More" }), _jsxs("div", { className: "prs2-box", children: [row('hub', 'Production Hub', hub === undefined ? '' : hub ? `A project of ${hub.hub}` : 'Not in a hub', () => go('hub')), _jsx(WsBackground, { room: room, me: me, project: project, save: save, toast: toast }), _jsxs("button", { type: "button", className: "prs2-row", onClick: () => setPrefs({ proBanner: !getPrefs().proBanner }), children: [_jsx("i", { className: "prs2-ic", children: SET_I.banner }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Banner" }), _jsx("small", { children: "The project's cover picture with its name, on top of the Overview" })] }), _jsx("i", { className: `prw-sw${bannerOn ? ' on' : ''}` })] }), _jsxs("button", { type: "button", className: "prs2-row", onClick: () => setPrefs({ proNotes: !getPrefs().proNotes }), children: [_jsx("i", { className: "prs2-ic", children: SET_I.side }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Show What Went to the Side" }), _jsx("small", { children: "A small line in the chat when a photo or file goes to the project" })] }), _jsx("i", { className: `prw-sw${notesOn ? ' on' : ''}` })] }), _jsxs("button", { type: "button", className: "prs2-row danger", onClick: onStop, children: [_jsx("i", { className: "prs2-ic", children: I.trash }), _jsxs("span", { className: "prs2-t", children: [_jsx("b", { children: "Stop Being a Project" }), _jsx("small", { children: "The chat stays; the stage, details, tasks and locations go. In the hub the project stays, unlinked." })] })] })] })] })), page === 'hub' && (_jsx(_Fragment, { children: hub ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "prs2-box prs2-pad prs2-hubon", children: [_jsx("i", { className: "prs2-hubdot" }), _jsxs("span", { className: "prs2-t", children: [_jsxs("b", { children: ["A project of ", hub.hub] }), _jsx("small", { children: hub.last ? `Last kept the same ${new Date(hub.last).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet' })] })] }), hub.error && _jsx("p", { className: "prs2-hint prs2-err", children: hub.error }), _jsx("p", { className: "prs2-hint", children: "Its name, stage, shoot day, category, tasks and locations are kept the same here and in the hub." }), _jsxs("div", { className: "prs2-hubacts", children: [_jsx("button", { type: "button", className: "pill-btn", disabled: hubBusy, onClick: () => hubDo({ action: 'sync' }, 'Up to date'), children: hubBusy ? 'Working\u2026' : 'Sync Now' }), boss && _jsx("button", { type: "button", className: "pill-btn prs2-unlink", disabled: hubBusy, onClick: () => { if (window.confirm(`Unlink this project from ${hub.hub}? The group here and the project in the hub both stay; they just stop following each other.`))
                                                hubDo({ action: 'unlink' }, 'Unlinked'); }, children: "Unlink" })] })] })) : hub === null && (hubMine ? (_jsxs(_Fragment, { children: [_jsxs("p", { className: "prs2-hint", children: ["This project is not in ", hubMine.hub, " yet."] }), _jsx("button", { type: "button", className: "btn btn-main prs2-hubgo", disabled: hubBusy || !boss, onClick: () => hubDo({ action: 'link' }, `Now a project of ${hubMine.hub}`), children: hubBusy ? 'Adding\u2026' : `Add to ${hubMine.hub}` }), !boss && _jsx("p", { className: "prs2-hint", children: "Only an admin of the group can add it." })] })) : _jsx("p", { className: "prs2-hint", children: "Link RoarMe to your production hub in Settings, Production Hub, and every project here becomes a project there." })) })), page === 'stages' && (_jsxs(_Fragment, { children: [_jsx("p", { className: "prs2-hint", children: "Tap a dot to change its colour. Changes are kept as you go." }), _jsx("div", { className: "prs2-box prs2-pad", children: _jsx("div", { className: "prw-stages", children: list.map((x, i) => (_jsxs("div", { className: "prw-stage-row", children: [_jsx("button", { type: "button", className: "prw-dotbtn", style: { '--pc': x.c }, onClick: () => keepStages(list.map((y, n) => (n === i ? { ...y, c: STAGE_COLOURS[(STAGE_COLOURS.indexOf(y.c) + 1) % STAGE_COLOURS.length] } : y))), "aria-label": "Change colour", title: "Change colour" }), _jsx("input", { value: x.name, maxLength: 30, onChange: (e) => put(i, { name: e.target.value }), onBlur: () => keepStages(list) }), list.length > 1 && _jsx("button", { type: "button", className: "round prw-del", onClick: () => keepStages(list.filter((_, n) => n !== i)), "aria-label": "Remove stage", children: I.trash })] }, x.id))) }) }), _jsxs("span", { className: "prs2-pair", children: [list.length < 10 && _jsxs("button", { type: "button", className: "pill-btn prs2-add", onClick: () => keepStages([...list, { id: uid().slice(0, 8), name: 'New Stage', c: STAGE_COLOURS[list.length % STAGE_COLOURS.length] }]), children: [I.plus, _jsx("span", { children: "Add Stage" })] }), _jsx("button", { type: "button", className: "pill-btn prs2-add", onClick: () => { if (window.confirm('Back to the five stages RoarMe starts with?'))
                                            keepStages(DEFAULT_STAGES.map((x) => ({ ...x }))); }, children: _jsx("span", { children: "Reset" }) })] })] }))] }, page)] }));
}
const POPOUT_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("rect", { x: "3.5", y: "6.5", width: "12", height: "13", rx: "2.5" }), _jsx("path", { d: "M11 3.5h7a2.5 2.5 0 0 1 2.5 2.5v7" }), _jsx("path", { d: "M20.5 3.5 13 11" })] });
const DOCK_I = _jsxs("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round", children: [_jsx("rect", { x: "3.5", y: "5", width: "17", height: "14", rx: "3" }), _jsx("path", { d: "M10 5v14" }), _jsx("path", { d: "M16.5 9.5 13 12l3.5 2.5" })] });
function Work({ room, project, kit, me, people = {}, toast, title, onJump, onChanged, rooms = [], titleOf = () => '', onSwap, phone = false }) {
    // a member who does not see Pre Production sees only the Overview, and only to look and listen (Alex, 22 Nov)
    const viewOnly = room.role !== 'admin' && !(Array.isArray(room.channels) ? room.channels : ['prod']).includes('pre');
    const stuff = useRoomStuff(room.room_id);
    const [tab, setTab] = useState(() => { try {
        return sessionStorage.getItem(`roarme-pro-tab-${room.room_id}`) || 'overview';
    }
    catch {
        return 'overview';
    } });
    const [stagesOpen, setStagesOpen] = useState(false);
    const [setOpen, setSetOpen] = useState(false); // the project's settings page
    const [mf, setMf] = useState('all');
    const [ff, setFf] = useState('all'); // the Files tab's kind (Alex, 22 Nov: a menu of the kinds there are, in the middle)
    const [view, setView] = useState(null);
    const [doc, setDoc] = useState(null);
    const [ordinoOpen, setOrdinoOpen] = useState(false);
    const [ordView, setOrdView] = useState(null);
    const artistOf = () => ((Array.isArray(project.fields) ? project.fields : []).find((f) => f.k === 'Artist / Client')?.v || '').trim();
    const [adminIn, setAdminIn] = useState(room.role === 'admin');
    // the project's own background, or the one for all projects ('none' = none here)
    const wsAll = useWsAll(me.id);
    const ownBg = project.ws_bg && project.ws_bg !== 'none' && project.ws_bg !== wsAll?.url ? project.ws_bg : null;
    const bgUrl = ownBg || (project.ws_bg === 'none' ? null : wsAll?.url || null);
    const bgOp = ownBg ? (project.ws_bg_op ?? 40) : (wsAll?.op ?? 40);
    // the Admin tab only for the group's admins (Alex, 22 Nov: "nobody else")
    useEffect(() => { setAdminIn(room.role === 'admin'); }, [room.role]);
    // a song sent on: into this chat again, or a copy of the file into each chosen chat (each chat keeps its own files)
    // anything of the Workspace sent on (Alex, 22 Nov: "the classic share arrow on all of them: one of our three chats, or
    // another chat or person"): into one of this project's chats (its channel), or a copy into each chosen chat (each
    // chat keeps its own files)
    const sendMsg = async (m, ids, chan = null) => {
        let bad = null;
        for (const id of ids) {
            let file = m.file ? { ...m.file } : null;
            if (file)
                delete file.imported;
            // a song from the hub has only a link that lasts a day: its sound is fetched once and put in the chat's own folder
            // a big one (over the chat's 50 MB for a file) goes as the hub's own link, which lasts about two months
            if (file?.url && !file.path && Number(file.size) > 48e6) {
                // a big one becomes an MP3 file of the chat; if that cannot be done, the hub's link that lasts two to three months
                try {
                    toast('Making an MP3 of it…');
                    const r = await fetch(file.url);
                    if (!r.ok)
                        throw new Error('The hub did not give the file');
                    const mp3 = await toMp3(await r.blob());
                    if (mp3.size > 48e6)
                        throw new Error('Still too big');
                    const name = `${(file.name || 'Song').replace(/\.[a-z0-9]+$/i, '')}.mp3`;
                    const to = `${id}/${uid()}-${name.replace(/[^\w.\- ]+/g, '_')}`;
                    const { error } = await supabase.storage.from('roar-files').upload(to, mp3, { contentType: 'audio/mpeg' });
                    if (error)
                        throw error;
                    file = { name, size: mp3.size, type: 'audio/mpeg', path: to, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}) };
                }
                catch {
                    file = { name: file.name || 'Song', size: file.size, type: file.type || 'audio/mpeg', url: file.keep || file.url, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}), hubLink: true };
                }
            }
            else if (file?.url && !file.path) {
                try {
                    const r = await fetch(file.url);
                    if (!r.ok)
                        throw new Error('The hub did not give the file');
                    const blob = await r.blob();
                    const name = file.name || 'Song';
                    const to = `${id}/${uid()}-${name.replace(/[^\w.\- ]+/g, '_')}`;
                    const { error } = await supabase.storage.from('roar-files').upload(to, blob, { contentType: blob.type || 'audio/mpeg' });
                    if (error)
                        throw error;
                    file = { name, size: blob.size, type: blob.type || 'audio/mpeg', path: to, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}) };
                }
                catch {
                    file = { name: file.name || 'Song', size: file.size, type: file.type || 'audio/mpeg', url: file.keep || file.url, ...(Array.isArray(file.peaks) ? { peaks: file.peaks } : {}), hubLink: true };
                }
            }
            else if (file?.path && id !== room.room_id) {
                const to = `${id}/${uid()}-${file.path.split('/').pop().replace(/^[0-9a-f-]{36}-/, '')}`;
                const { error } = await supabase.storage.from(file.bucket || 'roar-files').copy(file.path, to);
                if (error) {
                    bad = error;
                    continue;
                }
                file = { ...file, path: to };
            }
            const { error } = await supabase.from('roar_messages').insert({ room_id: id, user_id: me.id, kind: m.kind || 'file', body: m.body || '', file: id === room.room_id ? { ...(file || {}), fromPanel: true } : file, ...(chan && id === room.room_id ? { channel: chan } : {}) });
            if (error)
                bad = error;
        }
        if (bad) {
            toast(errText(bad));
            return false;
        }
        toast(chan ? `Sent to ${CHAN_NAME[chan]}` : ids.length === 1 && ids[0] === room.room_id ? 'Sent to this chat' : `Sent to ${ids.length} chat${ids.length === 1 ? '' : 's'}`);
        return true;
    };
    const scoutMsg = (x) => {
        const url = x.mapsUrl || (x.lat != null && x.lon != null ? `https://www.google.com/maps?q=${x.lat},${x.lon}` : x.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.address)}` : '');
        const pin = x.lat != null && x.lon != null ? { location: { lat: Number(x.lat), lng: Number(x.lon), name: x.name || 'Location', addr: x.address || '' } } : null;
        return { kind: 'text', body: [`📍 ${x.name || 'Location'}`, x.address, url].filter(Boolean).join('\n'), file: pin };
    };
    const sendAny = (x, ids, chan = null) => (x.ordino ? sendOrdino(x.ordino, ids, chan)
        : x.scout ? sendMsg(scoutMsg(x.scout), ids, chan)
            : x.link ? sendMsg({ kind: 'text', body: x.link, file: null }, ids, chan)
                : sendMsg(x.msg, ids, chan));
    const [share, setShare] = useState(null);
    const [sharePick, setSharePick] = useState(null);
    const myChans = room.project && Array.isArray(room.channels) ? (room.role === 'admin' ? ['pre', 'prod', 'post'] : room.channels) : null;
    const onShare = (x) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); const r = e?.currentTarget?.getBoundingClientRect?.(); setShare({ x, r }); };
    const shareBtn = (x, cls = '') => viewOnly ? null : _jsx("button", { type: "button", className: `round prw-ibtn prw-share ${cls}`, onClick: onShare(x), title: "Send to\u2026", "aria-label": "Send to\u2026", children: FWD_I });
    const songBar = (m) => (m.hub
        ? _jsx(SongBar, { m: m, from: title, roomId: room.room_id, who: "From the Hub", onSendTo: onShare({ msg: { kind: 'file', body: '', file: m.file } }) }, m.id)
        : _jsx(SongBar, { m: m, from: title, roomId: room.room_id, who: m.user_id === me.id ? 'You' : nameOf(people[m.user_id]).split(' ')[0], onSendTo: onShare({ msg: m }), onDrop: () => drop(m, 'this song') }, m.id));
    // the ordino goes into a chat as a message with its link (Alex, 22 Nov: "throw it in the group, or send it to another")
    const sendOrdino = async (o, ids, chan = null) => {
        const when = [o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ');
        const name = ordName({ ...o, title: o.title || title }, artistOf());
        const body = `📋 ${o.label || 'Ordino'}: ${name}${when ? `\n${when}` : ''}\n${o.url}`;
        const { error } = await supabase.from('roar_messages').insert(ids.map((id) => ({ room_id: id, user_id: me.id, kind: 'text', body, ...(chan && id === room.room_id ? { channel: chan } : {}), file: { ...(id === room.room_id ? { fromPanel: true } : {}), ordino: { url: o.url, token: o.token || '', label: o.label || '', title: o.title || title, artist: o.artist || artistOf(), date: o.date || '', call: o.call || '', place: o.place || '', accent: o.accent || '' } } })));
        if (error) {
            toast(errText(error));
            return false;
        }
        toast(chan ? `Ordino sent to ${CHAN_NAME[chan]}` : ids.length === 1 && ids[0] === room.room_id ? 'Ordino sent to this chat' : `Ordino sent to ${ids.length} chat${ids.length === 1 ? '' : 's'}`);
        return true;
    };
    const notesOn = !!usePrefs().proNotes;
    const bannerOn = !!usePrefs().proBanner;
    const [gone, setGone] = useState(() => new Set());
    const [isAdmin, setIsAdmin] = useState(false);
    useEffect(() => { supabase.rpc('roar_is_admin').then(({ data }) => setIsAdmin(data === true), () => { }); }, []);
    // a bin asks twice (Alex, 22 Nov): one's own thing is deleted for everyone (it leaves the chat too), an admin deletes
    // anyone's, someone else's is only taken away for me (Delete for Me)
    const drop = async (m, what = 'this') => {
        const mine = m.user_id === me.id;
        const all = mine || isAdmin;
        if (!window.confirm(all ? `Delete ${what} for everyone? It leaves the chat too.` : `Remove ${what} for you? The others still see it.`))
            return;
        if (!window.confirm('Are you sure? This cannot be undone.'))
            return;
        const { error } = mine ? await supabase.from('roar_messages').update({ deleted_at: new Date().toISOString(), body: '' }).eq('id', m.id)
            : isAdmin ? await supabase.rpc('roar_admin_delete_message', { m: m.id })
                : await supabase.from('roar_msg_hides').upsert({ user_id: me.id, message_id: m.id, room_id: room.room_id });
        if (error) {
            toast(errText(error));
            return;
        }
        setGone((g) => new Set([...g, m.id]));
        if (!all)
            window.dispatchEvent(new CustomEvent('roarme-hide', { detail: { room: room.room_id, id: m.id } }));
        toast(all ? 'Deleted' : 'Removed for you');
    };
    const [hidden, setHidden] = useState(() => { try {
        return JSON.parse(localStorage.getItem(hiddenKey(room.room_id)) || '[]');
    }
    catch {
        return [];
    } });
    const flipTab = (k) => { const next = hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k]; setHidden(next); try {
        localStorage.setItem(hiddenKey(room.room_id), JSON.stringify(next));
    }
    catch { /* private window */ } };
    const save = (patch) => kit.save(room.room_id, patch).catch((e) => toast(errText(e)));
    // the first facts brought to today's set, once: Location and Lead go, Client becomes Artist / Client, Title and Category
    // come in, in FIELD_START's order with anything else after (Alex, 22 Nov)
    useEffect(() => {
        const f = (Array.isArray(project.fields) ? project.fields : []).filter((x) => x.k !== 'Location' && x.k !== 'Lead' && ((x.k || '').trim() || (x.v || '').trim()) && !(x.k === 'Field' && !(x.v || '').trim())).map((x) => (x.k === 'Client' ? { ...x, k: 'Artist / Client' } : x));
        const next = [...FIELD_START.map((k) => f.find((x) => x.k === k) || { k, v: '' }), ...f.filter((x) => !FIELD_START.includes(x.k))];
        if (JSON.stringify(next) !== JSON.stringify(project.fields || []))
            save({ fields: next });
    }, [project.room_id]); // eslint-disable-line react-hooks/exhaustive-deps
    const tabsRef = useRef([]);
    useEffect(() => {
        if (!phone)
            return undefined;
        const f = (e) => {
            if (e.detail?.room !== room.room_id)
                return;
            const keys = tabsRef.current, i = keys.indexOf(tabRef.current);
            const n = i + e.detail.dir;
            if (n < 0)
                window.dispatchEvent(new CustomEvent('roarme-pro-chat', { detail: { room: room.room_id } }));
            else if (n < keys.length)
                goTabRef.current(keys[n]);
        };
        window.addEventListener('roarme-pro-swipe', f);
        return () => window.removeEventListener('roarme-pro-swipe', f);
    }, [phone, room.room_id]);
    const tabRef = useRef('');
    const goTabRef = useRef(null);
    const goTab = (t) => { setTab(t); requestAnimationFrame(() => { const b = document.querySelector('.prw-tabs.slide .prw-bar > button.on'), bar = b?.parentElement; if (bar && bar.scrollWidth > bar.clientWidth)
        bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }); try {
        sessionStorage.setItem(`roarme-pro-tab-${room.room_id}`, t);
    }
    catch { /* private window */ } };
    // a tap on the small line in the chat ("2 photos went to Media") or on a #tag opens that tab
    useEffect(() => {
        const f = (e) => { if (e.detail?.room !== room.room_id)
            return; const t = { places: 'links', music: 'files', contacts: 'contacts' }[e.detail.tab] || e.detail.tab; if (t)
            goTab(t); };
        window.addEventListener('roarme-pro-tab', f);
        return () => window.removeEventListener('roarme-pro-tab', f);
    }, [room.room_id]);
    const assets = (stuff.assets || []).filter((m) => !gone.has(m.id) && !m.file?.fromPanel); // a copy sent from here into the chat is not counted twice
    const media = assets.filter(isMediaMsg);
    const files = assets.filter((m) => isFileMsg(m) && !isMediaMsg(m) && folderOf(m) !== 'audio');
    // the Production Hub's songs stand first in Music (Alex, 22 Nov: "where is the song?"); they play from the hub's link
    const hubSongs = (Array.isArray(project.hub_music) ? project.hub_music : []).filter((t) => t.url).map((t) => ({ id: `hub-${t.id}`, hub: true, user_id: '', created_at: t.addedAt || project.updated_at, body: '', file: { name: t.name, size: t.bytes, url: t.url, keep: t.keep || '', peaks: t.peaks, hubId: `hub-${t.id}`, type: `audio/${t.ext || 'mpeg'}` } }));
    const music = [...hubSongs, ...assets.filter((m) => isFileMsg(m) && folderOf(m) === 'audio')];
    const places = assets.filter((m) => m.file.location || m.file.live);
    const polls = assets.filter((m) => m.file.poll);
    const cards = assets.filter((m) => m.file.contact);
    const words = stuff.words.filter((m) => !gone.has(m.id) && !m.file?.fromPanel);
    const links = words.filter((m) => URL_RX.test(m.body) && ((URL_RX.lastIndex = 0), true));
    const linkCount = links.reduce((a, m) => a + [...new Set(String(m.body).match(URL_RX) || [])].filter((u) => !isMapLink(u)).length, 0);
    const maps = words.flatMap((m) => [...new Set(String(m.body).match(URL_RX) || [])].filter(isMapLink).map((u) => ({ u, m })));
    const tasks = Array.isArray(project.tasks) ? project.tasks : [];
    const scouts = Array.isArray(project.scouts) ? project.scouts : [];
    const fields = Array.isArray(project.fields) ? project.fields : [];
    const ownOrdinos = Array.isArray(project.ordinos) ? project.ordinos : [];
    // the hub's published ordinos of this project come first (roar-hub keeps them; Alex, 22 Nov), then RoarMe's own
    const ordinos = [...(Array.isArray(project.hub_ordinos) ? project.hub_ordinos : []).filter((o) => !ownOrdinos.some((x) => x.url === o.url)), ...ownOrdinos];
    const [ordLink, setOrdLink] = useState(null);
    const [ordMenu, setOrdMenu] = useState(null); // the + of Make the Ordino: { top, right }
    const addOrdLink = () => {
        const u = String(ordLink || '').trim();
        if (!/^https?:\/\/\S+$/i.test(u)) {
            toast('Paste the ordino\'s link, starting with https://');
            return;
        }
        if (ordinos.some((x) => x.url === u)) {
            setOrdLink(null);
            return;
        }
        const tok = (u.match(/[?#/]o\/([\w-]+)/) || [])[1] || '';
        save({ ordinos: [...ownOrdinos, { url: u, token: tok, label: 'Ordino', title: '', date: '', call: '', place: '', linked: true }] });
        setOrdLink(null);
    };
    const st = stageOf(project);
    const dateName = 'Shoot Day'; // the one date a project keeps (Alex, 22 Nov: "only the shoot day, the most important for everything")
    // the order Alex chose (22 Nov): Overview, Media, Files, Location Scout, Tasks, Links, Calls & Meetings, then Admin; no
    // counts on the tabs ("leave them clean")
    const TABS = [['overview', 'Overview'], ['media', 'Media'], ['files', 'Files'], ['scout', 'Location Scout'], ['tasks', 'Tasks'], ['links', 'Links'],
        ...(polls.length ? [['polls', 'Polls']] : []), ...(cards.length ? [['contacts', 'Contacts']] : []),
        adminIn ? ['admin', 'Admin'] : ['stats', 'Stats']].filter(([k]) => !hidden.includes(k));
    // on a phone the project opens on a home of its own (the cover, the songs, the ordino, the details) and tiles for the
    // rest; a tile opens its page with a back (Alex, 22 Nov: "the second, with the tiles")
    // a phone has version A (Alex, 22 Nov: "in the end I want version A"): the same tabs as a row that slides sideways
    const shownTab = !viewOnly && TABS.some((t) => t[0] === tab) ? tab : 'overview';
    tabsRef.current = TABS.map((t) => t[0]);
    tabRef.current = shownTab;
    goTabRef.current = goTab;
    const shownMedia = media.filter((m) => mf === 'all' || folderOf(m) === mf);
    const openMedia = (list, i) => setView({ items: list, index: i });
    // Artist / Client and Title name the group (Alex, 22 Nov: "as soon as something is written there it becomes the group's
    // name"): "Artist – Title", or the one that is there
    const setField = (i, patch) => {
        const next = fields.map((f, n) => (n === i ? { ...f, ...patch } : f));
        save({ fields: next });
        const val = (k) => (next.find((f) => f.k === k)?.v || '').trim();
        const name = [val('Artist / Client'), val('Title')].filter(Boolean).join(' – ').slice(0, 80);
        if (name && name !== title && ['Artist / Client', 'Title'].includes(next[i]?.k)) {
            supabase.from('roar_rooms').update({ title: name }).eq('id', room.room_id).then(({ error }) => { if (error)
                toast('Only an admin of the group can change its name');
            else
                onChanged?.(); });
        }
    };
    return (_jsxs("div", { className: `prw-work${bgUrl ? ' has-bg' : ''}${viewOnly ? ' view-only' : ''}`, style: bgUrl ? { '--wsbg': `url("${bgUrl}")`, '--wsop': bgOp / 100 } : undefined, children: [_jsxs("div", { className: "prw-top", children: [_jsxs("span", { className: "prw-pill stage still", style: { '--pc': st.c }, children: [_jsx("i", { className: "prw-dot" }), _jsx("span", { className: "prw-st-name", children: st.name })] }), project.due && _jsxs("span", { className: "prw-pill date still", children: [_jsx("span", { className: "prw-dlabel", children: "Shoot Day" }), _jsx("b", { children: new Date(`${project.due}T12:00:00`).toLocaleDateString('en-GB', { weekday: phone ? 'short' : 'long', day: 'numeric', month: phone ? 'short' : 'long', ...(project.due.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) }) })] }), _jsx("span", { className: "prw-top-gap" }), onSwap && !phone && !viewOnly && !POP_ROOM && _jsx("button", { type: "button", className: "round prw-gear prw-swap", onClick: onSwap, title: "Swap the chat and this side", "aria-label": "Swap sides", children: SWAP_I }), !phone && wsCan() && (POP_ROOM
                        ? _jsx("button", { type: "button", className: "round prw-gear prw-popout", onClick: wsDock, title: "Back into the chat window", "aria-label": "Back into the chat window", children: DOCK_I })
                        : _jsx("button", { type: "button", className: "round prw-gear prw-popout", onClick: () => wsOpen(room.room_id), title: "Open in its own window", "aria-label": "Open in its own window", children: POPOUT_I })), !viewOnly && _jsx("span", { className: "prw-gear-wrap", children: _jsx("button", { type: "button", className: `round prw-gear${setOpen ? ' on' : ''}`, onClick: () => setSetOpen(true), "aria-label": "Project settings", title: "Project settings", children: I.gear }) })] }), !viewOnly && _jsx("div", { className: `prw-tabs${phone ? ' slide' : ''}`, children: _jsx(Lens, { as: "nav", className: "prw-bar", dep: `${shownTab}${TABS.length}`, children: TABS.map(([k, l]) => _jsx("button", { type: "button", className: shownTab === k ? 'on' : '', onClick: () => goTab(k), title: l, "aria-label": l, children: phone ? _jsx("span", { className: "prw-bi", children: TAB_I[k] }) : _jsx("span", { className: "prw-bl", children: TAB_SHORT[k] || l }) }, k)) }) }), !viewOnly && shownTab === 'overview' && _jsx("div", { className: `prw-callwrap${phone ? ' slide' : ''}`, children: _jsx(CallStrip, { roomId: room.room_id }) }), _jsx("div", { className: "prw-body", children: _jsxs("div", { className: "prw-pane", children: [shownTab === 'overview' && (_jsxs("div", { className: "prw-over", children: [_jsx(Hero, { room: room, me: me, project: project, dateName: dateName, fields: fields, toast: toast, onCover: save, banner: bannerOn }), music.length > 0 && _jsxs("div", { className: "prw-songs wide", children: [music.slice(0, 3).map((m) => songBar(m)), music.length > 3 && _jsxs("button", { type: "button", className: "pill-btn prw-boxbtn prw-more-songs", onClick: () => goTab('files'), children: [_jsxs("span", { children: ["All ", music.length, " songs"] }), I.right] })] }), _jsxs("div", { className: `prw-ordbar wide${ordinos.length ? ' with-plus' : ''}`, children: [ordinos.length > 0 && _jsx("button", { type: "button", className: "round prw-ibtn prw-ordplus", onClick: (e) => { e.stopPropagation(); setOrdLink((v) => (v === null ? '' : null)); }, title: "Add an ordino's link", "aria-label": "Add an ordino's link", children: I.plus }), ordinos.length ? ordinos.map((o) => (_jsxs("div", { className: "prw-ordrow", style: { '--oa': o.accent || '#d40000' }, children: [o.date && !Number.isNaN(new Date(o.date).getTime()) ? _jsxs("i", { className: "prw-ordino-cal", children: [_jsx("small", { children: new Date(o.date).toLocaleDateString([], { month: 'short' }) }), _jsx("b", { children: new Date(o.date).getDate() })] }) : _jsx("i", { className: "prw-ordino-cal", children: _jsx("b", { children: TAB_I.files }) }), _jsxs("button", { type: "button", className: "prw-ordtext", onClick: () => setOrdView({ ...o, artist: o.artist || artistOf() }), children: [_jsx("span", { className: "prw-ordino-label", children: o.label || 'Ordino' }), _jsx("b", { children: ordName(o, artistOf()) }), _jsx("small", { children: [o.date && new Date(o.date).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }), o.call && `Call ${o.call}`, o.place].filter(Boolean).join(' · ') })] }), _jsxs("span", { className: "prw-ordacts", children: [_jsxs("button", { type: "button", className: "pill-btn", onClick: () => setOrdView({ ...o, artist: o.artist || artistOf() }), children: [TAB_I.files, _jsx("span", { children: "View" })] }), _jsxs("button", { type: "button", className: "pill-btn", onClick: onShare({ ordino: o }), children: [FWD_I, _jsx("span", { children: "Send to\u2026" })] }), o.hub ? null : _jsxs(_Fragment, { children: [!o.linked && _jsx("button", { type: "button", className: "round prw-ibtn", onClick: () => setOrdinoOpen(true), title: "Edit in Roardino", "aria-label": "Edit in Roardino", children: I.edit }), _jsx(Trash, { className: "prw-ibtn", onClick: () => { if (window.confirm('Take this ordino out of the project?') && window.confirm('Are you sure? The call sheet itself stays where it was made.'))
                                                                        save({ ordinos: ownOrdinos.filter((x) => x !== o) }); } })] })] })] }, o.token || o.url))) : (_jsxs("button", { type: "button", className: "prw-ordmake", onClick: (e) => { const r = e.currentTarget.getBoundingClientRect(); setOrdMenu({ top: r.bottom + 6, right: Math.max(10, window.innerWidth - r.right) }); }, children: [_jsx("i", { className: "prw-ordino-cal", children: _jsx("b", { children: TAB_I.files }) }), _jsxs("span", { children: [_jsx("b", { children: "Make the Ordino" }), _jsx("small", { children: "The call sheet, in Roardino; it stays here and can be sent to any chat" })] }), I.plus] })), ordMenu && createPortal(_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim prw-ordveil", "aria-label": "Close", onClick: () => setOrdMenu(null) }), _jsxs("div", { className: "menu prw-ordmenu", style: { top: ordMenu.top, right: ordMenu.right, left: 'auto', bottom: 'auto' }, children: [_jsxs("button", { type: "button", onClick: () => { setOrdMenu(null); setOrdinoOpen(true); }, children: [TAB_I.files, _jsx("span", { children: "Make the Ordino" })] }), _jsxs("button", { type: "button", onClick: () => { setOrdMenu(null); setOrdLink(''); }, children: [I.link, _jsx("span", { children: "Add Ordino Link" })] })] })] }), document.body), ordLink !== null && _jsxs("form", { className: "prw-ordlink", onSubmit: (e) => { e.preventDefault(); addOrdLink(); }, children: [_jsx("input", { autoFocus: true, type: "url", inputMode: "url", autoComplete: "off", value: ordLink, onChange: (e) => setOrdLink(e.target.value), placeholder: "https://go.themadlions.com/?o/\u2026" }), _jsx("button", { type: "submit", className: "pill-btn on", children: "Add" }), _jsx("button", { type: "button", className: "pill-btn", onClick: () => setOrdLink(null), children: "Cancel" })] })] }), (() => {
                                    const open = hidden.includes('tasks') ? [] : tasks.filter((t) => t.s !== 'done');
                                    const box = (k, title, n, body) => _jsxs("div", { className: `prw-box prw-peek prw-peek-list peek-${k}`, children: [_jsxs("div", { className: "prw-boxhead", children: [_jsx("h4", { children: title }), _jsxs("button", { type: "button", className: "pill-btn prw-boxbtn", onClick: () => goTab(k), children: [_jsx("span", { children: "See All" }), I.right] })] }), _jsx("div", { className: "prw-mini-list", children: body })] }, k);
                                    const parts = [
                                        !hidden.includes('tasks') && open.length > 0 && box('tasks', 'Tasks', `${tasks.filter((t) => t.s === 'done').length}/${tasks.length}`, open.length ? open.slice(0, 4).map((t) => _jsxs("button", { type: "button", className: "prw-mrow task", onClick: () => save({ tasks: tasks.map((x) => (x.id === t.id ? { ...x, s: 'done' } : x)) }), title: "Mark as done", children: [_jsx("i", { className: "prw-mtick" }), _jsx("span", { className: "prw-mtext", children: _jsx("b", { children: t.t }) }), t.due && _jsx("small", { className: "prw-tdue", children: dueText(t.due) })] }, t.id)) : _jsx("p", { className: "prj-quiet", children: "Everything is done." })),
                                    ].filter(Boolean);
                                    return parts.length ? _jsx("div", { className: "prw-peeks wide", children: parts }) : null;
                                })(), _jsx(HubCalendar, { room: room.room_id }), _jsx(Team, { room: room, people: people, me: me })] })), shownTab === 'media' && (_jsxs(_Fragment, { children: [_jsx("div", { className: "prw-sub", children: _jsx(Lens, { className: "seg prw-seg", dep: mf, children: [['all', 'All'], ['photos', 'Photos'], ['videos', 'Videos']].map(([k, l]) => _jsx("button", { type: "button", className: mf === k ? 'on' : '', onClick: () => setMf(k), children: l }, k)) }) }), stuff.assets === null ? _jsx("p", { className: "prj-quiet", children: "Loading\u2026" }) : shownMedia.length ? _jsx("div", { className: "prw-grid big", children: shownMedia.map((m, i) => _jsx(Tile, { m: m, onOpen: () => openMedia(shownMedia, i), onDrop: drop, share: shareBtn }, m.id)) }) : _jsx("p", { className: "prj-quiet", children: "No photos or videos yet. What is sent in the chat comes here." })] })), shownTab === 'files' && (files.length + music.length ? (() => {
                            // the kinds there are, each only when it has something; a new kind joins the menu by itself
                            const isPdf = (m) => EXT(m.file) === 'pdf' || m.file?.type === 'application/pdf';
                            const kinds = [
                                ['pdf', 'PDF', files.filter(isPdf)],
                                ['docs', 'Documents', files.filter((m) => folderOf(m) === 'docs' && !isPdf(m))],
                                ['audio', 'Music', music],
                                ['other', 'Other', files.filter((m) => folderOf(m) !== 'docs' && !isPdf(m))],
                            ].filter((k) => k[2].length);
                            const pick = kinds.some((k) => k[0] === ff) ? ff : 'all';
                            const shown = pick === 'all' ? kinds : kinds.filter((k) => k[0] === pick);
                            return (_jsxs(_Fragment, { children: [kinds.length > 1 && _jsx("div", { className: "prw-sub", children: _jsx(Lens, { className: "seg prw-seg", dep: pick, children: [['all', 'All'], ...kinds.map(([k, l]) => [k, l])].map(([k, l]) => _jsx("button", { type: "button", className: pick === k ? 'on' : '', onClick: () => setFf(k), children: l }, k)) }) }), _jsx("div", { className: "prw-filesecs", children: shown.map(([k, label, list]) => (_jsxs("section", { className: "prw-filesec", children: [pick === 'all' && _jsxs("h6", { className: "prw-h", children: [label, _jsx("small", { children: list.length })] }), k === 'audio' ? _jsx("div", { className: "prw-songs", children: list.map((m) => songBar(m)) }) : (_jsx("div", { className: "prj-list prw-files", children: list.map((m) => (_jsxs("div", { className: "prw-link", children: [_jsxs("button", { type: "button", className: "prj-row", onClick: () => setDoc(m), children: [_jsx(Thumb, { m: m }), _jsxs("span", { className: "prj-ftext", children: [_jsx("b", { children: m.file.name || 'File' }), _jsx("small", { children: [sizeText(m.file.size), m.user_id === me.id ? 'You' : nameOf(people[m.user_id]), day(m.created_at)].filter(Boolean).join(' · ') }), m.body?.trim() && _jsx("em", { children: m.body.trim() })] })] }), shareBtn({ msg: m }), _jsx(Trash, { onClick: () => drop(m, 'this file') })] }, m.id))) }))] }, k))) })] }));
                        })() : _jsx("p", { className: "prj-quiet", children: stuff.assets === null ? 'Loading…' : 'No files yet. Documents, music and anything else sent in the chat come here.' })), shownTab === 'scout' && _jsx(Scout, { project: project, save: save, room: room, toast: toast, share: shareBtn, onView: (ph, i) => openMedia(ph.map((p) => ({ id: p.path || p.url, user_id: '', created_at: project.updated_at, file: p, body: '' })), i) }), shownTab === 'links' && (linkCount + places.length + maps.length ? (_jsxs("div", { className: "prw-filesecs", children: [linkCount > 0 && _jsxs("section", { className: "prw-filesec", children: [_jsxs("h6", { className: "prw-h", children: ["Links", _jsx("small", { children: linkCount })] }), _jsx(Links, { words: links, people: people, me: me, onJump: onJump, onDrop: drop, share: shareBtn })] }), places.length + maps.length > 0 && _jsxs("section", { className: "prw-filesec", children: [_jsxs("h6", { className: "prw-h", children: ["Places", _jsx("small", { children: places.length + maps.length })] }), _jsx(Places, { list: places, maps: maps, people: people, me: me, onDrop: drop, share: shareBtn, hasUrl: (u) => scouts.some((x) => x.mapsUrl === u), onAdd: (p) => { save({ scouts: [...scouts, { id: uid(), type: 'Exterior', st: 'option', contact: '', phone: '', notes: '', tags: [], photos: [], ...p }] }); toast(`${p.name} added to Location Scout`); } })] })] })) : _jsx("p", { className: "prj-quiet", children: "No links yet. Links and places sent in the chat stay there and gather here too." })), shownTab === 'polls' && _jsx("div", { className: "prw-polls", children: polls.map((m) => _jsxs("div", { className: "prj-poll prw-pollwrap", children: [_jsx(Trash, { className: "corner", onClick: () => drop(m, 'this poll') }), _jsx(Suspense, { fallback: _jsx("p", { className: "prj-quiet", children: "Poll" }), children: _jsx(PollCard, { id: m.id, me: me.id, people: people, canStop: room.role === 'admin' }) })] }, m.id)) }), shownTab === 'contacts' && _jsx(Contacts, { list: cards, people: people, onDrop: drop, share: shareBtn }), shownTab === 'tasks' && _jsx(Board, { list: tasks, members: room.members || [], people: people, me: me, onChange: (next) => save({ tasks: next }) }), shownTab === 'stats' && _jsx(Stats, { room: room, people: people, me: me, project: project }), shownTab === 'admin' && _jsx(Admin, { room: room, people: people, me: me, project: project, toast: toast })] }, shownTab) }), stagesOpen && _jsx(Stages, { project: project, save: save, onClose: () => setStagesOpen(false) }), setOpen && _jsx(ProSettings, { start: setOpen === true ? 'home' : setOpen, roomId: room.room_id, room: room, me: me, people: people, boss: room.role === 'admin', toast: toast, project: project, save: save, fields: fields, setField: setField, hidden: hidden, flipTab: flipTab, adminIn: adminIn, notesOn: notesOn, bannerOn: bannerOn, dateName: dateName, onClose: () => setSetOpen(false), onStop: () => { if (window.confirm('Stop this group being a project? Its stage, brief, fields, tasks and locations are deleted; the chat stays.')) {
                    setSetOpen(false);
                    kit.remove(room.room_id).catch((e) => toast(errText(e)));
                } } }, String(setOpen)), doc && _jsx(DocView, { m: doc, onClose: () => setDoc(null) }), ordView && _jsx(OrdinoView, { o: ordView, onClose: () => setOrdView(null), onSend: () => { setSharePick({ ordino: ordView }); setOrdView(null); } }), share && _jsx(ShareMenu, { at: share.r, chans: myChans, onClose: () => setShare(null), onChan: async (c) => { const x = share.x; setShare(null); await sendAny(x, [room.room_id], c); }, onOther: () => { setSharePick(share.x); setShare(null); } }), sharePick && createPortal(_jsx(SendPick, { title: "Send to\u2026", people: people, me: me, rooms: rooms, titleOf: titleOf, here: room.room_id, onClose: () => setSharePick(null), onSend: async (ids) => { if (await sendAny(sharePick, ids))
                    setSharePick(null); } }), document.body), ordinoOpen && _jsx(OrdinoWindow, { onClose: () => setOrdinoOpen(false), onSent: (o) => { save({ ordinos: [o, ...ordinos.filter((x) => x.token !== o.token)].slice(0, 60) }); setOrdinoOpen(false); toast('Ordino saved in the project'); } }), view && _jsx(Viewer, { items: view.items, index: view.index, people: people, me: me, onClose: () => setView(null) })] }));
}
/* the panel: in a project the workspace, and the chat a column whose width is dragged by the edge between them; elsewhere
   the small panel of 22 Nov, its width dragged by its left edge. Widths kept on the device, a double click resets. */
const PRJ_W = 330, CHAT_W = 400;
const prjMax = () => Math.max(300, Math.min(640, window.innerWidth - 760));
const lsNum = (k, d) => { try {
    return Number(localStorage.getItem(k)) || d;
}
catch {
    return d;
} };
const lsPut = (k, v) => { try {
    localStorage.setItem(k, String(Math.round(v)));
}
catch { /* private window */ } };
export function ProPanel(props) {
    // a project, or (Alex, 22 Nov) a chat with one person, whose profile page stands at the right
    const big = (props.room.kind === 'group' && !!props.project) || !!props.profile;
    // what changed in the Production Hub comes in when the workspace opens, and every minute while it is open
    const pullRoom = props.room.kind === 'group' && props.project ? props.room.room_id : '';
    useEffect(() => { if (!pullRoom)
        return undefined; hubPull(pullRoom); const t = setInterval(() => hubPull(pullRoom), 60000); return () => clearInterval(t); }, [pullRoom]);
    // who comes into a project and for how long, for Admin's People (Alex, 22 Nov): an open, then 30 s at a time while in sight
    useEffect(() => {
        if (!pullRoom)
            return undefined;
        const visit = (opened, secs) => { supabase.rpc('roar_visit', { r: pullRoom, opened, add_secs: secs }).then(() => { }, () => { }); };
        visit(true, 0);
        const t = setInterval(() => { if (!document.hidden)
            visit(false, 30); }, 30000);
        return () => clearInterval(t);
    }, [pullRoom]);
    const [w, setW] = useState(() => lsNum('roarme-pro-w', PRJ_W));
    const [cw, setCw] = useState(() => lsNum('roarme-pro-chat', CHAT_W));
    // the chat on the left or on the right of the workspace (Alex, 22 Nov: "a small button to bring the chat to the right")
    const [swap, setSwap] = useState(() => { try {
        return localStorage.getItem('roarme-pro-swap') === '1';
    }
    catch {
        return false;
    } });
    const flipSides = () => { const v = !swap; setSwap(v); try {
        localStorage.setItem('roarme-pro-swap', v ? '1' : '0');
    }
    catch { /* private window */ } };
    const [dragging, setDragging] = useState(false);
    const wrap = useRef(null);
    useLayoutEffect(() => { const p = wrap.current?.parentElement; if (p) {
        p.style.setProperty('--pro-chat', `${cw}px`);
        p.classList.toggle('swap', big && swap);
    } }, [cw, big, swap]);
    const drag = (e) => {
        e.preventDefault();
        const x0 = e.clientX, w0 = big ? cw : w;
        const room = wrap.current?.parentElement?.clientWidth || window.innerWidth;
        let last = w0;
        document.documentElement.classList.add('prj-dragging');
        const move = (ev) => {
            if (big) {
                last = Math.max(320, Math.min(room - 460, w0 + (swap ? -1 : 1) * (ev.clientX - x0)));
                setCw(last);
            }
            else {
                last = Math.max(260, Math.min(prjMax(), w0 + (x0 - ev.clientX)));
                setW(last);
            }
        };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.documentElement.classList.remove('prj-dragging'); lsPut(big ? 'roarme-pro-chat' : 'roarme-pro-w', last); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    };
    const reset = () => { if (big) {
        setCw(CHAT_W);
        lsPut('roarme-pro-chat', CHAT_W);
    }
    else {
        setW(PRJ_W);
        lsPut('roarme-pro-w', PRJ_W);
    } };
    const narrow = useNarrow();
    const [side, setSide] = useState('chat');
    // a slide sideways moves about (Alex, 22 Nov): on the chat, a slide to the left that starts off a message opens the
    // project (on a message it is the reply); on the project, left and right go through its tabs, and right on the first
    // one goes back to the chat
    const anchor = useRef(null);
    const sideRef = useRef(side);
    sideRef.current = side;
    useEffect(() => {
        const host = anchor.current?.parentElement;
        if (!narrow || !host)
            return undefined;
        let s = null;
        const start = (e) => {
            const t = e.target;
            s = e.touches.length === 1 && !t.closest?.('input, textarea, select, canvas, .prw-tabs, .prw-sw2, .prw-wave, .prs-cols, .prw-strip, .prw-hero-tools, .prs2, .map, [id^="m-"], .compose, .composer') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
        };
        const end = (e) => {
            if (!s)
                return;
            const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
            const ok = Date.now() - s.t < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6;
            s = null;
            if (!ok)
                return;
            if (sideRef.current === 'chat') {
                if (dx < 0 && !e.target.closest?.('.chan-swipe'))
                    setSide('proj');
                return;
            }
            window.dispatchEvent(new CustomEvent('roarme-pro-swipe', { detail: { dir: dx < 0 ? 1 : -1, room: props.room.room_id } }));
        };
        host.addEventListener('touchstart', start, { passive: true });
        host.addEventListener('touchend', end);
        const back = (e) => { if (e.detail?.room === props.room.room_id)
            setSide('chat'); };
        const open = (e) => { if (e.detail?.room === props.room.room_id)
            setSide('proj'); };
        window.addEventListener('roarme-pro-chat', back);
        window.addEventListener('roarme-pro-open', open); // the gold button in the chat's head
        return () => { host.removeEventListener('touchstart', start); host.removeEventListener('touchend', end); window.removeEventListener('roarme-pro-chat', back); window.removeEventListener('roarme-pro-open', open); };
    }, [narrow, props.room.room_id]);
    if (narrow) {
        // two pages: the chat as it is, and the project over it; a Chat | Project switch under the chat's head
        // the head of the project's page is the chat's own joined capsule: the group's name (back to the chat) and Project, lit
        // the project's page heads with the same switch as the chat: the project's name (back to the chat) | Project (Alex, 22 Nov)
        const projName = String((props.project?.fields || []).find((f) => f.k === 'Title')?.v || '').trim() || props.title || 'Chat';
        const sw = _jsxs("span", { className: "prw-sw2 to-proj", role: "tablist", children: [_jsx("button", { type: "button", onClick: () => setSide('chat'), children: _jsx("span", { className: "head-sw-name", children: projName }) }), _jsx("button", { type: "button", className: "on", children: _jsx("span", { className: "prw-gold", children: "Project" }) })] });
        return (_jsxs(_Fragment, { children: [_jsx("span", { ref: anchor, hidden: true }), side === 'proj' && (_jsxs("div", { className: "prw-phone", children: [_jsxs("div", { className: "prw-phone-top", children: [_jsx("button", { type: "button", className: "round prw-pback", onClick: () => setSide('chat'), "aria-label": "Back to the chat", title: "Back to the chat", children: BACK_I }), sw] }), big ? _jsx(Work, { ...props, phone: true }) : _jsx("aside", { className: "prj prw-phone-small", children: _jsx(ProInner, { ...props }) })] }))] }));
    }
    return (_jsxs("div", { ref: wrap, className: `prj-wrap${big ? ' big' : ''}${dragging ? ' dropping' : ''}`, style: big ? undefined : { width: Math.min(w, prjMax()) }, onDragOver: (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) {
            e.preventDefault();
            setDragging(true);
        } }, onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget))
            setDragging(false); }, onDrop: (e) => { e.preventDefault(); setDragging(false); const files = [...(e.dataTransfer?.files || [])]; if (files.length)
            window.dispatchEvent(new CustomEvent('roarme-drop', { detail: { room: props.room.room_id, files } })); }, children: [dragging && _jsx("span", { className: "prw-drop", children: _jsx("b", { children: "Drop to send to the chat" }) }), _jsx("span", { className: "prj-grip", onPointerDown: drag, onDoubleClick: reset, title: big ? 'Drag to make the chat wider or narrower, double-click to reset' : 'Drag to widen or narrow, double-click to reset' }), props.profile ? _jsxs("div", { className: "prw-pf", children: [_jsx("button", { type: "button", className: "round prw-swap prw-swap-float", onClick: flipSides, title: "Swap the chat and this side", "aria-label": "Swap sides", children: SWAP_I }), props.profile] }) : big ? _jsx(Work, { ...props, onSwap: flipSides }) : _jsx("aside", { className: "prj", children: _jsx(ProInner, { ...props }) })] }));
}
