// One's own profile (My Profile).
// (out of Chat.jsx, 22 Dec 2026)
import { sure } from './sure.jsx'
import { putPic } from './livePic.jsx'
import { pickPhoto } from './photoPick.jsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { USERNAME_RE, cleanUsername, errText, nameOf, supabase } from './lib.js'
import { Avatar, CropModal, Lens, Modal, inkOf } from './ui.jsx'


const CAM_I = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.3-2h5.4L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" /><circle cx="12" cy="12.3" r="3.4" /></svg>
const BIN_I = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12h8.4L17 7M10.3 10.5v5M13.700 10.5v5" /></svg>
const BD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/* ---------- you: picture, name, username, about ---------- */
export function Settings({ me, setMe, onClose, inline = false }) {
  const [name, setName] = useState(me.display_name || '')
  const [username, setUsername] = useState(me.username || '')
  const [bio, setBio] = useState(me.bio || '')
  // Birthday (Alex, 20 Nov): day and month, the year only if one wants (shown to nobody else), seen by My Contacts or Nobody
  const [bd, setBd] = useState(() => ({ d: me.birth_day || '', m: me.birth_month || '', y: me.birth_year || '', vis: me.birthday_vis || 'contacts' }))
  // changed elsewhere (the Roar Account's page, another app) while this is open: what is not being typed follows it
  const wasRef = useRef(me)
  useEffect(() => {
    const was = wasRef.current
    wasRef.current = me
    if (was === me || was.id !== me.id) return
    setName((v) => (v === (was.display_name || '') ? me.display_name || '' : v))
    setUsername((v) => (v === (was.username || '') ? me.username || '' : v))
    setBio((v) => (v === (was.bio || '') ? me.bio || '' : v))
    setBd((v) => (String(v.d) === String(was.birth_day || '') && String(v.m) === String(was.birth_month || '') && String(v.y) === String(was.birth_year || '') && v.vis === (was.birthday_vis || 'contacts')
      ? { d: me.birth_day || '', m: me.birth_month || '', y: me.birth_year || '', vis: me.birthday_vis || 'contacts' } : v))
  }, [me])
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const picRef = useRef(null)
  // About is as tall as its words (field-sizing does it where the browser knows it)
  const bioRef = useRef(null)
  useLayoutEffect(() => {
    const el = bioRef.current
    if (!el || CSS.supports?.('field-sizing', 'content')) return undefined
    const fit = () => { el.style.height = 'auto'; if (el.scrollHeight) el.style.height = `${el.scrollHeight}px` }
    fit()
    const t = setTimeout(fit, 400) // once the page has slid in and has its width
    return () => clearTimeout(t)
  }, [bio])

  const save = async (patch) => {
    setErr(''); setSaved(false)
    const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id)
    if (error) { setErr(errText(error)); return false }
    const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).single()
    setMe(data); setSaved(true)
    return true
  }
  const saveAll = async () => {
    if (!USERNAME_RE.test(username)) { setErr('Username: 3 to 32 characters, small letters, numbers and _.'); return }
    setBusy(true)
    const y = Number(bd.y) || null
    if (y && (y < 1900 || y > new Date().getFullYear())) { setErr('Birthday: the year looks wrong.'); setBusy(false); return }
    const both = bd.d && bd.m
    await save({ display_name: name.trim(), username, bio: bio.trim(), birth_day: both ? Number(bd.d) : null, birth_month: both ? Number(bd.m) : null, birth_year: both ? y : null, birthday_vis: bd.vis })
    setBusy(false)
  }
  const [cropFile, setCropFile] = useState(null) // a picture being adjusted before it is saved
  const pickPic = async (file, motion) => {
    setCropFile(null)
    if (!file) return
    try { save({ avatar_url: await putPic(`${me.id}/avatar-${Date.now()}`, file, motion) }) } catch (e) { setErr(errText(e)) }
  }
  const fields = (
    <>
      <div className="info-top">
        <button type="button" className="pic-pick" onClick={() => pickPhoto(picRef, { video: true })} title="Change your picture"><Avatar src={me.avatar_url} name={nameOf(me)} size={96} /><span>Change</span></button>
        <input ref={picRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
        {cropFile && <CropModal file={cropFile} title="Your photo" moves onDone={pickPic} onClose={() => setCropFile(null)} />}
        {me.avatar_url && <button type="button" className="link danger-link pic-remove" onClick={async () => { if ((await sure('Remove your profile photo?'))) save({ avatar_url: '' }) }}>Remove photo</button>}
      </div>
      <label className="field"><span>Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on your messages" /></label>
      <label className="field"><span>Username</span><div className="input-at"><i>@</i><input className="input" value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} /></div></label>
      <label className="field"><span>About</span><textarea className="input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you" /></label>
      <div className="field bday-field">
        <span>Birthday</span>
        <div className="bday-in">
          <select className="input" value={bd.d} onChange={(e) => setBd({ ...bd, d: e.target.value })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
          <select className="input" value={bd.m} onChange={(e) => setBd({ ...bd, m: e.target.value })} aria-label="Month"><option value="">Month</option>{BD_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
          <input className="input" inputMode="numeric" maxLength={4} value={bd.y} onChange={(e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') })} placeholder="Year" aria-label="Year (only you see it)" />
        </div>
        <div className="seg bday-vis">
          <button type="button" className={bd.vis === 'contacts' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'contacts' })}>My Contacts</button>
          <button type="button" className={bd.vis === 'nobody' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'nobody' })}>Nobody</button>
        </div>
        <small className="bday-note">Your contacts get a reminder on the day. The year is only for you.</small>
      </div>
      {err && <p className="auth-err">{err}</p>}
    </>
  )
  const acts = <><button type="button" className="btn btn-danger" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button><button type="button" className="btn btn-main" onClick={saveAll} disabled={busy}>{busy ? '…' : saved ? 'Saved' : 'Save'}</button></>
  if (inline) {
    // My Profile (Alex, 26 Dec 2026, version 2 of three samples: "the card with the photo's colours"): a card in the colours
    // of one's own picture with the picture, the name and two round glass buttons (new photo, remove), the fields in one
    // soft box, who sees the birthday as the usual lens bar, Save and Sign Out under each other; Save lights once
    // something changed
    const dirty = name !== (me.display_name || '') || username !== (me.username || '') || bio !== (me.bio || '')
      || String(bd.d) !== String(me.birth_day || '') || String(bd.m) !== String(me.birth_month || '') || String(bd.y) !== String(me.birth_year || '') || bd.vis !== (me.birthday_vis || 'contacts')
    return (
      <div className="side-settings mpf">
        <div className={`mpf-card${me.avatar_url ? '' : ' plain'}`} style={me.avatar_url ? undefined : inkOf(nameOf(me))}>
          {me.avatar_url && <img className="mpf-bg" src={me.avatar_url} alt="" aria-hidden="true" decoding="async" />}
          <button type="button" className="mpf-ava" onClick={() => pickPhoto(picRef, { video: true })} aria-label="Change Photo"><Avatar src={me.avatar_url} name={nameOf(me)} size={112} /></button>
          <b data-raw="">{name.trim() || nameOf(me)}</b>
          <span data-raw="">@{username}</span>
          <button type="button" className="mpf-rb cam" onClick={() => pickPhoto(picRef, { video: true })} aria-label="Change Photo" title="Change Photo">{CAM_I}</button>
          {me.avatar_url && <button type="button" className="mpf-rb bin" aria-label="Remove photo" title="Remove photo" onClick={async () => { if ((await sure('Remove your profile photo?'))) save({ avatar_url: '' }) }}>{BIN_I}</button>}
          <input ref={picRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
        </div>
        {cropFile && <CropModal file={cropFile} title="Your photo" moves onDone={pickPic} onClose={() => setCropFile(null)} />}
        <div className="mpf-box">
          <label className="mpf-f"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on your messages" /></label>
          <label className="mpf-f"><span>Username</span><i>@</i><input value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
          <label className="mpf-f"><span>About</span><textarea ref={bioRef} rows={1} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you" /></label>
          <div className="mpf-f mpf-bd">
            <span>Birthday</span>
            <select value={bd.d} onChange={(e) => setBd({ ...bd, d: e.target.value })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
            <select value={bd.m} onChange={(e) => setBd({ ...bd, m: e.target.value })} aria-label="Month"><option value="">Month</option>{BD_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <input inputMode="numeric" maxLength={4} value={bd.y} onChange={(e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') })} placeholder="Year" aria-label="Year (only you see it)" />
          </div>
        </div>
        <Lens className="seg mpf-sg" dep={bd.vis}>{[['contacts', 'My Contacts'], ['nobody', 'Nobody']].map(([k, l]) => <button key={k} type="button" className={bd.vis === k ? 'on' : ''} onClick={() => setBd({ ...bd, vis: k })}>{l}</button>)}</Lens>
        <p className="mpf-hint">Your contacts get a reminder on the day. The year is only for you.</p>
        {err && <p className="auth-err">{err}</p>}
        <button type="button" className={`mpf-go${dirty ? ' lit' : ''}`} onClick={saveAll} disabled={busy}>{busy ? '…' : saved && !dirty ? 'Saved' : 'Save'}</button>
        <button type="button" className="mpf-out" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign Out</button>
      </div>
    )
  }
  return <Modal title="Your profile" onClose={onClose} foot={acts}>{fields}</Modal>
}
