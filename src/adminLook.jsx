/* Admin > New People's Look (Alex, 27 Dec 2026: "with one button, the way I have made my chat, with its colours and icons,
   to be how it starts for whoever opens it"). Two small pictures side by side, what new people see and one's own RoarMe now; the
   button makes the second the first. It holds from that moment for accounts made after it (startLook.js), so nobody who has
   RoarMe sees a change. What goes with it is chosen by parts; a part that is off stays as new people have it. */
import { useMemo, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, supabase } from './lib.js'
import { Lens } from './ui.jsx'
import { DEFAULTS, FONTS, HALO_ACCENTS, SOUNDS, TEXT_SIZES, customAccent, loadFont, usePrefs } from './prefs.js'
import { PACKS, RxPic } from './rx.jsx'
import { WALL_BUCKET, ownColor, ownPhoto, photoValue, useWalls, wallUrl } from './walls.js'
import { appData } from './startLook.js'
import { heardConf, useAppConf } from './appConf.js'
import { HALO_MORE } from './extras.jsx'
import { MSG_NEW } from './sounds.js'
import { Main, SwitchRow, day } from './adminBits.jsx'

// the parts, and which of the settings each one takes along
const PARTS = [
  ['col', 'Colours', ['accent', 'accentHex', 'accentOpacity', 'myBubble', 'theirBubble', 'chatTheme', 'toy', 'radius', 'bubbleR', 'bwWas', 'bwBack']],
  ['wall', 'Wallpaper', ['background', 'wallStrength', 'appBackground', 'appWallStrength']],
  ['mode', 'Day or Night', ['mode']],
  ['font', 'Letters', ['font', 'textSize', 'uiText', 'density', 'compact']],
  ['moji', 'RoarMoji and Reactions', ['rxPack', 'rxSix', 'quick']],
  ['snd', 'Sounds', ['sound', 'soundKind', 'sentSound', 'urgentSound', 'ringSound']],
  ['list', 'Chat List and Folders', ['folderTabs', 'listPreview', 'listShape', 'listPanel', 'listPanelOp', 'listPanelFill', 'listPanelGrain', 'footWords', 'contactShape', 'callsTab', 'folderTags', 'folderAlone']],
]
const KEEP = 'roarme-admin-parts' // which parts go along, as last left on this account
const readParts = () => { try { return JSON.parse(localStorage.getItem(KEEP) || 'null') || {} } catch { return {} } }
const whole = (p) => ({ ...DEFAULTS, ...p })

const accentOf = (p) => HALO_ACCENTS.find(([k]) => k === p.accent) || customAccent(p) || ['', 'Orange', '#F47318', '#fa8e3e', ['#ff9a3c', '#f47318'], '#ffffff']
const dark = (p) => p.mode === 'dark' || (p.mode === 'auto' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches)
const wallName = (p, walls) => (ownColor(p.background) ? 'A colour' : ownPhoto(p.background) ? 'Your own photo' : p.background === 'soft' ? 'Plain' : [...walls, ...HALO_MORE].find((w) => w.key === p.background)?.name || 'Plain')
const soundName = (k) => [...SOUNDS, ...MSG_NEW].find(([x]) => x === k)?.[1] || k
function told(id, p, walls) {
  if (id === 'col') return `${accentOf(p)[1]}, corners ${p.bubbleR}${p.toy ? ', Claws' : ''}`
  if (id === 'wall') return `${wallName(p, walls)}${p.background === 'soft' ? '' : `, ${ownPhoto(p.background) ? Math.round(ownPhoto(p.background).opacity * 100) : p.wallStrength}%`}`
  if (id === 'mode') return { light: 'Day', dark: 'Night', auto: 'As the device' }[p.mode] || 'Day'
  if (id === 'font') return `${FONTS.find(([k]) => k === p.font)?.[1] || 'System'}, ${TEXT_SIZES[p.textSize] || 13.5} px`
  if (id === 'moji') return PACKS.find(([k]) => k === p.rxPack)?.[1] || 'Puffy'
  if (id === 'snd') return p.sound ? soundName(p.soundKind) : 'Off'
  return `Folders at the ${p.folderTabs === 'top' ? 'top' : 'bottom'}${p.footWords ? '' : ', icons without words'}`
}

/* a wallpaper drawn by the stylesheets is asked from them, for Day or for Night, by the page wearing that mode for the length of
   one look at it: nothing is painted in between */
