// Visits, for Studio's statistics (themadlions.com/admin/): the page, where from, phone or computer, the language, a random
// number of this opening, how long it was looked at, the page before it on the same site, what was pressed, how far down they
// went, how fast it opened and its errors. The hub's api/visit adds country, city, browser and system and never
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
  const page = (at = location.pathname) => {
    const p = at.replace(/index\.html$/, '')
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
  let before = null
  try { const r = new URL(document.referrer); if (r.hostname.replace(/^www\./, '') === own) before = page(r.pathname) } catch (e) {}
  window.tmlVisit = () => { const p = page(); if (p === path) return; if (path) { from = own; before = path } path = p; send('view', before) }
  // deep: what is pressed, how far down they go, how fast the page opened, its errors. The same block stands in deep.js
  const deep = (send, words, still) => {
    const own = location.hostname.replace(/^www\./, '')
    // a press: the words of a button or link where the page is public, else only where a link goes. Never a field, an email, a long number
    const said = {}; let presses = 0
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('a[href], button, [role=button]'); if (!b || presses >= 30 || b.closest('[data-notrack]')) return
      let to = '', t = ''
      try { const u = new URL(b.getAttribute('href') || '', location.href); if (b.hasAttribute('href')) to = /^(mailto|tel):$/.test(u.protocol) ? u.protocol.slice(0, -1) : !/^https?:$/.test(u.protocol) ? '' : u.hostname.replace(/^www\./, '') !== own ? u.hostname.replace(/^www\./, '') : u.pathname === location.pathname ? u.hash.slice(0, 30) : words ? u.pathname : still(u.pathname) } catch (x) {}
      if (words) t = (b.getAttribute('aria-label') || b.innerText || b.title || '').replace(/\s+/g, ' ').trim().slice(0, 60)
      if (/@|\d{6}/.test(t)) t = ''
      const say = [t, to.slice(0, 100)].filter(Boolean).join(' → '); if (!say || said[say] > 2) return
      said[say] = (said[say] || 0) + 1; presses++; send('click', say)
    }, true)
    let low = 0, errors = 0, lcp = 0, moved = 0, told = false
    const look = () => { const h = document.documentElement; low = Math.max(low, h.scrollHeight <= innerHeight + 4 ? 100 : Math.min(100, Math.round((scrollY + innerHeight) / h.scrollHeight * 100))) }
    addEventListener('scroll', look, { passive: true }); setTimeout(look, 1500)
    addEventListener('error', (e) => { if (!e.message || errors++ >= 3) return; let f = ''; try { f = e.filename ? new URL(e.filename).pathname.split('/').pop() : '' } catch (x) {}; send('error', `${words ? e.message.replace(/https?:\S+/g, '').slice(0, 140) : (e.message.match(/^(?:Uncaught )?\w*Error/) || ['Error'])[0]} (${f}:${e.lineno || 0})`) })
    try {
      new PerformanceObserver((l) => { l.getEntries().forEach((x) => { lcp = x.startTime }) }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((l) => { l.getEntries().forEach((x) => { if (!x.hadRecentInput) moved += x.value }) }).observe({ type: 'layout-shift', buffered: true })
    } catch (x) {}
    // told once, when they leave: opened in so many milliseconds, first answer, how much it jumped
    const bye = () => {
      if (told) return; told = true; look(); send('scroll', low)
      const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], open = lcp || (n && n.domContentLoadedEventEnd)
      if (n && open) send('speed', `${Math.round(open)}|${Math.round(n.responseStart)}|${moved.toFixed(2)}`)
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) bye() }); addEventListener('pagehide', bye)
  }
  const start = () => {
    since = document.hidden ? 0 : Date.now()
    document.addEventListener('visibilitychange', () => { if (document.hidden) left(); else since = Date.now() })
    addEventListener('pagehide', left)
    if (!('manual' in tag)) window.tmlVisit()
    // the words of a button only where every page is public: elsewhere a button may carry the name of a file or of a person. Of a private address no press is told at all
    deep((k, v) => { if (path && !(path === '/link/' && k === 'click')) send(k, v) }, /^(roarstars\.com|alexisk\.gr)$/.test(own), (p) => page(p))
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true }); else start()
})()
