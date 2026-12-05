import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, errText, nameOf, supabase } from './lib.js';
import { Avatar, I, Modal } from './ui.js';
/* Sign in with a phone number and find friends from the phone's contacts (Alex, 14 Nov, before the App Store;
   supabase/contacts-find.sql). The phone number is the first way in once Supabase's phone sign-in is on (phoneAuthOn reads
   Supabase's public auth settings); until then RoarMe stays as it was, email only. The contacts are read only inside
   the iPhone app (Capacitor's contacts plugin); their emails and numbers never leave the phone: each is turned into a
   SHA-256 (the email in small letters, the number's digits with the country code first) and only those go to
   roar_find_contacts. */
// the countries offered at sign-up; Greece first
export const COUNTRIES = [
    ['30', 'Greece'], ['357', 'Cyprus'], ['44', 'United Kingdom'], ['1', 'USA / Canada'], ['49', 'Germany'],
    ['33', 'France'], ['39', 'Italy'], ['34', 'Spain'], ['31', 'Netherlands'], ['32', 'Belgium'], ['41', 'Switzerland'],
    ['43', 'Austria'], ['46', 'Sweden'], ['45', 'Denmark'], ['47', 'Norway'], ['351', 'Portugal'], ['353', 'Ireland'],
    ['359', 'Bulgaria'], ['40', 'Romania'], ['355', 'Albania'], ['389', 'North Macedonia'], ['381', 'Serbia'],
    ['90', 'Turkey'], ['7', 'Russia'], ['380', 'Ukraine'], ['48', 'Poland'], ['420', 'Czechia'], ['36', 'Hungary'],
    ['972', 'Israel'], ['971', 'United Arab Emirates'], ['20', 'Egypt'], ['61', 'Australia'], ['64', 'New Zealand'],
    ['55', 'Brazil'], ['52', 'Mexico'], ['54', 'Argentina'], ['91', 'India'], ['86', 'China'], ['81', 'Japan'], ['82', 'South Korea'],
];
const digits = (s) => String(s || '').replace(/\D/g, '');
// a number typed with the country picked: +<code><number>, the first 0 of a national number dropped (not in Italy)
export const toE164 = (cc, local) => {
    let d = digits(local);
    if (String(local).trim().startsWith('+'))
        return `+${d}`;
    if (d.startsWith('00'))
        return `+${d.slice(2)}`;
    if (cc !== '39')
        d = d.replace(/^0+/, '');
    return `+${cc}${d}`;
};
// a number from the address book, as auth.users keeps numbers: digits only, country code first
export const contactDigits = (raw, cc) => {
    const s = String(raw || '').trim();
    const d = digits(s);
    if (!d)
        return '';
    if (s.startsWith('+'))
        return d;
    if (d.startsWith('00'))
        return d.slice(2);
    if (d.startsWith(cc) && d.length > 10)
        return d;
    return cc + (cc === '39' ? d : d.replace(/^0+/, ''));
};
// the country code of a full number (the longest one in the list that fits)
export const countryOf = (full) => {
    const d = digits(full);
    return COUNTRIES.map(([c]) => c).filter((c) => d.startsWith(c)).sort((a, b) => b.length - a.length)[0] || '30';
};
export const showPhone = (full) => { const d = digits(full); const c = countryOf(d); return d ? `+${c} ${d.slice(c.length)}` : ''; };
export async function sha256hex(s) {
    const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
// is Supabase's phone sign-in on? (its public settings; asked once)
let phoneOn = null;
// what went wrong with an SMS code, in plain words (Alex, 15 Nov: Twilio's own long English text with links showed)
export function smsErr(error) {
    const m = String(error?.message || error || '');
    if (/already|registered|exists/i.test(m))
        return 'This number is already on another account.';
    if (/rate|too many|seconds|limit/i.test(m))
        return 'Too many tries. Wait a minute and try again.';
    if (/invalid.*(phone|number)|not a valid/i.test(m))
        return 'Check the number.';
    if (/token|otp|expired|code/i.test(m) && !/provider|sending/i.test(m))
        return 'That code is not right. Check the SMS and try again.';
    return 'Couldn\'t send the SMS right now. Try again later.';
}
// Supabase's public sign-in settings, asked once: which ways in are on (phone, google, apple…)
export function authProviders() {
    if (!phoneOn) {
        phoneOn = fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
            .then((r) => r.json()).then((s) => s?.external || {}).catch(() => ({}));
    }
    return phoneOn;
}
export function phoneAuthOn() {
    return authProviders().then((x) => !!x.phone);
}
export function usePhoneAuth() {
    const [on, setOn] = useState(false);
    useEffect(() => { let live = true; phoneAuthOn().then((v) => { if (live)
        setOn(v); }); return () => { live = false; }; }, []);
    return on;
}
/* the country and the number, side by side */
export function PhoneField({ cc, setCc, num, setNum, autoFocus }) {
    return (_jsxs("div", { className: "phone-field", children: [_jsx("select", { className: "input phone-cc", value: cc, onChange: (e) => setCc(e.target.value), "aria-label": "Country", children: COUNTRIES.map(([c, n]) => _jsx("option", { value: c, children: `+${c} ${n}` }, c + n)) }), _jsx("input", { className: "input", type: "tel", inputMode: "tel", autoComplete: "tel-national", autoFocus: autoFocus, value: num, onChange: (e) => setNum(e.target.value.replace(/[^\d\s+()-]/g, '')), placeholder: "Mobile number" })] }));
}
// the plugin inside the iPhone app; the site does not carry @capacitor/core, so it is reached through the native bridge if need be
const contactsPlugin = () => {
    const C = typeof window !== 'undefined' ? window.Capacitor : null;
    if (!C?.isNativePlatform?.())
        return null;
    const ready = C.Plugins?.Contacts || C.registerPlugin?.('Contacts');
    if (ready)
        return ready;
    if (!C.nativePromise)
        return null;
    return { requestPermissions: (o = {}) => C.nativePromise('Contacts', 'requestPermissions', o), getContacts: (o = {}) => C.nativePromise('Contacts', 'getContacts', o) };
};
export const contactsAvailable = () => !!contactsPlugin();
const FOUND_KEY = 'roarme-c-phone';
const FOUND_TTL = 24 * 3600e3;
function readFound(uid) {
    try {
        const v = JSON.parse(localStorage.getItem(FOUND_KEY));
        if (!v || v.uid !== uid || !v.at)
            return null;
        return { at: v.at, hits: v.hits || {}, seen: new Set(v.seen || []) };
    }
    catch {
        return null;
    }
}
function keepFound(uid, v) {
    try {
        localStorage.setItem(FOUND_KEY, JSON.stringify({ uid, ...v }));
    }
    catch { /* full or private: asked again next time */ }
}
// the RoarMe people the phone's contacts were found to be, by hash (kept by friendsFromContacts); {} when never asked
export function keptPhoneHits(uid) { return readFound(uid)?.hits || {}; }
// reads the address book, asks which emails and numbers are on RoarMe; returns who is and who could be invited
export async function friendsFromContacts() {
    const P = contactsPlugin();
    if (!P)
        throw new Error('Your contacts can be read only in the RoarMe app for iPhone.');
    const perm = await P.requestPermissions();
    if (perm?.contacts !== 'granted' && perm?.contacts !== 'limited')
        throw new Error('RoarMe may not read your contacts. Allow it in the iPhone\'s Settings > RoarMe > Contacts.');
    const { data: { user } } = await supabase.auth.getUser();
    const cc = user?.phone ? countryOf(user.phone) : '30';
    const { contacts = [] } = await P.getContacts({ projection: { name: true, phones: true, emails: true } });
    const byHash = new Map();
    const people = [];
    const keys = []; // [key, entry]
    for (const c of contacts) {
        const nums = [...new Set((c.phones || []).map((p) => contactDigits(p.number, cc)).filter((d) => d.length >= 8 && d.length <= 15))];
        const mails = [...new Set((c.emails || []).map((e) => String(e.address || '').trim().toLowerCase()).filter((e) => e.includes('@')))];
        if (!nums.length && !mails.length)
            continue;
        const name = c.name?.display || [c.name?.given, c.name?.family].filter(Boolean).join(' ') || (nums[0] ? `+${nums[0]}` : mails[0]);
        const entry = { name, number: nums[0] ? `+${nums[0]}` : '' };
        for (const k of [...nums, ...mails])
            keys.push([k, entry]);
        people.push(entry);
    }
    // the hashes 200 at a time, side by side, with a breath between so the screen keeps moving (Alex, 15 Nov: one by
    // one took seconds and the window stuttered)
    for (let i = 0; i < keys.length; i += 200) {
        const part = keys.slice(i, i + 200);
        const hs = await Promise.all(part.map(([k]) => sha256hex(k)));
        hs.forEach((h, j) => byHash.set(h, part[j][1]));
        await new Promise((ok) => setTimeout(ok, 0));
    }
    const hashes = [...byHash.keys()];
    // what the server said is kept on the phone (Alex, 21 Nov: "That is enough for today" came up after a few visits,
    // since every visit asked again for the whole address book and the server allows 15,000 a day): the whole book is
    // asked at most once a day; in between only contacts added since are asked, and if the server says no the last
    // answer stands. Kept in localStorage roarme-c-phone (names never leave the phone; cleared on signing out).
    const kept = readFound(user?.id);
    const fresh = kept && Date.now() - kept.at < FOUND_TTL;
    const ask = fresh ? hashes.filter((h) => !kept.seen.has(h.slice(0, 20))) : hashes;
    const hits = fresh ? { ...kept.hits } : {};
    const seen = fresh ? new Set(kept.seen) : new Set();
    try {
        for (let i = 0; i < ask.length; i += 5000) {
            const part = ask.slice(i, i + 5000);
            const { data, error } = await supabase.rpc('roar_find_contacts', { hashes: part });
            if (error)
                throw error;
            for (const r of data || [])
                hits[r.hash] = { id: r.id, username: r.username, display_name: r.display_name, avatar_url: r.avatar_url };
            for (const h of part)
                seen.add(h.slice(0, 20));
        }
        if (ask.length || !kept)
            keepFound(user?.id, { at: fresh ? kept.at : Date.now(), hits, seen: [...seen] });
    }
    catch (e) {
        if (!kept)
            throw e;
        Object.assign(hits, kept.hits); // the server said no (the day's limit, no network): the last answer stands
    }
    const found = new Map();
    for (const h of hashes) {
        const r = hits[h];
        if (r && !found.has(r.id))
            found.set(r.id, { ...r, hash: h, contactName: byHash.get(h)?.name || '' });
    }
    const onRoar = new Set([...found.values()].map((r) => byHash.get(r.hash)));
    return {
        found: [...found.values()].sort((a, b) => (a.contactName || nameOf(a)).localeCompare(b.contactName || nameOf(b))),
        // the rest who have a number, to invite by SMS
        invite: people.filter((p) => p.number && !onRoar.has(p)).sort((a, b) => a.name.localeCompare(b.name)),
    };
}
const INVITE_TEXT = 'Join me on RoarMe: https://roarme.app/';
/* Contacts > Find Friends: who of your contacts is on RoarMe (Message), and the rest to invite by SMS.
   Light and steady (Alex, 15 Nov: a small card first, then a big one, and it stuttered): the window opens at its full
   size with rows waiting in it, the answer is kept for ten minutes so it opens at once the next time, and the invite
   list draws 40 rows at a time as it is scrolled */
let lastFriends = null; // { at, r }
export function PhoneFriends({ onClose, onOpen }) {
    const kept = lastFriends && Date.now() - lastFriends.at < 10 * 60e3 ? lastFriends.r : null;
    const [state, setState] = useState(kept ? { busy: false, err: '', ...kept } : { busy: true, err: '', found: [], invite: [] });
    const [q, setQ] = useState('');
    const [shown, setShown] = useState(40);
    useEffect(() => {
        if (kept)
            return;
        friendsFromContacts().then((r) => { lastFriends = { at: Date.now(), r }; setState({ busy: false, err: '', ...r }); }).catch((e) => setState({ busy: false, err: errText(e), found: [], invite: [] }));
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setShown(40); }, [q]);
    const more = (e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 600)
        setShown((n) => n + 40); };
    const message = async (p) => {
        const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id });
        if (error)
            setState((s) => ({ ...s, err: errText(error) }));
        else
            onOpen(data);
    };
    const has = (s) => !q.trim() || String(s).toLowerCase().includes(q.trim().toLowerCase());
    const invites = state.invite.filter((p) => has(`${p.name} ${p.number}`));
    return (_jsx(Modal, { title: "Friends From Your Contacts", onClose: onClose, children: _jsxs("div", { className: "pfr", onScroll: more, children: [state.busy && (_jsxs("div", { className: "pfr-wait", "aria-label": "Looking through your contacts", children: [_jsx("p", { className: "muted", children: "Looking through your contacts\u2026" }), Array.from({ length: 8 }, (_, i) => _jsxs("span", { className: "pfr-ghost", children: [_jsx("i", {}), _jsx("b", {})] }, i))] })), state.err && _jsx("p", { className: "auth-err", children: state.err }), !state.busy && !state.err && (_jsxs("div", { className: "pfr-in", children: [_jsxs("label", { className: "search", children: [I.search, _jsx("input", { value: q, onChange: (e) => setQ(e.target.value), placeholder: "Search" })] }), _jsx("p", { className: "phone-sec", children: state.found.length ? 'On RoarMe' : 'None of your contacts is on RoarMe yet' }), _jsx("div", { className: "people", children: state.found.filter((p) => has(`${p.contactName} ${nameOf(p)} ${p.username}`)).map((p) => (_jsxs("div", { className: "person phone-person", children: [_jsx(Avatar, { src: p.avatar_url, name: nameOf(p), size: 40 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: p.contactName || nameOf(p) }), _jsxs("small", { children: ["@", p.username] })] }), _jsx("button", { type: "button", className: "btn btn-sm btn-main", onClick: () => message(p), children: "Message" })] }, p.id))) }), state.invite.length > 0 && _jsx("p", { className: "phone-sec", children: "Invite to RoarMe" }), _jsx("div", { className: "people", children: invites.slice(0, shown).map((p) => (_jsxs("div", { className: "person phone-person", children: [_jsx(Avatar, { name: p.name, size: 40 }), _jsxs("span", { className: "person-text", children: [_jsx("b", { children: p.name }), _jsx("small", { "data-raw": "", children: p.number })] }), _jsx("a", { className: "btn btn-sm", href: `sms:${p.number}&body=${encodeURIComponent(INVITE_TEXT)}`, children: "Invite" })] }, p.number))) })] }))] }) }));
}
/* The phone's own contacts under RoarMe's, on the Contacts tab (Alex, 15 Nov: "after our contacts, a line, the phone's
   contacts a little fainter, each with a small Invite"): only inside the iPhone app. The first time a pill asks to show
   them (the iPhone then asks for the permission); after that they come by themselves. Found from friendsFromContacts
   (kept ten minutes), only the ones not on RoarMe, 40 at a time. Invite opens Messages with the invitation. */
