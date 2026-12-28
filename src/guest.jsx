import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { errText, haptic, supabase } from './lib.js'
import { APPLE_I, GOOGLE_I, startSso, useSso } from './Auth.jsx'
import { Avatar, I } from './ui.jsx'
import { insideOther } from './install.jsx'
import { guestCall, keepFor, keepPlace } from './groupLink.jsx'

/* A guest: someone who came into a group by its link with just a name (Alex, 28 Dec 2026; groupLink.jsx). They see the group
   and nothing else (html[data-guest], end of styles.css). Keep My Place makes the same account a full one, with an email and a
   password, or takes the group to the account they sign in to with Apple or Google. */
export default function Guest({ me, setMe, rooms, listed, loadRooms, toast }) {
  const [keep, setKeep] = useState(false)
  const [waits, setWaits] = useState(null)
  useEffect(() => {
    const on = () => setKeep(true)
    window.addEventListener('roarme-keep', on)
    return () => window.removeEventListener('roarme-keep', on)
  }, [])
  // no group in the list: waiting for an admin's yes, or it is over
  const none = listed && !rooms.length
  useEffect(() => {
    if (!none) return undefined
    const ask = () => { supabase.rpc('roar_link_mine').then(({ data }) => { if (data) setWaits(data) }); loadRooms() }
    ask()
    const t = setInterval(ask, 20000)
    return () => clearInterval(t)
  }, [none]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = waits?.[0]
  return (
    <>
      {none && waits && (
        <div className="jg-none">
          {w ? <Avatar src={w.pic} name={w.title} size={104} group /> : <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />}
          <h2>{w ? w.title : 'This group is over'}</h2>
          <p>{w ? 'You asked to join. The group opens here as soon as an admin lets you in.' : 'It ended, or you are no longer in it. Stay on RoarMe and start one of your own.'}</p>
          {!w && <button type="button" className="btn btn-main" onClick={keepPlace}>Stay on RoarMe</button>}
        </div>
      )}
      {keep && <Keep me={me} room={rooms[0]?.room_id || ''} setMe={setMe} toast={toast} onClose={() => setKeep(false)} />}
    </>
  )
}

function Keep({ me, room, setMe, toast, onClose }) {
  const on = useSso()
  const [step, setStep] = useState('mail') // mail | code | there
  const [mail, setMail] = useState('')
  const [num, setNum] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose() }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [onClose])
  const run = async (fn) => {
    if (busy) return
    setBusy(true); setErr('')
    try { const e = await fn(); if (e) setErr(e) } catch (e) { setErr(errText(e)) }
    setBusy(false)
  }
  // the guest's own sign-in waits on the device while the same person signs in to their account (groupLink.jsx LinkIn)
  const sso = (who) => run(async () => {
    const { data, error } = await supabase.auth.refreshSession()
    if (error || !data.session) throw error || new Error('Something went wrong. Try again in a moment.')
    keepFor('rm-guest', { t: data.session.access_token, id: me.id, name: me.display_name, room, at: Date.now() })
    await startSso(who)
  })
  const send = () => run(async () => {
    const r = await guestCall({ do: 'mail', mail })
    if (r.error) return r.error
    setStep('code'); setNum('')
    return ''
  })
  const done = () => run(async () => {
    const r = await guestCall({ do: 'keep', num, pass })
    if (r.error) return r.error
    haptic(12)
    if (r.other) { setStep('there'); return '' }
    // a new password ends the sign-ins there were, so this one is made again with it
    const { error } = await supabase.auth.signInWithPassword({ email: mail.trim(), password: pass })
    if (error) { setStep('there'); return '' }
    const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).maybeSingle()
    onClose()
    if (data) setMe(data)
    toast('Your place is kept')
    setTimeout(() => window.dispatchEvent(new Event('roarme-get-app')), 2500)
    return ''
  })
  const google = on.google && !insideOther()
  return createPortal(
    <div className="jg-sheet mo-rise" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form ref={box} role="dialog" aria-label="Keep My Place" onSubmit={(e) => { e.preventDefault(); if (step === 'mail') send(); else if (step === 'code') done() }}>
        <button type="button" className="round jg-x" onClick={onClose} aria-label="Close" title="Close">{I.x}</button>
        {step === 'mail' && (
          <>
            <h2>Keep My Place</h2>
            <p>Open this group on any phone or computer, and start groups of your own. Your messages come with you.</p>
            {(on.apple || google) && (
              <div className="jg-sso">
                {on.apple && <button type="button" disabled={busy} onClick={() => sso('apple')}>{APPLE_I}<span>Apple</span></button>}
                {google && <button type="button" disabled={busy} onClick={() => sso('google')}>{GOOGLE_I}<span>Google</span></button>}
              </div>
            )}
            {(on.apple || google) && <div className="jg-or">or</div>}
            <input className="jg-f" type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="off" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Email" aria-label="Email" />
            {err && <p className="jg-err" role="alert">{err}</p>}
            <button type="submit" className="jg-go" disabled={busy || !mail.trim()}>{busy ? '…' : 'Send Code'}</button>
          </>
        )}
        {step === 'code' && (
          <>
            <h2>Check your email</h2>
            <p>Type the 6 digits we sent to<br /><b className="jg-mail" translate="no">{mail.trim()}</b></p>
            <input className="jg-f jg-num" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ''))} placeholder="000000" aria-label="Code" />
            <input className="jg-f" type="password" name="new-password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="New password" aria-label="New password" />
            {err && <p className="jg-err" role="alert">{err}</p>}
            <button type="submit" className="jg-go" disabled={busy || num.length !== 6 || pass.length < 8}>{busy ? '…' : 'Keep My Place'}</button>
            <button type="button" className="jg-later" onClick={() => { setStep('mail'); setErr('') }}>Back</button>
          </>
        )}
        {step === 'there' && (
          <>
            <h2>You already have RoarMe</h2>
            <p>This email has an account, and the group is in it now. Sign in as you always do.</p>
            <button type="button" className="jg-go" onClick={() => supabase.auth.signOut({ scope: 'local' }).finally(() => window.location.reload())}>Sign in</button>
          </>
        )}
      </form>
    </div>,
    document.body,
  )
}
