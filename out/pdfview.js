import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { I } from './ui.js';
/* A PDF opened inside RoarMe, as Telegram's (Alex, 15 Nov): full screen, the file's name on top, "1 of N" as you
   scroll, every page drawn sharp, and at the foot Save (to the phone's Files, or a download on a computer) and Share.
   The pages are drawn by pdf.js (pdfjs-dist 4.4.168, Apache 2.0), which comes with the app itself in public/pdfjs and
   is read only when a PDF is opened (it is large and most people never need it). Nothing is fetched from another site:
   an App Store app may not bring in code from outside. If it cannot load, Save and Share still work. */
const PDFJS = () => new URL('pdfjs/', document.baseURI).href;
let lib = null;
async function pdfjs() {
    if (lib)
        return lib;
    lib = (async () => {
        const m = await import(/* @vite-ignore */ `${PDFJS()}pdf.min.js`);
        m.GlobalWorkerOptions.workerSrc = `${PDFJS()}pdf.worker.min.js`;
        return m;
    })();
    try {
        return await lib;
    }
    catch (e) {
        lib = null;
        throw e;
    }
}
const SAVE_I = _jsx("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" }) });
const SHARE_I = _jsx("svg", { viewBox: "0 0 24 24", width: "22", height: "22", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M12 15V3.5M8 7.5l4-4 4 4M7 11H5.5A1.5 1.5 0 0 0 4 12.5v6A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H17" }) });
function Page({ doc, n, width }) {
    const ref = useRef(null);
    const [seen, setSeen] = useState(n <= 2);
    const [ratio, setRatio] = useState(1.414);
    useEffect(() => {
        const el = ref.current;
        if (seen || !el || typeof IntersectionObserver === 'undefined')
            return undefined;
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting)
            setSeen(true); }, { rootMargin: '800px' });
        io.observe(el);
        return () => io.disconnect();
    }, [seen]);
    useEffect(() => {
        if (!seen || !width)
            return undefined;
        let alive = true;
        let task = null;
        doc.getPage(n).then((page) => {
            if (!alive)
                return;
            const base = page.getViewport({ scale: 1 });
            setRatio(base.height / base.width);
            const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
            const vp = page.getViewport({ scale: (width / base.width) * dpr });
            const c = ref.current?.querySelector('canvas');
            if (!c)
                return;
            c.width = Math.round(vp.width);
            c.height = Math.round(vp.height);
            task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
            task.promise.catch(() => { });
        });
        return () => { alive = false; task?.cancel?.(); };
    }, [seen, width, doc, n]);
    return _jsx("div", { ref: ref, className: "pdfv-page", "data-page": n, style: { height: width ? width * ratio : undefined }, children: _jsx("canvas", {}) });
}
export function PdfView({ url, name, onClose }) {
    const [doc, setDoc] = useState(null);
    const [err, setErr] = useState('');
    const [at, setAt] = useState(1);
    const [width, setWidth] = useState(0);
    const box = useRef(null);
    useEffect(() => {
        let alive = true;
        let d = null;
        pdfjs().then((m) => m.getDocument({ url }).promise).then((x) => { d = x; if (alive)
            setDoc(x); }).catch(() => { if (alive)
            setErr('This PDF cannot be shown here. Save it or share it to open it.'); });
        return () => { alive = false; d?.destroy?.(); };
    }, [url]);
    useEffect(() => {
        const el = box.current;
        if (!el)
            return undefined;
        const fit = () => setWidth(Math.min(el.clientWidth - 24, 900));
        fit();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
        ro?.observe(el);
        return () => ro?.disconnect();
    }, []);
    useEffect(() => { const k = (e) => { if (e.key === 'Escape')
        onClose(); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, [onClose]);
    const onScroll = (e) => {
        const el = e.currentTarget;
        const mid = el.scrollTop + el.clientHeight / 3;
        let cur = 1;
        el.querySelectorAll('.pdfv-page').forEach((p) => { if (p.offsetTop <= mid)
            cur = Number(p.dataset.page); });
        setAt(cur);
    };
    const file = async () => {
        const blob = await (await fetch(url)).blob();
        return new File([blob], name || 'file.pdf', { type: 'application/pdf' });
    };
    const share = async () => {
        try {
            const f = await file();
            if (navigator.canShare?.({ files: [f] }))
                await navigator.share({ files: [f] });
            else
                save();
        }
        catch { /* closed */ }
    };
    // Save: on a phone the share sheet is the way into Files ("Save to Files"); on a computer a download with its name
    const save = async () => {
        try {
            const f = await file();
            if (navigator.canShare?.({ files: [f] }) && window.matchMedia?.('(pointer: coarse)').matches) {
                await navigator.share({ files: [f] });
                return;
            }
            const u = URL.createObjectURL(f);
            const a = document.createElement('a');
            a.href = u;
            a.download = f.name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(u), 4000);
        }
        catch { /* closed */ }
    };
    return createPortal(_jsxs("div", { className: "pdfv", role: "dialog", "aria-label": name || 'PDF', children: [_jsxs("div", { className: "pdfv-head", children: [_jsx("button", { type: "button", className: "round", onClick: onClose, "aria-label": "Close", children: I.x }), _jsx("b", { className: "pdfv-name", children: name || 'file.pdf' }), _jsx("span", { className: "pdfv-pad" })] }), _jsxs("div", { className: "pdfv-body", ref: box, onScroll: onScroll, children: [doc && _jsxs("span", { className: "pdfv-count", children: [at, " of ", doc.numPages] }), !doc && !err && _jsx("p", { className: "pdfv-wait", children: "Opening\u2026" }), err && _jsx("p", { className: "pdfv-wait", children: err }), doc && Array.from({ length: doc.numPages }, (_, k) => _jsx(Page, { doc: doc, n: k + 1, width: width }, k))] }), _jsxs("div", { className: "pdfv-foot", children: [_jsxs("button", { type: "button", onClick: save, "aria-label": "Save", children: [_jsx("i", { children: SAVE_I }), _jsx("span", { children: "Save" })] }), _jsxs("button", { type: "button", onClick: share, "aria-label": "Share", children: [_jsx("i", { children: SHARE_I }), _jsx("span", { children: "Share" })] })] })] }), document.body);
}
