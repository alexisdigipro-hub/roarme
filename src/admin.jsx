import { useEffect, useMemo, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, fmtBytes, nameOf, shrinkImage, supabase } from './lib.js'
import { Avatar, I, Lens, Modal, inkOf, svg } from './ui.jsx'
import { goldName } from './chatCommon.jsx'
import { loadPaws, usePaws } from './mePro.js'
import { AdminPro } from './adminPro.jsx'
import { AdminLook } from './adminLook.jsx'
import { AdminControls } from './adminControls.jsx'
import { MoreNumbers, Numbers, useNumbers } from './adminNumbers.jsx'
import { CHEV, Fold, ago, day, many, size } from './adminBits.jsx'
import { locale } from './i18n.js'
import './admin.css'
import { WALL_BUCKET, loadWalls, useWalls, wallUrl } from './walls.js'
import AUTH_DEFAULT from './assets/auth-bg.jpg'
import { setAuthBg, useAuthBg } from './authBg.js'
import { FULL } from './fullIcons.jsx'

/* Admin (Alex, 17 Oct: "only I want to see every user in the database and what files they send"). Settings > Admin,
   shown only to Alex; the database answers only the accounts in roar_admins (supabase/admin.sql), so nobody else gets
   anything even by calling it directly. Names, sizes, types, who and when: never message text, never the files.
   Block and Delete on each account (Alex, 19 Oct; supabase/suspend.sql): Block cuts it off at once and keeps it out,
   Unblock lets it back; Delete removes it for good with its one-to-one chats and everything it sent.
   The look (Alex, 27 Dec 2026, "2, the quiet one" of three samples): the numbers in one soft box, the sections as words on the
   usual lens bar, lists in soft boxes with a hairline between rows. A person's row is a name and when they were seen; a tap
   opens their card in their picture's colours, and Block and Delete are there. src/admin.css, classes adq-.
   In more detail (Alex, 27 Dec 2026, layout 2 of three): the numbers first, then the sections as rows, each a page of Settings
   of its own ('admin:people'). A new section is one line in PAGES and its drawing in Admin. Classes adn-. */

const PAGE = 100
const ERR_I = svg(FULL.warn, 19)
const Nums = ({ of }) => <div className="adq-box adq-nums">{of.map(([b, l, more]) => <span key={l}><b>{b}</b><small>{l}</small>{more && <small>{more}</small>}</span>)}</div>
const BLOCK_I = svg(FULL.ban, 17)
const UNBLOCK_I = svg(FULL.tick, 17)

// key, title, icon, the line under it, the box it stands in
const PAGES = [
  ['stats', 'Statistics', FULL.stats, 'What they send, devices, space', 0],
  ['people', 'People', FULL.people, 'Everyone, and what each one uses', 0],
  ['pro', 'Pro', FULL.star, 'Who has it, and Pro as a gift', 0],
  ['reports', 'Reports', FULL.flag, 'What people reported', 0],
  ['look', "New People's Look", FULL.brush, 'How RoarMe starts for them', 1],
  ['controls', 'Controls', FULL.sliders, 'Sign-ups, features, limits', 1],
  ['walls', 'Wallpapers', FULL.image, 'And the sign-in background', 1],
  ['errors', 'Errors', FULL.warn, 'What broke on a device', 2],
  ['service', 'Service', FULL.shieldTick, 'Security, health and backups', 2],
  ['files', 'Files', FULL.file, 'Name, size and when, never what is inside', 2],
]
export const adminTitle = (id) => PAGES.find(([k]) => `admin:${k}` === id)?.[1] || 'Admin'
// what a page of Admin read stays while RoarMe is open, so going in and out of them shows it at once
const kept = {}
function useKept(k, first) {
  const [v, set] = useState(() => (k in kept ? kept[k] : first))
  return [v, (x) => set((o) => (kept[k] = typeof x === 'function' ? x(o) : x))]
}

function Home({ onPage, count }) {
  const n = useNumbers()
  return (
    <>
      <Numbers {...n} />
      {[0, 1, 2].map((g) => (
        <div key={g} className="adq-box">
          {PAGES.filter((x) => x[4] === g).map(([k, t, i, s]) => (
            <div key={k} className="adq-it"><button type="button" className="adq-row" onClick={() => onPage(`admin:${k}`)}>
              <span className="adq-ico">{svg(i, 19)}</span><span className="adq-main"><b>{t}</b><small className="wrap">{s}</small></span>
              {count[k] > 0 && <i className="adm-count">{count[k]}</i>}{CHEV}
            </button></div>
          ))}
        </div>
      ))}
      <p className="adq-cap">Only you see this page. It counts, and shows who is on RoarMe and what files they sent (name, size, type, when), never what the messages or the files say.</p>
    </>
  )
}
function Stats() {
  const n = useNumbers()
  return <><Numbers {...n} /><MoreNumbers data={n.data} /></>
}

