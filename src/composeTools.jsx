/* The three in the writing box: emoji, Aa, the lock (Alex, 27 Dec 2026: "the lock, the GIF and the a in the same aesthetic,
   all three open side by side"; "it need not say GIF, an icon"; sample https://claude.ai/artifact/LipZcJvuatQWVJjDZMQyKr).
   No frame, one line, one height ("2" of https://claude.ai/artifact/CSbDzRNB6jJURCoBmLsFxS: a bare smile, an A on its line, a
   round lock, an arrow on a phone). On a computer they stand there always, before and while writing; on a phone ("1") one
   button brings them up over the box, and it is the green lock itself while Encrypted Chat is on. */
import { useEffect, useRef, useState } from 'react'

const ico = (d) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const FACE = ico(<><path d="M7.9 5v3.3M16.1 5v3.3" strokeWidth="1.9" /><path d="M3.9 13.3c1.5 4 4.3 6.3 8.1 6.3s6.6-2.3 8.1-6.3" /></>)
const AA = ico(<path d="M6.3 15.7 12 3.7l5.7 12M8.15 11.9h7.7M4.6 20.3h14.8" />)
const BODY = <><rect x="4.6" y="10.8" width="14.8" height="9.5" rx="4.75" /><path d="M12 15.55h.01" strokeWidth="2.3" /></>
const OPEN = ico(<>{BODY}<path d="M8.2 10.8V7.2a3.8 3.8 0 0 1 7.6 0v.5" /></>)
const SHUT = ico(<>{BODY}<path d="M8.2 10.8V7.2a3.8 3.8 0 0 1 7.6 0v3.6" /></>)
const MORE = ico(<path d="M5.5 14.6 12 8.9l6.5 5.7" />)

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
