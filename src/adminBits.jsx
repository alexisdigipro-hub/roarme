/* small pieces the pages of Admin share (admin.jsx, adminNumbers.jsx, adminLook.jsx, adminControls.jsx) */
import { useState } from 'react'
import { fmtBytes } from './lib.js'
import { I } from './ui.jsx'
import { locale } from './i18n.js'

export const day = (iso) => (iso ? new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '–')
export const ago = (iso) => {
  if (!iso) return 'never'
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  return s < 120 ? 'now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`
}
// a size with no needless digits: 840 MB, 1.2 GB
export const size = (n) => fmtBytes(Number(n || 0)).replace(/(\d{3,})\.\d+/, '$1').replace(/\.0+(?= )/, '')
export const many = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`
export const CHEV = <i className="adq-chev" aria-hidden="true">{I.right}</i>
// a row that opens under itself
export function Fold({ head, children, start = false }) {
  const [open, setOpen] = useState(start)
  return (
    <div className={`adq-it${open ? ' open' : ''}`}>
      <button type="button" className="adq-row" aria-expanded={open} onClick={() => setOpen(!open)}>{head}{CHEV}</button>
      {open && <div className="adq-more">{children}</div>}
    </div>
  )
}
export const Main = ({ t, s }) => <span className="adq-main"><b>{t}</b>{s && <small className="wrap">{s}</small>}</span>
export const SwitchRow = ({ on, set, t, s, disabled }) => (
  <div className="adq-it"><label className="adq-row"><Main t={t} s={s} /><span className="switch"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /><span /></span></label></div>
)
