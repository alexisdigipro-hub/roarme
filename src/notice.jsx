// Notice (Alex, 17 Dec 2026, sample https://claude.ai/artifact/NXfCU4hVS8bpWBZ9esiiVV): a message with no bubble that
// runs edge to edge in a chat, written on a page of its own with a title, bold, italic, underline, strike, lists,
// a divider and alignment. It is an ordinary text message (its plain words in body, so lists, notifications and
// search read it) with file.post = { v: 1, b: blocks }. Blocks are data, never HTML:
//   { t: 'h' | 'p', a?: 'c' | 'r', r: runs }   { t: 'ul' | 'ol', li: [{ a?, r: runs }] }   { t: 'hr' }
//   runs: [[text, marks]] with marks a string of b, i, u, s
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { I } from './ui.jsx'
import { sure } from './sure.jsx'
import { tr } from './i18n.js'

const MAX_TEXT = 6000, MAX_BLOCKS = 240
const line = (d) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
export const NOTICE_I = line(<><path d="M4 10v4h3l7 4V6l-7 4z" /><path d="M17.500 9.500a4 4 0 0 1 0 5" /></>)
const T = {
  rule: line(<path d="M4 12h16" />),
  ul: line(<><path d="M9 7h11M9 12h11M9 17h11" /><circle cx="4.500" cy="7" r=".8" /><circle cx="4.500" cy="12" r=".8" /><circle cx="4.500" cy="17" r=".8" /></>),
  ol: line(<path d="M10 7h10M10 12h10M10 17h10M4 5.500l1.200-.8V9M3.800 14.200c.3-.8 2.200-.9 2.200.3 0 .9-1.500 1.500-2.200 2.700H6" />),
  left: line(<path d="M4 6h16M4 10h10M4 14h16M4 18h10" />),
  center: line(<path d="M4 6h16M7 10h10M4 14h16M7 18h10" />),
  right: line(<path d="M4 6h16M10 10h10M4 14h16M10 18h10" />),
  undo: line(<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />),
}

/* ---- from the page being written to blocks ---- */
const alignOf = (el) => { const a = (el.style && el.style.textAlign) || el.getAttribute?.('align') || ''; return a === 'center' ? 'c' : a === 'right' || a === 'end' ? 'r' : undefined }
const BLOCKY = /^(P|DIV|H1|H2|H3|H4|UL|OL|HR|BLOCKQUOTE|LI)$/
function runsOf(node, marks, out) {
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue) out.push([n.nodeValue.replace(/\u00a0/g, ' '), marks]); continue }
    if (n.nodeType !== 1) continue
    const tag = n.tagName
    if (tag === 'BR') { out.push(['\n', marks]); continue }
    let m = marks
    const add = (c) => { if (!m.includes(c)) m += c }
    const st = n.style || {}
    if (tag === 'B' || tag === 'STRONG' || /^(bold|[6-9]00)$/.test(st.fontWeight || '')) add('b')
    if (tag === 'I' || tag === 'EM' || st.fontStyle === 'italic') add('i')
    if (tag === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) add('u')
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL' || /line-through/.test(st.textDecoration || st.textDecorationLine || '')) add('s')
    runsOf(n, m, out)
  }
  return out
}
// neighbours with the same marks become one run; a line's own last line break goes
const tidy = (runs) => {
  const out = []
  for (const [t, m] of runs) { const key = [...m].sort().join(''); const last = out[out.length - 1]; if (last && last[1] === key) last[0] += t; else out.push([t, key]) }
  while (out.length && /^\n*$/.test(out[out.length - 1][0])) out.pop()
  if (out.length) out[out.length - 1][0] = out[out.length - 1][0].replace(/\n+$/, '')
  return out
}
const textOfRuns = (r) => r.map((x) => x[0]).join('')
function blocksOf(root, out = []) {
  let loose = []
  const flush = () => { const r = tidy(loose); loose = []; if (textOfRuns(r).trim()) out.push({ t: 'p', r }) }
  for (const n of root.childNodes) {
    if (n.nodeType === 3) { if (n.nodeValue) loose.push([n.nodeValue.replace(/\u00a0/g, ' '), '']); continue }
    if (n.nodeType !== 1) continue
    const tag = n.tagName
    if (!BLOCKY.test(tag)) { if (tag === 'BR') loose.push(['\n', '']); else runsOf({ childNodes: [n] }, '', loose); continue }
    flush()
    if (tag === 'HR') { out.push({ t: 'hr' }); continue }
    if (tag === 'UL' || tag === 'OL') {
      const li = [...n.children].filter((c) => c.tagName === 'LI').map((c) => ({ a: alignOf(c), r: tidy(runsOf(c, '', [])) })).filter((x) => textOfRuns(x.r).trim())
      if (li.length) out.push({ t: tag === 'UL' ? 'ul' : 'ol', li })
      continue
    }
    // a paragraph that holds blocks of its own (a list made inside it) is read through
    if ([...n.children].some((c) => BLOCKY.test(c.tagName))) { blocksOf(n, out); continue }
    const r = tidy(runsOf(n, '', []))
    if (textOfRuns(r).trim()) out.push({ t: /^H\d$/.test(tag) ? 'h' : 'p', a: alignOf(n), r })
  }
  flush()
  return out
}
// the plain words of a notice: what the chat list, a notification, a reply and the search read
export const noticeText = (blocks) => (blocks || []).map((b) => (b.t === 'hr' ? '' : b.li ? b.li.map((x, i) => `${b.t === 'ol' ? `${i + 1}.` : '•'} ${textOfRuns(x.r)}`).join('\n') : textOfRuns(b.r || []))).filter(Boolean).join('\n').trim()

