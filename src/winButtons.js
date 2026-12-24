/* The Mac app's window buttons, our own (Alex, 24 Dec 2026): 16px, the grey of the strip behind them until the pointer is
   over them, then red, yellow and green with their signs. Plain elements outside React, so they stand even if the page
   falls; the system's own are put away only once these are there (desktop/winButtons.js). Option on the green one makes the
   window big instead of full screen, as on every Mac window. */
const SIGNS = {
  close: ['Close', 'M4.7 4.7l4.6 4.6M9.3 4.7L4.7 9.3'],
  min: ['Minimize', 'M4 7h6'],
  full: ['Full Screen', 'M4.6 9.4l4.8-4.8M6.6 4.6h2.8v2.8M7.4 9.4H4.6V6.6'],
}
export function winButtons() {
  const go = window.roarDesktop?.win
  if (!go || window.roarDesktop.platform !== 'darwin') return
  const box = document.createElement('div')
  box.className = 'mwb'
  for (const [what, [label, d]] of Object.entries(SIGNS)) {
    const b = document.createElement('button')
    b.type = 'button'; b.tabIndex = -1; b.className = `mwb-${what}`; b.setAttribute('aria-label', label)
    b.innerHTML = `<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${d}"/></svg>`
    // the field being written in keeps its cursor
    b.addEventListener('mousedown', (e) => e.preventDefault())
    b.addEventListener('click', (e) => { e.stopPropagation(); go(what === 'full' && e.altKey ? 'zoom' : what) })
    box.append(b)
  }
  document.body.append(box)
  document.documentElement.dataset.mwb = '1'
  go('own')
}
