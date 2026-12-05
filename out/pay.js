import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { errText, shrinkImage, supabase } from './lib.js';
import { Lens, Modal } from './ui.js';
import { hubCall } from './hub.js';
/* The $ in a project's chat (Alex, 22 Nov, https://claude.ai/artifact/RyFKrxkCHjLmEHfz7hQmhb): only in PROjects. It
   opens two choices, My Payment and Expenses, each a window; what is saved goes straight to the project's Production Hub
   (roar-hub pay.* -> hub-bridge): a payment into the person's My Finance and the project's budget, an expense as a
   receipt of the project with its photo or PDF (a refund owed to them in My Finance when they paid it). The person is
   found in the hub by their RoarMe email; with no account there My Payment is grey and only Expenses work. */
const svg = (d, w = 20) => _jsx("svg", { viewBox: "0 0 24 24", width: w, height: w, fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", children: d });
const DOLLAR = svg(_jsx("path", { d: "M12 3.5v17M16.5 7.5c-.6-1.6-2.4-2.5-4.5-2.5-2.6 0-4.5 1.4-4.5 3.4 0 4.6 9.3 2.5 9.3 7.2 0 2-2 3.5-4.8 3.5-2.4 0-4.3-1-4.9-2.8" }));
const PAY_I = svg(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "6", width: "18", height: "12", rx: "3" }), _jsx("circle", { cx: "12", cy: "12", r: "2.5" })] }), 18);
const REC_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M6 3h12v18l-3-2-3 2-3-2-3 2z" }), _jsx("path", { d: "M9 8h6M9 12h6" })] }), 18);
const CAM_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 8h3l2-3h6l2 3h3v11H4z" }), _jsx("circle", { cx: "12", cy: "13", r: "3.5" })] }), 22);
const FILE_I = svg(_jsxs(_Fragment, { children: [_jsx("path", { d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" }), _jsx("path", { d: "M14 3v5h5" })] }), 18);
const today = () => new Date().toISOString().slice(0, 10);
let metaCache = {};
async function payMeta(room) {
    if (metaCache[room])
        return metaCache[room];
    const m = await hubCall({ action: 'pay.meta', room });
    metaCache[room] = m;
    setTimeout(() => { delete metaCache[room]; }, 60000);
    return m;
}
export function PayButton({ room, toast = () => { } }) {
    const [menu, setMenu] = useState(null);
    const [open, setOpen] = useState('');
    const [meta, setMeta] = useState(null);
    useEffect(() => { setMeta(null); }, [room.room_id]);
    const load = () => payMeta(room.room_id).then(setMeta, (e) => setMeta({ error: e.message || 'The hub did not answer' }));
    const onBtn = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setMenu({ left: Math.max(10, Math.min(window.innerWidth - 220, r.left)), bottom: window.innerHeight - r.top + 8 });
        if (!meta || meta.error)
            load();
    };
    const noAccount = meta && !meta.error && !meta.member;
    return (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "round compose-pay", onClick: onBtn, "aria-label": "Payments and expenses", title: "My Payment \u00B7 Expenses", children: DOLLAR }), menu && createPortal(_jsx("div", { className: "pay-portal", onClick: () => setMenu(null), children: _jsxs("div", { className: "menu pay-menu", style: { '--pl': `${menu.left}px`, '--pb': `${menu.bottom}px` }, onClick: (e) => e.stopPropagation(), children: [_jsxs("button", { type: "button", className: noAccount ? 'off' : '', disabled: noAccount, title: noAccount ? 'Your email has no account in this hub' : '', onClick: () => { setMenu(null); setOpen('pay'); }, children: [PAY_I, _jsx("span", { children: "My Payment" })] }), _jsxs("button", { type: "button", onClick: () => { setMenu(null); setOpen('exp'); }, children: [REC_I, _jsx("span", { children: "Expenses" })] })] }) }), document.body), open === 'pay' && _jsx(PaymentWindow, { room: room, meta: meta, reload: load, toast: toast, onClose: () => setOpen('') }), open === 'exp' && _jsx(ExpenseWindow, { room: room, meta: meta, reload: load, toast: toast, onClose: () => setOpen('') })] }));
}
function Head({ meta }) {
    if (!meta)
        return _jsx("p", { className: "pay-wait", children: "Asking the hub\u2026" });
    if (meta.error)
        return _jsx("p", { className: "pay-err", children: meta.error });
    const day = meta.project?.startDate ? new Date(`${meta.project.startDate}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    return (_jsxs("div", { className: "pay-proj", children: [_jsx("i", {}), _jsxs("span", { children: [_jsx("b", { children: meta.project?.title || 'Project' }), _jsx("small", { children: ['Linked to the hub', day && `Shoot Day ${day}`].filter(Boolean).join(' · ') })] })] }));
}
function Seg({ value, items, onPick, disabled = [] }) {
    return _jsx(Lens, { className: "seg pay-seg", dep: value, children: items.map(([k, l]) => _jsx("button", { type: "button", className: value === k ? 'on' : '', disabled: disabled.includes(k), onClick: () => onPick(k), children: l }, k)) });
}
function PaymentWindow({ room, meta, reload, toast, onClose }) {
    const [f, setF] = useState({ description: '', role: '', amount: '', status: 'pending', notes: '' });
    const [busy, setBusy] = useState(false);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target ? e.target.value : e }));
    useEffect(() => { if (!meta)
        reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const cats = meta?.categories || [];
    const save = async () => {
        if (!f.description.trim() && !(Number(f.amount) > 0)) {
            toast('Add a description or an amount.');
            return;
        }
        if (Number(f.amount) > 0 && !f.role) {
            toast('Pick your role on this project.');
            return;
        }
        setBusy(true);
        try {
            await hubCall({ action: 'pay.job', room: room.room_id, job: { ...f, amount: Number(f.amount) || 0, date: meta?.project?.startDate || today() } });
            toast('Sent to your My Finance in the hub');
            onClose();
        }
        catch (e) {
            toast(e.message || 'Could not send it');
        }
        finally {
            setBusy(false);
        }
    };
    const blocked = !meta || meta.error || !meta.member;
    return (_jsx(Modal, { title: "My Payment", onClose: onClose, foot: _jsxs("div", { className: "pay-foot", children: [_jsx("button", { type: "button", className: "pill-btn", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: busy || blocked, onClick: save, children: busy ? 'Sending…' : 'Save' })] }), children: _jsxs("div", { className: "pay-win", children: [_jsx(Head, { meta: meta }), meta && !meta.error && !meta.member && _jsx("p", { className: "pay-err", children: "Your email has no account in this hub, so a payment cannot reach a My Finance. Expenses still work." }), meta?.paysYou && _jsxs("p", { className: "pay-note", children: ["The production already pays you ", meta.paysYou.amount ? `€${meta.paysYou.amount}` : '', " on this project in its budget."] }), _jsxs("div", { className: "pay-grid", children: [_jsxs("label", { className: "pay-f full", children: [_jsx("small", { children: "Description" }), _jsx("input", { className: "input", value: f.description, onChange: set('description'), placeholder: "Song title, spot, live, intro\u2026" })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Your role" }), _jsxs("select", { className: "input", value: f.role, onChange: set('role'), children: [_jsx("option", { value: "", children: "Pick your role" }), cats.map((c) => _jsx("option", { value: c, children: c }, c))] })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Amount (\u20AC)" }), _jsx("input", { className: "input", type: "number", inputMode: "decimal", min: "0", step: "0.01", value: f.amount, onChange: set('amount'), placeholder: "0" })] }), _jsxs("div", { className: "pay-f full", children: [_jsx("small", { children: "Status" }), _jsx(Seg, { value: f.status, items: [['pending', 'Pending'], ['paid', 'Paid']], onPick: set('status') })] }), _jsxs("label", { className: "pay-f full", children: [_jsx("small", { children: "Notes" }), _jsx("textarea", { className: "input", rows: 2, value: f.notes, onChange: set('notes'), placeholder: "Petrol, van, invoice number\u2026" })] })] }), _jsx("p", { className: "pay-note", children: "Goes to your My Finance and to the project's budget in the hub." })] }) }));
}
function ExpenseWindow({ room, meta, reload, toast, onClose }) {
    const [f, setF] = useState({ total: '', vatPct: '24', description: '', category: '', shop: '', date: today(), payer: 'me', notes: '' });
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState('');
    const [busy, setBusy] = useState('');
    const cam = useRef(null);
    const pick = useRef(null);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target ? e.target.value : e }));
    useEffect(() => { if (!meta)
        reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (meta && !meta.error && !meta.member)
        setF((x) => ({ ...x, payer: 'company' })); }, [meta]);
    useEffect(() => () => { if (preview)
        URL.revokeObjectURL(preview); }, [preview]);
    const take = (fl) => { if (!fl)
        return; setFile(fl); setPreview(/^image\//.test(fl.type) ? URL.createObjectURL(fl) : ''); };
    const cats = meta?.categories || [];
    const save = async () => {
        if (!(Number(f.total) > 0)) {
            toast('Type the total paid.');
            return;
        }
        if (!f.category) {
            toast('Pick a category.');
            return;
        }
        setBusy('Sending…');
        try {
            let up = null;
            if (file) {
                setBusy('Uploading the receipt…');
                const img = /^image\//.test(file.type);
                const body = img ? await shrinkImage(file, 2000, 0.85) : file;
                const name = `${img ? `Receipt ${f.date}` : (file.name || 'Receipt').replace(/\.[a-z0-9]+$/i, '')}`.replace(/[^\wͰ-Ͽ .-]+/g, '').trim() || 'Receipt';
                const ext = img ? 'jpg' : ((file.name || '').match(/\.([a-z0-9]+)$/i)?.[1] || 'pdf');
                const path = `${room.room_id}/receipt-${crypto.randomUUID()}.${ext}`;
                const { error } = await supabase.storage.from('roar-files').upload(path, body, { contentType: img ? 'image/jpeg' : (file.type || 'application/pdf') });
                if (error)
                    throw error;
                up = { path, name: `${name}.${ext}`, type: img ? 'image/jpeg' : (file.type || 'application/pdf') };
            }
            setBusy('Sending…');
            await hubCall({ action: 'pay.receipt', room: room.room_id, receipt: { ...f, total: Number(f.total) || 0, vatPct: Number(f.vatPct) || 0, file: up } });
            toast(f.payer === 'me' ? 'Expense saved in the hub. You are owed it back in My Finance.' : 'Expense saved in the hub.');
            onClose();
        }
        catch (e) {
            toast(errText(e) || e.message || 'Could not send it');
        }
        finally {
            setBusy('');
        }
    };
    const noMember = meta && !meta.error && !meta.member;
    return (_jsx(Modal, { title: "Expense", onClose: onClose, foot: _jsxs("div", { className: "pay-foot", children: [_jsx("button", { type: "button", className: "pill-btn", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: !!busy || !meta || !!meta.error, onClick: save, children: busy || 'Save Expense' })] }), children: _jsxs("div", { className: "pay-win", children: [_jsx(Head, { meta: meta }), _jsx("input", { ref: cam, type: "file", accept: "image/*", capture: "environment", hidden: true, onChange: (e) => { take(e.target.files?.[0]); e.target.value = ''; } }), _jsx("input", { ref: pick, type: "file", accept: "image/*,application/pdf", hidden: true, onChange: (e) => { take(e.target.files?.[0]); e.target.value = ''; } }), file ? (_jsxs("div", { className: "pay-file", children: [preview ? _jsx("img", { src: preview, alt: "" }) : _jsxs("span", { className: "pay-pdf", children: [FILE_I, _jsx("b", { children: file.name })] }), _jsx("button", { type: "button", className: "pill-btn", onClick: () => { setFile(null); setPreview(''); }, children: "Change" })] })) : (_jsxs("div", { className: "pay-shots", children: [_jsxs("button", { type: "button", className: "pay-shot", onClick: () => cam.current?.click(), children: [CAM_I, _jsx("span", { children: "Take a photo of the receipt" })] }), _jsxs("button", { type: "button", className: "pill-btn", onClick: () => pick.current?.click(), children: [FILE_I, _jsx("span", { children: "Choose a photo or PDF" })] })] })), _jsxs("div", { className: "pay-grid", children: [_jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Total paid (\u20AC)" }), _jsx("input", { className: "input", type: "number", inputMode: "decimal", min: "0", step: "0.01", value: f.total, onChange: set('total'), placeholder: "0.00" })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "VAT %" }), _jsx("input", { className: "input", type: "number", inputMode: "decimal", min: "0", step: "1", value: f.vatPct, onChange: set('vatPct') })] }), _jsxs("label", { className: "pay-f full", children: [_jsx("small", { children: "What for" }), _jsx("input", { className: "input", value: f.description, onChange: set('description'), placeholder: "Gaffer tape, fuel, catering" })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Category" }), _jsxs("select", { className: "input", value: f.category, onChange: set('category'), children: [_jsx("option", { value: "", children: "Pick one" }), cats.map((c) => _jsx("option", { value: c, children: c }, c))] })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Shop" }), _jsx("input", { className: "input", value: f.shop, onChange: set('shop'), placeholder: "Optional" })] }), _jsxs("label", { className: "pay-f", children: [_jsx("small", { children: "Date" }), _jsx("input", { className: "input", type: "date", value: f.date, onChange: set('date') })] }), _jsxs("div", { className: "pay-f", children: [_jsx("small", { children: "Who paid" }), _jsx(Seg, { value: f.payer, items: [['me', 'Me'], ['company', 'The company']], onPick: set('payer'), disabled: noMember ? ['me'] : [] })] }), _jsxs("label", { className: "pay-f full", children: [_jsx("small", { children: "Notes" }), _jsx("textarea", { className: "input", rows: 2, value: f.notes, onChange: set('notes'), placeholder: "Optional" })] })] }), _jsxs("p", { className: "pay-note", children: ["Goes to the hub as a receipt of the project.", f.payer === 'me' ? ' Paid by you: you are owed it back in My Finance.' : ''] })] }) }));
}
