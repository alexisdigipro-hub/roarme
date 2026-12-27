/* Admin > Controls (Alex, 27 Dec 2026: "more settings for the things I could have control of"): who comes in, which features are
   on and for whom, the limits and a line to everyone. Kept in the row 'conf' of roar_app_look by roar_admin_conf; every device
   reads it through appConf.js, and the database keeps sign-ups, calls and the size of a group by itself. */
import { useEffect, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, haptic, supabase } from './lib.js'
import { Lens } from './ui.jsx'
import { FEATS, FREE_MB, GROUP_MAX, featAt, heardConf, loadAppConf, useAppConf } from './appConf.js'
import { tryNotice } from './noticeBar.jsx'
import { setStick } from './roary.jsx'
import { Fold, Main, SwitchRow } from './adminBits.jsx'

// roar_welcome's own words (admin-more.sql), shown until others are written
const WELCOME = 'Welcome to RoarMe! 🦁\n\nThis is your chat with the RoarMe team. If you want to suggest something, ask a question, or tell us what you liked and what got in your way, write to us here: it is the most direct way, and we answer.'
// for everyone only once the Privacy Policy and the Terms say where the words go (docs/HISTORY.md, 26 Dec 2026)
const NOT_ALL = { voice: 1, words: 1 }

const Step = ({ value, say, min, max, by, set, name, busy }) => (
  <span className="adn-step">
    <button type="button" disabled={busy || value <= min} aria-label={`Less, ${name}`} title="Less" onClick={() => { haptic(6); set(Math.max(min, value - by)) }}>−</button>
    <span data-raw="">{say(value)}</span>
    <button type="button" disabled={busy || value >= max} aria-label={`More, ${name}`} title="More" onClick={() => { haptic(6); set(Math.min(max, value + by)) }}>+</button>
  </span>
)

