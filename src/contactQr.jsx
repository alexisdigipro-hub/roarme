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

// the card as a picture: rounded dots, the three corner squares drawn round, the name under the code
function drawCard(username) {
  const m = qrMatrix(inviteLink(username))
  const n = m.length
  const W = 1080, pad = 120, cell = Math.floor((W - pad * 2) / n), qw = cell * n, x0 = (W - qw) / 2, y0 = pad
  const H = y0 + qw + 210
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  g.fillStyle = '#fff'; rr(0, 0, W, H, 110); g.fill()
  g.fillStyle = '#111'
  const finder = (fx, fy) => fx < 7 && fy < 7 ? [0, 0] : fx >= n - 7 && fy < 7 ? [n - 7, 0] : fx < 7 && fy >= n - 7 ? [0, n - 7] : null
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!m[y][x] || finder(x, y)) continue
    rr(x0 + x * cell + cell * 0.03, y0 + y * cell + cell * 0.03, cell * 0.94, cell * 0.94, cell * 0.3); g.fill()
  }
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    const X = x0 + fx * cell, Y = y0 + fy * cell
    rr(X, Y, cell * 7, cell * 7, cell * 2.1); g.fill()
    g.fillStyle = '#fff'; rr(X + cell, Y + cell, cell * 5, cell * 5, cell * 1.4); g.fill()
    g.fillStyle = '#111'; rr(X + cell * 2, Y + cell * 2, cell * 3, cell * 3, cell * 0.9); g.fill()
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'
  let size = 76
  const label = `@${username}`.toUpperCase()
  do { g.font = `800 ${size}px Inter, -apple-system, system-ui, sans-serif`; size -= 4 } while (g.measureText(label).width > W - 140 && size > 30)
  g.fillText(label, W / 2, y0 + qw + 105)
  return c
}

export function ContactQr({ username, onClose, toast }) {
  const canvas = useMemo(() => drawCard(username), [username])
  const src = useMemo(() => canvas.toDataURL('image/png'), [canvas])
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
      <img className="cqr-card" src={src} alt={`QR code for @${username}`} draggable={false} />
      <div className="cqr-foot">
        <button type="button" className="round" onClick={share} disabled={busy} aria-label="Share" title="Share">{SHARE_I}</button>
        <button type="button" className="round" onClick={save} disabled={busy} aria-label="Save" title="Save">{SAVE_I}</button>
      </div>
    </div>,
    document.body,
  )
}
