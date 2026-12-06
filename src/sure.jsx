/* RoarMe's own "are you sure?" (Alex, 6 Dec 2026, A of https://claude.ai/artifact/SQxYwVksTRtkwqCnyg2Led, "smaller"):
   in place of the phone's plain confirm, a small glass card over a soft veil: a round sign (a bin for what deletes,
   a stop sign for a block, a warning otherwise), the question as its title, the rest of the sentence under it, and
   Cancel beside the action, red when it takes something away. sure(text) gives a Promise of true / false; the words of
   the action come from the question's first verb (Delete, Block, Sign Out, Leave…). The page's own translator puts the
   words in the person's language. Escape or a tap on the veil is Cancel, Enter is the action. */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { haptic } from './lib.js'
import { tr } from './i18n.js'

const BIN = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7M6.5 7l.9 12.2A1.9 1.9 0 0 0 9.3 21h5.4a1.9 1.9 0 0 0 1.9-1.8L17.5 7M10 11v6M14 11v6" /></svg>
const STOP = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></svg>
const WARN = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4z" /><path d="M12 10v4.5M12 17.4v.1" /></svg>
const ASK = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7M12 16.8v.1" /></svg>

// the action's word and look, from the question's first words
const VERBS = [
  [/^(delete|clear|discard|empty)\b/i, null, 'bin', true],
  [/^remove\b/i, 'Remove', 'bin', true],
  [/^unblock\b/i, 'Unblock', 'ask', false],
  [/^block\b/i, 'Block', 'stop', true],
  [/^sign out\b/i, 'Sign Out', 'warn', true],
  [/^leave\b/i, 'Leave', 'warn', true],
  [/^stop\b/i, 'Stop', 'warn', true],
  [/^unlink\b/i, 'Unlink', 'warn', true],
  [/^turn off\b/i, 'Turn Off', 'warn', true],
  [/^reset\b/i, 'Reset', 'warn', true],
  [/^take\b/i, 'Remove', 'bin', true],
  [/^are you sure\b/i, 'Delete', 'bin', true],
]
function read(text) {
  const t = String(text || '').trim()
  const m = t.match(/^(.+?\?)\s+(.+)$/s)
  const title = m ? m[1] : t
  const rest = m ? m[2] : ''
  for (const [rx, word, icon, red] of VERBS) {
    const hit = title.match(rx)
    if (hit) return { title, rest, ok: word || (hit[1][0].toUpperCase() + hit[1].slice(1).toLowerCase()), icon, red }
  }
  return { title, rest, ok: 'OK', icon: 'ask', red: false }
}

// the whole sentence is translated first (the dictionaries hold whole sentences), then cut after its question mark
// (Greek writes it as ;)
function shown(text) {
  const t = tr(String(text || '').trim())
  const m = t.match(/^(.+?[?;;])\s+(.+)$/s)
  return m ? [m[1], m[2]] : [t, '']
}
function Card({ text, okWord, done }) {
  const r = read(text)
  const [title, rest] = shown(text)
  const ok = okWord || r.ok
  const go = useRef(null)
  useEffect(() => {
    haptic(10)
    const k = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(false) } else if (e.key === 'Enter') { e.preventDefault(); done(true) } }
    document.addEventListener('keydown', k, true)
    go.current?.focus({ preventScroll: true })
    return () => document.removeEventListener('keydown', k, true)
  }, [done])
  return (
    <div className="sure-back" onMouseDown={(e) => { if (e.target === e.currentTarget) done(false) }}>
      <div className={`sure${r.red ? ' red' : ''}`} role="alertdialog" aria-modal="true" aria-label={title}>
        <span className="sure-ico">{r.icon === 'bin' ? BIN : r.icon === 'stop' ? STOP : r.icon === 'warn' ? WARN : ASK}</span>
        <b className="sure-title">{title}</b>
        {rest && <p className="sure-text">{rest}</p>}
        <div className="sure-acts">
          <button type="button" className="sure-no" onClick={() => done(false)}>Cancel</button>
          <button type="button" ref={go} className="sure-go" onClick={() => done(true)}>{ok}</button>
        </div>
      </div>
    </div>
  )
}

export function sure(text, okWord = '') {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    let over = false
    const done = (v) => {
      if (over) return
      over = true
      host.classList.add('sure-out')
      setTimeout(() => { root.unmount(); host.remove() }, 160)
      resolve(v)
    }
    root.render(<Card text={text} okWord={okWord} done={done} />)
  })
}
