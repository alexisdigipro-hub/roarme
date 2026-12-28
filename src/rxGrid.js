/* The moving RoarMoji of the picker (emojiPick.jsx), all on one canvas over the grid. Thirty animated pictures at once made an
   iPhone stutter (Alex, 28 Dec 2026): it unpacks every frame of every film again on each turn. Here all the frames of one
   RoarMoji are one still picture (public/rx/<pack>/s, 128 px a frame, ten in a row, made by scripts/roarmoji/sheet.py):
   unpacked once, and then only copied, by one clock, the ones in sight alone. */
import { calm } from './ui.jsx'
import { filmFrames, sheetOf } from './rx.jsx'

const S = 128, ROW = 10, FRAME = 1000 / 30

export function rxGrid(box, list, pack) {
  const cv = box.querySelector('canvas'), cells = [...box.querySelectorAll('button')], g = cv?.getContext('2d')
  if (!g || !sheetOf(list[0], pack) || typeof IntersectionObserver === 'undefined' || typeof createImageBitmap === 'undefined') return undefined
  const it = list.map((e, i) => ({ e, el: cells[i], pic: cells[i].querySelector('img'), n: filmFrames(e), here: false, bmp: null, asked: false, from: 0 }))
  let gone = false, raf = 0, last = -1, busy = 0
  const stop = new AbortController()

  const size = () => {
    const r = Math.min(3, window.devicePixelRatio || 1), w = Math.round(box.clientWidth * r), h = Math.round(box.clientHeight * r)
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
    it.forEach((x) => { const b = x.el, k = b.offsetWidth * 0.9728; x.w = k * r; x.x = (b.offsetLeft + (b.offsetWidth - k) / 2) * r; x.y = (b.offsetTop + (b.offsetHeight - k) / 2) * r })
    last = -1
  }
  const draw = (now) => {
    raf = 0
    if (gone) return
    const on = it.filter((x) => x.bmp && x.here), at = Math.floor(now / FRAME)
    if (at !== last) {
      last = at
      g.clearRect(0, 0, cv.width, cv.height)
      on.forEach((x) => {
        x.from ||= at
        const f = (at - x.from) % x.n
        g.drawImage(x.bmp, (f % ROW) * S, Math.floor(f / ROW) * S, S, S, x.x, x.y, x.w, x.w)
        if (!x.pic.dataset.drawn) x.pic.dataset.drawn = '1' // the still one under it goes as the moving one comes
      })
    }
    if (on.length) raf = requestAnimationFrame(draw)
  }
  const still = () => { cancelAnimationFrame(raf); raf = 0; last = -1; g.clearRect(0, 0, cv.width, cv.height); it.forEach((x) => { delete x.pic.dataset.drawn }) }
  // two at a time, from the top: the window opens and slides freely meanwhile
  const next = () => {
    if (gone || calm()) return
    const x = busy < 2 && it.find((y) => y.here && !y.asked)
    if (!x) return
    x.asked = true; busy += 1
    fetch(sheetOf(x.e, pack), { signal: stop.signal }).then((r) => { if (!r.ok) throw new Error('none'); return r.blob() }).then((b) => createImageBitmap(b))
      .then((b) => { if (gone) { b.close(); return } x.bmp = b; go() }, () => { /* it stays still */ })
      .finally(() => { busy -= 1; next() })
    next()
  }
  const go = () => { if (calm()) { still(); return } next(); raf ||= requestAnimationFrame(draw) }

  const eye = new IntersectionObserver((l) => { l.forEach((e) => { const x = it.find((y) => y.el === e.target); if (x) { x.here = e.isIntersecting; if (!x.here) delete x.pic.dataset.drawn } }); go() }, { rootMargin: '20px' })
  const wide = new ResizeObserver(size)
  size(); wide.observe(box); it.forEach((x) => eye.observe(x.el))
  window.addEventListener('roarme-prefs', go)
  return () => {
    gone = true
    stop.abort(); eye.disconnect(); wide.disconnect(); window.removeEventListener('roarme-prefs', go)
    still(); it.forEach((x) => x.bmp?.close())
    cv.width = cv.height = 0 // Safari gives the memory back at once
  }
}
