/* The small frame that says what a button is, our own instead of the computer's (Alex, 27 Dec 2026; sample
   https://claude.ai/artifact/UsGHh96TisMSfKbarX4PmP, "1": a pill of one line). It reads the same title every button already
   has: a new button needs only its title. While the mouse is over it the title is taken off, so the computer never shows its
   own beside ours, and it is put back as the mouse leaves. Only for a mouse: a finger has nothing to hover with.
   ' · ' in a title is drawn as a dot, and data-tip="transfer" puts RoarTransfer's mark in front. */
import logo from './assets/roartransfer.svg'
import { calm } from './ui.jsx'

const WAIT = 350, GAP = 9, EDGE = 10
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()

export function startTips() {
  if (!window.matchMedia?.('(any-hover: hover)').matches) return
  const tip = document.createElement('div')
  tip.className = 'rtip'
  tip.setAttribute('aria-hidden', 'true') // a screen reader has the button's own name
  document.body.append(tip)

  let at = null // the element under the mouse that has something to say
  let held = new Map() // every element whose title is put away: the one above and those around it
  let point = { x: 0, y: 0 }, wait = 0, watch = 0, last = 0
  const shown = () => tip.classList.contains('on')

  const take = (el) => {
    const t = el.getAttribute('title')
    if (t === null) return
    const h = held.get(el) || { named: false }
    h.title = t
    // with no other name the title is what a screen reader says: it stays as one
    if (!h.named && t && !el.getAttribute('aria-label') && !el.textContent.trim()) { el.setAttribute('aria-label', t); h.named = true }
    held.set(el, h)
    el.removeAttribute('title')
  }
  const hide = () => { clearTimeout(wait); clearInterval(watch); if (shown()) last = Date.now(); tip.classList.remove('on') }
  // the title changed under the mouse: the microphone turned to the camera, a transfer went on
  const seen = new MutationObserver((list) => {
    for (const { target: el } of list) {
      if (!held.has(el) || el.getAttribute('title') === null) continue
      take(el)
      if (el === at) show(false)
    }
  })
  const leave = () => {
    hide(); seen.disconnect(); at = null
    for (const [el, h] of held) {
      if (el.getAttribute('title') === null) el.setAttribute('title', h.title)
      if (h.named && el.getAttribute('aria-label') === h.title) el.removeAttribute('aria-label')
    }
    held = new Map()
  }

  function show(glide) {
    clearTimeout(wait)
    const text = held.get(at)?.title?.trim()
    // a button that already says it in words needs no frame, unless its words are cut
    if (!text || !at.isConnected || (clean(at.innerText).replace(/ \d+\+?$/, '') === clean(text) && at.scrollWidth <= at.clientWidth)) { hide(); return }
    const box = document.createElement('div'), say = document.createElement('span')
    box.className = 'rtip-in'
    if (at.dataset.tip === 'transfer') { const i = new Image(18, 18); i.src = logo; i.alt = ''; box.append(i); box.classList.add('rtip-logo') }
    text.split(' · ').forEach((part, i) => { if (i) say.append(document.createElement('i')); say.append(part) })
    box.append(say); tip.replaceChildren(box)
    let r = at.getBoundingClientRect()
    if (r.height > 160 || r.width > 420) r = { left: point.x, width: 0, top: point.y - 6, bottom: point.y + 16 } // something big: by the mouse
    const w = tip.offsetWidth, h = tip.offsetHeight, mid = r.left + r.width / 2
    const x = Math.max(EDGE, Math.min(window.innerWidth - w - EDGE, mid - w / 2)), under = r.top - h - GAP < 6
    tip.classList.toggle('go', glide && !calm())
    tip.classList.toggle('under', under)
    tip.style.setProperty('--tx', `${Math.round(mid - x)}px`)
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(under ? r.bottom + GAP : r.top - h - GAP)}px)`
    void tip.offsetWidth
    tip.classList.add('on')
    clearInterval(watch)
    watch = setInterval(() => { if (!at?.isConnected) leave() }, 250) // its button left the page
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return
    point = { x: e.clientX, y: e.clientY }
    let el = e.target.closest?.('[title]')
    // over the same one still (its title is away, so it is looked for by hand)
    for (let n = e.target; n && n !== el; n = n.parentElement) if (held.has(n)) { el = n; break }
    if (el === at) return
    const was = shown()
    leave()
    if (!el) return
    at = el
    for (let n = el; n; n = n.parentElement) take(n)
    for (const n of held.keys()) seen.observe(n, { attributes: true, attributeFilter: ['title'] })
    if (was || Date.now() - last < 250) show(was)
    else wait = setTimeout(() => show(false), WAIT)
  }, true)
  document.addEventListener('pointermove', (e) => { point = { x: e.clientX, y: e.clientY } }, { capture: true, passive: true })
  document.documentElement.addEventListener('pointerleave', leave)
  window.addEventListener('blur', hide)
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'scroll']) document.addEventListener(ev, hide, { capture: true, passive: true })
}
