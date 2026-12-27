/* Notice to Everyone (Alex, 27 Dec 2026, Admin > Controls): one line on top of RoarMe until the person closes it; closed, that one
   never comes back. Its words are roar_app_look 'conf'.notice (appConf.js). 'roarme-notice-try' shows it to Alex alone first. */
import { useEffect, useState } from 'react'
import { I, svg } from './ui.jsx'
import { FULL } from './fullIcons.jsx'
import './noticeBar.css'

const SHUT = 'roarme-note-shut'
const shutNow = () => { try { return localStorage.getItem(SHUT) || '' } catch { return '' } }
export const tryNotice = (text) => window.dispatchEvent(new CustomEvent('roarme-notice-try', { detail: text }))

export function NoticeBar({ notice }) {
  const [shut, setShut] = useState(shutNow)
  const [test, setTest] = useState('')
  useEffect(() => { const f = (e) => setTest(e.detail || ''); window.addEventListener('roarme-notice-try', f); return () => window.removeEventListener('roarme-notice-try', f) }, [])
  const text = test || (notice?.text && notice.id !== shut ? notice.text : '')
  if (!text) return null
  const close = () => {
    if (test) { setTest(''); return }
    try { localStorage.setItem(SHUT, notice.id) } catch { /* private window */ }
    setShut(notice.id)
  }
  return (
    <div className="ntb mo-drop" role="status">
      <i>{svg(FULL.megaphone || FULL.bell, 18)}</i>
      <p data-raw="">{text}</p>
      <button type="button" onClick={close} aria-label="Close" title="Close">{I.x}</button>
    </div>
  )
}