export function Admin({ page, onPage, toast }) {
  const tab = page.slice(6) // '' is Admin itself
  const [users, setUsers] = useKept('users', null)
  const [files, setFiles] = useKept('files', null)
  const [more, setMore] = useKept('more', false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [blocked, setBlocked] = useKept('blocked', new Set())
  const [working, setWorking] = useState('') // the account a Block or Delete is running on
  const [meId, setMeId] = useKept('me', '')
  const [official, setOfficial] = useKept('official', []) // the RoarMe account: never blocked or deleted
  const [person, setPerson] = useState('') // whose card is open
  const [openReports, setOpenReports] = useKept('reports', 0)
  const [newErrors, setNewErrors] = useKept('errors', 0)
  const paws = usePaws()
  useEffect(() => { if (tab === 'people' && users) loadPaws(users.map((u) => u.id)) }, [tab, users])

  // each page asks for its own
  useEffect(() => {
    if (['people', 'pro', 'files'].includes(tab)) supabase.rpc('roar_admin_users').then(({ data, error }) => { if (error) setErr(errText(error)); else setUsers(data || []) })
    if (['people', 'reports', 'service'].includes(tab)) supabase.rpc('roar_admin_blocked').then(({ data }) => setBlocked(new Set(data || [])))
    if (!tab) {
      supabase.rpc('roar_admin_reports', { open_only: true }).then(({ data }) => setOpenReports((data || []).length))
      supabase.rpc('roar_admin_errors').then(({ data }) => setNewErrors((data || []).filter((e) => !e.seen).length))
    }
    if (tab === 'people') {
      supabase.auth.getUser().then(({ data }) => setMeId(data.user?.id || ''))
      supabase.from('roar_official').select('user_id').then(({ data }) => setOfficial((data || []).map((x) => x.user_id)))
    }
    if (tab === 'files') supabase.rpc('roar_admin_files', { before: null, lim: PAGE }).then(({ data, error }) => {
      if (error) setErr(errText(error)); else { setFiles(data || []); setMore((data || []).length === PAGE) }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const loadMore = async () => {
    if (!files?.length) return
    setBusy(true)
    const { data, error } = await supabase.rpc('roar_admin_files', { before: files[files.length - 1].created_at, lim: PAGE })
    setBusy(false)
    if (error) { setErr(errText(error)); return }
    setFiles((l) => [...l, ...(data || [])]); setMore((data || []).length === PAGE)
  }

  const who = (u) => (u.username ? `@${u.username}` : u.email || 'this account')
  const block = async (u, on) => {
    if (on && !(await sure(`Block ${who(u)}? They are cut off from RoarMe at once and cannot sign in again until you unblock them.`))) return
    setWorking(u.id); setErr('')
    const { error } = await supabase.rpc('roar_admin_block', { u: u.id, block: on })
    setWorking('')
    if (error) { setErr(errText(error)); return }
    setBlocked((b) => { const n = new Set(b); if (on) n.add(u.id); else n.delete(u.id); return n })
  }
  const remove = async (u) => {
    if (!(await sure(`Delete ${who(u)} for good? Their account, their one-to-one chats and everything they sent are removed. This cannot be undone.`))) return
    setWorking(u.id); setErr('')
    const { error } = await supabase.rpc('roar_admin_delete', { u: u.id })
    setWorking('')
    if (error) { setErr(errText(error)); return }
    setPerson('')
    setUsers((l) => l.filter((x) => x.id !== u.id))
  }
  const s = q.trim().toLowerCase()
  const shownUsers = useMemo(() => (users || []).filter((u) => !s || [u.username, u.display_name, u.email].some((x) => (x || '').toLowerCase().includes(s))), [users, s])
  const shownFiles = useMemo(() => (files || []).filter((f) => !s || [f.name, f.username, f.display_name, f.room_title, f.type].some((x) => (x || '').toLowerCase().includes(s))), [files, s])
  const shownPerson = (users || []).find((u) => u.id === person)
  const totalBytes = (users || []).reduce((a, u) => a + Number(u.bytes || 0), 0)
  const totalFiles = (users || []).reduce((a, u) => a + Number(u.files || 0), 0)

  return (
    <div className="adm adq">
      {!tab && <Home onPage={onPage} count={{ reports: openReports, errors: newErrors }} />}
      {tab === 'stats' && <Stats />}
      {tab === 'look' && <AdminLook />}
      {tab === 'controls' && <AdminControls toast={toast} />}
      {['people', 'files'].includes(tab) && <Nums of={[[users ? users.length : '…', 'Accounts'], [users ? totalFiles : '…', 'Files sent'], [users ? size(totalBytes) : '…', 'In chats now']]} />}
      {['people', 'files'].includes(tab) && <label className="search adq-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'people' ? 'Name, @username or email' : 'File, person or group'} /></label>}
      {err && <p className="adm-err">{err}</p>}

      {tab === 'people' && (!users && !err ? <p className="adq-empty">Loading…</p> : users && !shownUsers.length ? <p className="adq-box adq-empty">Nobody found.</p> : (
        <div className="adq-box">
          {shownUsers.map((u) => (
            <div key={u.id} className={`adq-it${blocked.has(u.id) ? ' off' : ''}`}>
              <button type="button" className="adq-row" onClick={() => setPerson(u.id)}>
                <Avatar src={u.avatar_url} name={u.username ? nameOf(u) : (u.email || '?')} size={42} />
                <span className="adq-main">
                  {u.username ? <b data-raw="">{goldName(paws.includes(u.id), nameOf(u))}</b> : <b>No username yet</b>}
                  <small data-raw="">{u.username ? `@${u.username}` : u.email || '–'}</small>
                </span>
                {blocked.has(u.id) ? <em className="adm-tag">Blocked</em> : <span className="adq-side">{ago(u.last_seen || u.last_sign_in)}</span>}
                {CHEV}
              </button>
            </div>
          ))}
        </div>
      ))}
      {shownPerson && (
        <PersonCard u={shownPerson} blocked={blocked.has(shownPerson.id)} mine={shownPerson.id === meId || official.includes(shownPerson.id)} busy={working === shownPerson.id} err={err}
          onBlock={() => block(shownPerson, !blocked.has(shownPerson.id))} onDelete={() => remove(shownPerson)} onClose={() => setPerson('')} />
      )}

      {tab === 'files' && (
        <>
          {!files && !err && <p className="adq-empty">Loading…</p>}
          {files && !shownFiles.length && <p className="adq-box adq-empty">No files.</p>}
          {shownFiles.length > 0 && <div className="adq-box">
            {shownFiles.map((f) => (
              <div key={f.id} className={`adq-it adq-row${f.deleted ? ' off' : ''}`}>
                <span className="adq-ico">{f.transfer ? I.transfer : f.kind === 'image' || /^image\//.test(f.type || '') ? I.image : f.kind === 'voice' ? I.mic : /^video\//.test(f.type || '') ? I.play : I.file}</span>
                <span className="adq-main">
                  <b title={f.name}>{f.kind === 'voice' ? 'Voice message' : f.name || 'File'}</b>
                  <small>{f.username ? `@${f.username}` : 'Someone'} · {f.room_kind === 'group' ? (f.room_title || 'a group') : 'a one-to-one chat'} · {day(f.created_at)}</small>
                  {f.transfer && <small>RoarTransfer{f.expires ? ` · until ${day(f.expires)}` : ''}</small>}
                </span>
                <span className="adq-side"><span>{fmtBytes(Number(f.size || 0))}</span>{f.deleted ? <em className="adm-tag">Deleted</em> : f.type ? <span>{f.type.split('/')[1]?.toUpperCase() || f.type}</span> : null}</span>
              </div>
            ))}
          </div>}
          {more && !s && <button type="button" className="btn adm-more" disabled={busy} onClick={loadMore}>{busy ? 'Loading…' : 'More'}</button>}
        </>
      )}
      {tab === 'pro' && <AdminPro users={users} />}
      {tab === 'reports' && <AdminReports onCount={setOpenReports} blockedSet={blocked} onBlock={block} />}
      {tab === 'errors' && <AdminErrors onCount={setNewErrors} />}
      {tab === 'service' && <AdminService blockedSet={blocked} onBlock={block} />}
      {tab === 'walls' && <AdminWalls />}
    </div>
  )
}

/* one account's card: the picture with its own colours behind it (as My Profile), the address, four numbers, Block and Delete */
function PersonCard({ u, blocked, mine, busy, err, onBlock, onDelete, onClose }) {
  const name = u.username ? nameOf(u) : u.email || '?'
  const paws = usePaws()
  const [x, setX] = useState(null) // what roar_admin_person counts of them
  useEffect(() => { let on = true; supabase.rpc('roar_admin_person', { u: u.id }).then(({ data }) => { if (on) setX(data || null) }); return () => { on = false } }, [u.id])
  const times = (n) => (!Number(n) ? 'never' : Number(n) === 1 ? 'once' : `${n} times`)
  const facts = [
    ['Joined', day(u.joined)], ['Signs in with', x && ({ email: 'Email', phone: 'Phone', apple: 'Apple', google: 'Google' }[x.via] || x.via)],
    ['Devices', x && ([...new Set(x.devices.map((k) => (k === 'ios' ? 'iPhone' : k === 'desktop' ? 'Mac or Windows' : 'Web')))].join(', ') || 'Not seen in 30 days')], ...(x?.version ? [['App version', x.version]] : []),
    ['This week', x && `${many(x.messages, 'message')}, ${many(x.calls, 'call')}`], ['Groups', x && Number(x.groups)], ['Contacts', x && Number(x.contacts)],
    ['Reported', x && times(x.reported)], ['Blocked by', x && (Number(x.blocked_by) ? many(x.blocked_by, 'person').replace('persons', 'people') : 'nobody')],
  ]
  return (
    <Modal title={u.username ? nameOf(u) : 'No username yet'} onClose={onClose}>
      <div className="adq-pc">
        <div className="adq-hero" style={u.avatar_url ? undefined : inkOf(name)}>
          {u.avatar_url && <img className="adq-hbg" src={u.avatar_url} alt="" aria-hidden="true" decoding="async" />}
          <Avatar src={u.avatar_url} name={name} size={88} />
          {u.username ? <b data-raw="">{goldName(paws.includes(u.id), nameOf(u))}</b> : <b>No username yet</b>}
          {u.username && <span data-raw="">@{u.username}</span>}
          <small>Seen {ago(u.last_seen || u.last_sign_in)}</small>
        </div>
        <p className="adq-mail">{u.email ? <span data-raw="">{u.email}</span> : <span>no email</span>}{blocked && <em className="adm-tag">Blocked</em>}</p>
        <div className="adq-facts">
          <span><b>{Number(u.messages || 0)}</b><small>Messages</small></span>
          <span><b>{Number(u.files || 0)}</b><small>Files</small></span>
          <span><b>{size(u.bytes)}</b><small>Size</small></span>
          <span><b>{Number(u.chats || 0)}</b><small>Chats</small></span>
        </div>
        <dl className="adn-list">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ?? '…'}</dd></div>)}</dl>
        {err && <p className="adm-err">{err}</p>}
        {!mine && (
          <div className="adq-acts">
            <button type="button" className="adq-btn" disabled={busy} onClick={onBlock}>{blocked ? UNBLOCK_I : BLOCK_I}<span>{blocked ? 'Unblock' : 'Block'}</span></button>
            <button type="button" className="adq-btn red" disabled={busy} onClick={onDelete}>{I.trash}<span>Delete</span></button>
          </div>
        )}
      </div>
    </Modal>
  )
}

/* Admin > Reports (Alex, 14 Nov, for the App Store): what people reported, newest first, each with who it is about, why,
   the message's words as they were, and what can be done at once: delete the message for everyone, block the account,
   or mark it looked at. supabase/reports.sql; only the admins get an answer. */
const REASON_WORD = { spam: 'Spam or a scam', abuse: 'Harassment or hate', violence: 'Violence or threats', sexual: 'Sexual content', illegal: 'Something illegal', other: 'Something else' }
function AdminReports({ onCount, blockedSet, onBlock }) {
  const [list, setList] = useState(null)
  const [all, setAll] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const load = () => supabase.rpc('roar_admin_reports', { open_only: !all }).then(({ data, error }) => {
    if (error) { setErr(errText(error)); return }
    setList(data || [])
    if (!all) onCount?.((data || []).length)
  })
  useEffect(() => { load() }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = async (r, on) => {
    setBusy(r.id)
    const { error } = await supabase.rpc('roar_admin_report_done', { r: r.id, done: on })
    setBusy('')
    if (error) setErr(errText(error)); else load()
  }
  const removeMsg = async (r) => {
    if (!(await sure('Delete this message for everyone?'))) return
    setBusy(r.id)
    const { error } = await supabase.rpc('roar_admin_delete_message', { m: r.message_id })
    setBusy('')
    if (error) setErr(errText(error)); else load()
  }
  const who = (u, n) => (u ? `@${u}` : n || 'Someone')
  return (
    <div className="adm-list">
      <div className="adm-rep-top">
        <Lens className="seg" dep={all ? 'all' : 'open'}>
          <button type="button" className={!all ? 'on' : ''} onClick={() => setAll(false)}>Open</button>
          <button type="button" className={all ? 'on' : ''} onClick={() => setAll(true)}>All</button>
        </Lens>
      </div>
      {err && <p className="adm-err">{err}</p>}
      {!list && !err && <p className="adq-empty">Loading…</p>}
      {list && !list.length && <p className="adq-box adq-empty">{all ? 'No reports yet.' : 'Nothing waiting. Every report has been looked at.'}</p>}
      {(list || []).length > 0 && <div className="adq-box">
        {list.map((r) => (
          <div key={r.id} className={`adq-it${r.handled_at ? ' off' : ''}`}>
            <div className="adq-row">
              <Avatar src={r.reported_avatar} name={r.reported_name || r.reported_username || '?'} size={42} />
              <span className="adq-main">
                <b data-raw="">{r.reported_name || 'Account deleted'}{r.reported_username && <small> @{r.reported_username}</small>}</b>
                <small className="wrap">{REASON_WORD[r.reason] || r.reason} · reported by <span data-raw="">{who(r.reporter_username, r.reporter_name)}</span> · {day(r.created_at)}</small>
              </span>
              {r.reported && blockedSet.has(r.reported) && <em className="adm-tag">Blocked</em>}
            </div>
            <div className="adq-more">
              {r.message_id && <p className="adm-rep-words" data-raw="">{r.body || (r.kind === 'text' ? 'Encrypted message: its words are locked' : r.kind === 'image' ? 'Photo' : r.kind === 'voice' ? 'Voice message' : 'File')}</p>}
              {r.note && <p className="adm-rep-note" data-raw="">“{r.note}”</p>}
              <span className="adm-chips">
                <i>{r.message_id ? 'A message' : 'The person'}</i>
                {Number(r.others) > 0 && <i className="gone">{many(r.others, 'other report')} about them</i>}
                {r.message_id && r.message_gone && <i className="gone">Message deleted</i>}
                {r.handled_at && <i>Looked at {day(r.handled_at)}</i>}
              </span>
              <span className="adq-acts">
                {r.message_id && !r.message_gone && <button type="button" className="adq-btn red" disabled={busy === r.id} onClick={() => removeMsg(r)}>Delete Message</button>}
                {r.reported && !blockedSet.has(r.reported) && <button type="button" className="adq-btn red" disabled={busy === r.id} onClick={() => onBlock({ id: r.reported, username: r.reported_username }, true)}>Block Account</button>}
                <button type="button" className="adq-btn" disabled={busy === r.id} onClick={() => done(r, !r.handled_at)}>{r.handled_at ? 'Reopen' : 'Done'}</button>
              </span>
            </div>
          </div>
        ))}
      </div>}
    </div>
  )
}

/* Admin > Errors (Alex, 27 Nov: "when the app breaks for someone, we should know at once"): what went wrong on people's
   devices (src/errlog.js, supabase/app-errors.sql), new ones first: the message, how many times and for how many people,
   when last, on what device and build, where in the app; the code's own trail opens under it. Seen puts one aside. */
function AdminErrors({ onCount }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const load = () => supabase.rpc('roar_admin_errors').then(({ data, error }) => {
    if (error) { setErr(errText(error)); return }
    setList(data || [])
    onCount?.((data || []).filter((e) => !e.seen).length)
  })
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const seen = async (id, on) => {
    const { error } = await supabase.rpc('roar_admin_error_seen', { i: id, s: on })
    if (error) setErr(errText(error)); else load()
  }
  const fresh = (list || []).filter((e) => !e.seen).length
  return (
    <div className="adm-list">
      {fresh > 0 && <div className="adm-rep-top"><button type="button" className="pill-btn" onClick={() => seen(null, true)}>Mark All Seen</button></div>}
      {err && <p className="adm-err">{err}</p>}
      {!list && !err && <p className="adq-empty">Loading…</p>}
      {list && !list.length && <p className="adq-box adq-empty">No errors so far. Everything is running smoothly.</p>}
      {(list || []).length > 0 && <div className="adq-box">
        {list.map((e) => (
          <div key={e.id} className={`adq-err${e.seen ? ' off' : ''}`}>
            <Fold head={<><span className={`adq-ico${e.seen ? '' : ' red'}`}>{ERR_I}</span><span className="adq-main">
              <b className="wrap" data-raw="">{e.msg || 'Unknown error'}</b>
              <small className="wrap">{many(e.hits, 'time')} · {Number(e.people) === 1 ? '1 person' : `${e.people} people`} · last {ago(e.last_at)}</small>
            </span></>}>
              <p className="adq-line" data-raw="">{[e.username && `@${e.username}`, e.device, e.place].filter(Boolean).join(' · ')}</p>
              {open === e.id && <pre className="adm-err-stack" data-raw="">{e.stack || 'No trail.'}{e.build ? `\n\nbuild ${e.build} · first ${day(e.first_at)}` : ''}</pre>}
              <span className="adq-acts">
                <button type="button" className="adq-btn" onClick={() => setOpen(open === e.id ? '' : e.id)}>{open === e.id ? 'Hide Details' : 'Details'}</button>
                <button type="button" className="adq-btn" onClick={() => seen(e.id, !e.seen)}>{e.seen ? 'Mark New' : 'Seen'}</button>
              </span>
            </Fold>
          </div>
        ))}
      </div>}
    </div>
  )
}

/* Admin > Service and Backup (Alex, 27 Nov: "a button that does a general service when I press it ... and a button under
   it that makes a backup"). Run Service asks roar_admin_service (supabase/admin-service.sql): security, attacks, fake
   profiles, spam, health and the data, each a box with a green / yellow / red dot; an account it points at can be blocked
   from its row; Clean Up takes away what is safe to take away. Claude's weekly look at the code writes its own run
   (kind 'weekly'), shown under the boxes. Back Up Now copies every RoarMe table (roar_admin_backup); the newest ten stay,
   one is made by itself every night, and each can be downloaded as one .json file. */
const PUBLIC_OK = ['roar-avatars', 'roar-walls', 'roarref-share', 'roartransfer-brand']
const SV_DOT = { ok: 'Green', warn: 'Worth a look', bad: 'Needs you' }
function SvBox({ title, state, children }) {
  // what needs a look stands open by itself
  return <Fold key={state} start={state !== 'ok'} head={<><i className={`adq-dot ${state}`} aria-hidden="true" /><span className="adq-main"><b>{title}</b></span><span className="adq-side">{SV_DOT[state]}</span></>}><div className="adm-sv-b">{children}</div></Fold>
}
const svWorst = (...xs) => (xs.includes('bad') ? 'bad' : xs.includes('warn') ? 'warn' : 'ok')
function AdminService({ blockedSet, onBlock }) {
  const [rep, setRep] = useState(null)
  const [runs, setRuns] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const [backups, setBackups] = useState(null)
  const loadRuns = () => supabase.rpc('roar_admin_service_runs').then(({ data, error }) => {
    if (error) { setErr(errText(error)); return }
    setRuns(data || [])
    const last = (data || []).find((r) => r.kind === 'button')
    if (last && !rep) setRep({ ...last.report, old: true })
  })
  const loadBackups = () => supabase.rpc('roar_admin_backups').then(({ data, error }) => { if (error) setErr(errText(error)); else setBackups(data || []) })
  useEffect(() => { loadRuns(); loadBackups() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const run = async () => {
    setBusy('run'); setErr(''); setNote('')
    const { data, error } = await supabase.rpc('roar_admin_service')
    setBusy('')
    if (error) { setErr(errText(error)); return }
    setRep(data); loadRuns()
  }
  const clean = async () => {
    setBusy('clean')
    const { data, error } = await supabase.rpc('roar_admin_service_clean')
    setBusy('')
    if (error) { setErr(errText(error)); return }
    setNote(`Cleaned up: ${data.push} old notification records, ${data.errors} old errors.`)
    run()
  }
  const backup = async () => {
    setBusy('backup'); setErr('')
    const { data, error } = await supabase.rpc('roar_admin_backup')
    setBusy('')
    if (error) { setErr(errText(error)); return }
    if (data.soon) { setNote('The backup is being made. It shows here in a few minutes.'); setTimeout(loadBackups, 9e4); return }
    setNote(`Backup made: ${data.tables} tables, ${data.rows.toLocaleString()} rows, ${fmtBytes(data.bytes)}.`)
    loadBackups()
  }
  const download = async (b) => {
    setBusy(`dl${b.id}`)
    // piece by piece (supabase/backup-parts.sql) into one file, so a big one comes too
    const parts = []
    let error = null
    for (;;) { // the server gives at most 1,000 at a time
      const got = await supabase.rpc('roar_admin_backup_parts', { i: b.id }).range(parts.length, parts.length + 999)
      error = got.error
      parts.push(...(got.data || []))
      if (error || (got.data || []).length < 1000) break
    }
    const words = [`{"at":${JSON.stringify(b.at)},"kind":${JSON.stringify(b.kind)},"data":{`]
    let bad = error, tbl = '', any = false
    for (const p of bad ? [] : parts) {
      const { data, error: e } = await supabase.rpc('roar_admin_backup_part', { i: b.id, part: p.n })
      if (e || !data) { bad = e || new Error('That backup is gone.'); break }
      if (p.tbl !== tbl) { words.push(`${tbl ? '],' : ''}\n${JSON.stringify(p.tbl)}:[`); tbl = p.tbl; any = false }
      const rows = JSON.stringify(data).slice(1, -1)
      if (rows) { words.push((any ? ',\n' : '') + rows); any = true }
    }
    setBusy('')
    if (bad || !parts.length) { setErr(bad ? errText(bad) : 'That backup is gone.'); return }
    words.push(']}}')
    const name = `roarme-backup-${new Date(b.at).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`
    const file = new File(words, name, { type: 'application/json' })
    try {
      if (window.matchMedia?.('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return }
    } catch { return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }

  const r = rep
  const S = r?.security || {}, A = r?.attacks || {}, H = r?.health || {}, D = r?.data || {}, SP = r?.spam || {}
  const openBuckets = (S.public_buckets || []).filter((b) => !PUBLIC_OK.includes(b))
  const secState = (S.no_rls || []).length || openBuckets.length ? 'bad' : (S.loose_functions || []).length ? 'warn' : 'ok'
  const atkState = (A.fast_senders || []).length || A.signups_hour >= 20 ? 'bad' : A.signups_day > Math.max(10, (A.signups_avg_day || 0) * 5) ? 'warn' : 'ok'
  const fakeState = (r?.fake || []).some((f) => f.score >= 6) ? 'bad' : (r?.fake || []).length ? 'warn' : 'ok'
  const spamState = (SP.same_text || []).length ? 'bad' : (SP.new_links || []).length ? 'warn' : 'ok'
  const healthState = H.reports_old > 0 || (H.jobs_failed || []).length ? 'bad' : H.errors_new > 0 || H.reports_open > 0 ? 'warn' : 'ok'
  const cleanable = (D.orphan_push || 0) + (D.old_seen_errors || 0)
  const person = (x, why) => (
    <div key={x.id + why} className="adm-sv-row">
      <span><b data-raw="">{x.username ? `@${x.username}` : 'No username'}</b><small data-raw="">{why}</small></span>
      {blockedSet.has(x.id) ? <em className="adm-tag">Blocked</em> : <button type="button" className="pill-btn danger" onClick={() => onBlock({ id: x.id, username: x.username }, true)}>Block</button>}
    </div>
  )
  const weekly = (runs || []).find((x) => x.kind === 'weekly')

  return (
    <div className="adm-list adm-svc">
      <div className="adq-acts">
        <button type="button" className="adq-btn go" disabled={!!busy} onClick={run}>{busy === 'run' ? 'Running…' : 'Run Service'}</button>
        <button type="button" className="adq-btn" disabled={!!busy} onClick={backup}>{busy === 'backup' ? 'Backing up…' : 'Back Up Now'}</button>
      </div>
      <p className="adq-cap">{r ? `${r.old ? 'Last run' : 'Ran'} ${ago(r.at)}` : 'Security, attacks, fake profiles, spam and health, in one go.'}</p>
      {err && <p className="adm-err">{err}</p>}
      {note && <p className="adm-sv-note">{note}</p>}
      <div className="adq-box">
      {r && <>
        <SvBox title="Security" state={secState}>
          <p>{(S.no_rls || []).length ? `Tables without their rules: ${S.no_rls.join(', ')}` : 'Every table is behind its rules.'}</p>
          <p>{(S.loose_functions || []).length ? `Functions to tighten: ${S.loose_functions.join(', ')}` : 'Every privileged function is locked to its place.'}</p>
          <p>{openBuckets.length ? `Open file stores that should be closed: ${openBuckets.join(', ')}` : 'Only the stores meant to be open are open (profile pictures, wallpapers).'}</p>
          <p>{S.admins} admin{S.admins === 1 ? '' : 's'}.</p>
        </SvBox>
        <SvBox title="Attacks" state={atkState}>
          <p>Sign-ups: {A.signups_hour} in the last hour, {A.signups_day} today (usually {A.signups_avg_day} a day).</p>
          {(A.fast_senders || []).length ? (A.fast_senders || []).map((x) => person(x, `${x.n} messages in the last hour`)) : <p>Nobody is sending at an unusual speed.</p>}
        </SvBox>
        <SvBox title="Fake profiles" state={fakeState}>
          {(r.fake || []).length ? r.fake.map((x) => person(x, [!x.display_name && 'no name', x.unanswered > 0 && `${x.unanswered} of ${x.dms} chats never answered`, x.blocked_by > 0 && `blocked by ${x.blocked_by}`, x.reported > 0 && `reported ${x.reported}×`, `joined ${ago(x.created_at)}`].filter(Boolean).join(' · '))) : <p>No new account looks fake.</p>}
        </SvBox>
        <SvBox title="Spam" state={spamState}>
          {(SP.same_text || []).map((x) => person(x, `the same words in ${x.rooms} chats today: “${x.body}”`))}
          {(SP.new_links || []).map((x) => person(x, `a new account, ${x.n} links today`))}
          {!(SP.same_text || []).length && !(SP.new_links || []).length && <p>No spam found today.</p>}
        </SvBox>
        <SvBox title="Health" state={healthState}>
          <p>Errors from devices: {H.errors_new} new, {H.errors_week} this week.</p>
          <p>Reports: {H.reports_open} waiting{H.reports_old ? `, ${H.reports_old} for over a day (the Terms promise 24 hours)` : ''}.</p>
          <p>{(H.jobs_failed || []).length ? `Scheduled jobs that failed today: ${H.jobs_failed.map((j) => `${j.jobname} (${j.n})`).join(', ')}` : 'Every scheduled job ran fine today.'}</p>
          <p>{H.blocked_accounts} blocked account{H.blocked_accounts === 1 ? '' : 's'}.</p>
        </SvBox>
        <SvBox title="Data" state={cleanable ? 'warn' : 'ok'}>
          <p>{D.accounts} accounts ({D.accounts_week} this week) · {D.chats} chats · {Number(D.messages).toLocaleString()} messages ({D.messages_day} today)</p>
          <p>Files {D.files_mb} MB · database {D.db_mb} MB</p>
          {cleanable > 0
            ? <div className="adm-sv-row"><span><b>{cleanable} things to clean up</b><small>{D.orphan_push} notification records of gone accounts, {D.old_seen_errors} old errors</small></span><button type="button" className="pill-btn" disabled={!!busy} onClick={clean}>{busy === 'clean' ? 'Cleaning…' : 'Clean Up'}</button></div>
            : <p>Nothing left to clean up.</p>}
        </SvBox>
      </>}
      <SvBox title="Weekly Code Check" state={weekly ? (weekly.report?.state || 'ok') : 'warn'}>
        {weekly
          ? <><p>Last check {ago(weekly.at)}.</p>{(weekly.report?.lines || []).map((l, i) => <p key={i} data-raw="">{l}</p>)}</>
          : <p>Every Sunday evening Claude checks the code: the smoke test, the stylesheets, security in the code and the libraries, and fixes what it finds. The first check has not run yet.</p>}
      </SvBox>
      </div>

      <p className="adq-h">Backups</p>
      {(backups || []).length > 0 && <div className="adq-box">
        {backups.map((b) => (
          <div key={b.id} className="adq-it adq-row">
            <span className="adq-main"><b>{new Date(b.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><small className="wrap">{b.kind === 'auto' ? 'Nightly' : 'By hand'} · {b.tables} tables · {Number(b.rows).toLocaleString()} rows · {fmtBytes(b.bytes)}</small></span>
            <button type="button" className="adq-btn slim" disabled={!!busy} onClick={() => download(b)}>{busy === `dl${b.id}` ? 'Preparing…' : 'Download'}</button>
          </div>
        ))}
      </div>}
      {backups && !backups.length && <p className="adq-box adq-empty">No backups yet.</p>}
      <p className="adq-cap">Every RoarMe table, kept in the database (the newest 10), one made by itself every night. Supabase keeps its own daily backups too.</p>
    </div>
  )
}

/* Admin > Wallpapers (Alex, 22 Oct: "upload more, change them, and see the ones there are now"): every wallpaper in the
   order people see it, the built-in ones too. Add Photos uploads one or more (made smaller first, up to 2560 px); on each:
   its name, up and down, Hide (people no longer see it; a chat that has it keeps it), Replace the photo, and Delete for an
   uploaded one. supabase/wallpapers.sql lets only the accounts in roar_admins change any of it. */
const BUILT_IN = ['soft', 'dots', 'grid', 'night', 'ocean', 'dusk', 'forest', 'ember']
const HIDE_I = svg(FULL.eyeOff, 17)
const SWAP_I = svg(<><path d="M4 8h13l-3-3" /><path d="M20 16H7l3 3" /></>, 17)

// the sign-in and sign-up page's background, for everyone (Alex, 26 Nov): a photo of one's own, or the built-in streaks
function AuthBgBox() {
  const now = useAuthBg()
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const pick = useRef(null)
  const forKey = useRef('auth_bg')
  const run = async (key, fn) => { setBusy(key); setErr(''); try { await fn() } catch (e) { setErr(errText(e)) } setBusy('') }
  const put = (key, file) => run(key, async () => {
    const img = await shrinkImage(file, key === 'auth_bg_wide' ? 3840 : 2560, 0.88)
    const ext = (img.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
    const path = `auth/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from(WALL_BUCKET).upload(path, img, { contentType: img.type, cacheControl: '31536000' })
    if (error) throw error
    await setAuthBg(key, path)
  })
  const off = async (key, ask) => { if ((await sure(ask))) run(key, () => setAuthBg(key, null)) }
  const one = (key, name, own, url, offLabel, ask) => (
    <div className="adm-abg-one">
      <div className={`adm-abg-pic${key === 'auth_bg_wide' ? ' wide' : ''}`} style={{ backgroundImage: `url("${url}")` }} />
      <strong>{name}</strong>
      <div className="adm-abg-acts">
        <button type="button" className="btn btn-main" disabled={!!busy} onClick={() => { forKey.current = key; pick.current?.click() }}>{busy === key ? 'Uploading…' : own ? 'Change Picture' : 'Choose Picture'}</button>
        {own && <button type="button" className="btn" disabled={!!busy} onClick={() => off(key, ask)}>{offLabel}</button>}
      </div>
    </div>
  )
  return (
    <div className="adm-abg">
      <div className="adm-abg-txt">
        <strong>Sign-in Background</strong>
        <small>On the sign-in and sign-up page, for everyone. A wide picture fills a computer’s screen; without one, computers show the phone’s.</small>
        {err && <small className="adm-err">{err}</small>}
      </div>
      <div className="adm-abg-two">
        {one('auth_bg', 'Phone', now.tall, now.tall || AUTH_DEFAULT, 'Use the Original', 'Use the original background on the sign-in page again?')}
        {one('auth_bg_wide', 'Computer', now.wide, now.wide || now.tall || AUTH_DEFAULT, 'Same as Phone', 'Show the phone’s picture on computers too?')}
      </div>
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) put(forKey.current, f) }} />
    </div>
  )
}

function AdminWalls() {
  const walls = useWalls(true)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [names, setNames] = useState({})
  const pickRef = useRef(null)
  const swapRef = useRef(null)
  const swapKey = useRef('')

  const run = async (what, fn) => {
    setBusy(what); setErr('')
    try { await fn() } catch (e) { setErr(errText(e)) }
    await loadWalls()
    setBusy('')
  }
  const put = async (key, file) => {
    const img = await shrinkImage(file, 2560, 0.86)
    const ext = (img.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
    const path = `${key}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from(WALL_BUCKET).upload(path, img, { contentType: img.type, cacheControl: '31536000' })
    if (error) throw error
    return path
  }
  const add = (files) => run('add', async () => {
    let pos = walls.reduce((m, w) => Math.max(m, w.position), -1)
    for (const f of files) {
      if (!/^image\//.test(f.type)) continue
      const key = `img-${crypto.randomUUID().slice(0, 8)}`
      const path = await put(key, f)
      const name = f.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Wallpaper'
      const { error } = await supabase.from('roar_wallpapers').insert({ key, name, path, position: ++pos })
      if (error) throw error
    }
  })
  const swap = (w, file) => run(w.key, async () => {
    const path = await put(w.key, file)
    const { error } = await supabase.from('roar_wallpapers').update({ path, updated_at: new Date().toISOString() }).eq('key', w.key)
    if (error) throw error
    if (w.path) await supabase.storage.from(WALL_BUCKET).remove([w.path])
  })
  const patch = (w, fields) => run(w.key, async () => {
    const { error } = await supabase.from('roar_wallpapers').update({ ...fields, updated_at: new Date().toISOString() }).eq('key', w.key)
    if (error) throw error
  })
  const rename = (w) => {
    const name = (names[w.key] ?? w.name).trim().slice(0, 40)
    if (!name || name === w.name) { setNames((n) => ({ ...n, [w.key]: undefined })); return }
    patch(w, { name }).then(() => setNames((n) => ({ ...n, [w.key]: undefined })))
  }
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= walls.length) return
    const order = walls.map((w) => w.key)
    ;[order[i], order[j]] = [order[j], order[i]]
    run(walls[i].key, async () => {
      for (const [n, key] of order.entries()) {
        const w = walls.find((x) => x.key === key)
        if (w.position !== n) { const { error } = await supabase.from('roar_wallpapers').update({ position: n }).eq('key', key); if (error) throw error }
      }
    })
  }
  const remove = async (w) => {
    if (!(await sure(`Delete the wallpaper "${w.name}" for good? A chat that uses it goes back to plain.`))) return
    run(w.key, async () => {
      const { error } = await supabase.from('roar_wallpapers').delete().eq('key', w.key)
      if (error) throw error
      if (w.path) await supabase.storage.from(WALL_BUCKET).remove([w.path])
    })
  }

  const shown = walls.filter((w) => !w.hidden).length
  return (
    <div className="adm-list">
      <AuthBgBox />
      {err && <p className="adm-err">{err}</p>}
      <div className="adm-walls-head">
        <span className="muted">{walls.length} wallpapers · {shown} shown to people</span>
        <button type="button" className="btn btn-main adm-walls-add" disabled={busy === 'add'} onClick={() => pickRef.current?.click()}>{I.image}<span>{busy === 'add' ? 'Uploading…' : 'Add Photos'}</span></button>
        <input ref={pickRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple hidden onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) add(f) }} />
        <input ref={swapRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; const w = walls.find((x) => x.key === swapKey.current); if (f && w) swap(w, f) }} />
      </div>
      <div className="adm-walls">
        {walls.map((w, i) => (
          <div key={w.key} className={`adm-wall${w.hidden ? ' off' : ''}${busy === w.key ? ' busy' : ''}`}>
            <div className={`wall-tile adm-wall-pic${w.path ? ' img' : ''}`} data-bg={w.key} style={w.path ? { backgroundImage: `url("${wallUrl(w.path)}")` } : undefined}>
              <i className="wall-b">Hi!</i><i className="wall-b mine">Hello 👋</i>
              {w.hidden && <em className="adm-tag">Hidden</em>}
            </div>
            <input className="input adm-wall-name" value={names[w.key] ?? w.name} maxLength={40} aria-label="Name"
              onChange={(e) => setNames((n) => ({ ...n, [w.key]: e.target.value }))} onBlur={() => rename(w)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
            <span className="adm-wall-acts">
              <button type="button" className="adm-act" disabled={!!busy || i === 0} onClick={() => move(i, -1)} title="Move up" aria-label="Move up">{I.up}</button>
              <button type="button" className="adm-act" disabled={!!busy || i === walls.length - 1} onClick={() => move(i, 1)} title="Move down" aria-label="Move down">{I.down}</button>
              <button type="button" className={`adm-act${w.hidden ? ' on' : ''}`} disabled={!!busy} onClick={() => patch(w, { hidden: !w.hidden })} title={w.hidden ? 'Show' : 'Hide'} aria-label={w.hidden ? 'Show' : 'Hide'}>{w.hidden ? I.eye : HIDE_I}</button>
              <button type="button" className="adm-act" disabled={!!busy} onClick={() => { swapKey.current = w.key; swapRef.current?.click() }} title={w.path ? 'Replace photo' : 'Use a photo'} aria-label="Replace photo">{SWAP_I}</button>
              {!BUILT_IN.includes(w.key) && <button type="button" className="adm-act del" disabled={!!busy} onClick={() => remove(w)} title="Delete" aria-label="Delete">{I.trash}</button>}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
