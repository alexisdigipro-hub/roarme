/* Admin's numbers (Alex, 27 Dec 2026: "more statistics, for today, for 3, 7, 30 days"; layout 2 of
   https://claude.ai/artifact/EujV6sMdECM2gwuzrFfLkU): the time, six numbers each with its change from the same stretch before, and
   the bars of the one chosen. MoreNumbers is what Admin > Statistics adds under them. One request, roar_admin_numbers
   (supabase/admin-more.sql): counts only, never a word of a message, a file, or who talks with whom. Classes adn-. */
import { useEffect, useState } from 'react'
import { errText, fmtBytes, supabase } from './lib.js'
import { Lens, svg } from './ui.jsx'
import { locale } from './i18n.js'
import { HALO_ACCENTS } from './prefs.js'
import { LANGS } from './i18n.js'
import { FULL } from './fullIcons.jsx'
import { Fold } from './adminBits.jsx'

const PERIODS = [['today', 'Today', 1, 0], ['yest', 'Yesterday', 1, 1], ['d3', '3 Days', 3, 0], ['d7', '7 Days', 7, 0], ['d30', '30 Days', 30, 0]]
const METERS = [['new', 'New people'], ['act', 'Active'], ['msg', 'Messages'], ['call', 'Calls'], ['file', 'Files'], ['space', 'Space added']]
export const DEVICE = { ios: 'iPhone', 'web-phone': 'Web, phone', web: 'Web, computer', desktop: 'Mac and Windows' }

const num = (n) => Number(n || 0).toLocaleString(locale())
const show = (k, v) => (k === 'space' ? fmtBytes(Number(v || 0)) : num(v))
const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '–')
const change = (now, was) => {
  if (!was) return '–'
  const c = Math.round((now / was - 1) * 100)
  return `${c >= 0 ? '+' : '−'}${Math.abs(c) > 999 ? '999' : Math.abs(c)}%`
}

// kept while RoarMe is open, so a page of Admin opens with what the one before it had read
const kept = {}
let last = { per: 'd7', met: 'msg' }
export function useNumbers() {
  const [per, setPer] = useState(last.per)
  const [data, setData] = useState(kept[per] || null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let on = true
    const [, , days, back] = PERIODS.find(([k]) => k === per)
    last = { ...last, per }
    setData(kept[per] || null); setErr('')
    supabase.rpc('roar_admin_numbers', { days, back, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Athens' }).then(({ data: d, error }) => {
      if (d) kept[per] = d
      if (!on) return
      if (error) setErr(errText(error)); else setData(d)
    })
    return () => { on = false }
  }, [per])
  return { per, setPer, data, err }
}

export function Numbers({ per, setPer, data, err }) {
  const [met, setMet] = useState(last.met)
  const pick = (k) => { last = { ...last, met: k }; setMet(k) }
  return (
    <>
      <Lens className="seg adn-per" dep={per}>
        {PERIODS.map(([k, l]) => <button key={k} type="button" className={per === k ? 'on' : ''} aria-pressed={per === k} onClick={() => setPer(k)}>{l}</button>)}
      </Lens>
      {err && <p className="adm-err">{err}</p>}
      <div className="adq-box adn-tiles">
        {METERS.map(([k, l]) => {
          const n = Number(data?.now?.[k] || 0)
          return (
            <button key={k} type="button" className={met === k ? 'on' : ''} aria-pressed={met === k} onClick={() => pick(k)}>
              <b>{data ? show(k, n) : '…'}</b><small>{l}</small>
              <small>{!data || (k === 'act' && !data.act_fair) ? '–' : change(n, Number(data.was?.[k] || 0))}</small>
            </button>
          )
        })}
      </div>
      <Bars data={data} met={met} />
    </>
  )
}

function Bars({ data, met }) {
  const [at, setAt] = useState(-1)
  useEffect(() => { setAt(-1) }, [met, data])
  const a = (data?.series?.[met] || []).map(Number)
  const n = a.length, most = Math.max(...a, 0)
  const name = (i) => {
    if (data.days === 1) return `${String(i).padStart(2, '0')}:00`
    const d = new Date(`${data.first}T12:00:00`); d.setDate(d.getDate() + i)
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })
  }
  const on = at >= 0 && at < n ? at : a.indexOf(most)
  const ticks = data?.days === 1 ? [0, 6, 12, 18, 23] : n > 7 ? [0, 10, 20, n - 1] : a.map((_, i) => i)
  const step = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (d && n) { e.preventDefault(); setAt(Math.min(n - 1, Math.max(0, on + d))) }
  }
  return (
    <div className="adq-box adn-chart">
      <header><b>{METERS.find(([k]) => k === met)[1]}</b><span data-raw="">{n ? `${name(on)} · ${show(met, a[on])}` : '…'}</span></header>
      <div className="adn-bars" role="img" tabIndex={0} aria-label={n ? a.map((v, i) => `${name(i)} ${show(met, v)}`).join(', ') : ''} onKeyDown={step}>
        {a.map((v, i) => <i key={i} className={i === on ? 'on' : ''} style={{ '--h': `${most ? Math.max(1.5, (v / most) * 100) : 1.5}%` }} onPointerEnter={() => setAt(i)} onClick={() => setAt(i)} />)}
      </div>
      <div className="adn-x" aria-hidden="true">{n ? a.map((_, i) => <i key={i}>{ticks.includes(i) && <span data-raw="">{name(i)}</span>}</i>) : <i><span>&nbsp;</span></i>}</div>
    </div>
  )
}

