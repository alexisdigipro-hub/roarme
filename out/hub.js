import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// Production Hub (Alex, 22 Nov 2026: "the key goes in RoarMe's Settings, Production Hub; every group in PROJECTS is a
// project of the hub, both ways"). The account's key and every sync live in the Edge Function roar-hub; this file is
// what the app asks of it, and Settings > Production Hub.
import { useEffect, useState } from 'react';
import { supabase } from './lib.js';
// PROjects on or off for this account (Alex, 22 Nov: "off for users; whoever wants turns it on and the folder shows"):
// roar_profiles.pro_on, kept on the device too so it is right from the first frame
const PRO_KEY = 'roarme-pro-on';
export function proSwitchNow() { try {
    return localStorage.getItem(PRO_KEY) === '1';
}
catch {
    return false;
} }
function keepSwitch(v) { try {
    localStorage.setItem(PRO_KEY, v ? '1' : '0');
}
catch { /* private window */ } window.dispatchEvent(new CustomEvent('roarme-pro-switch', { detail: v })); }
export async function proSwitchLoad(meId) {
    const { data } = await supabase.from('roar_profiles').select('pro_on').eq('id', meId).maybeSingle();
    if (data && typeof data.pro_on === 'boolean' && data.pro_on !== proSwitchNow())
        keepSwitch(data.pro_on);
}
export async function proSwitchSet(meId, v) {
    keepSwitch(v);
    const { error } = await supabase.from('roar_profiles').update({ pro_on: v }).eq('id', meId);
    if (error) {
        keepSwitch(!v);
        throw error;
    }
}
const roomCache = {}; // room -> roar_hub_state (null = not tied)
let meCache; // undefined = not asked yet, null = no Production Hub
export async function hubMe(fresh = false) {
    if (!fresh && meCache !== undefined)
        return meCache;
    const { data } = await supabase.rpc('roar_hub_me');
    meCache = data || null;
    return meCache;
}
export async function hubState(roomId, fresh = false) {
    if (!fresh && roomId in roomCache)
        return roomCache[roomId];
    const { data } = await supabase.rpc('roar_hub_state', { r: roomId });
    roomCache[roomId] = data || null;
    return roomCache[roomId];
}
export async function hubCall(body) {
    const { data, error } = await supabase.functions.invoke('roar-hub', { body });
    if (error) {
        let m = error.message;
        try {
            m = (await error.context.json()).error || m;
        }
        catch { /* keep */ }
        throw new Error(m);
    }
    if (body.room)
        delete roomCache[body.room];
    if (body.action === 'connect' || body.action === 'disconnect' || body.action === 'linkall') {
        meCache = undefined;
        for (const k of Object.keys(roomCache))
            delete roomCache[k];
    }
    return data;
}
// after a save that touches what the hub keeps (tasks, locations, stage, shoot day, details), a sync 1.2 s later
const timers = {};
export function hubSoon(roomId) {
    clearTimeout(timers[roomId]);
    timers[roomId] = setTimeout(async () => { try {
        if (await hubState(roomId))
            await hubCall({ action: 'sync', room: roomId });
    }
    catch { /* shown in Project Settings > Production Hub */ } }, 1200);
}
// a group just made a project: tie it to the hub, if I have one
export async function hubLink(roomId) {
    try {
        if (await hubMe())
            await hubCall({ action: 'link', room: roomId });
    }
    catch { /* tried again by linkall */ }
}
// opening a project's workspace pulls what changed in the hub, at most every 30 s
const lastPull = {};
export function hubPull(roomId) {
    if (Date.now() - (lastPull[roomId] || 0) < 30000)
        return;
    lastPull[roomId] = Date.now();
    hubState(roomId).then((s) => (s?.project ? hubCall({ action: 'sync', room: roomId }) : null)).catch(() => { });
}
// on starting, every 10 minutes at most: tie my project groups and make groups for the hub's new projects
export function hubStart() {
    let last = 0;
    try {
        last = Number(localStorage.getItem('roarme-hub-pull') || 0);
    }
    catch { /* private window */ }
    if (Date.now() - last < 600000)
        return;
    try {
        localStorage.setItem('roarme-hub-pull', String(Date.now()));
    }
    catch { /* private window */ }
    hubMe().then((m) => (m ? hubCall({ action: 'linkall' }) : null)).catch(() => { });
}
// the word PROjects, in the gold of its folder, wherever it is written (Alex, 22 Nov: "PROjects, gold, everywhere")
const Gold = () => _jsxs("span", { className: "tab-gold", children: [_jsx("b", { children: "PRO" }), _jsx("i", { children: "JECTS" })] });
// Settings > PROJECTS (Alex, 22 Nov: "the gold Projects in Settings, and inside it the hub you join, and the subscription"):
// the plan (free for now, Subscribe "Coming soon") and the Production Hub
export function ProjectsPage({ toast = () => { }, me }) {
    const [on, setOn] = useState(proSwitchNow);
    useEffect(() => { const f = (e) => setOn(!!e.detail); window.addEventListener('roarme-pro-switch', f); return () => window.removeEventListener('roarme-pro-switch', f); }, []);
    const flip = async (v) => { setOn(v); try {
        await proSwitchSet(me.id, v);
        toast(v ? 'PROjects is on' : 'PROjects is off');
    }
    catch (e) {
        setOn(!v);
        toast(e.message || 'Could not save');
    } };
    return (_jsxs("div", { className: "hb-page", children: [_jsxs("label", { className: "set-box hb-on hb-switch", children: [_jsxs("span", { className: "hb-t", children: [_jsx("b", { children: _jsx(Gold, {}) }), _jsx("small", { children: on ? 'The gold folder and the Workspace of every project are on.' : 'Turn on to see the gold folder and make groups into projects.' })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: on, onChange: (e) => flip(e.target.checked) }), _jsx("span", {})] })] }), !on && _jsx("p", { className: "hb-hint", children: "Off, project groups open as ordinary chats. Nothing is deleted: stages, tasks, locations and the link to the hub stay, and come back when it is on." }), on && _jsxs(_Fragment, { children: [_jsx("small", { className: "hb-cap hb-sec", children: "Plan" }), _jsxs("div", { className: "set-box hb-on hb-plan", children: [_jsxs("span", { className: "hb-t", children: [_jsxs("b", { children: [_jsx(Gold, {}), " is free for now"] }), _jsx("small", { children: "Every group can be a project, with its Workspace, tasks, locations and the Production Hub." })] }), _jsx("button", { type: "button", className: "pill-btn hb-soon", disabled: true, children: "Coming soon" })] }), _jsx("small", { className: "hb-cap hb-sec", children: "Production Hub" }), _jsx(HubPage, { toast: toast })] })] }));
}
// the Production Hub part of Settings > PROJECTS
export function HubPage({ toast = () => { } }) {
    const [me, setMe] = useState(undefined);
    const [key, setKey] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => { let gone = false; hubMe(true).then((m) => { if (!gone)
        setMe(m); }, () => { if (!gone)
        setMe(null); }); return () => { gone = true; }; }, []);
    const run = async (body, ok) => {
        setBusy(true);
        try {
            const r = await hubCall(body);
            setMe(await hubMe(true));
            if (r?.error)
                toast(r.error);
            else if (body.action === 'connect' || body.action === 'linkall')
                toast(r?.made || r?.joined ? `${ok} ${[r.joined && `${r.joined} project${r.joined === 1 ? '' : 's'} tied`, r.made && `${r.made} new group${r.made === 1 ? '' : 's'}`].filter(Boolean).join(', ')}.` : ok);
            else if (ok)
                toast(ok);
            if (body.action === 'connect')
                setKey('');
        }
        catch (e) {
            toast(e.message || 'The hub did not answer');
        }
        setBusy(false);
    };
    if (me === undefined)
        return _jsx("p", { className: "hb-hint", children: "Loading\u2026" });
    return (_jsx("div", { className: "hb", children: me ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "set-box hb-on", children: [_jsx("i", { className: "hb-dot" }), _jsxs("span", { className: "hb-t", children: [_jsxs("b", { children: ["Linked to ", me.hub] }), _jsxs("small", { children: [me.projects ? `${me.projects} project${me.projects === 1 ? '' : 's'} tied` : 'No projects tied yet', " \u00B7 since ", new Date(me.at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })] })] })] }), _jsxs("p", { className: "hb-hint", children: ["Every group in ", _jsx(Gold, {}), " is a project of ", me.hub, ": its name, stage, shoot day, category, tasks and locations stay the same on both sides. A project made in the hub brings a new group here, and a group made a project here makes one there."] }), _jsxs("div", { className: "hb-acts", children: [_jsx("button", { type: "button", className: "pill-btn", disabled: busy, onClick: () => run({ action: 'linkall' }, 'Up to date.'), children: busy ? 'Working…' : 'Sync Now' }), _jsx("button", { type: "button", className: "pill-btn hb-off", disabled: busy, onClick: () => { if (window.confirm(`Unlink RoarMe from ${me.hub}? Your groups and the hub's projects both stay; they just stop following each other.`))
                                run({ action: 'disconnect' }, 'Unlinked'); }, children: "Unlink" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("p", { className: "hb-hint", children: ["Link RoarMe to your production hub. Every group in ", _jsx(Gold, {}), " becomes a project there, and every project there a group here, with tasks, locations, stage and shoot day kept the same on both sides."] }), _jsx("small", { className: "hb-cap", children: "Hub key" }), _jsx("div", { className: "set-box hb-pad", children: _jsx("input", { className: "hb-key", value: key, onChange: (e) => setKey(e.target.value.trim()), placeholder: "tmlhub_\u2026", autoComplete: "off", autoCorrect: "off", autoCapitalize: "off", spellCheck: false }) }), _jsx("p", { className: "hb-hint", children: "In the hub: Settings, Integrations, Connected Apps, Make a Key. Paste it here." }), _jsx("button", { type: "button", className: "btn btn-main hb-go", disabled: busy || !/^tmlhub_[0-9a-f]{48}$/.test(key), onClick: () => run({ action: 'connect', key }, 'Linked.'), children: busy ? 'Linking…' : 'Link' })] })) }));
}
// Hub Member on a contact's card (Alex, 22 Nov): whoever linked a Production Hub makes a contact a member of THEIR hub,
// then picks the category (Pre / Prod / Post) that decides which chats of a project group they land in.
// supabase/hub-members.sql: roar_hub_members, only the owner sees or changes their own rows.
const HUB_CH = [['pre', 'Pre Production', '#d48806'], ['prod', 'Production', '#e5483f'], ['post', 'Post Production', '#7b4dff']];
export function HubMemberBox({ me, personId, toast = () => { } }) {
    const [hub, setHub] = useState(undefined);
    const [row, setRow] = useState(undefined);
    useEffect(() => {
        let alive = true;
        if (!personId || personId === me?.id) {
            setHub(null);
            return;
        }
        hubMe().then(async (h) => {
            if (!alive)
                return;
            setHub(h);
            if (!h)
                return;
            const { data } = await supabase.from('roar_hub_members').select('channels').eq('owner', me.id).eq('member', personId).maybeSingle();
            if (alive)
                setRow(data || null);
        });
        return () => { alive = false; };
    }, [me?.id, personId]);
    if (!hub || row === undefined)
        return null;
    const on = !!row;
    const flip = async (v) => {
        const was = row;
        setRow(v ? { channels: ['prod'] } : null);
        const { error } = v
            ? await supabase.from('roar_hub_members').upsert({ owner: me.id, member: personId, channels: ['prod'] })
            : await supabase.from('roar_hub_members').delete().eq('owner', me.id).eq('member', personId);
        if (error) {
            setRow(was);
            toast(error.message || 'Could not save');
        }
        else
            toast(v ? `Hub Member of ${hub.hub || 'your hub'}` : 'No longer a Hub Member');
    };
    const pick = async (k) => {
        const cur = row.channels || [];
        const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
        if (!next.length)
            return;
        const was = row;
        setRow({ channels: HUB_CH.map(([x]) => x).filter((x) => next.includes(x)) });
        const { error } = await supabase.from('roar_hub_members').update({ channels: next }).eq('owner', me.id).eq('member', personId);
        if (error) {
            setRow(was);
            toast(error.message || 'Could not save');
        }
    };
    return (_jsxs("div", { className: "hbm", children: [_jsxs("label", { className: "hbm-row", children: [_jsxs("span", { className: "hbm-t", children: [_jsx("b", { children: "Hub Member" }), _jsx("small", { children: on ? `Works in ${hub.hub || 'your hub'}'s projects, no plan of their own` : `Make them part of ${hub.hub || 'your hub'}` })] }), _jsxs("span", { className: "switch", children: [_jsx("input", { type: "checkbox", checked: on, onChange: (e) => flip(e.target.checked) }), _jsx("span", {})] })] }), on && (_jsxs("div", { className: "hbm-cat", children: [_jsx("small", { children: "Category" }), _jsx("div", { className: "hbm-chips", children: HUB_CH.map(([k, l, c]) => _jsxs("button", { type: "button", className: row.channels?.includes(k) ? 'on' : '', style: { '--c': c }, "aria-pressed": !!row.channels?.includes(k), onClick: () => pick(k), children: [_jsx("i", {}), l] }, k)) })] }))] }));
}
