import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { supabase, errText } from './lib.js';
/* Groups with an end (Alex, 28 Nov: "groups that last a set time / day"): an exact date and time, set in New group or by
   an admin in the group's profile. At that time the server (supabase/group-ends.sql, pg_cron 'roar-group-ends') deletes
   the whole group for everyone; an hour before, everyone is told "⏳ This group ends in 1 hour." */
const pad = (n) => String(n).padStart(2, '0');
export const localValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "Ends in 40 min", "Ends in 3 h", "Ends Fri 18:00", "Ends 12 Dec 18:00"
export function endsText(at, now = Date.now()) {
    if (!at)
        return '';
    const d = new Date(at), ms = d.getTime() - now;
    if (ms <= 0)
        return 'Ending now';
    if (ms < 3600e3)
        return `Ends in ${Math.max(1, Math.round(ms / 6e4))} min`;
    if (ms < 12 * 3600e3)
        return `Ends in ${Math.round(ms / 3600e3)} h`;
    const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    if (ms < 6 * 864e5)
        return `Ends ${DAYS[d.getDay()]} ${hm}`;
    return `Ends ${d.getDate()} ${MONTHS[d.getMonth()]} ${hm}`;
}
// the group's end, read from roar_rooms and read again when it is changed here or RoarMe comes back to the front
export function useGroupEnd(roomId, isGroup) {
    const [at, setAt] = useState(null);
    useEffect(() => {
        if (!roomId || !isGroup) {
            setAt(null);
            return;
        }
        let live = true;
        const load = () => supabase.from('roar_rooms').select('ends_at').eq('id', roomId).maybeSingle()
            .then(({ data }) => { if (live)
            setAt(data?.ends_at || null); }, () => { });
        load();
        const onSet = (e) => { if (e.detail?.room === roomId)
            setAt(e.detail.at || null); };
        const onVis = () => { if (document.visibilityState === 'visible')
            load(); };
        window.addEventListener('roarme-group-end', onSet);
        document.addEventListener('visibilitychange', onVis);
        return () => { live = false; window.removeEventListener('roarme-group-end', onSet); document.removeEventListener('visibilitychange', onVis); };
    }, [roomId, isGroup]);
    // the words change as the time comes nearer
    const [, tick] = useState(0);
    useEffect(() => { if (!at)
        return undefined; const t = setInterval(() => tick((n) => n + 1), 30e3); return () => clearInterval(t); }, [at]);
    return at;
}
export async function setGroupEnd(roomId, at) {
    const iso = at ? new Date(at).toISOString() : null;
    let error;
    // a call cut by the network (the phone locked, a weak signal) is tried again before anything is said
    for (let i = 0; i < 3; i++) {
        ({ error } = await supabase.rpc('roar_set_group_end', { r: roomId, at: iso }));
        if (!error || !/Load failed|Failed to fetch|NetworkError/i.test(error.message || ''))
            break;
        await new Promise((ok) => setTimeout(ok, 1200));
    }
    if (error)
        return errText(error);
    window.dispatchEvent(new CustomEvent('roarme-group-end', { detail: { room: roomId, at: iso } }));
    return '';
}
// the row: a switch "Ends", and with it on the date and time; value is a datetime-local string or ''
export function EndRow({ value, onChange, disabled }) {
    const on = !!value;
    const min = localValue(new Date(Date.now() + 6 * 6e4));
    return (_jsxs("div", { className: `gend${on ? ' on' : ''}`, children: [_jsxs("label", { className: "gend-top", children: [_jsxs("span", { className: "gend-t", children: [_jsx("b", { children: "Temporary Group" }), _jsx("small", { children: on ? 'Deleted for everyone at this date and time' : 'Off' })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: on, disabled: disabled, onChange: (e) => onChange(e.target.checked ? localValue(new Date(Date.now() + 24 * 3600e3)) : '') }), _jsx("span", {})] })] }), on && _jsx("input", { className: "gend-when", type: "datetime-local", value: value, min: min, disabled: disabled, onChange: (e) => e.target.value && onChange(e.target.value), "aria-label": "When the group is deleted" })] }));
}
// in the group's profile: admins change it (saved as they change it), the others see when it ends
export function GroupEndBox({ roomId, admin }) {
    const at = useGroupEnd(roomId, true);
    const [val, setVal] = useState('');
    const [err, setErr] = useState('');
    useEffect(() => { setVal(at ? localValue(new Date(at)) : ''); }, [at]);
    // the phone's date wheel sends a change for every turn: only the last one, a moment after the wheel stops, is saved
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);
    if (!admin)
        return at ? _jsxs("p", { className: "gend-note", children: [endsText(at), " \u00B7 then the group is deleted for everyone"] }) : null;
    const change = (v) => {
        setVal(v);
        setErr('');
        clearTimeout(timer.current);
        if (v && new Date(v).getTime() < Date.now() + 5 * 6e4) {
            setErr('Pick a time at least 5 minutes from now.');
            return;
        }
        if (!v && at && !window.confirm('Keep this group for ever?')) {
            setVal(localValue(new Date(at)));
            return;
        }
        timer.current = setTimeout(async () => { const e = await setGroupEnd(roomId, v || null); if (e)
            setErr(e); }, v ? 800 : 0);
    };
    return _jsxs("div", { className: "gend-box", children: [_jsx(EndRow, { value: val, onChange: change }), err && _jsx("p", { className: "auth-err", children: err })] });
}
