/* The card of a RoarMe Pro gift (Alex, 27 Dec 2026: "when I make them Pro, a pop-up"; the member's card, out of three, his
   words: thanks for the support, we wait for more feedback; https://claude.ai/artifact/T2osdm83Jbv5W9yF6TJEZh). It shows
   once, over the app, until it is closed; roar_me_pro_gift_seen() then keeps it away on every device. Never in the App
   Store's copies: Chat.jsx asks proShown(). Classes gfp-, giftPro.css. */
import { useEffect, useState } from 'react'
import { nameOf, supabase } from './lib.js'
import { Modal, svg } from './ui.jsx'
import { PRO_PILL, goldName } from './chatCommon.jsx'
import { giftSeen } from './mePro.js'
import { locale } from './i18n.js'
import './giftPro.css'

const TICK = svg(<path d="m5 12.5 4.5 4.5L19 7.5" />, 17)
const GIVES = ['Files up to 2 GB in a chat', '50 GB of space for your files', 'Transfers up to 20 GB, for 7 days', '10 accounts on one device', '10 topics in a chat', 'Your name in gold']

export function GiftPro({ me, until }) {
  const [open, setOpen] = useState(false)
  // in sight, with no other window or the lock over it; tried again until it can show (as What's New)
  useEffect(() => {
    let t = 0
    const tryOpen = () => {
      if (document.hidden || document.querySelector('.modal-back, .lock, .prs2')) { t = setTimeout(tryOpen, 1500); return }
      setOpen(true)
    }
    t = setTimeout(tryOpen, 600)
    return () => clearTimeout(t)
  }, [])
  if (!open) return null
  const close = () => { giftSeen(); supabase.rpc('roar_me_pro_gift_seen').then(() => {}) }
  return (
    <Modal title="Pro is our gift to you" onClose={close}>
      <div className="gfp">
        <div className="gfp-card">
          <img src="icons/AppIcon.webp" alt="" />{PRO_PILL}
          <b data-raw="">{goldName(true, nameOf(me))}</b>
          <small>{until ? `until ${new Date(until).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Always'}</small>
        </div>
        <h3>Pro is our gift to you</h3>
        <p>{"Thank you for supporting RoarMe, it means a lot to us. Enjoy everything Pro gives you, and keep telling us what you love and what you'd change. We can't wait to hear more from you."}</p>
        <ul>{GIVES.map((x) => <li key={x}>{TICK}<span>{x}</span></li>)}</ul>
        <button type="button" className="gfp-ok" onClick={close}>Thank You</button>
      </div>
    </Modal>
  )
}
