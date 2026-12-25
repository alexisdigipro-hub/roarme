// One's own profile (My Profile).
// (out of Chat.jsx, 22 Dec 2026)
import { sure } from './sure.jsx'
import { pickPhoto } from './photoPick.jsx'
import { useRef, useState } from 'react'
import { USERNAME_RE, cleanUsername, errText, nameOf, supabase } from './lib.js'
import { Avatar, CropModal, Modal } from './ui.jsx'


const BD_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/* ---------- you: picture, name, username, about ---------- */
export function Settings({ me, setMe, onClose, inline = false }) {
  const [name, setName] = useState(me.display_name)
  const [username, setUsername] = useState(me.username)
  const [bio, setBio] = useState(me.bio)
  // Birthday (Alex, 20 Nov): day and month, the year only if one wants (shown to nobody else), seen by My Contacts or Nobody
  const [bd, setBd] = useState(() => ({ d: me.birth_day || '', m: me.birth_month || '', y: me.birth_year || '', vis: me.birthday_vis || 'contacts' }))
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const picRef = useRef(null)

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
  const pickPic = async (file) => {
    setCropFile(null)
    if (!file) return
    const path = `${me.id}/avatar-${Date.now()}.jpg`
    const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: file.type || 'image/jpeg' })
    if (up.error) { setErr(errText(up.error)); return }
    const { data } = supabase.storage.from('roar-avatars').getPublicUrl(path)
    save({ avatar_url: data.publicUrl })
  }
  const fields = (
    <>
      <div className="info-top">
        <button type="button" className="pic-pick" onClick={() => pickPhoto(picRef)} title="Change your picture"><Avatar src={me.avatar_url} name={nameOf(me)} size={96} /><span>Change</span></button>
        <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
        {cropFile && <CropModal file={cropFile} title="Your photo" onDone={pickPic} onClose={() => setCropFile(null)} />}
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
    // My Profile as version C of the sample (Alex, 18 Dec 2026): the picture at the left with the name, @username and two
    // small pills, the fields as plain lines with a small label over each, Sign Out and Save side by side at the foot;
    // Save lights once something changed
    const dirty = name !== (me.display_name || '') || username !== (me.username || '') || bio !== (me.bio || '')
      || String(bd.d) !== String(me.birth_day || '') || String(bd.m) !== String(me.birth_month || '') || String(bd.y) !== String(me.birth_year || '') || bd.vis !== (me.birthday_vis || 'contacts')
    return (
      <div className="side-settings mpf">
        <div className="mpf-top">
          <button type="button" className="mpf-ava" onClick={() => pickPhoto(picRef)} aria-label="Change Photo"><Avatar src={me.avatar_url} name={nameOf(me)} size={84} /></button>
          <input ref={picRef} type="file" accept="image/*" hidden onChange={(e) => { setCropFile(e.target.files?.[0] || null); e.target.value = '' }} />
          {cropFile && <CropModal file={cropFile} title="Your photo" onDone={pickPic} onClose={() => setCropFile(null)} />}
          <div className="mpf-who">
            <b>{name.trim() || nameOf(me)}</b>
            <span>@{username}</span>
            <div className="mpf-lk">
              <button type="button" className="mpf-pill" onClick={() => pickPhoto(picRef)}>Change Photo</button>
              {me.avatar_url && <button type="button" className="mpf-pill red" onClick={async () => { if ((await sure('Remove your profile photo?'))) save({ avatar_url: '' }) }}>Remove</button>}
            </div>
          </div>
        </div>
        <label className="mpf-f"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shown on your messages" /></label>
        <label className="mpf-f"><span>Username</span><div className="mpf-row"><i>@</i><input value={username} onChange={(e) => setUsername(cleanUsername(e.target.value))} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div></label>
        <label className="mpf-f"><span>About</span><textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you" /></label>
        <div className="mpf-f">
          <span>Birthday</span>
          <div className="mpf-row mpf-bd">
            <select value={bd.d} onChange={(e) => setBd({ ...bd, d: e.target.value })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
            <select value={bd.m} onChange={(e) => setBd({ ...bd, m: e.target.value })} aria-label="Month"><option value="">Month</option>{BD_MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select>
            <input inputMode="numeric" maxLength={4} value={bd.y} onChange={(e) => setBd({ ...bd, y: e.target.value.replace(/\D/g, '') })} placeholder="Year" aria-label="Year (only you see it)" />
          </div>
          <div className="mpf-sg">
            <button type="button" className={bd.vis === 'contacts' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'contacts' })}>My Contacts</button>
            <button type="button" className={bd.vis === 'nobody' ? 'on' : ''} onClick={() => setBd({ ...bd, vis: 'nobody' })}>Nobody</button>
          </div>
        </div>
        <p className="mpf-hint">Your contacts get a reminder on the day. The year is only for you.</p>
        {err && <p className="auth-err">{err}</p>}
        <div className="mpf-foot">
          <button type="button" className="mpf-pill red" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign Out</button>
          <button type="button" className={`mpf-pill go${dirty ? ' lit' : ''}`} onClick={saveAll} disabled={busy}>{busy ? '…' : saved && !dirty ? 'Saved' : 'Save'}</button>
        </div>
      </div>
    )
  }
  return <Modal title="Your profile" onClose={onClose} foot={acts}>{fields}</Modal>
}
