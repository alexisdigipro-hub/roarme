import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { locale } from './i18n.js';
import { I, Lens, Modal } from './ui.js';
/* Scheduled calls (Alex, 17 Oct, after WhatsApp's): a title, a note, when it starts and (if wanted) ends, voice or
   video. It goes into the chat as a card (a text message whose `file.event` holds the details, its body the title,
   so list previews and search read it). The card counts down, lets you join from 10 minutes before, and saves the
   call to your calendar (.ics). */
const pad = (n) => String(n).padStart(2, '0');
const dateIn = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeIn = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const join = (date, time) => new Date(`${date}T${time}`);
const MAX_NOTE = 2048;
export function ScheduleCall({ who, onSend, onClose }) {
    const first = new Date(Math.ceil((Date.now() + 5 * 60e3) / (30 * 60e3)) * 30 * 60e3);
    const later = new Date(first.getTime() + 30 * 60e3);
    const [title, setTitle] = useState(`Call with ${who}`);
    const [note, setNote] = useState('');
    const [sd, setSd] = useState(dateIn(first));
    const [st, setSt] = useState(timeIn(first));
    const [ed, setEd] = useState(dateIn(later));
    const [et, setEt] = useState(timeIn(later));
    const [withEnd, setWithEnd] = useState(true);
    const [video, setVideo] = useState(true);
    const [busy, setBusy] = useState(false);
    const start = join(sd, st);
    const end = join(ed, et);
    const err = !title.trim() ? 'Give the call a title.'
        : Number.isNaN(start.getTime()) ? 'Pick a start date and time.'
            : start.getTime() < Date.now() - 60e3 ? 'The start is in the past.'
                : start.getTime() > Date.now() + 365 * 864e5 ? 'A call can be at most a year ahead.'
                    : withEnd && !(end > start) ? 'The end must come after the start.' : '';
    // moving the start keeps the length the same
    const moveStart = (d, t) => {
        const len = Math.max(15 * 60e3, end - start || 30 * 60e3);
        const s = join(d, t);
        if (!Number.isNaN(s.getTime())) {
            const e = new Date(s.getTime() + len);
            setEd(dateIn(e));
            setEt(timeIn(e));
        }
        setSd(d);
        setSt(t);
    };
    const send = async () => {
        if (err)
            return;
        setBusy(true);
        await onSend({ title: title.trim(), note: note.trim(), start: start.toISOString(), end: withEnd ? end.toISOString() : null, video });
        setBusy(false);
    };
    return (_jsx(Modal, { title: "Schedule call", onClose: onClose, foot: _jsxs(_Fragment, { children: [_jsx("span", { className: "sch-err", children: err }), _jsxs("button", { type: "button", className: "btn btn-main sch-send", disabled: !!err || busy, onClick: send, children: [I.send, _jsx("span", { children: "Send" })] })] }), children: _jsxs("div", { className: "sch", children: [_jsxs("div", { className: "sch-box", children: [_jsxs("label", { className: "sch-title", children: [_jsx("input", { value: title, onChange: (e) => setTitle(e.target.value.slice(0, 120)), placeholder: "Title", autoFocus: true }), title && _jsx("button", { type: "button", onClick: () => setTitle(''), "aria-label": "Clear", children: I.x })] }), _jsxs("label", { className: "sch-note", children: [_jsx("textarea", { value: note, onChange: (e) => setNote(e.target.value.slice(0, MAX_NOTE)), placeholder: "Add description (optional)", rows: 3 }), _jsx("small", { children: MAX_NOTE - note.length })] })] }), _jsxs("div", { className: "sch-box", children: [_jsxs("div", { className: "sch-row", children: [_jsx("span", { children: "Starts" }), _jsxs("span", { className: "sch-when", children: [_jsx("input", { type: "date", value: sd, onChange: (e) => moveStart(e.target.value, st) }), _jsx("input", { type: "time", value: st, onChange: (e) => moveStart(sd, e.target.value) })] })] }), withEnd && _jsxs("div", { className: "sch-row", children: [_jsx("span", { children: "Ends" }), _jsxs("span", { className: "sch-when", children: [_jsx("input", { type: "date", value: ed, onChange: (e) => setEd(e.target.value) }), _jsx("input", { type: "time", value: et, onChange: (e) => setEt(e.target.value) })] })] }), _jsxs("label", { className: "sch-row", children: [_jsx("span", { children: "Include end time" }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: withEnd, onChange: (e) => setWithEnd(e.target.checked) }), _jsx("span", {})] })] })] }), _jsx("div", { className: "sch-box", children: _jsxs("div", { className: "sch-row", children: [_jsx("span", { children: "Call type" }), _jsxs(Lens, { className: "seg sch-type", dep: video, children: [_jsxs("button", { type: "button", className: !video ? 'on' : '', onClick: () => setVideo(false), children: [I.phone, _jsx("span", { children: "Voice" })] }), _jsxs("button", { type: "button", className: video ? 'on' : '', onClick: () => setVideo(true), children: [I.video, _jsx("span", { children: "Video" })] })] })] }) }), _jsx("p", { className: "sch-hint", children: "It goes into the chat as a card: both of you can join from 10 minutes before, and add it to your calendar." })] }) }));
}
const fmtDay = (d) => d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = (d) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const ics = (ev, who) => {
    const z = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (s) => String(s || '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
    const end = ev.end || new Date(new Date(ev.start).getTime() + 30 * 60e3).toISOString();
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//THE MAD LIONS//RoarMe//EN', 'BEGIN:VEVENT',
        `UID:${z(ev.start)}-${Math.random().toString(36).slice(2)}@roarme`, `DTSTAMP:${z(new Date().toISOString())}`,
        `DTSTART:${z(ev.start)}`, `DTEND:${z(end)}`, `SUMMARY:${esc(ev.title)}`,
        `DESCRIPTION:${esc(`${ev.video ? 'Video' : 'Voice'} call on RoarMe with ${who}${ev.note ? `\n\n${ev.note}` : ''}`)}`,
        'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(ev.title)}`, 'END:VALARM',
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
};
/* the card, like the RoarTransfer one (Alex, 17 Oct): a mark on top, the title as the headline beside a date tile,
   a line that fills up to the start (and through the call while it runs) with the time left beside it, a Join pill
   and a round button that saves it to the calendar */
export function EventCard({ ev, who, sent, onJoin, canJoin = true }) {
    const [, tick] = useState(0);
    useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30e3); return () => clearInterval(id); }, []);
    const s = new Date(ev.start);
    const e = ev.end ? new Date(ev.end) : new Date(s.getTime() + 2 * 3600e3);
    const now = Date.now();
    const opens = s.getTime() - 10 * 60e3;
    const open = now >= opens && now <= e.getTime();
    const live = now >= s.getTime() && now <= e.getTime();
    const over = now > e.getTime();
    const left = s.getTime() - now;
    const when = over ? 'Ended' : live ? 'Live now'
        : left < 3600e3 ? `In ${Math.max(1, Math.round(left / 60e3))} min`
            : left < 864e5 ? (() => { const m = Math.round(left / 60e3); return `In ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; })() : `In ${Math.ceil(left / 864e5)} days`;
    const from = sent ? new Date(sent).getTime() : s.getTime() - 864e5;
    const share = over ? 1 : live ? (now - s.getTime()) / Math.max(1, e.getTime() - s.getTime())
        : Math.min(1, Math.max(0.03, (now - from) / Math.max(1, s.getTime() - from)));
    const save = (x) => {
        x.stopPropagation();
        const url = URL.createObjectURL(new Blob([ics(ev, who)], { type: 'text/calendar' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(ev.title || 'call').replace(/[^\w\- ]+/g, '').trim() || 'call'}.ics`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
    const icon = ev.video ? I.video : I.phone;
    // compact and readable on any bubble (Alex, 22 Nov: "prettier, readable, smaller, gathered"): one row with the date tile,
    // what it is and when; under it how long until it starts, Join and the calendar
    return (_jsxs("span", { className: `evx${over ? ' gone' : live ? ' live' : open || left < 3600e3 ? ' soon' : ''}`, onClick: (x) => x.stopPropagation(), children: [_jsxs("span", { className: "evx-row", children: [_jsxs("i", { className: "evx-cal", children: [_jsx("small", { children: s.toLocaleDateString(locale(), { month: 'short' }) }), _jsx("b", { children: s.getDate() })] }), _jsxs("span", { className: "evx-text", children: [_jsxs("span", { className: "evx-kind", children: [icon, ev.video ? 'Video call' : 'Voice call'] }), _jsx("b", { children: ev.title }), _jsxs("small", { children: [fmtDay(s), " \u00B7 ", fmtTime(s), ev.end ? ` – ${fmtTime(e)}` : ''] })] })] }), ev.note && _jsx("span", { className: "evx-note", children: ev.note }), _jsxs("span", { className: "evx-foot", children: [_jsxs("span", { className: "evx-when", children: [I.timer, _jsx("span", { children: when })] }), !over && (canJoin
                        ? _jsx("button", { type: "button", className: "evx-join", disabled: !open, onClick: () => onJoin(ev.video), title: open ? 'Join' : 'You can join from 10 minutes before', children: open ? 'Join' : `From ${fmtTime(new Date(opens))}` })
                        : _jsx("button", { type: "button", className: "evx-join", onClick: save, children: "Add to calendar" })), !over && canJoin && _jsx("button", { type: "button", className: "evx-cal-btn", onClick: save, title: "Add to calendar", "aria-label": "Add to calendar", children: I.calendar })] }), _jsx("i", { className: "evx-line", style: { width: `${share * 100}%` } })] }));
}
