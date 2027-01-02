// New chat / Find People, New Call and New Group.
// (out of Chat.jsx, 22 Dec 2026)
import { useEffect, useMemo, useRef, useState } from 'react'
import { appUrl, dotOf, errText, fold, foldHas, foldRx, lastSeenText, nameOf, statusOf, supabase } from './lib.js'
import { drawOurs } from './ours.jsx'
import { putPic } from './livePic.jsx'
import { Avatar, CropModal, I, Modal } from './ui.jsx'
import { contactsAvailable, contactsConsent, phoneFriendsFound, phoneFriendsKept } from './phone.jsx'
import { entryName } from './book.jsx'
import { joinCall } from './groupcall.jsx'
import { pickPhoto } from './photoPick.jsx'
import { GroupPic } from './groupPic.jsx'
import { useNameMarks } from './fancy.jsx'
import { EndRow, setGroupEnd } from './groupEnd.jsx'



// the moving bars while a voice message records (Alex, 16 Oct): not the real sound, a lively stand-in

/* people by @username or name */
function usePeopleSearch(meId) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    const t = q.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/^@/, '')
    if (t.length < 2) { setHits([]); return }
    let alive = true
    const id = setTimeout(async () => {
      const cols = 'id, username, display_name, avatar_url, bio, last_seen, name_color'
      // the people I saved under a name of my own are found by that name too, and come first (Alex, 14 Nov: "a name I
      // have in my contacts does not come up"): the search asked only for their own name and @username
      const [{ data }, { data: mine }] = await Promise.all([
        supabase.from('roar_people').select(cols).or(`username.ilike.${t.toLowerCase()}%,display_name.imatch.${foldRx(t)}`).neq('id', meId).limit(20),
        supabase.from('roar_contacts').select('person, nickname').filter('nickname', 'imatch', foldRx(t)).limit(20),
      ])
      const named = Object.fromEntries((mine || []).filter((c) => c.person !== meId).map((c) => [c.person, (c.nickname || '').trim()]))
      const need = Object.keys(named).filter((pid) => !(data || []).some((x) => x.id === pid))
      const more = need.length ? (await supabase.from('roar_people').select(cols).in('id', need)).data || [] : []
      const all = [...more, ...(data || [])].map((x) => (named[x.id] ? { ...x, display_name: named[x.id] } : x))
      all.sort((x, y) => Number(!named[x.id]) - Number(!named[y.id]))
      if (alive) setHits(all.slice(0, 20))
    }, 220)
    return () => { alive = false; clearTimeout(id) }
  }, [q, meId])
  return [q, setQ, hits]
}

/* ---------- new chat, new group ---------- */
function PersonRow({ p, right, onClick }) {
  return (
    <button type="button" className="person" onClick={onClick}>
      <Avatar src={p.avatar_url} name={nameOf(p)} size={40} online={dotOf(p)} />
      <span className="person-text"><b>{nameOf(p)}</b><small>@{p.username}</small></span>
      {right}
    </button>
  )
}

