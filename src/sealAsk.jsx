import { useState } from 'react'
import { I, Modal } from './ui.jsx'
import { nameOf } from './lib.js'
import lockShut from './assets/cap/lock.webp'
import lockOpen from './assets/cap/lock-open.webp'

const LEAD = "End-to-end encryption for this chat. While it is on, what is written is locked on the device before it is sent, and only the devices of the people in this chat can open it. Not even RoarMe's server can read it."
const FACTS = [
  ['unlock', 'On for a while', 'Turn it off whenever you like and the chat goes back to normal. What was sent while it was on stays locked.'],
  ['devices', 'These devices only', 'The computers, phones and browsers each of you uses now. A device added later cannot read these messages.'],
  ['chats', 'Text only, for now', 'Photos, files, places and voice messages wait until it is off. Calls work as always.'],
]
const Pad = ({ shut }) => (
  <span className={`sealw-pad${shut ? ' shut' : ''}`} aria-hidden="true">
    <img src={lockOpen} alt="" draggable="false" /><img src={lockShut} alt="" draggable="false" />
    <svg viewBox="0 0 100 100"><defs><radialGradient id="sealw-f" cx="50%" cy="38%"><stop offset="0" stopColor="#34363b" /><stop offset="1" stopColor="#0b0b0d" /></radialGradient><linearGradient id="sealw-k" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#8d9097" /></linearGradient></defs>
      <circle cx="50" cy="50" r="49" fill="url(#sealw-f)" /><path d="M50 26a13 13 0 0 1 7 23.900l5 22.100a2 2 0 0 1-2 2.500H40a2 2 0 0 1-2-2.500l5-22.100A13 13 0 0 1 50 26z" fill="url(#sealw-k)" /></svg>
  </span>
)

export function SealAsk({ ask, people, onClose, onTurnOn }) {
  const v = localStorage.getItem('sealv') || '1'
  const [part, setPart] = useState(1)
  const piece = (n, w) => <button type="button" className={part === n ? 'on' : ''} aria-expanded={part === n} onClick={() => setPart(n)}>{w}</button>
  return (
    <Modal title="Encrypted Chat" onClose={onClose}
      foot={<button type="button" className="btn btn-main smsg-go" disabled={!!ask.busy || ask.missing === null} onClick={onTurnOn}>{I.lock}<span>{ask.busy ? 'Turning on…' : 'Turn on'}</span></button>}>
      <div className={`smsg sealw sealw-${v}`}>
        {v === '1' && <Pad shut={!!ask.busy} />}
        {v !== '3' && <p className="sealw-lead">{LEAD}</p>}
        {v !== '3' && <ul className="sealw-facts">{FACTS.map(([i, b, s]) => <li key={b}><i>{I[i]}</i><span><b>{b}</b><small>{s}</small></span></li>)}</ul>}
        {v === '3' && <>
          <div className="sealw-line"><span>Locked on</span>{piece(1, 'these devices')}<span>for</span>{piece(2, 'text only')}<span>until</span>{piece(0, 'you turn it off')}</div>
          <p key={part} className="sealw-say">{FACTS[part][2]}</p>
          <p className="sealw-lead">{LEAD}</p>
        </>}
        {ask.missing?.length > 0 && <p className="sealw-warn"><b>{ask.missing.map((id) => nameOf(people[id])).join(', ')}</b><small>Not on the new RoarMe yet, so they cannot read these messages. Ask them to open RoarMe first, then turn it on.</small></p>}
      </div>
    </Modal>
  )
}
