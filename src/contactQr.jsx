/* A person's QR code (Alex, 6 Dec 2026, from Telegram's): a round QR sign beside @username on a contact's card and in a
   profile opens it over the whole screen: a white card with the code of their link (roarme.app/<username>, which opens
   a chat with them in RoarMe) and @USERNAME under it; X at the top, Share and Save at the foot. Drawn on the device
   (qr.js), the link never goes to an outside service. */
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { qrMatrix } from './qr.js'
import { inviteLink } from './invite.jsx'
import { I } from './ui.jsx'

export const QR_I = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.8" /><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.8" /><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.8" /><path d="M14 14h2.5M19.5 14v.01M14 17.2v.01M17 17.2h3.5M14 20.5h3M20.5 20.5v.01" /></svg>
const SHARE_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M6.5 11H6a2 2 0 0 0-2 2v5.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-.5" /></svg>
const SAVE_I = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" /></svg>

/* the card as a picture, version B of https://claude.ai/artifact/Xp4xot5JBvMy4L9doju2aH (Alex, 6 Dec 2026: "more playful,
   with the RoarMe logo inside"), then black and white with the word ROARME in the middle (same day): level H, the middle
   cleared for the word */
function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
function layout(text) {
  const m = qrMatrix(text, 'H'), n = m.length
  // the middle cleared for the word ROARME: a band wider than tall (level H mends what it covers)
  const hw = n >= 33 ? 13 : 11, hh = n >= 33 ? 5 : 5
  const cx0 = Math.floor((n - hw) / 2), cy0 = Math.floor((n - hh) / 2)
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
  const hole = (x, y) => x >= cx0 && x < cx0 + hw && y >= cy0 && y < cy0 + hh
  const on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && m[y][x] && !finder(x, y) && !hole(x, y)
  return { m, n, hw, hh, cx0, cy0, finder, hole, on }
}
const EYES = (n) => [[0, 0], [n - 7, 0], [0, n - 7]]
function fitText(g, label, max, start, face) { let s = start; do { g.font = `${face} ${s}px Inter, -apple-system, system-ui, sans-serif`; s -= 3 } while (g.measureText(label).width > max && s > 24); return s }

// B · Candy: rounded pills where dark modules touch side by side, a sunset fall (coral, pink, violet), eyes as soft squares,
// the mark in the same fall on a white tile with a soft shadow
function drawCard(username) {
  const text = inviteLink(username)
  const L = layout(text), { n } = L
  const W = 1080, pad = 120, cell = Math.floor((W - pad * 2) / n), qw = cell * n, x0 = (W - qw) / 2, y0 = pad, H = y0 + qw + 220
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')
  g.fillStyle = '#fff'; rr(g, 0, 0, W, H, 110); g.fill()
  const grad = '#111' // black and white (Alex, 6 Dec 2026: "make the QR black and white")
  g.fillStyle = grad
  const inset = cell * 0.04
  for (let y = 0; y < n; y++) {
    let x = 0
    while (x < n) {
      if (!L.on(x, y)) { x++; continue }
      let e = x; while (L.on(e + 1, y)) e++
      rr(g, x0 + x * cell + inset, y0 + y * cell + inset, (e - x + 1) * cell - inset * 2, cell - inset * 2, (cell - inset * 2) / 2); g.fill()
      x = e + 1
    }
  }
  for (const [fx, fy] of EYES(n)) {
    const X = x0 + fx * cell, Y = y0 + fy * cell
    rr(g, X, Y, cell * 7, cell * 7, cell * 2.2); g.fill()
    g.save(); g.fillStyle = '#fff'; rr(g, X + cell, Y + cell, cell * 5, cell * 5, cell * 1.5); g.fill(); g.restore()
    rr(g, X + cell * 2, Y + cell * 2, cell * 3, cell * 3, cell * 1.1); g.fill()
  }
  // ROARME in the middle as the app writes it: ROAR thin, ME heavy, in Jost (Alex, 6 Dec 2026)
  const bx = x0 + (L.cx0 + L.hw / 2) * cell, by = y0 + (L.cy0 + L.hh / 2) * cell, maxW = (L.hw - 1.2) * cell
  let fs = cell * 2.6
  const word = () => { g.font = `300 ${fs}px Jost, Inter, sans-serif`; const a = g.measureText('ROAR').width; g.font = `600 ${fs}px Jost, Inter, sans-serif`; return [a, g.measureText('ME').width] }
  let [wa, wb] = word()
  while (wa + wb > maxW && fs > 10) { fs -= 2; [wa, wb] = word() }
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#111'
  const sx = bx - (wa + wb) / 2
  g.font = `300 ${fs}px Jost, Inter, sans-serif`; g.fillText('ROAR', sx, by + fs * 0.04)
  g.font = `600 ${fs}px Jost, Inter, sans-serif`; g.fillText('ME', sx + wa, by + fs * 0.04)
  g.textAlign = 'center'; g.textBaseline = 'middle'; const label = `@${username}`.toUpperCase()
  fitText(g, label, W - 160, 76, 800); g.fillStyle = grad; g.fillText(label, W / 2, y0 + qw + 110)
  return c
}

export function ContactQr({ username, onClose, toast }) {
  // drawn once Jost is there, so ROARME in the middle has its own letters
  const [canvas, setCanvas] = useState(null)
  useEffect(() => {
    let alive = true
    const draw = () => { if (alive) setCanvas(drawCard(username)) }
    Promise.all([document.fonts?.load('300 40px Jost'), document.fonts?.load('600 40px Jost')]).then(draw, draw)
    return () => { alive = false }
  }, [username])
  const src = useMemo(() => (canvas ? canvas.toDataURL('image/png') : ''), [canvas])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [onClose])
  const file = () => new Promise((ok) => canvas.toBlob((b) => ok(new File([b], `${username}-RoarMe-QR.png`, { type: 'image/png' })), 'image/png'))
  const share = async () => {
    if (busy) return
    setBusy(true)
    try {
      const f = await file()
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: inviteLink(username) })
      else if (navigator.share) await navigator.share({ url: inviteLink(username) })
      else { await navigator.clipboard.writeText(inviteLink(username)); toast?.('Link copied') }
    } catch (e) { if (e?.name !== 'AbortError') toast?.("Couldn't share it. Try again.") }
    setBusy(false)
  }
  const save = async () => {
    if (busy) return
    setBusy(true)
    try {
      const f = await file()
      const phone = matchMedia('(pointer: coarse)').matches
      if (phone && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] })
      else {
        const u = URL.createObjectURL(f)
        const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
        setTimeout(() => URL.revokeObjectURL(u), 4000)
      }
    } catch (e) { if (e?.name !== 'AbortError') toast?.("Couldn't save it. Try again.") }
    setBusy(false)
  }
  return createPortal(
    <div className="cqr" role="dialog" aria-label="QR Code" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <button type="button" className="round cqr-x" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
      {src && <img className="cqr-card" src={src} alt={`QR code for @${username}`} draggable={false} />}
      <div className="cqr-foot">
        <button type="button" className="round" onClick={share} disabled={busy} aria-label="Share" title="Share">{SHARE_I}</button>
        <button type="button" className="round" onClick={save} disabled={busy} aria-label="Save" title="Save">{SAVE_I}</button>
      </div>
    </div>,
    document.body,
  )
}