const drawn = {}
function builtIn(bg, night) {
  const id = `${bg}|${night}`
  if (drawn[id]) return drawn[id]
  const r = document.documentElement, was = r.dataset.mode
  const el = document.createElement('i'), calmly = document.createElement('style')
  calmly.textContent = '*{transition:none!important}'
  el.className = 'wall-tile'; el.dataset.bg = bg; el.style.cssText = 'position:fixed;visibility:hidden;width:200px;height:400px'
  document.head.append(calmly); document.body.append(el)
  r.dataset.mode = night ? 'dark' : 'light'
  const s = getComputedStyle(el)
  const got = { backgroundColor: s.backgroundColor, backgroundImage: s.backgroundImage, backgroundSize: s.backgroundSize, backgroundPosition: s.backgroundPosition }
  r.dataset.mode = was
  void r.offsetWidth
  el.remove(); calmly.remove()
  return (drawn[id] = got)
}
function paper(p, walls) {
  const v = p.background, photo = ownPhoto(v), row = walls.find((w) => w.key === v), night = dark(p)
  if (v === 'soft') return { style: {}, veil: 0 }
  const cover = (url) => ({ backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' })
  if (photo) return { style: cover(photo.url), veil: 1 - photo.opacity }
  const style = ownColor(v) ? { background: ownColor(v) } : row?.path ? cover(wallUrl(row.path)) : builtIn(v, night)
  return { style, veil: 1 - Math.min(100, Math.max(10, Number(p.wallStrength) || 100)) / 100 }
}

const NAMES = ['Anna', 'Nikos', 'Family', 'Sofia', 'Team', 'Leo']
const TINTS = [['#8fa2f7', '#4a49ad'], ['#63cf91', '#2a8a57'], ['#f3d27a', '#b8811a'], ['#f48fa6', '#5a8cf5'], ['#ff9f55', '#f07a8c'], ['#4fd3ee', '#0e86c0']]
const Dot = ({ i }) => <i className="adn-dot" style={{ background: `linear-gradient(160deg, ${TINTS[i][0]}, ${TINTS[i][1]})` }} />
/* RoarMe, small: its page and wallpaper, the list or a chat, in the colours, letters and corners of a look */
function Mini({ p, chat, walls }) {
  const [, , day1, night1, [a, b], ink] = accentOf(p), night = dark(p), c = night ? night1 : day1
  const { style, veil } = useMemo(() => paper(p, walls), [p, walls])
  const face = FONTS.find(([k]) => k === p.font)
  if (face && p.font !== 'system') loadFont(p.font)
  const mine = { background: `linear-gradient(170deg, ${a}, ${b})`, color: ink, borderRadius: `${(Number(p.bubbleR) || 13) / 8}em` }
  const other = { ...(p.theirBubble ? { background: p.theirBubble } : {}), borderRadius: mine.borderRadius }
  const folders = <span className="adn-m-seg"><i className="on" style={{ background: `linear-gradient(170deg, ${a}, ${b})` }} /><i /><i /></span>
  return (
    <div className={`adn-mini${night ? ' night' : ''}`} aria-hidden="true" data-raw="">
      <i className="adn-m-wall" style={style} /><i className="adn-m-veil" style={{ opacity: veil }} />
      <div className="adn-m-in" style={{ fontFamily: face?.[2] }}>
        {chat ? <>
          <span className="adn-m-head"><Dot i={0} /><b>Anna</b></span>
          <span className="adn-m-chat">
            <span style={other}>Good morning!</span>
            <span className="mine" style={mine}>Coffee at ten?</span>
            <span style={other}>Yes, same place</span>
            <span className="mine" style={mine}>See you there<em><RxPic e={p.quick} pack={p.rxPack} /></em></span>
            <span style={other}>On my way</span>
          </span>
          <span className="adn-m-write"><i /><i className="go" style={{ background: `linear-gradient(170deg, ${a}, ${b})` }} /></span>
        </> : <>
          <span className="adn-m-head"><b className="big">Chats</b></span>
          {p.folderTabs === 'top' && folders}
          <span className="adn-m-list">{NAMES.map((n, i) => <span key={n}><Dot i={i} /><span><b>{n}</b>{p.listPreview && <u />}</span>{i < 2 && <i className="adn-m-new" style={{ background: c }} />}</span>)}</span>
          {p.folderTabs !== 'top' && folders}
          <span className="adn-m-foot"><i /><i className="on" style={{ background: c }} /><i /><i /></span>
        </>}
      </div>
    </div>
  )
}

export function AdminLook() {
  const p = usePrefs()
  useAppConf()
  const walls = useWalls(true)
  const list = appData().start || []
  const now = useMemo(() => whole(list[0]?.prefs), [list])
  const [chat, setChat] = useState(false)
  const [parts, setParts] = useState(readParts)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const goes = (k) => parts[k] !== false
  const flip = (k, on) => { const next = { ...parts, [k]: on }; setParts(next); try { localStorage.setItem(KEEP, JSON.stringify(next)) } catch { /* private window */ } }
  // what the button would make: my own for the parts that go, what new people have for the rest
  const mine = useMemo(() => {
    const o = { ...now }
    for (const [k, , keys] of PARTS) if (parts[k] !== false) for (const x of keys) o[x] = p[x]
    return o
  }, [p, now, parts])
  const only = (o) => Object.fromEntries(PARTS.flatMap(([, , keys]) => keys).filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))

  const start = async (prefs, back) => {
    if (!(await sure(back ? 'Start RoarMe with this look again? Only people who are new from now on will see it.' : 'Start RoarMe like this? Everyone who opens RoarMe for the first time will see it so. Nobody who already has it sees a change. You can go back any time.', 'Start'))) return
    setBusy(true); setErr('')
    try {
      const send = { ...prefs }, photo = ownPhoto(send.background)
      // a photo of one's own is copied beside the wallpapers, so it stays when its owner changes theirs
      if (photo && !photo.url.includes(`/${WALL_BUCKET}/`)) {
        const got = await fetch(photo.url)
        if (!got.ok) throw new Error('Your wallpaper photo could not be read. Try again.')
        const pic = await got.blob(), path = `start/${Date.now()}.${(pic.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`
        const { error } = await supabase.storage.from(WALL_BUCKET).upload(path, pic, { contentType: pic.type || 'image/jpeg', cacheControl: '31536000' })
        if (error) throw error
        send.background = photoValue(wallUrl(path), photo.opacity)
      }
      const { data, error } = await supabase.rpc('roar_admin_start', { p: send })
      if (error) throw error
      heardConf({ start: data }); setDone(!back)
    } catch (e) { setErr(errText(e)) }
    setBusy(false)
  }
  const same = JSON.stringify(only(now)) === JSON.stringify(only(mine))
  const words = (x) => { const w = whole(x); return `${told('col', w, walls)} · ${told('wall', w, walls)} · ${told('mode', w, walls)}` }
  // the ones before, and under them the look RoarMe was born with
  const before = [...list.slice(1), ...(list.length ? [{ at: '', prefs: {} }] : [])]

  return (
    <div className="adm-list">
      <div className="adn-mid"><Lens className="seg adn-mini-seg" dep={chat ? 'c' : 'l'}>
        <button type="button" className={chat ? '' : 'on'} aria-pressed={!chat} onClick={() => setChat(false)}>Chats</button>
        <button type="button" className={chat ? 'on' : ''} aria-pressed={chat} onClick={() => setChat(true)}>A Chat</button>
      </Lens></div>
      <div className="adq-box adn-two">
        <figure><Mini p={now} chat={chat} walls={walls} /><figcaption>New people see<small>{list[0] ? `Since ${day(list[0].at)}` : 'As RoarMe was born'}</small></figcaption></figure>
        <figure><Mini p={mine} chat={chat} walls={walls} /><figcaption>Yours<small>As yours is now</small></figcaption></figure>
      </div>
      {err && <p className="adm-err">{err}</p>}
      {done && same ? (
        <div className="adq-box adn-ok">
          <p>From now on RoarMe starts like yours. Whoever already has it keeps their own look.</p>
          <button type="button" className="adq-btn" disabled={busy} onClick={() => start(list[1]?.prefs || {}, true)}>Go Back to the One Before</button>
        </div>
      ) : <button type="button" className="adq-btn go adn-wide" disabled={busy || same} onClick={() => start(only(mine))}>{busy ? 'Saving…' : same ? 'RoarMe Starts Like Yours' : 'Start RoarMe Like Mine'}</button>}
      <p className="adq-h">What goes with it</p>
      <div className="adq-box">{PARTS.map(([k, t]) => <SwitchRow key={k} on={goes(k)} set={(on) => flip(k, on)} t={t} s={goes(k) ? told(k, p, walls) : 'Stays as new people have it'} />)}</div>
      {before.length > 0 && <>
        <p className="adq-h">Earlier</p>
        <div className="adq-box">
          {before.map((x, i) => <div key={x.at || i} className="adq-it adq-row"><Main t={x.at ? day(x.at) : 'As RoarMe was born'} s={words(x.prefs)} /><button type="button" className="adq-btn slim" disabled={busy} onClick={() => start(x.prefs, true)}>Use Again</button></div>)}
        </div>
      </>}
      <p className="adq-cap">Only for people who are new. The app’s icon on a phone’s Home Screen changes with a new version, not from here.</p>
    </div>
  )
}
