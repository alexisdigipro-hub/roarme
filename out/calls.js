import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, errText, haptic, nameOf, supabase } from './lib.js';
import { Avatar, I, OnTop, svg } from './ui.js';
import { audioCtx, getPrefs } from './prefs.js';
import { SPEC, synth } from './sounds.js';
import { callKitEnd, callKitOn, startCallKit } from './callkit.js';
import { locale, tr } from './i18n.js';
/* Voice and video calls between two people (Alex, 16 Oct), straight from one computer to the other
   (WebRTC). The ringing, the answer and the network details travel through each person's private
   inbox on Supabase Realtime ("call:<their id>"); the database decides who may ring whom (blocks and
   "Who can call me") and keeps the call log (roar_calls) for Recent Calls.
   With LiveKit set up (Alex, 19 Oct; the Edge Function roar-livekit) the sound and picture go through a LiveKit room
   for that call instead, which gets through any network; the ringing stays the same. Without it, the old way. */
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
const RING_FOR = 45000;
// a pass into this call's LiveKit room, or null when LiveKit is not set up (then the call goes straight)
async function livekitPass(callId) {
    const { data, error } = await supabase.functions.invoke('roar-livekit', { body: { callId } });
    if (!error && data?.token)
        return data;
    if (error?.context?.status === 503)
        return null;
    let msg = error?.message || 'The call could not get through.';
    try {
        msg = (await error.context.json()).error || msg;
    }
    catch { /* plain error */ }
    throw new Error(msg);
}
// a signal to someone's inbox, through Realtime's broadcast API (checked against the database's rules)
async function signal(to, event, payload) {
    const { data } = await supabase.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${data.session?.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ topic: `call:${to}`, event, payload, private: true }] }),
    });
    if (!res.ok)
        throw new Error(res.status === 403 || res.status === 401 ? 'You cannot call this person.' : 'The call could not get through.');
}
// a ring made with WebAudio: two notes for an incoming call, one long note while calling out
function ringer(kind) {
    let stop = false;
    // the ring picked in Settings > Notifications and Sounds > Ringtone (sounds.js RINGS, Alex, 30 Nov)
    const ring = kind === 'in' ? SPEC[getPrefs().ringSound] || SPEC.classic : null;
    const play = () => {
        if (stop)
            return;
        try {
            const actx = audioCtx();
            if (!actx)
                return;
            if (ring) {
                synth(actx, actx.destination, ring);
                return;
            }
            const t = actx.currentTime;
            const notes = kind === 'in' ? [[784, 0], [988, 0.18], [784, 0.36], [988, 0.54]] : [[440, 0]];
            notes.forEach(([f, d]) => {
                const o = actx.createOscillator();
                const g = actx.createGain();
                o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, t + d);
                g.gain.exponentialRampToValueAtTime(kind === 'in' ? 0.12 : 0.06, t + d + 0.03);
                g.gain.exponentialRampToValueAtTime(0.0001, t + d + (kind === 'in' ? 0.16 : 1.2));
                o.connect(g).connect(actx.destination);
                o.start(t + d);
                o.stop(t + d + 1.3);
            });
        }
        catch { /* no sound */ }
    };
    // an incoming call also buzzes (the iPhone app's Taptic Engine, a phone's vibration), which needs no touch first
    const buzz = () => { if (!stop && kind === 'in') {
        haptic(14);
        setTimeout(() => !stop && haptic(14), 360);
    } };
    play();
    buzz();
    const id = setInterval(() => { play(); buzz(); }, ring ? (ring.every || 2) * 1000 : 3000);
    return () => { stop = true; clearInterval(id); };
}
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function useCalls({ me, people, loadPeople, toast }) {
    const [call, setCall] = useState(null); // { id, peer, roomId, video, lk, dir, stage, liveAt, muted, camOff }
    const callRef = useRef(null);
    callRef.current = call;
    const pc = useRef(null);
    const room = useRef(null); // the LiveKit room, when the call goes through LiveKit
    const local = useRef(null);
    const remote = useRef(null);
    const offer = useRef(null);
    const pending = useRef([]);
    const stopRing = useRef(() => { });
    const ringTimer = useRef(0);
    const kitCall = useRef(''); // the call answered on the iPhone's own call screen (CallKit), which then stays up
    const kitWant = useRef(null); // { id, at }: answered there before RoarMe had the call
    const [, tick] = useState(0);
    const cleanup = useCallback(() => {
        stopRing.current();
        stopRing.current = () => { };
        clearTimeout(ringTimer.current);
        try {
            pc.current?.close();
        }
        catch { /* closed */ }
        pc.current = null;
        const r = room.current;
        room.current = null;
        if (r)
            r.disconnect().catch(() => { });
        local.current?.getTracks().forEach((t) => t.stop());
        local.current = null;
        remote.current = null;
        offer.current = null;
        pending.current = [];
    }, []);
    const log = (id, patch) => supabase.from('roar_calls').update(patch).eq('id', id).then(() => { });
    const finish = useCallback((note) => {
        const c = callRef.current;
        if (c) {
            callKitEnd(c.id);
            haptic(10);
        } // the iPhone's own call screen goes with it (callkit.js); a tap as the call ends
        kitCall.current = '';
        cleanup();
        setCall(null);
        if (note)
            toast(note);
        return c;
    }, [cleanup, toast]);
    const newPeer = (c) => {
        const p = new RTCPeerConnection(ICE);
        p.onicecandidate = (e) => { if (e.candidate)
            signal(c.peer.id, 'ice', { callId: c.id, from: me.id, c: e.candidate.toJSON() }).catch(() => { }); };
        p.ontrack = (e) => { remote.current = e.streams[0]; tick((n) => n + 1); };
        p.onconnectionstatechange = () => {
            if (p.connectionState === 'connected')
                setCall((x) => (x ? { ...x, stage: 'live', liveAt: x.liveAt || Date.now() } : x));
            if (p.connectionState === 'failed') {
                const cur = callRef.current;
                if (cur) {
                    signal(cur.peer.id, 'hangup', { callId: cur.id, from: me.id }).catch(() => { });
                    log(cur.id, { ended_at: new Date().toISOString() });
                }
                finish('The connection dropped');
            }
        };
        pc.current = p;
        return p;
    };
    // through LiveKit: into the call's room, my microphone (and camera) out, the other person's sound and picture in
    const joinRoom = async (pass, s) => {
        const { Room, RoomEvent, Track } = await import('livekit-client');
        const r = new Room({ adaptiveStream: false, dynacast: true });
        room.current = r;
        const tracks = new Map();
        const show = () => { remote.current = tracks.size ? new MediaStream([...tracks.values()]) : null; tick((n) => n + 1); };
        r.on(RoomEvent.TrackSubscribed, (track, pub) => {
            tracks.set(pub.trackSid, track.mediaStreamTrack);
            show();
            setCall((x) => { if (x && !x.liveAt)
                haptic(14); return x ? { ...x, stage: 'live', liveAt: x.liveAt || Date.now() } : x; }); // a firm tap as the call connects
        });
        r.on(RoomEvent.TrackUnsubscribed, (track, pub) => { tracks.delete(pub.trackSid); show(); });
        r.on(RoomEvent.Reconnecting, () => setCall((x) => (x?.stage === 'live' ? { ...x, stage: 'connecting' } : x)));
        r.on(RoomEvent.Reconnected, () => setCall((x) => (x?.liveAt ? { ...x, stage: 'live' } : x)));
        // the other person left without a goodbye (closed the app, lost the network for good)
        r.on(RoomEvent.ParticipantDisconnected, () => {
            if (room.current !== r || r.remoteParticipants.size)
                return;
            const cur = callRef.current;
            if (cur?.liveAt) {
                log(cur.id, { ended_at: new Date().toISOString() });
                finish(`Call ended · ${mmss(Date.now() - cur.liveAt)}`);
            }
        });
        r.on(RoomEvent.Disconnected, () => {
            if (room.current !== r)
                return; // I hung up
            const cur = callRef.current;
            if (cur) {
                signal(cur.peer.id, 'hangup', { callId: cur.id, from: me.id }).catch(() => { });
                log(cur.id, { ended_at: new Date().toISOString() });
            }
            finish('The connection dropped');
        });
        await r.connect(pass.url, pass.token);
        if (room.current !== r) {
            r.disconnect().catch(() => { });
            return;
        }
        for (const t of s.getTracks())
            await r.localParticipant.publishTrack(t, { source: t.kind === 'audio' ? Track.Source.Microphone : Track.Source.Camera });
    };
    const getMedia = async (video) => {
        const { micId, camId, callLessData } = getPrefs(); // Settings > General > Call settings; Data and Storage > Use Less Data for Calls
        const s = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, ...(micId ? { deviceId: { ideal: micId } } : {}) },
            video: video ? { ...(callLessData ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } } : { width: { ideal: 1280 }, height: { ideal: 720 } }), ...(camId ? { deviceId: { ideal: camId } } : {}) } : false,
        });
        local.current = s;
        return s;
    };
    const addPending = async () => {
        const list = pending.current;
        pending.current = [];
        for (const c of list) {
            try {
                await pc.current.addIceCandidate(c);
            }
            catch { /* old */ }
        }
    };
    // ---------- calling out ----------
    const startCall = useCallback(async (person, roomId, video) => {
        if (callRef.current) {
            toast('You are already in a call');
            return;
        }
        if (!person)
            return;
        if (!navigator.mediaDevices?.getUserMedia) {
            toast('This browser cannot make calls');
            return;
        }
        let c = null;
        try {
            const { data: row, error } = await supabase.from('roar_calls').insert({ caller: me.id, callee: person.id, room_id: roomId, video }).select('id').single();
            if (error)
                throw new Error(/row-level security/i.test(error.message) ? `${nameOf(person)} does not take calls from you.` : errText(error));
            c = { id: row.id, peer: person, roomId, video, dir: 'out', stage: 'ringing', muted: false, camOff: false };
            setCall(c);
            const s = await getMedia(video);
            const pass = await livekitPass(c.id);
            if (pass) {
                c = { ...c, lk: true };
                setCall((x) => (x?.id === c.id ? { ...x, lk: true } : x));
                await signal(person.id, 'invite', { callId: c.id, from: me.id, roomId, video, lk: true });
                stopRing.current = ringer('out');
                await joinRoom(pass, s);
            }
            else {
                const p = newPeer(c);
                s.getTracks().forEach((t) => p.addTrack(t, s));
                const o = await p.createOffer();
                await p.setLocalDescription(o);
                await signal(person.id, 'invite', { callId: c.id, from: me.id, roomId, video, sdp: p.localDescription.toJSON() });
                stopRing.current = ringer('out');
            }
            ringTimer.current = setTimeout(() => {
                const cur = callRef.current;
                if (cur?.id === c.id && cur.stage === 'ringing') {
                    signal(person.id, 'cancel', { callId: c.id, from: me.id }).catch(() => { });
                    log(c.id, { status: 'missed', ended_at: new Date().toISOString() });
                    finish(`${nameOf(person)} did not answer`);
                }
            }, RING_FOR);
        }
        catch (e) {
            if (c && callRef.current?.id !== c.id)
                return; // hung up while it was still getting through
            if (c) {
                log(c.id, { status: 'cancelled', ended_at: new Date().toISOString() });
                signal(person.id, 'cancel', { callId: c.id, from: me.id }).catch(() => { });
            }
            finish(e?.name === 'NotAllowedError' ? 'RoarMe needs your microphone (and camera) to call' : errText(e));
        }
    }, [me.id, toast, finish]); // eslint-disable-line react-hooks/exhaustive-deps
    // ---------- answering ----------
    const accept = useCallback(async (withVideo) => {
        const c = callRef.current;
        if (!c || c.dir !== 'in')
            return;
        stopRing.current();
        stopRing.current = () => { };
        if (kitCall.current !== c.id)
            callKitEnd(c.id);
        setCall({ ...c, stage: 'connecting', video: withVideo });
        try {
            const s = await getMedia(withVideo);
            if (c.lk) {
                await joinRoom(await livekitPass(c.id), s);
                await signal(c.peer.id, 'answer', { callId: c.id, from: me.id });
            }
            else {
                const p = newPeer(c);
                s.getTracks().forEach((t) => p.addTrack(t, s));
                await p.setRemoteDescription(offer.current);
                const a = await p.createAnswer();
                await p.setLocalDescription(a);
                await signal(c.peer.id, 'answer', { callId: c.id, from: me.id, sdp: p.localDescription.toJSON() });
                await addPending();
            }
            log(c.id, { status: 'answered', answered_at: new Date().toISOString() });
        }
        catch (e) {
            if (callRef.current?.id !== c.id)
                return;
            signal(c.peer.id, 'hangup', { callId: c.id, from: me.id }).catch(() => { });
            finish(e?.name === 'NotAllowedError' ? 'RoarMe needs your microphone (and camera) to answer' : errText(e));
        }
    }, [me.id, finish]); // eslint-disable-line react-hooks/exhaustive-deps
    const decline = useCallback(() => {
        const c = callRef.current;
        if (!c)
            return;
        signal(c.peer.id, 'decline', { callId: c.id, from: me.id }).catch(() => { });
        log(c.id, { status: 'declined', ended_at: new Date().toISOString() });
        finish();
    }, [me.id, finish]); // eslint-disable-line react-hooks/exhaustive-deps
    const hangup = useCallback(() => {
        const c = callRef.current;
        if (!c)
            return;
        const ringing = c.stage === 'ringing' && c.dir === 'out';
        signal(c.peer.id, ringing ? 'cancel' : 'hangup', { callId: c.id, from: me.id }).catch(() => { });
        log(c.id, ringing ? { status: 'cancelled', ended_at: new Date().toISOString() } : { ended_at: new Date().toISOString() });
        finish(c.liveAt ? `Call ended · ${mmss(Date.now() - c.liveAt)}` : null);
    }, [me.id, finish]); // eslint-disable-line react-hooks/exhaustive-deps
    const toggleMute = () => {
        const t = local.current?.getAudioTracks()[0];
        if (!t)
            return;
        t.enabled = !t.enabled;
        setCall((x) => ({ ...x, muted: !t.enabled }));
    };
    const toggleCam = () => {
        const t = local.current?.getVideoTracks()[0];
        if (!t)
            return;
        t.enabled = !t.enabled;
        setCall((x) => ({ ...x, camOff: !t.enabled }));
    };
    // ---------- my inbox ----------
    useEffect(() => {
        let ch = null;
        let alive = true;
        (async () => {
            const { data } = await supabase.auth.getSession();
            if (data.session)
                supabase.realtime.setAuth(data.session.access_token);
            if (!alive)
                return;
            ch = supabase.channel(`call:${me.id}`, { config: { private: true, broadcast: { self: false } } });
            ch.on('broadcast', { event: '*' }, async ({ event, payload }) => {
                const cur = callRef.current;
                if (!payload?.callId)
                    return;
                if (event === 'invite') {
                    if (cur) {
                        signal(payload.from, 'busy', { callId: payload.callId, from: me.id }).catch(() => { });
                        return;
                    }
                    let peer = people.current[payload.from];
                    if (!peer) {
                        await loadPeople([payload.from]);
                        peer = people.current[payload.from] || { id: payload.from, username: '', display_name: 'Someone' };
                    }
                    offer.current = payload.sdp;
                    pending.current = [];
                    setCall({ id: payload.callId, peer, roomId: payload.roomId, video: !!payload.video, lk: !!payload.lk, dir: 'in', stage: 'ringing', muted: false, camOff: false });
                    // the iPhone's own call screen (CallKit) already rings for it: RoarMe's ring would only double it
                    if (!callKitOn())
                        stopRing.current = ringer('in');
                    if (kitWant.current?.id === payload.callId && Date.now() - kitWant.current.at < 60000) {
                        kitWant.current = null;
                        kitCall.current = payload.callId;
                        setTimeout(() => acceptRef.current?.(!!payload.video), 0);
                    }
                    if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                        try {
                            new Notification(nameOf(peer), { body: tr(payload.video ? 'Incoming video call' : 'Incoming call'), icon: peer.avatar_url || './icon.svg', tag: `call-${payload.callId}` });
                        }
                        catch { /* not here */ }
                    }
                    clearTimeout(ringTimer.current);
                    ringTimer.current = setTimeout(() => { if (callRef.current?.id === payload.callId && callRef.current.stage === 'ringing')
                        finish(`Missed call from ${nameOf(peer)}`); }, RING_FOR + 5000);
                    return;
                }
                if (!cur || cur.id !== payload.callId)
                    return;
                if (event === 'answer' && cur.lk) {
                    stopRing.current();
                    stopRing.current = () => { };
                    clearTimeout(ringTimer.current);
                    setCall((x) => (x.stage === 'live' ? x : { ...x, stage: 'connecting' }));
                }
                else if (event === 'answer' && pc.current) {
                    stopRing.current();
                    stopRing.current = () => { };
                    clearTimeout(ringTimer.current);
                    setCall((x) => ({ ...x, stage: 'connecting' }));
                    await pc.current.setRemoteDescription(payload.sdp);
                    await addPending();
                }
                else if (event === 'ice') {
                    if (pc.current?.remoteDescription) {
                        try {
                            await pc.current.addIceCandidate(payload.c);
                        }
                        catch { /* old */ }
                    }
                    else
                        pending.current.push(payload.c);
                }
                else if (event === 'decline') {
                    finish(`${nameOf(cur.peer)} declined`);
                }
                else if (event === 'busy') {
                    log(cur.id, { status: 'busy', ended_at: new Date().toISOString() });
                    finish(`${nameOf(cur.peer)} is on another call`);
                }
                else if (event === 'cancel') {
                    finish(`Missed call from ${nameOf(cur.peer)}`);
                }
                else if (event === 'hangup') {
                    finish(cur.liveAt ? `Call ended · ${mmss(Date.now() - cur.liveAt)}` : 'Call ended');
                }
            });
            ch.subscribe();
        })();
        return () => { alive = false; if (ch)
            supabase.removeChannel(ch); };
    }, [me.id]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => cleanup(), [cleanup]);
    // the iPhone's own call screen (CallKit, callkit.js): Answer, Decline, hang up and mute there act on the call here
    const acceptRef = useRef(null);
    acceptRef.current = accept;
    const declineRef = useRef(null);
    declineRef.current = decline;
    const hangupRef = useRef(null);
    hangupRef.current = hangup;
    useEffect(() => startCallKit(me.id, {
        answer: (id) => {
            const c = callRef.current;
            kitCall.current = id;
            if (c?.id === id && c.dir === 'in') {
                if (c.stage === 'ringing')
                    acceptRef.current?.(!!c.video);
                return;
            }
            kitWant.current = { id, at: Date.now() };
            // a RoarMe that was closed never heard the ring itself: the call is read from the log and answered through LiveKit
            setTimeout(async () => {
                if (kitWant.current?.id !== id || callRef.current)
                    return;
                const { data: row } = await supabase.from('roar_calls').select('id, caller, room_id, video, ended_at').eq('id', id).maybeSingle();
                if (kitWant.current?.id !== id || callRef.current)
                    return;
                kitWant.current = null;
                if (!row || row.ended_at) {
                    callKitEnd(id);
                    kitCall.current = '';
                    if (row)
                        toast('The call has ended');
                    return;
                }
                let peer = people.current[row.caller];
                if (!peer) {
                    await loadPeople([row.caller]);
                    peer = people.current[row.caller] || { id: row.caller, username: '', display_name: 'Someone' };
                }
                const c = { id, peer, roomId: row.room_id, video: !!row.video, lk: true, dir: 'in', stage: 'ringing', muted: false, camOff: false };
                callRef.current = c;
                setCall(c);
                acceptRef.current?.(!!row.video);
            }, 2500);
        },
        decline: async (id) => {
            if (callRef.current?.id === id) {
                declineRef.current?.();
                return;
            }
            if (kitWant.current?.id === id)
                kitWant.current = null;
            const { data: row } = await supabase.from('roar_calls').select('caller, ended_at').eq('id', id).maybeSingle();
            if (row && !row.ended_at) {
                signal(row.caller, 'decline', { callId: id, from: me.id }).catch(() => { });
                log(id, { status: 'declined', ended_at: new Date().toISOString() });
            }
        },
        hangup: (id) => { if (callRef.current?.id === id)
            hangupRef.current?.(); },
        mute: (id, muted) => {
            const t = local.current?.getAudioTracks()[0];
            if (callRef.current?.id !== id || !t)
                return;
            t.enabled = !muted;
            setCall((x) => (x ? { ...x, muted } : x));
        },
    }), [me.id]); // eslint-disable-line react-hooks/exhaustive-deps
    const screen = call && (_jsx(CallScreen, { call: call, local: local.current, remote: remote.current, onAccept: accept, onDecline: decline, onHangup: hangup, onMute: toggleMute, onCam: toggleCam }));
    return { startCall, screen, inCall: !!call };
}
function Video({ stream, muted, className }) {
    const ref = useRef(null);
    useEffect(() => {
        if (ref.current && ref.current.srcObject !== stream)
            ref.current.srcObject = stream || null;
        const sp = getPrefs().speakerId;
        if (!muted && sp && ref.current?.setSinkId)
            ref.current.setSinkId(sp).catch(() => { });
    }, [stream, muted]);
    return _jsx("video", { ref: ref, className: className, autoPlay: true, playsInline: true, muted: muted });
}
function CallScreen({ call, local, remote, onAccept, onDecline, onHangup, onMute, onCam }) {
    const [small, setSmall] = useState(false);
    const peer = call.peer;
    const remoteVideo = !!remote?.getVideoTracks().length;
    // the clock while talking ticks here, in the call screen only, not in the whole chat behind it (Alex, 21 Oct: RoarMe lighter)
    const [, tickClock] = useState(0);
    useEffect(() => {
        if (call.stage !== 'live')
            return undefined;
        const id = setInterval(() => tickClock((n) => n + 1), 1000);
        return () => clearInterval(id);
    }, [call.stage]);
    const status = call.stage === 'live' ? mmss(Date.now() - call.liveAt)
        : call.dir === 'in' && call.stage === 'ringing' ? (call.video ? 'Incoming video call' : 'Incoming call')
            : call.stage === 'ringing' ? 'Calling…' : 'Connecting…';
    return (_jsx(OnTop, { children: _jsxs("div", { className: `call${small ? ' call-small' : ''}${remoteVideo && call.stage !== 'ringing' ? ' has-video' : ''}`, children: [remoteVideo && _jsx(Video, { stream: remote, className: "call-remote" }), !remoteVideo && remote && _jsx(Video, { stream: remote, className: "call-audio" }), _jsxs("div", { className: "call-who", children: [!remoteVideo && _jsx("span", { className: `call-ring${call.stage === 'ringing' ? ' on' : ''}`, children: _jsx(Avatar, { src: peer.avatar_url, name: nameOf(peer), size: small ? 44 : 120 }) }), _jsx("b", { children: nameOf(peer) }), _jsx("small", { children: status })] }), call.video && local && call.stage !== 'ringing' && _jsx(Video, { stream: local, muted: true, className: `call-local${call.camOff ? ' off' : ''}` }), call.video && local && call.dir === 'out' && call.stage === 'ringing' && _jsx(Video, { stream: local, muted: true, className: "call-local" }), _jsx("div", { className: "call-acts", children: call.dir === 'in' && call.stage === 'ringing' ? (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "call-btn end", onClick: onDecline, "aria-label": "Decline", children: [I.phone, _jsx("small", { children: "Decline" })] }), call.video && _jsxs("button", { type: "button", className: "call-btn ok", onClick: () => onAccept(true), "aria-label": "Answer with video", children: [I.video, _jsx("small", { children: "Video" })] }), _jsxs("button", { type: "button", className: "call-btn ok", onClick: () => onAccept(false), "aria-label": "Answer", children: [I.phone, _jsx("small", { children: "Answer" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: `call-btn${call.muted ? ' on' : ''}`, onClick: onMute, "aria-label": "Mute", children: [call.muted ? svg(_jsx(_Fragment, { children: _jsx("path", { d: "M9 9v3a3 3 0 0 0 5 2.2M15 9.3V5a3 3 0 0 0-5.7-1.3M19 11a7 7 0 0 1-1.2 3.9M5 11a7 7 0 0 0 11.6 5.3M12 18v3M4 4l16 16" }) })) : I.mic, _jsx("small", { children: call.muted ? 'Unmute' : 'Mute' })] }), call.video && _jsxs("button", { type: "button", className: `call-btn${call.camOff ? ' on' : ''}`, onClick: onCam, "aria-label": "Camera", children: [I.video, _jsx("small", { children: call.camOff ? 'Camera on' : 'Camera off' })] }), _jsxs("button", { type: "button", className: "call-btn", onClick: () => setSmall((v) => !v), "aria-label": "Smaller", children: [small ? svg(_jsx("path", { d: "M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6" })) : svg(_jsx("path", { d: "M10 4v6H4M14 20v-6h6M4 10l6-6M20 14l-6 6" })), _jsx("small", { children: small ? 'Bigger' : 'Smaller' })] }), _jsxs("button", { type: "button", className: "call-btn end", onClick: onHangup, "aria-label": "End call", children: [I.phone, _jsx("small", { children: "End" })] })] })) })] }) }));
}
/* Recent Calls: one row per call, missed ones (to me) in red; a click calls back the same way. A call can be deleted
   from the list, one by one or all (Alex, 17 Oct): for you only, the other person keeps theirs (roar_call_hides) */
