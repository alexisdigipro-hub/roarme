// The new sounds of src/sounds.js (Alex, 30 Nov) as files for the iPhone app's notifications: the very synth() of the
// app is run in Chromium's OfflineAudioContext and written to mobile/sounds/<key>.wav (16-bit mono, 44.1 kHz), so the
// lock screen plays what RoarMe plays. Run again after a change to sounds.js:
//   node scripts/push-sounds-synth.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const src = readFileSync(new URL('../src/sounds.js', import.meta.url), 'utf8').replace(/^export /gm, '')
const browser = await chromium.launch()
const page = await browser.newPage()
await page.addScriptTag({ content: `${src}\nwindow.S = { synth, MSG_NEW, URGENT, SPEC }` })
const keys = await page.evaluate(() => [...window.S.MSG_NEW, ...window.S.URGENT].map(([k]) => k))
for (const key of keys) {
  const pcm = await page.evaluate(async (k) => {
    const RATE = 44100
    const probe = new OfflineAudioContext(1, RATE, RATE)
    const len = window.S.synth(probe, probe.destination, window.S.SPEC[k], 0) + 0.4
    const c = new OfflineAudioContext(1, Math.ceil(len * RATE), RATE)
    window.S.synth(c, c.destination, window.S.SPEC[k], 0)
    const buf = await c.startRendering()
    return Array.from(buf.getChannelData(0))
  }, key)
  const n = pcm.length
  const top = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1
  const out = Buffer.alloc(44 + n * 2)
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 2, 4); out.write('WAVE', 8)
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22)
  out.writeUInt32LE(44100, 24); out.writeUInt32LE(88200, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34)
  out.write('data', 36); out.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (pcm[i] / top) * 0.9)) * 32767), 44 + i * 2)
  writeFileSync(new URL(`../mobile/sounds/${key}.wav`, import.meta.url), out)
  console.log(key, (n / 44100).toFixed(2) + ' s')
}
await browser.close()