// a name, a bar, a number
function Lines({ of, say = num, none = 'Nothing in this time.' }) {
  const most = Math.max(...of.map((x) => Number(x[1])), 1)
  if (!of.length) return <p className="adq-line adn-none">{none}</p>
  return of.map(([l, n], i) => <div key={i} className="adn-kv"><span title={l}>{l}</span><u style={{ '--w': `${(Number(n) / most) * 100}%` }} /><em>{say(n)}</em></div>)
}
const Head = ({ i, t, s }) => <><span className="adq-ico">{svg(i, 19)}</span><span className="adq-main"><b>{t}</b><small className="wrap">{s}</small></span></>
const MODE = { light: 'Day', dark: 'Night', auto: 'As the device' }
const colour = (k) => (k === 'orange' ? 'Orange' : k === 'h-custom' ? 'Their own' : HALO_ACCENTS.find(([x]) => x === k)?.[1] || k)

export function MoreNumbers({ data }) {
  if (!data) return null
  const d = data, c = d.came || {}, o = d.opens || {}
  const since = d.since && new Date(`${d.since}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })
  const none = 'Nobody counted yet.'
  return (
    <>
      <div className="adq-box">
        <Fold head={<Head i={FULL.chat} t="What They Send" s="Text, photos, voice, GIFs" />}><Lines of={d.kinds || []} /></Fold>
        <Fold head={<Head i={FULL.devices} t="Devices" s="iPhone, web, Mac, Windows, in 30 days" />}><Lines of={(d.devices || []).map(([k, n]) => [DEVICE[k] || k, n])} none={none} /></Fold>
        <Fold head={<Head i={FULL.data} t="Space" s="What fills the server, and who" />}>
          <Lines of={d.space || []} say={(n) => fmtBytes(Number(n))} />
          {(d.space_top || []).length > 0 && <><p className="adq-line adn-sub">Who uses the most</p><Lines of={d.space_top} say={(n) => fmtBytes(Number(n))} /></>}
        </Fold>
        <Fold head={<Head i={FULL.star} t="Most Active People" s="By messages sent, in this time" />}><Lines of={d.top || []} /></Fold>
      </div>
      <p className="adq-h">{since ? <>Counted since {since}</> : 'Counted from today'}</p>
      <div className="adq-box">
        <Fold head={<Head i={FULL.reply} t="Came Back" s="New people who opened RoarMe again" />}>
          <div className="adn-kv two"><span>The next day</span><em>{pct(c.b1, c.n1)}</em><em>{num(c.b1)} of {num(c.n1)}</em></div>
          <div className="adn-kv two"><span>After a week</span><em>{pct(c.b7, c.n7)}</em><em>{num(c.b7)} of {num(c.n7)}</em></div>
        </Fold>
        <Fold head={<Head i={FULL.clock} t="Times Opened" s="Per person, on a day they came" />}>
          <div className="adn-kv two"><span>Each person</span><em>{o.each || '–'}</em><em>a day</em></div>
          <div className="adn-kv two"><span>All together</span><em>{num(o.all)}</em><em>{Number(o.who) === 1 ? '1 person' : `${num(o.who)} people`}</em></div>
        </Fold>
        <Fold head={<Head i={FULL.mobile} t="Versions" s="Which version each device has" />}><Lines of={(d.versions || []).map(([k, v, n]) => [`${k === 'ios' ? 'iPhone' : 'Mac, Windows'} ${v || '?'}`, n])} none={none} /></Fold>
        <Fold head={<Head i={FULL.brush} t="Language and Look" s="Language, Day or Night, colour" />}>
          <Lines of={(d.langs || []).map(([k, n]) => [LANGS.find(([x]) => x === k)?.[1] || k, n])} none={none} />
          {(d.modes || []).length > 0 && <><p className="adq-line adn-sub">Day or Night</p><Lines of={d.modes.map(([k, n]) => [MODE[k] || k, n])} /></>}
          {(d.accents || []).length > 0 && <><p className="adq-line adn-sub">Colour</p><Lines of={d.accents.map(([k, n]) => [colour(k), n])} /></>}
        </Fold>
      </div>
    </>
  )
}
