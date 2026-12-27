import { Fragment } from 'react'
import { drawMarks } from './fancy.jsx'

// THEMADLIONS however it is written (The Mad Lions, Themadlions, themadlions…) shows as the logo: THE MAD LIONS in
// capitals, MAD bold; in a message it is a link to themadlions.com (Alex, 5 Dec). rest() renders the text around it,
// after its bold, italic, underlined and struck letters (fancy.jsx drawMarks).
const TML_RX = /(the\s*mad\s*lions)/giu
export function tmlWord(text, link, rest = (t) => t) {
  if (typeof text !== 'string' || !/mad\s*lions/i.test(text)) return drawMarks(text, rest)
  return text.split(TML_RX).map((t, i) => {
    if (!(i % 2)) return t ? <Fragment key={i}>{drawMarks(t, rest)}</Fragment> : null
    const w = <>THE<b>MAD</b>LIONS</>
    return link ? <a key={i} className="tml-word" href="https://themadlions.com" target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>{w}</a> : <span key={i} className="tml-word">{w}</span>
  })
}
