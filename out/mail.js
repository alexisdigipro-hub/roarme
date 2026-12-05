import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// RoarMail inside RoarMe (Alex, 24 Nov; open to everyone on a phone since 25 Nov). A switch in Settings, kept on this device; on, the gold
// ROARMAIL folder joins the folder bar. Its inside in three steps, as RoarMail on the Mac (sample
// https://claude.ai/artifact/SodwiHjKHvXDTjZmKjTTAU, "Μ' αρέσει, ξεκίνα"): 1 the accounts (All Inboxes, then each account
// with its picture and address), 2 an account's folders (Inbox, Drafts, Sent, Junk, Trash, Archive, then its own), 3 the
// folder's mails, and a mail opens over them. The accounts and folders come from the Roar Account (roarmail_sync, which
// RoarMail on the computer keeps); the mail itself is read through RoarMe's Edge Function roarmail-cloud, for the
// accounts sent there with RoarMail's Send to RoarMe (their passwords locked in Supabase Vault).
import { stayGet, staySet } from './stay.js';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SUPABASE_KEY, SUPABASE_URL, haptic, supabase } from './lib.js';
import { Avatar, I, Modal } from './ui.js';
import { entryName, keptBook } from './book.js';
import { onPhone } from './push.js';
import { dropKv, keepKv, keptKv, lsGet, lsSet, readKv } from './cache.js';
const KEY = 'roarme-mail-on';
// only on a phone (Alex, 24 Nov: "the mail in our chat is only for the phone; on the desktop there is the app itself")
export const mailHere = () => onPhone();
export const mailSwitchNow = () => { try {
    return localStorage.getItem(KEY) === '1';
}
catch {
    return false;
} };
export const mailSwitchSet = (v) => {
    try {
        localStorage.setItem(KEY, v ? '1' : '0');
    }
    catch { /* private window */ }
    window.dispatchEvent(new CustomEvent('roarme-mail-switch', { detail: !!v }));
    watchSwitch(!!v);
};
// The switch off means no mail notifications at all (Alex, 28 Nov): RoarMail Live watches only rows with enabled on, so
// the switch writes roarmail_watch.enabled; turned on again it brings back the New Mail choice kept on the phone.
let watchSync = Promise.resolve();
function watchSwitch(on) {
    watchSync = watchSync.then(async () => {
        const id = await myId();
        if (!id)
            return;
        const enabled = on ? (lsGet('mail-watch')?.enabled ?? true) : false;
        await supabase.from('roarmail_watch').upsert({ user_id: id, enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    }).catch(() => { });
    return watchSync;
}
// once a visit: a phone whose switch is off makes sure the server is not watching (an older build never told it)
let watchChecked = false;
export function syncMailWatch() {
    if (watchChecked || !mailHere())
        return;
    watchChecked = true;
    if (!mailSwitchNow())
        watchSwitch(false);
}
const s = (d, f) => _jsx("svg", { viewBox: "0 0 24 24", width: "20", height: "20", fill: f ? 'currentColor' : 'none', stroke: f ? 'none' : 'currentColor', strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: d });
export const MAIL_I = {
    mail: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "3" }), _jsx("path", { d: "M4 7l8 6 8-6" })] })),
    inbox: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 13l2.5-7h11L20 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" }), _jsx("path", { d: "M4 13h5l1 2h4l1-2h5" })] })),
    drafts: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M7 3h7l4 4v14H7z" }), _jsx("path", { d: "M14 3v4h4" })] })),
    sent: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M21 3L3 10.5l7 3 3 7z" }), _jsx("path", { d: "M10 13.5L21 3" })] })),
    spam: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M6 6l12 12" })] })),
    trash: s(_jsx("path", { d: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" })),
    archive: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "4", width: "18", height: "5", rx: "1.5" }), _jsx("path", { d: "M5 9v10h14V9M10 13h4" })] })),
    flagged: s(_jsx("path", { d: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" })),
    folder: s(_jsx("path", { d: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" })),
    back: s(_jsx("path", { d: "M15 5l-7 7 7 7" })),
    chev: s(_jsx("path", { d: "M9 5l7 7-7 7" })),
    search: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "11", cy: "11", r: "6.5" }), _jsx("path", { d: "M16 16l4 4" })] })),
    unread: s(_jsx("circle", { cx: "12", cy: "12", r: "5" }), 1),
    star: s(_jsx("path", { d: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" })),
    starF: s(_jsx("path", { d: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" }), 1),
    clip: s(_jsx("path", { d: "M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8" })),
    markUnread: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "3" }), _jsx("path", { d: "M4 7l8 6 8-6" }), _jsx("circle", { cx: "19", cy: "6", r: "3", fill: "currentColor", stroke: "none" })] })),
    img: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "3" }), _jsx("circle", { cx: "9", cy: "10", r: "1.6" }), _jsx("path", { d: "M21 16l-5-5-8 8" })] })),
    conv: s(_jsx("path", { d: "M5 17V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H8.5z" })),
    day: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "5", width: "16", height: "15", rx: "3" }), _jsx("path", { d: "M4 10h16M9 3v4M15 3v4" })] })),
    sort: s(_jsx("path", { d: "M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3" })),
    sender: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "8", r: "3.5" }), _jsx("path", { d: "M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" })] })),
    compose: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M4 20h4L19 9l-4-4L4 16z" }), _jsx("path", { d: "M13.5 6.5l4 4" })] })),
    reply: s(_jsx("path", { d: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4" })),
    replyAll: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M12 14 7 9l5-5M7 9h7a6 6 0 0 1 6 6v4" }), _jsx("path", { d: "M7 14 2 9l5-5" })] })),
    forward: s(_jsx("path", { d: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0-6 6v4" })),
    move: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" }), _jsx("path", { d: "M10 13.5h6M13.5 11l2.5 2.5-2.5 2.5" })] })),
    block: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "8.5" }), _jsx("path", { d: "M6 6l12 12" })] })),
    read: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M3 10l9-6 9 6v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" }), _jsx("path", { d: "M3.5 10.5L12 16l8.5-5.5" })] })),
    x: s(_jsx("path", { d: "M6 6l12 12M18 6L6 18" })),
    plus: s(_jsx("path", { d: "M12 5v14M5 12h14" })),
    tick: s(_jsx("path", { d: "M5 12.5l4.5 4.5L19 7.5" })),
    more: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "6", cy: "12", r: "1.3" }), _jsx("circle", { cx: "12", cy: "12", r: "1.3" }), _jsx("circle", { cx: "18", cy: "12", r: "1.3" })] })),
    grip: s(_jsx("path", { d: "M5 9h14M5 15h14" })),
    select: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "12", cy: "12", r: "9" }), _jsx("path", { d: "M8 12.3l2.8 2.8L16.2 9.5" })] })),
    send: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M12 19V5" }), _jsx("path", { d: "M6 11l6-6 6 6" })] })),
};
// eight filters, as RoarMail on the Mac (Alex, 24 Nov, version B of https://claude.ai/artifact/Nmb2XBaCTYcECN2sYubCsL):
// one glass capsule as tall as the folder bar, back and the name at the left, the filters at the right, sliding
// no Unread filter: unread mail shows as such anyway (Alex, 25 Nov)
const FILTERS = [['star', 'Starred'], ['clip', 'With attachments'], ['conv', 'Conversations'], ['day', 'Mail of one day'], ['sort', 'Oldest first'], ['sender', 'Same sender']];
// the folders every account has, in RoarMail's order; for All Inboxes the same, across the accounts
const ROLES = [['inbox', 'Inbox'], ['drafts', 'Drafts'], ['sent', 'Sent'], ['spam', 'Junk'], ['trash', 'Trash'], ['archive', 'Archive']];
const ROLE_I = { inbox: 'inbox', drafts: 'drafts', sent: 'sent', spam: 'spam', trash: 'trash', archive: 'archive', flagged: 'flagged' };
// what RoarMail's home can hold besides All Inboxes and the accounts (Alex, 25 Nov, from Apple Mail's Mailboxes > Edit):
// a folder of every account at once, or All Inboxes looked at one way
const SMART = [
    ['sent', 'All Sent', 'sent', { role: 'sent' }], ['drafts', 'All Drafts', 'drafts', { role: 'drafts' }], ['trash', 'All Trash', 'trash', { role: 'trash' }],
    ['spam', 'All Junk', 'spam', { role: 'spam' }], ['archive', 'All Archive', 'archive', { role: 'archive' }],
    ['flagged', 'Flagged', 'flagged', { role: 'inbox', preset: 'star' }], ['unread', 'Unread', 'unread', { role: 'inbox', preset: 'unread' }],
    ['files', 'Attachments', 'clip', { role: 'inbox', preset: 'clip' }], ['today', 'Today', 'day', { role: 'inbox', preset: 'today' }],
];
// the gold word, as PROJECTS: ROAR bold in gold, MAIL thin in the words' colour
export const MailWord = () => _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "ROAR" }), _jsx("i", { children: "MAIL" })] });
/** RoarMail's setup from the Roar Account: the accounts (with their pictures) and their folders */
async function loadSetup() {
    // RoarMail's own setup, and the accounts added in RoarMe itself (Add Account, 25 Nov), which only the cloud knows
    const [{ data, error }, st] = await Promise.all([supabase.from('roarmail_sync').select('data').maybeSingle(), cloud({ action: 'state' }).catch(() => null)]);
    if (error)
        throw error;
    const T = data?.data?.tables || {};
    const accounts = (T.accounts || []).filter((a) => a.enabled !== 0 && a.enabled !== false).sort((a, b) => (a.sort || 0) - (b.sort || 0))
        .map((a) => ({ id: String(a.id), email: a.email, name: a.description || a.display_name || a.email.split('@')[0], display: a.display_name || '', color: a.color || '#3aa7e8', avatar: /^data:image\/|^https:\/\//.test(a.avatar || '') ? a.avatar : '' }));
    const folders = (T.folders || []).filter((f) => !f.hidden).map((f) => ({ account: String(f.account_id), path: f.path, name: f.name || f.path.split(f.delimiter || '/').pop(), role: f.role || '' }));
    for (const a of st?.accounts || []) {
        if (!a.own || accounts.some((x) => x.id === a.account_id))
            continue;
        accounts.push({ id: a.account_id, email: a.email, name: a.own.name || a.email.split('@')[0], display: '', color: a.own.color || '#3aa7e8', avatar: '', own: true, kind: a.own.kind });
        for (const f of a.own.folders || [])
            folders.push({ account: a.account_id, path: f.path, name: f.name || f.path, role: f.role || '' });
    }
    // the names RoarMail knows for addresses, and who is blocked
    const contacts = {}, blocked = [];
    for (const c of T.contacts || []) {
        const e = String(c.email || '').toLowerCase();
        if (!e)
            continue;
        if (c.blocked)
            blocked.push(e);
        else if (c.name)
            contacts[e] = c.name;
    }
    // the block list, as RoarMail keeps it: addresses, names from any address, whole domains
    // no RoarMail on a computer: the blocks made in RoarMe live in roarmail_cloud_blocks (25 Nov)
    if (!data) {
        const { data: own } = await supabase.from('roarmail_cloud_blocks').select('emails, names, domains').maybeSingle();
        if (own) {
            blocked.push(...(own.emails || []));
            T.block_rules = [...(own.names || []).map((n) => ({ kind: 'name', value: n.value, label: n.label })), ...(own.domains || []).map((d) => ({ kind: 'domain', value: d }))];
        }
    }
    const rules = (T.block_rules || []).filter((r) => r && r.value && ['name', 'domain', 'brand'].includes(r.kind)).map((r) => ({ kind: r.kind, value: String(r.value), label: r.label || String(r.value) }));
    const block = { emails: blocked, names: rules.filter((r) => r.kind === 'name').map((r) => r.value), domains: rules.filter((r) => r.kind === 'domain').map((r) => r.value),
        list: [...blocked.map((e) => ({ kind: 'email', value: e, label: e })), ...rules] };
    // each account's signature (its default identity's), and RoarMail's own settings to start from
    const sigs = Object.fromEntries((T.signatures || []).map((x) => [String(x.id), x.html || '']));
    const signature = {};
    for (const i of T.identities || []) {
        if (i.signature_id && (i.is_default || !signature[i.account_id]))
            signature[String(i.account_id)] = sigs[String(i.signature_id)] || '';
    }
    const settings = Object.fromEntries((T.settings || []).map((x) => [x.key, x.value]));
    return { accounts, folders, contacts, signature, settings, blockedCount: block.list.length, block };
}
// a mail from someone on the block list (the same test as RoarMail on the computer: the address, a whole domain, or the
// sender's name from any address)
const foldName = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ς/g, 'σ').replace(/["'`«»“”‘’]/g, '').replace(/\s+/g, ' ').trim();
export function isBlocked(from, setup) {
    const b = setup?.block;
    if (!b || !from?.address)
        return false;
    const e = String(from.address).toLowerCase(), d = e.split('@')[1] || '';
    if (b.emails.includes(e))
        return true;
    if (b.domains.some((x) => d === x || d.endsWith(`.${x}`)))
        return true;
    const n = foldName(from.name);
    return n.length >= 3 && b.names.includes(n);
}
const PERSONAL = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.gr', 'ymail.com',
    'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com', 'gmx.net', 'zoho.com', 'yandex.com', 'otenet.gr', 'hol.gr', 'windowslive.com']);
// the sender's domain, only when it can be blocked as a whole (never a mailbox provider like gmail.com)
// a block or an unblock done here is in the kept setup at once, so every other mail of that sender leaves the Inbox now,
// not when RoarMail's list is read again (Alex, 25 Nov: "why does Block Sender not work")
function noteBlock(kind, value, on) {
    const st = lsGet('mail-setup');
    if (!st)
        return;
    const v = String(value || '').toLowerCase().trim();
    if (!v)
        return;
    const b = st.block || { emails: [], names: [], domains: [], list: [] };
    const key = kind === 'email' ? 'emails' : kind === 'domain' ? 'domains' : kind === 'name' ? 'names' : '';
    const nb = { ...b, list: on ? (b.list.some((x) => x.kind === kind && x.value.toLowerCase() === v) ? b.list : [...b.list, { kind, value: v, label: v }]) : b.list.filter((x) => !(x.kind === kind && x.value.toLowerCase() === v)) };
    if (key)
        nb[key] = on ? [...new Set([...(b[key] || []), v])] : (b[key] || []).filter((x) => x.toLowerCase() !== v);
    const next = { ...st, block: nb, blockedCount: nb.list.length };
    lsSet('mail-setup', next, 0);
    window.dispatchEvent(new CustomEvent('roarme-mail-setup', { detail: next }));
}
const domainOf = (a) => { const d = String(a?.address || '').toLowerCase().split('@')[1] || ''; return d && !PERSONAL.has(d) && !PERSONAL.has(d.split('.').slice(-2).join('.')) ? d : ''; };
// RoarMail Live (Alex, 26 Nov: "delete and new mail at once, as Spark"): an always-on engine on Cloudflare (roarmail
// repository, live/) that keeps each account's connection open, so reading, deleting, moving and emptying no longer log
// in afresh every time. Those actions go there first; if it cannot be reached (or answers with no mail error of its
// own) the call goes to roarmail-cloud as before and Live is left alone for two minutes.
const LIVE_URL = 'https://roarmail-live.alexisdigipro.workers.dev';
const LIVE_ACTS = new Set(['counts', 'list', 'get', 'flag', 'move', 'delete', 'bulk', 'empty']);
let liveDown = 0;
async function liveOnce(body, token) {
    try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 45e3);
        const r = await fetch(LIVE_URL, { method: 'POST', signal: ctl.signal, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        clearTimeout(t);
        const j = await r.json().catch(() => null);
        if (r.ok && j)
            return j;
        // a mail error of its own (the server said no, the mail is gone): that is the answer; anything else, the old way
        if (j?.error && (r.status === 502 || r.status === 404 || r.status === 400))
            throw Object.assign(new Error(j.error === 'missing' ? 'This account is not in RoarMe yet.' : j.error), { mailError: true });
    }
    catch (e) {
        if (e.mailError)
            throw e;
    }
    return null;
}
// Live is asked twice before a call goes the old way (26 Nov: one miss, a container waking, used to send every call to
// the slow way for two minutes, which logs in afresh each time); after two misses Live is left alone for 20 s only
async function live(body) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token)
        return null;
    const j = await liveOnce(body, session.access_token);
    if (j)
        return j;
    await new Promise((ok) => setTimeout(ok, 700));
    const again = await liveOnce(body, session.access_token);
    if (again)
        return again;
    liveDown = Date.now();
    return null;
}
// every mail call noted with its time, its way (Live or the old way) and its errors, in roar_mail_probe (only the
// person's own rows; kept three days), so a slow or missing mail can be seen from its real numbers (28 Nov)
const probeBuf = [];
let probeT = 0;
function probe(body, via, t0, j, e) {
    const errs = j?.errors && Object.keys(j.errors).length ? j.errors : null;
    probeBuf.push({ action: String(body?.action || ''), via, ms: Math.round(performance.now() - t0), ok: !e, err: e ? String(e.message || e).slice(0, 300) : null,
        n: Array.isArray(j?.items) ? j.items.length : null, accounts: Array.isArray(body?.items) ? new Set(body.items.map((x) => x.account)).size : (body?.account ? 1 : null), errs });
    clearTimeout(probeT);
    probeT = setTimeout(() => { const rows = probeBuf.splice(0, 50); if (rows.length)
        supabase.from('roar_mail_probe').insert(rows).then(() => { }, () => { }); }, 4000);
}
async function cloud(body) {
    const t0 = performance.now();
    if (LIVE_ACTS.has(body?.action) && Date.now() - liveDown > 20e3) {
        let j = null;
        try {
            j = await live(body);
        }
        catch (e) {
            probe(body, 'live', t0, null, e);
            throw e;
        }
        if (j) {
            probe(body, 'live', t0, j);
            return j;
        }
    }
    const via = LIVE_ACTS.has(body?.action) ? 'cloud-fallback' : 'cloud';
    const { data, error } = await supabase.functions.invoke('roarmail-cloud', { body });
    if (error) {
        let msg = error.message;
        try {
            const j = await error.context?.json?.();
            if (j?.error)
                msg = j.error;
        }
        catch { /* as is */ }
        probe(body, via, t0, null, msg);
        throw new Error(msg);
    }
    probe(body, via, t0, data);
    return data;
}
const loadOn = () => cloud({ action: 'state' }).then((j) => { const l = (j.accounts || []).map((a) => [a.account_id, a]); lsSet('mail-on', l); return l; });
const when = (d) => {
    const t = new Date(d);
    if (Number.isNaN(t.getTime()))
        return '';
    const now = new Date();
    if (t.toDateString() === now.toDateString())
        return t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (t.toDateString() === y.toDateString())
        return 'Yesterday';
    return t.toLocaleDateString([], t.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
};
const nameOf = (p) => p ? (p.name || p.address || '') : '';
const sizeOf = (n) => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
const sameM = (a, b) => a && b && a.account === b.account && a.path === b.path && a.uid === b.uid;
const keyM = (m) => `${m.account}|${m.path}|${m.uid}`;
// Settings > ROARMAIL, kept on this phone (Alex, 24 Nov: "the settings of RoarMail in our RoarMail tab")
const PREF_KEY = 'roarme-mail-prefs';
// the desktop RoarMail's settings too (Alex, 25 Nov: "pass all of the desktop RoarMail's settings into RoarMe's"):
// markRead (On Open / After 3 s / Never), the full slide, privacy (Privacy Mode, Block Trackers, Clean Links), links in
// plain text, plain text in a fixed face, quotes in colours, Undo Send, the unread counts, account colours, the order of
// a conversation; whatever is not set here starts from RoarMail on the computer (setup.settings)
const PREF_START = { images: false, markRead: 'open', lines: 2, oldest: false, askDelete: false, askBlock: true, signature: true,
    pics: true, show: 'both', conv: false, quote: true, defAcc: '', countUnread: true, every: 3, autoJunk: true, keep: 150, allHide: [], home: null,
    swipeFull: 'trash', privacy: false, trackers: true, cleanLinks: true, detectLinks: true, plainMono: false, quoteColors: true,
    undoSend: 5, counts: true, accColours: true, threadOrder: 'newest' };
const fromDesktop = (d) => {
    if (!d)
        return {};
    const o = {};
    if (d.markRead)
        o.markRead = d.markRead;
    if (d.previewLines != null)
        o.lines = Math.min(2, Number(d.previewLines) || 0);
    if (d.remoteImages != null)
        o.images = !!d.remoteImages;
    for (const [k, v] of [['blockTrackers', 'trackers'], ['stripTracking', 'cleanLinks'], ['privacyMode', 'privacy'], ['detectLinks', 'detectLinks'],
        ['plainMono', 'plainMono'], ['quoteColors', 'quoteColors'], ['accountColours', 'accColours'], ['listAvatars', 'pics']])
        if (d[k] != null)
            o[v] = !!d[k];
    if (d.undoSendSeconds != null)
        o.undoSend = Number(d.undoSendSeconds) || 0;
    if (d.threadOrder)
        o.threadOrder = d.threadOrder;
    if (['archive', 'trash', 'seen', 'flag', 'none'].includes(d.swipeLeft))
        o.swipeFull = { seen: 'read', flag: 'star' }[d.swipeLeft] || d.swipeLeft;
    if (d.folderCounter)
        o.counts = d.folderCounter !== 'none';
    if (d.listSubject === false)
        o.show = 'from';
    return o;
};
export const mailPrefs = () => {
    let d = {};
    try {
        d = fromDesktop(JSON.parse(localStorage.getItem('roarme-c-mail-setup') || 'null')?.settings);
    }
    catch { /* none */ }
    let own = {};
    try {
        own = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    }
    catch { /* private window */ }
    const p = { ...PREF_START, ...d, ...own };
    if (p.markRead === true)
        p.markRead = 'open';
    else if (p.markRead === false)
        p.markRead = 'never';
    if (p.privacy) {
        p.images = false;
        p.trackers = true;
        p.cleanLinks = true;
    }
    return p;
};
const setMailPref = (k, v) => {
    let own = {};
    try {
        own = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    }
    catch { /* private window */ }
    try {
        localStorage.setItem(PREF_KEY, JSON.stringify({ ...own, [k]: v }));
    }
    catch { /* private window */ }
    window.dispatchEvent(new CustomEvent('roarme-mail-prefs', { detail: mailPrefs() }));
};
// Settings > General > Reset All Settings (Alex, 26 Nov): ROARMAIL's settings back to how they start; the order of the
// mailboxes and of each account's folders (home, forder) is the person's own arrangement and stays
export function resetMailPrefs() {
    let own = {};
    try {
        own = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    }
    catch { /* private window */ }
    const keep = {};
    for (const k of ['home', 'forder'])
        if (own[k] != null)
            keep[k] = own[k];
    try {
        localStorage.setItem(PREF_KEY, JSON.stringify(keep));
    }
    catch { /* private window */ }
    window.dispatchEvent(new CustomEvent('roarme-mail-prefs', { detail: mailPrefs() }));
}
function usePrefs() {
    const [p, setP] = useState(mailPrefs);
    useEffect(() => { const f = (e) => setP(e.detail); window.addEventListener('roarme-mail-prefs', f); return () => window.removeEventListener('roarme-mail-prefs', f); }, []);
    return p;
}
// a sender who is in my contacts shows with the contact's name and picture (Alex, 24 Nov): the address book first (its
// photo, or the RoarMe person it is linked to), then the names RoarMail knows
function useWho(me, people, book, setup) {
    return useMemo(() => {
        const m = new Map();
        for (const [e, n] of Object.entries(setup?.contacts || {}))
            m.set(e, { name: n, photo: '' });
        for (const e of book || keptBook(me?.id)) {
            const p = e.person && people?.[e.person];
            const photo = e.photo_url || p?.avatar_url || '';
            for (const x of e.emails || []) {
                const k = String(x.value || '').trim().toLowerCase();
                if (k)
                    m.set(k, { name: entryName(e), photo, book: true });
            }
        }
        return (a) => {
            const hit = a?.address ? m.get(String(a.address).toLowerCase()) : null;
            return { name: hit?.name || nameOf(a), photo: hit?.photo || '', book: !!hit?.book };
        };
    }, [me?.id, people, book, setup]);
}
function AccPic({ a, size = 50 }) {
    if (a.id === 'all')
        return _jsx("span", { className: "av av-init rmx-all", style: { width: size, height: size, '--ia': '#5cc0f2', '--ib': '#3aa7e8' }, children: MAIL_I.inbox });
    return _jsx(Avatar, { src: a.avatar, name: a.name, size: size });
}
// every head inside ROARMAIL is one capsule, as wide and as tall as the folder bar: back at the left, a small picture
// and the name on one line in the middle, anything else at the right (Alex, 25 Nov: "make the menus alike")
// The capsule went (Alex, 25 Nov: "this bar goes; the arrow goes left and the dots right of it"): back lives in the
// app's head at the left, before the ⋯. Each step that can go back registers here; the newest one answers the head's
// back (roarme-mail-cmd 'back'), and the head is told whether there is one (roarme-mail-canback)
const backs = [];
const tellBack = () => window.dispatchEvent(new CustomEvent('roarme-mail-canback', { detail: backs.length > 0 }));
export const mailCanBack = () => backs.length > 0;
function useMailBack(fn) {
    const ref = useRef(fn);
    ref.current = fn;
    useEffect(() => {
        const h = () => ref.current?.();
        backs.push(h);
        tellBack();
        return () => { const i = backs.lastIndexOf(h); if (i >= 0)
            backs.splice(i, 1); tellBack(); };
    }, []);
}
export const mailBackNow = () => { const h = backs[backs.length - 1]; if (h)
    h(); };
function Crumb({ onBack }) {
    useMailBack(onBack);
    return null;
}
// The head's ⋯ does what the page in sight does (Alex, 25 Nov: "on every page the dots work for that page"): the home
// edits the mailboxes, an account's folders move up or down, a folder's mails are picked several at a time, an open
// mail shows its own menu. Each page registers here; the newest answers.
const dotsStack = [];
function useMailDots(fn) {
    const ref = useRef(fn);
    ref.current = fn;
    useEffect(() => {
        const h = () => ref.current?.();
        dotsStack.push(h);
        return () => { const i = dotsStack.lastIndexOf(h); if (i >= 0)
            dotsStack.splice(i, 1); };
    }, []);
}
const mailDotsNow = () => { const h = dotsStack[dotsStack.length - 1]; if (h)
    h(); };
function Dots({ fn }) {
    useMailDots(fn);
    return null;
}
const tellEdit = (on) => window.dispatchEvent(new CustomEvent('roarme-mail-edit', { detail: !!on }));
const listCache = new Map();
// ---- kept on the phone (Alex, 24 Nov: "the mail should be on the phone, at least the latest, so it does not load every
// time"): the accounts, folders and counts in localStorage, each list's newest 60 and every mail opened (up to KEEP) in
// IndexedDB; what is kept shows at once and the cloud's answer replaces it when it comes. The newest few of a list are
// fetched ahead, quietly (seen stays as it is), so they open at once too.
const keepMax = () => Number(mailPrefs().keep) || 150;
const mailKey = (m) => `mm:${m.account}|${m.path}|${m.uid}`;
function keepMail(m, j) {
    const k = mailKey(m);
    keepKv(k, j);
    const list = (lsGet('mail-kept') || []).filter((x) => x !== k);
    list.unshift(k);
    list.slice(keepMax()).forEach((x) => dropKv(x));
    lsSet('mail-kept', list.slice(0, keepMax()), 0);
}
function keepList(ck, val) {
    listCache.set(ck, val);
    keepKv(`ml:${ck}`, { rows: (val.rows || []).slice(0, 60), more: true, page: 0 });
}
// what was just changed on this phone (read, unread, star) wins over a server answer that left before it, for three
// minutes, and every kept list and count follows at once (28 Nov: "when I read it, it does not show as read")
const LOCALF = new Map();
const LOCAL_MS = 3 * 60e3;
function withLocal(list) {
    if (!LOCALF.size || !list)
        return list;
    const t = Date.now();
    return list.map((x) => {
        const o = LOCALF.get(keyM(x));
        if (!o || t - o.at > LOCAL_MS)
            return x;
        const seen = o.seen ?? x.seen, flagged = o.flagged ?? x.flagged;
        return seen === x.seen && flagged === x.flagged ? x : { ...x, seen, flagged };
    });
}
function noteFlags(m, p) {
    if (!m || !('seen' in p || 'flagged' in p))
        return;
    const k = keyM(m), had = LOCALF.get(k);
    const wasSeen = had?.seen ?? m.seen;
    const o = { ...(had || {}), at: Date.now() };
    if ('seen' in p)
        o.seen = !!p.seen;
    if ('flagged' in p)
        o.flagged = !!p.flagged;
    LOCALF.set(k, o);
    for (const [ck, v] of listCache)
        if (v?.rows?.some((x) => sameM(x, m)))
            keepList(ck, { ...v, rows: v.rows.map((x) => (sameM(x, m) ? { ...x, ...p } : x)) });
    tell('roarme-mail-flags', { m, p });
    if ('seen' in p && !!p.seen !== !!wasSeen)
        tell('roarme-mail-delta', { account: m.account, path: m.path, d: p.seen ? -1 : 1 });
}
let ahead = Promise.resolve();
function fetchAhead(rows) {
    rows.slice(0, 8).forEach((m) => {
        ahead = ahead.then(async () => {
            if (keptKv(mailKey(m)) || await readKv(mailKey(m)))
                return;
            try {
                const j = await cloud({ action: 'get', account: m.account, path: m.path, uid: m.uid, seen: false, bg: true });
                keepMail(m, j);
            }
            catch { /* next time */ }
        });
    });
}
// counts and the newest of every Inbox fetched in the background while RoarMe is open (Alex, 24 Nov: "preload them as
// mail comes, it takes long to load"): at the start, every 3 minutes and when RoarMe comes back to the front. The lists
// are kept on the phone and their newest mails fetched ahead, so a folder and a mail open at once.
let warmAt = 0, warming = null;
const inboxItems = (setup, on) => setup.accounts.filter((a) => on.has(a.id)).map((a) => ({ account: a.id, path: setup.folders.find((f) => f.account === a.id && f.role === 'inbox')?.path || 'INBOX' }));
const tell = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
export function warmMail(force) {
    if (warming || (!force && Date.now() - warmAt < Math.max(45e3, (Number(mailPrefs().every) || 3) * 60e3 - 30e3)))
        return warming;
    warmAt = Date.now();
    warming = (async () => {
        try {
            const setup = await loadSetup();
            lsSet('mail-setup', setup);
            const st = await cloud({ action: 'state' });
            const l = (st.accounts || []).map((a) => [a.account_id, a]);
            lsSet('mail-on', l);
            const items = inboxItems(setup, new Set(l.map(([id]) => id)));
            if (!items.length)
                return;
            const c = await cloud({ action: 'counts', items });
            const counts = {};
            for (const it of items)
                counts[it.account] = c.counts?.[`${it.account}|${it.path}`]?.unseen || 0;
            lsSet('mail-counts', counts);
            tell('roarme-mail-counts', counts);
            const [j, u] = await Promise.all([cloud({ action: 'list', items, limit: 30, bg: true }), cloud({ action: 'list', items, limit: 20, unseen: true, bg: true })]);
            const hide = mailPrefs().allHide || [], junkOn = mailPrefs().autoJunk;
            const all = withLocal((j.items || []).filter((m) => !(junkOn && isBlocked(m.from, setup))));
            const bad = new Set(Object.keys(j.errors || {}));
            for (const it of items)
                if (!bad.has(it.account))
                    keepList(`${it.account}|${it.path}`, { rows: all.filter((m) => m.account === it.account) });
            const keptAll = (listCache.get('all|inbox')?.rows || []).filter((m) => bad.has(m.account));
            keepList('all|inbox', { rows: [...all, ...keptAll].filter((m) => !hide.includes(m.account)).sort((a, b) => String(b.date).localeCompare(String(a.date))) });
            const un = (u.items || []).filter((m) => !hide.includes(m.account) && !(junkOn && isBlocked(m.from, setup))).slice(0, 60);
            keepKv('mu', un);
            tell('roarme-mail-unread', un);
            fetchAhead(un.length ? un : all);
            // the other folders too (Alex, 26 Nov: "still slow, above all Junk, Deleted"): each account's Junk, Trash, Sent,
            // Drafts and Archive, read quietly and kept on the phone, so they open at once as the Inboxes do
            const others = setup.folders.filter((f) => l.some(([id]) => id === f.account) && ['spam', 'trash', 'sent', 'drafts', 'archive'].includes(f.role)).map((f) => ({ account: f.account, path: f.path, role: f.role }));
            if (others.length) {
                const o = await cloud({ action: 'list', items: others.map(({ account, path }) => ({ account, path })), limit: 30, bg: true });
                const rows = o.items || [];
                for (const it of others)
                    keepList(`${it.account}|${it.path}`, { rows: rows.filter((m) => m.account === it.account && m.path === it.path) });
                for (const role of ['spam', 'trash', 'sent', 'drafts', 'archive']) {
                    const mine = others.filter((it) => it.role === role);
                    if (mine.length)
                        keepList(`all|${role}`, { rows: rows.filter((m) => mine.some((it) => it.account === m.account && it.path === m.path) && !hide.includes(m.account)) });
                }
            }
        }
        catch { /* next time */ }
        finally {
            warming = null;
        }
    })();
    return warming;
}
const sumOf = (c) => Object.values(c || {}).reduce((a, n) => a + (n || 0), 0);
/** every account's unread mail, for the app's own Unread (Alex, 24 Nov: "the Unread up at the left shows them all, chats and mails") */
// only accounts this RoarMe account really has in RoarMe count (Alex, 26 Nov: "4 mail and not even an account": counts
// kept from another account, or from an account since removed, are left out)
const sumShown = (c) => {
    const hide = mailPrefs().allHide || [];
    const have = new Set((lsGet('mail-on') || []).filter(([, a]) => !a || a.status === 'ok' || a.status == null).map(([k]) => k));
    return sumOf(Object.fromEntries(Object.entries(c || {}).filter(([k]) => have.has(k) && !hide.includes(k))));
};
export function useMailUnread(on) {
    const prefs = usePrefs();
    const [n, setN] = useState(() => sumShown(lsGet('mail-counts')));
    useEffect(() => { setN(sumShown(lsGet('mail-counts'))); }, [prefs.allHide]);
    useEffect(() => {
        if (!on)
            return;
        const f = (e) => setN(sumShown(e.detail));
        const v = () => { if (document.visibilityState === 'visible')
            warmMail(); };
        window.addEventListener('roarme-mail-counts', f);
        document.addEventListener('visibilitychange', v);
        const t = setInterval(v, (Number(prefs.every) || 3) * 60e3);
        warmMail();
        ensureWatch().catch(() => { });
        return () => { window.removeEventListener('roarme-mail-counts', f); document.removeEventListener('visibilitychange', v); clearInterval(t); };
    }, [on, prefs.every]);
    return on && prefs.countUnread ? n : 0;
}
// a mail tapped in Unread opens in the ROARMAIL folder, at its own Inbox
let pendingOpen = null;
export const openMailFromUnread = (m) => { pendingOpen = m; tell('roarme-mail-open', m); };
// a slide right goes one step back, a slide left one step on (Alex, 24 Nov: "swipe right and left in all the mail"); the
// page follows the finger a little and springs back if let go early; fields, the mail's own frame and files are left alone
function useSlide(onRight, onLeft) {
    const g = useRef(null);
    const el = useRef(null);
    const put = (x, ease) => { const n = el.current; if (!n)
        return; n.style.transition = ease ? 'transform .26s cubic-bezier(.22,1,.36,1)' : 'none'; n.style.transform = x ? `translate3d(${x}px,0,0)` : ''; };
    const finish = (gr) => {
        const s = gr.current;
        gr.current = null;
        put(0, true);
        if (!s || s.lock !== 'x')
            return;
        const fast = Math.abs(s.dx || 0) > 24 && Date.now() - s.t < 300;
        if (!(Math.abs(s.dx || 0) > 50 || fast))
            return;
        if (s.dx > 0 && onRight)
            onRight();
        else if (s.dx < 0 && onLeft)
            onLeft();
    };
    return {
        ref: el,
        onTouchStart: (e) => { put(0); if (e.touches.length !== 1 || e.target.closest('input, textarea, .rmx-files')) {
            g.current = null;
            return;
        } g.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: '', t: Date.now() }; },
        onTouchMove: (e) => {
            const s = g.current;
            if (!s)
                return;
            const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
            if (!s.lock) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8)
                    return;
                s.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
            }
            if (s.lock !== 'x')
                return;
            const can = dx > 0 ? onRight : onLeft;
            s.dx = dx;
            put(can ? dx * 0.55 : dx * 0.12);
        },
        onTouchEnd: () => finish(g),
        // the iPhone cancels a touch once it decides the page is being scrolled: the page goes back to its place, never left
        // shifted (Alex, 24 Nov); a slide already well on its way still counts (Alex, 25 Nov: "swipe back does not work")
        onTouchCancel: () => finish(g),
    };
}
// Edit Mailboxes: a tick shows or hides a row on the home, the grip at the right moves it up or down
function HomeEdit({ order, rowOf, isShown, onToggle, onOrder }) {
    const [list, setList] = useState(order);
    const [held, setHeld] = useState('');
    useEffect(() => { if (!held)
        setList(order); }, [order.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
    const box = useRef(null), g = useRef(null);
    const down = (e, k) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const row = e.currentTarget.closest('.rmx-he-row');
        g.current = { k, y: e.clientY, h: row?.offsetHeight || 52 };
        setHeld(k);
    };
    const move = (e) => {
        const s0 = g.current;
        if (!s0)
            return;
        const dy = e.clientY - s0.y;
        if (Math.abs(dy) < s0.h * 0.6)
            return;
        setList((l) => {
            const i = l.indexOf(s0.k), j = i + (dy > 0 ? 1 : -1);
            if (j < 0 || j >= l.length)
                return l;
            const n = [...l];
            [n[i], n[j]] = [n[j], n[i]];
            return n;
        });
        s0.y += dy > 0 ? s0.h : -s0.h;
        haptic(6);
    };
    const up = () => { if (!g.current)
        return; g.current = null; setHeld(''); onOrder(list); };
    return (_jsx("div", { ref: box, className: "rmx-he", onPointerMove: move, onPointerUp: up, onPointerCancel: up, children: list.map(rowOf).filter(Boolean).map((r) => {
            const shown = isShown(r.k);
            return (_jsxs("div", { className: `rmx-he-row${held === r.k ? ' held' : ''}`, children: [onToggle && _jsx("button", { type: "button", className: `rmx-check${shown ? ' on' : ''}`, onClick: () => onToggle(r.k), "aria-label": shown ? `Hide ${r.name}` : `Show ${r.name}`, children: shown && MAIL_I.tick }), r.a ? _jsx(AccPic, { a: r.a, size: 34 }) : _jsx("span", { className: "av rmx-smart sm", children: r.icon }), _jsx("span", { className: "rmx-he-name", children: r.name }), _jsx("span", { className: "rmx-he-grip", onPointerDown: (e) => down(e, r.k), "aria-label": `Move ${r.name}`, role: "button", tabIndex: 0, children: MAIL_I.grip })] }, r.k));
        }) }));
}
// a tap on Mail in the bar at the foot always opens the mail's home (Alex, 26 Nov: "when I tap Mail, always to the
// mail's start"); a pull to refresh still comes back to the same step
let homeNext = false;
export const mailHomeNext = () => { homeNext = true; window.dispatchEvent(new CustomEvent('roarme-mail-cmd', { detail: { what: 'home' } })); };
export function MailView({ me, people, book }) {
    const mprefs = usePrefs();
    const [setup, setSetup] = useState(() => lsGet('mail-setup')); // null loading · { accounts, folders } · { error }
    const [on, setOn] = useState(() => { const l = lsGet('mail-on'); return l ? new Map(l) : null; }); // the accounts RoarMe can read
    const [counts, setCounts] = useState(() => lsGet('mail-counts') || {}); // account id -> unread in its Inbox
    // a mail tapped in the app's Unread opens here, over its account's Inbox
    const [step, setStep] = useState(() => {
        const m = pendingOpen;
        pendingOpen = null;
        const home = homeNext;
        homeNext = false;
        return m ? { s: 'list', acc: m.account, role: 'inbox', path: m.path, name: 'Inbox', open: m } : home ? { s: 'accs' } : stayGet('mail', { s: 'accs' });
    });
    // a pull to refresh comes back to the same step (an open mail comes back as its folder's list)
    useEffect(() => { const { open: _o, from: _f, ...rest } = step; staySet('mail', rest.s === 'folders' || rest.s === 'list' ? rest : { s: 'accs' }); }, [step]); // accs · folders { acc } · list { acc, role|path, name } · read
    useEffect(() => { const f = (e) => { pendingOpen = null; const m = e.detail; setStep({ s: 'list', acc: m.account, role: 'inbox', path: m.path, name: 'Inbox', open: m }); }; window.addEventListener('roarme-mail-open', f); return () => window.removeEventListener('roarme-mail-open', f); }, []);
    const [fwd, setFwd] = useState(null); // the step a slide right left, so a slide left can go on to it again
    const [editHome, setEditHome] = useState(false);
    const [foldEdit, setFoldEdit] = useState(false); // an account's folders moved up or down, from the head's ⋯
    useEffect(() => { tellEdit(editHome || foldEdit); }, [editHome, foldEdit]);
    useEffect(() => { if (step.s !== 'accs')
        setEditHome(false); if (step.s !== 'folders')
        setFoldEdit(false); }, [step.s, step.acc]);
    const [compose, setCompose] = useState(null); // { mode: 'new' | 'reply' | 'replyAll' | 'forward', m?, account? }
    const back = (to) => { setFwd(step); setStep(to); };
    // inside ROARMAIL the bar at the foot is Contacts · New Mail · Settings (Alex, 25 Nov); its buttons speak through
    // roarme-mail-cmd, and the step is told back so Contacts can be lit
    const stepRef = useRef(step);
    stepRef.current = step;
    // Undo Send, or a send that failed: the window comes back as it was
    useEffect(() => { const f = (e) => e.detail && setCompose(e.detail); window.addEventListener('roarme-mail-reopen', f); return () => window.removeEventListener('roarme-mail-reopen', f); }, []);
    useEffect(() => {
        const f = (e) => {
            const what = e.detail?.what, st = stepRef.current;
            if (what === 'new')
                setCompose({ mode: 'new', account: st.acc && st.acc !== 'all' ? st.acc : '' });
            else if (what === 'home') {
                homeNext = false;
                setFwd(null);
                setStep({ s: 'accs' });
            }
            // one step up when no page has said how (the head's back and the slide right, Alex, 26 Nov: "the back arrow went,
            // and a slide right took me to Messages"): a list goes to its account's folders, folders to the home
            else if (what === 'up') {
                if (st.s === 'list')
                    setStep(singleRef.current && st.acc === singleRef.current ? { s: 'folders', acc: st.acc } : { s: 'folders', acc: st.acc || 'all' });
                else if (st.s !== 'accs' && !(st.s === 'folders' && singleRef.current))
                    setStep({ s: 'accs' });
            }
            else if (what === 'edit')
                mailDotsNow();
            else if (what === 'search') {
                // on a list its own search; elsewhere the Inbox of the account in sight (All Inboxes from the home) with its search open
                if (st.s === 'list')
                    window.dispatchEvent(new CustomEvent('roarme-mail-search'));
                else {
                    const a = st.s === 'folders' ? st.acc : singleRef.current || 'all';
                    setFwd(null);
                    setStep({ s: 'list', acc: a, role: 'inbox', path: a === 'all' ? undefined : inboxRef.current(a), name: 'Inbox', preset: 'search' });
                }
            }
            else if (what === 'contacts') {
                if (st.s !== 'contacts') {
                    setFwd(null);
                    setStep({ s: 'contacts', from: st });
                }
            }
        };
        window.addEventListener('roarme-mail-cmd', f);
        return () => window.removeEventListener('roarme-mail-cmd', f);
    }, []);
    // the head is told the step; one account's folders are its home, so they count as the home
    useEffect(() => { window.dispatchEvent(new CustomEvent('roarme-mail-step', { detail: step.s === 'folders' && singleRef.current === step.acc && step.acc ? 'accs' : step.s })); }, [step.s, step.acc, setup]);
    // the list that holds ROARMAIL never stands sideways (Alex, 25 Nov, iPhone: "they still spill over"): WebKit lets a
    // finger pan a box whose overflow is auto by a few pixels; any sideways scroll there or in its holders goes back to 0
    useEffect(() => {
        const host = document.querySelector('.side .rooms-pager');
        if (!host)
            return undefined;
        const boxes = [host, host.querySelector('.rooms-track'), ...host.querySelectorAll('.rooms')].filter(Boolean);
        const fix = (e) => { const b = e.currentTarget; if (b.scrollLeft)
            b.scrollLeft = 0; };
        boxes.forEach((b) => { b.scrollLeft = 0; b.addEventListener('scroll', fix, { passive: true }); });
        return () => boxes.forEach((b) => b.removeEventListener('scroll', fix));
    }, [step.s]);
    useEffect(() => () => { window.dispatchEvent(new CustomEvent('roarme-mail-step', { detail: '' })); window.dispatchEvent(new CustomEvent('roarme-mail-edit', { detail: false })); }, []);
    // one account: its folders are ROARMAIL's home, so a slide goes to the next screen of the bar at the foot (Messages, Settings)
    const oneSlide = useSlide(() => tell('roarme-stop', -1), () => tell('roarme-stop', 1));
    const foldSlide = useSlide(() => back({ s: 'accs' }), fwd && fwd.s === 'list' && fwd.acc === step.acc ? () => setStep(fwd) : null);
    const who = useWho(me, people, book, setup);
    useEffect(() => {
        let gone = false;
        loadSetup().then((x) => { if (!gone)
            setSetup(x); lsSet('mail-setup', x); }, (e) => { if (!gone)
            setSetup((had) => had?.accounts ? had : { error: e.message || 'Could not read RoarMail' }); });
        loadOn().then((l) => { if (!gone)
            setOn(new Map(l)); }, () => { if (!gone)
            setOn((had) => had || new Map()); });
        const f = (e) => setCounts(e.detail || {});
        const g = (e) => { if (e.detail)
            setSetup(e.detail); };
        window.addEventListener('roarme-mail-counts', f);
        window.addEventListener('roarme-mail-setup', g);
        return () => { gone = true; window.removeEventListener('roarme-mail-counts', f); window.removeEventListener('roarme-mail-setup', g); };
    }, []);
    // after Add Account: the accounts and which are in RoarMe, read again
    const reload = async () => {
        const [x, l] = await Promise.all([loadSetup().catch(() => null), loadOn().catch(() => null)]);
        if (x) {
            setSetup(x);
            lsSet('mail-setup', x);
            tell('roarme-mail-setup', x);
        }
        if (l)
            setOn(new Map(l));
        warmMail(true);
    };
    const accounts = setup?.accounts || [];
    // one account: RoarMail opens straight on its folders, Inbox, Drafts, Sent… (Alex, 25 Nov); no step back to a home of one
    const single = accounts.length === 1 ? accounts[0].id : '';
    useEffect(() => { if (single && step.s === 'accs')
        setStep({ s: 'folders', acc: single }); }, [single, step.s]); // eslint-disable-line react-hooks/exhaustive-deps
    const inboxOf = (id) => setup?.folders.find((f) => f.account === id && f.role === 'inbox')?.path || 'INBOX';
    const singleRef = useRef(''), inboxRef = useRef(inboxOf);
    singleRef.current = single;
    inboxRef.current = inboxOf;
    // unread in each Inbox, once the accounts in RoarMe are known
    useEffect(() => {
        if (!setup?.accounts || !on || !on.size)
            return;
        const items = setup.accounts.filter((a) => on.has(a.id)).map((a) => ({ account: a.id, path: inboxOf(a.id) }));
        if (!items.length)
            return;
        cloud({ action: 'counts', items }).then((j) => {
            const c = {};
            for (const it of items)
                c[it.account] = j.counts?.[`${it.account}|${it.path}`]?.unseen || 0;
            setCounts(c);
            lsSet('mail-counts', c);
            tell('roarme-mail-counts', c);
        }, () => { });
    }, [setup, on]);
    // unread in every folder of the account opened (Alex, 24 Nov: "the numbers of the unread on the folders"); for All
    // Inboxes every account's folder of each kind. Asked 30 at a time, kept for the visit.
    const [fcounts, setFcounts] = useState(() => lsGet('mail-fcounts') || {});
    const fcountsRef = useRef(fcounts), countsRef = useRef(counts);
    fcountsRef.current = fcounts;
    countsRef.current = counts;
    useEffect(() => {
        if ((step.s !== 'folders' && step.s !== 'accs') || !setup?.folders || !on || !on.size)
            return;
        // the home asks every account's Inbox, Drafts, Sent, Junk, Trash and Archive, so each row shows what its next page shows
        const items = setup.folders.filter((f) => on.has(f.account) && (step.s === 'accs' || step.acc === 'all' ? ROLES.some(([r]) => r === f.role) : f.account === step.acc))
            .map((f) => ({ account: f.account, path: f.path }));
        if (!items.length)
            return;
        let gone = false;
        for (let i = 0; i < items.length; i += 30) {
            cloud({ action: 'counts', items: items.slice(i, i + 30) }).then((j) => { if (!gone)
                setFcounts((c) => { const n = { ...c, ...Object.fromEntries(Object.entries(j.counts || {}).map(([k, v]) => [k, v.unseen || 0])) }; lsSet('mail-fcounts', n); return n; }); }, () => { });
        }
        return () => { gone = true; };
    }, [step.s, step.acc, setup, on]);
    // a mail read or made unread here moves the counts at once, not at the next ask of the server (28 Nov)
    useEffect(() => {
        const f = (e) => {
            const { account, path, d } = e.detail || {};
            if (!account)
                return;
            const fc = fcountsRef.current || {}, k = `${account}|${path}`;
            if (k in fc) {
                const n = { ...fc, [k]: Math.max(0, (fc[k] || 0) + d) };
                fcountsRef.current = n;
                setFcounts(n);
                lsSet('mail-fcounts', n);
            }
            const c = countsRef.current || {};
            if (path === inboxRef.current(account) && account in c) {
                const n = { ...c, [account]: Math.max(0, (c[account] || 0) + d) };
                countsRef.current = n;
                lsSet('mail-counts', n);
                tell('roarme-mail-counts', n);
            }
        };
        window.addEventListener('roarme-mail-delta', f);
        return () => window.removeEventListener('roarme-mail-delta', f);
    }, []);
    if (setup === null)
        return _jsxs("div", { className: "rmx-wait", children: [_jsx("span", { className: "rmx-wait-ico", children: MAIL_I.mail }), _jsx("p", { children: "Looking for your RoarMail accounts\u2026" })] });
    const addPage = step.s === 'add' && _jsx(AddAccount, { setup: setup?.accounts ? setup : null, on: on, onBack: () => setStep(step.from || { s: 'accs' }), onDone: reload });
    if (addPage)
        return addPage;
    if (setup.error || !accounts.length) {
        return (_jsxs("div", { className: "rmx-wait", children: [_jsx("span", { className: "rmx-wait-ico", children: MAIL_I.mail }), _jsx("p", { children: "No mail accounts yet." }), _jsx("small", { children: "Add Gmail, iCloud, Outlook or any mail here, or bring the ones you set up in RoarMail on your computer." }), _jsx("button", { type: "button", className: "rma-go rma-first", onClick: () => setStep({ s: 'add' }), children: "Add Account" })] }));
    }
    const all = { id: 'all', name: 'All Inboxes', email: `${accounts.length} accounts` };
    const accOf = (id) => id === 'all' ? all : accounts.find((a) => a.id === id);
    // a row on the home shows the unread its next page shows (Alex, 26 Nov: "inside it shows unread, outside nothing"):
    // an account, every folder of it that has a count; All Inboxes, the folders of every kind across the accounts (not the
    // accounts kept out of it); the Inbox's own count until the folders have been asked
    const accUnread = (id) => {
        const ks = Object.keys(fcounts).filter((k) => k.startsWith(`${id}|`));
        return ks.length ? ks.reduce((n, k) => n + (fcounts[k] || 0), 0) : counts[id] || 0;
    };
    const total = (setup?.folders || []).some((f) => fcounts[`${f.account}|${f.path}`] != null)
        ? (setup.folders || []).filter((f) => ROLES.some(([r]) => r === f.role) && !(mprefs.allHide || []).includes(f.account)).reduce((n, f) => n + (fcounts[`${f.account}|${f.path}`] || 0), 0)
        : Object.entries(counts).reduce((x, [id, n]) => x + ((mprefs.allHide || []).includes(id) ? 0 : n), 0); // All Inboxes leaves out the accounts kept out of it
    // New Mail: a round button of the accent at the foot of every step but the open mail (Alex, 24 Nov: "I found nowhere to write a new mail")
    // New Mail is the bar at the foot's middle button inside ROARMAIL (Alex, 25 Nov: the round pencil "totally off")
    const newBtn = null;
    const composer = _jsxs(_Fragment, { children: [compose && _jsx(Compose, { init: compose, accounts: accounts, on: on, setup: setup, who: who, abook: book || keptBook(me?.id), onClose: () => setCompose(null) }, compose.draft ? 'again' : 'c'), _jsx(UndoBar, {})] });
    if (step.s === 'contacts') {
        return _jsxs(_Fragment, { children: [_jsx(MailContacts, { who: who, setup: setup, me: me, people: people, book: book, onBack: () => setStep(step.from && step.from.s !== 'contacts' ? step.from : { s: 'accs' }), onWrite: (to) => setCompose({ mode: 'new', to, account: '' }) }), composer] });
    }
    if (step.s === 'accs') {
        // the home's rows in the order kept (Alex, 25 Nov: "on the home page this must be possible", Apple Mail's Edit):
        // ids 'all', 'acc:<id>' and the SMART ones; what is not in the order yet goes after, shown by default for All
        // Inboxes and the accounts, hidden for the smart ones
        const ids = ['all', ...accounts.map((a) => `acc:${a.id}`), ...SMART.map(([k]) => k)];
        const kept = mprefs.home || { order: [], hide: [] };
        const order = [...kept.order.filter((k) => ids.includes(k)), ...ids.filter((k) => !kept.order.includes(k))];
        const isShown = (k) => (kept.order.includes(k) ? !kept.hide.includes(k) : !SMART.some(([x]) => x === k));
        const rowOf = (k) => {
            if (k === 'all')
                return { k, a: all, name: all.name, sub: all.email, n: total, go: () => setStep({ s: 'folders', acc: 'all' }) };
            if (k.startsWith('acc:')) {
                const a = accounts.find((x) => `acc:${x.id}` === k);
                if (!a)
                    return null;
                const off = on && !on.has(a.id);
                return { k, a, name: a.name, sub: off ? `${a.email} · not in RoarMe yet` : a.email, n: accUnread(a.id), go: () => { if (fwd?.acc !== a.id)
                        setFwd(null); setStep({ s: 'folders', acc: a.id }); } };
            }
            const sm = SMART.find(([x]) => x === k);
            if (!sm)
                return null;
            return { k, icon: MAIL_I[sm[2]], name: sm[1], sub: sm[3].preset ? 'Across your inboxes' : 'Every account', n: 0, go: () => setStep({ s: 'list', acc: 'all', name: sm[1], ...sm[3] }) };
        };
        const hidden = order.filter((k) => !isShown(k));
        const save = (o, hide) => setMailPref('home', { order: o, hide });
        const toggle = (k) => save(order, isShown(k) ? [...hidden, k] : hidden.filter((x) => x !== k));
        return (_jsxs("div", { className: "rmx rmx-accl", children: [_jsx(Dots, { fn: () => setEditHome((v) => !v) }), editHome ? _jsx(HomeEdit, { order: order, rowOf: rowOf, isShown: isShown, onToggle: toggle, onOrder: (o) => save(o, hidden) })
                    : order.filter(isShown).map(rowOf).filter(Boolean).map((r) => (_jsxs("button", { type: "button", className: "room rmx-accrow", onClick: r.go, children: [r.a ? _jsx(AccPic, { a: r.a }) : _jsx("span", { className: "av rmx-smart", children: r.icon }), _jsxs("span", { className: "room-main", children: [_jsx("span", { className: "room-top", children: _jsx("strong", { children: r.name }) }), _jsxs("span", { className: "room-bottom", children: [_jsx("span", { className: "room-prev", children: r.sub }), mprefs.counts && r.n > 0 && _jsx("span", { className: "badge", children: r.n })] })] }), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, r.k))), !editHome && _jsx(AddAccountRow, { onClick: () => setStep({ s: 'add', from: { s: 'accs' } }) }), newBtn, composer] }));
    }
    const acc = accOf(step.acc) || all;
    if (step.s === 'folders') {
        const mine = acc.id === 'all' ? [] : setup.folders.filter((f) => f.account === acc.id);
        const roleRows = ROLES.map(([role, label]) => {
            if (acc.id === 'all')
                return { key: role, role, name: `All ${label === 'Inbox' ? 'Inboxes' : label}`, icon: ROLE_I[role] };
            const f = mine.find((x) => x.role === role);
            return f ? { key: f.path, path: f.path, role, name: label, icon: ROLE_I[role] } : null;
        }).filter(Boolean);
        const own = mine.filter((f) => !f.role || !ROLES.some(([r]) => r === f.role)).filter((f) => f.role !== 'flagged')
            .sort((a, b) => a.path.localeCompare(b.path));
        const off = acc.id !== 'all' && on && !on.has(acc.id);
        // a folder's unread: its own count, or for All Inboxes the sum over the accounts' folders of that kind
        const unreadOf = (r) => r.path ? fcounts[`${acc.id}|${r.path}`] || 0
            : setup.folders.filter((f) => f.role === r.role).reduce((n, f) => n + (fcounts[`${f.account}|${f.path}`] || 0), 0);
        const open = (r) => { setFwd(null); setStep({ s: 'list', acc: acc.id, role: r.role, path: r.path, name: r.name }); };
        // the folders in the order kept for this account (prefs forder: { [account]: [keys] }); the head's ⋯ moves them
        const keyOf = (r) => r.key || r.path;
        const rowsAll = [...roleRows, ...own.map((f) => ({ key: f.path, path: f.path, name: f.name, icon: 'folder', own: true }))];
        const kept = (mprefs.forder || {})[acc.id] || [];
        const ordered = [...kept.map((k) => rowsAll.find((r) => keyOf(r) === k)).filter(Boolean), ...rowsAll.filter((r) => !kept.includes(keyOf(r)))];
        const saveOrder = (o) => setMailPref('forder', { ...(mprefs.forder || {}), [acc.id]: o });
        if (foldEdit) {
            return (_jsxs("div", { className: "rmx rmx-fl", children: [!single && _jsx(Crumb, { onBack: () => back({ s: 'accs' }) }), _jsx(Dots, { fn: () => setFoldEdit(false) }), _jsx(HomeEdit, { order: ordered.map(keyOf), isShown: () => true, onToggle: null, onOrder: saveOrder, rowOf: (k) => { const r = rowsAll.find((x) => keyOf(x) === k); return r && { k, icon: MAIL_I[r.icon], name: r.name }; } }), composer] }));
        }
        const bump = (r) => (mprefs.counts && unreadOf(r) > 0 && _jsx("span", { className: "badge", children: unreadOf(r) }));
        return (_jsxs("div", { className: "rmx rmx-fl", ...(single ? oneSlide : foldSlide), children: [!single && _jsx(Crumb, { title: acc.name, pic: _jsx(AccPic, { a: acc, size: 26 }), onBack: () => back({ s: 'accs' }) }), _jsx(Dots, { fn: () => setFoldEdit(true) }), _jsx(MailCap, { acc: acc }), off && _jsx("p", { className: "rmx-note", children: "To read this account here, open RoarMail on your computer: Settings \u203A Roar Account \u203A My mail in RoarMe \u203A Send to RoarMe." }), _jsx("div", { className: "rmx-box", children: ordered.filter((r) => !r.own).map((r) => (_jsxs("button", { type: "button", className: "rmx-fr", onClick: () => open(r), children: [MAIL_I[r.icon], _jsx("span", { children: r.name }), bump(r), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, r.key))) }), own.length > 0 && _jsxs(_Fragment, { children: [_jsx("div", { className: "rmx-ft", children: "Folders" }), _jsx("div", { className: "rmx-box", children: ordered.filter((r) => r.own).map((f) => (_jsxs("button", { type: "button", className: "rmx-fr", onClick: () => open({ path: f.path, name: f.name }), children: [MAIL_I.folder, _jsx("span", { children: f.name }), bump(f), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, f.path))) })] }), single && _jsx("div", { className: "rmx-box rma-addbox", children: _jsx(AddAccountRow, { onClick: () => setStep({ s: 'add', from: { s: 'folders', acc: acc.id } }) }) }), newBtn, composer] }));
    }
    // which folders of which accounts this list reads: one folder, or for All Inboxes every account's folder of that role
    const targets = acc.id === 'all'
        ? accounts.filter((a) => on?.has(a.id) && !(mprefs.allHide || []).includes(a.id)).map((a) => ({ account: a.id, path: setup.folders.find((f) => f.account === a.id && f.role === step.role)?.path })).filter((x) => x.path)
        : [{ account: acc.id, path: step.path }];
    return _jsxs(_Fragment, { children: [_jsx(MailList, { acc: acc, step: step, targets: targets, accounts: accounts, folders: setup.folders, who: who, setup: setup, offline: acc.id !== 'all' && on && !on.has(acc.id), onBack: () => back({ s: 'folders', acc: step.acc }), onCompose: setCompose, newBtn: newBtn }, `${step.acc}|${step.path || step.role}`), composer] });
}
// ---- one mail in a list: a slide from the screen's right edge brings out its buttons and they stay out (Alex, 24 Nov:
// "as in the chats: it must catch from the edge of the screen, and stay, not jump away"), a long press its menu --------
const EDGE = 72, ACTS_W = 5 * 64;
let openRow = null; // the row whose buttons are out: a touch on any other row puts them away first
const MailRow = memo(function MailRow({ m, who, bar, onOpen, onAct, onMenu, count, picking, selOn, checked }) {
    const [x, setX] = useState(0);
    const [drag, setDrag] = useState(false);
    const g = useRef(null), lp = useRef(0), skip = useRef(0), self = useRef(null), row = useRef(null);
    self.current = () => setX(0);
    useEffect(() => () => { clearTimeout(lp.current); if (openRow === self)
        openRow = null; }, []);
    const settle = (open) => { if (open && !x)
        haptic(8); setDrag(false); setX(open ? -ACTS_W : 0); if (open)
        openRow = self;
    else if (openRow === self)
        openRow = null; skip.current = Date.now(); };
    const h = {
        onTouchStart: (e) => {
            if (e.touches.length !== 1 || selOn)
                return; // while picking several, no slide and no long press
            // a finger on one of the buttons the slide brought out is that button's tap: the row must not close under it first
            // (Alex, 26 Nov: "none of these work"; the row slid back over the button before its click came)
            if (e.target.closest?.('.rmx-swacts')) {
                g.current = null;
                e.stopPropagation();
                return;
            }
            const t = e.touches[0];
            if (openRow && openRow !== self) {
                openRow.current();
                openRow = null;
                skip.current = Date.now();
                g.current = null;
                e.stopPropagation();
                return;
            }
            const ours = t.clientX > window.innerWidth - EDGE || x !== 0;
            g.current = { x: t.clientX, y: t.clientY, base: x, nx: x, ours, lock: '', moved: false };
            if (ours)
                e.stopPropagation(); // the page's own slide (back, on) leaves this touch to the row
            clearTimeout(lp.current);
            lp.current = setTimeout(() => {
                const s = g.current;
                if (!s || s.moved)
                    return;
                g.current = null;
                skip.current = Date.now();
                haptic(12);
                if (x)
                    settle(false);
                onMenu(row.current?.getBoundingClientRect());
            }, 460);
        },
        onTouchMove: (e) => {
            const s = g.current;
            if (!s)
                return;
            const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
            if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
                s.moved = true;
                clearTimeout(lp.current);
            }
            if (!s.ours)
                return;
            if (!s.lock) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8)
                    return;
                s.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
                if (s.lock === 'x')
                    setDrag(true);
            }
            if (s.lock !== 'x')
                return;
            e.stopPropagation();
            const full = s.full ?? (s.full = mailPrefs().swipeFull);
            s.nx = Math.max(full && full !== 'none' ? -window.innerWidth : -ACTS_W - 36, Math.min(0, s.base + dx));
            setX(s.nx);
        },
        onTouchEnd: (e) => {
            clearTimeout(lp.current);
            if (e.target.closest?.('.rmx-swacts')) {
                e.stopPropagation();
                return;
            }
            const s = g.current;
            g.current = null;
            if (!s || !s.ours)
                return;
            e.stopPropagation();
            if (s.lock !== 'x') {
                if (s.base && !s.moved)
                    settle(false);
                return;
            } // a tap on an open row puts its buttons away
            // the full slide (the desktop's swipe action): past 62% of the screen it does its action at once
            if (s.full && s.full !== 'none' && s.nx < -window.innerWidth * 0.62) {
                haptic(14);
                settle(false);
                onAct(s.full);
                return;
            }
            settle(s.nx < (s.base ? -ACTS_W * 0.7 : -ACTS_W * 0.28));
        },
        onTouchCancel: () => { clearTimeout(lp.current); const s = g.current; g.current = null; if (s?.ours)
            settle(s.lock === 'x' ? s.nx < -ACTS_W / 2 : !!s.base); },
    };
    const tap = (k) => { settle(false); onAct(k); };
    const w = who(m.from);
    return (_jsxs("div", { className: `rmx-sw${x ? ' open' : ''}${drag ? ' drag' : ''}`, style: { '--sx': `${x}px` }, ...h, children: [_jsxs("div", { className: "rmx-swacts", children: [_jsxs("button", { type: "button", className: "rsa-read", onClick: () => tap('read'), tabIndex: x ? 0 : -1, children: [_jsx("i", { children: m.seen ? MAIL_I.markUnread : MAIL_I.read }), _jsx("span", { children: m.seen ? 'Unread' : 'Read' })] }), _jsxs("button", { type: "button", className: "rsa-star", onClick: () => tap('star'), tabIndex: x ? 0 : -1, children: [_jsx("i", { children: m.flagged ? MAIL_I.starF : MAIL_I.star }), _jsx("span", { children: m.flagged ? 'Unstar' : 'Star' })] }), _jsxs("button", { type: "button", className: "rsa-move", onClick: () => tap('move'), tabIndex: x ? 0 : -1, children: [_jsx("i", { children: MAIL_I.move }), _jsx("span", { children: "Move" })] }), _jsxs("button", { type: "button", className: "rsa-block", onClick: () => tap('block'), tabIndex: x ? 0 : -1, children: [_jsx("i", { children: MAIL_I.block }), _jsx("span", { children: "Block" })] }), _jsxs("button", { type: "button", className: "rsa-trash", onClick: () => tap('trash'), tabIndex: x ? 0 : -1, children: [_jsx("i", { children: MAIL_I.trash }), _jsx("span", { children: "Trash" })] })] }), _jsx("div", { className: "rmx-slide", children: _jsxs("button", { ref: row, type: "button", className: `room rmx-row${m.seen ? '' : ' rmx-un'}${picking ? ' rmx-pickme' : ''}${selOn ? ' rmx-selrow' : ''}${checked ? ' rmx-checked' : ''}`, onContextMenu: (e) => { e.preventDefault(); if (!selOn)
                        onMenu(row.current?.getBoundingClientRect()); }, onClick: () => { if (Date.now() - skip.current < 450)
                        return; if (x) {
                        settle(false);
                        return;
                    } onOpen(); }, children: [selOn && _jsx("i", { className: "rmx-check", "aria-hidden": "true", children: checked && MAIL_I.tick }), _jsx(Avatar, { src: w.photo, name: w.name || '?', size: 50 }), _jsxs("span", { className: "room-main", children: [_jsxs("span", { className: "room-top", children: [_jsx("strong", { children: w.name || '(no sender)' }), count > 1 && _jsx("em", { className: "rmx-cnt", children: count }), _jsxs("small", { children: [!m.seen && _jsx("i", { className: "rmx-udot" }), m.files > 0 && _jsx("i", { className: "rmx-mi", children: MAIL_I.clip }), m.flagged && _jsx("i", { className: "rmx-mi rmx-star", children: MAIL_I.starF }), when(m.date)] })] }), _jsx("span", { className: "rmx-sub", children: m.subject || '(no subject)' }), _jsxs("span", { className: "room-bottom", children: [_jsx("span", { className: "room-prev rmx-sn", children: m.snippet }), !m.seen && _jsx("span", { className: "badge dot" })] })] }), bar && _jsx("i", { className: "rmx-abar", style: { background: bar } })] }) })] }));
}, (a, b) => rowSame(a, b));
// a row is drawn again only when what it shows changes (26 Nov: "slow and heavy"): the list's refresh every 30 s, a
// selection or a slide elsewhere no longer redraws every mail; its handlers reach the list's newest ones through a ref
const rowSame = (a, b) => a.who === b.who && a.bar === b.bar && a.count === b.count && a.picking === b.picking && a.selOn === b.selOn && a.checked === b.checked
    && keyM(a.m) === keyM(b.m) && a.m.seen === b.m.seen && a.m.flagged === b.m.flagged && a.m.answered === b.m.answered && a.m.subject === b.m.subject
    && a.m.snippet === b.m.snippet && a.m.date === b.m.date && a.m.files === b.m.files && a.m.from?.address === b.m.from?.address && a.m.from?.name === b.m.from?.name;
// the long-press menu (Alex, 24 Nov: "a long press gives these and more, as on the desktop"), the app's own menu glass
function MailMenu({ m, at, inJunk, noSelect, onAct, onClose }) {
    const go = (k) => { onClose(); onAct(k); };
    return createPortal(_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "scrim rmx-lpveil", "aria-label": "Close", onClick: onClose }), _jsxs("div", { className: "menu rmx-lp", children: [!noSelect && _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", onClick: () => go('select'), children: [MAIL_I.select, _jsx("span", { children: "Select" })] }), _jsx("hr", {})] }), _jsxs("button", { type: "button", onClick: () => go('reply'), children: [MAIL_I.reply, _jsx("span", { children: "Reply" })] }), _jsxs("button", { type: "button", onClick: () => go('replyAll'), children: [MAIL_I.replyAll, _jsx("span", { children: "Reply All" })] }), _jsxs("button", { type: "button", onClick: () => go('forward'), children: [MAIL_I.forward, _jsx("span", { children: "Forward" })] }), _jsx("hr", {}), _jsxs("button", { type: "button", onClick: () => go('read'), children: [m.seen ? MAIL_I.markUnread : MAIL_I.read, _jsx("span", { children: m.seen ? 'Mark as Unread' : 'Mark as Read' })] }), _jsxs("button", { type: "button", onClick: () => go('star'), children: [m.flagged ? MAIL_I.starF : MAIL_I.star, _jsx("span", { children: m.flagged ? 'Remove Star' : 'Star' })] }), _jsxs("button", { type: "button", onClick: () => go('move'), children: [MAIL_I.move, _jsx("span", { children: "Move To" })] }), _jsxs("button", { type: "button", onClick: () => go('archive'), children: [MAIL_I.archive, _jsx("span", { children: "Archive" })] }), _jsxs("button", { type: "button", onClick: () => go('sender'), children: [MAIL_I.sender, _jsx("span", { children: "All From This Sender" })] }), _jsx("hr", {}), inJunk
                        ? _jsxs("button", { type: "button", onClick: () => go('notjunk'), children: [MAIL_I.inbox, _jsx("span", { children: "Not Junk" })] })
                        : _jsxs("button", { type: "button", onClick: () => go('junk'), children: [MAIL_I.spam, _jsx("span", { children: "Move to Junk" })] }), _jsxs("button", { type: "button", className: "danger", onClick: () => go('block'), children: [MAIL_I.block, _jsx("span", { children: "Block Sender" })] }), domainOf(m.from) && _jsxs("button", { type: "button", className: "danger", onClick: () => go('domain'), children: [MAIL_I.block, _jsx("span", { children: `Block @${domainOf(m.from)}` })] }), _jsxs("button", { type: "button", className: "danger", onClick: () => go('trash'), children: [MAIL_I.trash, _jsx("span", { children: "Delete" })] })] })] }), document.body);
}
// Move To: the account's folders, as on the folders page
function MovePick({ m, folders, onPick, onClose }) {
    // picked mails of several accounts (All Inboxes, All Trash…): the kinds of folder, each mail to its own account's
    // (Alex, 1 Dec: "when I pick many, all of them move")
    const accs = new Set((m._bulk || [m]).map((x) => x.account));
    if (accs.size > 1) {
        const kinds = ROLES.filter(([r]) => r !== 'drafts' && r !== 'sent' && folders.some((f) => accs.has(f.account) && f.role === r));
        return (_jsx(Modal, { title: "Move To", onClose: onClose, children: _jsx("div", { className: "rmx-box rmx-movebox", children: kinds.map(([r, label]) => (_jsxs("button", { type: "button", className: "rmx-fr", onClick: () => onPick({ role: r }), children: [MAIL_I[ROLE_I[r]], _jsx("span", { children: label }), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, r))) }) }));
    }
    const mine = folders.filter((f) => f.account === m.account && f.path !== m.path && f.role !== 'flagged');
    const rank = (f) => { const i = ROLES.findIndex(([r]) => r === f.role); return i < 0 ? 99 : i; };
    mine.sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path));
    return (_jsx(Modal, { title: "Move To", onClose: onClose, children: _jsx("div", { className: "rmx-box rmx-movebox", children: mine.map((f) => (_jsxs("button", { type: "button", className: "rmx-fr", onClick: () => onPick(f.path), children: [MAIL_I[ROLE_I[f.role] || 'folder'], _jsx("span", { children: ROLES.find(([r]) => r === f.role)?.[1] || f.name }), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, f.path))) }) }));
}
const reSubj = (s) => String(s || '').replace(/^\s*((re|fw|fwd|απ|σχετ)\s*(\[\d+\])?\s*:\s*)+/i, '').trim().toLowerCase();
// What is deleted, moved or emptied leaves the screen at once and the server does it in the background (Alex, 25 Nov:
// "everything to do with deleting takes very long; delete them instantly, even if the server works behind"). Until the
// server is done they are kept as gone on the device, so a reload or a refresh never brings them back (15 minutes at most).
const GONE = 'mail-gone', EMPTIED = 'mail-emptied';
const goneMap = () => { const g = lsGet(GONE) || {}, t = Date.now(); for (const k of Object.keys(g))
    if (t - g[k] > 15 * 60e3)
        delete g[k]; return g; };
const markGone = (ms, on = true) => { const g = goneMap(); for (const m of ms) {
    if (on)
        g[keyM(m)] = Date.now();
    else
        delete g[keyM(m)];
} lsSet(GONE, g); };
const emptying = (k) => { const e = lsGet(EMPTIED) || {}; return e[k] && Date.now() - e[k] < 15 * 60e3; };
const setEmptying = (k, on) => { const e = lsGet(EMPTIED) || {}; if (on)
    e[k] = Date.now();
else
    delete e[k]; lsSet(EMPTIED, e); };
const notGone = (l) => { const g = goneMap(); return (l || []).filter((m) => !g[keyM(m)]); };
/** one call per account and folder for many mails: op delete (trash), move (to), flag (flag, on) */
function serverBulk(list, op, extra = {}) {
    const by = new Map();
    for (const m of list) {
        const k = `${m.account}|${m.path}`;
        if (!by.has(k))
            by.set(k, []);
        by.get(k).push(m);
    }
    return Promise.all([...by.values()].map((ms) => {
        const x = typeof extra === 'function' ? extra(ms[0]) : extra;
        if (x === null)
            return null;
        return cloud({ action: 'bulk', account: ms[0].account, path: ms[0].path, uids: ms.map((m) => m.uid), op, ...x });
    }));
}
// which account a page is in, in one small quiet line at its top (Alex, 26 Nov: "in each account, minimal, which mail
// it is, somewhere at the top"): the folder, then the address (All Inboxes for every account together)
function MailCap({ acc, folder }) {
    if (!acc)
        return null;
    if (acc.id === 'all')
        return _jsx("p", { className: "rmx-cap", children: _jsxs("span", { children: [folder && folder !== 'Inbox' ? folder : 'All Inboxes', " \u00B7 every account"] }) });
    const who = acc.email || acc.name;
    const f = folder || '';
    return _jsxs("p", { className: "rmx-cap", children: [f && _jsx("b", { children: f }), f && _jsx("i", { children: "\u00B7" }), _jsx("span", { children: who })] });
}
function MailList({ acc, step, targets, accounts, folders, who, setup, offline, onBack, onCompose, newBtn }) {
    const rowH = useRef({});
    const prefs = usePrefs();
    const ck = `${acc.id}|${step.path || step.role}`;
    const [rows, setRows] = useState(() => withLocal(listCache.get(ck)?.rows) || null);
    const [more, setMore] = useState(() => listCache.get(ck)?.more ?? true);
    const [page, setPage] = useState(() => listCache.get(ck)?.page || 0);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [filter, setFilter] = useState(() => (step.preset === 'today' ? 'day' : step.preset || '')); // search · unread · star · clip · day · sender (one at a time); a smart mailbox starts with its own
    const [oldest, setOldest] = useState(() => prefs.oldest);
    const conv = !!prefs.conv; // Conversations: a sign in the bar again (Alex, 25 Nov, "put the group conversation after all"), kept as a setting
    const [thread, setThread] = useState(''); // a conversation opened
    useMailBack(() => (thread ? setThread('') : onBack()));
    const [q, setQ] = useState('');
    const [day, setDay] = useState(() => (step.preset === 'today' ? new Date().toLocaleDateString('en-CA') : ''));
    const [sender, setSender] = useState(null);
    const [found, setFound] = useState(null); // { key, rows } from the server for unread, starred, a day, a sender or words
    const [open, setOpen] = useState(() => step.open || null);
    const [menu, setMenu] = useState(null); // { m, at }
    const [moving, setMoving] = useState(null);
    const [sel, setSel] = useState(null); // several picked (Alex, 25 Nov: "pick multiple mails and delete or move them in bulk, as on the desktop"): a Set of keys, null when off
    useEffect(() => { tellEdit(!!sel); return undefined; }, [!!sel]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => tellEdit(false), []);
    useMailDots(() => { if (open)
        setMenu({ m: open, at: null });
    else
        setSel((x) => (x ? null : new Set())); });
    useEffect(() => { const f = () => searchRef.current?.(); window.addEventListener('roarme-mail-search', f); return () => window.removeEventListener('roarme-mail-search', f); }, []);
    const searchRef = useRef(null);
    const [flash, setFlash] = useState('');
    const lastOpen = useRef(null);
    const flashT = useRef(0);
    const say = (t) => { setFlash(t); clearTimeout(flashT.current); flashT.current = setTimeout(() => setFlash(''), 2400); };
    const load = async (p = 0, quiet = false) => {
        if (!targets.length) {
            setRows([]);
            setMore(false);
            return;
        }
        if (!quiet)
            setBusy(true);
        setErr('');
        try {
            // the refresh every 30 s goes on the quiet lane, so a tap on a mail never waits behind it (28 Nov)
            const j = await cloud({ action: 'list', items: targets, limit: 30, page: p, ...(quiet ? { bg: true } : {}) });
            const errs = Object.values(j.errors || {}).filter((e) => e !== 'missing');
            if (errs.length && !(j.items || []).length)
                setErr(errs[0]);
            const bad = new Set(Object.keys(j.errors || {}));
            const got = emptying(ck) ? [] : withLocal(notGone(j.items));
            setRows((r) => {
                // the newest page is the truth for its time span: what the server no longer has there (deleted or moved on
                // another device) goes; older mail brought by All Mail or Older Mail stays below it
                const edge = got.length ? Math.min(...got.map((x) => new Date(x.date).getTime())) : 0;
                // an account that did not answer this time keeps what was on screen of it (28 Nov: "not all the mail comes")
                const kept = (r || []).filter((x) => bad.has(x.account) && !got.some((y) => sameM(x, y)));
                const next = p === 0
                    ? [...got, ...kept, ...(got.length >= 30 ? (r || []).filter((x) => !bad.has(x.account) && !got.some((y) => sameM(x, y)) && new Date(x.date).getTime() < edge) : [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))
                    : [...(r || []), ...got.filter((x) => !(r || []).some((y) => sameM(x, y)))];
                const hasMore = Object.entries(j.totals || {}).some(([, t]) => t > 30 * (p + 1));
                keepList(ck, { rows: next, more: hasMore, page: p });
                if (p === 0)
                    fetchAhead(got);
                setMore(hasMore);
                return next;
            });
            if (p > 0 || !quiet)
                setPage(p);
        }
        catch (e) {
            if (!quiet)
                setErr(e.message || 'Could not read the mail');
        }
        if (!quiet)
            setBusy(false);
    };
    // new mail comes in by itself while the list is open (Alex, 26 Nov: "they must come at once"): every 30 s, and the
    // moment RoarMe comes back to the front
    const loadRef = useRef(load);
    loadRef.current = load;
    useEffect(() => {
        if (offline)
            return undefined;
        const again = () => { if (document.visibilityState === 'visible')
            loadRef.current(0, true); };
        const t = setInterval(again, 30e3);
        document.addEventListener('visibilitychange', again);
        window.addEventListener('focus', again);
        return () => { clearInterval(t); document.removeEventListener('visibilitychange', again); window.removeEventListener('focus', again); };
    }, []);
    useEffect(() => {
        if (offline)
            return;
        if (!rows)
            readKv(`ml:${ck}`).then((v) => { if (v?.rows)
                setRows((r) => r || (emptying(ck) ? [] : withLocal(notGone(v.rows)))); });
        load(0);
    }, []);
    // what the server is asked to look for: every unread or starred (not only the ones loaded), a day, a sender, words
    const find = filter === 'unread' ? { unseen: true } : filter === 'star' ? { flagged: true } : filter === 'day' && day ? { on: day }
        : filter === 'sender' && sender?.address ? { from: sender.address } : filter === 'search' && q.trim().length >= 2 ? { text: q.trim() } : null;
    const findKey = find ? JSON.stringify(find) : '';
    useEffect(() => {
        if (!find || offline || !targets.length) {
            setFound(null);
            return;
        }
        let gone = false;
        const t = setTimeout(() => {
            setFound((f) => (f?.key === findKey ? f : { key: findKey, rows: null }));
            cloud({ action: 'list', items: targets, limit: 60, find }).then((j) => { if (!gone)
                setFound({ key: findKey, rows: notGone(j.items), page: 0, total: Object.values(j.totals || {}).reduce((a, n) => a + n, 0) }); }, (e) => { if (!gone) {
                setFound({ key: findKey, rows: [] });
                setErr(e.message);
            } });
        }, filter === 'search' ? 550 : 0);
        return () => { gone = true; clearTimeout(t); };
    }, [findKey]);
    const colourOf = (id) => accounts.find((a) => a.id === id)?.color;
    const base = found?.key === findKey && found.rows ? found.rows : rows || [];
    const shown = useMemo(() => {
        let l = base.filter((m) => {
            if (filter === 'unread' && m.seen)
                return false;
            if (filter === 'star' && !m.flagged)
                return false;
            if (filter === 'clip' && !m.files)
                return false;
            if (filter === 'sender' && sender?.address && String(m.from?.address || '').toLowerCase() !== sender.address.toLowerCase())
                return false;
            if (filter === 'day' && day && new Date(m.date).toLocaleDateString('en-CA') !== day)
                return false;
            const k = filter === 'search' ? q.trim().toLowerCase() : '';
            if (k && !found?.rows && !`${who(m.from).name} ${m.from?.address} ${m.subject} ${m.snippet}`.toLowerCase().includes(k))
                return false;
            if (thread && reSubj(m.subject) !== thread)
                return false;
            return true;
        });
        if (oldest)
            l = [...l].reverse();
        if (thread && (prefs.threadOrder === 'oldest') !== oldest)
            l = [...l].reverse();
        if (conv && !thread) {
            const seen = new Map();
            for (const m of l) {
                const k = reSubj(m.subject) || keyM(m);
                const had = seen.get(k);
                if (had)
                    had.n++;
                else
                    seen.set(k, { m, n: 1 });
            }
            return [...seen.values()].map((x) => ({ ...x.m, _n: x.n }));
        }
        return l;
    }, [base, filter, q, oldest, conv, thread, day, sender, found, who, prefs.threadOrder]);
    const patchIn = (l, m, p) => (l || []).map((x) => sameM(x, m) ? { ...x, ...p } : x);
    const patch = (m, p) => {
        noteFlags(m, p);
        setRows((r) => { const next = patchIn(r, m, p); keepList(ck, { rows: next, more, page }); return next; });
        setFound((f) => f && f.rows ? { ...f, rows: patchIn(f.rows, m, p) } : f);
        setOpen((o) => sameM(o, m) ? { ...o, ...p } : o);
    };
    // read or starred elsewhere on this phone (an open mail, a notification, another list): this list follows at once
    useEffect(() => {
        const f = (e) => {
            const { m, p } = e.detail || {};
            if (!m)
                return;
            setRows((r) => (r && r.some((x) => sameM(x, m)) ? patchIn(r, m, p) : r));
            setFound((x) => (x && x.rows && x.rows.some((y) => sameM(y, m)) ? { ...x, rows: patchIn(x.rows, m, p) } : x));
        };
        window.addEventListener('roarme-mail-flags', f);
        return () => window.removeEventListener('roarme-mail-flags', f);
    }, []);
    const drop = (m) => {
        setRows((r) => { const next = (r || []).filter((x) => !sameM(x, m)); keepList(ck, { rows: next, more, page }); return next; });
        setFound((f) => f && f.rows ? { ...f, rows: f.rows.filter((x) => !sameM(x, m)) } : f);
        setOpen((o) => sameM(o, m) ? null : o);
    };
    const folderOf = (m, role) => folders.find((f) => f.account === m.account && f.role === role)?.path;
    const flag = (m, f, v) => cloud({ action: 'flag', account: m.account, path: m.path, uid: m.uid, flag: f, on: v });
    // take mails away now and let the server follow: gone on the device until it answers; on a failure they come back
    const away = (list, op, extra, done) => {
        if (!list.length)
            return;
        for (const m of list)
            drop(m);
        markGone(list);
        if (done)
            say(done);
        serverBulk(list, op, extra).then(() => markGone(list, false), (e) => { markGone(list, false); say(e.message || 'Not done, the mail is back'); load(0); });
    };
    const trashOf = (m) => { const tr = folderOf(m, 'trash'); return { trash: tr && tr !== m.path ? tr : '' }; };
    // every action on a mail, from its slide, its long press or its own page
    const act = async (k, m) => {
        try {
            if (k === 'read') {
                const v = !m.seen;
                patch(m, { seen: v });
                await flag(m, 'seen', v);
            }
            else if (k === 'star') {
                const v = !m.flagged;
                patch(m, { flagged: v });
                await flag(m, 'flagged', v);
            }
            else if (k === 'move')
                setMoving(m);
            else if (k === 'archive') {
                const to = folderOf(m, 'archive');
                if (!to)
                    throw new Error('This account has no Archive folder.');
                away([m], 'move', { to }, 'Archived');
            }
            else if (k === 'trash') {
                if (prefs.askDelete && !window.confirm('Delete this mail?'))
                    return;
                const tr = folderOf(m, 'trash');
                away([m], 'delete', trashOf, tr && tr !== m.path ? 'Moved to Trash' : 'Deleted');
            }
            else if (k === 'block') {
                const name = who(m.from).name || m.from?.address;
                if (!m.from?.address)
                    return;
                if (prefs.askBlock && !window.confirm(`Block ${name}? Their mail goes to Junk, here and in RoarMail on your computers.`))
                    return;
                noteBlock('email', m.from.address, true);
                cloud({ action: 'block', email: m.from.address, name: m.from.name || '' }).catch(() => { });
                // this mail and every other of theirs in the list go to Junk at once, as RoarMail on the computer sweeps them
                const addr = String(m.from.address).toLowerCase();
                const theirs = (rows || []).filter((r) => sameM(r, m) || String(r.from?.address || '').toLowerCase() === addr);
                away(theirs.some((r) => sameM(r, m)) ? theirs : [m, ...theirs], 'move', (x) => { const to = folderOf(x, 'spam'); return to && to !== x.path ? { to } : null; }, `${name} is blocked, their mail goes to Junk`);
            }
            else if (k === 'junk') {
                const to = folderOf(m, 'spam');
                if (!to)
                    throw new Error('This account has no Junk folder.');
                away([m], 'move', { to }, 'Moved to Junk');
            }
            else if (k === 'notjunk') {
                const to = folderOf(m, 'inbox') || 'INBOX';
                away([m], 'move', { to }, 'Back in the Inbox');
                if (m.from?.address && isBlocked(m.from, setup)) {
                    noteBlock('email', m.from.address, false);
                    cloud({ action: 'unblock', kind: 'email', value: m.from.address }).catch(() => { });
                }
            }
            else if (k === 'domain') {
                const d = domainOf(m.from);
                if (!d)
                    return;
                if (!window.confirm(`Block everyone at @${d}? Their mail goes to Junk, here and in RoarMail on your computers.`))
                    return;
                noteBlock('domain', d, true);
                cloud({ action: 'blockDomain', domain: d }).catch((e) => say(e.message || 'Not blocked'));
                const at = (rows || []).filter((r) => sameM(r, m) || String(r.from?.address || '').toLowerCase().endsWith(`@${d}`));
                away(at, 'move', (x) => { const to = folderOf(x, 'spam'); return to && to !== x.path ? { to } : null; }, `Everyone at @${d} is blocked`);
            }
            else if (k === 'reply' || k === 'replyAll' || k === 'forward')
                onCompose({ mode: k, m });
            else if (k === 'sender') {
                setOpen(null);
                setThread('');
                setSender(m.from);
                setFilter('sender');
            }
            else if (k === 'select') {
                setOpen(null);
                setSel(new Set([keyM(m)]));
            }
        }
        catch (e) {
            say(e.message || 'Not done');
            load(0);
        }
    };
    // what is done to all the picked mails at once, a few at a time
    const bulk = async (k) => {
        const list = shown.filter((m) => sel?.has(keyM(m)));
        if (!list.length)
            return;
        if (k === 'move') {
            setMoving({ ...list[0], _bulk: list });
            return;
        }
        if (k === 'trash' && prefs.askDelete && !window.confirm(`Delete ${list.length} mail${list.length === 1 ? '' : 's'}?`))
            return;
        const unread = list.some((m) => !m.seen), unstar = list.every((m) => m.flagged);
        setSel(null);
        const n = list.length;
        if (k === 'trash') {
            away(list, 'delete', trashOf, `${n} moved to Trash`);
            return;
        }
        if (k === 'junk') {
            away(list.filter((m) => { const to = folderOf(m, 'spam'); return to && to !== m.path; }), 'move', (x) => ({ to: folderOf(x, 'spam') }), `${n} moved to Junk`);
            return;
        }
        const f = k === 'read' ? 'seen' : 'flagged', on = k === 'read' ? unread : !unstar;
        for (const m of list)
            patch(m, { [k === 'read' ? 'seen' : 'flagged']: on });
        say(k === 'read' ? (unread ? 'Marked as read' : 'Marked as unread') : unstar ? 'Stars removed' : 'Starred');
        serverBulk(list, 'flag', { flag: f, on }).catch((e) => { say(e.message || 'Not all done'); load(0); });
    };
    const moveTo = async (m, to) => {
        setMoving(null);
        const list = m._bulk || [m];
        setSel(null);
        if (to && to.role) {
            const go = list.filter((x) => { const p = folderOf(x, to.role); return p && p !== x.path; });
            away(go, 'move', (x) => ({ to: folderOf(x, to.role) }), go.length > 1 ? `${go.length} moved` : 'Moved');
            return;
        }
        away(list, 'move', { to }, list.length > 1 ? `${list.length} moved` : 'Moved');
    };
    const openMail = (m) => {
        if (sel) {
            const k = keyM(m);
            setSel((s0) => { const n = new Set(s0); if (n.has(k))
                n.delete(k);
            else
                n.add(k); return n; });
            return;
        }
        if (filter === 'sender' && !sender) {
            setSender(m.from);
            return;
        } // Same sender: the mail tapped picks whose mail to show
        if (conv && !thread && m._n > 1) {
            setThread(reSubj(m.subject));
            return;
        }
        lastOpen.current = m;
        setOpen(m);
        if (!m.seen && prefs.markRead === 'open')
            patch(m, { seen: true });
        else if (!m.seen && prefs.markRead === 'delay')
            setTimeout(() => { if (lastOpen.current === m)
                patch(m, { seen: true }); }, 3000);
    };
    rowH.current = { openMail, act, setMenu };
    const nextOf = (m) => { const i = shown.findIndex((x) => sameM(x, m)); return i >= 0 ? shown[i + 1] : null; };
    const listSlide = useSlide(thread ? () => setThread('') : onBack, lastOpen.current && !open ? () => setOpen(lastOpen.current) : null);
    const role = step.role || folders.find((f) => f.account === acc.id && f.path === step.path)?.role;
    // Junk (Alex, 25 Nov: "make the spam work"): mail from anyone on the block list leaves the Inbox by itself (Settings >
    // ROARMAIL > Junk, on to start), so a sender blocked here or on the computer stays gone while RoarMail there is shut
    const junked = useRef(new Set());
    useEffect(() => {
        if (!prefs.autoJunk || role !== 'inbox' || !rows?.length)
            return;
        const out = [];
        for (const m of rows) {
            if (!isBlocked(m.from, setup) || junked.current.has(keyM(m)))
                continue;
            junked.current.add(keyM(m));
            const to = folderOf(m, 'spam');
            if (to && to !== m.path)
                out.push(m);
        }
        if (out.length)
            away(out, 'move', (x) => ({ to: folderOf(x, 'spam') }));
    }, [rows, prefs.autoJunk, role, setup]); // eslint-disable-line react-hooks/exhaustive-deps
    const emptyable = role === 'trash' || role === 'spam';
    const emptyAll = async () => {
        if (!window.confirm(`Delete every mail in ${role === 'trash' ? 'Trash' : 'Junk'} for good?`))
            return;
        // empty at once on the screen; the server deletes in rounds of about half a minute until nothing is left
        setRows([]);
        setFound(null);
        keepList(ck, { rows: [] });
        setEmptying(ck, true);
        say(role === 'trash' ? 'Trash is empty' : 'Junk is empty');
        const run = async (t) => { for (let i = 0; i < 40; i++) {
            const j = await cloud({ action: 'empty', account: t.account, path: t.path });
            if (!j?.left)
                return;
        } };
        Promise.all(targets.map(run)).then(() => setEmptying(ck, false), (e) => { setEmptying(ck, false); say(e.message || 'Not all emptied'); load(0); });
    };
    // an Empty that the app left half way (closed, or the phone slept) goes on when the folder is opened again
    useEffect(() => {
        if (!emptying(ck) || offline)
            return;
        const run = async (t) => { for (let i = 0; i < 40; i++) {
            const j = await cloud({ action: 'empty', account: t.account, path: t.path });
            if (!j?.left)
                return;
        } };
        Promise.all(targets.map(run)).then(() => setEmptying(ck, false), () => setEmptying(ck, false));
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    // more of the folder (Alex, 25 Nov: "a button to bring more or all the mail, the search does not find them all"):
    // All Mail brings page after page, up to 1,500, kept on the phone; More Results the next 60 a search found
    const [allBusy, setAllBusy] = useState(0);
    const loadAll = async () => {
        if (allBusy)
            return;
        let p = page, got = rows?.length || 0;
        setAllBusy(got || 1);
        try {
            while (got < 1500) {
                p += 1;
                const j = await cloud({ action: 'list', items: targets, limit: 30, page: p });
                const items = notGone(j.items);
                const left = Object.entries(j.totals || {}).some(([, t]) => t > 30 * (p + 1));
                setRows((r) => { const next = [...(r || []), ...items.filter((x) => !(r || []).some((y) => sameM(x, y)))]; got = next.length; keepList(ck, { rows: next, more: left, page: p }); return next; });
                setPage(p);
                setMore(left);
                await new Promise((res) => setTimeout(res, 0));
                setAllBusy(got || 1);
                if (!items.length || !left)
                    break;
            }
        }
        catch (e) {
            say(e.message || 'Could not bring more');
        }
        setAllBusy(0);
    };
    const [moreBusy, setMoreBusy] = useState(false);
    const moreFound = async () => {
        if (!found?.rows || moreBusy)
            return;
        setMoreBusy(true);
        try {
            const p = (found.page || 0) + 1;
            const j = await cloud({ action: 'list', items: targets, limit: 60, page: p, find });
            setFound((f) => (f && f.key === findKey ? { ...f, page: p, rows: [...f.rows, ...notGone(j.items).filter((x) => !f.rows.some((y) => sameM(x, y)))] } : f));
        }
        catch (e) {
            say(e.message || 'Could not bring more');
        }
        setMoreBusy(false);
    };
    const pick = (k) => {
        setThread('');
        if (k === 'sort') {
            setOldest((o) => !o);
            return;
        }
        if (k === 'conv') {
            setMailPref('conv', !conv);
            return;
        }
        setFilter((f) => (f === k ? '' : k));
        if (k !== 'search')
            setQ('');
        if (k !== 'sender')
            setSender(null);
        if (k !== 'day')
            setDay('');
    };
    const isOn = (k) => (k === 'sort' ? oldest : k === 'conv' ? conv : filter === k);
    // the head's search, at the left of the + (Alex, 25 Nov: "the search beside the plus, on every page of the mail"): on a
    // list it opens or closes the list's own search field
    searchRef.current = () => { setOpen(null); setSel(null); pick('search'); };
    const flashEl = flash && createPortal(_jsx("div", { className: "rmx-flash", children: flash }), document.body);
    const sheets = _jsxs(_Fragment, { children: [menu && _jsx(MailMenu, { m: menu.m, at: menu.at, inJunk: role === 'spam', noSelect: !!open, onAct: (k) => act(k, menu.m), onClose: () => setMenu(null) }), moving && _jsx(MovePick, { m: moving, folders: folders, onPick: (to) => moveTo(moving, to), onClose: () => setMoving(null) }), flashEl] });
    if (open) {
        const nx = nextOf(open);
        return _jsxs(_Fragment, { children: [_jsx(MailRead, { m: open, accounts: accounts, who: who, prefs: prefs, onBack: () => setOpen(null), onNext: nx ? () => openMail(nx) : null, onAct: (k) => { if (k === 'read' && open.seen) {
                        act('read', open);
                        setOpen(null);
                        return;
                    } act(k, open); }, onMore: (at) => setMenu({ m: open, at }) }, keyM(open)), sheets] });
    }
    const sub = filter === 'sender' && sender ? `From ${who(sender).name || sender.address}` : filter === 'day' && day ? new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
        : thread ? 'Conversation' : acc.id === 'all' ? 'All accounts' : acc.email;
    const finding = find && found?.key === findKey && !found.rows;
    return (_jsxs("div", { className: `rmx rmx-ml rmx-l${prefs.lines}${prefs.pics ? '' : ' rmx-nopic'}${prefs.show && prefs.show !== 'both' ? ` rmx-show-${prefs.show}` : ''}`, ...listSlide, children: [_jsx(MailCap, { acc: acc, folder: thread ? '' : step.name }), sel ? (_jsxs("div", { className: "rmx-head rmx-selhead", children: [_jsx("button", { type: "button", className: "round rmx-hback", onClick: () => setSel(null), "aria-label": "Cancel", title: "Cancel", children: MAIL_I.x }), _jsx("b", { className: "rmx-selcount", children: sel.size ? `${sel.size} Selected` : 'Select Mails' }), _jsx("button", { type: "button", className: "pill-btn rmx-selall", onClick: () => setSel(sel.size === shown.length ? new Set() : new Set(shown.map(keyM))), children: sel.size === shown.length && shown.length ? 'None' : 'All' })] })) : _jsx("div", { className: "rmx-head", children: _jsx("div", { className: "rmx-fbar", children: _jsx("span", { className: "rmx-filters", children: FILTERS.map(([k, label]) => k === 'day' && filter !== 'day'
                            // a day: the phone's own date picker, opened by a tap on the sign itself
                            ? _jsxs("label", { className: "round rmx-dayb", "aria-label": label, title: label, children: [MAIL_I.day, _jsx("input", { type: "date", max: new Date().toLocaleDateString('en-CA'), onChange: (e) => { if (e.target.value) {
                                            setThread('');
                                            setDay(e.target.value);
                                            setFilter('day');
                                            setQ('');
                                            setSender(null);
                                        } } })] }, k)
                            : _jsx("button", { type: "button", className: `round${isOn(k) ? ' on' : ''}`, "aria-label": label, title: label, onClick: () => pick(k), children: MAIL_I[k] }, k)) }) }) }), filter === 'search' && _jsxs("label", { className: "search rmx-search", children: [I.search, _jsx("input", { autoFocus: true, value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search these mails" })] }), filter === 'sender' && !sender && _jsx("p", { className: "rmx-hint", children: "Tap a mail to see all mail from its sender." }), ((filter === 'sender' && sender) || (filter === 'day' && day)) && _jsx("p", { className: "rmx-hint", children: sub }), emptyable && rows && rows.length > 0 && !filter && _jsx("div", { className: "rmx-more rmx-emptyrow", children: _jsxs("button", { type: "button", className: "pill-btn", disabled: busy, onClick: emptyAll, children: [MAIL_I.trash, _jsx("span", { children: role === 'trash' ? 'Empty Trash' : 'Empty Junk' })] }) }), offline ? _jsx("p", { className: "rmx-note", children: "To read this account here, open RoarMail on your computer: Settings \u203A Roar Account \u203A My mail in RoarMe \u203A Send to RoarMe." })
                : rows === null && !found?.rows ? _jsx("p", { className: "muted rooms-none", children: busy ? 'Getting your mail…' : '' })
                    : err && !base.length ? _jsx("p", { className: "rmx-note", children: err })
                        : finding && !shown.length ? _jsx("p", { className: "muted rooms-none", children: "Looking\u2026" })
                            : !shown.length ? _jsx("p", { className: "muted rooms-none", children: targets.length ? 'Nothing here.' : 'No account is in RoarMe yet. Send one from RoarMail on your computer.' })
                                : shown.map((m) => (_jsx(MailRow, { m: m, who: who, bar: acc.id === 'all' && prefs.accColours ? colourOf(m.account) : '', count: m._n || 0, picking: filter === 'sender' && !sender, selOn: !!sel, checked: !!sel?.has(keyM(m)), onOpen: () => rowH.current.openMail(m), onAct: (k) => rowH.current.act(k, m), onMenu: (at) => rowH.current.setMenu({ m, at }) }, keyM(m)))), !offline && rows && rows.length > 0 && more && !filter && !thread && (_jsxs("div", { className: "rmx-more", children: [_jsx("button", { type: "button", className: "pill-btn", disabled: busy || !!allBusy, onClick: () => load(page + 1), children: busy ? 'Loading…' : 'Older Mail' }), _jsx("button", { type: "button", className: "pill-btn", disabled: busy || !!allBusy, onClick: loadAll, children: allBusy ? `Bringing… ${allBusy}` : 'All Mail' })] })), !offline && found?.key === findKey && found.rows && found.total > found.rows.length && (_jsx("div", { className: "rmx-more", children: _jsx("button", { type: "button", className: "pill-btn", disabled: moreBusy, onClick: moreFound, children: moreBusy ? 'Looking…' : `More Results (${found.total - found.rows.length})` }) })), newBtn, sel && createPortal(_jsx("div", { className: "rmx-selbar", role: "toolbar", "aria-label": "Selected mails", children: [['read', shown.some((m) => sel.has(keyM(m)) && !m.seen) ? 'Read' : 'Unread', MAIL_I.read], ['star', 'Star', MAIL_I.star], ['move', 'Move', MAIL_I.move], ['junk', 'Junk', MAIL_I.spam], ['trash', 'Delete', MAIL_I.trash]].map(([k, l, ic]) => (_jsxs("button", { type: "button", className: k === 'trash' ? 'danger' : '', disabled: !sel.size || (k === 'junk' && role === 'spam'), onClick: () => bulk(k), children: [_jsx("i", { children: ic }), _jsx("span", { children: l })] }, k))) }), document.body), sheets] }));
}
// a mail's html as plain lines (for a reply's quote, a forward, a signature)
const htmlText = (h) => {
    try {
        const d = new DOMParser().parseFromString(String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, '$&\n'), 'text/html');
        d.querySelectorAll('style, script, head').forEach((n) => n.remove());
        return (d.body.textContent || '').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    catch {
        return '';
    }
};
// a mail's own page: what it says drawn in a sealed frame (no scripts, no forms, nothing from outside until Show Images)
// the reader's privacy and look, as RoarMail's desktop Settings > Privacy and > Fonts & colours
const TRACKER = /(^|\.)(list-manage\.com|mailchimp\.com|sendgrid\.net|mandrillapp\.com|mailgun\.org|hubspot\.com|hs-analytics\.net|klaviyo\.com|exacttarget\.com|mcsv\.net|google-analytics\.com|doubleclick\.net|mixpanel\.com|intercom\.io|customer\.io|sparkpostmail\.com|pstmrk\.it|mailtrack\.io|yesware\.com|bananatag\.com|getnotify\.com|streak\.com|cmail\d+\.com|createsend\d*\.com|rs6\.net|ct\.sendgrid\.net)$/i;
const QUOTE_CSS = 'blockquote{margin:8px 0;padding:2px 0 2px 12px;border-left:3px solid #3aa7e8;color:#3a6c8f}blockquote blockquote{border-color:#14b89a;color:#2c7a6c}blockquote blockquote blockquote{border-color:#d6338a;color:#8e3966}';
function cleanHtml(html, prefs) {
    if (!prefs.trackers)
        return html;
    // tracking pixels: pictures of 1 or 2 px, and pictures from known trackers, taken out even when pictures are shown
    return html.replace(/<img\b[^>]*>/gi, (tag) => {
        if (/\b(width|height)\s*=\s*["']?[0-2](px)?["'\s>/]/i.test(tag) || /(width|height)\s*:\s*[0-2]px/i.test(tag))
            return '';
        const src = (tag.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
        try {
            if (/^https?:/i.test(src) && TRACKER.test(new URL(src).hostname))
                return '';
        }
        catch { /* not a link */ }
        return tag;
    });
}
const escH = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function plainHtml(text, prefs) {
    let h = escH(text);
    if (prefs.detectLinks)
        h = h.replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, (u) => `<a href="${u}">${u}</a>`)
            .replace(/(^|[\s(])([\w.+-]+@[\w-]+\.[\w.-]+\w)/g, (_, a, e) => `${a}<a href="mailto:${e}">${e}</a>`);
    // quoted lines (> ...) as quotes, so they take their colours by level
    if (prefs.quoteColors)
        h = h.split('\n').map((l) => { const m = l.match(/^((?:&gt;\s?)+)(.*)$/); if (!m)
            return l; const n = (m[1].match(/&gt;/g) || []).length; return '<blockquote>'.repeat(n) + m[2] + '</blockquote>'.repeat(n); }).join('\n').replace(/<\/blockquote>\n<blockquote>/g, '\n');
    return `<pre style="white-space:pre-wrap;margin:0;font:${prefs.plainMono ? '13px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace' : 'inherit'}">${h}</pre>`;
}
// Clean Links: utm_ and the like taken off a link before it opens
const TRACK_Q = /^(utm_\w+|fbclid|gclid|mc_cid|mc_eid|_hsenc|_hsmi|mkt_tok|yclid|igshid|ref_src|vero_id|oly_\w+)$/i;
export function cleanLink(href) {
    try {
        const u = new URL(href);
        for (const k of [...u.searchParams.keys()])
            if (TRACK_Q.test(k))
                u.searchParams.delete(k);
        return u.toString();
    }
    catch {
        return href;
    }
}
// a mail made safe to sit on the page: no scripts, frames, forms or handlers, links only to the web, mail and phone;
// pictures and CSS from the web only when asked; position: fixed kept inside the mail; body and html rules aimed at it
const URL_IN_CSS = /url\s*\(\s*(['"]?)\s*(?!data:)[^)]*\)/gi;
function sealMail(mail, prefs, pics) {
    const src = mail.html ? cleanHtml(mail.html, prefs) : `<body>${plainHtml(mail.text, prefs)}</body>`;
    const doc = new DOMParser().parseFromString(src, 'text/html');
    doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, form, link, meta, base, noscript, template, audio, video, input, button, select, textarea').forEach((n) => n.remove());
    // SVG and MathML pieces that can turn a link into script (an <animate> that sets href to javascript:) or bring in
    // other documents go too, matched by their own names whatever their case (2 Dec, security check)
    const BAD = new Set(['animate', 'set', 'animatetransform', 'animatemotion', 'discard', 'foreignobject', 'use', 'math', 'handler', 'listener']);
    for (const el of [...doc.querySelectorAll('*')])
        if (BAD.has(el.localName.toLowerCase()))
            el.remove();
    const css = [...doc.querySelectorAll('style')].map((n) => { const t = n.textContent || ''; n.remove(); return t; }).join('\n');
    for (const el of doc.body.querySelectorAll('*')) {
        for (const at of [...el.attributes]) {
            const n = at.name.toLowerCase(), v = at.value.trim();
            if (n.startsWith('on') || n === 'formaction' || n === 'srcdoc' || /^\s*(javascript|vbscript|data:text\/html)/i.test(v.replace(/[\u0000-\u001f]/g, '')))
                el.removeAttribute(at.name);
            else if (n === 'href' || n === 'xlink:href') {
                if (!['A', 'AREA'].includes(el.tagName) || !/^(https?:|mailto:|tel:|#)/i.test(v))
                    el.removeAttribute(at.name);
            }
            else if (n === 'src' || n === 'srcset' || n === 'background' || n === 'poster') {
                if (!/^data:image\//i.test(v) && !(pics && /^https?:/i.test(v)))
                    el.removeAttribute(at.name);
            }
            else if (n === 'style') {
                let t = v.replace(/position\s*:\s*fixed/gi, 'position:absolute');
                if (!pics)
                    t = t.replace(URL_IN_CSS, 'none');
                el.setAttribute('style', t);
            }
        }
        if (el.tagName === 'A') {
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
        }
    }
    let own = css.replace(/@import[^;]*;/gi, '').replace(/position\s*:\s*fixed/gi, 'position:absolute').replace(/(^|[\s,}])(html|body)(?=[\s,.{:#[])/gi, '$1.mb');
    if (!pics)
        own = own.replace(URL_IN_CSS, 'none');
    const base = `:host{display:block;position:relative;contain:layout paint;overflow:hidden;background:#fff;color:#1d1d24;touch-action:pan-y pinch-zoom}
.mb{font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text",Inter,system-ui,sans-serif;padding:${mail.html ? '12px 16px 16px' : '14px 16px 18px'};word-wrap:break-word;overflow-wrap:anywhere;text-align:left}
.mb img{max-width:100%;height:auto}.mb img:not([src]){display:none}.mb table{max-width:100%!important}.mb a{color:#1a7fd0}${prefs.quoteColors ? QUOTE_CSS.replace(/(^|})blockquote/g, '$1.mb blockquote') : ''}`;
    return `<style>${base}</style><style>${own}</style><div class="mb">${doc.body.innerHTML}</div>`;
}
function MailRead({ m, accounts, who, prefs, onBack, onNext, onAct, onMore }) {
    const [mail, setMail] = useState(() => keptKv(mailKey(m)) || null);
    const [err, setErr] = useState('');
    const [pics, setPics] = useState(() => !!prefs.images);
    const [busy, setBusy] = useState('');
    const actsRef = useRef(null);
    const readSlide = useSlide(onBack, onNext);
    const acc = accounts.find((a) => a.id === m.account);
    useEffect(() => {
        let gone = false;
        // kept on the phone: shown at once (and marked read on the server quietly); else fetched and kept
        readKv(mailKey(m)).then((had) => {
            if (gone)
                return;
            if (!m.seen && prefs.markRead === 'open')
                noteFlags(m, { seen: true });
            if (had) {
                setMail(had);
                if (!m.seen && prefs.markRead === 'open')
                    cloud({ action: 'flag', account: m.account, path: m.path, uid: m.uid, flag: 'seen', on: true }).catch(() => { });
                return;
            }
            cloud({ action: 'get', account: m.account, path: m.path, uid: m.uid, seen: prefs.markRead === 'open' }).then((j) => { keepMail(m, j); if (!gone)
                setMail(j); }, (e) => { if (!gone)
                setErr(e.message || 'Could not open this mail'); });
        });
        // After 3 s (the desktop's choice): read once it has been open that long
        const t = !m.seen && prefs.markRead === 'delay' ? setTimeout(() => { noteFlags(m, { seen: true }); cloud({ action: 'flag', account: m.account, path: m.path, uid: m.uid, flag: 'seen', on: true }).catch(() => { }); }, 3000) : 0;
        return () => { gone = true; clearTimeout(t); };
    }, []);
    // the mail is drawn in a sealed shadow root on the page itself, no frame (Alex, 26 Nov: "swipe right to go back does
    // not catch on the mail's body"): the iPhone kept a frame's touches to the frame, so a slide never reached the page.
    // Scripts, forms, frames and handlers are taken out; pictures and CSS from the web only after Show Images.
    const bodyRef = useRef(null);
    useEffect(() => {
        const host = bodyRef.current;
        if (!host || !mail)
            return;
        const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
        root.innerHTML = sealMail(mail, prefs, pics);
        const box = root.querySelector('.mb');
        // a mail wider than the screen (tables of a fixed 600 or 700 px) is drawn smaller to fit whole, as Apple's Mail does
        const fit = () => {
            box.style.zoom = '';
            const W = host.clientWidth, sw = box.scrollWidth;
            if (W > 0 && sw > W + 2)
                box.style.zoom = String(Math.max(0.3, W / sw));
        };
        fit();
        const imgs = [...root.querySelectorAll('img')];
        imgs.forEach((i) => i.addEventListener('load', fit, { once: true }));
        const click = (e) => {
            const a = e.composedPath().find((n) => n.tagName === 'A' && n.getAttribute?.('href'));
            if (!a)
                return;
            const href = a.getAttribute('href');
            if (href.startsWith('#')) {
                e.preventDefault();
                return;
            }
            if (prefs.cleanLinks && /^https?:/i.test(href))
                a.setAttribute('href', cleanLink(href));
        };
        root.addEventListener('click', click, true);
        return () => root.removeEventListener('click', click, true);
    }, [mail, pics]);
    const getFile = async (f) => {
        setBusy(`f${f.i}`);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const r = await fetch(`${SUPABASE_URL}/functions/v1/roarmail-cloud`, { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'file', account: m.account, path: m.path, uid: m.uid, i: f.i }) });
            if (!r.ok)
                throw new Error('Could not get the file');
            const blob = await r.blob();
            const file = new File([blob], f.name, { type: f.mime });
            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file] }).catch(() => { });
            }
            else {
                const u = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = u;
                a.download = f.name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(u), 6e4);
            }
        }
        catch (e) {
            setErr(e.message || 'Could not get the file');
        }
        setBusy('');
    };
    const from = mail?.from || m.from;
    const w = who(from);
    return (_jsxs("div", { className: "rmx rmx-rd", ...readSlide, children: [_jsx(Crumb, { title: m.subject || '(no subject)', onBack: onBack }), _jsxs("article", { className: "rmx-mail", children: [_jsxs("div", { className: "rmx-mh", children: [_jsx(Avatar, { src: w.photo, name: w.name || '?', size: 42 }), _jsxs("span", { className: "rmx-mw", children: [_jsx("b", { children: w.name }), _jsx("small", { children: from?.address }), mail?.to?.length > 0 && _jsxs("small", { children: ["To: ", mail.to.map((a) => who(a).name).join(', ')] })] }), _jsx("em", { children: when(mail?.date || m.date) })] }), !mail && !err && _jsx("p", { className: "muted", children: "Opening\u2026" }), mail && mail.html && !pics && /<img[^>]+src=["']?https?:/i.test(mail.html) && (_jsxs("button", { type: "button", className: "pill-btn rmx-pics", onClick: () => setPics(true), children: [MAIL_I.img, "Show Images"] })), mail && _jsx("div", { ref: bodyRef, className: "rmx-frame rmx-body" }), mail?.files?.length > 0 && (_jsx("div", { className: "rmx-files", children: mail.files.map((f) => (_jsxs("button", { type: "button", className: "rmx-att", onClick: () => getFile(f), disabled: busy === `f${f.i}`, children: [_jsx("span", { className: "rmx-ext", children: (f.name.split('.').pop() || '').slice(0, 4).toUpperCase() }), _jsxs("span", { className: "rmx-aw", children: [_jsx("b", { children: f.name }), _jsx("small", { children: busy === `f${f.i}` ? 'Getting it…' : sizeOf(f.size) })] }), _jsx("i", { className: "rmx-dl", children: I.download })] }, f.i))) })), err && _jsx("p", { className: "rmx-note", children: err })] }), _jsxs("div", { className: "rmx-acts", ref: actsRef, children: [_jsx("button", { type: "button", className: "round", onClick: () => onAct('reply'), "aria-label": "Reply", title: "Reply", children: MAIL_I.reply }), _jsx("button", { type: "button", className: "round", onClick: () => onAct('forward'), "aria-label": "Forward", title: "Forward", children: MAIL_I.forward }), _jsx("button", { type: "button", className: `round${m.flagged ? ' rmx-on' : ''}`, onClick: () => onAct('star'), "aria-label": "Star", title: "Star", children: m.flagged ? MAIL_I.starF : MAIL_I.star }), _jsx("button", { type: "button", className: "round", onClick: () => onAct('archive'), "aria-label": "Archive", title: "Archive", children: MAIL_I.archive }), _jsx("button", { type: "button", className: "round rmx-del", onClick: () => onAct('trash'), "aria-label": "Delete", title: "Delete", children: MAIL_I.trash }), _jsx("button", { type: "button", className: "round", onClick: () => { const r = actsRef.current?.getBoundingClientRect(); onMore(r ? { top: r.top, bottom: r.top } : null); }, "aria-label": "More", title: "More", children: I.more })] })] }));
}
// ---- writing: a new mail, a reply, a forward (Alex, 24 Nov: "I found nowhere to make a new mail"), sent from the
// account itself through roarmail-cloud --------------------------------------------------------------------------------
const parseAddrs = (s) => String(s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^(.*)<([^>]+)>$/);
    return m ? { name: m[1].trim().replace(/^"|"$/g, ''), address: m[2].trim() } : { name: '', address: x };
});
const fmtAddrs = (l) => (l || []).map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(', ');
const esc = (t) => String(t || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const okAddr = (a) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(a.address);
/* Contacts inside ROARMAIL (Alex, 25 Nov, "all together"): everyone with an email in the address book, RoarMail's own
   contacts and whoever wrote to me in the mail kept on this phone, one row each; a tap writes them a new mail */
// ---- Add Account, in RoarMe itself (Alex, 25 Nov: sample https://claude.ai/artifact/RJeD4N28wVHkkhxZPJmLt3, "Το 1 ναι") ----
// Import from RoarMail first (RoarMail on the computer asks Allow, then sends the accounts), then each service with its
// logo and the exact steps it asks for. The password is checked against the mail server and kept in RoarMe's vault by
// roarmail-cloud ('add'); Microsoft signs in on its own page with a short code ('msStart' / 'msPoll').
const LOGO = {
    gmail: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("rect", { width: "48", height: "48", fill: "#fff" }), _jsx("path", { d: "M9 15v20h6V22l9 7 9-7v13h6V15l-3-2-12 9-12-9z", fill: "#ea4335" }), _jsx("path", { d: "M9 15v20h6V22z", fill: "#4285f4" }), _jsx("path", { d: "M33 22v13h6V15z", fill: "#34a853" }), _jsx("path", { d: "M39 15l-3-2-3 2.3V22z", fill: "#fbbc04" }), _jsx("path", { d: "M9 15l3-2 3 2.3V22z", fill: "#c5221f" })] }),
    icloud: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("defs", { children: _jsxs("linearGradient", { id: "rma-ic", x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0", stopColor: "#5fc3fb" }), _jsx("stop", { offset: "1", stopColor: "#1b8cf0" })] }) }), _jsx("rect", { width: "48", height: "48", fill: "url(#rma-ic)" }), _jsx("path", { d: "M16 32h17a6 6 0 0 0 .6-12 8 8 0 0 0-15.3-1.6A6.8 6.8 0 0 0 16 32z", fill: "#fff" })] }),
    outlook: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("rect", { width: "48", height: "48", fill: "#0a64c9" }), _jsx("rect", { x: "22", y: "13", width: "17", height: "22", rx: "2", fill: "#4fa3f5" }), _jsx("path", { d: "M22 18l8.5 6 8.5-6", stroke: "#0a64c9", strokeWidth: "2", fill: "none" }), _jsx("rect", { x: "9", y: "15", width: "17", height: "18", rx: "2.5", fill: "#fff" }), _jsx("ellipse", { cx: "17.5", cy: "24", rx: "4.4", ry: "5.4", fill: "none", stroke: "#0a64c9", strokeWidth: "2.6" })] }),
    yahoo: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("rect", { width: "48", height: "48", fill: "#6001d2" }), _jsx("path", { d: "M11 16h6l4.5 9 4.5-9h6l-8 15v6h-5v-6z", fill: "#fff" }), _jsx("circle", { cx: "35", cy: "33.5", r: "2.6", fill: "#fff" }), _jsx("path", { d: "M33.5 14h4l-1.2 15h-1.6z", fill: "#fff" })] }),
    aol: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("rect", { width: "48", height: "48", fill: "#111" }), _jsx("text", { x: "24", y: "29.5", textAnchor: "middle", fontFamily: "Arial, Helvetica, sans-serif", fontWeight: "700", fontSize: "15", fill: "#fff", children: "Aol." })] }),
    other: _jsxs("svg", { viewBox: "0 0 48 48", children: [_jsx("rect", { width: "48", height: "48", fill: "#8e8e96" }), _jsx("rect", { x: "11", y: "15", width: "26", height: "18", rx: "3", fill: "none", stroke: "#fff", strokeWidth: "2.4" }), _jsx("path", { d: "M12 17l12 8.5L36 17", fill: "none", stroke: "#fff", strokeWidth: "2.4", strokeLinejoin: "round" })] }),
};
const PROV = {
    gmail: { n: 'Gmail', sub: 'Google Mail and Google Workspace', word: 'app password', where: 'Google', url: 'https://myaccount.google.com/apppasswords', btn: 'Open Google App Passwords', ph: 'name@gmail.com',
        steps: ['Turn on 2-Step Verification in your Google Account.', 'Open App Passwords, name it RoarMe and press Create.', 'Copy the 16 letters and paste them below.'] },
    icloud: { n: 'iCloud Mail', sub: 'icloud.com, me.com, mac.com', word: 'app-specific password', where: 'Apple', url: 'https://account.apple.com/account/manage', btn: 'Open Apple Account', ph: 'name@icloud.com',
        steps: ['Sign in at account.apple.com.', 'Sign-In and Security > App-Specific Passwords > +, name it RoarMe.', 'Copy the password and paste it below.'] },
    outlook: { n: 'Outlook', sub: 'Outlook.com, Hotmail, Live, Office 365', ms: true },
    yahoo: { n: 'Yahoo Mail', sub: 'yahoo.com, ymail.com', word: 'app password', where: 'Yahoo', url: 'https://login.yahoo.com/account/security', btn: 'Open Yahoo Security', ph: 'name@yahoo.com',
        steps: ['Open Account Security in Yahoo.', 'Generate app password, name it RoarMe.', 'Copy it and paste it below.'] },
    aol: { n: 'AOL Mail', sub: 'aol.com', word: 'app password', where: 'AOL', url: 'https://login.aol.com/account/security', btn: 'Open AOL Security', ph: 'name@aol.com',
        steps: ['Open Account Security in AOL.', 'Generate app password, name it RoarMe.', 'Copy it and paste it below.'] },
    other: { n: 'Other Mail', sub: 'Any address with IMAP, your own domain too', other: true },
};
const ADD_I = {
    key: s(_jsxs(_Fragment, { children: [_jsx("circle", { cx: "8", cy: "15", r: "4" }), _jsx("path", { d: "M11 12l8-8M16 7l2.5 2.5M14 9l2 2" })] })),
    link: s(_jsx("path", { d: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" })),
    laptop: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "4", y: "5", width: "16", height: "11", rx: "2" }), _jsx("path", { d: "M2 19h20" })] })),
    eye: s(_jsxs(_Fragment, { children: [_jsx("path", { d: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" }), _jsx("circle", { cx: "12", cy: "12", r: "3" })] })),
    check: s(_jsx("path", { d: "M5 12.5l4.5 4.5L19 7.5" })),
    copy: s(_jsxs(_Fragment, { children: [_jsx("rect", { x: "8", y: "8", width: "12", height: "12", rx: "2.5" }), _jsx("path", { d: "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" })] })),
    plus: s(_jsx("path", { d: "M12 5v14M5 12h14" })),
};
const MS_LOGO = _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", "aria-hidden": "true", children: [_jsx("rect", { x: "3", y: "3", width: "8.5", height: "8.5", fill: "#f25022" }), _jsx("rect", { x: "12.5", y: "3", width: "8.5", height: "8.5", fill: "#7fba00" }), _jsx("rect", { x: "3", y: "12.5", width: "8.5", height: "8.5", fill: "#00a4ef" }), _jsx("rect", { x: "12.5", y: "12.5", width: "8.5", height: "8.5", fill: "#ffb900" })] });
const hostPort = (v, def) => { const m = String(v || '').trim().toLowerCase().match(/^([a-z0-9.-]+)\s*(?::\s*(\d+))?$/); return m ? { host: m[1], port: Number(m[2]) || def } : null; };
/** the row at the foot of Mailboxes (and of a single account's folders) */
export function AddAccountRow({ onClick }) {
    return (_jsxs("button", { type: "button", className: "room rmx-accrow rma-addrow", onClick: onClick, children: [_jsx("span", { className: "av rma-plus", children: ADD_I.plus }), _jsx("span", { className: "room-main", children: _jsx("span", { className: "room-top", children: _jsx("strong", { children: "Add Account" }) }) })] }));
}
function AddAccount({ setup, on, onBack, onDone }) {
    const [view, setView] = useState({ v: 'list' }); // list · prov {k} · imp · wait {t, ask?} · done {t}
    const [form, setForm] = useState({});
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [ms, setMs] = useState(null);
    const [pick, setPick] = useState({});
    const [shown, setShown] = useState(false);
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);
    const go = (v) => { setErr(''); setForm({}); setShown(false); setMs(null); setView(v); };
    useMailBack(() => { if (view.v === 'list' || view.v === 'done')
        onBack();
    else if (view.v === 'wait' && view.ask)
        cancelAsk();
    else
        go({ v: 'list' }); });
    const fromPc = (setup?.accounts || []).filter((a) => !a.own);
    const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
    const finish = (t) => { if (alive.current)
        setView({ v: 'done', t }); };
    // Other Mail: the servers found for the address as soon as it is written
    const detected = useRef('');
    const detect = async () => {
        const em = String(form.em || '').trim().toLowerCase();
        if (!/@.+\./.test(em) || detected.current === em)
            return;
        detected.current = em;
        try {
            const j = await cloud({ action: 'detect', email: em });
            const c = j.cfg;
            if (c && alive.current)
                setForm((f) => ({ ...f, in: f.in || `${c.imap_host}:${c.imap_port}`, out: f.out || `${c.smtp_host}:${c.smtp_port}` }));
        }
        catch { /* they write them */ }
    };
    const connect = async () => {
        const k = view.k, p = PROV[k];
        const em = String(form.em || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
            setErr('Write the whole email address.');
            return;
        }
        const body = { action: 'add', email: em, password: form.pw || '' };
        if (p.other) {
            const i = hostPort(form.in, 993), o = hostPort(form.out, 465);
            if (!i) {
                setErr('Write the incoming server, like imap.domain.com.');
                return;
            }
            body.cfg = { imap_host: i.host, imap_port: i.port, smtp_host: o?.host || '', smtp_port: o?.port || 465, smtp_tls: (o?.port || 465) === 465 ? 'tls' : 'starttls' };
        }
        setBusy(true);
        setErr('');
        try {
            const j = await cloud(body);
            if (!alive.current)
                return;
            if (j.ok) {
                await onDone(false);
                finish([`${p.n} is in ROARMAIL`, 'Your mail starts coming in now.']);
            }
            else
                setErr(j.error || 'That did not work.');
        }
        catch (e) {
            if (alive.current)
                setErr(e.message || 'That did not work.');
        }
        finally {
            if (alive.current)
                setBusy(false);
        }
    };
    // Microsoft: a short code, typed on Microsoft's own page; RoarMe asks every few seconds until it is signed in
    const msGo = async () => {
        setErr('');
        setBusy(true);
        try {
            const d = await cloud({ action: 'msStart' });
            if (!alive.current)
                return;
            setMs(d);
            setBusy(false);
            try {
                await navigator.clipboard?.writeText(d.code);
            }
            catch { /* shown anyway */ }
            const until = Date.now() + d.expires * 1e3;
            while (alive.current && Date.now() < until) {
                await new Promise((r) => setTimeout(r, d.every * 1e3));
                if (!alive.current)
                    return;
                let j;
                try {
                    j = await cloud({ action: 'msPoll', device: d.device });
                }
                catch (e) {
                    j = { ok: false, error: e.message };
                }
                if (j.pending)
                    continue;
                if (!alive.current)
                    return;
                if (j.ok) {
                    await onDone(false);
                    finish(['Outlook is in ROARMAIL', 'Your mail starts coming in now.']);
                }
                else {
                    setMs(null);
                    setErr(j.error || 'The sign-in did not finish.');
                }
                return;
            }
            if (alive.current) {
                setMs(null);
                setErr('The code expired. Start again.');
            }
        }
        catch (e) {
            if (alive.current) {
                setBusy(false);
                setErr(e.message || 'Microsoft did not answer.');
            }
        }
    };
    // Import: an ask RoarMail on the computer answers with Allow (it checks every minute)
    const askRef = useRef(null);
    const cancelAsk = async () => { const id = askRef.current; askRef.current = null; if (id)
        await supabase.from('roarmail_cloud_asks').delete().eq('id', id); go({ v: 'imp' }); };
    const bring = async () => {
        const ids = fromPc.filter((a) => pick[a.id]).map((a) => a.id);
        if (!ids.length)
            return;
        setBusy(true);
        setErr('');
        const { data, error } = await supabase.from('roarmail_cloud_asks').insert({ accounts: ids }).select('id').single();
        setBusy(false);
        if (error || !data) {
            setErr(error?.message || 'The ask did not go.');
            return;
        }
        askRef.current = data.id;
        const n = ids.length;
        setView({ v: 'wait', ask: data.id, t: ['Allow it on your computer', `RoarMail on your computer asks to send ${n} ${n > 1 ? 'accounts' : 'account'} to RoarMe. Press Allow there. RoarMail has to be open.`] });
        const t0 = Date.now();
        while (alive.current && askRef.current === data.id && Date.now() - t0 < 10 * 60e3) {
            await new Promise((r) => setTimeout(r, 3000));
            const { data: a } = await supabase.from('roarmail_cloud_asks').select('state, error').eq('id', data.id).maybeSingle();
            if (!alive.current || askRef.current !== data.id)
                return;
            if (!a)
                return;
            if (a.state === 'done') {
                askRef.current = null;
                setPick({});
                await onDone(false);
                finish([`${n > 1 ? `${n} accounts are` : 'The account is'} in ROARMAIL`, a.error || 'Your mail starts coming in now.']);
                return;
            }
            if (a.state === 'declined') {
                askRef.current = null;
                setView({ v: 'imp' });
                setErr('RoarMail on the computer did not allow it.');
                return;
            }
        }
    };
    const fl = (id, lab, ph, type = 'text', extra = {}) => (_jsxs("div", { className: "rma-fl", children: [_jsx("label", { htmlFor: `rma-${id}`, children: lab }), _jsx("input", { id: `rma-${id}`, type: type === 'password' && shown ? 'text' : type, placeholder: ph, value: form[id] || '', onChange: set(id), autoComplete: "off", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, ...extra }), type === 'password' && _jsx("button", { type: "button", className: "rma-eye", "aria-label": shown ? 'Hide password' : 'Show password', onClick: () => setShown((v) => !v), children: ADD_I.eye })] }));
    const goBtn = (label, fn, ok = true) => _jsx("button", { type: "button", className: "rma-go", disabled: !ok || busy, onClick: fn, children: busy ? _jsx("span", { className: "rma-spin" }) : label });
    let body;
    if (view.v === 'list') {
        body = _jsxs(_Fragment, { children: [_jsx("div", { className: "rma-h2", children: "Add Account" }), fromPc.length > 0 && (_jsxs("div", { className: "rma-box", children: [_jsxs("div", { className: "rma-imp", children: [_jsx("span", { className: "rma-imp-ic", children: ADD_I.laptop }), _jsxs("span", { className: "rma-imp-t", children: [_jsxs("b", { children: ["Import from ", _jsx("span", { className: "rma-gold", children: "ROAR" }), _jsx("i", { children: "MAIL" })] }), _jsx("small", { children: "Bring the accounts you set up in RoarMail on your computer. No passwords to type here." })] })] }), _jsx("div", { className: "rma-pad", children: goBtn('Import', () => go({ v: 'imp' })) })] })), fromPc.length > 0 && _jsx("div", { className: "rma-cap", children: "Or add one here" }), _jsx("div", { className: "rma-box", children: Object.entries(PROV).map(([k, p]) => (_jsxs("button", { type: "button", className: "rma-rw", onClick: () => go({ v: 'prov', k }), children: [_jsx("span", { className: "rma-logo", children: LOGO[k] }), _jsxs("span", { className: "rma-t", children: [_jsx("b", { children: p.n }), _jsx("small", { children: p.sub })] }), _jsx("i", { className: "rmx-chev", children: MAIL_I.chev })] }, k))) })] });
    }
    else if (view.v === 'prov') {
        const k = view.k, p = PROV[k];
        const top = _jsxs("div", { className: "rma-center", children: [_jsx("span", { className: "rma-logo rma-big", children: LOGO[k] }), _jsx("div", { className: "rma-h2", children: p.n })] });
        if (p.ms) {
            body = _jsxs(_Fragment, { children: [top, !ms && _jsxs(_Fragment, { children: [_jsx("p", { className: "rma-lead", children: "Microsoft signs you in on its own page. RoarMe never sees your password." }), _jsx("button", { type: "button", className: "rma-go rma-ms", disabled: busy, onClick: msGo, children: busy ? _jsx("span", { className: "rma-spin" }) : _jsxs(_Fragment, { children: [MS_LOGO, "Sign in with Microsoft"] }) }), _jsx("p", { className: "rma-note", children: "Works for Outlook.com, Hotmail, Live and work or school accounts on Office 365." })] }), ms && _jsxs("div", { className: "rma-box rma-code", children: [_jsx("small", { children: "Your code" }), _jsx("b", { children: ms.code }), _jsxs("button", { type: "button", className: "rma-ghost", onClick: () => { navigator.clipboard?.writeText(ms.code).catch(() => { }); }, children: [ADD_I.copy, "Copy the Code"] }), _jsxs("a", { className: "rma-go", href: ms.url, target: "_blank", rel: "noreferrer", children: [ADD_I.link, "Open Microsoft"] }), _jsx("p", { className: "rma-note", children: "Paste the code on Microsoft's page and sign in. RoarMe goes on by itself." }), _jsx("span", { className: "rma-spin rma-spin-d" })] })] });
        }
        else if (p.other) {
            body = _jsxs(_Fragment, { children: [top, _jsx("p", { className: "rma-lead", children: "Write your address and password. RoarMe finds the servers for most providers by itself." }), _jsxs("div", { className: "rma-box", children: [fl('em', 'Email', 'name@domain.com', 'email', { onBlur: detect, inputMode: 'email' }), fl('pw', 'Password', 'Required', 'password')] }), _jsx("div", { className: "rma-cap", children: "Servers" }), _jsxs("div", { className: "rma-box", children: [fl('in', 'Incoming', 'imap.domain.com:993', 'text', { onFocus: detect }), fl('out', 'Outgoing', 'smtp.domain.com:465')] }), _jsx("p", { className: "rma-note", children: "Outgoing mail from RoarMe goes on port 465 (SSL)." }), err && _jsx("p", { className: "rma-err", children: err }), goBtn('Connect', connect, form.em && form.pw)] });
        }
        else {
            body = _jsxs(_Fragment, { children: [top, _jsxs("div", { className: "rma-box rma-hint", children: [_jsxs("b", { children: [ADD_I.key, p.n, " asks for an ", p.word] }), _jsxs("p", { children: ["Not your usual password. ", p.where, " makes one just for RoarMe, and you can take it back at any time."] }), _jsx("ol", { className: "rma-steps", children: p.steps.map((x, i) => _jsxs("li", { children: [_jsx("span", { children: i + 1 }), x] }, i)) }), _jsxs("a", { className: "rma-ghost", href: p.url, target: "_blank", rel: "noreferrer", children: [ADD_I.link, p.btn] })] }), _jsxs("div", { className: "rma-box", children: [fl('em', 'Email', p.ph, 'email', { inputMode: 'email' }), fl('pw', 'Password', p.word, 'password')] }), err && _jsx("p", { className: "rma-err", children: err }), goBtn('Connect', connect, form.em && form.pw)] });
        }
        if (p.ms && err)
            body = _jsxs(_Fragment, { children: [body, _jsx("p", { className: "rma-err", children: err })] });
    }
    else if (view.v === 'imp') {
        const n = fromPc.filter((a) => pick[a.id]).length;
        body = _jsxs(_Fragment, { children: [_jsx("div", { className: "rma-h2", children: "Import" }), _jsx("p", { className: "rma-lead", children: "Your accounts in RoarMail on the computer. Pick the ones to bring here." }), _jsx("div", { className: "rma-box", children: fromPc.map((a) => {
                        const inRm = on?.has(a.id);
                        return (_jsxs("button", { type: "button", className: "rma-rw", disabled: inRm, onClick: () => setPick((x) => ({ ...x, [a.id]: !x[a.id] })), children: [_jsx(AccPic, { a: a, size: 36 }), _jsxs("span", { className: "rma-t", children: [_jsx("b", { children: a.name }), _jsx("small", { children: a.email })] }), inRm ? _jsxs("span", { className: "rma-in", children: [ADD_I.check, "In RoarMe"] }) : _jsx("span", { className: `rma-tick${pick[a.id] ? ' on' : ''}`, children: ADD_I.check })] }, a.id));
                    }) }), err && _jsx("p", { className: "rma-err", children: err }), goBtn(n ? `Bring ${n} ${n > 1 ? 'Accounts' : 'Account'}` : 'Pick an Account', bring, n > 0), _jsx("p", { className: "rma-note", children: "RoarMail on the computer asks you to allow it, then sends them over. Passwords travel sealed and are kept in RoarMe's vault." })] });
    }
    else if (view.v === 'wait') {
        body = _jsxs("div", { className: "rma-box rma-wait", children: [_jsx("span", { className: "rma-spin rma-spin-d" }), _jsx("b", { children: view.t[0] }), _jsx("p", { children: view.t[1] }), view.ask && _jsx("button", { type: "button", className: "rma-ghost", onClick: cancelAsk, children: "Cancel" })] });
    }
    else {
        body = _jsxs(_Fragment, { children: [_jsx("div", { className: "rma-done", children: ADD_I.check }), _jsxs("div", { className: "rma-center", children: [_jsx("div", { className: "rma-h2", children: view.t[0] }), _jsx("p", { className: "rma-lead", children: view.t[1] })] }), _jsx("button", { type: "button", className: "rma-go", onClick: onBack, children: "Done" })] });
    }
    return _jsx("div", { className: "rmx rma", children: body }, view.v + (view.k || ''));
}
function MailContacts({ who, setup, me, book, onBack, onWrite }) {
    const [q, setQ] = useState('');
    const [extra, setExtra] = useState([]);
    useEffect(() => { readKv('ml:all|inbox').then((v) => { if (v?.rows)
        setExtra(v.rows); }, () => { }); }, []);
    const list = useMemo(() => {
        const m = new Map();
        const add = (email, name) => { const e = String(email || '').trim().toLowerCase(); if (!e || !e.includes('@') || /no[-_.]?reply|mailer-daemon|notifications?@|bounce/.test(e))
            return; if (!m.has(e))
            m.set(e, name || ''); };
        for (const e of book || keptBook(me?.id))
            for (const x of e.emails || [])
                add(x.value, entryName(e));
        for (const [e, n] of Object.entries(setup?.contacts || {}))
            add(e, n);
        const rows = [...extra];
        for (const v of listCache.values())
            rows.push(...(v.rows || []));
        for (const r of rows)
            add(r.from?.address, r.from?.name);
        return [...m.entries()].map(([email, name]) => { const w = who({ address: email, name }); return { email, name: w.name || name || email, photo: w.photo, book: w.book }; })
            .sort((a, b) => (b.book - a.book) || a.name.localeCompare(b.name));
    }, [who, setup, book, me, extra]);
    const ql = q.trim().toLowerCase();
    const shown = ql ? list.filter((c) => c.name.toLowerCase().includes(ql) || c.email.includes(ql)) : list;
    return (_jsxs("div", { className: "rmx rmx-ct", children: [_jsx(Crumb, { title: "Contacts", onBack: onBack, end: _jsx("span", { className: "rmx-ct-n", children: list.length }) }), _jsxs("label", { className: "search rmx-ct-search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search name or email", autoCapitalize: "off", autoCorrect: "off", spellCheck: false })] }), !shown.length && _jsx("p", { className: "rmx-ct-empty", children: ql ? 'Nobody found.' : 'No email contacts yet.' }), _jsx("div", { className: "rooms rmx-ct-list", children: shown.slice(0, 400).map((c) => (_jsxs("button", { type: "button", className: "room rmx-ct-row", onClick: () => onWrite(c.email), children: [_jsx(Avatar, { src: c.photo, name: c.name, size: 42 }), _jsxs("span", { className: "room-main", children: [_jsx("span", { className: "room-top", children: _jsx("strong", { children: c.name }) }), _jsx("span", { className: "room-bottom", children: _jsx("span", { className: "room-prev", children: c.email }) })] }), _jsx("i", { className: "rmx-ct-go", children: MAIL_I.compose })] }, c.email))) })] }));
}
// a mail waiting for its Undo, and the bar that shows it (mounted once by MailView)
let pendingSend = null;
function laterSend(job, secs, again) {
    const p = { job, again, until: Date.now() + secs * 1000, t: 0 };
    p.t = setTimeout(async () => {
        if (pendingSend === p)
            pendingSend = null;
        tell('roarme-mail-undo', null);
        try {
            await cloud(job);
            tell('roarme-mail-sent', job.account);
            tell('roarme-mail-toast', 'Sent');
        }
        catch (e) {
            tell('roarme-mail-toast', e.message || 'Not sent');
            tell('roarme-mail-reopen', again);
        }
    }, secs * 1000);
    pendingSend = p;
    tell('roarme-mail-undo', p);
}
function UndoBar() {
    const [p, setP] = useState(pendingSend);
    const [msg, setMsg] = useState('');
    const [, tick] = useState(0);
    useEffect(() => {
        const f = (e) => setP(e.detail);
        const g = (e) => { setMsg(e.detail); setTimeout(() => setMsg((x) => (x === e.detail ? '' : x)), 2600); };
        window.addEventListener('roarme-mail-undo', f);
        window.addEventListener('roarme-mail-toast', g);
        return () => { window.removeEventListener('roarme-mail-undo', f); window.removeEventListener('roarme-mail-toast', g); };
    }, []);
    useEffect(() => { if (!p)
        return undefined; const t = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(t); }, [p]);
    if (!p && !msg)
        return null;
    const undo = () => { clearTimeout(p.t); pendingSend = null; setP(null); tell('roarme-mail-reopen', p.again); };
    const left = p ? Math.max(1, Math.ceil((p.until - Date.now()) / 1000)) : 0;
    return createPortal(_jsx("div", { className: "toast rmx-undo", children: p ? _jsxs(_Fragment, { children: [_jsxs("span", { children: ["Sending in ", left, " s"] }), _jsx("button", { type: "button", className: "pill-btn", onClick: undo, children: "Undo" })] }) : _jsx("span", { children: msg }) }), document.body);
}
function Compose({ init, accounts, on, setup, who, abook, onClose }) {
    const prefs = usePrefs();
    const usable = accounts.filter((a) => on?.has(a.id));
    const m = init.m;
    const pickFrom = () => (m && on?.has(m.account) ? m.account : init.account && on?.has(init.account) ? init.account : prefs.defAcc && on?.has(prefs.defAcc) ? prefs.defAcc : usable[0]?.id || '');
    const [from, setFrom] = useState(pickFrom);
    const [mail, setMail] = useState(() => (m ? keptKv(mailKey(m)) || null : null));
    const [to, setTo] = useState('');
    const [cc, setCc] = useState('');
    const [bcc, setBcc] = useState('');
    const [moreFields, setMoreFields] = useState(false);
    const [pickOpen, setPickOpen] = useState(false);
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [files, setFiles] = useState([]);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const filled = useRef(false);
    const typed = useRef(false);
    const sigOf = (id) => (prefs.signature ? htmlText(setup.signature?.[id] || '').trim() : '');
    useEffect(() => { if (m && !mail)
        cloud({ action: 'get', account: m.account, path: m.path, uid: m.uid, seen: false }).then((j) => { keepMail(m, j); setMail(j); }, (e) => setErr(e.message || 'Could not read the mail')); }, []);
    // the fields of a reply or a forward, once the mail is here
    useEffect(() => {
        if (filled.current)
            return;
        if (init.draft) {
            const d = init.draft;
            filled.current = true;
            typed.current = true;
            setTo(d.to);
            setCc(d.cc);
            setBcc(d.bcc);
            setSubject(d.subject);
            setBody(d.body);
            setFiles(d.files || []);
            if (d.from)
                setFrom(d.from);
            if (d.cc || d.bcc)
                setMoreFields(true);
            return;
        }
        if (init.mode === 'new') {
            filled.current = true;
            if (init.to)
                setTo(init.to);
            const sg = sigOf(from);
            setBody(sg ? `\n\n${sg}` : '');
            return;
        }
        if (!mail)
            return;
        filled.current = true;
        const mine = new Set(accounts.map((a) => String(a.email).toLowerCase()));
        const sg = sigOf(from);
        const plain = (mail.text || htmlText(mail.html)).trim();
        const fromWho = mail.from ? (mail.from.name ? `${mail.from.name} <${mail.from.address}>` : mail.from.address) : '';
        const dt = new Date(mail.date || m.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
        if (init.mode === 'forward') {
            setSubject(/^fwd?:/i.test(mail.subject || '') ? mail.subject : `Fwd: ${mail.subject || ''}`);
            setBody(`\n\n${sg ? `${sg}\n\n` : ''}---------- Forwarded message ----------\nFrom: ${fromWho}\nDate: ${dt}\nSubject: ${mail.subject || ''}\nTo: ${fmtAddrs(mail.to)}\n\n${plain}`);
        }
        else {
            const back = mail.replyTo?.length ? mail.replyTo : mail.from ? [mail.from] : [];
            setTo(fmtAddrs(back));
            if (init.mode === 'replyAll') {
                const seen = new Set(back.map((a) => a.address.toLowerCase()));
                const rest = [...(mail.to || []), ...(mail.cc || [])].filter((a) => { const k = a.address.toLowerCase(); if (mine.has(k) || seen.has(k))
                    return false; seen.add(k); return true; });
                if (rest.length) {
                    setCc(fmtAddrs(rest));
                    setMoreFields(true);
                }
            }
            setSubject(/^re:/i.test(mail.subject || '') ? mail.subject : `Re: ${mail.subject || ''}`);
            setBody(`\n\n${sg ? `${sg}\n\n` : ''}${prefs.quote ? `On ${dt}, ${mail.from?.name || mail.from?.address || ''} wrote:\n${plain.split('\n').map((l) => `> ${l}`).join('\n')}` : ''}`);
        }
    }, [mail]);
    const addFiles = async (list) => {
        const got = [];
        for (const f of list) {
            const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ok(''); r.readAsDataURL(f); });
            got.push({ name: f.name, mime: f.type || 'application/octet-stream', size: f.size, b64 });
        }
        setFiles((x) => [...x, ...got]);
    };
    const total = files.reduce((a, f) => a + f.size, 0);
    const book = useMemo(() => {
        const l = new Map();
        for (const e of abook || [])
            for (const x of e.emails || []) {
                const k = String(x.value || '').trim().toLowerCase();
                if (k)
                    l.set(k, entryName(e));
            }
        for (const [e, n] of Object.entries(setup.contacts || {}))
            if (!l.has(e))
                l.set(e, n);
        return [...l.entries()].sort((a, b) => String(a[1] || a[0]).localeCompare(String(b[1] || b[0]))).slice(0, 800);
    }, [setup, abook]);
    const send = async () => {
        const T = parseAddrs(to), C = parseAddrs(cc), B = parseAddrs(bcc);
        const bad = [...T, ...C, ...B].find((a) => !okAddr(a));
        if (bad) {
            setErr(`“${bad.address}” is not an address.`);
            return;
        }
        if (!T.length && !C.length && !B.length) {
            setErr('Add who it goes to.');
            return;
        }
        if (total > 18e6) {
            setErr('The files are too big together (18 MB at most).');
            return;
        }
        const acc = accounts.find((a) => a.id === from);
        if (!acc) {
            setErr('Choose the account it goes from.');
            return;
        }
        const reply = (init.mode === 'reply' || init.mode === 'replyAll') && mail;
        const job = {
            action: 'send', account: from, fromName: acc.display || '', to: T, cc: C, bcc: B, subject, text: body,
            html: `<div style="white-space:pre-wrap">${esc(body)}</div>`,
            inReplyTo: reply ? mail.msgid || '' : '', references: reply ? mail.msgid || '' : '',
            sent: setup.folders.find((f) => f.account === from && f.role === 'sent')?.path || '',
            replyOf: reply && m.account === from ? { path: m.path, uid: m.uid } : null,
            forwardOf: init.mode === 'forward' && m ? { account: m.account, path: m.path, uid: m.uid } : null,
            files: files.map(({ name, mime, b64 }) => ({ name, mime, b64 })),
        };
        // Undo Send (the desktop's own, Settings > ROARMAIL > Writing): the window goes at once, the mail waits a few
        // seconds with Undo, which brings the window back as it was
        const secs = Number(prefs.undoSend) || 0;
        if (secs > 0) {
            onClose(true);
            laterSend(job, secs, { ...init, draft: { to, cc, bcc, subject, body, files, from } });
            return;
        }
        setBusy(true);
        setErr('');
        try {
            await cloud(job);
            onClose(true);
            tell('roarme-mail-sent', from);
        }
        catch (e) {
            setErr(e.message || 'Not sent');
        }
        setBusy(false);
    };
    const close = () => { if (typed.current && !window.confirm('Discard this mail?'))
        return; onClose(); };
    const title = init.mode === 'forward' ? 'Forward' : init.mode === 'reply' || init.mode === 'replyAll' ? 'Reply' : 'New Mail';
    const t = (set) => (e) => { typed.current = true; set(e.target.value); };
    const ready = !busy && usable.length && (to.trim() || cc.trim() || bcc.trim());
    const fromAcc = usable.find((a) => a.id === from);
    // + beside To: pick from the people with an address, written in as they are tapped
    const addTo = (e) => { typed.current = true; setTo((v) => { const l = v.split(/[,;]/).map((x) => x.trim()).filter(Boolean); return l.includes(e) ? v : [...l, e].join(', ') + ', '; }); };
    const toLast = to.split(/[,;]/).pop().trim().toLowerCase();
    const picks = pickOpen ? book.filter(([e, n]) => !toLast || e.includes(toLast) || String(n || '').toLowerCase().includes(toLast)).slice(0, 60) : [];
    // the page as Apple's Mail writes a mail (Alex, 25 Nov, its screenshot: "clean, nice, a full page to write what you want"):
    // X at the left and the round Send at the right, the title large, To · Cc/Bcc, From · Subject as hairline rows, then
    // the whole page for the words
    return (_jsx(Modal, { title: title, onClose: close, children: _jsxs("div", { className: "rmx-c2", children: [_jsxs("div", { className: "rmx-c2-top", children: [_jsx("button", { type: "button", className: "round", onClick: close, "aria-label": "Close", title: "Close", children: MAIL_I.x }), _jsx("button", { type: "button", className: `round rmx-c2-send${ready ? ' on' : ''}`, disabled: !ready, onClick: send, "aria-label": "Send", title: "Send", children: busy ? _jsx("i", { className: "rmx-spin" }) : MAIL_I.send })] }), _jsx("h1", { className: "rmx-c2-title", children: title === 'New Mail' ? 'New Message' : title }), !usable.length ? _jsx("p", { className: "rmx-note", children: "To write from an account here, send it to RoarMe from RoarMail on your computer first." }) : _jsxs(_Fragment, { children: [_jsxs("label", { className: "rmx-c2-row", children: [_jsx("span", { children: "To:" }), _jsx("input", { type: "email", multiple: true, inputMode: "email", autoCapitalize: "off", autoCorrect: "off", spellCheck: false, value: to, onChange: t(setTo), onFocus: () => setPickOpen(false) }), _jsx("button", { type: "button", className: "round rmx-c2-plus", onClick: (e) => { e.preventDefault(); setPickOpen((v) => !v); }, "aria-label": "Add from contacts", title: "Add from contacts", children: MAIL_I.plus || '+' })] }), pickOpen && _jsx("div", { className: "rmx-c2-picks", children: picks.length ? picks.map(([e, n]) => _jsxs("button", { type: "button", onClick: () => addTo(e), children: [_jsx("b", { children: n || e }), n && _jsx("small", { children: e })] }, e)) : _jsx("p", { className: "rmx-hint", children: "Nobody with that name or address." }) }), !moreFields
                            ? _jsxs("button", { type: "button", className: "rmx-c2-row rmx-c2-more", onClick: () => setMoreFields(true), children: [_jsx("span", { children: "Cc/Bcc, From:" }), _jsx("em", { children: fromAcc?.email || '' })] })
                            : _jsxs(_Fragment, { children: [_jsxs("label", { className: "rmx-c2-row", children: [_jsx("span", { children: "Cc:" }), _jsx("input", { type: "email", multiple: true, inputMode: "email", autoCapitalize: "off", autoCorrect: "off", spellCheck: false, value: cc, onChange: t(setCc), autoFocus: true })] }), _jsxs("label", { className: "rmx-c2-row", children: [_jsx("span", { children: "Bcc:" }), _jsx("input", { type: "email", multiple: true, inputMode: "email", autoCapitalize: "off", autoCorrect: "off", spellCheck: false, value: bcc, onChange: t(setBcc) })] }), _jsxs("label", { className: "rmx-c2-row rmx-c2-from", children: [_jsx("span", { children: "From:" }), _jsx("em", { children: fromAcc?.email || '' }), _jsx("select", { value: from, onChange: (e) => setFrom(e.target.value), "aria-label": "From", children: usable.map((a) => _jsx("option", { value: a.id, children: a.display ? `${a.display} <${a.email}>` : a.email }, a.id)) })] })] }), _jsxs("label", { className: "rmx-c2-row", children: [_jsx("span", { children: "Subject:" }), _jsx("input", { value: subject, onChange: t(setSubject) }), _jsxs("label", { className: "round rmx-c2-clip", "aria-label": "Add files", title: "Add files", onClick: (e) => e.stopPropagation(), children: [MAIL_I.clip, _jsx("input", { type: "file", multiple: true, onChange: (e) => { typed.current = true; addFiles([...e.target.files]); e.target.value = ''; } })] })] }), files.length > 0 && _jsx("div", { className: "rmx-cfiles", children: files.map((f, i) => (_jsxs("span", { className: "rmx-cfile", children: [_jsx("b", { children: f.name }), _jsx("small", { children: sizeOf(f.size) }), _jsx("button", { type: "button", className: "round", "aria-label": `Remove ${f.name}`, onClick: () => setFiles((x) => x.filter((_, k) => k !== i)), children: MAIL_I.x })] }, i))) }), init.mode === 'forward' && mail?.files?.length > 0 && _jsxs("p", { className: "rmx-hint", children: ["The mail's ", mail.files.length === 1 ? 'file goes' : `${mail.files.length} files go`, " with it."] }), err && _jsx("p", { className: "rmx-note", children: err }), _jsx("textarea", { className: "rmx-c2-body", value: body, onChange: t(setBody), placeholder: init.m && !mail ? 'Getting the mail…' : '' })] })] }) }));
}
// Settings > ROARMAIL (Alex, 24 Nov: "the settings of RoarMail, from the desktop, in our RoarMail tab"); kept on this phone
// New-mail notifications (26 Nov, roarmail repository supabase/roarmail-watch.sql): RoarMail Live watches the Inbox of
// whoever has a row with enabled on and tells roar-push the moment a mail comes; muted holds the accounts kept quiet.
// The row is made, on, the first time ROARMAIL is used on a device.
let watchMade = false;
async function myId() { const { data } = await supabase.auth.getSession(); return data?.session?.user?.id || ''; }
export async function ensureWatch() {
    if (watchMade)
        return;
    watchMade = true;
    const id = await myId();
    if (!id) {
        watchMade = false;
        return;
    }
    await supabase.from('roarmail_watch').upsert({ user_id: id }, { onConflict: 'user_id', ignoreDuplicates: true });
}
function useWatch(on) {
    const [w, setW] = useState(() => lsGet('mail-watch'));
    useEffect(() => {
        if (!on)
            return;
        (async () => {
            await watchSync;
            await ensureWatch();
            const id = await myId();
            if (!id)
                return;
            const { data } = await supabase.from('roarmail_watch').select('enabled, muted').eq('user_id', id).maybeSingle();
            if (data) {
                setW(data);
                lsSet('mail-watch', data);
            }
        })();
    }, [on]);
    const save = async (patch) => {
        const next = { enabled: true, muted: [], ...(w || {}), ...patch };
        setW(next);
        lsSet('mail-watch', next);
        const id = await myId();
        if (!id)
            return;
        const { error } = await supabase.from('roarmail_watch').upsert({ user_id: id, enabled: next.enabled, muted: next.muted, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (error)
            window.alert('Not saved. Try again.');
    };
    return [w || { enabled: true, muted: [] }, save];
}
export function MailPage() {
    const [on, setOn] = useState(mailSwitchNow);
    const prefs = usePrefs();
    const [setup, setSetup] = useState(() => lsGet('mail-setup'));
    const [state, setState] = useState(() => { const l = lsGet('mail-on'); return l ? new Map(l) : null; });
    const [kept, setKept] = useState(() => (lsGet('mail-kept') || []).length);
    useEffect(() => { const f = (e) => setOn(!!e.detail); window.addEventListener('roarme-mail-switch', f); return () => window.removeEventListener('roarme-mail-switch', f); }, []);
    useEffect(() => {
        if (!on)
            return;
        loadSetup().then((x) => { setSetup(x); lsSet('mail-setup', x); }, () => { });
        cloud({ action: 'state' }).then((j) => { const l = (j.accounts || []).map((a) => [a.account_id, a]); lsSet('mail-on', l); setState(new Map(l)); }, () => { });
    }, [on]);
    // an account added in RoarMe itself goes out of RoarMe again (its password out of the vault)
    const removeOwn = async (a) => {
        if (!window.confirm(`Remove ${a.email} from RoarMe? Its mail stays on the mail server.`))
            return;
        try {
            await cloud({ action: 'disconnect', account_id: a.id });
            const x = await loadSetup();
            setSetup(x);
            lsSet('mail-setup', x);
            tell('roarme-mail-setup', x);
            const l = await loadOn();
            setState(new Map(l));
        }
        catch (e) {
            window.alert(e.message || 'Not removed');
        }
    };
    const sw = (k, label, sub) => (_jsxs("label", { className: "set-row rmx-setrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: label }), sub && _jsx("small", { children: sub })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: !!prefs[k], onChange: (e) => setMailPref(k, e.target.checked) }), _jsx("span", {})] })] }));
    const seg = (k, label, opts) => (_jsxs("div", { className: "set-row rmx-setrow", children: [_jsx("span", { className: "rmx-st", children: _jsx("b", { children: label }) }), _jsx("span", { className: "seg rmx-seg", children: opts.map(([v, t]) => _jsx("button", { type: "button", className: prefs[k] === v ? 'on' : '', onClick: () => setMailPref(k, v), children: t }, String(v))) })] }));
    const [watch, saveWatch] = useWatch(on);
    const [showBlocked, setShowBlocked] = useState(false);
    const [busy, setBusy] = useState('');
    const [gone, setGone] = useState([]);
    const blockList = (setup?.block?.list || []).filter((x) => !gone.includes(`${x.kind}:${x.value}`));
    const unblockOne = async (x) => {
        const k = `${x.kind}:${x.value}`;
        setBusy(k);
        try {
            await cloud({ action: 'unblock', kind: x.kind, value: x.value });
            noteBlock(x.kind, x.value, false);
            setGone((g) => [...g, k]);
            loadSetup().then((n) => { setSetup(n); lsSet('mail-setup', n); }, () => { });
        }
        catch (e) {
            window.alert(e.message || 'Not unblocked');
        }
        setBusy('');
    };
    const clearKept = () => {
        for (const k of lsGet('mail-kept') || [])
            dropKv(k);
        lsSet('mail-kept', [], 0);
        listCache.clear();
        setKept(0);
    };
    return (_jsxs("div", { className: "hb-page rmx-set", children: [_jsxs("label", { className: "set-box hb-on hb-switch", children: [_jsxs("span", { className: "hb-t", children: [_jsx("b", { children: _jsx(MailWord, {}) }), _jsx("small", { children: on ? 'The ROARMAIL folder is in your folder bar.' : 'Turn on to see your mail in a ROARMAIL folder.' })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: on, onChange: (e) => { setOn(e.target.checked); mailSwitchSet(e.target.checked); } }), _jsx("span", {})] })] }), on && _jsxs(_Fragment, { children: [_jsx("div", { className: "set-title", children: "Accounts" }), _jsxs("div", { className: "set-box rmx-accset", children: [(setup?.accounts || []).map((a) => {
                                const st = state?.get(a.id), inAll = !(prefs.allHide || []).includes(a.id);
                                return (_jsxs("div", { className: "set-row rmx-setacc", children: [_jsx(Avatar, { src: a.avatar, name: a.name, size: 34 }), _jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: a.name }), _jsxs("small", { children: [a.email, " \u00B7 ", st ? (st.status === 'ok' ? (a.own ? 'Added here' : 'In RoarMe') : (a.own ? 'Remove it and add it again' : 'Send again from RoarMail')) : 'Not sent yet'] })] }), a.own && _jsx("button", { type: "button", className: "round rma-del", "aria-label": `Remove ${a.name}`, onClick: () => removeOwn(a), children: MAIL_I.trash }), st?.status === 'ok'
                                            ? _jsxs("label", { className: "rmx-inall", title: "In All Inboxes and Unread", children: [_jsx("small", { children: "All" }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: inAll, onChange: (e) => setMailPref('allHide', e.target.checked ? (prefs.allHide || []).filter((x) => x !== a.id) : [...(prefs.allHide || []), a.id]) }), _jsx("span", {})] })] })
                                            : _jsx("em", { className: `rmx-tag${st ? ' bad' : ''}`, children: st ? 'Send again' : 'Not sent' })] }, a.id));
                            }), !setup?.accounts?.length && _jsx("p", { className: "hb-hint", children: "No accounts yet." })] }), _jsx("p", { className: "hb-hint", children: "The switch puts an account in All Inboxes and in the app's Unread. Add an account at the foot of Mailboxes in ROARMAIL, or bring it from RoarMail on your computer." }), _jsx("div", { className: "set-title", children: "Notifications" }), _jsxs("div", { className: "set-box", children: [_jsxs("label", { className: "set-row rmx-setrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: "New Mail" }), _jsx("small", { children: "A notification the moment a mail arrives, even with RoarMe closed." })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: !!watch.enabled, onChange: (e) => saveWatch({ enabled: e.target.checked }) }), _jsx("span", {})] })] }), watch.enabled && (setup?.accounts || []).filter((a) => state?.get(a.id)?.status === 'ok').map((a) => (_jsxs("label", { className: "set-row rmx-setrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: a.name }), _jsx("small", { children: a.email })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: !(watch.muted || []).includes(a.id), onChange: (e) => saveWatch({ muted: e.target.checked ? (watch.muted || []).filter((x) => x !== a.id) : [...(watch.muted || []), a.id] }) }), _jsx("span", {})] })] }, a.id)))] }), _jsx("p", { className: "hb-hint", children: "Only the Inbox. Blocked senders and Junk never notify." }), _jsx("div", { className: "set-title", children: "Reading" }), _jsxs("div", { className: "set-box", children: [seg('markRead', 'Mark as Read', [['open', 'On Open'], ['delay', 'After 3 s'], ['never', 'Never']]), sw('images', 'Load Images', prefs.privacy ? 'Off while Privacy Mode is on.' : 'Pictures from the web in every mail, without asking.'), seg('show', 'Show', [['both', 'Both'], ['from', 'Sender'], ['subject', 'Subject']]), seg('lines', 'Preview Lines', [[0, 'None'], [1, '1'], [2, '2']]), sw('pics', 'Sender Pictures', 'The round picture beside each mail.'), sw('oldest', 'Oldest First', 'The order a folder opens in.'), seg('threadOrder', 'In a Conversation', [['newest', 'Newest'], ['oldest', 'Oldest']]), sw('accColours', 'Account Colours', 'A line of each account’s colour in All Inboxes.'), sw('counts', 'Unread Counts', 'The numbers beside accounts and folders.'), sw('detectLinks', 'Detect Links', 'Links and addresses in plain mail can be tapped.'), sw('plainMono', 'Plain Text in Fixed Width'), sw('quoteColors', 'Quotes in Colours', 'Each level of a quoted mail in its own colour.')] }), _jsx("div", { className: "set-title", children: "Privacy" }), _jsxs("div", { className: "set-box", children: [sw('privacy', 'Privacy Mode', 'No pictures from the web, trackers blocked, clean links, always.'), sw('trackers', 'Block Trackers', 'Tracking pixels taken out, even when pictures show.'), sw('cleanLinks', 'Clean Links', 'utm_ and other tracking tags taken off a link before it opens.')] }), _jsx("div", { className: "set-title", children: "New Mail" }), _jsxs("div", { className: "set-box", children: [sw('countUnread', 'Count on Mail', 'The number of unread mail on Mail in the bar at the foot.'), seg('every', 'Check Every', [[1, '1 min'], [3, '3 min'], [10, '10 min']])] }), _jsx("div", { className: "set-title", children: "Writing" }), _jsxs("div", { className: "set-box", children: [sw('signature', 'Add My Signature', 'Each account’s signature from RoarMail.'), sw('quote', 'Quote the Mail in Replies', 'The mail you answer, under your words.'), seg('undoSend', 'Undo Send', [[0, 'Off'], [5, '5 s'], [10, '10 s'], [20, '20 s']]), _jsxs("label", { className: "set-row rmx-setrow rmx-pickrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: "Send New Mail From" }), _jsx("small", { children: (setup?.accounts || []).find((a) => a.id === prefs.defAcc)?.email || 'The first account in RoarMe' })] }), _jsx("i", { className: "set-chev", children: I.right }), _jsxs("select", { value: prefs.defAcc || '', onChange: (e) => setMailPref('defAcc', e.target.value), "aria-label": "Send New Mail From", children: [_jsx("option", { value: "", children: "The first account in RoarMe" }), (setup?.accounts || []).filter((a) => state?.get(a.id)?.status === 'ok').map((a) => _jsx("option", { value: a.id, children: a.email }, a.id))] })] })] }), _jsx("div", { className: "set-title", children: "Actions" }), _jsxs("div", { className: "set-box", children: [seg('swipeFull', 'Full Slide', [['trash', 'Trash'], ['archive', 'Archive'], ['read', 'Read'], ['none', 'Off']]), sw('askDelete', 'Ask Before Deleting'), sw('askBlock', 'Ask Before Blocking')] }), _jsx("p", { className: "hb-hint", children: "A slide from the right edge of a mail brings out Read, Star, Move, Block and Trash; slide all the way for the Full Slide\u2019s action. A long press gives Reply, Forward, Move to Junk, Block and more." }), _jsx("div", { className: "set-title", children: "Junk" }), _jsxs("div", { className: "set-box", children: [sw('autoJunk', 'Blocked Senders to Junk', 'Mail from anyone you blocked leaves the Inbox by itself, here and while RoarMail on the computer is shut.'), _jsxs("button", { type: "button", className: "set-row set-pick", onClick: () => setShowBlocked((v) => !v), children: [_jsxs("span", { className: "set-text", children: ["Blocked Senders", _jsx("small", { children: blockList.length ? `${blockList.length} blocked, the same list as RoarMail on your computers` : 'Nobody blocked yet' })] }), _jsx("i", { className: `set-chev${showBlocked ? ' rmx-chev-down' : ''}`, children: I.right })] }), showBlocked && blockList.map((x) => (_jsxs("div", { className: "set-row rmx-setrow rmx-blockrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: x.kind === 'domain' ? `@${x.label}` : x.label }), _jsx("small", { children: x.kind === 'email' ? 'Address' : x.kind === 'domain' ? 'Everyone at this domain' : x.kind === 'name' ? 'This name, from any address' : 'Brand' })] }), _jsx("button", { type: "button", className: "pill-btn", disabled: busy === `${x.kind}:${x.value}`, onClick: () => unblockOne(x), children: busy === `${x.kind}:${x.value}` ? '…' : 'Unblock' })] }, `${x.kind}:${x.value}`)))] }), _jsx("p", { className: "hb-hint", children: "In Junk, hold a mail and choose Not Junk to bring it back to the Inbox and unblock its sender. Block @domain blocks everyone at a company\u2019s address, never Gmail, Outlook or iCloud." }), _jsx("div", { className: "set-title", children: "On This Phone" }), _jsxs("div", { className: "set-box", children: [_jsxs("div", { className: "set-row rmx-setrow", children: [_jsxs("span", { className: "rmx-st", children: [_jsx("b", { children: "Kept Mail" }), _jsx("small", { children: kept ? `${kept} mails open at once, without the network.` : 'Nothing kept yet.' })] }), _jsx("button", { type: "button", className: "pill-btn", disabled: !kept, onClick: clearKept, children: "Clear" })] }), seg('keep', 'Keep Up To', [[50, '50'], [150, '150'], [500, '500']])] })] }), !on && _jsx("p", { className: "hb-hint", children: "Turn it on and Mail joins the bar at the foot. Add Gmail, iCloud, Outlook or any mail there, or bring the accounts you set up in RoarMail on your computer." })] }));
}
// RoarMail on a computer (Alex, 25 Nov: "under PROjects, as on the phone; on the desktop a page that tells people to
// download the real RoarMail app"): what it is, and the download for the computer in use. Inside the Mac App Store
// build only the way to its page (an App Store app does not hand out other software's installers).
const RM_DL = 'https://github.com/alexisdigipro-hub/roarmail/releases/latest/download/';
export function MailPromo() {
    const ua = navigator.userAgent;
    const mac = /Mac/i.test(ua), win = /Windows/i.test(ua);
    const store = !!window.roarDesktop?.store;
    const dl = [
        ['Mac', 'Apple Silicon', `${RM_DL}RoarMail-Mac-arm64.dmg`],
        ['Mac', 'Intel', `${RM_DL}RoarMail-Mac-x64.dmg`],
        ['Windows', '10 and 11', `${RM_DL}RoarMail-Windows-Setup.exe`],
    ].sort((a, b) => (b[0] === (mac ? 'Mac' : win ? 'Windows' : '')) - (a[0] === (mac ? 'Mac' : win ? 'Windows' : '')));
    const POINTS = [
        ['inbox', 'Every mailbox, one inbox', 'Gmail, iCloud, Outlook and your own domain side by side.'],
        ['block', 'Private', 'Trackers blocked, fakes caught, and no server of ours between you and your mail.'],
        ['star', 'Made for work', 'Snooze, undo, contacts with their photos, RoarTransfer links and PROjects inside.'],
        ['mail', 'Here on your phone too', 'Turn it on in RoarMe on your iPhone and your mail is in the bar at the bottom.'],
    ];
    return (_jsxs("div", { className: "rmp", children: [_jsxs("div", { className: "rmp-hero", children: [_jsx("span", { className: "rmp-ico", children: MAIL_I.mail }), _jsx("h2", { children: "Every mailbox. One private inbox." }), _jsx("p", { children: "RoarMail is The Mad Lions' mail app for Mac and Windows. Free, and it updates itself." })] }), _jsx("div", { className: "set-box rmp-points", children: POINTS.map(([ic, t, d]) => _jsxs("div", { className: "rmp-pt", children: [_jsx("span", { className: "rmp-pi", children: MAIL_I[ic] }), _jsxs("span", { children: [_jsx("b", { children: t }), _jsx("small", { children: d })] })] }, t)) }), !store && _jsx("div", { className: "rmp-dl", children: dl.map(([os, sub, href], i) => _jsxs("a", { className: `pill-btn rmp-btn${i === 0 ? ' main' : ''}`, href: href, target: "_blank", rel: "noreferrer", children: [_jsxs("b", { children: ["Download for ", os] }), _jsx("small", { children: sub })] }, href)) }), _jsx("a", { className: "pill-btn rmp-more", href: "https://themadlions.com/lab/roarmail/", target: "_blank", rel: "noreferrer", children: "See RoarMail" })] }));
}
