// Is someone looking at RoarMe? (Alex, 26 Dec 2026: "they sent me many messages and the phone shows only one": the Mac app, with
// the chat open behind other windows, had read each of them as it came.) On a phone: the page is shown. On a computer: the
// window is in front as well, and the mouse or the keys moved in the last two minutes. onLook(fn) tells when someone is back.
const AWAY = 120e3
const back = new Set()
let last = Date.now()
// a computer with a touch screen may say its first pointer is the finger: Windows, a Chromebook and a Mac (an iPad says Mac too,
// but with touch) are computers by name
const byName = typeof navigator !== 'undefined' && (/Windows NT|CrOS/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1)))
const computer = () => (byName || window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) && !window.Capacitor?.isNativePlatform?.()
export const looking = () => !document.hidden && (!computer() || (document.hasFocus() && Date.now() - last < AWAY))
// in front, however long ago the mouse moved: what plays by itself goes on (livePic.jsx)
export const inFront = () => !document.hidden && (!computer() || document.hasFocus())
let told = typeof document !== 'undefined' && looking()
const check = () => {
  const now = looking()
  if (now && !told) back.forEach((fn) => fn())
  told = now
}
if (typeof window !== 'undefined') {
  const moved = () => { const away = Date.now() - last >= AWAY; last = Date.now(); if (away || !told) { told = false; check() } }
  for (const k of ['mousemove', 'pointerdown', 'keydown', 'wheel', 'focus']) window.addEventListener(k, moved, { capture: true, passive: true })
  window.addEventListener('blur', check)
  document.addEventListener('visibilitychange', check)
}
export const onLook = (fn) => { back.add(fn); return () => back.delete(fn) }
