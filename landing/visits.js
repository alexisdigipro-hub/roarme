// Visits, for Studio's statistics (themadlions.com/admin/): the page, where from, phone or computer, the language, a random
// number of this opening, how long it was looked at. The hub's api/visit adds country, city, browser and system and never
// keeps the IP address. Nothing is stored in the browser, so no consent is asked. Nothing is sent inside a frame or an app,
// with ?nostats= in the address, or by a browser that a machine drives.
// One file, the same on every site. Its source: themadlions-projects/scripts/visits.js. On the script tag:
//   data-pages="/ /about/"  only these pages are told by name; any other is a private address, and is told as /link/
//   data-manual                 the page says itself when a new page opened: tmlVisit()
;(() => {
  const tag = document.currentScript ? document.currentScript.dataset : {}
  window.tmlVisit = () => {}
  try { if (/[?&]nostats=/.test(location.search) || window.top !== window || navigator.webdriver || window.Capacitor || localStorage.getItem('rt-admin')) return } catch (e) {}
  const visitor = Math.random().toString(36).slice(2) + Date.now().toString(36), own = location.hostname.replace(/^www\./, '')
  let from = ''
  try { from = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '' } catch (e) {}
  const q = new URLSearchParams(location.search), utm = ['source', 'medium', 'campaign'].map((k) => (q.get(`utm_${k}`) || '').replace(/[|\s]+/g, ' ').trim().slice(0, 50))
  if (utm[0] && from !== own) from = `utm:${utm.join('|')}`
  else if (!from) from = q.has('fbclid') ? 'facebook.com' : q.has('igsh') || q.has('igshid') ? 'instagram.com' : q.has('gclid') ? 'google.com' : q.has('ttclid') ? 'tiktok.com' : ''
  const page = () => {
    const p = location.pathname.replace(/index\.html$/, '')
    if (!tag.pages) return p
    const whole = p.replace(/\/?$/, '/')
    return tag.pages.split(' ').includes(whole) ? whole : '/link/'
  }
  let path = ''
  const send = (kind, ref) => fetch('https://hub.themadlions.com/api/visit', { method: 'POST', keepalive: true, body: JSON.stringify({ kind, ref: ref ? String(ref) : null, path, referrer: from,
    device: innerWidth < 700 ? 'phone' : innerWidth < 1100 ? 'tablet' : 'computer', lang: document.documentElement.lang || '', visitor, touch: navigator.maxTouchPoints > 1 }) }).catch(() => {})
  let since = 0, sum = 0, told = 0
  const left = () => {
    if (since) { sum += Date.now() - since; since = 0 }
    const s = Math.min(3600, Math.round(sum / 1000))
    if (path && (s >= told + 5 || (!told && s))) { told = s; send('stay', s) }
  }
  window.tmlVisit = () => { const p = page(); if (p === path) return; if (path) from = own; path = p; send('view') }
  const start = () => {
    since = document.hidden ? 0 : Date.now()
    document.addEventListener('visibilitychange', () => { if (document.hidden) left(); else since = Date.now() })
    addEventListener('pagehide', left)
    if (!('manual' in tag)) window.tmlVisit()
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true }); else start()
})()
