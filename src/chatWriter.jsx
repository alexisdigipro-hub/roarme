// Full-screen writing and the marks and lists the writing box shares with it.
// (out of Chat.jsx, 22 Dec 2026)
import { markName } from './fancy.jsx'
import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { I, svg } from './ui.jsx'
import { BW_LIST, BW_NUM, BW_REDO, BW_UNDO, UNI_MARK, selHas } from './chatCommon.jsx'
import { toggleMark } from './format.jsx'
import { OursOver, cleanOurs } from './ours.jsx'
import { typedTo } from './emojiRow.jsx'


/* the format bar's buttons: the mark, its name, what the button shows, its keys */
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl+'

/* Writing in full screen (Alex, 15 Nov, from Telegram's): the same words as the writing box, the whole screen to write
   them, X (back to the chat, the words kept), Undo and Redo on top; at the foot a glass bar: B, I, U, S around what is
   chosen, a list (each chosen line starts with "• "), the clip and Send. Enter is a new line here. */
// the box's helpers shared by full-screen writing: marks what was just typed, lists on chosen lines, Enter in a list
function markTypedText(prev, next, marks) {
  if (!marks.length || next.length <= prev.length) return null
  let a = 0
  while (a < prev.length && prev[a] === next[a]) a++
  let e = 0
  while (e < prev.length - a && prev[prev.length - 1 - e] === next[next.length - 1 - e]) e++
  const b = next.length - e
  if (b <= a) return null
  let t = next, ra = a, rb = b
  for (const k of marks) { const r = markName(t, ra, rb, k); t = r.text; ra = r.a; rb = r.b }
  return { t, caret: rb }
}
const NUM_LINE = /^\d+\. /
function listLines(text, s0, s1, kind) {
  const a = text.lastIndexOf('\n', s0 - 1) + 1
  let b = text.indexOf('\n', s1)
  if (b < 0) b = text.length
  const lines = text.slice(a, b).split('\n')
  const has = (l) => (kind === 'ul' ? l.startsWith('• ') : NUM_LINE.test(l))
  const on = lines.every(has)
  const bare = (l) => l.replace(/^• /, '').replace(NUM_LINE, '')
  const block = lines.map((l, i) => (on ? bare(l) : (kind === 'ul' ? `• ${bare(l)}` : `${i + 1}. ${bare(l)}`))).join('\n')
  return { next: text.slice(0, a) + block + text.slice(b), caret: a + block.length }
}
function listNewLine(text, p, end) {
  const a = text.lastIndexOf('\n', p - 1) + 1
  const line = text.slice(a, p)
  const num = line.match(/^(\d+)\. /)
  if (!line.startsWith('• ') && !num) return null
  if (line === '• ' || (num && line === num[0])) return { next: text.slice(0, a) + text.slice(p), caret: a }
  const lead = num ? `${+num[1] + 1}. ` : '• '
  return { next: `${text.slice(0, p)}\n${lead}${text.slice(end)}`, caret: p + 1 + lead.length }
}

/* Writing in full screen (Alex, 15 Nov) wears the same Formatting Bar as the writing box (Alex, 29 Nov: "the same bar on
   this page too"): Undo · Redo | B · I · U · S | Bullets · Numbers, with + at its left and Send at its right. */