/* ---- a notice in the chat ---- */
const Run = ({ r }) => {
  const [t, m] = r
  let el = t.split('\n').map((s, i) => (i ? [<br key={`b${i}`} />, s] : s))
  if (m.includes('b')) el = <b>{el}</b>
  if (m.includes('i')) el = <i>{el}</i>
  if (m.includes('u')) el = <u>{el}</u>
  if (m.includes('s')) el = <s>{el}</s>
  return el
}
const runs = (r) => (Array.isArray(r) ? r : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string').map((x, i) => <Run key={i} r={[x[0], typeof x[1] === 'string' ? x[1] : '']} />)
const al = (a) => (a === 'c' ? { textAlign: 'center' } : a === 'r' ? { textAlign: 'right' } : undefined)
export function NoticeBody({ blocks }) {
  return (Array.isArray(blocks) ? blocks : []).slice(0, MAX_BLOCKS).map((b, i) => {
    if (!b || typeof b !== 'object') return null
    if (b.t === 'hr') return <hr key={i} />
    if (b.t === 'ul' || b.t === 'ol') { const L = b.t; return <L key={i}>{(Array.isArray(b.li) ? b.li : []).map((x, k) => <li key={k} style={al(x?.a)} className={x?.a ? 'ntv-al' : undefined}>{runs(x?.r)}</li>)}</L> }
    return b.t === 'h' ? <h3 key={i} style={al(b.a)}>{runs(b.r)}</h3> : <p key={i} style={al(b.a)}>{runs(b.r)}</p>
  })
}
// in the chat: NOTICE in the line above, the words, and in the line under them who sent it (in a group) and when
export function NoticeView({ post, who, color, at, edited }) {
  return (
    <span className="ntv-wrap">
      <span className="ntv-line"><span>Notice</span></span>
      <span className="ntv">{<NoticeBody blocks={post?.b} />}</span>
      <span className="ntv-line ntv-by"><span>{who && <><b style={color ? { color } : undefined}>{who}</b>{' · '}</>}{at}{edited && ` · ${tr('edited')}`}</span></span>
    </span>
  )
}

/* ---- blocks back onto the page, to edit a notice: elements made one by one, the words always as text ---- */
function fill(root, blocks) {
  root.textContent = ''
  const put = (el, r) => {
    for (const x of Array.isArray(r) ? r : []) {
      if (!Array.isArray(x) || typeof x[0] !== 'string') continue
      const m = typeof x[1] === 'string' ? x[1] : ''
      let node = document.createDocumentFragment()
      x[0].split('\n').forEach((t, i) => { if (i) node.appendChild(document.createElement('br')); node.appendChild(document.createTextNode(t)) })
      for (const [c, tag] of [['b', 'b'], ['i', 'i'], ['u', 'u'], ['s', 's']]) if (m.includes(c)) { const w = document.createElement(tag); w.appendChild(node); node = w }
      el.appendChild(node)
    }
  }
  const al = (el, a) => { if (a === 'c') el.style.textAlign = 'center'; else if (a === 'r') el.style.textAlign = 'right' }
  for (const b of (Array.isArray(blocks) ? blocks : []).slice(0, MAX_BLOCKS)) {
    if (!b || typeof b !== 'object') continue
    if (b.t === 'hr') { root.appendChild(document.createElement('hr')); continue }
    if (b.t === 'ul' || b.t === 'ol') { const l = document.createElement(b.t); for (const x of Array.isArray(b.li) ? b.li : []) { const li = document.createElement('li'); al(li, x?.a); put(li, x?.r); l.appendChild(li) } root.appendChild(l); continue }
    const el = document.createElement(b.t === 'h' ? 'h3' : 'p'); al(el, b.a); put(el, b.r); root.appendChild(el)
  }
}

/* ---- the page to write one ---- */
export function NoticeWriter({ onClose, onSend, initial = null }) {
  const area = useRef(null)
  const [has, setHas] = useState(!!initial)
  const [dirty, setDirty] = useState(false)
  const [on, setOn] = useState({})
  const [busy, setBusy] = useState(false)
  const read = () => {
    const el = area.current; if (!el) return
    setHas(!!el.textContent.trim())
    const st = {}
    try {
      st.h = /^h\d$/i.test(document.queryCommandValue('formatBlock') || '')
      for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter', 'justifyRight']) st[c] = document.queryCommandState(c)
    } catch (e) { /* a browser without these: the buttons still work */ }
    setOn(st)
  }
  useEffect(() => {
    try { document.execCommand('defaultParagraphSeparator', false, 'p') } catch (e) { /* older browsers */ }
    if (initial && area.current) fill(area.current, initial)
    const t = setTimeout(() => area.current?.focus(), 320)
    const sel = () => { if (area.current && area.current.contains(document.getSelection()?.anchorNode)) read() }
    document.addEventListener('selectionchange', sel)
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', sel) }
  }, [])
  const run = (c) => {
    area.current?.focus()
    try {
      if (c === 'h') document.execCommand('formatBlock', false, /^h\d$/i.test(document.queryCommandValue('formatBlock') || '') ? '<p>' : '<h3>')
      else document.execCommand(c, false, null)
    } catch (e) { /* nothing to do */ }
    setDirty(true); read()
  }
  // the line after a title is plain text again
  const onInput = (e) => {
    if (e.nativeEvent?.inputType === 'insertParagraph') {
      let n = document.getSelection()?.anchorNode; if (n && n.nodeType === 3) n = n.parentNode
      const h = n?.closest?.('h1, h2, h3'); if (h && !h.textContent.trim()) { try { document.execCommand('formatBlock', false, '<p>') } catch (er) { /* leave it */ } }
    }
    setDirty(true); read()
  }
  const close = async () => { if (initial ? !dirty || (await sure('Discard your changes?', 'Discard')) : !has || (await sure('Discard this notice?', 'Discard'))) onClose() }
  const send = async () => {
    if (busy || !area.current) return
    const b = blocksOf(area.current).slice(0, MAX_BLOCKS), text = noticeText(b)
    if (!text) return
    if (text.length > MAX_TEXT) { await sure('This notice is too long. Make it shorter and send it again.', 'OK'); return }
    setBusy(true)
    const ok = await onSend({ text, blocks: b })
    if (ok === false) setBusy(false)
  }
  const B = (c, label, face, style) => <button type="button" className={on[c] ? 'on' : ''} onPointerDown={(e) => { e.preventDefault(); run(c) }} aria-label={label} title={label} style={style}>{face}</button>
  return createPortal(
    <div className="bw ntw" role="dialog" aria-label={initial ? 'Edit Notice' : 'New Notice'}>
      <div className="ntw-top">
        <button type="button" className="round" onClick={close} aria-label="Close" title="Close">{I.x}</button>
        <b>{initial ? 'Edit Notice' : 'New Notice'}</b>
        <button type="button" className="ntw-send" onClick={send} disabled={!has || busy}>{initial ? 'Save' : 'Send'}</button>
      </div>
      <div ref={area} className="ntw-area ntv" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Notice text" data-ph={tr('Write your notice…')}
        onInput={onInput} onKeyUp={read} onMouseUp={read}
        onPaste={(e) => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData)?.getData('text/plain') || ''; try { document.execCommand('insertText', false, t) } catch (er) { /* nothing */ } }} />
      <div className="ntw-tools" role="toolbar" aria-label="Format" onMouseDown={(e) => e.preventDefault()}>
        {B('h', 'Title', 'T')}
        {B('bold', 'Bold', 'B', { fontWeight: 800 })}
        {B('italic', 'Italic', 'I', { fontStyle: 'italic' })}
        {B('underline', 'Underline', 'U', { textDecoration: 'underline' })}
        {B('strikeThrough', 'Strike', 'S', { textDecoration: 'line-through' })}
        {B('insertHorizontalRule', 'Divider', T.rule)}
        {B('insertUnorderedList', 'Bullets', T.ul)}
        {B('insertOrderedList', 'Numbers', T.ol)}
        {B('justifyLeft', 'Align Left', T.left)}
        {B('justifyCenter', 'Centre', T.center)}
        {B('justifyRight', 'Align Right', T.right)}
        {B('undo', 'Undo', T.undo)}
      </div>
    </div>,
    document.body,
  )
}
