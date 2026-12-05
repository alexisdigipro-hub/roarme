import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isIOS, isStandalone, onPhone } from './push.js';
/* RoarMe opened in a phone's browser: a card in the middle of the screen asks to put it on the Home Screen (Alex, 21 Oct).
   Android (Chrome, Edge, Samsung) hands the page its own install window: one tap on Install App opens it.
   An iPhone lets no page do that, so the card shows the two taps in Safari's Share menu instead.
   "Not Now" keeps it away for three days; it never shows inside a frame, in the desktop app or once installed. */
const LATER_KEY = 'roarme-install-later';
const LATER_MS = 3 * 24 * 3600 * 1000;
let deferred = null;
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('roar-installable')); });
    window.addEventListener('appinstalled', () => { deferred = null; });
}
const wanted = () => {
    if (typeof window === 'undefined' || !onPhone() || isStandalone() || window.roarDesktop)
        return false;
    if (window.parent !== window)
        return false;
    try {
        return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) > LATER_MS;
    }
    catch {
        return true;
    }
};
const shareIco = _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("path", { d: "M12 3v12M8 7l4-4 4 4" }), _jsx("path", { d: "M6 11H5v10h14V11h-1" })] });
const addIco = _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [_jsx("rect", { x: "4", y: "4", width: "16", height: "16", rx: "4" }), _jsx("path", { d: "M12 8v8M8 12h8" })] });
const menuIco = _jsxs("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "currentColor", "aria-hidden": "true", children: [_jsx("circle", { cx: "12", cy: "5", r: "1.8" }), _jsx("circle", { cx: "12", cy: "12", r: "1.8" }), _jsx("circle", { cx: "12", cy: "19", r: "1.8" })] });
export function InstallPrompt() {
    const [open, setOpen] = useState(false);
    const [steps, setSteps] = useState(false);
    useEffect(() => {
        if (!wanted())
            return;
        const t = setTimeout(() => setOpen(true), 1500); // after the first paint, not over the splash
        return () => clearTimeout(t);
    }, []);
    if (!open)
        return null;
    const later = () => { try {
        localStorage.setItem(LATER_KEY, String(Date.now()));
    }
    catch { /* private mode */ } setOpen(false); };
    const install = async () => {
        if (deferred) {
            const e = deferred;
            deferred = null;
            try {
                e.prompt();
                const r = await e.userChoice;
                if (r?.outcome === 'accepted') {
                    setOpen(false);
                    return;
                }
            }
            catch { /* falls back to the steps */ }
        }
        setSteps(true);
    };
    const ios = isIOS();
    return createPortal(_jsx("div", { className: "modal-back install-back", onMouseDown: (e) => { if (e.target === e.currentTarget)
            later(); }, children: _jsxs("div", { className: "install-card", role: "dialog", "aria-label": "Install RoarMe", children: [_jsx("img", { src: `${"/"}icon.svg`, alt: "" }), _jsx("h2", { children: "Get the RoarMe App" }), !steps
                    ? _jsx("p", { children: "Add RoarMe to your Home Screen: it opens full screen, like an app, with notifications when it is closed." })
                    : ios
                        ? _jsxs("ol", { className: "install-steps", children: [_jsxs("li", { children: [_jsx("span", { className: "install-ico", children: shareIco }), _jsxs("span", { children: ["Tap ", _jsx("b", { children: "Share" }), " in Safari's bar"] })] }), _jsxs("li", { children: [_jsx("span", { className: "install-ico", children: addIco }), _jsxs("span", { children: ["Tap ", _jsx("b", { children: "Add to Home Screen" })] })] })] })
                        : _jsxs("ol", { className: "install-steps", children: [_jsxs("li", { children: [_jsx("span", { className: "install-ico", children: menuIco }), _jsxs("span", { children: ["Open the browser's ", _jsx("b", { children: "menu" })] })] }), _jsxs("li", { children: [_jsx("span", { className: "install-ico", children: addIco }), _jsxs("span", { children: ["Tap ", _jsx("b", { children: "Add to Home Screen" }), " or ", _jsx("b", { children: "Install App" })] })] })] }), !steps && _jsx("button", { type: "button", className: "btn btn-main install-go", onClick: install, children: "Install App" }), _jsx("button", { type: "button", className: "btn install-later", onClick: steps ? () => setOpen(false) : later, children: steps ? 'Done' : 'Not Now' })] }) }), document.body);
}