const SHOW_KEY = 'roarme-phone-contacts';
export function PhoneContactsTail({ q = '' }) {
    const [on, setOn] = useState(() => { try {
        return localStorage.getItem(SHOW_KEY) === '1';
    }
    catch {
        return false;
    } });
    const [st, setSt] = useState(() => (lastFriends && Date.now() - lastFriends.at < 600000 ? { busy: false, list: lastFriends.r.invite } : { busy: false, list: null }));
    const [n, setN] = useState(40);
    useEffect(() => {
        if (!on || st.list || st.busy)
            return;
        setSt({ busy: true, list: null });
        friendsFromContacts().then((r) => { lastFriends = { at: Date.now(), r }; setSt({ busy: false, list: r.invite }); }).catch((e) => setSt({ busy: false, list: [], err: errText(e) }));
    }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
    if (!contactsAvailable())
        return null;
    if (!on)
        return _jsx("div", { className: "pct", children: _jsx("button", { type: "button", className: "pill-btn pct-show", onClick: () => { try {
                    localStorage.setItem(SHOW_KEY, '1');
                }
                catch { /* private */ } setOn(true); }, children: "Show Contacts From Your Phone" }) });
    const t = q.trim().toLowerCase();
    const list = (st.list || []).filter((p) => !t || `${p.name} ${p.number}`.toLowerCase().includes(t));
    return (_jsxs("div", { className: "pct", children: [_jsx("div", { className: "pct-line", children: _jsx("span", { children: "From Your Phone" }) }), st.busy && _jsx("p", { className: "pct-note", children: "Looking through your contacts\u2026" }), st.err && _jsx("p", { className: "pct-note", children: st.err }), list.slice(0, n).map((p, k) => (_jsxs("div", { className: "pct-row", children: [_jsx("span", { className: "pct-av", children: (p.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() }), _jsxs("span", { className: "pct-text", children: [_jsx("b", { children: p.name }), _jsx("small", { children: showPhone(p.number) })] }), _jsx("a", { className: "pill-btn pct-inv", href: `sms:${p.number}&body=${encodeURIComponent(INVITE_TEXT)}`, children: "Invite" })] }, `${p.number}-${k}`))), list.length > n && _jsx("button", { type: "button", className: "pill-btn pct-more", onClick: () => setN((x) => x + 40), children: "Show More" })] }));
}
