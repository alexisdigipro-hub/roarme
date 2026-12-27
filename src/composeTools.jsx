/* The three in the writing box: emoji, Aa, the lock (Alex, 27 Dec 2026: "the lock, the GIF and the a in the same aesthetic,
   all three open side by side"; "it need not say GIF, an icon"; sample https://claude.ai/artifact/LipZcJvuatQWVJjDZMQyKr).
   One plate, one line, one size. On a computer they stand there always, before and while writing; on a phone ("1") one
   button brings them up over the box, and it is the green lock itself while Encrypted Chat is on. */
import { useEffect, useRef, useState } from 'react'

const ico = (d) => <svg viewBox="0 0 26 24" width="26" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="22" height="16" rx="5" />{d}</svg>
const FACE = ico(<><path d="M9.7 9.3v.9M16.3 9.3v.9" strokeWidth="2.2" /><path d="M8.8 13.2c1 1.7 2.5 2.5 4.2 2.5s3.2-.8 4.2-2.5" /></>)
const AA = ico(<><path d="M6.9 14.9 9.7 8.7l2.8 6.2M7.9 12.9h3.6M19 11v3.9" /><circle cx="16.9" cy="12.95" r="2.05" /></>)
const OPEN = ico(<><rect x="9.2" y="11.3" width="7.6" height="5.2" rx="1.5" /><path d="M10.9 11.3V9.5a2.1 2.1 0 0 1 4-.95" /></>)
const SHUT = ico(<><rect x="9.2" y="11.3" width="7.6" height="5.2" rx="1.5" fill="currentColor" /><path d="M10.9 11.3V9.5a2.1 2.1 0 0 1 4.2 0v1.8" /></>)
const MORE = ico(<path d="M8 12h.01M13 12h.01M18 12h.01" strokeWidth="2.6" />)

const hold = (e) => e.preventDefault() // the keyboard stays where it is

export function ComposeTools({ sealed, emo, fmt, bar, faceRef, onEmo, onFmt, onSeal }) {
  const [up, setUp] = useState(false) // the phone's row of three
  const box = useRef(null)
  useEffect(() => {
    if (!up) return undefined
    const out = (e) => { if (!box.current?.contains(e.target)) setUp(false) }
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setUp(false) } }
    document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', esc, true) }
  }, [up])
  const go = (fn) => () => { setUp(false); fn() }
  return (
    <span className={`cmt${up ? ' cmt-up' : ''}${bar ? ' cmt-bar' : ''}`} ref={box} onMouseDown={hold}>
      <span className="cmt-row">
        <button type="button" ref={faceRef} className={emo ? 'on' : ''} disabled={sealed} onClick={go(onEmo)} aria-label="Emoji and GIFs" aria-expanded={emo} title="Emoji and GIFs">{FACE}</button>
        <button type="button" className={fmt ? 'on' : ''} disabled={sealed} onClick={go(onFmt)} aria-label="Formatting" title="Bold, italic, underline…">{AA}</button>
        <button type="button" className={sealed ? 'cmt-lock' : ''} onClick={go(onSeal)} aria-label={sealed ? 'Turn off Encrypted Chat' : 'Turn on Encrypted Chat'} title={sealed ? 'Encrypted Chat is on' : 'Encrypted Chat'}>{sealed ? SHUT : OPEN}</button>
      </span>
      <button type="button" className={`cmt-one${sealed ? ' cmt-lock' : up || emo || fmt ? ' on' : ''}`} onClick={() => setUp((v) => !v)} aria-label="Emoji, Formatting, Encrypted Chat" aria-expanded={up} title="Emoji, Formatting, Encrypted Chat">{sealed ? SHUT : MORE}</button>
    </span>
  )
}
