import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { haptic } from './lib.js'
import { svg } from './ui.jsx'

// a pull down to refresh on every other page too (Alex, 25 Nov: "wherever I am, a swipe down refreshes and stays on that
// page"): Settings and its pages, Calls, Media and the rest; the chat list, Contacts and the mail have their own, and a
// chat, a window, a sheet or a field are left alone. It reloads, and stay.js brings the same page back.
// It gives back the arrow that turns; the app's frame (Chat.jsx, mailApp.jsx) puts it on the page.
// mail: the RoarMail app, where the mail's home has no pull of its own and takes this one too.
export function usePagePull(mail = false) {
  const [gPull, setGPull] = useState(0)
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return undefined
    const SKIP = '.rooms-pager, .contacts, .modal-back, .as-sheet, .room-view, .prw-phone, .bw, .lock, .phx, .rpl, .menu, .ctx, input, textarea, select, [contenteditable], .tabs, .foot'
    // inside ROARMAIL past its home (folders, a list, an open mail) the chat list's own pull does not run: this one does
    const OWN = mail ? '.rmx' : '.rmx:not(.rmx-accl)'
    const scroller = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n } return document.scrollingElement }
    let g = null
    const start = (e) => {
      g = null
      if (e.touches.length !== 1 || !e.target.closest || !e.target.closest('.app')) return
      if (e.target.closest(SKIP) && !(e.target.closest(OWN) && !e.target.closest('input, textarea, select, [contenteditable], .menu'))) return
      const sc = scroller(e.target)
      if (sc && sc.scrollTop > 0) return
      g = { y: e.touches[0].clientY, x: e.touches[0].clientX, p: 0, felt: false, sure: false }
    }
    const move = (e) => {
      if (!g) return
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y
      // the first moves of a finger wobble a little every way: decide only once it has gone 10 px (Alex, 25 Nov: the pull
      // never caught on the iPhone, its first move was often a pixel sideways or up)
      if (!g.sure) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; g.sure = true }
      if (dy <= 0 || Math.abs(dx) > dy) { if (g.p) setGPull(0); g = null; return }
      const p = Math.max(0, Math.min(1.15, (dy - 60) / 130))
      if (p >= 1 && !g.felt) { g.felt = true; haptic(8) }
      g.p = p
      setGPull(Math.round(p * 20) / 20)
    }
    const end = () => { const x = g; g = null; if (!x) return; if (x.p >= 1) { setGPull(2); setTimeout(() => window.location.reload(), 150) } else setGPull(0) }
    // in the capture phase: a page's own touch handlers (a row's slide, the mail's slide) may stop the touch from going up
    const o = { passive: true, capture: true }
    document.addEventListener('touchstart', start, o)
    document.addEventListener('touchmove', move, o)
    document.addEventListener('touchend', end, o)
    document.addEventListener('touchcancel', end, o)
    return () => { document.removeEventListener('touchstart', start, o); document.removeEventListener('touchmove', move, o); document.removeEventListener('touchend', end, o); document.removeEventListener('touchcancel', end, o) }
  }, [mail])
  return gPull > 0 ? createPortal(<div className={`ptr ptr-fixed${gPull >= 1 ? ' ready' : ''}${gPull === 2 ? ' spin' : ''}`} style={{ '--p': Math.min(gPull, 1) }} aria-hidden="true">{svg(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, 20)}</div>, document.body) : null
}
