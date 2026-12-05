import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar, I, Modal } from './ui.js';
import { errText, listTime, nameOf, supabase, timeOf } from './lib.js';
import { formatText } from './format.js';
/* RoarMe Inbox (Alex, 19 Oct: "where do I see who writes to the RoarMe chat"): for the admins only, every chat of the
   official RoarMe account. Pick one, read it, answer: the answer goes as RoarMe, from your own login
   (supabase/official-inbox.sql). Opening a chat marks it read for RoarMe. */
export function useInboxCount(on) {
    const [n, setN] = useState(0);
    useEffect(() => {
        if (!on)
            return undefined;
        let alive = true;
        const load = () => supabase.rpc('roar_official_inbox').then(({ data }) => { if (alive)
            setN((data || []).reduce((a, x) => a + (x.unread || 0), 0)); });
        load();
        const id = setInterval(() => { if (!document.hidden)
            load(); }, 60e3);
        return () => { alive = false; clearInterval(id); };
    }, [on]);
    return n;
}
export function RoarMeInbox({ onClose }) {
    const [list, setList] = useState(null);
    const [room, setRoom] = useState(null);
    const [msgs, setMsgs] = useState([]);
    const [text, setText] = useState('');
    const [editId, setEditId] = useState(''); // a RoarMe message being corrected (Alex, 8 Nov): no "edited" mark, they are RoarMe's own words
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [all, setAll] = useState(false); // every chat of RoarMe's, or only the ones where somebody wrote and waits
    const end = useRef(null);
    const loadList = useCallback(async () => {
        const { data, error } = await supabase.rpc('roar_official_inbox');
        if (error)
            setErr(errText(error));
        else
            setList(data || []);
    }, []);
    const loadRoom = useCallback(async (r) => {
        const { data, error } = await supabase.rpc('roar_official_messages', { r });
        if (error)
            setErr(errText(error));
        else
            setMsgs(data || []);
    }, []);
    useEffect(() => { loadList(); }, [loadList]);
    // what comes in while it is open
    useEffect(() => {
        const id = setInterval(() => { if (document.hidden)
            return; loadList(); if (room)
            loadRoom(room.room_id); }, 15e3);
        return () => clearInterval(id);
    }, [room, loadList, loadRoom]);
    useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs]);
    const open = async (x) => { setRoom(x); setMsgs([]); setErr(''); setEditId(''); setText(''); await loadRoom(x.room_id); loadList(); };
    const send = async () => {
        const body = text.trim();
        if (!body || busy)
            return;
        setBusy(true);
        setErr('');
        const { error } = editId
            ? await supabase.rpc('roar_official_edit', { m: editId, body })
            : await supabase.rpc('roar_official_send', { r: room.room_id, body });
        setBusy(false);
        if (error) {
            setErr(errText(error));
            return;
        }
        setText('');
        setEditId('');
        loadRoom(room.room_id);
        loadList();
    };
    // any message in a RoarMe chat can be deleted for everyone (spam, insults)
    const drop = async (m) => {
        if (!window.confirm('Delete this message for everyone?'))
            return;
        const { error } = await supabase.rpc('roar_admin_delete_message', { m: m.id });
        if (error) {
            setErr(errText(error));
            return;
        }
        if (editId === m.id) {
            setEditId('');
            setText('');
        }
        loadRoom(room.room_id);
        loadList();
    };
    const name = (x) => x.display_name || `@${x.username}`;
    const what = (x) => (x.last_kind === 'image' ? 'Photo' : x.last_kind === 'voice' ? 'Voice message' : x.last_kind === 'file' ? 'File' : x.last_body || '');
    const waiting = (list || []).filter((x) => x.last_from_them || x.unread > 0);
    const shown = all ? (list || []) : waiting.concat(room && !waiting.some((x) => x.room_id === room.room_id) ? (list || []).filter((x) => x.room_id === room.room_id) : []);
    return (_jsx(Modal, { title: "RoarMe Inbox", onClose: onClose, wide: true, children: _jsxs("div", { className: `inbox${room ? ' has-room' : ''}`, children: [_jsxs("div", { className: "inbox-list", children: [list === null && _jsx("p", { className: "muted pf-empty", children: "Loading\u2026" }), list && (_jsxs("span", { className: "seg inbox-seg", children: [_jsxs("button", { type: "button", className: !all ? 'on' : '', onClick: () => setAll(false), children: ["Waiting", waiting.length > 0 ? ` · ${waiting.length}` : ''] }), _jsx("button", { type: "button", className: all ? 'on' : '', onClick: () => setAll(true), children: "Everyone" })] })), list && !shown.length && _jsx("p", { className: "muted pf-empty", children: all ? 'Nobody has written to RoarMe yet.' : 'Nobody is waiting for an answer.' }), shown.map((x) => (_jsxs("button", { type: "button", className: `inbox-row${room?.room_id === x.room_id ? ' on' : ''}${x.unread ? ' new' : ''}`, onClick: () => open(x), children: [_jsx(Avatar, { src: x.avatar_url, name: name(x), size: 40 }), _jsxs("span", { className: "inbox-text", children: [_jsxs("span", { className: "inbox-top", children: [_jsx("b", { children: name(x) }), _jsx("small", { children: listTime(x.last_at) })] }), _jsxs("span", { className: "inbox-prev", children: [x.last_from_them ? '' : 'RoarMe: ', what(x)] })] }), x.unread > 0 && _jsx("i", { className: "inbox-n", children: x.unread })] }, x.room_id)))] }), _jsxs("div", { className: "inbox-room", children: [!room && _jsx("p", { className: "muted pf-empty", children: "Pick a chat to read and answer as RoarMe." }), room && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "inbox-head", children: [_jsx("button", { type: "button", className: "round inbox-back", onClick: () => setRoom(null), "aria-label": "Back", "data-back": "", children: I.left }), _jsx(Avatar, { src: room.avatar_url, name: name(room), size: 34 }), _jsxs("span", { children: [_jsx("b", { children: name(room) }), _jsxs("small", { children: ["@", room.username] })] })] }), _jsxs("div", { className: "inbox-msgs", children: [msgs.map((m) => {
                                            const mine = m.user_id !== room.person;
                                            return (_jsxs("div", { className: `inbox-msg${mine ? ' mine' : ''}`, children: [_jsxs("span", { className: "inbox-bubble", children: [m.kind === 'text' ? formatText(m.body || '') : _jsx("i", { children: m.kind === 'image' ? 'Photo' : m.kind === 'voice' ? 'Voice message' : m.kind === 'file' ? `File: ${m.file?.name || ''}` : m.body }), _jsxs("small", { children: [mine ? 'RoarMe · ' : '', timeOf(m.created_at)] })] }), _jsxs("span", { className: "inbox-acts", children: [mine && m.kind === 'text' && _jsx("button", { type: "button", className: "round tiny", onClick: () => { setEditId(m.id); setText(m.body || ''); }, "aria-label": "Correct", title: "Correct (no edited mark)", children: I.edit }), _jsx("button", { type: "button", className: "round tiny danger", onClick: () => drop(m), "aria-label": "Delete for everyone", title: "Delete for everyone", children: I.trash })] })] }, m.id));
                                        }), _jsx("span", { ref: end })] }), err && _jsx("p", { className: "sch-err", children: err }), editId && _jsxs("div", { className: "inbox-editing", children: [_jsxs("span", { children: [I.edit, _jsx("b", { children: "Correcting a RoarMe message" })] }), _jsx("button", { type: "button", className: "round tiny", onClick: () => { setEditId(''); setText(''); }, "aria-label": "Cancel", title: "Cancel", children: I.x })] }), _jsxs("div", { className: "inbox-compose", children: [_jsx("textarea", { rows: 1, value: text, onChange: (e) => setText(e.target.value.slice(0, 8000)), placeholder: `Answer ${nameOf(room)} as RoarMe…`, onKeyDown: (e) => { if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                send();
                                            } } }), _jsx("button", { type: "button", className: `round send${text.trim() ? ' ready' : ''}`, disabled: busy || !text.trim(), onClick: send, "aria-label": "Send", title: "Send as RoarMe", children: I.send })] })] }))] })] }) }));
}
