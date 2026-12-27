// Classes in place of wide :has() rules (17 Dec 2026, after a speed check). A rule such as `.app:has(.room-view) .side`
// made the browser work out the style of everything in the app again after any small change: on a phone every letter
// typed and every step of a scroll restyled about a thousand elements. What those rules asked ("is a chat open",
// "is Media open", "is a mail open") is now a class on the box itself, set here before the next paint.
// A new rule of that kind takes a line here and a class in the CSS, never :has() on html, .app, .main or .side.
const FLAGS = [
  ['html', 'h-app', () => !!document.querySelector('.app')],
  // something black over the whole window: the Mac's own buttons turn light (.mwb)
  ['html', 'h-black', (e) => !!e.dataset.mwb && !!document.querySelector('.viewer, .phx, .pe, .gc-screen, .cx, .cqr, .qrs, .cinema, .prv, .ry-full')],
  ['.app', 'h-room', (e) => !!e.querySelector('.room-view')],
  ['.app', 'h-set', (e) => !!e.querySelector('.set-page.chosen')],
  ['.app', 'h-lib', (e) => !!e.querySelector('.lib')],
  ['.app', 'h-mlib', (e) => !!e.querySelector('.main .lib')],
  ['.app > .main', 'h-room', (e) => !!e.querySelector('.room-view')],
  ['.app > .side', 'h-rd', (e) => !!e.querySelector('.rmx-rd')],
]

function sweep() {
  for (const [sel, cls, test] of FLAGS) {
    for (const el of document.querySelectorAll(sel)) {
      const on = test(el)
      if (el.classList.contains(cls) !== on) {
        el.classList.toggle(cls, on)
        // a chat just closed: the list comes back in from the left on a phone (from-room, 18 Dec 2026; themes-glass.css)
        if (cls === 'h-room' && !on && sel === '.app') { el.classList.add('from-room'); setTimeout(() => el.classList.remove('from-room'), 420) }
      }
    }
  }
}

export function startHasFlags() {
  if (typeof MutationObserver === 'undefined') return
  sweep()
  // childList: something came or went; class: a page was chosen, or React wrote a box's classes anew (ours with them)
  new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
}
