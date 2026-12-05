import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { errText, supabase } from './lib.js';
import { Avatar, I } from './ui.js';
/* Polls (Alex, 15 Nov, from Telegram's New Poll). PollEditor is a tab of the attach sheet: the question and a line
   under it, up to 12 options (a new empty one appears as the last is filled), and the settings with their coloured
   signs. PollCard is the poll in a chat: tap an option to vote (several, then Vote, when more than one answer is
   allowed), then the results as bars with the share of votes, who voted when the poll shows it, the right answer of a
   quiz, Retract Vote, Add an Option, Stop Poll and the time left. Data: supabase/polls.sql. */
const MAX = 12;
const newId = () => Math.random().toString(36).slice(2, 10);
const tile = (bg, d) => _jsx("i", { className: "pl-ico", style: { background: bg }, children: _jsx("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "#fff", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: d }) });
const SET_I = {
    voters: tile('linear-gradient(180deg,#4aa3ff,#2a7cf6)', _jsxs(_Fragment, { children: [_jsx("path", { d: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" }), _jsx("circle", { cx: "12", cy: "12", r: "3" })] })),
    multiple: tile('linear-gradient(180deg,#ffbe3d,#ff9500)', _jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "4", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "4", y: "13", width: "7", height: "7", rx: "1.5" }), _jsx("rect", { x: "13", y: "13", width: "7", height: "7", rx: "1.5" }), _jsx("path", { d: "m14 7.5 2 2 4-4.5" })] })),
    add: tile('linear-gradient(180deg,#6cc8ff,#34aadc)', _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "8" }), _jsx("path", { d: "M12 8v8M8 12h8" })] })),
    revote: tile('linear-gradient(180deg,#7d7dff,#5856d6)', _jsxs(_Fragment, { children: [_jsx("path", { d: "M4.5 12a7.5 7.5 0 0 1 13-5.1M19.5 12a7.5 7.5 0 0 1-13 5.1" }), _jsx("path", { d: "M17.5 3.5v3.6h-3.6M6.5 20.5v-3.6h3.6" })] })),
    shuffle: tile('linear-gradient(180deg,#d07bff,#af52de)', _jsxs(_Fragment, { children: [_jsx("circle", { cx: "7.5", cy: "7.5", r: "2.5" }), _jsx("circle", { cx: "16.5", cy: "16.5", r: "2.5" }), _jsx("path", { d: "M12 6h4.5a2 2 0 0 1 2 2v2M12 18H7.5a2 2 0 0 1-2-2v-2" })] })),
    correct: tile('linear-gradient(180deg,#5ee07a,#34c759)', _jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "4", width: "16", height: "16", rx: "4" }), _jsx("path", { d: "m8 12.5 3 3 5-6" })] })),
    limit: tile('linear-gradient(180deg,#ff6b5e,#ff3b30)', _jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "13", r: "7" }), _jsx("path", { d: "M12 13V9.5M10 3.5h4" })] })),
};
const SETTINGS = [
    ['voters', 'Show Who Voted', 'Display voter names on each option'],
    ['multiple', 'Allow Multiple Answers', 'Voters can select more than one option'],
    ['add', 'Allow Adding Options', 'Participants can suggest new options'],
    ['revote', 'Allow Revoting', 'Voters can change their vote'],
    ['shuffle', 'Shuffle Options', 'Answers appear in a random order for each voter'],
    ['correct', 'Set Correct Answer', 'Mark one or more options as the right answer'],
    ['limit', 'Limit Duration', 'Automatically close the poll at a set time'],
];
const GRIP_I = _jsx("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", "aria-hidden": "true", children: _jsx("path", { d: "M5 9h14M5 15h14" }) });
const DURATIONS = [[1, '1 hour'], [3, '3 hours'], [8, '8 hours'], [24, '1 day'], [72, '3 days'], [168, '1 week']];
/* the editor; onReady(fn | null) hands the sheet the Send it shows in its head, null while the poll is not complete */
export function PollEditor({ onReady }) {
    const [q, setQ] = useState('');
    const [desc, setDesc] = useState('');
    const [opts, setOpts] = useState([{ id: newId(), text: '' }, { id: newId(), text: '' }]);
    const [set, setSet] = useState({ voters: true, multiple: false, add: false, revote: true, shuffle: false, correct: false, limit: false });
    const [right, setRight] = useState([]);
    const [hours, setHours] = useState(24);
    const filled = opts.filter((o) => o.text.trim());
    const left = MAX - filled.length;
    const ready = q.trim() && filled.length >= 2 && (!set.correct || right.some((id) => filled.some((o) => o.id === id)));
    useEffect(() => {
        onReady(ready ? () => ({
            question: q.trim().slice(0, 255),
            description: desc.trim().slice(0, 500),
            options: filled.map((o) => ({ id: o.id, text: o.text.trim().slice(0, 100) })),
            show_voters: set.voters, multiple: set.multiple, add_options: set.add, revote: set.revote, shuffle: set.shuffle,
            correct: set.correct ? right.filter((id) => filled.some((o) => o.id === id)) : null,
            closes_at: set.limit ? new Date(Date.now() + hours * 3600e3).toISOString() : null,
        }) : null);
    }, [ready, q, desc, opts, set, right, hours]); // eslint-disable-line react-hooks/exhaustive-deps
    const edit = (id, text) => setOpts((l) => {
        const next = l.map((o) => (o.id === id ? { ...o, text } : o));
        // a new empty line appears as the last one is written in, up to 12
        if (next[next.length - 1].text.trim() && next.length < MAX)
            next.push({ id: newId(), text: '' });
        return next;
    });
    const drop = (id) => { setOpts((l) => (l.length > 2 ? l.filter((o) => o.id !== id) : l.map((o) => (o.id === id ? { ...o, text: '' } : o)))); setRight((r) => r.filter((x) => x !== id)); };
    const mark = (id) => setRight((r) => (r.includes(id) ? r.filter((x) => x !== id) : set.multiple ? [...r, id] : [id]));
    // the options are put in order by their grip (Alex, 18 Nov: "reorder them, up and down"): the held one follows the
    // finger, changing places with the option it passes; the empty line at the end stays last
    const [dragId, setDragId] = useState(null);
    const listRef = useRef(null);
    const dragMove = (e) => {
        if (!dragId)
            return;
        const rows = [...(listRef.current?.querySelectorAll('.pl-opt[data-fill]') || [])];
        const to = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY <= b.bottom; });
        if (to < 0)
            return;
        setOpts((l) => {
            const from = l.findIndex((o) => o.id === dragId);
            const target = l.findIndex((o) => o.id === rows[to].dataset.id);
            if (from < 0 || target < 0 || from === target)
                return l;
            const next = [...l];
            const [it] = next.splice(from, 1);
            next.splice(target, 0, it);
            return next;
        });
    };
    const grip = (id) => ({
        onPointerDown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); setDragId(id); },
        onPointerMove: dragMove,
        onPointerUp: () => setDragId(null),
        onPointerCancel: () => setDragId(null),
        onTouchStart: (e) => e.stopPropagation(), // the sheet's own slides stay out of it
    });
    const flip = (k) => setSet((s) => {
        const n = { ...s, [k]: !s[k] };
        if (k === 'multiple' && !n.multiple)
            setRight((r) => r.slice(0, 1));
        return n;
    });
    return (_jsxs("div", { className: "pl-ed", children: [_jsx("small", { className: "as-label", children: "Question" }), _jsxs("div", { className: "as-card pl-card", children: [_jsx("input", { className: "pl-in pl-q", value: q, onChange: (e) => setQ(e.target.value), placeholder: "Ask a Question", maxLength: 255 }), _jsx("input", { className: "pl-in", value: desc, onChange: (e) => setDesc(e.target.value), placeholder: "Add Description (optional)", maxLength: 500 })] }), _jsx("small", { className: "as-label", children: set.correct ? 'Options · tap the circle of the right answer' : 'Options' }), _jsx("div", { className: "as-card pl-card", ref: listRef, children: opts.map((o, n) => (_jsxs("label", { htmlFor: `plo-${o.id}`, className: `pl-opt${dragId === o.id ? ' drag' : ''}`, "data-id": o.id, "data-fill": o.text.trim() ? '' : undefined, children: [set.correct
                            ? _jsx("button", { type: "button", className: `pl-mark${right.includes(o.id) ? ' on' : ''}`, onClick: () => mark(o.id), "aria-label": "Right answer", disabled: !o.text.trim(), children: right.includes(o.id) ? I.check : null })
                            : _jsx("span", { className: "pl-dot" }), _jsx("input", { id: `plo-${o.id}`, className: "pl-in", value: o.text, onChange: (e) => edit(o.id, e.target.value), placeholder: n === opts.length - 1 && n >= 2 ? 'Add an Option' : 'Option', maxLength: 100 }), o.text && _jsx("button", { type: "button", className: "round pl-del", onClick: () => drop(o.id), "aria-label": "Remove option", children: I.x }), o.text.trim() && filled.length > 1 && _jsx("span", { className: "pl-grip", role: "button", "aria-label": "Move option", title: "Hold and move", ...grip(o.id), onClick: (e) => e.preventDefault(), children: GRIP_I })] }, o.id))) }), _jsx("small", { className: "pl-note", children: left > 0 ? `You can add ${left} more option${left === 1 ? '' : 's'}.` : 'You have added the most options a poll can have.' }), _jsx("small", { className: "as-label", children: "Settings" }), _jsxs("div", { className: "as-card pl-card", children: [SETTINGS.map(([k, title, sub]) => (_jsxs("label", { className: "pl-set", children: [SET_I[k], _jsxs("span", { className: "pl-set-t", children: [_jsx("b", { children: title }), _jsx("small", { children: sub })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: !!set[k], onChange: () => flip(k) }), _jsx("span", {})] })] }, k))), set.limit && (_jsx("div", { className: "pl-dur", children: DURATIONS.map(([h, label]) => _jsx("button", { type: "button", className: `pill-btn${hours === h ? ' on' : ''}`, onClick: () => setHours(h), children: label }, h)) }))] })] }));
}
// the same order every time for the same person, different for each (Shuffle Options)
const seeded = (list, seed) => {
    const h = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) {
        x ^= s.charCodeAt(i);
        x = Math.imul(x, 16777619);
    } return x >>> 0; };
    return [...list].sort((a, b) => h(seed + a.id) - h(seed + b.id));
};
const leftText = (at) => {
    const ms = new Date(at).getTime() - Date.now();
    if (ms <= 0)
        return '';
    const h = ms / 3600e3;
    return h >= 48 ? `Ends in ${Math.round(h / 24)} days` : h >= 1 ? `Ends in ${Math.round(h)} h` : `Ends in ${Math.max(1, Math.round(ms / 60e3))} min`;
};
/* the poll in a chat */
export function PollCard({ id, me, people = {}, canStop = false, onError }) {
    const [st, setSt] = useState(null);
    const [pick, setPick] = useState([]);
    const [busy, setBusy] = useState(false);
    const [adding, setAdding] = useState(null);
    const load = () => supabase.rpc('roar_poll_state', { m: id }).then(({ data }) => { if (data)
        setSt(data); });
    useEffect(() => {
        load();
        const ch = supabase.channel(`poll-${id}-${Math.random().toString(36).slice(2, 7)}`)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roar_polls', filter: `message_id=eq.${id}` }, () => load())
            .subscribe();
        const t = setInterval(load, 60000); // the time left, and a poll that closes by itself
        return () => { supabase.removeChannel(ch); clearInterval(t); };
    }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
    const p = st?.poll;
    const order = useMemo(() => (p ? (p.shuffle ? seeded(p.options || [], me || '') : p.options || []) : []), [p, me]);
    if (!st || !p)
        return _jsxs("div", { className: "poll pl-wait", children: [_jsx("b", { children: "Poll" }), _jsx("small", { children: "Loading\u2026" })] });
    const mine = st.mine || [];
    const voted = mine.length > 0;
    const closed = !!st.closed;
    const showRes = voted || closed;
    const total = st.voters_total || 0;
    const quiz = Array.isArray(p.correct) && p.correct.length > 0;
    const run = async (fn) => { if (busy)
        return; setBusy(true); const { error } = await fn(); setBusy(false); if (error)
        onError?.(errText(error));
    else
        load(); };
    const vote = (ids) => run(() => supabase.rpc('roar_poll_vote', { m: id, opts: ids })).then(() => setPick([]));
    const tap = (oid) => {
        if (showRes || closed)
            return;
        if (p.multiple)
            setPick((l) => (l.includes(oid) ? l.filter((x) => x !== oid) : [...l, oid]));
        else
            vote([oid]);
    };
    const kind = quiz ? (p.show_voters ? 'Quiz' : 'Anonymous Quiz') : p.show_voters ? 'Public Poll' : 'Anonymous Poll';
    return (_jsxs("div", { className: `poll${showRes ? ' res' : ''}${closed ? ' closed' : ''}`, onClick: (e) => e.stopPropagation(), children: [_jsx("b", { className: "poll-q", children: p.question }), p.description && _jsx("span", { className: "poll-d", children: p.description }), _jsxs("small", { className: "poll-kind", children: [kind, p.multiple ? ' · Multiple answers' : '', closed ? ' · Final results' : p.closes_at ? ` · ${leftText(p.closes_at)}` : ''] }), _jsx("div", { className: "poll-opts", children: order.map((o) => {
                    const n = st.counts?.[o.id] || 0;
                    const share = total ? Math.round((n / total) * 100) : 0;
                    const isMine = mine.includes(o.id);
                    const isRight = quiz && p.correct.includes(o.id);
                    const who = (st.voters?.[o.id] || []).slice(0, 3);
                    return (_jsxs("button", { type: "button", className: `poll-opt${isMine ? ' mine' : ''}${pick.includes(o.id) ? ' picked' : ''}${showRes && quiz ? (isRight ? ' right' : isMine ? ' wrong' : '') : ''}`, disabled: busy || showRes, onClick: () => tap(o.id), children: [showRes
                                ? _jsxs("span", { className: "poll-pc", children: [share, "%", isMine && _jsx("i", { className: "poll-me", title: "Your vote", children: I.check })] })
                                : _jsx("i", { className: `poll-box${p.multiple ? ' sq' : ''}`, children: pick.includes(o.id) ? I.check : null }), _jsxs("span", { className: "poll-txt", children: [_jsxs("span", { className: "poll-line", children: [_jsx("span", { className: "poll-label", children: o.text }), showRes && quiz && (isMine || isRight) && _jsx("i", { className: "poll-tick", children: isRight ? I.check : I.x }), showRes && n > 0 && _jsx("span", { className: "poll-n", children: n }), showRes && who.length > 0 && _jsx("span", { className: "poll-faces", children: who.map((u) => _jsx(Avatar, { src: people[u]?.avatar_url, name: people[u]?.display_name || people[u]?.username || '', size: 18 }, u)) })] }), showRes && _jsx("span", { className: "poll-bar", children: _jsx("i", { style: { width: `${Math.max(share, n ? 3 : 0)}%` } }) })] })] }, o.id));
                }) }), adding !== null && (_jsxs("form", { className: "poll-add", onSubmit: (e) => { e.preventDefault(); const t = adding.trim(); if (t)
                    run(() => supabase.rpc('roar_poll_add_option', { m: id, t })).then(() => setAdding(null)); }, children: [_jsx("input", { className: "pl-in", autoFocus: true, value: adding, onChange: (e) => setAdding(e.target.value), placeholder: "Add an Option", maxLength: 100 }), _jsx("button", { type: "submit", className: "pill-btn on", disabled: busy || !adding.trim(), children: "Add" })] })), _jsxs("div", { className: "poll-foot", children: [_jsx("small", { children: total === 0 ? 'No votes yet' : `${total} vote${total === 1 ? '' : 's'}` }), _jsxs("span", { className: "poll-acts", children: [!showRes && p.multiple && _jsx("button", { type: "button", className: "pill-btn on", disabled: busy || !pick.length, onClick: () => vote(pick), children: "Vote" }), voted && !closed && p.revote && _jsx("button", { type: "button", className: "pill-btn", disabled: busy, onClick: () => vote([]), children: "Revote" }), !closed && p.add_options && adding === null && (p.options || []).length < MAX && _jsx("button", { type: "button", className: "pill-btn", onClick: () => setAdding(''), children: "Add an Option" }), !closed && (canStop || p.created_by === me) && _jsx("button", { type: "button", className: "pill-btn danger", disabled: busy, onClick: () => { if (window.confirm('Stop this poll? Nobody can vote after this.'))
                                    run(() => supabase.rpc('roar_poll_stop', { m: id })); }, children: "Stop Poll" })] })] })] }));
}
