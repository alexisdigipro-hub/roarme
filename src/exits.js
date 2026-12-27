/* Things leave with a motion (Alex, 18 Dec 2026, the motion pass: menus and windows vanished at once when closed).
   React takes a closed menu, window, page or notice out of the page in one step, so this keeps a copy of it in its
   place for a moment, marked mo-out, which the stylesheet fades away (themes-glass.css, MOTION PASS). The copy takes no
   touches and no focus. Not for what already leaves its own way (the message menu and the chat's long-press view keep
   their own copies, *-out), nor for something replaced by another of the same kind in the same step. Off with Power
   Saving and reduced motion. */
import { copyDrawn } from './blurMedia.jsx'

const SEL = '.menu, .modal-back, .toast, .sub-fly, .cx-pick-back, .pdfv, .call-hold-pop'

const calm = () => {
  const h = document.documentElement
  return h.hasAttribute('data-lite') || h.hasAttribute('data-still') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
}

export function startExits() {
  if (typeof MutationObserver === 'undefined') return
  new MutationObserver((recs) => {
    let added = null
    for (const r of recs) {
      for (const n of r.removedNodes) {
        if (n.nodeType !== 1 || !n.matches || !n.matches(SEL)) continue
        if (/(^|\s)\S*-out(\s|$)/.test(String(n.className)) || calm()) continue
        const par = r.target
        if (!par.isConnected || (par.closest && par.closest('.msg-menu, .ctx, .mo-out'))) continue
        if (!added) { added = []; for (const x of recs) for (const a of x.addedNodes) if (a.nodeType === 1) added.push(String(a.className)) }
        if (added.includes(String(n.className))) continue // another of its kind took its place
        const page = n.matches('.as-page')
        if (page && document.querySelector('.pf-leave')) continue // the profile leaves its own way when the chat changes
        let g
        try {
          g = n.cloneNode(true)
          copyDrawn(n, g)
          g.classList.add('mo-out'); g.setAttribute('aria-hidden', 'true'); g.inert = true
          for (const v of g.querySelectorAll('video, audio, iframe')) v.remove()
          par.insertBefore(g, r.nextSibling && r.nextSibling.parentNode === par ? r.nextSibling : null)
        } catch (e) { continue }
        setTimeout(() => g.remove(), page ? 270 : 200)
      }
    }
  }).observe(document.body, { childList: true, subtree: true })
}
