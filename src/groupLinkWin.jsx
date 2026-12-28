import { useEffect, useMemo, useState } from 'react'
import { qrPath } from './qr.js'
import { I, Modal } from './ui.jsx'
import { errText, supabase } from './lib.js'
import { locale, tr } from './i18n.js'
import { sure } from './sure.jsx'
import { groupUrl } from './groupLink.jsx'

/* Invite Link, for a group's admins (Alex, 28 Dec 2026): from the group's profile, from New Group, and from the line that
   says someone asks to join. Its QR is drawn here (qr.js), so the link never goes to an outside service. */
export default function GroupLinkWin({ room, title, toast, onClose }) {
  const [l, setL] = useState(null) // what roar_link_of gives
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const run = async (fn, args) => {
    setBusy(true)
    const { data, error } = await supabase.rpc(fn, { r: room.room_id, ...args })
    setBusy(false)
    if (error) { toast(errText(error)); return false }
    setL(data)
    return true
  }
  useEffect(() => { run('roar_link_make').then((ok) => { if (!ok) onClose() }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const url = l ? groupUrl(l.code) : ''
  const qr = useMemo(() => (url ? qrPath(url) : null), [url])
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { toast('Copy did not work here') }
  }
  const share = () => navigator.share({ title, url }).catch(() => {})
  const until = !l ? '' : l.until ? new Date(l.until).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : l.ends_at ? tr('The Group Ends') : tr('No End')
  return (
    <Modal title="Invite Link" onClose={onClose}>
      <div className="inv jg-win">
        <div className="inv-card">
          <span className="inv-qr">
            {qr && <svg viewBox={`0 0 ${qr.size} ${qr.size}`} role="img" aria-label="QR Code" shapeRendering="crispEdges"><rect width={qr.size} height={qr.size} fill="#fff" /><path d={qr.d} fill="#111" /></svg>}
          </span>
        </div>
        <button type="button" className="inv-link" onClick={copy} title="Copy" disabled={!l}>
          <span>{url.replace(/^https?:\/\//, '')}</span>
          <i>{copied ? I.check : I.copy}</i>
        </button>
        <div className="inv-acts">
          <button type="button" className="btn btn-main" onClick={copy} disabled={!l}>{copied ? I.check : I.link}<span>{copied ? 'Link copied' : 'Copy link'}</span></button>
          {typeof navigator !== 'undefined' && !!navigator.share && <button type="button" className="btn" onClick={share} disabled={!l}>{I.forward}<span>Share</span></button>}
        </div>
        {l?.waits.length > 0 && (
          <div className="jg-set">
            {l.waits.map((w) => (
              <div key={w.id}>
                <span className="jg-who"><b>{w.name}</b><small>{w.guest ? 'Guest' : 'On RoarMe'}</small></span>
                <button type="button" className="round" disabled={busy} onClick={() => run('roar_link_answer', { person: w.id, yes: false })} aria-label="Decline" title="Decline">{I.x}</button>
                <button type="button" className="round jg-yes" disabled={busy} onClick={() => run('roar_link_answer', { person: w.id, yes: true })} aria-label="Let In" title="Let In">{I.check}</button>
              </div>
            ))}
          </div>
        )}
        <div className="jg-set">
          <label>
            <span>Works Until</span><small>{until}</small>
            <select value="" disabled={!l} aria-label="Works Until" onChange={(e) => run('roar_link_set', { days: Number(e.target.value) || null, ask: l.approve })}>
              <option value="" disabled hidden />
              <option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="0">{l?.ends_at ? 'The Group Ends' : 'No End'}</option>
            </select>
          </label>
          <label>
            <span>Approve New People</span>
            <span className="switch"><input type="checkbox" checked={!!l?.approve} disabled={!l || busy} onChange={(e) => run('roar_link_approve', { ask: e.target.checked })} /><span /></span>
          </label>
          <div>
            <span>{!l?.joined ? 'No one has joined yet' : l.joined === 1 ? '1 person joined' : `${l.joined} people joined`}</span>
            <button type="button" className="jg-new" disabled={!l || busy} onClick={async () => { if (await sure('Make a new link? The one you sent stops working.', 'New Link')) run('roar_link_make', { fresh: true }) }}>New Link</button>
          </div>
        </div>
        <p className="inv-note">Whoever has it joins with just a name, and sees the earlier messages too.</p>
      </div>
    </Modal>
  )
}
