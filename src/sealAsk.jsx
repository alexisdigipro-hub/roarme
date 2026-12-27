import { I, Modal } from './ui.jsx'
import { nameOf } from './lib.js'

/* What Encrypted Chat is, before it is turned on (Alex, 27 Dec 2026: "bring it to our own design", the second of three
   samples): one soft tile, plain icons, one pill; the X closes it. Classes sealw- in themes-halo.css */
const LEAD = "End-to-end encryption for this chat. While it is on, what is written is locked on the device before it is sent, and only the devices of the people in this chat can open it. Not even RoarMe's server can read it."
const FACTS = [
  ['unlock', 'On for a while', 'Turn it off whenever you like and the chat goes back to normal. What was sent while it was on stays locked.'],
  ['devices', 'These devices only', 'The computers, phones and browsers each of you uses now. A device added later cannot read these messages.'],
  ['chats', 'Text only, for now', 'Photos, files, places and voice messages wait until it is off. Calls work as always.'],
]
export function SealAsk({ ask, people, onClose, onTurnOn }) {
  return (
    <Modal title="Encrypted Chat" onClose={onClose}
      foot={<button type="button" className="btn btn-main smsg-go" disabled={!!ask.busy || ask.missing === null} onClick={onTurnOn}>{I.lock}<span>{ask.busy ? 'Turning on…' : 'Turn on'}</span></button>}>
      <div className="smsg sealw">
        <p className="sealw-lead">{LEAD}</p>
        <ul className="sealw-facts">{FACTS.map(([i, b, s]) => <li key={b}><i>{I[i]}</i><span><b>{b}</b><small>{s}</small></span></li>)}</ul>
        {ask.missing?.length > 0 && <p className="sealw-warn"><b>{ask.missing.map((id) => nameOf(people[id])).join(', ')}</b><small>Not on the new RoarMe yet, so they cannot read these messages. Ask them to open RoarMe first, then turn it on.</small></p>}
      </div>
    </Modal>
  )
}
