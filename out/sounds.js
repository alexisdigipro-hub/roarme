/* RoarMe's own sounds (Alex, 30 Nov: "put them all", from the sample https://claude.ai/artifact/AArrCeJa1hmAhQBUwPxTwF):
   new message sounds (M1 to M10), a sound when a message is sent (S1 to S4), a sound for mentions and Urgent messages
   (U1 to U4) and the ring while RoarMe is open (R1 to R6). All are drawn here with WebAudio, no files; the same code
   renders the iPhone app's notification files (scripts/push-sounds.mjs runs synth() in Chromium's OfflineAudioContext),
   so a sound is the same in the app and on the lock screen. No imports: the script loads this file as it is. */
// a voice: one note of a kind, with its overtones and its fall
function voice(c, out, w, f, t, len, o) {
    const track = o.track || (() => { });
    if (w === 'noise') {
        const n = Math.max(1, Math.floor(c.sampleRate * len));
        const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
        let seed = 7;
        for (let i = 0; i < n; i++) {
            seed = (seed * 16807) % 2147483647;
            d[i] = (seed / 2147483647) * 2 - 1;
        }
        const s = c.createBufferSource();
        s.buffer = b;
        track(s);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.2;
        bp.frequency.setValueAtTime(o.up ? 600 : 3000, t);
        bp.frequency.exponentialRampToValueAtTime(o.up ? 4000 : 500, t + len);
        const g = c.createGain();
        fall(g, t, 0.5, 0.03, len);
        s.connect(bp).connect(g).connect(out);
        s.start(t);
        s.stop(t + len);
        return;
    }
    const parts = w === 'mallet' ? [[1, 0.16, 0.003, len || 0.42], [4, 0.035, 0.003, 0.09]]
        : w === 'bell' ? [[1, 0.14, 0.004, len || 1], [2.76, 0.05, 0.004, (len || 1) * 0.5], [5.4, 0.02, 0.004, 0.2]]
            : w === 'wood' ? [[1, 0.2, 0.002, len || 0.14], [2.4, 0.06, 0.002, 0.05]]
                : w === 'soft' ? [[1, 0.12, 0.03, len || 0.4], [2, 0.03, 0.03, 0.25]]
                    : w === 'growl' ? [[1, 0.07, 0.04, len || 0.4]]
                        : [[1, 0.13, 0.01, len || 0.3]];
    for (const [m, peak, up, l] of parts) {
        const os = c.createOscillator();
        track(os);
        os.type = w === 'growl' ? 'sawtooth' : w === 'soft' ? 'triangle' : 'sine';
        os.frequency.setValueAtTime(f * m, t);
        if (o.slide)
            os.frequency.exponentialRampToValueAtTime(f * m * o.slide, t + l);
        if (o.wob) {
            os.frequency.linearRampToValueAtTime(f * 1.4, t + l / 2);
            os.frequency.linearRampToValueAtTime(f, t + l);
        }
        const g = c.createGain();
        fall(g, t, peak, up, l);
        let last = g;
        if (w === 'growl') {
            const lp = c.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 900;
            g.connect(lp);
            last = lp;
            const lfo = c.createOscillator();
            track(lfo);
            lfo.frequency.value = 28;
            const lg = c.createGain();
            lg.gain.value = f * 0.08;
            lfo.connect(lg).connect(os.frequency);
            lfo.start(t);
            lfo.stop(t + l);
        }
        os.connect(g);
        last.connect(out);
        os.start(t);
        os.stop(t + l + 0.05);
    }
}
function fall(g, t, peak, up, len) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}
// one sound into a destination, with a little room (one soft echo); the seconds it lasts
export function synth(c, dest, spec, at = 0, o = {}) {
    const t0 = (at || c.currentTime) + 0.03;
    const out = c.createGain();
    out.gain.value = 1;
    out.connect(dest);
    const dl = c.createDelay();
    dl.delayTime.value = 0.11;
    const fb = c.createGain();
    fb.gain.value = 0.18;
    out.connect(dl);
    dl.connect(fb).connect(dest);
    const v = { ...spec, track: o.track };
    if (spec.ring) {
        for (const [f, d, l] of spec.ring)
            voice(c, out, spec.w, f, t0 + d, l || (spec.w === 'bell' ? 0.9 : 0.5), v);
        return Math.max(...spec.ring.map(([, d, l]) => d + (l || (spec.w === 'bell' ? 0.9 : 0.5)))) + 0.3;
    }
    let end = 0;
    for (const [f, d, l] of spec.n) {
        voice(c, out, spec.w, f, t0 + d, l || spec.len, v);
        end = Math.max(end, d + (l || spec.len || 0.5));
    }
    return end + 0.3;
}
// [key, label, spec]
export const MSG_NEW = [
    ['pebble', 'Pebble', { w: 'mallet', n: [[988, 0], [1319, 0.09]] }],
    ['bubble', 'Bubble', { w: 'sine', slide: 1.6, n: [[520, 0, 0.18]] }],
    ['dew', 'Dew', { w: 'mallet', n: [[1568, 0]], len: 0.6 }],
    ['velvet', 'Velvet', { w: 'soft', n: [[659, 0], [880, 0.12]] }],
    ['spark', 'Spark', { w: 'mallet', n: [[1760, 0], [2093, 0.06], [2637, 0.12]] }],
    ['wood', 'Wood', { w: 'wood', n: [[880, 0], [1175, 0.1]] }],
    ['breeze', 'Breeze', { w: 'sine', slide: 0.6, n: [[1400, 0, 0.3]] }],
    ['bell', 'Glass Bell', { w: 'bell', n: [[1047, 0]], len: 1.1 }],
    ['nudge', 'Nudge', { w: 'wood', n: [[440, 0], [440, 0.14]] }],
    ['purr', 'Lion Purr', { w: 'growl', n: [[110, 0, 0.35]] }],
];
export const SENT = [
    ['swoosh', 'Swoosh', { w: 'noise', up: true, n: [[0, 0, 0.22]] }],
    ['tick', 'Tick', { w: 'wood', n: [[2200, 0]], len: 0.05 }],
    ['lift', 'Lift', { w: 'sine', slide: 1.5, n: [[700, 0, 0.12]] }],
    ['flick', 'Flick', { w: 'mallet', n: [[2349, 0]], len: 0.12 }],
];
export const URGENT = [
    ['alertbell', 'Alert Bell', { w: 'bell', n: [[1319, 0], [1568, 0.22]], len: 0.9 }],
    ['triple', 'Triple Ping', { w: 'mallet', n: [[1760, 0], [1760, 0.14], [1760, 0.28]] }],
    ['lionroar', 'Roar', { w: 'growl', n: [[130, 0, 0.5]] }],
    ['siren', 'Siren Light', { w: 'sine', wob: true, n: [[900, 0, 0.6]] }],
];
// a ring: played again every `every` seconds while the call rings
export const RINGS = [
    ['classic', 'Classic', { w: 'mallet', every: 2, ring: [[784, 0], [988, 0.18], [784, 0.36], [988, 0.54]] }],
    ['marimba', 'Marimba', { w: 'wood', every: 2, ring: [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.56], [659, 0.7]] }],
    ['chimes', 'Chimes', { w: 'bell', every: 2.4, ring: [[1047, 0], [1319, 0.3], [1568, 0.6]] }],
    ['pulse', 'Pulse', { w: 'soft', every: 2, ring: [[660, 0], [660, 0.12], [990, 0.36], [990, 0.48]] }],
    ['night', 'Night', { w: 'soft', every: 2.6, ring: [[392, 0], [523, 0.4], [587, 0.8]] }],
    ['roarring', 'Roar Ring', { w: 'growl', every: 2.2, ring: [[130, 0, 0.4], [196, 0.55, 0.3]] }],
];
export const SPEC = Object.fromEntries([...MSG_NEW, ...SENT, ...URGENT, ...RINGS].map(([k, , s]) => [k, s]));
