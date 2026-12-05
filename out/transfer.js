import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, fmtBytes, supabase, withName } from './lib.js';
import { locale } from './i18n.js';
import { I, Modal } from './ui.js';
import { PLANS, PRO_PLANS, PRICING, r2Transfer, transferPro } from './r2upload.js';
import { inApp } from './push.js';
/* RoarTransfer (Alex, 16 Oct): its own window, as on WeTransfer. Pick or drop files, see how big they are against
   the 3 GB, send. The window shows the upload; "Keep chatting" closes it and the upload goes on in the
   chat. When it is done, each file has a small link anyone can download it from, for 3 days. */
// a phone has nothing to drop files from, so it is asked to tap instead
const touchOnly = typeof window !== 'undefined' && window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
export const TRANSFER_MAX = 3 * 1024 ** 3;
export const TRANSFER_DAYS = 3;
const untilDate = (ms = Date.now() + TRANSFER_DAYS * 864e5) => new Date(ms).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
// the leaf on the recommended durations (Alex, 23 Oct)
const LEAF = _jsxs("svg", { viewBox: "0 0 24 24", width: "14", height: "14", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M5 19c0-8 5-13 14-14 0 9-5 14-13 14z" }), _jsx("path", { d: "M5 19 13 11" })] });
const untilTime = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
export function TransferMark({ big = false }) {
    return (_jsxs("span", { className: `rt-mark${big ? ' big' : ''}`, children: [_jsx("i", { children: I.transfer }), _jsxs("b", { children: ["Roar", _jsx("span", { children: "Transfer" })] })] }));
}
/* the small download link of a transfer: made once per file and kept for this visit */
const links = new Map();
export async function transferLink(file) {
    if (!file?.path)
        return '';
    if (links.has(file.path))
        return links.get(file.path);
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => abc[n % abc.length]).join('');
    const expires = file.expires || new Date(Date.now() + TRANSFER_DAYS * 864e5).toISOString();
    const { error } = await supabase.from('roar_transfer_links').insert({ token, path: file.path, name: file.name || 'file', size: file.size || 0, type: file.type || '', expires_at: expires });
    if (error)
        throw error;
    // RoarTransfer's own address since 21 Oct (Alex: roartransfer.com), as short as it can be: roartransfer.com/<token>
    // (older ?t= links keep working)
    const url = `https://roartransfer.com/${token}`;
    links.set(file.path, url);
    return url;
}
export function CopyLink({ file, className = '', round = false }) {
    const [state, setState] = useState('');
    const copy = async (e) => {
        e.stopPropagation();
        setState('busy');
        try {
            const url = await transferLink(file);
            await navigator.clipboard.writeText(url);
            setState('done');
            setTimeout(() => setState(''), 1800);
        }
        catch {
            setState('fail');
            setTimeout(() => setState(''), 2200);
        }
    };
    const word = state === 'done' ? 'Link copied' : state === 'fail' ? 'Could not copy' : 'Copy download link';
    if (round)
        return _jsx("button", { type: "button", className: `trx-round${state === 'done' ? ' ok' : ''}`, onClick: copy, disabled: state === 'busy', title: word, "aria-label": word, children: state === 'done' ? I.check : I.link });
    return (_jsxs("button", { type: "button", className: `rt-link ${className}`, onClick: copy, disabled: state === 'busy', children: [state === 'done' ? I.check : I.link, _jsx("span", { children: state === 'done' ? 'Link copied' : state === 'fail' ? 'Could not copy' : 'Copy download link' })] }));
}
/* The RoarTransfer window (Alex, 22 Oct: "the same as roartransfer.com"): the files go to Cloudflare R2 through
   src/r2upload.js, 1 day up to 5 GB or 3 days up to 3 GB, and come back as ONE link for all of them, with a title,
   a message, a password and an email to you when someone downloads. The chat gets one card for the whole transfer
   (BundleCard). Closing the window while it uploads only hides it: the upload goes on and the card comes when done. */
// slot (Alex, 15 Nov): a place in the attach sheet to stand in, as Telegram's, instead of a window of its own; when the
// sheet goes, an upload carries on hidden and an unstarted one closes
export function TransferWindow({ title, hidden = false, onHide, onClose, onSent, onProgress, slot }) {
    const [files, setFiles] = useState([]);
    const [phase, setPhase] = useState('pick');
    const [days, setDays] = useState(1);
    const [name, setName] = useState('');
    const [note, setNote] = useState('');
    const [pw, setPw] = useState('');
    const [notify, setNotify] = useState(true);
    const [done, setDone] = useState(0);
    const [res, setRes] = useState(null);
    const [over, setOver] = useState(false);
    const [copied, setCopied] = useState(false);
    const job = useRef(null);
    const pick = useRef(null);
    // a Pro account gets Pro's choices (up to 50 GB, up to 30 days, no download limit); the server checks it again
    const [pro, setPro] = useState(false);
    useEffect(() => { let alive = true; transferPro().then((r) => { if (alive)
        setPro(!!r.pro); }); return () => { alive = false; }; }, []);
    const plans = pro ? PRO_PLANS : PLANS;
    const { max } = plans.find((x) => x.days === days) || plans[0];
    // the call to Pro is not shown inside the App Store apps (Apple 3.1.1: no buying outside the store from inside them)
    const sell = !pro && !inApp() && !(typeof window !== 'undefined' && window.roarDesktop?.store);
    const total = files.reduce((n, f) => n + f.size, 0);
    const tooBig = total > max;
    const add = (list) => setFiles((l) => [...l, ...list.filter((f) => !l.some((x) => x.name === f.name && x.size === f.size))]);
    // the ring moves on its own while the phone reports nothing (inside the iPhone app the upload says how far it is
    // only now and then; Alex, 24 Nov: it stood at 0%), creeping toward 95% and never ahead of the truth once it speaks
    const [creep, setCreep] = useState(0);
    useEffect(() => {
        if (phase !== 'up') {
            setCreep(0);
            return;
        }
        const t = setInterval(() => setCreep((c) => c + (0.95 - c) * 0.04), 300);
        return () => clearInterval(t);
    }, [phase]);
    const real = total ? Math.min(1, done / total) : 0;
    const p = phase === 'up' ? Math.max(real, Math.min(creep, real + 0.6)) : real;
    useEffect(() => { if (phase === 'up')
        onProgress?.(p); }, [p, phase]); // eslint-disable-line react-hooks/exhaustive-deps
    const until = (iso) => `${untilDate(new Date(iso).getTime())} ${untilTime(new Date(iso).getTime())}`;
    const start = async () => {
        setPhase('up');
        setDone(0);
        const opts = { days, title: name.trim(), message: note.trim(), password: pw, notify };
        job.current = r2Transfer({ onProgress: setDone });
        const r = await job.current.start(files, opts);
        setRes(r);
        setPhase('done');
        if (r.url)
            onSent?.({ ...r, title: opts.title, message: opts.message, locked: !!pw });
    };
    const cancel = () => { job.current?.stop(); };
    // while it uploads, closing only hides the window
    const close = phase === 'up' ? onHide : onClose;
    const hadSlot = useRef(false);
    useEffect(() => {
        if (slot) {
            hadSlot.current = true;
            return;
        }
        if (slot === null && hadSlot.current) {
            hadSlot.current = false;
            (phase === 'up' ? onHide : onClose)?.();
        }
    }, [slot]); // eslint-disable-line react-hooks/exhaustive-deps
    if (hidden && !slot)
        return null;
    const R = 54;
    const C = 2 * Math.PI * R;
    return (slot ? createPortal(_jsx("div", { className: "rt-slot", children: _jsxs("div", { className: `rt is-${phase}`, children: [_jsxs("div", { className: "rt-top", children: [_jsx(TransferMark, {}), pro && _jsx("span", { className: "rt-pro", children: "PRO" })] }), phase === 'pick' && (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: `rt-drop${over ? ' over' : ''}${files.length ? ' has' : ''}`, onClick: () => pick.current?.click(), onDragOver: (e) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e) => { e.preventDefault(); setOver(false); add([...(e.dataTransfer?.files || [])]); }, children: [_jsx("i", { children: files.length ? I.plus : I.transfer }), _jsxs("span", { className: "rt-drop-text", children: [_jsx("b", { children: files.length ? 'Add more' : touchOnly ? 'Choose your files' : 'Drop your files here' }), _jsx("small", { children: files.length ? (touchOnly ? 'tap to choose more' : 'or drop them here') : (touchOnly ? 'Tap to choose them' : 'or click to choose them') })] })] }), _jsx("input", { ref: pick, type: "file", multiple: true, hidden: true, onChange: (e) => { add([...(e.target.files || [])]); e.target.value = ''; } }), files.length > 0 && (_jsx("ul", { className: "rt-files", children: files.map((f, n) => (_jsxs("li", { children: [_jsx("span", { className: "rt-file-ico", children: /^video\//.test(f.type) ? I.play : /^image\//.test(f.type) ? I.image : I.file }), _jsxs("span", { className: "rt-file-text", children: [_jsx("b", { children: f.name }), _jsx("small", { children: fmtBytes(f.size) })] }), _jsx("button", { type: "button", className: "rt-x", onClick: () => setFiles((l) => l.filter((_, k) => k !== n)), "aria-label": "Remove", children: I.x })] }, `${f.name}-${n}`))) })), files.length > 0 && (_jsxs("div", { className: `rt-meter${tooBig ? ' over' : ''}`, children: [_jsx("span", { className: "rt-bar", children: _jsx("i", { style: { width: `${Math.min(100, (total / max) * 100)}%` } }) }), _jsxs("small", { children: [_jsx("b", { children: fmtBytes(total) }), ` of ${max / 1024 ** 3} GB · ${files.length === 1 ? '1 file' : `${files.length} files`}`] })] })), _jsx("div", { className: `rt-plans${plans.length > 3 ? " four" : ""}`, role: "radiogroup", "aria-label": "How long the link lasts", children: plans.map((x) => (_jsxs("button", { type: "button", role: "radio", "aria-checked": days === x.days, className: `rt-tile rt-plan${days === x.days ? ' on' : ''}`, onClick: () => setDays(x.days), children: [_jsx("i", { children: I.timer }), _jsxs("b", { children: [x.days === 1 ? '1 day' : `${x.days} days`, x.eco && _jsx("span", { className: "rt-leaf", title: "Recommended", children: LEAF })] }), _jsxs("small", { children: [_jsx("span", { children: `up to ${x.max / 1024 ** 3} GB` }), _jsx("span", { children: `until ${untilDate(Date.now() + x.days * 864e5)}` })] })] }, x.days))) }), _jsxs("p", { className: "rt-eco rt-dls", children: [I.download, _jsx("span", { children: pro ? 'No download limit: each file can be downloaded as often as needed.' : 'Each file can be downloaded up to 5 times.' })] }), _jsxs("p", { className: "rt-eco", children: [LEAF, _jsx("span", { children: pro ? 'The greener choice is also the bigger one: a 1-day link spends less time on our servers and carries up to 50 GB.' : 'The greener choice is also the bigger one: most files are picked up the same day, so a 1-day link spends less time on our servers and carries up to 5 GB.' })] }), sell && (_jsxs("div", { className: "rt-upsell", children: [_jsx("span", { className: "rt-pro", children: "PRO" }), _jsx("b", { children: "Send bigger, keep longer" }), _jsxs("ul", { children: [_jsx("li", { children: "Up to 50 GB a transfer" }), _jsx("li", { children: "Links up to 30 days" }), _jsx("li", { children: "No download limit" }), _jsx("li", { children: "Your own page to receive files" })] }), _jsx("a", { className: "rt-upsell-go", href: PRICING, target: "_blank", rel: "noreferrer noopener", children: "See RoarTransfer Pro" })] })), files.length > 0 && (_jsxs("div", { className: "rt-opts", children: [_jsx("input", { className: "rt-in", value: name, onChange: (e) => setName(e.target.value.slice(0, 120)), placeholder: "Title (optional)" }), _jsx("textarea", { className: "rt-in", rows: 2, value: note, onChange: (e) => setNote(e.target.value.slice(0, 2000)), placeholder: "Message (optional)" }), _jsxs("label", { className: "rt-in rt-pw", children: [I.lock, _jsx("input", { type: "password", autoComplete: "new-password", value: pw, onChange: (e) => setPw(e.target.value.slice(0, 100)), placeholder: "Password (optional)" })] }), _jsxs("label", { className: "rt-check", children: [_jsx("input", { type: "checkbox", checked: notify, onChange: (e) => setNotify(e.target.checked) }), _jsx("span", { children: "Email me when it is downloaded" })] })] })), files.length > 0 && _jsxs("button", { type: "button", className: "rt-send", disabled: tooBig, onClick: start, children: [tooBig ? `Over ${max / 1024 ** 3} GB` : 'Transfer', !tooBig && I.send] })] })), phase === 'up' && (_jsxs(_Fragment, { children: [_jsxs("span", { className: "rt-ring", children: [_jsxs("svg", { viewBox: "0 0 128 128", width: "160", height: "160", "aria-hidden": "true", children: [_jsx("circle", { cx: "64", cy: "64", r: R, className: "ring-track" }), _jsx("circle", { cx: "64", cy: "64", r: R, className: "rt-ring-fill", strokeDasharray: C, strokeDashoffset: C * (1 - p) })] }), _jsxs("b", { children: [Math.round(p * 100), "%"] })] }), _jsxs("p", { className: "rt-sub", children: [fmtBytes(Math.min(Math.round(p * total), total)), " of ", fmtBytes(total)] }), _jsx("p", { className: "rt-hint", children: "You can keep chatting: it goes on uploading, and the link comes into the chat when it is done." }), _jsxs("div", { className: "rt-acts rt-up-acts", children: [_jsxs("button", { type: "button", className: "btn", onClick: cancel, children: [I.x, _jsx("span", { children: "Stop" })] }), _jsxs("button", { type: "button", className: "btn btn-main", onClick: onHide, children: [I.check, _jsx("span", { children: "Keep Chatting" })] })] })] })), phase === 'done' && res && (_jsxs(_Fragment, { children: [_jsx("span", { className: `rt-done${res.url ? '' : ' fail'}`, children: res.url ? I.check : I.x }), _jsx("p", { className: "rt-title", children: res.url ? 'Sent!' : 'Nothing was sent' }), res.url && _jsx("p", { className: "rt-sub", children: `In ${title}, and anyone with the link can download until ${until(res.expires)}.` }), res.url && pw && _jsx("p", { className: "rt-sub", children: "It asks for the password." }), res.errs.length > 0 && _jsx("p", { className: "auth-err", children: res.errs.join(' · ') }), res.url && (_jsxs("button", { type: "button", className: `rt-link${copied ? ' ok' : ''}`, onClick: async () => { try {
                                await navigator.clipboard.writeText(res.url);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 1800);
                            }
                            catch { /* not allowed */ } }, children: [copied ? I.check : I.link, _jsx("span", { children: copied ? 'Link copied' : res.url.replace('https://', '') })] })), _jsx("button", { type: "button", className: "btn btn-main rt-go", onClick: onClose, children: _jsx("span", { children: "Done" }) })] }))] }) }), slot) : (_jsx(Modal, { title: "RoarTransfer", onClose: close, children: _jsxs("div", { className: `rt is-${phase}`, children: [_jsxs("div", { className: "rt-top", children: [_jsx(TransferMark, {}), pro && _jsx("span", { className: "rt-pro", children: "PRO" })] }), phase === 'pick' && (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: `rt-drop${over ? ' over' : ''}${files.length ? ' has' : ''}`, onClick: () => pick.current?.click(), onDragOver: (e) => { e.preventDefault(); setOver(true); }, onDragLeave: () => setOver(false), onDrop: (e) => { e.preventDefault(); setOver(false); add([...(e.dataTransfer?.files || [])]); }, children: [_jsx("i", { children: files.length ? I.plus : I.transfer }), _jsxs("span", { className: "rt-drop-text", children: [_jsx("b", { children: files.length ? 'Add more' : touchOnly ? 'Choose your files' : 'Drop your files here' }), _jsx("small", { children: files.length ? (touchOnly ? 'tap to choose more' : 'or drop them here') : (touchOnly ? 'Tap to choose them' : 'or click to choose them') })] })] }), _jsx("input", { ref: pick, type: "file", multiple: true, hidden: true, onChange: (e) => { add([...(e.target.files || [])]); e.target.value = ''; } }), files.length > 0 && (_jsx("ul", { className: "rt-files", children: files.map((f, n) => (_jsxs("li", { children: [_jsx("span", { className: "rt-file-ico", children: /^video\//.test(f.type) ? I.play : /^image\//.test(f.type) ? I.image : I.file }), _jsxs("span", { className: "rt-file-text", children: [_jsx("b", { children: f.name }), _jsx("small", { children: fmtBytes(f.size) })] }), _jsx("button", { type: "button", className: "rt-x", onClick: () => setFiles((l) => l.filter((_, k) => k !== n)), "aria-label": "Remove", children: I.x })] }, `${f.name}-${n}`))) })), files.length > 0 && (_jsxs("div", { className: `rt-meter${tooBig ? ' over' : ''}`, children: [_jsx("span", { className: "rt-bar", children: _jsx("i", { style: { width: `${Math.min(100, (total / max) * 100)}%` } }) }), _jsxs("small", { children: [_jsx("b", { children: fmtBytes(total) }), ` of ${max / 1024 ** 3} GB · ${files.length === 1 ? '1 file' : `${files.length} files`}`] })] })), _jsx("div", { className: `rt-plans${plans.length > 3 ? " four" : ""}`, role: "radiogroup", "aria-label": "How long the link lasts", children: plans.map((x) => (_jsxs("button", { type: "button", role: "radio", "aria-checked": days === x.days, className: `rt-tile rt-plan${days === x.days ? ' on' : ''}`, onClick: () => setDays(x.days), children: [_jsx("i", { children: I.timer }), _jsxs("b", { children: [x.days === 1 ? '1 day' : `${x.days} days`, x.eco && _jsx("span", { className: "rt-leaf", title: "Recommended", children: LEAF })] }), _jsxs("small", { children: [_jsx("span", { children: `up to ${x.max / 1024 ** 3} GB` }), _jsx("span", { children: `until ${untilDate(Date.now() + x.days * 864e5)}` })] })] }, x.days))) }), _jsxs("p", { className: "rt-eco rt-dls", children: [I.download, _jsx("span", { children: pro ? 'No download limit: each file can be downloaded as often as needed.' : 'Each file can be downloaded up to 5 times.' })] }), _jsxs("p", { className: "rt-eco", children: [LEAF, _jsx("span", { children: pro ? 'The greener choice is also the bigger one: a 1-day link spends less time on our servers and carries up to 50 GB.' : 'The greener choice is also the bigger one: most files are picked up the same day, so a 1-day link spends less time on our servers and carries up to 5 GB.' })] }), sell && (_jsxs("div", { className: "rt-upsell", children: [_jsx("span", { className: "rt-pro", children: "PRO" }), _jsx("b", { children: "Send bigger, keep longer" }), _jsxs("ul", { children: [_jsx("li", { children: "Up to 50 GB a transfer" }), _jsx("li", { children: "Links up to 30 days" }), _jsx("li", { children: "No download limit" }), _jsx("li", { children: "Your own page to receive files" })] }), _jsx("a", { className: "rt-upsell-go", href: PRICING, target: "_blank", rel: "noreferrer noopener", children: "See RoarTransfer Pro" })] })), files.length > 0 && (_jsxs("div", { className: "rt-opts", children: [_jsx("input", { className: "rt-in", value: name, onChange: (e) => setName(e.target.value.slice(0, 120)), placeholder: "Title (optional)" }), _jsx("textarea", { className: "rt-in", rows: 2, value: note, onChange: (e) => setNote(e.target.value.slice(0, 2000)), placeholder: "Message (optional)" }), _jsxs("label", { className: "rt-in rt-pw", children: [I.lock, _jsx("input", { type: "password", autoComplete: "new-password", value: pw, onChange: (e) => setPw(e.target.value.slice(0, 100)), placeholder: "Password (optional)" })] }), _jsxs("label", { className: "rt-check", children: [_jsx("input", { type: "checkbox", checked: notify, onChange: (e) => setNotify(e.target.checked) }), _jsx("span", { children: "Email me when it is downloaded" })] })] })), files.length > 0 && _jsxs("button", { type: "button", className: "rt-send", disabled: tooBig, onClick: start, children: [tooBig ? `Over ${max / 1024 ** 3} GB` : 'Transfer', !tooBig && I.send] })] })), phase === 'up' && (_jsxs(_Fragment, { children: [_jsxs("span", { className: "rt-ring", children: [_jsxs("svg", { viewBox: "0 0 128 128", width: "160", height: "160", "aria-hidden": "true", children: [_jsx("circle", { cx: "64", cy: "64", r: R, className: "ring-track" }), _jsx("circle", { cx: "64", cy: "64", r: R, className: "rt-ring-fill", strokeDasharray: C, strokeDashoffset: C * (1 - p) })] }), _jsxs("b", { children: [Math.round(p * 100), "%"] })] }), _jsxs("p", { className: "rt-sub", children: [fmtBytes(Math.min(Math.round(p * total), total)), " of ", fmtBytes(total)] }), _jsx("p", { className: "rt-hint", children: "You can keep chatting: it goes on uploading, and the link comes into the chat when it is done." }), _jsxs("div", { className: "rt-acts rt-up-acts", children: [_jsxs("button", { type: "button", className: "btn", onClick: cancel, children: [I.x, _jsx("span", { children: "Stop" })] }), _jsxs("button", { type: "button", className: "btn btn-main", onClick: onHide, children: [I.check, _jsx("span", { children: "Keep Chatting" })] })] })] })), phase === 'done' && res && (_jsxs(_Fragment, { children: [_jsx("span", { className: `rt-done${res.url ? '' : ' fail'}`, children: res.url ? I.check : I.x }), _jsx("p", { className: "rt-title", children: res.url ? 'Sent!' : 'Nothing was sent' }), res.url && _jsx("p", { className: "rt-sub", children: `In ${title}, and anyone with the link can download until ${until(res.expires)}.` }), res.url && pw && _jsx("p", { className: "rt-sub", children: "It asks for the password." }), res.errs.length > 0 && _jsx("p", { className: "auth-err", children: res.errs.join(' · ') }), res.url && (_jsxs("button", { type: "button", className: `rt-link${copied ? ' ok' : ''}`, onClick: async () => { try {
                                await navigator.clipboard.writeText(res.url);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 1800);
                            }
                            catch { /* not allowed */ } }, children: [copied ? I.check : I.link, _jsx("span", { children: copied ? 'Link copied' : res.url.replace('https://', '') })] })), _jsx("button", { type: "button", className: "btn btn-main rt-go", onClick: onClose, children: _jsx("span", { children: "Done" }) })] }))] }) })));
}
/* one transfer in the chat: its title, its files, until when, Open and Copy link (the files live on roartransfer.com) */
export function BundleCard({ t }) {
    const [copied, setCopied] = useState(false);
    const files = t.files || [];
    const size = files.reduce((n, f) => n + (f.size || 0), 0);
    const gone = t.expires && new Date(t.expires).getTime() < Date.now();
    const copy = async (e) => { e.stopPropagation(); try {
        await navigator.clipboard.writeText(t.url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    }
    catch { /* not allowed */ } };
    return (_jsxs("div", { className: `rt-card${gone ? ' gone' : ''}`, children: [_jsxs("div", { className: "rt-card-head", children: [_jsx(TransferMark, {}), _jsx("small", { children: `${files.length === 1 ? '1 file' : `${files.length} files`} · ${fmtBytes(size)}` })] }), t.title && _jsx("b", { className: "rt-card-title", children: t.title }), t.message && _jsx("p", { className: "rt-card-msg", children: t.message }), _jsxs("ul", { className: "rt-card-files", children: [files.slice(0, 5).map((f) => _jsxs("li", { children: [_jsx("span", { children: /^video\//.test(f.type) ? I.play : /^image\//.test(f.type) ? I.image : I.file }), _jsx("b", { children: f.name }), _jsx("small", { children: fmtBytes(f.size) })] }, f.token || f.name)), files.length > 5 && _jsx("li", { className: "more", children: _jsx("small", { children: `and ${files.length - 5} more` }) })] }), _jsxs("p", { className: "rt-card-until", children: [t.locked && _jsxs(_Fragment, { children: [I.lock, _jsx("span", { children: "Password" }), _jsx("span", { children: "\u00B7" })] }), _jsx("span", { children: gone ? 'Expired' : `Until ${untilDate(new Date(t.expires).getTime())} ${untilTime(new Date(t.expires).getTime())}` })] }), !gone && (_jsxs("div", { className: "rt-card-acts", children: [_jsxs("a", { className: "btn btn-main", href: t.url, target: "_blank", rel: "noreferrer noopener", onClick: (e) => e.stopPropagation(), children: [I.download, _jsx("span", { children: "Open" })] }), _jsxs("button", { type: "button", className: "btn", onClick: copy, children: [copied ? I.check : I.link, _jsx("span", { children: copied ? 'Copied' : 'Copy link' })] })] }))] }));
}
/* one open or one download for the sender's panel (roar_transfer_hit). keepalive: a click on Download starts the file
   at once and the browser drops an ordinary request on the way, so downloads stayed at 0 (Alex, 21 Oct) */
const countHit = (t, dl) => fetch(`${SUPABASE_URL}/rest/v1/rpc/roar_transfer_hit`, {
    method: 'POST', keepalive: true,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ t, dl }),
}).catch(() => { });
/* the page a download link opens (?t=…): no account needed, the file's name, size, expiry and a Download button */
// one of Alex's stills behind the card, a new one each visit, as on RoarTransfer's own page (public/transfer/stills)
const STILLS = ['salon', 'shoes', 'tartan', 'corridor', 'sunflower', 'silhouette'];
export function TransferPage({ token }) {
    const [info, setInfo] = useState(null);
    const [still] = useState(() => `${"/"}transfer/stills/${STILLS[Math.floor(Math.random() * STILLS.length)]}.webp`);
    const [bgOn, setBgOn] = useState(false);
    useEffect(() => {
        document.documentElement.dataset.theme = document.documentElement.dataset.theme || 'glass';
        fetch(`${SUPABASE_URL}/functions/v1/roar-transfer-get?t=${encodeURIComponent(token)}`)
            .then((r) => r.json())
            .then((d) => { setInfo(d?.used ? { ...d, error: 'used' } : d); if (!d?.error)
            countHit(token, false); })
            .catch(() => setInfo({ error: 'offline' }));
    }, [token]);
    const left = info?.expires ? new Date(info.expires).getTime() - Date.now() : 0;
    const isVid = /^video\//.test(info?.type || '');
    const isImg = /^image\//.test(info?.type || '');
    return (_jsxs("div", { className: "rt-page", children: [_jsx("div", { className: `rt-bg${bgOn ? ' on' : ''}`, "aria-hidden": "true", children: _jsx("img", { src: still, alt: "", onLoad: () => setBgOn(true) }) }), _jsxs("div", { className: "rt-card", children: [_jsx(TransferMark, { big: true }), !info && _jsx("span", { className: "pic-wait rt-wait" }), info?.error && (_jsxs(_Fragment, { children: [_jsx("span", { className: "rt-done fail", children: info.error === 'offline' ? I.x : I.timer }), _jsx("p", { className: "rt-title", children: info.error === 'expired' ? 'This transfer has expired' : info.error === 'used' ? 'Download limit reached' : info.error === 'offline' ? 'Could not reach RoarTransfer' : 'This link does not work' }), _jsx("p", { className: "rt-sub", children: info.error === 'expired' ? 'Files on RoarTransfer are kept 1 to 7 days. Ask for it to be sent again.' : info.error === 'used' ? 'This file has been downloaded as many times as it can be. Ask for it to be sent again.' : info.error === 'offline' ? 'Check the connection and try again.' : 'Check that the whole link was copied.' })] })), info && !info.error && (_jsxs(_Fragment, { children: [_jsx("p", { className: "rt-sub", children: "Someone sent you a file with RoarMe." }), isVid && info.view && _jsx("video", { className: "rt-preview", src: info.view, controls: true, playsInline: true, preload: "metadata" }), isImg && info.view && _jsx("img", { className: "rt-preview", src: info.view, alt: "" }), _jsx("ul", { className: "rt-files", children: _jsxs("li", { children: [_jsx("span", { className: "rt-file-ico", children: isVid ? I.play : isImg ? I.image : I.file }), _jsxs("span", { className: "rt-file-text", children: [_jsx("b", { children: info.name }), _jsxs("small", { children: [fmtBytes(info.size), info.left != null && ` · ${info.left === 1 ? '1 download left' : `${info.left} downloads left`}`] })] })] }) }), _jsx("div", { className: "rt-facts", children: _jsxs("span", { className: `tr-exp${left < 864e5 ? ' soon' : ''}`, children: [I.timer, _jsxs("span", { children: ["Expires ", untilDate(Date.now() + left), " ", untilTime(Date.now() + left)] })] }) }), _jsxs("a", { className: "btn btn-main rt-go", href: withName(info.url, info.name), download: info.name, onClick: () => { if (!info.counted)
                                    countHit(token, true); }, children: [I.download, _jsx("span", { children: "Download" })] })] }))] })] }));
}
/* Settings > RoarTransfer (Alex, 21 Oct): everything this person sent with RoarTransfer, newest first: where it went,
   how big, how long it stays, how many opened the link and downloaded it; Copy link while it lives, Stop on an emailed one.
   The data: roar_my_transfers (one row per file, from the chats and from RoarMail links). */
const dayOf = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
const leftOf = (iso) => {
    const ms = new Date(iso).getTime() - Date.now();
    if (ms <= 0)
        return '';
    const h = Math.round(ms / 36e5);
    return h < 24 ? `${Math.max(1, h)} h left` : `${Math.round(h / 24)} days left`;
};
export const transferIcon = (type = '') => (/^video\//.test(type) ? I.play : /^image\//.test(type) ? I.image : /^audio\//.test(type) ? I.mic : I.file);
export const transferAlive = (t) => !t.deleted && !t.stopped && new Date(t.expires).getTime() > Date.now();
export function MyTransfers({ toast }) {
    const [list, setList] = useState(null);
    const [err, setErr] = useState('');
    const [show, setShow] = useState('all');
    const load = () => supabase.rpc('roar_my_transfers').then(({ data, error }) => { if (error)
        setErr(error.message);
    else
        setList(data || []); });
    useEffect(() => { load(); }, []);
    const stop = async (t) => {
        if (!window.confirm(`Stop the link to ${t.name}? Nobody can download it any more.`))
            return;
        const { error } = await supabase.rpc('roar_transfer_stop', { p: t.path });
        if (error) {
            toast?.(error.message);
            return;
        }
        toast?.('Link stopped');
        load();
    };
    const all = list || [];
    const live = all.filter(transferAlive);
    const shown = show === 'live' ? live : all;
    const sum = (l, k) => l.reduce((a, t) => a + Number(t[k] || 0), 0);
    return (_jsxs("div", { className: "adm rt-panel", children: [_jsxs("div", { className: "adm-stats rt-stats", children: [_jsxs("span", { children: [_jsx("b", { children: list ? all.length : '…' }), _jsx("small", { children: "Sent" })] }), _jsxs("span", { children: [_jsx("b", { children: list ? fmtBytes(sum(all, 'size')) : '…' }), _jsx("small", { children: "In all" })] }), _jsxs("span", { children: [_jsx("b", { children: list ? live.length : '…' }), _jsx("small", { children: "Live now" })] }), _jsxs("span", { children: [_jsx("b", { children: list ? sum(all, 'downloads') : '…' }), _jsx("small", { children: "Downloads" })] })] }), _jsxs("div", { className: "seg rt-seg", children: [_jsx("button", { type: "button", className: show === 'all' ? 'on' : '', onClick: () => setShow('all'), children: "All" }), _jsx("button", { type: "button", className: show === 'live' ? 'on' : '', onClick: () => setShow('live'), children: "Live" })] }), err && _jsx("p", { className: "adm-err", children: err }), _jsxs("div", { className: "adm-list", children: [!list && !err && _jsx("p", { className: "muted", children: "Loading\u2026" }), list && !shown.length && _jsx("p", { className: "muted", children: show === 'live' ? 'Nothing live right now.' : 'You have not sent anything with RoarTransfer yet. Files over 50 MB in a chat go with it.' }), shown.map((t) => {
                        const alive = transferAlive(t);
                        return (_jsxs("div", { className: `adm-row rt-row${alive ? '' : ' gone'}`, children: [_jsx("span", { className: "adm-ico tr", children: transferIcon(t.type) }), _jsxs("span", { className: "adm-main", children: [_jsx("b", { title: t.name, children: t.name }), _jsxs("small", { children: [t.source === 'link' ? 'By email' : t.room_kind === 'group' ? (t.room_title || 'A group') : 'A private chat', " \u00B7 ", dayOf(t.created_at)] })] }), alive && _jsxs("span", { className: "rt-acts", children: [_jsx(CopyLink, { file: { path: t.path, name: t.name, size: t.size, type: t.type, expires: t.expires }, round: true }), t.source === 'link' && _jsx("button", { type: "button", className: "trx-round", onClick: () => stop(t), title: "Stop the link", "aria-label": "Stop the link", children: I.x })] }), _jsxs("span", { className: "adm-chips", children: [_jsx("i", { children: fmtBytes(Number(t.size || 0)) }), _jsx("i", { className: alive ? 'tr' : 'gone', children: t.deleted ? 'Deleted' : t.stopped ? 'Stopped' : alive ? leftOf(t.expires) : 'Expired' }), _jsxs("i", { children: [Number(t.opens || 0), " opened"] }), _jsxs("i", { children: [Number(t.downloads || 0), " downloaded", t.last_download ? ` · last ${dayOf(t.last_download)}` : ''] })] })] }, t.path));
                    })] }), _jsx("p", { className: "adm-note muted", children: "Files stay 3 days, then they are removed; the list keeps them. Opens and downloads count the people who used a download link." })] }));
}