export function AdminControls({ toast }) {
  const conf = useAppConf()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [welcome, setWelcome] = useState(null) // null: as it is kept
  const [line, setLine] = useState(null)
  const [stick, setStickNow] = useState('')
  useEffect(() => {
    loadAppConf(true).catch(() => {})
    supabase.from('roar_app_look').select('path').eq('key', 'roary').maybeSingle().then(({ data }) => setStickNow(data?.path === 'chrome' ? 'chrome' : 'puffy'))
  }, [])
  const save = async (patch, said) => {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('roar_admin_conf', { patch })
    setBusy(false)
    if (error) { setErr(errText(error)); return false }
    heardConf({ conf: data }); if (said) toast(said)
    return true
  }
  const signups = async (on) => { if (on || (await sure('Close new sign-ups? Nobody new can make an account until you open them again. Everyone who has RoarMe goes on as before.', 'Close'))) save({ signup: on ? null : false }) }
  const feat = async (k, name, v) => { if (v === featAt(k, conf)) return; if (v === 2 || featAt(k, conf) < 2 || (await sure(`Turn ${name} off for everyone else? It leaves their RoarMe the next time it looks here.`, 'Turn Off'))) save({ feat: { [k]: v } }) }
  const send = async () => {
    const text = (line ?? '').trim()
    if (!text || !(await sure('Send this line to everyone? It shows on top of RoarMe until each one closes it.', 'Send'))) return
    if (await save({ notice: { id: crypto.randomUUID().slice(0, 8), text } }, 'Sent to everyone.')) setLine(null)
  }
  const wNow = welcome ?? conf.welcome ?? WELCOME, nNow = line ?? conf.notice?.text ?? ''
  const pickStick = async (k) => { const was = stick; setStickNow(k); const { error } = await setStick(k); if (error) { setStickNow(was); setErr(errText(error)) } }

  return (
    <div className="adm-list">
      {err && <p className="adm-err">{err}</p>}
      <p className="adq-h">Who comes in</p>
      <div className="adq-box">
        <SwitchRow on={conf.signup !== false} set={signups} disabled={busy} t="New Sign-ups" s="Off: nobody new, the rest go on as before" />
        <Fold head={<Main t="Welcome Message" s="What @roarme writes to each new person" />}>
          <textarea className="adn-ta" value={wNow} maxLength={2000} aria-label="Welcome Message" onChange={(e) => setWelcome(e.target.value)} />
          <div className="adq-acts">
            {(conf.welcome || welcome != null) && <button type="button" className="adq-btn" disabled={busy} onClick={async () => { if (!conf.welcome || (await save({ welcome: null }, 'Back to the first one.'))) setWelcome(null) }}>First One</button>}
            <button type="button" className="adq-btn go" disabled={busy || !wNow.trim() || wNow === (conf.welcome ?? WELCOME)} onClick={async () => { if (await save({ welcome: wNow.trim() }, 'Saved.')) setWelcome(null) }}>Save</button>
          </div>
        </Fold>
        <Fold head={<Main t="Notice to Everyone" s={conf.notice ? 'One is on now' : 'A line on top of RoarMe, until they close it'} />}>
          <textarea className="adn-ta" value={nNow} maxLength={300} placeholder="Write the line" aria-label="Notice to Everyone" onChange={(e) => setLine(e.target.value)} />
          <div className="adq-acts">
            <button type="button" className="adq-btn" disabled={!nNow.trim()} onClick={() => tryNotice(nNow.trim())}>See It First</button>
            {conf.notice && (line == null || line === conf.notice.text)
              ? <button type="button" className="adq-btn red" disabled={busy} onClick={async () => { if (await save({ notice: null }, 'Taken down.')) setLine(null) }}>Take Down</button>
              : <button type="button" className="adq-btn go" disabled={busy || !nNow.trim()} onClick={send}>Send</button>}
          </div>
        </Fold>
      </div>

      <p className="adq-h">Features</p>
      <div className="adq-box">
        {FEATS.map(([k, name]) => (
          <div key={k} className="adq-it adq-row"><Main t={name} />
            <Lens className={`seg adn-mini-seg${NOT_ALL[k] ? ' two' : ''}`} dep={featAt(k, conf)}>
              {['Off', 'Me', 'All'].slice(0, NOT_ALL[k] ? 2 : 3).map((l, v) => <button key={l} type="button" disabled={busy} className={featAt(k, conf) === v ? 'on' : ''} aria-pressed={featAt(k, conf) === v} onClick={() => feat(k, name, v)}>{l}</button>)}
            </Lens>
          </div>
        ))}
      </div>
      <p className="adq-cap">Me: only you have it, to try it before the others. Voice to Text and Translation open to all after the Privacy Policy says where the words go.</p>

      <p className="adq-h">Limits</p>
      <div className="adq-box">
        <div className="adq-it adq-row"><Main t="People in a Group" /><Step name="People in a Group" value={conf.group || GROUP_MAX} say={(n) => n} min={50} max={1000} by={50} busy={busy} set={(n) => save({ group: n })} /></div>
        <div className="adq-it adq-row"><Main t="File in a Chat, Free" /><Step name="File in a Chat, Free" value={conf.free || FREE_MB} say={(n) => `${n} MB`} min={50} max={500} by={50} busy={busy} set={(n) => save({ free: n })} /></div>
      </div>

      <p className="adq-h">The app</p>
      <div className="adq-box">
        <div className="adq-it adq-row"><Main t="Roary’s Dynamite" />
          <Lens className="seg adn-mini-seg two" dep={stick}>{[['puffy', 'Puffy'], ['chrome', 'Chrome']].map(([k, l]) => <button key={k} type="button" className={stick === k ? 'on' : ''} aria-pressed={stick === k} onClick={() => pickStick(k)}>{l}</button>)}</Lens>
        </div>
        <SwitchRow on={!!conf.update} set={(on) => save({ update: on || null })} disabled={busy} t="Ask for an Update" s="Old Mac and Windows versions see the Download card every time" />
      </div>
    </div>
  )
}
