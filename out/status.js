import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Modal } from './ui.js';
import { supabase } from './lib.js';
/* Status (Alex, 20 Nov, from Discord's "Change online status"): how I show to others.
   presence: Online, Away (a moon on my picture), Do Not Disturb (a red sign; my notifications come with no sound and
   no banner on every device), Invisible (I look offline: no dot, no last seen). A custom status: an emoji and a few words,
   cleared after a while or never. Kept in roar_profiles (supabase/status.sql); others read it through roar_people. */
export const PRESENCE = [
    ['online', 'Online', 'Others see you as usual'],
    ['away', 'Away', 'A moon on your picture'],
    ['dnd', 'Do Not Disturb', 'No sound or banner for new messages'],
    ['invisible', 'Invisible', 'You look offline, with no last seen'],
];
const CLEAR = [['never', 'Never'], ['1h', '1 hour'], ['4h', '4 hours'], ['today', 'Today']];
const untilOf = (k) => {
    if (k === '1h')
        return new Date(Date.now() + 3600e3).toISOString();
    if (k === '4h')
        return new Date(Date.now() + 4 * 3600e3).toISOString();
    if (k === 'today') {
        const d = new Date();
        d.setHours(23, 59, 59, 0);
        return d.toISOString();
    }
    return null;
};
/* the little sign for a presence, the same one the picture wears (ui.jsx Avatar, .av-on) */
export const PresenceDot = ({ k }) => _jsx("i", { className: `st-dot st-${k}`, "aria-hidden": "true" });
export function StatusSheet({ me, setMe, onClose }) {
    const [emoji, setEmoji] = useState(me.status_emoji || '');
    const [text, setText] = useState(me.status_text || '');
    const [clear, setClear] = useState('never');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const save = async (patch, close) => {
        setBusy(true);
        setErr('');
        const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id);
        setBusy(false);
        if (error) {
            setErr(/presence|status_/.test(error.message) ? 'Status is not ready yet (supabase/status.sql).' : error.message);
            return;
        }
        setMe({ ...me, ...patch });
        if (close)
            onClose();
    };
    const now = me.presence || 'online';
    const hasCustom = !!(me.status_emoji || me.status_text);
    return (_jsx(Modal, { title: "Status", onClose: onClose, children: _jsxs("div", { className: "st", children: [_jsx("div", { className: "set-box st-box", children: PRESENCE.map(([k, label, hint]) => (_jsxs("button", { type: "button", className: `set-row set-pick st-row${now === k ? ' on' : ''}`, disabled: busy, onClick: () => save({ presence: k }), children: [_jsx(PresenceDot, { k: k }), _jsxs("span", { className: "set-text", children: [label, _jsx("small", { children: hint })] }), _jsx("i", { className: `st-radio${now === k ? ' on' : ''}` })] }, k))) }), _jsx("p", { className: "st-h", children: "Custom Status" }), _jsxs("div", { className: "set-box st-box st-custom", children: [_jsxs("div", { className: "st-line", children: [_jsx("input", { className: "st-emoji", value: emoji, maxLength: 4, placeholder: "\uD83D\uDE42", "aria-label": "Emoji", onChange: (e) => setEmoji(e.target.value) }), _jsx("input", { className: "st-text", value: text, maxLength: 80, placeholder: "What are you up to?", "aria-label": "Status", onChange: (e) => setText(e.target.value) })] }), _jsxs("div", { className: "st-clear", children: [_jsx("span", { children: "Clear after" }), _jsx("div", { className: "st-pills", children: CLEAR.map(([k, l]) => _jsx("button", { type: "button", className: `pill-btn${clear === k ? ' on' : ''}`, onClick: () => setClear(k), children: l }, k)) })] }), _jsxs("div", { className: "st-acts", children: [hasCustom && _jsx("button", { type: "button", className: "pill-btn", disabled: busy, onClick: () => { setEmoji(''); setText(''); save({ status_emoji: '', status_text: '', status_until: null }); }, children: "Clear Status" }), _jsx("button", { type: "button", className: "pill-btn st-save", disabled: busy || (!emoji.trim() && !text.trim()), onClick: () => save({ status_emoji: emoji.trim(), status_text: text.trim(), status_until: untilOf(clear) }, true), children: "Save" })] })] }), err && _jsx("p", { className: "auth-err", children: err })] }) }));
}
