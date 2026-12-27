/* Admin > Pro (Alex, 27 Dec 2026: "a page here where I can make anyone I want Pro, as a gift"; the sample
   https://claude.ai/artifact/T2osdm83Jbv5W9yF6TJEZh). Find a person, for how long, Give Pro: they see the gift's card
   (giftPro.jsx) at once if RoarMe is open, else when they open it. Under it who has Pro, a gift or paid; Remove takes a gift
   back, never what somebody pays. supabase/roarme-pro-gift.sql, which answers only the admins. A page of its own, with no tabs. */
import { useEffect, useMemo, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, nameOf, supabase } from './lib.js'
import { Avatar, I, Lens } from './ui.jsx'
import { goldName } from './chatCommon.jsx'
import { askPawsAgain } from './mePro.js'
import { locale } from './i18n.js'
import './admin.css'

const SPANS = [['month', '1 Month'], ['3months', '3 Months'], ['year', '1 Year'], ['always', 'Always']]
const day = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
const called = (u) => (u.username ? nameOf(u) : u.email || 'No username yet')
const what = (p) => [p.paid_until && `Pays, ${p.billing === 'year' ? 'yearly' : 'monthly'}`, p.gift && (p.gift_until ? `Gift until ${day(p.gift_until)}` : 'Gift, always')].filter(Boolean).join(' · ')

export function AdminPro({ users }) {
  const [list, setList] = useState(null)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState('')
  const [span, setSpan] = useState('year')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const load = () => supabase.rpc('roar_admin_me_pro').then(({ data, error }) => { if (error) setErr(errText(error)); else setList(data || []) })
  useEffect(() => { load() }, [])

  const s = q.trim().toLowerCase()
  const found = useMemo(() => (s ? (users || []).filter((u) => [u.username && `@${u.username}`, u.display_name, u.email].some((x) => (x || '').toLowerCase().includes(s))).slice(0, 8) : []), [users, s])
  const who = found.find((u) => u.id === picked) || (found.length === 1 ? found[0] : null)
  const has = (id) => (list || []).find((p) => p.id === id)
  const small = (u) => `${u.username ? `@${u.username}` : u.email || '–'} · ${has(u.id) ? what(has(u.id)) : 'Free'}`

  const give = async (u) => {
    setBusy(u.id); setErr(''); setNote('')
    const { data, error } = await supabase.rpc('roar_admin_me_pro_give', { u: u.id, span })
    setBusy('')
    if (error) { setErr(errText(error)); return }
    setNote(`${called(u)} has Pro${data ? ` until ${day(data)}` : ', always'}.`)
    setQ(''); setPicked(''); load(); askPawsAgain([u.id])
  }
  const take = async (p) => {
    if (!(await sure(`Take the gift back from ${called(p)}?${p.paid_until ? ' What they pay for stays.' : ' Their Pro ends now.'}`))) return
    setBusy(p.id); setErr(''); setNote('')
    const { error } = await supabase.rpc('roar_admin_me_pro_take', { u: p.id })
    setBusy('')
    if (error) { setErr(errText(error)); return }
    load(); askPawsAgain([p.id])
  }

  return (
    <div className="adm-list">
      <label className="search adq-search">{I.search}<input value={q} onChange={(e) => { setQ(e.target.value); setPicked(''); setNote('') }} placeholder="Name, @username or email" /></label>
      {err && <p className="adm-err">{err}</p>}
      {note && <p className="adm-sv-note" data-raw="">{note}</p>}
      {s && users && !found.length && <p className="adq-box adq-empty">Nobody found.</p>}
      {who ? (
        <div className="adq-box">
          <div className="adq-row">
            <Avatar src={who.avatar_url} name={called(who)} size={42} />
            <span className="adq-main"><b data-raw="">{goldName(!!has(who.id), called(who))}</b><small className="wrap" data-raw="">{small(who)}</small></span>
          </div>
          <div className="adq-give">
            <Lens className="seg" dep={span}>
              {SPANS.map(([k, l]) => <button key={k} type="button" className={span === k ? 'on' : ''} onClick={() => setSpan(k)}>{l}</button>)}
            </Lens>
            <button type="button" className="adq-btn gold" disabled={!!busy} onClick={() => give(who)}>{busy === who.id ? 'Giving…' : 'Give Pro'}</button>
          </div>
        </div>
      ) : found.length > 0 && (
        <div className="adq-box">
          {found.map((u) => (
            <div key={u.id} className="adq-it">
              <button type="button" className="adq-row" onClick={() => setPicked(u.id)}>
                <Avatar src={u.avatar_url} name={called(u)} size={42} />
                <span className="adq-main"><b data-raw="">{goldName(!!has(u.id), called(u))}</b><small data-raw="">{small(u)}</small></span>
                <i className="adq-chev" aria-hidden="true">{I.right}</i>
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="adq-h">Who has it</p>
      {!list && !err && <p className="adq-empty">Loading…</p>}
      {list && !list.length && <p className="adq-box adq-empty">Nobody yet.</p>}
      {list?.length > 0 && <div className="adq-box">
        {list.map((p) => (
          <div key={p.id} className="adq-it adq-row">
            <Avatar src={p.avatar_url} name={called(p)} size={42} />
            <span className="adq-main"><b data-raw="">{goldName(true, called(p))}</b><small className="wrap">{what(p)}</small></span>
            {p.gift ? <button type="button" className="adq-btn slim" disabled={!!busy} onClick={() => take(p)}>Remove</button>
              : <span className="adq-side">{p.renews ? 'Renews' : 'Ends'} {day(p.paid_until)}</span>}
          </div>
        ))}
      </div>}
    </div>
  )
}
