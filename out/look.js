import { jsx as _jsx } from "react/jsx-runtime";
/* A contact's Look (Alex, 30 Nov: "when there is a photo, a colour from it for the page", and a way in Edit to choose
   the picture and the backdrop, our own and not Apple's). Kept per contact in roar_book.look:
   { pic: { kind: 'photo' | 'initials' | 'moji', pair, moji }, bg: { kind: 'auto' | 'color' | 'photo', color, img } }
   Only the one who saved the contact sees it. */
import { useEffect, useState } from 'react';
import { Avatar } from './ui.js';
import { mojiImg } from './moji.js';
import { initialsOf } from './lib.js';
export const PAIRS = [
    ['#3ccf86', '#11734a'], ['#ff9a3c', '#fb7b8e'], ['#aab6fb', '#2a3aa8'], ['#f48fa6', '#5a8cf5'],
    ['#4fd3ee', '#0e86c0'], ['#f3d27a', '#b8811a'], ['#ff5a5f', '#b3122b'], ['#b4befc', '#6f9cfd'],
    ['#c9a27a', '#5a4a3c'], ['#9be15d', '#00a86b'], ['#d6338a', '#7b4dff'], ['#7a7f8c', '#2b2d33'],
];
export const BG_COLOURS = ['#3a6ea5', '#2f8f83', '#5a8a3c', '#b4842a', '#b5532f', '#a83a4e', '#7b4dff', '#5d5f6b', '#2b2d33', '#8a6d55'];
// ---- colour helpers
const hexRgb = (h) => { const n = parseInt(String(h).replace('#', '').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function rgbHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn)
        return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
}
const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
// a calm page colour from any colour: never too bright, never too dark, so white words read on it
function pageOf(h, s, l) {
    const S = Math.min(s, 0.55), L = Math.min(0.5, Math.max(l <= 0.3 ? 0.2 : 0.34, l));
    return `linear-gradient(180deg, ${hsl(h, S, L)} 0%, ${hsl(h, S, Math.max(0.22, L - 0.08))} 100%)`;
}
const pageOfHex = (hex) => pageOf(...rgbHsl(...hexRgb(hex)));
// ---- the photo's own colour, worked out once and kept on the device
const TINT_KEY = 'roarme-tint';
let tints = null;
const readTints = () => { if (tints)
    return tints; try {
    tints = JSON.parse(localStorage.getItem(TINT_KEY) || '{}');
}
catch {
    tints = {};
} return tints; };
const keepTint = (url, v) => {
    const t = readTints();
    t[url] = v;
    const ks = Object.keys(t);
    if (ks.length > 300)
        for (const k of ks.slice(0, ks.length - 300))
            delete t[k];
    try {
        localStorage.setItem(TINT_KEY, JSON.stringify(t));
    }
    catch { /* full */ }
};
function tintOf(url) {
    return new Promise((ok) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const c = document.createElement('canvas');
                c.width = c.height = 32;
                const x = c.getContext('2d', { willReadFrequently: true });
                x.drawImage(img, 0, 0, 32, 32);
                const d = x.getImageData(0, 0, 32, 32).data;
                let r = 0, g = 0, b = 0, w = 0, ar = 0, ag = 0, ab = 0;
                for (let i = 0; i < d.length; i += 4) {
                    const [, s, l] = rgbHsl(d[i], d[i + 1], d[i + 2]);
                    ar += d[i];
                    ag += d[i + 1];
                    ab += d[i + 2];
                    if (l > 0.92 || l < 0.08)
                        continue;
                    const k = 0.15 + s * s;
                    r += d[i] * k;
                    g += d[i + 1] * k;
                    b += d[i + 2] * k;
                    w += k;
                }
                const n = d.length / 4;
                const [h, s, l] = w ? rgbHsl(r / w, g / w, b / w) : rgbHsl(ar / n, ag / n, ab / n);
                ok([h, s, l]);
            }
            catch {
                ok(null);
            }
        };
        img.onerror = () => ok(null);
        img.src = url;
    });
}
export function useTint(url) {
    const [v, setV] = useState(() => (url ? readTints()[url] || null : null));
    useEffect(() => {
        if (!url) {
            setV(null);
            return;
        }
        const had = readTints()[url];
        if (had) {
            setV(had);
            return;
        }
        let live = true;
        tintOf(url).then((t) => { if (!live)
            return; if (t)
            keepTint(url, t); setV(t); });
        return () => { live = false; };
    }, [url]);
    return v;
}
// what the page wears: { bg: css background, img: a photo shown whole at the top as a poster } or null for the theme's page
// photo: the contact's own picture (for 'poster'); imgTint: the colour of the poster's photo, for the page under it
export function backdropOf(look, tint, photo, imgTint) {
    const b = look?.bg || {};
    const p = look?.pic || {};
    if (b.kind === 'none')
        return null;
    if (b.kind === 'color' && b.color)
        return { bg: pageOfHex(b.color) };
    const img = b.kind === 'poster' ? photo : b.kind === 'photo' ? b.img : '';
    if (img) {
        const t = imgTint || tint;
        return { bg: t ? pageOf(t[0], Math.min(t[1], 0.35), Math.min(t[2], 0.3)) : 'linear-gradient(180deg, #2b2b30, #18181b)', img };
    }
    // auto: from the picture shown
    if (p.kind === 'initials' || p.kind === 'moji')
        return { bg: pageOfHex((PAIRS[p.pair] || PAIRS[0])[1]) };
    if (tint)
        return { bg: pageOf(...tint) };
    return null;
}
// the photo a look lays as a poster, to read its colour
export const posterOf = (look, photo) => (look?.bg?.kind === 'poster' ? photo : look?.bg?.kind === 'photo' ? look.bg.img : '') || '';
// The official RoarMe account's card wears this poster for everyone who has not set a look of their own for it
// (Alex, 1 Dec: "this is how I want the RoarMe account to show to everyone")
const OFFICIAL_LOOKS = {
    '7a1b982a-5e1e-441c-a1c0-0a99aa1fb3a5': { bg: { kind: 'photo', img: 'https://bzmjhbnwhdwmncxkqkdl.supabase.co/storage/v1/object/public/roar-avatars/9707916f-5e0f-4023-bb0b-b99d822c2814/backdrop-1796088648944.jpg' }, pic: { kind: 'photo', pair: 0 } },
};
export const lookFor = (look, personId) => (look?.bg?.kind || look?.pic?.kind ? look : OFFICIAL_LOOKS[personId] || look);
// what Modal takes as its tone
export const toneOf = (bd) => (bd ? { bg: bd.bg, img: bd.img || '' } : null);
// the round picture as the look says, else the usual Avatar
export function LookAvatar({ look, photo, name, size = 96 }) {
    const p = look?.pic || {};
    if (p.kind === 'moji' && mojiImg(p.moji)) {
        const [a, b] = PAIRS[p.pair] || PAIRS[0];
        return _jsx("span", { className: "av lk-av lk-moji", style: { width: size, height: size, '--ia': a, '--ib': b }, children: _jsx("img", { src: mojiImg(p.moji), alt: "", draggable: "false" }) });
    }
    if (p.kind === 'initials' || (!photo && p.pair != null)) {
        const [a, b] = PAIRS[p.pair] || PAIRS[0];
        return _jsx("span", { className: "av av-init lk-av", style: { width: size, height: size, fontSize: size * 0.38, '--ia': a, '--ib': b }, children: initialsOf(name || '?') });
    }
    return _jsx(Avatar, { src: photo, name: name, size: size });
}