// filter ('all' | 'missed'), editing and clearTick come from the head of Calls (Alex, 14 Nov, from the iPhone's Phone app):
// while editing a red minus stands left of every call; a tap on it uncovers a red Delete at the row's right, as the
// Phone app does (Alex, 14 Nov evening: "the red minus left of the name, not the bin on the right"); Delete All bumps clearTick
// where a call's slide to Delete starts: this far from the screen's right edge (Alex, 19 Nov: "from the edge only")
export const CALL_EDGE = 72;
export function RecentCalls({ me, people, loadPeople, onCall, onInfo, empty = null, toast, filter = 'all', editing = false, clearTick = 0 }) {
    const [list, setList] = useState(null);
    const [busy, setBusy] = useState(false);
    const [armed, setArmed] = useState(null); // the call whose Delete is showing
    // a call slid to the left shows its Delete (Alex, 19 Nov: "on the phone, a slide to the left brings out delete"):
    // the row follows the finger; let go past 44px and Delete stays out; a slide back, or a tap, puts it away
    const slide = useRef(null);
    const [drag, setDrag] = useState(null); // { id, dx } while the finger moves
    // only from the screen's right edge (Alex, 19 Nov), unless this call's Delete is already out
    const tStart = (r) => (e) => { if (editing || e.touches.length !== 1)
        return; if (armed !== r.id && e.touches[0].clientX <= window.innerWidth - CALL_EDGE) {
        slide.current = null;
        return;
    } slide.current = { id: r.id, x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, open: armed === r.id }; };
    const tMove = (e) => {
        const s = slide.current;
        if (!s)
            return;
        const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
        if (!s.on) {
            if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                slide.current = null;
                return;
            }
            if (Math.abs(dx) < 10)
                return;
            s.on = true;
        }
        s.dx = Math.max(-110, Math.min(0, dx + (s.open ? -84 : 0)));
        setDrag({ id: s.id, dx: s.dx });
    };
    // a long press on a call (or a right click) offers Voice Call, Video Call and Message (Alex, 27 Nov)
    const [hold, setHold] = useState(null); // { other, room, x, y, at }
    const holdT = useRef(null);
    const holdAt = useRef(0);
    const holdStart = (r, other) => (e) => {
        clearTimeout(holdT.current);
        if (editing || armed || e.touches.length !== 1)
            return;
        const { clientX: x, clientY: y } = e.touches[0];
        holdT.current = setTimeout(() => { holdAt.current = Date.now(); setHold({ id: r.id, other, room: r.room_id, at: Date.now() }); haptic(12); }, 480);
    };
    const holdStop = () => clearTimeout(holdT.current);
    // the buttons leave as they came (Alex, 27 Nov: "an animation when they come and go"): .out for 220 ms, then gone
    const [holdOut, setHoldOut] = useState(false);
    const closeHold = () => { setHoldOut(true); setTimeout(() => { setHold(null); setHoldOut(false); }, 220); };
    useEffect(() => {
        if (!hold)
            return undefined;
        const off = (e) => { if (Date.now() - hold.at < 450)
            return; if (!e.target.closest?.('.call-cap.hold')) {
            infoShut.current = Date.now();
            closeHold();
        } };
        document.addEventListener('pointerdown', off, true);
        return () => document.removeEventListener('pointerdown', off, true);
    }, [hold]); // eslint-disable-line react-hooks/exhaustive-deps
    // the (i) slides a glass layer over that one call with what it was: kind, who, date, time, length (Alex, 27 Nov);
    // a tap anywhere else slides it back out to the right
    const [info, setInfoRaw] = useState(null);
    const [infoOut, setInfoOut] = useState(null);
    const infoRef = useRef(null);
    infoRef.current = info;
    const infoShut = useRef(0); // the tap that closes the layer does not also call back
    const setInfo = (f) => {
        const cur = infoRef.current;
        const next = typeof f === 'function' ? f(cur) : f;
        if (cur && cur !== next) {
            setInfoOut(cur);
            setTimeout(() => setInfoOut((o) => (o === cur ? null : o)), 320);
        }
        setInfoRaw(next);
    };
    useEffect(() => {
        if (!info)
            return undefined;
        const off = (e) => { if (!e.target.closest?.('.call-cap.info, .call-info')) {
            infoShut.current = Date.now();
            setInfo(null);
        } };
        document.addEventListener('pointerdown', off, true);
        return () => document.removeEventListener('pointerdown', off, true);
    }, [info]); // eslint-disable-line react-hooks/exhaustive-deps
    const tEnd = () => {
        const s = slide.current;
        slide.current = null;
        if (!s || !s.on)
            return;
        setDrag(null);
        setArmed(s.dx < -44 ? s.id : null);
    };
    useEffect(() => { if (!editing)
        setArmed(null); }, [editing]);
    useEffect(() => {
        let alive = true;
        const load = async () => {
            const [{ data }, { data: hid }] = await Promise.all([
                supabase.from('roar_calls').select('id, caller, callee, video, status, started_at, answered_at, ended_at, room_id').order('started_at', { ascending: false }).limit(100),
                supabase.from('roar_call_hides').select('call_id'),
            ]);
            if (!alive)
                return;
            const gone = new Set((hid || []).map((h) => h.call_id));
            const rows = (data || []).filter((r) => !gone.has(r.id));
            loadPeople(rows.map((r) => (r.caller === me.id ? r.callee : r.caller)));
            setList(rows);
        };
        load();
        const ch = supabase.channel(`calls-log-${me.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'roar_calls' }, load).subscribe();
        return () => { alive = false; supabase.removeChannel(ch); };
    }, [me.id]); // eslint-disable-line react-hooks/exhaustive-deps
    const hide = async (ids) => {
        if (!ids.length)
            return;
        setBusy(true);
        const { error } = await supabase.from('roar_call_hides').insert(ids.map((id) => ({ user_id: me.id, call_id: id })));
        setBusy(false);
        if (error) {
            toast?.('Could not delete');
            return;
        }
        setList((l) => l.filter((r) => !ids.includes(r.id)));
        toast?.(ids.length === 1 ? 'Call deleted' : 'Calls deleted');
    };
    const clearAll = () => { if (list?.length && window.confirm(`Delete all ${list.length} calls from your list? The other person keeps theirs.`))
        hide(list.map((r) => r.id)); };
    const firstTick = useRef(clearTick);
    useEffect(() => { if (clearTick !== firstTick.current) {
        firstTick.current = clearTick;
        clearAll();
    } }, [clearTick]); // eslint-disable-line react-hooks/exhaustive-deps
    if (list === null)
        return _jsx("p", { className: "muted rooms-none", children: "Loading\u2026" });
    if (!list.length)
        return empty;
    const isMissed = (r) => r.caller !== me.id && ['missed', 'cancelled'].includes(r.status);
    const shown = filter === 'missed' ? list.filter(isMissed) : list;
    if (!shown.length)
        return _jsxs("div", { className: "calls-empty", children: [_jsx("span", { className: "side-panel-ico", children: I.phone }), _jsx("b", { children: "No missed calls" })] });
    return (_jsxs("div", { className: `recent-calls${editing ? ' editing' : ''}`, children: [_jsx("div", { className: "hits-head calls-head", children: _jsx("span", { children: filter === 'missed' ? 'Missed Calls' : 'Recent Calls' }) }), _jsx("div", { className: "rooms contacts-list calls-list", children: shown.map((r) => {
                    const out = r.caller === me.id;
                    const other = people[out ? r.callee : r.caller] || { id: out ? r.callee : r.caller, display_name: '…' };
                    const missed = !out && ['missed', 'cancelled'].includes(r.status);
                    const dur = r.answered_at && r.ended_at ? mmss(new Date(r.ended_at) - new Date(r.answered_at)) : '';
                    const label = missed ? 'Missed' : out ? (r.status === 'answered' ? 'Outgoing' : r.status === 'declined' ? 'Declined' : r.status === 'busy' ? 'Busy' : 'No answer') : r.status === 'declined' ? 'Declined' : 'Incoming';
                    return (_jsxs("div", { className: `call-row${hold?.id === r.id || info === r.id || infoOut === r.id ? ' has-cap' : ''}${editing ? ' editing' : ''}${armed === r.id ? ' armed' : ''}${!editing && (armed === r.id || drag?.id === r.id) ? ' slid' : ''}${drag?.id === r.id ? ' dragging' : ''}`, style: !editing ? { '--slide': `${drag?.id === r.id ? drag.dx : armed === r.id ? -84 : 0}px` } : undefined, onTouchStart: (e) => { tStart(r)(e); holdStart(r, other)(e); }, onTouchMove: (e) => { holdStop(); tMove(e); }, onTouchEnd: () => { holdStop(); tEnd(); }, onTouchCancel: () => { holdStop(); tEnd(); }, onContextMenu: (e) => { if (editing)
                            return; e.preventDefault(); holdAt.current = Date.now(); setHold({ id: r.id, other, room: r.room_id, at: Date.now() }); }, children: [editing && _jsx("button", { type: "button", className: "call-minus", onClick: () => setArmed((a) => (a === r.id ? null : r.id)), "aria-label": "Delete this call", title: "Delete this call", children: _jsx("i", {}) }), _jsxs("button", { type: "button", className: "room call-log", onClick: () => { if (Date.now() - holdAt.current < 700 || Date.now() - infoShut.current < 500)
                                    return; if (editing || armed)
                                    setArmed(null);
                                else
                                    onCall(other, r.room_id, r.video); }, title: r.video ? 'Video call back' : 'Call back', children: [_jsx(Avatar, { src: other.avatar_url, name: nameOf(other), size: 34 }), _jsx("span", { className: "room-main call-name", children: _jsx("strong", { className: missed ? 'missed' : '', children: nameOf(other) }) }), _jsx("span", { className: `call-st${missed ? ' missed' : ''}`, title: label, children: _jsx("i", { className: `call-dir${out ? ' out' : ''}`, children: r.video ? I.video : I.phone }) })] }), !editing && onInfo && _jsx("button", { type: "button", className: "call-info", onClick: (e) => { e.stopPropagation(); setArmed(null); setInfo((v) => (v === r.id ? null : r.id)); }, "aria-label": `About ${nameOf(other)}`, title: "Info", children: _jsxs("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", "aria-hidden": "true", children: [_jsx("circle", { cx: "12", cy: "12", r: "9.25" }), _jsx("path", { d: "M12 10.8v6M12 7.6v.1", strokeWidth: "1.9" })] }) }), hold?.id === r.id && (_jsxs("div", { className: `call-cap hold${holdOut ? ' out' : ''}`, onClick: (e) => e.stopPropagation(), children: [_jsx("button", { type: "button", className: "round", "aria-label": "Voice Call", title: "Voice Call", onClick: () => { if (Date.now() - hold.at < 450)
                                            return; setHold(null); onCall(hold.other, hold.room, false); }, children: I.phoneHeavy }), _jsx("button", { type: "button", className: "round", "aria-label": "Video Call", title: "Video Call", onClick: () => { if (Date.now() - hold.at < 450)
                                            return; setHold(null); onCall(hold.other, hold.room, true); }, children: I.videoHeavy }), _jsx("button", { type: "button", className: "round", "aria-label": "Message", title: "Message", onClick: () => { if (Date.now() - hold.at < 450)
                                            return; setHold(null); window.dispatchEvent(new CustomEvent('roarme-dm', { detail: { id: hold.other.id } })); }, children: I.chats }), _jsx("button", { type: "button", className: "round", "aria-label": "Contact", title: "Contact", onClick: () => { if (Date.now() - hold.at < 450)
                                            return; setHold(null); window.dispatchEvent(new CustomEvent('roarme-card', { detail: { id: hold.other.id } })); }, children: I.person })] })), (info === r.id || infoOut === r.id) && (_jsxs("div", { className: `call-cap info${infoOut === r.id ? ' out' : ''}`, onClick: (e) => e.stopPropagation(), children: [_jsx("span", { className: `cs-ico${missed ? ' missed' : ''}`, children: r.video ? I.videoHeavy : I.phoneHeavy }), _jsxs("span", { className: "cs-text", children: [_jsxs("span", { className: "cs-l1", children: [r.video ? 'Video call' : 'Voice call', _jsx("em", { className: missed ? 'missed' : '', children: label })] }), _jsxs("span", { className: "cs-l2", children: [new Date(r.started_at).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }), ' · ', new Date(r.started_at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }), dur ? ` · ${dur}` : ''] })] })] })), editing && armed === r.id && _jsx("button", { type: "button", className: "call-del-go", disabled: busy, onClick: () => { setArmed(null); hide([r.id]); }, children: "Delete" }), !editing && (armed === r.id || drag?.id === r.id) && _jsx("button", { type: "button", className: "call-swipe-del", disabled: busy, onClick: () => { setArmed(null); hide([r.id]); }, children: "Delete" })] }, r.id));
                }) })] }));
}