export function BigWriter({ text, setText, onClose, onSend, onAttach, align = 'left', setAlign = () => {} }) {
  const ref = useRef(null)
  const past = useRef([text])
  const at = useRef(0)
  const lastPush = useRef(0)
  const [, tick] = useState(0)
  const [marks, setMarks] = useState([])
  const [sel, setSel] = useState(null)
  useEffect(() => { const el = ref.current; if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length } }, [])
  const put = (next, a, b, push = true) => {
    setText(next)
    if (push) {
      const now = Date.now()
      if (now - lastPush.current > 700 || at.current !== past.current.length - 1) { past.current = past.current.slice(0, at.current + 1); past.current.push(next); at.current++ } else past.current[at.current] = next
      lastPush.current = now
      tick((n) => n + 1)
    }
    if (a != null) wantSel.current = [a, b ?? a]
  }
  // the cursor goes where it should in the same paint as the new words, so a letter typed at once lands after it
  const wantSel = useRef(null)
  useLayoutEffect(() => { const w = wantSel.current, el = ref.current; if (!w || !el) return; wantSel.current = null; el.focus(); el.selectionStart = w[0]; el.selectionEnd = w[1] }, [text])
  const undo = () => { if (at.current > 0) { at.current--; lastPush.current = 0; setText(past.current[at.current]); tick((n) => n + 1) } }
  const redo = () => { if (at.current < past.current.length - 1) { at.current++; lastPush.current = 0; setText(past.current[at.current]); tick((n) => n + 1) } }
  const mark = (m) => {
    const el = ref.current
    if (!el) return
    const k = UNI_MARK[m]
    if (k && el.selectionStart === el.selectionEnd) {
      setMarks((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l.filter((x) => !(k === 'b' && x === 'i') && !(k === 'i' && x === 'b')), k]))
      return
    }
    const r = markSel(el, text, m)
    if (!r) return
    lastPush.current = 0
    put(r.next, r.caretA, r.caretB)
  }
  const list = (kind) => { const el = ref.current; if (!el) return; const r = listLines(text, el.selectionStart, el.selectionEnd, kind); lastPush.current = 0; put(r.next, r.caret) }
  // a quote: "▎ " at the start of the chosen lines, plain letters that read as a quote everywhere (again takes it off)
  const quoteIt = () => {
    const el = ref.current
    if (!el) return
    const a = text.lastIndexOf('\n', el.selectionStart - 1) + 1
    let b = text.indexOf('\n', el.selectionEnd)
    if (b < 0) b = text.length
    const lines = text.slice(a, b).split('\n')
    const on = lines.every((l) => l.startsWith('▎ '))
    const block = lines.map((l) => (on ? l.replace(/^▎ /, '') : l.startsWith('▎ ') ? l : `▎ ${l}`)).join('\n')
    lastPush.current = 0
    put(text.slice(0, a) + block + text.slice(b), a + block.length)
  }
  const onKey = (e) => {
    if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return
    const el = e.currentTarget
    const r = listNewLine(text, el.selectionStart, el.selectionEnd)
    if (!r) return
    e.preventDefault()
    put(r.next, r.caret)
  }
  const composing = useRef(null) // the text as it was when a keyboard composition (Greek accents) began
  const typed = (el, v) => {
    const c = composing.current != null ? null : cleanOurs(text, v, el.selectionStart)
    const r = c ? { t: c.t, caret: c.at } : composing.current != null ? null : markTypedText(text, v, marks)
    const k = composing.current != null ? null : typedTo(text, r ? r.t : v, r ? r.caret : el.selectionStart)
    if (k) put(k.t, k.at); else if (r) put(r.t, r.caret); else put(v)
  }
  const readSel = (el) => setSel(el.selectionEnd > el.selectionStart ? { a: el.selectionStart, b: el.selectionEnd } : null)
  const on = (m) => (sel ? selHas(text, sel.a, sel.b, m) : marks.includes(UNI_MARK[m]))
  return createPortal(
    <div className="bw" role="dialog" aria-label="Write">
      <div className="bw-top">
        <button type="button" className="round" onClick={onClose} aria-label="Close" title="Back to the chat">{I.x}</button>
      </div>
      <OursOver box={ref} text={text} />
      <textarea ref={ref} className="bw-text" style={{ textAlign: align }} value={text} onChange={(e) => typed(e.target, e.target.value)} onKeyDown={onKey} onSelect={(e) => readSel(e.currentTarget)}
        onCompositionStart={() => { composing.current = text }}
        onCompositionEnd={(e) => { const was = composing.current ?? ''; composing.current = null; const r = markTypedText(was, e.currentTarget.value, marks); if (r) put(r.t, r.caret) }}
        placeholder="Write a message…" />
      <div className="bw-foot">
        <button type="button" className="round" onClick={onAttach} aria-label="Photo, video or file" title="Add Media">{I.plus}</button>
        <span className="fmt-bar fmt-full bw-fmt two" role="toolbar" aria-label="Format" onMouseDown={(e) => e.preventDefault()}>
          <span className="fmt-line">
            <span className="fmt-g" style={{ flex: '2 1 0' }}>
              <button type="button" onClick={undo} disabled={at.current === 0} aria-label="Undo" title="Undo">{BW_UNDO}</button>
              <button type="button" onClick={redo} disabled={at.current >= past.current.length - 1} aria-label="Redo" title="Redo">{BW_REDO}</button>
            </span>
            <span className="fmt-g" style={{ flex: '4 1 0' }}>
              {FMT_MARKS.slice(0, 4).map(([m, label, face]) => <button key={m} type="button" className={on(m) ? 'on' : ''} onClick={() => mark(m)} aria-label={label} title={label}>{face}</button>)}
            </span>
          </span>
          <span className="fmt-line">
            <span className="fmt-g" style={{ flex: '3 1 0' }}>
              <button type="button" onClick={() => mark('||')} aria-label="Spoiler" title="Spoiler">{FMT_MARKS[5][2]}</button>
              <button type="button" onClick={() => mark('`')} aria-label="Code" title="Code">{FMT_MARKS[4][2]}</button>
              <button type="button" onClick={quoteIt} aria-label="Quote" title="Quote"><span className="fmt-q">“</span></button>
            </span>
            <span className="fmt-g" style={{ flex: '3 1 0' }}>
              {[['left', 'Align Left', BW_AL], ['center', 'Centre', BW_AC], ['right', 'Align Right', BW_AR]].map(([k, label, ic]) => <button key={k} type="button" className={align === k ? 'on' : ''} onClick={() => setAlign(k)} aria-label={label} title={label}>{ic}</button>)}
            </span>
            <span className="fmt-g" style={{ flex: '2 1 0' }}>
              <button type="button" onClick={() => list('ul')} aria-label="Bullets" title="Bullets">{BW_LIST}</button>
              <button type="button" onClick={() => list('ol')} aria-label="Numbers" title="Numbers">{BW_NUM}</button>
            </span>
          </span>
        </span>
        <button type="button" className="round send ready" onClick={() => onSend({ align })} disabled={!text.trim()} aria-label="Send">{I.send}</button>
      </div>
    </div>,
    document.body,
  )
}
const BW_AL = svg(<path d="M4 6h16M4 12h10M4 18h14" />, 22)
const BW_AC = svg(<path d="M4 6h16M7 12h10M5 18h14" />, 22)
const BW_AR = svg(<path d="M4 6h16M10 12h10M6 18h14" />, 22)
export function markSel(el, text, mark) {
  const k = UNI_MARK[mark]
  if (!k) return toggleMark(el, text, mark)
  const a = el.selectionStart, b = el.selectionEnd
  if (a === b) return null
  const r = markName(text, a, b, k)
  return { next: r.text, caretA: r.a, caretB: r.b }
}
export const FMT_MARKS = [
  ['**', 'Bold', <b key="b">B</b>, `${MOD}B`],
  ['_', 'Italic', <i key="i">I</i>, `${MOD}I`],
  ['__', 'Underline', <u key="u">U</u>, `${MOD}U`],
  ['~~', 'Strikethrough', <s key="s">S</s>, `${MOD}Shift+X`],
  ['`', 'Code', <span key="c" className="fmt-mono">{'</>'}</span>, `${MOD}E`],
  ['||', 'Spoiler', <span key="p" className="fmt-blur">Aa</span>, `${MOD}Shift+P`],
]