export function NewChat({ me, onClose, onOpen, find = false }) {
  const [q, setQ, hits] = usePeopleSearch(me.id)
  const [err, setErr] = useState('')
  // Find People (Alex, 6 Dec: Find on RoarMe and Find Friends From Contacts made one): under the search, inside the iPhone
  // app, the phone's contacts who are already on RoarMe
  const fromPhone = find && contactsAvailable()
  // nothing of the contacts is looked at before the person says yes (App Review, 17 Dec): until then a button asks
  const [pf, setPf] = useState(() => (fromPhone ? (contactsConsent() !== 'yes' ? { busy: false, list: [], ask: true } : phoneFriendsKept() ? { busy: false, list: phoneFriendsKept().found } : { busy: true, list: [] }) : null))
  const lookPhone = () => phoneFriendsFound().then((r) => setPf({ busy: false, list: r.found || [] })).catch((e) => setPf(e?.declined ? { busy: false, list: [], ask: true } : { busy: false, list: [], err: errText(e) }))
  useEffect(() => {
    if (!fromPhone || !pf?.busy) return
    lookPhone()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const t = q.trim()
  const hitIds = new Set(hits.map((p) => p.id))
  const phoneList = (pf?.list || []).filter((p) => !hitIds.has(p.id) && (!t || foldHas(`${p.contactName || ''} ${nameOf(p)} ${p.username || ''}`, t)))
  const open = async (p) => {
    const { data, error } = await supabase.rpc('roar_open_direct', { other: p.id })
    if (error) setErr(errText(error))
    else onOpen(data)
  }
  return (
    <Modal title={find ? 'Find People' : 'New chat'} onClose={onClose}>
      <label className="search">{I.search}<input autoFocus={!fromPhone} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find people by @username or name" /></label>
      {err && <p className="auth-err">{err}</p>}
      <div className="people">
        {t.length >= 2 && !hits.length && !phoneList.length && <p className="muted">No one found.</p>}
        {hits.map((p) => <PersonRow key={p.id} p={p} onClick={() => open(p)} />)}
      </div>
      {fromPhone && (
        <>
          <p className="phone-sec">From Your Contacts</p>
          {pf.busy && <p className="muted">Looking through your contacts…</p>}
          {pf.err && <p className="auth-err">{pf.err}</p>}
          {pf.ask && <div className="pct"><button type="button" className="pill-btn pct-show" onClick={() => { setPf({ busy: true, list: [] }); lookPhone() }}>Find From Your Contacts</button></div>}
          {!pf.ask && !pf.busy && !pf.err && !pf.list.length && <p className="muted">None of your contacts is on RoarMe yet</p>}
          <div className="people">
            {phoneList.map((p) => <PersonRow key={p.id} p={{ ...p, display_name: p.contactName || p.display_name }} onClick={() => open(p)} />)}
          </div>
        </>
      )}
    </Modal>
  )
}

/* New Call (Alex, 14 Nov, from Telegram's): the search on top, the people in letter order under their letters, and the
   letters down the right side to jump to one; a call or a video call from each row */
const telLink = (v) => `tel:${String(v || '').replace(/[^\d+]/g, '')}`
export function NewCall({ me, people, toast, onClose, onCall, phoneBook = [] }) {
  const [q, setQ] = useState('')
  const box = useRef(null)
  // Telegram's New Call (Alex, 15 Nov): New Group Call (pick people, each gets the call in their chat with Join) and
  // Create Call Link (a link anyone signed in can open to join); both are calls of no group (supabase/group-calls.sql)
  const [mode, setMode] = useState('') // '' | 'pick' | 'link'
  const [picked, setPicked] = useState([])
  const [video, setVideo] = useState(true)
  const [link, setLink] = useState(null) // { id, url }
  const [busy, setBusy] = useState(false)
  const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#' }
  const shown = q.trim() ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, q.trim())) : people
  const groups = []
  for (const p of shown) { const l = letterOf(p); const g = groups[groups.length - 1]; if (g && g.l === l) g.list.push(p); else groups.push({ l, list: [p] }) }
  // every number of every contact in the address book, for a call through the phone (the carrier)
  const phoneShown = phoneBook.flatMap((e) => (e.phones || []).map((ph) => ({ e, tel: ph.value, label: ph.label })))
    .filter((x) => !q.trim() || foldHas(`${entryName(x.e)} ${x.tel} ${x.e.company || ''}`, q.trim()))
    .sort((a, b) => entryName(a.e).localeCompare(entryName(b.e), 'el', { sensitivity: 'base' }))
  const toggle = (p) => setPicked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))
  const makeLink = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: true })
    setBusy(false)
    if (error || !data) { toast(/function|does not exist/i.test(error?.message || '') ? 'Call links need one more step on the server (supabase/group-calls.sql).' : errText(error)); return }
    setLink({ id: data.id, url: `${appUrl()}#call=${data.token}` })
    setMode('link')
  }
  const copyLink = async () => { try { await navigator.clipboard.writeText(link.url); toast('Link copied') } catch { toast('Copy did not work here') } }
  const shareLink = async () => { try { await navigator.share({ title: 'RoarMe call', url: link.url }) } catch { copyLink() } }
  const callPicked = async () => {
    if (!picked.length) return
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_call_link_create', { v: video })
    if (error || !data) { setBusy(false); toast(/function|does not exist/i.test(error?.message || '') ? 'Group calls need one more step on the server (supabase/group-calls.sql).' : errText(error)); return }
    // each one gets the call in their chat with me, with Join (and a notification, as for any message)
    await Promise.all(picked.map(async (pid) => {
      const { data: rid } = await supabase.rpc('roar_open_direct', { other: pid })
      if (rid) await supabase.from('roar_messages').insert({ room_id: rid, user_id: me.id, kind: 'text', body: video ? 'Video call' : 'Call', file: { groupcall: { id: data.id, video, link: data.token } } })
    }))
    setBusy(false)
    onClose()
    joinCall(data.id, video, picked.length === 1 ? nameOf(people.find((p) => p.id === picked[0])) : `${picked.length + 1} people`)
  }
  return (
    <Modal title={mode === 'pick' ? 'New Group Call' : mode === 'link' ? 'Call Link' : 'New Call'} onClose={onClose}>
      {mode === 'link' && link ? (
        <div className="nc-link">
          <i className="nc-link-ico">{I.link}</i>
          <p>Anyone with this link can join the call. Send it in any chat or app.</p>
          <button type="button" className="nc-link-url" onClick={copyLink}>{link.url.replace(/^https?:\/\//, '')}</button>
          <div className="nc-link-acts">
            <button type="button" className="btn" onClick={copyLink}>{I.copy}<span>Copy</span></button>
            {typeof navigator !== 'undefined' && navigator.share && <button type="button" className="btn" onClick={shareLink}>{I.forward}<span>Share</span></button>}
            <button type="button" className="btn btn-main" onClick={() => { onClose(); joinCall(link.id, true, 'Call') }}>{I.video}<span>Join Now</span></button>
          </div>
        </div>
      ) : (
        <>
          <label className="search nc-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" /></label>
          {!mode && !q.trim() && (
            <div className="nc-starts">
              <button type="button" className="nc-start" onClick={() => setMode('pick')}><i>{I.people}</i><span>New Group Call</span></button>
              <button type="button" className="nc-start" onClick={makeLink} disabled={busy}><i>{I.link}</i><span>Create Call Link</span></button>
            </div>
          )}
          <div className="nc-wrap">
            <div className="people nc-list" ref={box}>
              {!shown.length && <p className="muted">{q.trim() ? 'No one by that name.' : 'No contacts yet.'}</p>}
              {groups.map((g) => (
                <div key={g.l} className="nc-group">
                  <div className="nc-letter" data-letter={g.l}>{g.l}</div>
                  {g.list.map((p) => (
                    <div key={p.id} className={`person call-row${mode === 'pick' && picked.includes(p.id) ? ' on' : ''}`} onClick={mode === 'pick' ? () => toggle(p) : undefined}>
                      <Avatar src={p.avatar_url} name={nameOf(p)} size={34} online={dotOf(p)} />
                      <span className="person-text"><b>{nameOf(p)}</b><small>@{p.username}</small></span>
                      {mode === 'pick'
                        ? <i className={`nc-tick${picked.includes(p.id) ? ' on' : ''}`}>{picked.includes(p.id) && I.check}</i>
                        : <>
                            <button type="button" className="round" onClick={() => onCall(p, false)} aria-label="Voice call">{I.phone}</button>
                            <button type="button" className="round" onClick={() => onCall(p, true)} aria-label="Video call">{I.video}</button>
                          </>}
                    </div>
                  ))}
                </div>
              ))}
              {/* the address book's contacts that have a number (Alex, 22 Nov: "a normal call through the carrier"):
                  a phone call with the phone itself; a RoarMe person keeps both kinds above */}
              {mode !== 'pick' && phoneShown.length > 0 && (
                <div className="nc-group nc-phonebook">
                  <div className="nc-letter">Phone Calls</div>
                  {phoneShown.map(({ e, tel, label }) => (
                    <a key={`${e.id}${tel}`} className="person call-row" href={telLink(tel)}>
                      <Avatar src={e.photo_url} name={entryName(e)} size={34} />
                      <span className="person-text"><b>{entryName(e)}</b><small>{`${label} · ${tel}`}</small></span>
                      <span className="round nc-tel" aria-label="Phone call">{I.phone}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
          {mode === 'pick' && (
            <div className="nc-pickbar">
              <button type="button" className={`round${video ? ' on' : ''}`} onClick={() => setVideo((v) => !v)} aria-label={video ? 'With video' : 'Voice only'} title={video ? 'With video' : 'Voice only'}>{video ? I.video : I.phone}</button>
              <button type="button" className="btn btn-main" disabled={!picked.length || busy} onClick={callPicked}>{busy ? '…' : picked.length ? `Call ${picked.length} ${picked.length === 1 ? 'person' : 'people'}` : 'Choose people'}</button>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

// New Group on one page (Alex, 29 Nov, from Telegram's two steps: "keep it all one page"; sample
// https://claude.ai/artifact/1yvgE7ngf2xUbhNmjToZJM): the head (back, New Group with how many are picked, Create), the
// picture and the name, Auto-Delete Messages and Temporary Group, the search with the picked as chips, and the people
// of my chats in letter order with a circle each and the letters down the right side
const NG_AUTO = [[null, 'Off'], [24, '1 day'], [168, '1 week'], [720, '1 month']]
export function NewGroup({ me, start, people = [], onClose, onOpen }) {
  const [title, setTitle] = useState('')
  const marks = useNameMarks(title, setTitle)
  const [picked, setPicked] = useState(start ? [start] : [])
  const [q, setQ, hits] = usePeopleSearch(me.id)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [ends, setEnds] = useState('') // a group deleted at a set date and time (Alex, 28 Nov)
  const [auto, setAuto] = useState(null) // Auto-Delete Messages, in hours
  const [link, setLink] = useState(false) // its Invite Link opens once it is made (by itself when nobody is picked)
  // the group's picture, chosen before the group exists (Alex, 18 Nov): adjusted as any picture, put on once it is made
  const [pic, setPic] = useState(null)
  const picMove = useRef(null) // { f, m }: what moves with that very picture (livePic.jsx)
  const [cropFile, setCropFile] = useState(null)
  const [aiPic, setAiPic] = useState(false) // Create with AI
  const picRef = useRef(null)
  const box = useRef(null)
  const picUrl = useMemo(() => (pic ? URL.createObjectURL(pic) : ''), [pic])
  useEffect(() => () => { if (picUrl) URL.revokeObjectURL(picUrl) }, [picUrl])
  const isOn = (p) => picked.some((x) => x.id === p.id)
  const toggle = (p) => setPicked((list) => (list.some((x) => x.id === p.id) ? list.filter((x) => x.id !== p.id) : [...list, p]))
  // the people of my chats, filtered by the search; from two letters the server's answers join them
  const t = q.trim()
  const mine = t ? people.filter((p) => foldHas(`${nameOf(p)} ${p.username || ''}`, t)) : people
  const more = t ? hits.filter((h) => !mine.some((p) => p.id === h.id)) : []
  const letterOf = (p) => { const c = fold(nameOf(p)).trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#' }
  const groups = []
  for (const p of mine) { const l = letterOf(p); const g = groups[groups.length - 1]; if (g && g.l === l) g.list.push(p); else groups.push({ l, list: [p] }) }
  if (more.length) groups.push({ l: 'On RoarMe', list: more, far: true })
  const jump = (l) => box.current?.querySelector(`[data-letter="${CSS.escape(l)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  const create = async () => {
    if (!title.trim()) { setErr('Give the group a name.'); return }
    if (ends && new Date(ends).getTime() < Date.now() + 5 * 6e4) { setErr('Pick an end at least 5 minutes from now.'); return }
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_create_group', { group_title: title.trim(), people: picked.map((p) => p.id) })
    if (error) { setBusy(false); setErr(errText(error)); return }
    if (ends) await setGroupEnd(data, ends)
    if (auto) await supabase.rpc('roar_set_auto_delete', { r: data, hours: auto })
    if (pic) {
      // a picture that fails to go up does not hold the group back
      try {
        const url = await putPic(`${me.id}/group-${data}-${Date.now()}`, pic, picMove.current?.f === pic ? picMove.current.m : null)
        await supabase.rpc('roar_set_group_photo', { r: data, url })
      } catch { /* the group is made; the picture can be set from its profile */ }
    }
    setBusy(false)
    onOpen(data, link || !picked.length)
  }
  const row = (p) => (
    <button key={p.id} type="button" className={`ng2-p${isOn(p) ? ' on' : ''}`} onClick={() => toggle(p)}>
      <span className={`tick${isOn(p) ? ' on' : ''}`} />
      <Avatar src={p.avatar_url} name={nameOf(p)} size={40} online={dotOf(p)} />
      <span className="ng2-pt"><b>{nameOf(p)}</b><small>{drawOurs(statusOf(p)) || lastSeenText(p) || (p.username ? `@${p.username}` : '')}</small></span>
    </button>
  )
  return (
    <Modal title="New Group" onClose={onClose}>
      <div className="ng ng2">
        <div className="ng2-head">
          <button type="button" className="round" onClick={onClose} aria-label="Back">{I.left}</button>
          <div className="ng2-ttl"><b>New Group</b><small>{picked.length} selected</small></div>
          <button type="button" className={`ng2-go${title.trim() ? ' ready' : ''}`} onClick={create} disabled={busy}>{busy ? '…' : 'Create'}</button>
        </div>
        <div className="ng2-card ng-top">
          <button type="button" className={`ng-pic${pic ? ' has' : ''}`} onClick={(e) => pickPhoto(picRef, { video: true, ai: () => setAiPic(true), at: e.currentTarget })} aria-label={pic ? 'Change the group photo' : 'Add a group photo'} title={pic ? 'Change the group photo' : 'Add a group photo'}>
            {pic ? <img src={picUrl} alt="" /> : I.camera}
          </button>
          <input ref={picRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setCropFile(f) }} />
          <input {...marks.inputProps} className="ng2-name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Group Name" maxLength={80} aria-label="Group name" />
        </div>
        {marks.bar}
        <div className="ng2-card ng2-set">
          <div className="ng2-row">
            <span>Auto-Delete Messages</span>
            <span className="ng2-val">{NG_AUTO.find(([h]) => h === auto)?.[1] || 'Off'}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 9l4-4 4 4M8 15l4 4 4-4" /></svg></span>
            <select value={auto ?? ''} onChange={(e) => setAuto(e.target.value ? Number(e.target.value) : null)} aria-label="Auto-Delete Messages">
              {NG_AUTO.map(([h, l]) => <option key={l} value={h ?? ''}>{l}</option>)}
            </select>
          </div>
          <EndRow value={ends} onChange={setEnds} />
          <label className="ng2-row jg-ng">
            <span>Invite Link<small>Whoever has it joins with just a name</small></span>
            <span className="switch"><input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /><span /></span>
          </label>
        </div>
        <p className="ng2-hint">Auto-Delete removes messages for everyone after the time you pick.</p>
        <label className="ng2-search">
          {picked.map((p) => <button key={p.id} type="button" className="ng2-chip" onClick={(e) => { e.preventDefault(); toggle(p) }}><Avatar src={p.avatar_url} name={nameOf(p)} size={20} /><span>{nameOf(p).split(' ')[0]}</span></button>)}
          <input type="search" name="roar-add-people" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Who would you like to add?" />
        </label>
        {err && <p className="auth-err">{err}</p>}
        <div className="ng2-wrap">
          <div className="ng2-list" ref={box}>
            {!groups.length && <p className="muted ng2-none">{t ? 'No one by that name.' : 'Search for people by name or @username.'}</p>}
            {groups.map((g) => (
              <div key={g.l} className="ng2-group">
                <div className="ng2-letter" data-letter={g.l}>{g.l}</div>
                {g.list.map(row)}
              </div>
            ))}
          </div>
          {!t && groups.length > 1 && <div className="nc-index ng2-index">{groups.map((g) => <button key={g.l} type="button" onClick={() => jump(g.l)}>{g.l}</button>)}</div>}
        </div>
      </div>
      {aiPic && <GroupPic title={title.trim()} onDone={(f) => { setAiPic(false); setPic(f) }} onClose={() => setAiPic(false)} />}
      {cropFile && <CropModal file={cropFile} title="Group photo" moves onDone={(f, m) => { setCropFile(null); if (f) { picMove.current = { f, m }; setPic(f) } }} onClose={() => setCropFile(null)} />}
    </Modal>
  )
}
