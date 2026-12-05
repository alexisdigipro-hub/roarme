import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { qrPath } from './qr.js';
import { Avatar, I, Modal } from './ui.js';
import { appUrl, nameOf } from './lib.js';
/* Invite people (Alex, 17 Oct): everyone has a personal link (…/roarme/?u=username) and its QR code. Whoever opens it
   signs up if they have no account yet, and a chat with the person who invited them opens by itself. The QR is drawn
   in the app (qr.js), so the link never goes to an outside service. */
const KEY = 'roarme-invite';
const NAME = /^[a-z0-9_]{3,24}$/;
// the website's own address, also inside the iPhone app, whose page lives at capacitor://localhost and opened nothing
// in Safari (Alex, 19 Nov: "I paste it in Safari and it goes nowhere")
// and since 22 Nov just the name after the address, roarme.app/username (Alex: "plain username for everyone");
// public/404.html turns such an address into ?u=username, and the old ?u= links keep working
export const inviteLink = (username) => `${appUrl()}${username}`;
/* a person's link handed to the iPhone app (roarme.app/username or ?u=username): kept as the pending invite, and the
   chat is told to open it now (Chat.jsx listens to roarme-invite) */
export function takeInviteUrl(url) {
    let u;
    try {
        u = new URL(url);
    }
    catch {
        return false;
    }
    if (u.searchParams.get('token_hash'))
        return false;
    const seg = u.pathname.replace(/^\/+|\/+$/g, '');
    const name = (u.searchParams.get('u') || (seg && !seg.includes('/') ? seg : '')).toLowerCase();
    if (!NAME.test(name))
        return false;
    try {
        localStorage.setItem(KEY, name);
    }
    catch {
        return false;
    }
    window.dispatchEvent(new CustomEvent('roarme-invite'));
    return true;
}
/* on load: a ?u=username in the address is kept until the person is signed in, then taken out of the address */
export function takeInvite() {
    try {
        const u = new window.URLSearchParams(window.location.search).get('u');
        if (u && NAME.test(u)) {
            localStorage.setItem(KEY, u);
            window.history.replaceState(null, '', window.location.pathname + window.location.hash);
        }
    }
    catch { /* private window */ }
}
export const pendingInvite = () => { try {
    const u = localStorage.getItem(KEY);
    return u && NAME.test(u) ? u : '';
}
catch {
    return '';
} };
export const clearInvite = () => { try {
    localStorage.removeItem(KEY);
}
catch { /* private window */ } };
export function InviteModal({ me, onClose, toast }) {
    const link = inviteLink(me.username);
    const qr = useMemo(() => qrPath(link), [link]);
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
        catch {
            toast?.('Copy did not work here');
        }
    };
    const canShare = typeof navigator !== 'undefined' && !!navigator.share;
    const share = () => navigator.share({ title: 'RoarMe', text: `Talk to me on RoarMe: @${me.username}`, url: link }).catch(() => { });
    return (_jsx(Modal, { title: "Invite people", onClose: onClose, children: _jsxs("div", { className: "inv", children: [_jsxs("div", { className: "inv-card", children: [_jsxs("span", { className: "inv-who", children: [_jsx(Avatar, { src: me.avatar_url, name: nameOf(me), size: 44 }), _jsxs("span", { children: [_jsx("b", { children: nameOf(me) }), _jsxs("small", { children: ["@", me.username] })] })] }), _jsx("span", { className: "inv-qr", children: _jsxs("svg", { viewBox: `0 0 ${qr.size} ${qr.size}`, role: "img", "aria-label": `QR code for ${link}`, shapeRendering: "crispEdges", children: [_jsx("rect", { width: qr.size, height: qr.size, fill: "#fff" }), _jsx("path", { d: qr.d, fill: "#111" })] }) }), _jsx("small", { className: "inv-hint", children: "Scan with the phone's camera" })] }), _jsxs("button", { type: "button", className: "inv-link", onClick: copy, title: "Copy", children: [_jsx("span", { children: link.replace(/^https?:\/\//, '') }), _jsx("i", { children: copied ? I.check : I.copy })] }), _jsxs("div", { className: "inv-acts", children: [_jsxs("button", { type: "button", className: "btn btn-main", onClick: copy, children: [copied ? I.check : I.link, _jsx("span", { children: copied ? 'Link copied' : 'Copy link' })] }), canShare && _jsxs("button", { type: "button", className: "btn", onClick: share, children: [I.forward, _jsx("span", { children: "Share" })] })] }), _jsx("p", { className: "inv-note", children: "Whoever opens your link signs up (if they have no account yet) and a chat with you opens by itself." })] }) }));
}
