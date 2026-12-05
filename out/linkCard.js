import { jsx as _jsx } from "react/jsx-runtime";
// The card under a link in a message (Alex, 5 Dec 2026, "1" of the comparison with other chats): the page's picture,
// site, title and a line, asked of the Edge Function roar-unfurl once it comes into sight, kept on the device.
import { useEffect, useRef, useState } from 'react';
import { supabase } from './lib.js';
const KEY = 'roarme-unfurl';
const MAX = 300;
const mem = new Map();
const flying = new Map();
let loaded = false;
function load() {
    if (loaded)
        return;
    loaded = true;
    try {
        for (const [u, d] of JSON.parse(localStorage.getItem(KEY) || '[]'))
            mem.set(u, d);
    }
    catch { /* nothing kept */ }
}
function keep(u, d) {
    mem.delete(u);
    mem.set(u, d);
    while (mem.size > MAX)
        mem.delete(mem.keys().next().value);
    try {
        localStorage.setItem(KEY, JSON.stringify([...mem]));
    }
    catch { /* full or blocked */ }
}
export function unfurl(url) {
    load();
    if (mem.has(url))
        return Promise.resolve(mem.get(url));
    if (flying.has(url))
        return flying.get(url);
    const p = supabase.functions.invoke('roar-unfurl', { body: { url } })
        .then(({ data, error }) => {
        if (error || !data)
            return null;
        const d = data.none ? { none: true } : { title: data.title || '', desc: data.desc || '', image: data.image || '', site: data.site || '', final: data.final || url };
        keep(url, d);
        return d;
    })
        .catch(() => null)
        .finally(() => flying.delete(url));
    flying.set(url, p);
    return p;
}
// the first web address in a text, without the punctuation that ends a sentence
export function firstUrl(s) {
    if (typeof s !== 'string')
        return '';
    const m = s.match(/\bhttps?:\/\/[^\s<>"')\]]+/i) || s.match(/(?:^|\s)(www\.[^\s<>"')\]]+)/i);
    if (!m)
        return '';
    const u = (m[1] || m[0]).replace(/[.,;:!?]+$/, '');
    return /^www\./i.test(u) ? `https://${u}` : u;
}
export function LinkCard({ url }) {
    load();
    const [d, setD] = useState(() => mem.get(url) || null);
    const ref = useRef(null);
    useEffect(() => {
        if (d || !url)
            return;
        const el = ref.current;
        if (!el)
            return;
        let gone = false;
        const go = () => unfurl(url).then((x) => { if (!gone && x)
            setD(x); });
        if (!('IntersectionObserver' in window)) {
            go();
            return () => { gone = true; };
        }
        const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) {
            io.disconnect();
            go();
        } }, { rootMargin: '300px' });
        io.observe(el);
        return () => { gone = true; io.disconnect(); };
    }, [url, d]);
    // only the page's picture, rounded, straight in the message: no box, no site, title or line (Alex, 5 Dec: "C, only the image")
    if (d?.none || (d && !d.image))
        return null;
    if (!d)
        return _jsx("span", { ref: ref, className: "unf-wait", "aria-hidden": "true" });
    return (_jsx("a", { className: "unf-pic", href: d.final || url, target: "_blank", rel: "noreferrer noopener", onClick: (e) => e.stopPropagation(), "aria-label": d.title || 'Open link', children: _jsx("img", { src: d.image, alt: "", loading: "lazy", referrerPolicy: "no-referrer", onError: (e) => { e.currentTarget.parentElement.style.display = 'none'; } }) }));
}
