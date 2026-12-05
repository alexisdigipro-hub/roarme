import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/* Sign in on a computer with the phone (Alex, 30 Nov: "Devices as Telegram's, with the QR"; supabase/qr-login.sql,
   Edge Function roar-qr). The computer's sign-in shows a QR code (QrSignIn): a fresh code every two minutes, asked about
   every 2 s. On the phone Settings > Devices > Link a Device opens the camera (QrScan), reads the code with jsQR
   (public/vendor/jsQR.js, loaded only then, nothing from another site), shows which computer it is and, on Sign In,
   approves it for this account; the computer then gets a one-time sign-in and opens RoarMe. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, errText, haptic, supabase } from './lib.js';
import { qrPath } from './qr.js';
const FN = `${SUPABASE_URL}/functions/v1/roar-qr`;
const PREFIX = 'RM-QR:';
async function qrCall(body, signedIn) {
    let auth = SUPABASE_KEY;
    if (signedIn) {
        const { data } = await supabase.auth.getSession();
        auth = data.session?.access_token || SUPABASE_KEY;
    }
    const r = await fetch(FN, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok)
        throw new Error(j.error || 'Something went wrong');
    return j;
}
// a readable name for the computer from its browser's own description
export function deviceName(ua = '') {
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Computer';
    const app = /Electron/.test(ua) ? 'RoarMe app' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    return `${app} on ${os}`;
}
/* the computer: the code, renewed before it runs out, and the sign-in once the phone says yes */
export function QrSignIn({ onBack }) {
    const [code, setCode] = useState(null); // { id, secret }
    const [state, setState] = useState('load'); // load | show | ok | err
    const [err, setErr] = useState('');
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);
    useEffect(() => {
        let timer = 0;
        let made = 0;
        let cur = null;
        const fresh = async () => {
            try {
                cur = await qrCall({ action: 'new' });
                made = Date.now();
                if (!alive.current)
                    return;
                setCode(cur);
                setState('show');
                setErr('');
            }
            catch (e) {
                if (alive.current) {
                    setState('err');
                    setErr(errText(e));
                }
            }
        };
        const tick = async () => {
            if (!alive.current)
                return;
            if (!cur || Date.now() - made > 110000)
                await fresh();
            else {
                try {
                    const r = await qrCall({ action: 'poll', id: cur.id, secret: cur.secret });
                    if (r.state === 'ok') {
                        setState('ok');
                        let { error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' });
                        if (error)
                            ({ error } = await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'email' }));
                        if (error && alive.current) {
                            setState('err');
                            setErr(errText(error));
                        }
                        return;
                    }
                    if (r.state === 'gone')
                        await fresh();
                }
                catch { /* a missed beat: the next one asks again */ }
            }
            timer = setTimeout(tick, 2000);
        };
        tick();
        return () => clearTimeout(timer);
    }, []);
    const qr = useMemo(() => (code ? qrPath(`${PREFIX}${code.id}.${code.secret}`) : null), [code]);
    return (_jsxs("div", { className: "auth-card qrl", children: [_jsx("h1", { children: "Sign in with your phone" }), _jsxs("div", { className: "qrl-code", children: [qr ? (_jsxs("svg", { viewBox: `0 0 ${qr.size} ${qr.size}`, role: "img", "aria-label": "QR code to sign in", shapeRendering: "crispEdges", children: [_jsx("rect", { width: qr.size, height: qr.size, fill: "#fff" }), _jsx("path", { d: qr.d, fill: "#111" })] })) : _jsx("span", { className: "qrl-wait" }), state === 'ok' && _jsx("span", { className: "qrl-ok", children: "\u2713" })] }), _jsxs("ol", { className: "qrl-steps", children: [_jsx("li", { children: "Open RoarMe on your phone" }), _jsx("li", { children: "Go to Settings, then Devices" }), _jsx("li", { children: "Tap Link a Device and point the phone at this code" })] }), err && _jsx("p", { className: "auth-err", children: err }), _jsx("div", { className: "auth-links", children: _jsx("button", { type: "button", onClick: onBack, children: "Sign in with Email Instead" }) })] }));
}
let jsqr = null;
const loadJsQR = () => jsqr || (jsqr = new Promise((ok, no) => {
    if (window.jsQR) {
        ok(window.jsQR);
        return;
    }
    const s = document.createElement('script');
    s.src = new URL('vendor/jsQR.js', document.baseURI).href;
    s.onload = () => (window.jsQR ? ok(window.jsQR) : no(new Error('The code reader did not load')));
    s.onerror = () => { jsqr = null; no(new Error('The code reader did not load')); };
    document.head.appendChild(s);
}));
/* the phone: the camera, the code read, which computer, and Sign In */
export function QrScan({ onClose, toast }) {
    const video = useRef(null);
    const [stage, setStage] = useState('scan'); // scan | ask | busy | done | err
    const [found, setFound] = useState(null); // { id, secret, ua }
    const [err, setErr] = useState('');
    useEffect(() => {
        let stream = null;
        let raf = 0;
        let stop = false;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        (async () => {
            try {
                const read = await loadJsQR();
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
                if (stop) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                const v = video.current;
                v.srcObject = stream;
                await v.play().catch(() => { });
                let last = 0;
                const look = async (t) => {
                    if (stop)
                        return;
                    raf = requestAnimationFrame(look);
                    if (t - last < 220 || !v.videoWidth)
                        return;
                    last = t;
                    const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w);
                    canvas.width = w;
                    canvas.height = h;
                    ctx.drawImage(v, 0, 0, w, h);
                    const hit = read(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
                    const text = hit?.data || '';
                    if (!text.startsWith(PREFIX))
                        return;
                    const [id, secret] = text.slice(PREFIX.length).split('.');
                    stop = true;
                    cancelAnimationFrame(raf);
                    haptic(14);
                    try {
                        const p = await qrCall({ action: 'peek', id, secret }, true);
                        setFound({ id, secret, ua: p.ua });
                        setStage('ask');
                    }
                    catch (e) {
                        setErr(errText(e));
                        setStage('err');
                    }
                };
                raf = requestAnimationFrame(look);
            }
            catch (e) {
                setErr(e?.name === 'NotAllowedError' ? 'RoarMe needs the camera to read the code. Allow it in Settings.' : errText(e));
                setStage('err');
            }
        })();
        return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
    }, []);
    const approve = async () => {
        setStage('busy');
        try {
            await qrCall({ action: 'approve', id: found.id, secret: found.secret }, true);
            haptic(14);
            setStage('done');
            setTimeout(() => { onClose(); toast?.('Signed in on your computer'); }, 1400);
        }
        catch (e) {
            setErr(errText(e));
            setStage('err');
        }
    };
    return (_jsxs("div", { className: "qrs", role: "dialog", "aria-label": "Link a device", children: [_jsx("video", { ref: video, className: "qrs-video", playsInline: true, muted: true }), _jsx("div", { className: "qrs-veil" }), _jsx("button", { type: "button", className: "round qrs-x", "aria-label": "Close", onClick: onClose, children: _jsx("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", children: _jsx("path", { d: "M6 6l12 12M18 6L6 18" }) }) }), stage === 'scan' && _jsxs(_Fragment, { children: [_jsx("div", { className: "qrs-frame" }), _jsx("p", { className: "qrs-hint", children: "Point the camera at the QR code on your computer" })] }), stage !== 'scan' && (_jsxs("div", { className: "qrs-card", children: [(stage === 'ask' || stage === 'busy') && found && _jsxs(_Fragment, { children: [_jsx("b", { children: "Sign in on this device?" }), _jsx("span", { children: deviceName(found.ua) }), _jsx("small", { children: "It will be signed in to your account, as this phone is." }), _jsxs("div", { className: "qrs-acts", children: [_jsx("button", { type: "button", className: "btn", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-main", disabled: stage === 'busy', onClick: approve, children: stage === 'busy' ? '…' : 'Sign In' })] })] }), stage === 'done' && _jsxs(_Fragment, { children: [_jsx("b", { className: "qrs-done", children: "\u2713 Signed in" }), _jsx("span", { children: "RoarMe is open on your computer." })] }), stage === 'err' && _jsxs(_Fragment, { children: [_jsx("b", { children: "Could not link" }), _jsx("span", { children: err }), _jsx("div", { className: "qrs-acts", children: _jsx("button", { type: "button", className: "btn btn-main", onClick: onClose, children: "Close" }) })] })] }))] }));
}
