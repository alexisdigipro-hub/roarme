// Qubi's App Store screenshots (7 Dec 2026), taken from the live site the app shows, at the 6.9" iPhone size
// (440 x 956 points at 3x = 1320 x 2868). Run by .github/workflows/qubi-appstore.yml; the pictures go to qubi-ios/appstore/shots.
// BASE can point at another copy of the site (a local one for a test).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.BASE || 'https://www.qubi.gr'
const OUT = new URL('./shots/', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' })
// as inside the app: no "add to home screen" offer, the app's own look
await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, platform: 'ios' } })
const page = await ctx.newPage()

const settle = async () => {
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {})
  // every picture in sight loaded, then a moment for the fades
  await page.evaluate(async () => {
    const imgs = [...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight })
    await Promise.all(imgs.map((i) => i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 8000) })))
  })
  await page.waitForTimeout(1500)
}
const go = async (path) => { await page.goto(BASE + path, { waitUntil: 'load' }); await page.waitForTimeout(3500); await settle() }
const shot = async (name) => { await page.screenshot({ path: OUT + name + '.png' }); console.log('took', name) }

await go('/trending'); await shot('1-trends')
const slug = await page.evaluate(() => (document.querySelector('a[href^="/video/"]') || {}).getAttribute?.('href') || '')
await go('/latest'); await shot('2-music-videos')
if (slug) { await go(slug); await shot('3-video') }
await go('/most-viewed/week'); await shot('4-most-viewed')
await go('/'); await shot('5-home')
await go('/records'); await shot('6-qubi-music')
await browser.close()
