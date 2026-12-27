// Settings > RoarMe Pro (Alex, 26 Dec 2026, from the sample https://claude.ai/artifact/M5dpawpWpXF7AUdDJ85zTu): what it
// gives and Get Pro, or, for who has it, the space, their biggest files, the gold name and the plan. Web, Mac and Windows only
import { useEffect, useState } from 'react'
import { fmtBytes, supabase } from './lib.js'
import { I, svg } from './ui.jsx'
import { locale } from './i18n.js'
import { PRO_PILL } from './chatCommon.jsx'
import { WORDS_OPEN, askPawsAgain, loadMePro, payCall, useMePro } from './mePro.js'

const S = 17
const ROWS = [
  ['#3aa7e8', svg(<path d="M7 3h7l5 5v13H7zM14 3v5h5" />, S), '2 GB in a chat', 'Any file, as it is. Free sends 150 MB.'],
  ['#5e6ad2', svg(<path d="M4 7h16v11H4zM8 7V4h8v3M4 12h16" />, S), '50 GB of space', 'Your big files stay in the chat.'],
  ['#e8743b', svg(<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />, S), '20 GB transfers', 'RoarTransfer links for up to 7 days.'],
  ['#34a56f', svg(<><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.8 3 5.5" /></>, S), '10 accounts', 'All on one device. Free keeps 2.'],
  ...(WORDS_OPEN ? [['#3f8fa8', I.mic, 'Voice to text', 'Read a voice message. 300 minutes a month.'],
    ['#b0588f', I.translate, 'Translation', 'In your own language. 1,000 messages a month.']] : []),
  ['#c9902a', svg(<path d="M5 20 12 4l7 16M7.6 14h8.8" />, S), 'A gold name', 'Everyone sees yours in gold.'],
]
const day = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
const gb = (n) => `${(n / 1e9).toFixed(n >= 1e10 || n === 0 ? 0 : 1)} GB`

const Top = ({ children }) => (
  <div className="rp-top"><span className="rp-lion"><img src="icons/AppIcon.webp" alt="" />{PRO_PILL}</span><b data-raw="">RoarMe Pro</b><small>{children}</small></div>
)

export function MeProPage({ me, toast }) {
  const pro = useMePro()
  const [pay, setPay] = useState(null) // { open, sub, had }
  const [plan, setPlan] = useState('year')
  const [busy, setBusy] = useState('')
  const [big, setBig] = useState(null)
  const [seeFree, setSeeFree] = useState(false) // the admin looks at the page as everyone else has it
  useEffect(() => {
    let alive = true
    loadMePro(me)
    payCall({ action: 'status' }).then((d) => { if (alive) setPay(d) }).catch(() => { if (alive) setPay({ open: false }) })
    // back from the checkout in the other window
    const f = () => { if (!document.hidden) loadMePro(me) }
    document.addEventListener('visibilitychange', f); window.addEventListener('focus', f)
    return () => { alive = false; document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f) }
  }, [me.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Paddle's page opens in a window of its own; it is asked for at the tap, or Safari would hold it back
  const go = async (action) => {
    if (busy) return
    setBusy(action)
    const w = window.roarDesktop ? null : window.open('', '_blank')
    try {
      const { url } = await payCall({ action, billing: plan })
      if (w) { w.opener = null; w.location.href = url } else window.open(url, '_blank', 'noopener')
    } catch (e) { w?.close(); toast(e.message === 'already' ? 'You already have RoarMe Pro.' : e.message) }
    setBusy('')
  }
  const paw = async (show) => {
    const { error } = await supabase.rpc('roar_me_pro_badge', { show })
    if (error) { toast('Try again in a minute.'); return }
    await loadMePro(me); askPawsAgain([me.id])
  }
  const showBig = async () => {
    if (big) { setBig(null); return }
    const { data } = await supabase.rpc('roar_me_pro_big')
    setBig(data || [])
  }
  const asFree = pro?.admin && <div className="set-box"><label className="set-row"><span className="set-text">See It as Free<small>Only you see this</small></span><span className="switch"><input type="checkbox" checked={seeFree} onChange={(e) => setSeeFree(e.target.checked)} /><span /></span></label></div>

  if (pro?.pro && !seeFree) {
    const share = (n) => `${Math.min(100, (n / pro.limit) * 100)}%`
    const sub = pay?.sub
    return (
      <div className="rp-wrap">
        <Top>{pro.until ? (sub?.stops || !sub ? `Yours until ${day(sub?.stops || pro.until)}.` : `Renews on ${day(sub.ends)}.`) : 'Yours for always.'}</Top>
        <div className="set-box rp-space">
          <p><b>{`${gb(pro.used)} of ${gb(pro.limit)}`}</b><small>{`${gb(pro.left)} left`}</small></p>
          <div className="rp-bar"><i style={{ width: share(pro.chat), background: '#3aa7e8' }} /><i style={{ width: share(pro.transfers), background: '#e8743b' }} /></div>
          <div className="rp-key"><span style={{ '--k': '#3aa7e8' }}>Big files</span><span style={{ '--k': '#e8743b' }}>Transfers</span></div>
        </div>
        <div className="set-box">
          <button type="button" className="set-row set-pick set-nav" aria-expanded={!!big} onClick={showBig}><span className="set-text">Biggest Files</span><i className={`set-chev${big ? ' rp-open' : ''}`}>{I.right}</i></button>
          {big && !big.length && <div className="set-row"><span className="set-text"><small>Files over 150 MB that you send will show here.</small></span></div>}
          {(big || []).map((f) => (
            <button key={f.message} type="button" className="set-row set-pick" onClick={() => { window.location.hash = `m=${f.room}/${f.message}` }}>
              <span className="set-text"><span className="rp-name" data-raw="">{f.name || 'File'}</span><small data-raw="">{day(f.at)}</small></span><small className="set-val" data-raw="">{fmtBytes(f.size)}</small>
            </button>
          ))}
          <label className="set-row"><span className="set-text">My Gold Name</span><span className="switch"><input type="checkbox" checked={pro.badge !== false} onChange={(e) => paw(e.target.checked)} /><span /></span></label>
          {(sub || pay?.had) && <button type="button" className="set-row set-pick set-nav" disabled={!!busy} onClick={() => go('portal')}><span className="set-text">Plan and Invoices{sub && <small>{sub.billing === 'year' ? '€39.99 a year' : '€4.99 a month'}</small>}</span><i className="set-chev">{I.right}</i></button>}
        </div>
        {asFree}
      </div>
    )
  }
  const year = plan === 'year'
  return (
    <div className="rp-wrap">
      <Top>More room for everything you send. Chats, calls and groups stay free.</Top>
      <div className="rp-per" role="radiogroup" aria-label="RoarMe Pro">
        <button type="button" role="radio" aria-checked={year} className={year ? 'on' : ''} onClick={() => setPlan('year')}><span>Yearly</span><b data-raw="">€39.99</b><small>€3.33 a month</small></button>
        <button type="button" role="radio" aria-checked={!year} className={year ? '' : 'on'} onClick={() => setPlan('month')}><span>Monthly</span><b data-raw="">€4.99</b><small>a month</small></button>
      </div>
      <div className="set-box">
        {ROWS.map(([k, ico, t, s]) => <div key={t} className="set-row"><span className="nav-ico rp-ico" style={{ '--k': k }}>{ico}</span><span className="set-text">{t}<small>{s}</small></span></div>)}
      </div>
      <button type="button" className="rp-go" disabled={!pay?.open || !!busy} onClick={() => go('checkout')}>{pay && !pay.open ? 'Opens Soon' : year ? 'Get Pro for €39.99 a Year' : 'Get Pro for €4.99 a Month'}</button>
      <p className="rp-note">VAT included. Cancel any time. Big files stay for 14 days after Pro ends.</p>
      <p className="rp-note">Pro works on the web, on Mac and on Windows, not in the iPhone app.</p>
      {pay?.had && <div className="set-box"><button type="button" className="set-row set-pick set-nav" onClick={() => go('portal')}><span className="set-text">Plan and Invoices</span><i className="set-chev">{I.right}</i></button></div>}
      {asFree}
    </div>
  )
}
