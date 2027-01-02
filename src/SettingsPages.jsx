import { AppIcons, canIcon, useAppIcon } from './appIcon.jsx'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { dropPics, errText, foldHas, nameOf, statusOf, supabase } from './lib.js'
import { Avatar, FOOT_I, I, Lens, Modal, Slide, NAME_COLORS, Wordmark, colorOf, revealFrom, svg } from './ui.jsx'
import { PRESENCE, PresenceDot, StatusSheet } from './status.jsx'
import { proShown, useMePro } from './mePro.js'
import { PRO_A } from './chatCommon.jsx'
import { roomForAccount, accounts, addAccount, signOutHere, switchAccount } from './accounts.js'
import { RINGS, SENT, URGENT } from './sounds.js'
import { QrScan } from './qrLogin.jsx'
import { RxPic, RxSet } from './rx.jsx'
import { HALO_ACCENTS, startPrefs, folderTint, FONTS, REACTIONS, SOUNDS, rxSix, TEXT_SIZES, applyMode, chime, inThemeLab, setPrefs, usePrefs } from './prefs.js'
import { WallTiles } from './extras.jsx'
import { ColorPick } from './themeEditor.jsx'
import { TOYS } from './toys.js'
import { useWalls, wallLook } from './walls.js'
import { featOn } from './appConf.js'
import { legalTitle } from './legalTitle.js'
import { part } from './part.js'
import { callIsOn } from './onCall.js'
import { checkCode, clearLock, getLock, lockNow, setLockAfter, setLockCode, bioAvailable, bioName, bioOn, bioOff } from './lock.jsx'
import { createPortal } from 'react-dom'
import { LANGS as UI_LANGS, lang, langName, locale, tr } from './i18n.js'
import { Admin, adminTitle } from './admin.jsx'
import { phoneBookOn, removeUploaded, setSync, syncFromPhone, syncState } from './book.jsx'
import { ProjectsPage } from './hub.jsx'
import { MAIL_I, MailWord, mailHere } from './mailCore.jsx'
import { MyTransfers } from './transfer.jsx'
import { useNameMarks } from './fancy.jsx'
import { PhoneField, showPhone, smsErr, toE164, usePhoneAuth } from './phone.jsx'
import { badgeSupported, inApp, isIOS, isStandalone, onPhone, pushIsOn, pushOff, pushOn, pushSupported, pushTest, syncPushSound } from './push.js'
import { InstallGuide, appVersion, fetchLatest, startDownload, thisComputer, useAppUpdate } from './update.jsx'
import { FULL } from './fullIcons.jsx'
import { MAIL_APP } from './mailOnly.js'

const LegalDoc = part(() => import('./legal.jsx').then((m) => ({ default: m.LegalDoc })))
const WhatsNewPage = part(() => import('./whatsnew.jsx').then((m) => ({ default: m.WhatsNewPage })))
const MailPage = part(() => import('./mail.jsx').then((m) => ({ default: m.MailPage })))
const MeProPage = part(() => import('./meProPage.jsx').then((m) => ({ default: m.MeProPage })))
const MailPromo = part(() => import('./mail.jsx').then((m) => ({ default: m.MailPromo })))

/* Settings as in Telegram (Alex, 16 Oct): a list on the left, the chosen page on the right.
   Anything that needs the database is shown switched off with "Coming soon".
   Tidied on 19 Oct (Alex: "more beautiful, better organised"): the pages in groups, a Chats page for how
   messages are typed and read, every page opening with its icon and one line on what it holds. */

// id, title, colour, icon, the line under the icon at the top of the page, the group in the list
export const PAGES = [
  ['general', 'General', '#8e8e93', svg(FULL.gear, 16), 'The app, what is turned on, the language and the shortcuts.', 1],
  ['calls', 'Calls', '#34c759', svg(FULL.handset, 16), '', 1],
  ['account', 'Account', '#0a84ff', svg(FULL.account, 16), '', 4],
  ['wallpaper', 'Wallpaper', '#40c8e0', svg(FULL.image, 16), '', 1],
  ['chats', 'Chats', '#5e5ce6', svg(FULL.chat, 16), 'Typing and reading, folders, auto-reply, data and storage.', 2],
  ['appearance', 'Appearance', '#40c8e0', svg(FULL.brush, 16), 'Theme, colours, text and wallpaper.', 1],
  ['notify', 'Notifications and Sounds', '#ff453a', svg(FULL.bell, 16), 'What reaches you, and how it sounds.', 1],
  ['language', 'Language', '#bf5af2', svg(FULL.globe, 16), 'The language of RoarMe and of translations.', 1],
  ['transfer', 'RoarTransfer', '#ff6b57', I.transfer, 'Everything you sent with RoarTransfer: where it went, how long it stays, who opened and downloaded it.', 3],
  ['folders', 'Chat Folders', '#a78bfa', I.folder, 'Create folders for different groups of chats and quickly switch between them.', 2],
  ['autoreply', 'Auto-Reply', '#64d2ff', svg(FULL.autoReply, 16), 'An answer that goes out by itself while you are busy.', 2],
  ['data', 'Data and Storage', '#30d158', svg(FULL.data, 16), 'How photos are sent and what loads by itself.', 2],
  ['privacy', 'Privacy and Security', '#0a84ff', svg(FULL.shieldTick, 16), 'Who sees what, your devices, and how your account stays safe.', 4],
  ['contacts', 'Contacts', '#34c759', svg(FULL.person, 16), 'Your iPhone\'s contacts kept in your Roar Account, and RoarMe\'s saved to your iPhone.', 4],
  ['sessions', 'Devices', '#ff9f0a', svg(FULL.laptop, 16), 'Every device signed in to your account.', 4],
]
// the menu, in the order of the iPhone's own Settings, with what belongs together behind one door (Alex, 27 Dec 2026: "the
// iPhone has many menus, gather them a little", version 3 of https://claude.ai/artifact/LpGzfhSJzk54CHKUFvKMNr)
// the RoarMail app keeps the doors that have to do with mail (mailOnly.js)
const MENU = MAIL_APP ? [['account'], ['mail', 'appearance', 'notify'], ['privacy', 'general']] : [['status', 'account', 'pro'], ['general', 'appearance', 'notify'], ['privacy', 'chats', 'calls', 'data'], ['projects', 'mail', 'tasks'], ['roarme'], ['inbox', 'admin']]
// the doors that stand inside another page, at its top
const KIDS = MAIL_APP ? { account: ['sessions'], general: ['language'], appearance: ['wallpaper'] } : { account: ['sessions'], general: ['language', 'news'], appearance: ['wallpaper'], privacy: ['contacts'], chats: ['folders', 'autoreply'], data: ['media'] }
// the page a page is reached from, for Back, for the way it slides and for the door lit in the menu
const PARENT = { keys: 'general', ...Object.fromEntries(Object.entries(KIDS).flatMap(([up, ids]) => ids.map((id) => [id, up]))) }
const parentOf = (id) => (id?.startsWith('folder:') ? 'folders' : id?.startsWith('admin:') ? 'admin' : PARENT[id] || '')
const topOf = (id) => (parentOf(id) ? topOf(parentOf(id)) : id)
// not a door in the menu: RoarTransfer's list is in AllMedia > Transfers
const TUCKED = ['transfer']
export const pageTitle = (id) => (id === 'folder:new' ? 'New Folder' : id?.startsWith('folder:') ? 'Edit Folder' : id === 'profile' ? 'My Profile' : id === 'keys' ? 'Keyboard Shortcuts' : id?.startsWith('admin') ? adminTitle(id) : id === 'features' ? 'Calls' : id === 'news' ? "What's New" : id === 'pro' ? 'RoarMe Pro' : id === 'hub' || id === 'projects' ? 'PROjects' : id === 'mail' ? 'RoarMail' : id === 'tasks' ? 'Tasks' : PAGES.find(([k]) => k === id)?.[1] || 'Settings')

/* Search in Settings (Alex, 8 Dec 2026: "a search in Settings"): every setting by name, with the page it lives on and a
   few words people may type for it. A tap opens the page and lights the row. A new setting gets a line here. */
const FIND = [
  ['profile', 'My Profile', 'name username bio photo picture birthday'],
  ['notify', 'Message Preview', 'notification'], ['notify', 'Notifications With the App Closed', 'push notification'],
  ['notify', 'Sound When a Message Arrives', 'sound notification'], ['notify', 'Message Sound', 'tone sound'],
  ['notify', 'Mentions and Urgent', 'sound mention'], ['notify', 'Sound When Sending', 'send sound'],
  ['notify', 'Ringtone', 'call ring sound'], ['notify', 'Unread Count on the App Icon', 'badge number icon'],
  ['privacy', 'Last Seen and Online', 'privacy online'], ['privacy', 'Profile Photo', 'privacy picture'],
  ['privacy', 'Who Can Add Me to Groups', 'privacy groups'], ['privacy', 'Who Can Call Me', 'privacy calls'],
  ['privacy', 'Share Battery', 'battery'], ['account', 'Phone Number', 'phone sms'],
  ['privacy', 'Let People Find Me', 'find contacts'], ['account', 'Two-Step Verification', '2fa authenticator security'],
  ['privacy', 'Passcode Lock', 'lock pin code face id touch id security'], ['privacy', 'Blocked users', 'block'],
  ['account', 'Change Password', 'password security'], ['account', 'Delete My Account', 'delete account'],
  ['general', 'Legal', 'terms privacy policy'],
  ['contacts', 'Sync Contacts From Phone', 'contacts address book iphone sync upload'], ['contacts', 'Save to iPhone Contacts', 'contacts iphone save ask always never'], ['contacts', 'Remove Uploaded Contacts', 'contacts delete remove'],
  ['sessions', 'Active devices', 'devices sessions sign out computer qr'], ['sessions', 'Sign out old devices by itself', 'devices'],
  ['data', 'Compress Photos', 'photo quality'], ['data', 'Send Large Photos', 'photo quality hd'],
  ['data', 'Automatic media download', 'download auto'], ['data', 'Auto-play media', 'video gif play'],
  ['calls', 'Use Less Data for Calls', 'data calls'], ['notify', 'Pause Music While Recording', 'music voice record'], ['data', 'Storage Usage', 'space room'], ['data', 'Clear Cache', 'storage space cache'],
  ['chats', 'Show Saved Messages', 'saved bookmark'], ['chats', 'Formatting Bar', 'bold italic format'],
  ['chats', 'Check Spelling While Typing', 'spell'], ['chats', 'Reactions', 'reaction emoji pack puffy chrome'], ['chats', 'Your six', 'reaction emoji row'], ['chats', 'Quick reaction', 'reaction heart emoji'],
  ['chats', 'Large Emoji', 'emoji'], ['chats', 'Faces Next to Messages in Groups', 'avatar group'],
  ['chats', 'Show Last Message', 'preview list'], ['chats', 'Preview Chats', 'preview'], ['chats', 'Typing', 'enter send keyboard'],
  ['folders', 'Chat Folders', 'folder tabs'], ['folders', 'Each Chat in One Folder', 'folder'], ['folders', 'Show Folder Tags', 'folder tags'],
  ['appearance', 'Day and Night', 'dark light mode theme'], ['appearance', 'Colour', 'accent color theme'],
  ['appearance', 'Message Text Size', 'font size letters'], ['appearance', 'Compact Messages', 'compact'], ['appearance', 'Menu Labels', 'words text icons bar menu'], ['appearance', 'One-Hand Mode', 'one hand thumb right left reach bottom'],
  ['appearance', 'Message Corners', 'bubble round square'], ['wallpaper', 'Wallpaper', 'background'], ['appearance', 'Toys', 'b&w black and white claws theme'],
  ['appearance', 'Name Colour', 'color name'], ['appearance', 'App Text Size', 'zoom font size'],
  ['appearance', 'Font', 'typeface letters'], ['appearance', 'Spacing', 'density'], ['appearance', 'Contacts', 'contacts shape'],
  ['general', 'Power Saving Mode', 'battery animation motion'], ['general', 'Reset Appearance', 'reset default'], ...(canIcon() ? [['appearance', 'App Icon', 'icon home screen dock']] : []),
  ['privacy', 'Blur Media', 'photo video gif hide blur screen'],
  ['autoreply', 'Auto-Reply', 'away reply vacation'],
  ['language', 'Language', 'greek english russian german'],
  ['calls', 'Calls Tab', 'calls'], ['calls', 'Call devices', 'microphone camera speaker'],
  ['general', 'Keyboard Shortcuts', 'keys shortcuts'], ['general', 'Open When the Computer Starts', 'startup'],
  ['general', 'Keep Running When Closed', 'background'], ['general', 'Reset All Settings', 'reset default'],
  ['projects', 'PROjects', 'projects production hub'], ['news', "What's New", 'updates news version'],
]
// in the RoarMail app the search knows only what stands there
const MAIL_PAGES = ['account', 'mail', 'appearance', 'notify', 'privacy', 'general', 'sessions', 'language', 'wallpaper']
const MAIL_FIND = ['Font', 'Spacing', 'App Text Size', 'Day and Night', 'Colour', 'Menu Labels', 'One-Hand Mode', 'Wallpaper', 'Notifications With the App Closed', 'Unread Count on the App Icon', 'Passcode Lock', 'Two-Step Verification', 'Change Password', 'Delete My Account', 'Legal', 'Active devices', 'Language', 'Power Saving Mode', 'Reset Appearance']
const inMenu = (id, label) => !MAIL_APP || (MAIL_PAGES.includes(id) && (!label || MAIL_FIND.includes(label)))
const pageIco = (id) => PAGES.find(([k]) => k === id)
// lights the row a search led to, once its page is drawn
const lightRow = (label) => {
  let n = 0
  const look = () => {
    const want = [label, tr(label)].map((x) => x.toLowerCase())
    const el = [...document.querySelectorAll('.set-body .set-row, .set-body .set-sec > h4, .set-body label, .set-body .apx-cap')]
      .find((e) => want.some((w) => (e.textContent || '').trim().toLowerCase().startsWith(w)))
    if (!el) { if (++n < 12) setTimeout(look, 120); return }
    const row = el.matches('h4') ? el.parentElement : el
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    row.classList.remove('set-hit'); void row.offsetWidth; row.classList.add('set-hit')
    setTimeout(() => row.classList.remove('set-hit'), 2200)
  }
  setTimeout(look, 260)
}
function SetSearch({ q, onPick }) {
  const hits = useMemo(() => {
    const t = q.trim()
    if (!t) return []
    return FIND.filter(([id, l]) => inMenu(id, l)).filter(([, l, k]) => foldHas(l, t) || foldHas(tr(l), t) || foldHas(k, t))
      .concat(PAGES.filter(([id, l]) => inMenu(id) && !TUCKED.includes(id) && (foldHas(l, t) || foldHas(tr(l), t)) && !FIND.some(([p2, l2]) => p2 === id && l2 === l)).map(([id, l]) => [id, l, '', true]))
      .slice(0, 30)
  }, [q])
  if (!q.trim()) return null
  return (
    <div className="set-box set-found">
      {hits.length ? hits.map(([id, l, , whole]) => {
        const pg = pageIco(id)
        return (
          <button key={id + l} type="button" className="set-row set-pick set-nav" onClick={() => onPick(id, whole ? '' : l)}>
            <span className="nav-ico" style={{ '--c': pg?.[2] || '#8e8e93' }}>{pg?.[3] || (id === 'projects' ? FOOT_I.pro : I.search)}</span>
            <span className="set-text">{l}{!whole && <small>{pageTitle(id)}</small>}</span><i className="set-chev">{I.right}</i>
          </button>
        )
      }) : <p className="set-none">No settings found</p>}
    </div>
  )
}

// the top of a page: its icon in its colour and what it holds
// a settings page opens with its title alone (Alex, 12 Nov): the large sign and the line under it are gone
const Hero = () => null


// plain colours offered on a computer besides the theme's own (hidden on a phone, end of styles.css)
const MORE_COLOURS = ['#e53935', '#d81b60', '#ff4f8b', '#8e24aa', '#5e35b1', '#3949ab', '#1e88e5', '#039be5', '#00acc1', '#00897b', '#43a047', '#7cb342', '#c0ca33', '#fdd835', '#ffb300', '#fb8c00', '#f4511e', '#6d4c41', '#757575', '#546e7a', '#ef9a9a', '#f48fb1', '#ce93d8', '#9fa8da', '#90caf9', '#80deea', '#a5d6a7', '#e6ee9c', '#ffe082', '#ffab91']

const Switch = ({ on, set, children, hint }) => (
  <label className="set-row">
    <span className="set-text">{children}{hint && <small>{hint}</small>}</span>
    <span className="switch"><input type="checkbox" checked={!!on} onChange={(e) => set(e.target.checked)} /><span /></span>
  </label>
)
const Soon = ({ children, hint = 'Coming soon', arrow }) => (
  <div className="set-row is-off"><span className="set-text">{children}<small>{hint}</small></span>{arrow ? <i className="set-chev">{I.right}</i> : <span className="switch"><input type="checkbox" disabled /><span /></span>}</div>
)
const Check = ({ on, onClick, children }) => (
  <button type="button" className="set-row set-pick" onClick={onClick}><span className="set-text">{children}</span>{on && <i className="set-tick">{I.check}</i>}</button>
)
const Nav = ({ onClick, children, value }) => (
  <button type="button" className="set-row set-pick" onClick={onClick}><span className="set-text">{children}</span>{value && <small className="set-val">{value}</small>}<i className="set-chev">{I.right}</i></button>
)
// the gold word on the Tasks door, beside PROJECTS and ROARMAIL
const TasksWord = () => <span className="tab-gold"><b>TASKS</b></span>
const Box = ({ title, note, children }) => (
  <section className="set-sec">
    {title && <h4>{title}</h4>}
    <div className="set-box">{children}</div>
    {note && <p className="set-note">{note}</p>}
  </section>
)

/* Call Settings: which microphone, camera and speakers a call uses */
function CallDevices({ p }) {
  const [list, setList] = useState(null)
  const [asked, setAsked] = useState(false)
  const load = async () => {
    try { setList(await navigator.mediaDevices.enumerateDevices()) } catch { setList([]) }
  }
  useEffect(() => { load() }, [])
  const ask = async () => {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }); s.getTracks().forEach((t) => t.stop()) } catch { /* said no */ }
    setAsked(true)
    load()
  }
  const of = (kind) => (list || []).filter((d) => d.kind === kind)
  const named = (list || []).some((d) => d.label)
  // a row like every other, the choice in small words and an arrow; the system's own list opens over it (Alex, 24 Nov:
  // the grey system boxes did not match)
  const pick = (kind, key, label) => {
    const devs = of(kind), n = devs.findIndex((d) => d.deviceId === p[key])
    const now = n < 0 ? "The device's own choice" : devs[n].label || `${label} ${n + 1}`
    return (
      <label className="set-row set-pick set-devpick">
        <span className="set-text">{label}<small>{now}</small></span>
        <i className="set-chev">{I.right}</i>
        <select value={p[key] || ''} onChange={(e) => setPrefs({ [key]: e.target.value })} aria-label={label}>
          <option value="">The device's own choice</option>
          {devs.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{d.label || `${label} ${i + 1}`}</option>)}
        </select>
      </label>
    )
  }
  return (
    <Box title="Call devices" note="What voice and video calls use on this device.">
      {!named && <button type="button" className="set-row set-pick" onClick={ask}><span className="set-text">Show My Devices<small>{asked ? 'Allow the microphone and camera to see their names' : 'RoarMe asks once for the microphone and camera'}</small></span><i className="set-chev">{I.right}</i></button>}
      {pick('audioinput', 'micId', 'Microphone')}
      {pick('videoinput', 'camId', 'Camera')}
      {'setSinkId' in HTMLMediaElement.prototype && pick('audiooutput', 'speakerId', 'Speakers')}
    </Box>
  )
}

/* the Mac/Windows app's own settings, when RoarMe runs inside it (desktop/preload.js) */
function useDesktop() {
  const api = typeof window !== 'undefined' ? window.roarDesktop : null
  const [s, setS] = useState({})
  useEffect(() => { if (api) api.getSettings().then(setS) }, [api])
  return { on: !!api, s, set: async (k, v) => { if (api) setS(await api.setSetting(k, v)) } }
}

const NEWS_I = svg(FULL.star, 16)
/* every door of Settings, for the menu and for the page it stands inside */
function useDoors({ me, setMe, at, onPage, onMedia, onRoarMe, onInbox, inboxCount = 0, onStatus }) {
  // the numbers beside a door: how many devices, how many folders of one's own (Alex, 30 Nov, the sample)
  const [devN, setDevN] = useState(null)
  useEffect(() => { supabase.rpc('roar_my_sessions').then(({ data }) => setDevN(data?.length || null)).catch(() => {}) }, [])
  const foldN = (() => { try { return (JSON.parse(localStorage.getItem('roarme-folders') || '[]') || []).length || null } catch { return null } })()
  const VAL = { sessions: devN, folders: foldN, language: langName() }
  const pres = PRESENCE.find(([k]) => k === (me.presence || 'online')) || PRESENCE[0]
  const nav = (id, ico, c, words, on, more, cls = '') => <button key={id} type="button" className={`set-row set-pick set-nav${cls}${at === id ? ' on' : ''}`} onClick={on || (() => onPage(id))}><span className={`nav-ico${c ? '' : ' set-proj-ico'}${id === 'pro' ? ' rp-nav' : ''}`} style={c ? { '--c': c } : undefined}>{ico}</span><span className="set-text">{words}</span>{more}<i className="set-chev">{I.right}</i></button>
  const lab = inThemeLab(me)
  const door = (id) => {
    switch (id) {
      case 'status': return setMe && <button key="status" type="button" className="set-row set-pick set-nav st-open" onClick={() => onStatus()}><span className="set-dotcol"><PresenceDot k={pres[0]} /></span><span className="set-text">{pres[1]}{statusOf(me) && <small>{statusOf(me)}</small>}</span><i className="set-chev">{I.right}</i></button>
      case 'media': return onMedia && nav(id, I.media, '#ff9f0a', 'AllMedia', onMedia)
      case 'inbox': return onInbox && nav(id, I.chats, '#d40000', <>Customer Service<small>Messages and feedback to RoarMe · you answer as RoarMe</small></>, onInbox, inboxCount > 0 && <i className="set-count">{inboxCount}</i>)
      case 'roarme': return onRoarMe && nav(id, I.chats, '#d40000', <>RoarMe · Feedback &amp; Help<small>Write to the RoarMe team</small></>, onRoarMe, null, ' set-roarme')
      case 'admin': return lab && nav(id, I.people, '#d40000', <>Admin<small>Only you see this</small></>)
      case 'pro': return proShown(me) && nav(id, PRO_A, '', <>RoarMe Pro<small>More room for what you send</small></>)
      case 'projects': return featOn('projects') && nav(id, FOOT_I.pro, '', <><span className="tab-gold"><b>PRO</b><i>JECTS</i></span><small>Production Hub</small></>, null, null, ' set-proj')
      case 'mail': return (lab || MAIL_APP) && nav(id, MAIL_I.mail, '', <><MailWord /><small>{MAIL_APP ? 'Accounts, reading and writing' : mailHere() ? 'Your mail inside RoarMe' : 'Get the RoarMail app'}</small></>, null, null, ' set-proj')
      case 'tasks': return lab && nav(id, FOOT_I.tasks, '', <><TasksWord /><small>To-dos, reminders and Remind Me</small></>, null, null, ' set-proj')
      case 'news': return nav(id, NEWS_I, '#3aa7e8', <>What's New<small>Every update, what it brought</small></>)
      case 'contacts': if (!phoneBookOn()) return null // falls through
      default: { const x = pageIco(id); return x && nav(id, x[3], x[2], x[1], null, VAL[id] != null && <small className="set-val" data-raw="">{VAL[id]}</small>) }
    }
  }
  return door
}
const DoorBox = ({ ids, door }) => { const rows = ids.map(door).filter(Boolean); return rows.length ? <div className="set-box">{rows}</div> : null }
/* the list in the side panel */
export function SettingsMenu({ findAt, me, setMe, page, onPage, onRoarMe, onInbox, inboxCount = 0 }) {
  const [statusOpen, setStatusOpen] = useState(false)
  const [sq, setSq] = useState('')
  const pick = (id, label) => { setSq(''); onPage(id); if (label) lightRow(label) }
  const inHead = (x) => (findAt ? createPortal(x, findAt) : x) // One-Hand Mode: the search stands down, by the thumb
  const door = useDoors({ me, setMe, at: topOf(page), onPage, onRoarMe, onInbox, inboxCount, onStatus: () => setStatusOpen(true) })
  return (
    <div className="side-scroll set-menu stagger">
      <button type="button" className={`set-me${page === 'profile' ? ' on' : ''}`} onClick={() => onPage('profile')}>
        <Avatar src={me.avatar_url} name={nameOf(me)} size={60} />
        <span className="set-me-text"><b>{nameOf(me)}</b><small>@{me.username}</small>{me.bio && <small>{me.bio}</small>}</span>
        <i className="set-chev">{I.right}</i>
      </button>
      {inHead(<label className="search set-search">{I.search}<input value={sq} onChange={(e) => setSq(e.target.value)} placeholder="Search Settings" autoCorrect="off" autoComplete="off" spellCheck={false} />{sq && <button type="button" className="set-search-x" onClick={() => setSq('')} aria-label="Clear">{svg(<path d="M7 7l10 10M17 7L7 17" />, 14)}</button>}</label>)}
      <SetSearch q={sq} onPick={pick} />
      {!sq.trim() && <>
      {statusOpen && <StatusSheet me={me} setMe={setMe} onClose={() => setStatusOpen(false)} />}
      <AccountsBox me={me} />
      {MENU.map((ids, g) => <DoorBox key={g} ids={ids} door={door} />)}
      <div className="set-box">
        <button type="button" className="set-row set-pick set-nav danger" onClick={async () => { if ((await sure(accounts().length > 1 ? 'Sign out of this account? Your other accounts stay.' : 'Sign out of RoarMe on this device?'))) signOutHere() }}><span className="nav-ico" style={{ '--c': '#ff453a' }}>{svg(FULL.leave, 16)}</span><span className="set-text">Sign Out</span></button>
      </div>
      </>}
      <p className="set-version"><Wordmark by /><span>{MAIL_APP ? 'RoarMail' : `RoarMe ${appVersion() ? `${appVersion()} ` : ''}· ${!navigator.userAgent.includes('Electron') ? 'web' : /Windows/.test(navigator.userAgent) ? 'Windows app' : 'Mac app'}`}</span></p>
    </div>
  )
}

/* the page on the right */
export function SettingsPage({ page, chosen, onPage, onBack, onFolderDone, profile, folders, onFolders, onFolderMenu, folderKit, toast, me, setMe, onMedia }) {
  const p = usePrefs()
  const door = useDoors({ me, setMe, onPage, onMedia })
  const title = pageTitle(page)
  // going in slides the page from the right, going back up from the left
  const lastPage = useRef(page)
  const goingBack = useMemo(() => parentOf(lastPage.current) === page, [page]) // kept while the page stays, so the slide is not started again
  useEffect(() => { lastPage.current = page }, [page])
  return (
    <div className={`set-page${chosen ? ' chosen' : ''}`}>
      <header className="room-head set-head">
        {/* back goes one step up: a page reached from inside another returns to that one, not to the menu (Alex, 12 Nov) */}
        {parentOf(page)
          ? <button type="button" className="round" onClick={() => onPage(parentOf(page))} aria-label="Back" data-back="">{svg(<path strokeWidth="2.4" d="M15 5l-7 7 7 7" />)}</button>
          : <button type="button" className="round back" onClick={onBack} aria-label="Back" data-back="">{svg(<path strokeWidth="2.4" d="M15 5l-7 7 7 7" />)}</button>}
        <strong>{page === 'projects' || page === 'hub' ? <span className="tab-gold"><b>PRO</b><i>JECTS</i></span> : page === 'mail' ? <MailWord /> : page === 'tasks' ? <TasksWord /> : title}</strong>
        {/* the folder is kept as it is typed; the tick takes you out (Alex, 21 Oct) */}
        {page.startsWith('folder:') && <button type="button" className="round set-done" onClick={() => (onFolderDone ? onFolderDone() : onPage('folders'))} aria-label="Done" title="Done">{svg(<path d="M5 12.5l4.5 4.5L19 7.5" />)}</button>}
      </header>
      <div className={`set-body stagger${goingBack ? ' back' : ''}`} key={page}>
        <Hero id={page} />
        {KIDS[page] && <DoorBox ids={KIDS[page]} door={door} />}
        {page === 'profile' && profile}
        {page === 'general' && <><General p={p} onPage={onPage} /><Legal /><ResetAll p={p} toast={toast} /></>}
        {(page === 'calls' || page === 'features') && <CallsPage p={p} />}
        {page === 'account' && <Account me={me} toast={toast} />}
        {page === 'wallpaper' && <WallpaperPage p={p} toast={toast} />}
        {page === 'chats' && <Chats p={p} />}
        {page === 'keys' && <Keys p={p} />}
        {page === 'news' && <Suspense fallback={null}><WhatsNewPage /></Suspense>}
        {(page === 'hub' || page === 'projects') && <ProjectsPage toast={toast} me={me} />}
        {page === 'tasks' && inThemeLab(me) && (
          <Box note="Off: nothing of your tasks is lost. They come back when you turn it on. Remind Me in a message's menu is always there for you.">
            <Switch on={p.tasksTab} set={(v) => setPrefs({ tasksTab: v })} hint="To-dos for you and others, reminders and a calendar, in the bar at the foot">Tasks</Switch>
          </Box>
        )}
        {page === 'mail' && (inThemeLab(me) || MAIL_APP) && <Suspense fallback={null}>{MAIL_APP || mailHere() ? <MailPage /> : <MailPromo />}</Suspense>}
        {page === 'pro' && proShown(me) && <Suspense fallback={null}><MeProPage me={me} toast={toast} /></Suspense>}
        {page === 'notify' && <><Notify p={p} toast={toast} />{!MAIL_APP && <Sounds p={p} />}</>}
        {page === 'autoreply' && <AutoReply toast={toast} />}
        {page === 'privacy' && <>{!MAIL_APP && <Privacy me={me} setMe={setMe} toast={toast} />}<Passcode toast={toast} /></>}
        {page === 'data' && <Data p={p} toast={toast} />}
        {page === 'sessions' && <Sessions me={me} setMe={setMe} toast={toast} />}
        {page === 'contacts' && <ContactsSync me={me} toast={toast} />}
        {page === 'appearance' && <Appearance p={p} toast={toast} me={me} setMe={setMe} />}
        {page === 'language' && <Language />}
        {(page === 'admin' || page.startsWith('admin:')) && inThemeLab(me) && <Admin page={page} onPage={onPage} toast={toast} />}
        {page === 'transfer' && <MyTransfers toast={toast} />}
        {page === 'folders' && <Folders p={p} folders={folders} onFolders={onFolders} onFolderMenu={onFolderMenu} />}
        {page.startsWith('folder:') && folderKit && (READY_FOLDERS[page.slice(7)]
          ? <ReadyFolderEdit key={page} id={page.slice(7)} p={p} onDone={() => onPage('folders')} toast={toast} />
          : <FolderEdit key={page} id={page.slice(7)} kit={folderKit} onDone={() => onPage('folders')} toast={toast} />)}
      </div>
    </div>
  )
}

/* Check for Updates (Alex, 18 Oct). From 1.4.9 the app itself looks, downloads the new version in the background and
   offers Restart to update; an older app only learns that one is out and gets the download, one last time by hand */
function CheckUpdates({ onDownload }) {
  const desk = typeof window !== 'undefined' ? window.roarDesktop?.update : null
  const [st, setSt] = useState({ status: 'idle', note: '' })
  useEffect(() => {
    if (!desk) return undefined
    return desk.on((s) => {
      if (s.status === 'downloading') setSt({ status: 'busy', note: `Downloading RoarMe ${s.version}… ${s.progress || 0}%` })
      else if (s.status === 'ready') setSt({ status: 'ready', note: `RoarMe ${s.version} is ready`, version: s.version })
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const check = async () => {
    setSt({ status: 'busy', note: 'Checking…' })
    try {
      if (desk) {
        const s = await desk.check()
        if (s?.status === 'ready') setSt({ status: 'ready', note: `RoarMe ${s.version} is ready`, version: s.version })
        else if (s?.status === 'downloading') setSt({ status: 'busy', note: `Downloading RoarMe ${s.version}… ${s.progress || 0}%` })
        else if (s?.status === 'error') setSt({ status: 'idle', note: `Could not check: ${s.error}` })
        else setSt({ status: 'idle', note: 'You have the newest RoarMe' })
      } else {
        const r = await fetchLatest()
        setSt(r.newer ? { status: 'old', note: `RoarMe ${r.version} is out`, version: r.version } : { status: 'idle', note: 'You have the newest RoarMe' })
      }
    } catch (e) { setSt({ status: 'idle', note: `Could not check: ${e.message}` }) }
  }
  return (
    <div className="set-row">
      <span className="set-text">Check for Updates<small>{st.note || 'Looks for a new version now'}</small></span>
      {st.status === 'ready' && desk
        ? <button type="button" className="btn btn-main btn-sm" onClick={() => { setSt({ ...st, status: 'busy', note: 'Restarting…' }); desk.install() }}>Restart to update</button>
        : st.status === 'old'
          ? <button type="button" className="btn btn-main btn-sm" onClick={() => onDownload(thisComputer() || 'mac-arm')}>Download</button>
          : <button type="button" className="btn btn-sm" disabled={st.status === 'busy'} onClick={check}>{st.status === 'busy' ? 'Checking…' : 'Check'}</button>}
    </div>
  )
}

function General({ p, onPage }) {
  const desk = useDesktop()
  const upd = useAppUpdate()
  const [guide, setGuide] = useState('')
  const get = (kind) => { startDownload(kind); setGuide(kind) }
  return (
    <>
      {guide && <InstallGuide kind={guide} update={desk.on} onClose={() => setGuide('')} />}
      {/* on a phone the downloads for Mac and Windows have no place; it says how RoarMe becomes an app here (Alex, 18 Oct) */}
      {inApp() || MAIL_APP ? null : !desk.on && onPhone() ? (
        <Box title="RoarMe app" note={isStandalone() ? '' : isIOS() ? 'In Safari: Share > Add to Home Screen, then open RoarMe from the Home Screen.' : 'In the browser menu: Add to Home Screen or Install app.'}>
          <div className="set-row"><span className="set-text">{isStandalone() ? 'On your Home Screen' : 'Add RoarMe to the Home Screen'}<small>{isStandalone() ? 'RoarMe opens as an app of its own' : 'An app of its own, with notifications when it is closed'}</small></span>{isStandalone() && <i className="set-tick">{I.check}</i>}</div>
        </Box>
      ) : (
      <Box title="RoarMe app" note={desk.on ? 'For this computer.' : 'The app keeps RoarMe on for messages and calls with the window closed, and always runs the newest version.'}>
        {desk.on ? (
          <>
            {window.roarDesktop?.store ? (
              <div className="set-row"><span className="set-text">Version {upd.installed || '–'}<small>Updates come from the App Store</small></span></div>
            ) : (<>
            <div className="set-row"><span className="set-text">Version {upd.installed || '–'}<small>{upd.ready ? `RoarMe ${upd.latest} is out` : upd.latest ? 'Up to date' : 'The newest version is checked when RoarMe opens'}</small></span>{upd.ready && <button type="button" className="btn btn-main set-upd" onClick={() => get(thisComputer() || 'mac-arm')}>{I.download}<span>Download</span></button>}</div>
            <CheckUpdates onDownload={get} />
            </>)}
            <Switch on={desk.s.openAtLogin} set={(v) => desk.set('openAtLogin', v)} hint="Starts quietly in the background">Open When the Computer Starts</Switch>
            <Switch on={desk.s.keepRunning} set={(v) => desk.set('keepRunning', v)} hint="Closing the window keeps RoarMe on for messages and calls">Keep Running When Closed</Switch>
          </>
        ) : (
          <>
            <button type="button" className="set-row set-pick" onClick={() => get('mac-arm')}><span className="set-text">Download for Mac (Apple Silicon)<small>M1, M2, M3, M4</small></span><i className="set-chev">{I.download}</i></button>
            <button type="button" className="set-row set-pick" onClick={() => get('mac-intel')}><span className="set-text">Download for Mac (Intel)</span><i className="set-chev">{I.download}</i></button>
            <button type="button" className="set-row set-pick" onClick={() => get('win')}><span className="set-text">Download for Windows</span><i className="set-chev">{I.download}</i></button>
          </>
        )}
      </Box>
      )}
      <Box>
        {!onPhone() && <Nav onClick={() => onPage('keys')} value="⌘ /">Keyboard Shortcuts</Nav>}
        <Switch on={p.lite} set={(v) => setPrefs({ lite: v })} hint="No animations and no glass blur, easier on the battery">Power Saving Mode</Switch>
      </Box>
    </>
  )
}

/* Calls: its tab, how much data it takes, and the microphone, camera and speakers */
function CallsPage({ p }) {
  return (
    <>
      <Box note="Voice and video calls, one to one. Off: the Calls tab leaves the bar at the foot; the call buttons in a chat stay.">
        <Switch on={p.callsTab} set={(v) => setPrefs({ callsTab: v })} hint="Recent calls and Create New Call, in the bar at the foot">Calls Tab</Switch>
      </Box>
      <Box>
        <Switch on={!!p.callLessData} set={(v) => setPrefs({ callLessData: v })} hint="Video calls go out smaller (360p), for weak networks. From your next call">Use Less Data for Calls</Switch>
      </Box>
      <CallDevices p={p} />
    </>
  )
}

/* how messages are typed, sent and read (out of General, 19 Oct) */
function Chats({ p }) {
  const tap = onPhone() ? 'Double tap on a message' : 'Double click on a message'
  return (
    <>
      <Box title="Chat list">
        <Switch on={!!p.savedChat} set={(v) => setPrefs({ savedChat: v })}>Show Saved Messages<small>Your own chat, first in the list, for notes, links and anything you forward to yourself</small></Switch>
        <Switch on={p.listPreview} set={(v) => setPrefs({ listPreview: v })} hint="The last message under each chat's name">Show Last Message</Switch>
        <Switch on={p.peekBadge} set={(v) => setPrefs({ peekBadge: v })} hint={onPhone() ? 'Tap the unread count to read a chat without marking it as read' : 'Click the unread count to read a chat without marking it as read'}>Preview Chats</Switch>
      </Box>
      <Box title="Typing">
        {onPhone() ? (
          <>
            <Check on={!p.enterSendsPhone} onClick={() => setPrefs({ enterSendsPhone: false })}>Send with the Send Button<small>Enter for a new line</small></Check>
            <Check on={!!p.enterSendsPhone} onClick={() => setPrefs({ enterSendsPhone: true })}>Send with Enter<small>The send button works too</small></Check>
          </>
        ) : (
          <>
            <Check on={p.enterSends} onClick={() => setPrefs({ enterSends: true })}>Send with Enter<small>Shift + Enter for a new line</small></Check>
            <Check on={!p.enterSends} onClick={() => setPrefs({ enterSends: false })}>Send with ⌘ / Ctrl + Enter<small>Enter for a new line</small></Check>
          </>
        )}
        <Switch on={!!p.fmtBar} set={(v) => setPrefs({ fmtBar: v })} hint="Undo, B, I, U, S and lists over the box as you start writing">Formatting Bar</Switch>
        <Switch on={p.spell} set={(v) => setPrefs({ spell: v })}>Check Spelling While Typing</Switch>
      </Box>
      <Box title="Messages">
        <Switch on={p.bigEmoji} set={(v) => setPrefs({ bigEmoji: v })} hint="A message of only emoji shows them big">Large Emoji</Switch>
        <Switch on={p.faces} set={(v) => setPrefs({ faces: v })} hint="Who wrote what, at a glance">Faces Next to Messages in Groups</Switch>
      </Box>
      <Box title={tap} note={p.doubleTap === 'edit' ? "On someone else's message it replies." : null}>
        {[['react', 'Add Reaction'], ['reply', 'Reply to Message'], ['edit', 'Edit Message'], ['forward', 'Forward Message']].map(([k, l]) => <Check key={k} on={p.doubleTap === k} onClick={() => setPrefs({ doubleTap: k })}>{l}</Check>)}
      </Box>
      <Box title="Quick reaction" note={`The reaction a ${onPhone() ? 'double tap' : 'double click'} adds.`}>
        <div className="set-row set-col"><Lens className="seg seg-emoji" dep={p.quick}>{[...new Set([...rxSix(p), p.quick])].filter((e) => REACTIONS.includes(e)).map((e) => <button key={e} type="button" className={p.quick === e ? 'on' : ''} onClick={() => setPrefs({ quick: e })}><RxPic e={e} /></button>)}</Lens></div>
      </Box>
      <RxSet p={p} set={setPrefs} Box={Box} />
    </>
  )
}

function Keys({ p }) {
  const rows = [['⌘K / Ctrl+K', 'Search chats'], ['⌘/ / Ctrl+/', 'Keyboard shortcuts'], ['Enter', p.enterSends ? 'Send' : 'New line'], [p.enterSends ? 'Shift+Enter' : '⌘ / Ctrl+Enter', p.enterSends ? 'New line' : 'Send'], ['↑ in an empty writing box', 'Edit your last message'], ['← →', 'Previous or next folder'], ['↑ ↓', 'Chat above or below in the list'], ['⌥ / Alt + arrows', 'The same while writing'], ['Esc', 'Cancel, close, leave the writing box'], ['Right click on a message', 'Message menu'], ['Right click on a chat', 'Chat menu'], ['Double click', { react: 'Quick reaction', reply: 'Reply', edit: 'Edit', forward: 'Forward' }[p.doubleTap]]]
  return <Box>{rows.map(([k, v]) => <div key={k} className="set-row keys"><span className="set-text">{v}</span><kbd>{k}</kbd></div>)}</Box>
}

/* notifications with RoarMe closed on a phone or in a browser (Web Push, src/push.js) */
function PushSwitch({ p, toast }) {
  const [on, setOn] = useState(null)
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  useEffect(() => { pushIsOn().then(setOn).catch(() => setOn(false)) }, [])
  if (!pushSupported()) {
    return <Soon hint={isIOS() && !isStandalone() ? 'On iPhone: Share > Add to Home Screen, then open RoarMe from there' : 'This browser cannot get them'}>Notifications With the App Closed</Soon>
  }
  const set = async (v) => {
    if (busy) return
    setBusy(true)
    try {
      if (v) { await pushOn(p.notifyPreview); toast('Notifications are on for this device') } else { await pushOff(); toast('Notifications are off for this device') }
      setOn(v)
    } catch (e) { toast(e?.message || 'That did not work') }
    setBusy(false)
  }
  // a test from the server, 5 seconds later, so there is time to close RoarMe or lock the phone
  const test = async () => {
    setTesting(true)
    toast('Close RoarMe now: the test comes in 5 seconds')
    try {
      const res = await pushTest()
      toast(res.map((r) => `${r.device}: ${r.status >= 200 && r.status < 300 ? 'sent ✓' : `${r.status} ${r.said}`}`).join(' · ') || 'No device answered')
    } catch (e) { toast(e?.message || 'That did not work') }
    setTesting(false)
  }
  return (
    <>
      <Switch on={!!on} set={set} hint={busy ? 'One moment…' : MAIL_APP ? 'New mail reaches this phone even when RoarMail is closed' : 'New messages reach this device even when RoarMe is closed'}>Notifications With the App Closed</Switch>
      {on && (
        <div className="set-row">
          <span className="set-text">Test Notification<small>Comes 5 seconds after you press, so you can close RoarMe first</small></span>
          <button type="button" className="btn btn-sm" disabled={testing} onClick={test}>{testing ? '…' : 'Send Test'}</button>
        </div>
      )}
    </>
  )
}

const URGENT_ALL = [['roar', 'Classic Roar'], ...URGENT]
const SENT_ALL = [['', 'Off'], ...SENT]
const labelOf = (list, k) => (list.find(([x]) => x === k) || [])[1] || ''
// a kind of sound as a list, as the iPhone's Sounds: a tap plays it and picks it, the tick on the chosen one
const SOUND_KINDS = {
  msg: { title: 'Message Sound', key: 'soundKind', start: 'glass', list: () => SOUNDS, note: 'For new messages, here and in notifications. "iPhone" is the iPhone\'s own notification sound.' },
  urgent: { title: 'Mentions and Urgent', key: 'urgentSound', start: 'roar', list: () => URGENT_ALL, note: 'When someone mentions you, or sends an Urgent message.' },
  sent: { title: 'Sound When Sending', key: 'sentSound', start: 'lift', list: () => SENT_ALL, note: 'As your message goes.' },
  ring: { title: 'Ringtone', key: 'ringSound', start: 'classic', list: () => RINGS, note: 'When someone calls you while RoarMe is open. In the iPhone app, with the phone locked, your iPhone\'s own ringtone plays.' },
}
function SoundPick({ kind, p, onClose }) {
  const k = SOUND_KINDS[kind]
  const now = p[k.key] ?? k.start
  return (
    <Modal title={k.title} onClose={onClose}>
      <div className="ns">
        <div className="ns-box">
          {k.list().map(([v, l]) => (
            <button key={v || 'off'} type="button" className="ns-row" onClick={() => { setPrefs({ [k.key]: v }); if (kind !== 'sent' && kind !== 'ring') syncPushSound(); if (v) chime(v) }}>
              <span>{l}</span>{now === v && <i>{I.check}</i>}
            </button>
          ))}
        </div>
        <p className="ns-note">{k.note}</p>
      </div>
    </Modal>
  )
}

function Notify({ p, toast }) {
  const desk = useDesktop()
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'none' : Notification.permission)
  const ask = async () => { try { setPerm(await Notification.requestPermission()) } catch { /* not here */ } }
  return (
    <>
      <Box title={MAIL_APP ? '' : 'Message notifications'}>
        {!MAIL_APP && <div className="set-row">
          <span className="set-text">{onPhone() ? 'Notifications' : 'Desktop Notifications'}<small>{perm === 'granted' ? 'On for this browser' : perm === 'denied' ? 'Blocked. Allow them in the browser settings for this site.' : perm === 'none' ? 'This browser has no notifications' : 'Allow RoarMe to show new messages'}</small></span>
          {perm === 'default' && <button type="button" className="btn btn-main btn-sm" onClick={ask}>Allow</button>}
          {perm === 'granted' && <i className="set-tick">{I.check}</i>}
        </div>}
        {!MAIL_APP && <Switch on={p.notifyPreview} set={(v) => setPrefs({ notifyPreview: v })} hint="Off: only the name, never the text">Message Preview</Switch>}
        {desk.on
          ? <Switch on={desk.s.keepRunning} set={(v) => desk.set('keepRunning', v)} hint="Closing the window keeps RoarMe on, so messages and calls still reach you">Notifications With the App Closed</Switch>
          : <PushSwitch p={p} toast={toast} />}
      </Box>
      <Box title="App icon">
        {desk.on || badgeSupported() || inApp()
          ? <Switch on={p.badge !== false} set={(v) => { setPrefs({ badge: v }); syncPushSound() }} hint={desk.on || inApp() ? '' : 'On the Home Screen icon'}>Unread Count on the App Icon</Switch>
          : <Soon hint={isIOS() && !isStandalone() ? 'Add RoarMe to the Home Screen first' : 'Not in this browser'}>Unread Count on the App Icon</Soon>}
      </Box>
    </>
  )
}

function Sounds({ p }) {
  const [soundPick, setSoundPick] = useState('') // msg | urgent | sent | ring: the list of that kind open
  return (
    <>
      <Box title="Sounds">
        <Switch on={p.sound} set={(v) => { setPrefs({ sound: v }); syncPushSound(); if (v) chime() }} hint="Here and in this device's notifications">Sound When a Message Arrives</Switch>
        {/* one row a kind of sound, its choice beside it; a tap opens the list (Alex, 30 Nov: "fix the menu in Settings") */}
        {p.sound && <Nav value={labelOf(SOUNDS, p.soundKind || 'glass')} onClick={() => setSoundPick('msg')}>Message Sound</Nav>}
        {p.sound && <Nav value={labelOf(URGENT_ALL, p.urgentSound || 'roar')} onClick={() => setSoundPick('urgent')}>Mentions and Urgent</Nav>}
        <Nav value={labelOf(SENT_ALL, p.sentSound || '')} onClick={() => setSoundPick('sent')}>Sound When Sending</Nav>
        <Nav value={labelOf(RINGS, p.ringSound || 'classic')} onClick={() => setSoundPick('ring')}>Ringtone</Nav>
      </Box>
      <Box>
        <Switch on={p.pauseOnRec !== false} set={(v) => setPrefs({ pauseOnRec: v })} hint="A song or a voice message that is playing stops while you record">Pause Music While Recording</Switch>
      </Box>
      {soundPick && <SoundPick kind={soundPick} p={p} onClose={() => setSoundPick('')} />}
    </>
  )
}

/* Auto-reply (Alex, 18 Oct; supabase/autoreply.sql): someone who writes to you one to one gets your text back by
   itself, once per chat every 12 hours, while it is on (until a time, if one is set) */
const pad2 = (n) => String(n).padStart(2, '0')
const localIn = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`
function AutoReply({ toast }) {
  const [row, setRow] = useState(null) // null loading · false not available · the saved settings
  const [body, setBody] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('roar_autoreply').select('enabled, body, away_only, until').maybeSingle()
    if (error) { setRow(false); return }
    const r = data || { enabled: false, body: '', away_only: false, until: null }
    setRow(r); setBody(r.body)
  }
  useEffect(() => { load() }, [])
  const save = async (patch, done) => {
    const next = { ...row, ...patch }
    setRow(next)
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('roar_autoreply').upsert({ user_id: user.id, ...next, updated_at: new Date().toISOString() })
    if (error) { toast(errText(error)); load() } else if (done) toast(done)
  }
  if (row === null) return <p className="muted pf-empty">Loading…</p>
  if (row === false) return <Box><Soon hint="Not available right now">Auto-Reply</Soon></Box>
  const over = row.until && new Date(row.until) < new Date()
  const on = row.enabled && !over
  return (
    <>
      <Box note="Someone who writes to you in a one-to-one chat gets this back by itself, once per chat every 12 hours. Groups never get it.">
        <Switch on={on} set={(v) => { if (v && !body.trim()) { toast('Write the reply first'); return } save({ enabled: v, body: body.trim(), ...(v && over ? { until: null } : {}) }, v ? 'Auto-reply is on' : 'Auto-reply is off') }} hint={on ? 'On' : over ? 'Ended by itself' : 'Off'}>Auto-Reply</Switch>
        <div className="set-row set-col">
          <span className="set-text">Message</span>
          <textarea className="set-area" rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="I am on set today. I will get back to you after 20:00." />
          {body.trim() !== (row.body || '') && <button type="button" className="btn btn-main btn-sm set-save" onClick={() => save({ body: body.trim(), ...(body.trim() ? {} : { enabled: false }) }, 'Saved')}>Save</button>}
        </div>
      </Box>
      <Box>
        <Switch on={row.away_only} set={(v) => save({ away_only: v })} hint="Only while RoarMe has not been open on any of your devices for 10 minutes">Only When I'm Away</Switch>
        <Switch on={!!row.until} set={(v) => save({ until: v ? new Date(Date.now() + 864e5).toISOString() : null })} hint="It turns itself off at that time">Turn Off By Itself</Switch>
        {row.until && (
          <div className="set-row">
            <span className="set-text">Until</span>
            <input className="set-when" type="datetime-local" value={localIn(new Date(row.until))} onChange={(e) => { const d = new Date(e.target.value); if (!Number.isNaN(d.getTime())) save({ until: d.toISOString() }) }} />
          </div>
        )}
      </Box>
    </>
  )
}


/* Two-Step Verification: an authenticator app (Google Authenticator, 1Password, Authy…) gives a code after the password */
function TwoStep({ toast }) {
  const [state, setState] = useState(null) // null loading · { on, factorId } · { setup: { id, qr, secret } }
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const load = async () => {
    const { data } = await supabase.auth.mfa.listFactors()
    const f = (data?.totp || []).find((x) => x.status === 'verified')
    setState(f ? { on: true, factorId: f.id } : { on: false })
  }
  useEffect(() => { load() }, [])
  const start = async () => {
    setErr('')
    // leftovers from a setup that was not finished
    const { data: all } = await supabase.auth.mfa.listFactors()
    for (const f of (all?.all || []).filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `RoarMe ${new Date().toISOString().slice(0, 16)}` })
    if (error) { setErr(errText(error)); return }
    setState({ setup: { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret } })
  }
  const confirm = async () => {
    setErr('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: state.setup.id, code: code.trim() })
    if (error) { setErr(errText(error)); return }
    setCode(''); toast('Two-step verification is on'); load()
  }
  const turnOff = async () => {
    if (!(await sure('Turn off two-step verification? Signing in will need only your password.'))) return
    const { error } = await supabase.auth.mfa.unenroll({ factorId: state.factorId })
    if (error) { toast(errText(error)); return }
    await supabase.auth.refreshSession()
    toast('Two-step verification is off'); load()
  }
  return (
    <Box title="Two-step verification" note="After your password, RoarMe also asks for a 6-digit code from an authenticator app on your phone.">
      {state === null && <div className="set-row"><span className="set-text muted">Loading…</span></div>}
      {state?.on === true && (
        <div className="set-row">
          <span className="set-text">Two-Step Verification<small>On · an authenticator app is linked</small></span>
          <button type="button" className="btn btn-sm btn-danger" onClick={turnOff}>Turn off</button>
        </div>
      )}
      {state?.on === false && <Nav onClick={start} value="Off">Two-Step Verification</Nav>}
      {state?.setup && (
        <div className="set-row set-col mfa-setup">
          <span className="set-text">1. Scan this with your authenticator app<small>Or type the key by hand</small></span>
          <img className="mfa-qr" src={state.setup.qr} alt="QR code for your authenticator app" />
          <code className="mfa-secret">{state.setup.secret}</code>
          <span className="set-text">2. Type the 6-digit code it shows</span>
          <input className="input mfa-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" />
          <span className="set-acts"><button type="button" className="btn" onClick={() => { setState({ on: false }); setCode('') }}>Cancel</button><button type="button" className="btn btn-main" disabled={code.length !== 6} onClick={confirm}>Turn on</button></span>
        </div>
      )}
      {err && <div className="set-row"><p className="auth-err">{err}</p></div>}
    </Box>
  )
}

/* Passcode Lock: a code on this device; RoarMe locks itself after a while away */
function Passcode({ toast }) {
  const [lock, setL] = useState(getLock)
  const [form, setForm] = useState(null) // null · { a, b, old }
  const [canBio, setCanBio] = useState(false)
  useEffect(() => { bioAvailable().then(setCanBio) }, [])
  useEffect(() => {
    const on = () => setL(getLock())
    window.addEventListener('roarme-lock', on)
    return () => window.removeEventListener('roarme-lock', on)
  }, [])
  const save = async () => {
    if (!/^\d{4,8}$/.test(form.a)) { toast('4 to 8 digits'); return }
    if (form.a !== form.b) { toast('The two codes do not match'); return }
    if (lock && !(await checkCode(form.old))) { toast('The current passcode is not right'); return }
    await setLockCode(form.a, lock?.after || 5)
    setForm(null); toast(lock ? 'Passcode changed' : 'Passcode on')
  }
  // Turn Passcode Off asks for the code in a field of its own (Alex, 20 Nov: it did nothing in the Mac app, where
  // window.prompt never opens)
  const [offCode, setOffCode] = useState(null)
  const off = async () => {
    if (!(await checkCode(offCode || ''))) { toast('The passcode is not right'); return }
    setOffCode(null); clearLock(); toast('Passcode off')
  }
  return (
    <Box title="Passcode lock" note="Kept on this device only. If you forget it, sign out and in again.">
      {!form && !lock && <Nav onClick={() => setForm({ a: '', b: '', old: '' })} value="Off">Passcode Lock</Nav>}
      {!form && lock && (
        <>
          <div className="set-row set-col">
            <span className="set-text">Lock After<small>Away from RoarMe, or not touching it, this long</small></span>
            <Lens className="seg" dep={lock.after}>{[[1, '1 min'], [5, '5 min'], [60, '1 hour'], [300, '5 hours']].map(([v, t]) => <button key={v} type="button" className={lock.after === v ? 'on' : ''} onClick={() => setLockAfter(v)}>{t}</button>)}</Lens>
          </div>
          {canBio && <button type="button" className="set-row set-pick" onClick={async () => {
            if (lock.bio) { bioOff(); toast(`${bioName()} off`) }
            else { try { if (await bioOn()) toast(`${bioName()} on`) } catch { toast(`${bioName()} was not turned on`) } }
          }}><span className="set-text">Unlock with {bioName()}<small>Instead of the code; the code still works</small></span><span className="set-val">{lock.bio ? 'On' : 'Off'}</span></button>}
          <button type="button" className="set-row set-pick" onClick={() => { if (callIsOn()) toast('RoarMe locks when the call ends'); lockNow() }}><span className="set-text">Lock Now</span></button>
          <button type="button" className="set-row set-pick" onClick={() => setForm({ a: '', b: '', old: '' })}><span className="set-text">Change Passcode</span></button>
          {offCode === null
            ? <button type="button" className="set-row set-pick danger" onClick={() => { setForm(null); setOffCode('') }}><span className="set-text">Turn Passcode Off</span></button>
            : (
              <div className="set-row set-col">
                <input className="input" type="password" inputMode="numeric" autoFocus value={offCode} onChange={(e) => setOffCode(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Current passcode" onKeyDown={(e) => e.key === 'Enter' && off()} />
                <span className="set-acts"><button type="button" className="btn" onClick={() => setOffCode(null)}>Cancel</button><button type="button" className="btn btn-danger" onClick={off} disabled={!offCode}>Turn Off</button></span>
              </div>
            )}
        </>
      )}
      {form && (
        <div className="set-row set-col">
          {lock && <input className="input" type="password" inputMode="numeric" value={form.old} onChange={(e) => setForm((f) => ({ ...f, old: e.target.value.replace(/\D/g, '') }))} placeholder="Current passcode" />}
          <input className="input" type="password" inputMode="numeric" autoFocus value={form.a} onChange={(e) => setForm((f) => ({ ...f, a: e.target.value.replace(/\D/g, '').slice(0, 8) }))} placeholder="New passcode, 4 to 8 digits" />
          <input className="input" type="password" inputMode="numeric" value={form.b} onChange={(e) => setForm((f) => ({ ...f, b: e.target.value.replace(/\D/g, '').slice(0, 8) }))} placeholder="Once more" onKeyDown={(e) => e.key === 'Enter' && save()} />
          <span className="set-acts"><button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button><button type="button" className="btn btn-main" onClick={save}>Save</button></span>
        </div>
      )}
    </Box>
  )
}

/* my profile changed in the database, read back through roar_people */
export async function saveMe(me, setMe, patch) {
  const { error } = await supabase.from('roar_profiles').update(patch).eq('id', me.id)
  if (error) return errText(error)
  const { data } = await supabase.from('roar_people').select('*').eq('id', me.id).single()
  if (data) setMe(data)
  return ''
}

/* Your phone number (Alex, 14 Nov): add or change it with an SMS code, and whether people who have it in their
   contacts find you on RoarMe (supabase/contacts-find.sql). The number is shown while phone sign-in is on, or to whoever
   already has one; Let People Find Me always (by email too). */
function PhoneNumber({ toast, find }) {
  const phoneOn = usePhoneAuth()
  const [phone, setPhone] = useState(null) // null loading · '' none · the number
  const [findable, setFindable] = useState(true)
  const [edit, setEdit] = useState({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' })
  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    setPhone(user?.phone_confirmed_at ? user.phone || '' : '')
    const { data, error } = await supabase.rpc('roar_findable')
    if (!error && typeof data === 'boolean') setFindable(data)
  }
  useEffect(() => { load() }, [])
  if (phone === null) return null
  const showNumber = phoneOn || !!phone
  const up = (patch) => setEdit((s) => ({ ...s, ...patch }))
  const send = async () => {
    const p = toE164(edit.cc, edit.num)
    if (p.replace(/\D/g, '').length < 8) { up({ err: 'Type your mobile number.' }); return }
    up({ busy: true, err: '' })
    const { error } = await supabase.auth.updateUser({ phone: p })
    up(error ? { busy: false, err: smsErr(error) } : { busy: false, sent: p, code: '' })
  }
  const verify = async () => {
    up({ busy: true, err: '' })
    const { error } = await supabase.auth.verifyOtp({ phone: edit.sent, token: edit.code, type: 'phone_change' })
    if (error) { up({ busy: false, err: smsErr(error), code: '' }); return }
    setEdit({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' })
    toast('Phone number saved')
    load()
  }
  const setFind = async (v) => {
    setFindable(v)
    const { error } = await supabase.rpc('roar_set_findable', { on_: v })
    toast(error ? errText(error) : 'Saved')
  }
  const findSwitch = <Switch on={findable} set={setFind} hint="People who have your email or number in their phone's contacts see you are on RoarMe">Let People Find Me</Switch>
  if (find) return <Box title="Finding Friends" note={showNumber ? 'Only a coded form of your email and number is kept for finding friends; nobody sees them.' : 'Only a coded form of your email is kept for this; nobody sees the address itself.'}>{findSwitch}</Box>
  if (!showNumber) return null
  return (
    <Box title="Phone Number">
      {phone && !edit.open && <div className="set-row"><span className="set-text">Your Number<small data-raw="">{showPhone(phone)}</small></span><button type="button" className="btn btn-sm" onClick={() => up({ open: true })}>Change</button></div>}
      {!phone && !edit.open && <Nav onClick={() => up({ open: true })}>Add Phone Number</Nav>}
      {edit.open && (
        <div className="set-row set-col">
          {!edit.sent
            ? <><span className="set-text">New number<small>We send a 6-digit code by SMS</small></span><PhoneField cc={edit.cc} setCc={(cc) => up({ cc })} num={edit.num} setNum={(num) => up({ num })} autoFocus /></>
            : <><span className="set-text">Code<small data-raw="">{showPhone(edit.sent)}</small></span><input className="input mfa-code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={edit.code} onChange={(e) => up({ code: e.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="123456" /></>}
          {edit.err && <p className="auth-err">{edit.err}</p>}
          <span className="set-acts">
            <button type="button" className="btn" onClick={() => setEdit({ open: false, cc: '30', num: '', sent: '', code: '', busy: false, err: '' })}>Cancel</button>
            <button type="button" className="btn btn-main" disabled={edit.busy || (edit.sent && edit.code.length !== 6)} onClick={edit.sent ? verify : send}>{edit.busy ? '…' : edit.sent ? 'Save' : 'Send the Code'}</button>
          </span>
        </div>
      )}
    </Box>
  )
}

function Privacy({ me, setMe, toast }) {
  const p = usePrefs()
  const priv = me.privacy || {}
  const setPriv = async (k, v) => {
    const e = await saveMe(me, setMe, { privacy: { ...priv, [k]: v } })
    toast(e || 'Saved')
  }
  const [blocks, setBlocks] = useState([])
  const loadBlocks = async () => {
    const { data } = await supabase.from('roar_blocks').select('blocked')
    const ids = (data || []).map((b) => b.blocked)
    if (!ids.length) { setBlocks([]); return }
    const { data: ppl } = await supabase.from('roar_people').select('id, username, display_name, avatar_url').in('id', ids)
    setBlocks(ppl || [])
  }
  useEffect(() => { loadBlocks() }, [])
  const unblock = async (b) => {
    const { error } = await supabase.from('roar_blocks').delete().eq('blocker', me.id).eq('blocked', b.id)
    if (error) toast(errText(error)); else { toast(`${nameOf(b)} unblocked`); loadBlocks() }
  }
  return (
    <>
      <Box title="On My Screen" note="Only on your screen. A chat can have its own choice, in its profile under More.">
        <Switch on={p.blurMedia} set={(v) => setPrefs({ blurMedia: v })} hint="Photos, videos and GIFs stay blurred until you tap them, and blur again when you leave the chat">Blur Media</Switch>
      </Box>
      <Box title="Who can see and reach me" note="My contacts: people you have a chat with.">
        {/* Share Battery (Alex, 20 Nov): off (Nobody) until one turns it on; others see it on the profile (src/battery.js) */}
        {[['last_seen', 'Last Seen and Online'], ['photo', 'Profile Photo'], ['groups', 'Who Can Add Me to Groups'], ['calls', 'Who Can Call Me'], ['battery', 'Share Battery', 'nobody']].map(([k, l, def = 'everybody']) => (
          <div key={k} className="set-row set-col">
            <span className="set-text">{l}{k === 'battery' && <small>Your battery level on your profile, updated while RoarMe is open</small>}</span>
            <Lens className="seg" dep={priv[k] || def}>{[['everybody', 'Everybody'], ['contacts', 'My contacts'], ['nobody', 'Nobody']].map(([v, t]) => <button key={v} type="button" className={(priv[k] || def) === v ? 'on' : ''} onClick={() => setPriv(k, v)}>{t}</button>)}</Lens>
          </div>
        ))}
      </Box>
      <PhoneNumber toast={toast} find />
      <Box title="Blocked users" note={blocks.length ? 'They cannot message or call you, or add you to groups.' : 'To block someone, open their profile from your chat with them.'}>
        {blocks.map((b) => (
          <div key={b.id} className="set-row">
            <Avatar src={b.avatar_url} name={nameOf(b)} size={36} />
            <span className="set-text">{nameOf(b)}<small>@{b.username}</small></span>
            <button type="button" className="btn btn-sm" onClick={() => unblock(b)}>Unblock</button>
          </div>
        ))}
        {!blocks.length && <div className="set-row"><span className="set-text muted">Nobody is blocked</span></div>}
      </Box>
    </>
  )
}

/* the account itself: number, password, two steps, and its end */
function Account({ me, toast }) {
  const [pw, setPw] = useState({ a: '', b: '', open: false, busy: false, err: '' })
  const [gone, setGone] = useState({ open: false, typed: '', busy: false })
  const deleteMe = async () => {
    setGone((g) => ({ ...g, busy: true }))
    const { error } = await supabase.rpc('roar_delete_me')
    if (error) { toast(errText(error)); setGone((g) => ({ ...g, busy: false })); return }
    await supabase.auth.signOut()
  }
  const save = async () => {
    if (pw.a.length < 8) { setPw((s) => ({ ...s, err: 'At least 8 characters.' })); return }
    if (pw.a !== pw.b) { setPw((s) => ({ ...s, err: 'The two do not match.' })); return }
    setPw((s) => ({ ...s, busy: true, err: '' }))
    const { error } = await supabase.auth.updateUser({ password: pw.a })
    if (error) { setPw((s) => ({ ...s, busy: false, err: errText(error) })); return }
    setPw({ a: '', b: '', open: false, busy: false, err: '' })
    toast('Password changed')
  }
  return (
    <>
      {!MAIL_APP && <PhoneNumber toast={toast} />}
      <Box title="Password">
        {!pw.open
          ? <Nav onClick={() => setPw((s) => ({ ...s, open: true }))}>Change Password</Nav>
          : (
            <div className="set-row set-col">
              <span className="set-text">New password</span>
              <input className="input" type="password" autoFocus value={pw.a} onChange={(e) => setPw((s) => ({ ...s, a: e.target.value }))} placeholder="At least 8 characters" autoComplete="new-password" />
              <input className="input" type="password" value={pw.b} onChange={(e) => setPw((s) => ({ ...s, b: e.target.value }))} placeholder="Once more" autoComplete="new-password" onKeyDown={(e) => e.key === 'Enter' && save()} />
              {pw.err && <p className="auth-err">{pw.err}</p>}
              <span className="set-acts"><button type="button" className="btn" onClick={() => setPw({ a: '', b: '', open: false, busy: false, err: '' })}>Cancel</button><button type="button" className="btn btn-main" onClick={save} disabled={pw.busy}>{pw.busy ? '…' : 'Save'}</button></span>
            </div>
          )}
      </Box>
      <TwoStep toast={toast} />
      <Box note="Your profile, chats and pictures go for good. Messages you sent in groups stay, without your name.">
        {!gone.open
          ? <button type="button" className="set-row set-pick danger" onClick={() => setGone({ open: true, typed: '', busy: false })}><span className="set-text">Delete My Account</span></button>
          : (
            <div className="set-row set-col">
              <span className="set-text">Type your username to confirm<small>@{me.username}</small></span>
              <input className="input" autoFocus value={gone.typed} onChange={(e) => setGone((g) => ({ ...g, typed: e.target.value }))} placeholder={me.username} />
              <span className="set-acts"><button type="button" className="btn" onClick={() => setGone({ open: false, typed: '', busy: false })}>Cancel</button><button type="button" className="btn btn-danger" disabled={gone.typed.replace(/^@/, '') !== me.username || gone.busy} onClick={deleteMe}>{gone.busy ? '…' : 'Delete for good'}</button></span>
            </div>
          )}
      </Box>
    </>
  )
}

function Legal() {
  const [legal, setLegal] = useState('')
  return (
    <>
      <Box title="Legal" note="No ads, no trackers, no selling of your data.">
        <Nav onClick={() => setLegal('privacy')}>{legalTitle('privacy')}</Nav>
        <Nav onClick={() => setLegal('terms')}>{legalTitle('terms')}</Nav>
      </Box>
      {legal && <Modal title={legalTitle(legal)} onClose={() => setLegal('')} wide><Suspense fallback={null}><LegalDoc doc={legal} /></Suspense></Modal>}
    </>
  )
}

// how much room RoarMe's saved data takes on this device, and a way to empty what can be fetched again
function Storage({ toast }) {
  const [use, setUse] = useState(null)
  const look = () => navigator.storage?.estimate?.().then((e) => setUse(e?.usage ?? null)).catch(() => setUse(null))
  useEffect(() => { look() }, [])
  const clear = async () => {
    try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))) } catch { /* no cache storage here */ }
    try { sessionStorage.clear() } catch { /* private window */ }
    await dropPics() // the pictures kept on the device (lib.js picLink)
    await look()
    toast?.('Cache cleared')
  }
  const mb = use == null ? '' : use > 1e9 ? `${(use / 1e9).toFixed(1)} GB` : `${Math.max(0.1, use / 1e6).toFixed(1)} MB`
  return (
    <Box title="Storage" note="What RoarMe keeps on this device to open faster. Your chats and files stay safe on the server.">
      <div className="set-row"><span className="set-text">Storage Usage</span><small className="set-val" data-raw="">{mb || '…'}</small></div>
      <button type="button" className="set-row set-pick" onClick={clear}><span className="set-text">Clear Cache<small>Frees the room; things load again when you open them</small></span></button>
    </Box>
  )
}
function Data({ p, toast }) {
  return (
    <>
      <Storage toast={toast} />
      <Box title="Sending">
        <Switch on={p.compress} set={(v) => setPrefs({ compress: v })} hint="Photos go smaller and faster. You can change it each time you send.">Compress Photos</Switch>
        <Switch on={p.largePhotos} set={(v) => setPrefs({ largePhotos: v })} hint="2560 px instead of 1600 px">Send Large Photos</Switch>
      </Box>
      <Box title="Automatic media download">
        <Switch on={p.dlPrivate !== false} set={(v) => setPrefs({ dlPrivate: v })} hint="Off: a photo or video loads when you tap it">In Private Chats</Switch>
        <Switch on={p.dlGroups !== false} set={(v) => setPrefs({ dlGroups: v })} hint="Off: a photo or video loads when you tap it">In Groups</Switch>
      </Box>
      <Box title="Auto-play media">
        <Switch on={p.autoplayVideos} set={(v) => setPrefs({ autoplayVideos: v })} hint="Silent, on a loop, as they come into view">Videos</Switch>
        <Switch on={p.autoplayGifs !== false} set={(v) => setPrefs({ autoplayGifs: v })} hint="Off: a GIF moves when you tap it">GIFs</Switch>
      </Box>
    </>
  )
}

const DEV_PHONE = svg(FULL.mobile, 18)
const DEV_MAC = svg(FULL.laptop, 18)
const DEV_WEB = svg(FULL.globe, 18)
const DEV_QR = svg(FULL.qr, 22)
// a computer with RoarMe open on it, drawn in the app's own colours
const DEV_LAPTOP = (
  <svg className="dev-laptop" viewBox="0 0 170 110" aria-hidden="true">
    <rect x="25" y="6" width="120" height="78" rx="7" fill="#2b2b30" />
    <rect x="31" y="12" width="108" height="66" rx="3" fill="#dff1fd" />
    <rect x="31" y="12" width="32" height="66" fill="#fff" />
    <circle cx="38" cy="22" r="3" fill="#3aa7e8" /><circle cx="38" cy="32" r="3" fill="#f0a35c" /><circle cx="38" cy="42" r="3" fill="#7b4dff" /><circle cx="38" cy="52" r="3" fill="#30d158" />
    <rect x="44" y="20" width="14" height="3" rx="1.5" fill="#c9c9cf" /><rect x="44" y="30" width="12" height="3" rx="1.5" fill="#c9c9cf" /><rect x="44" y="40" width="14" height="3" rx="1.5" fill="#c9c9cf" /><rect x="44" y="50" width="10" height="3" rx="1.5" fill="#c9c9cf" />
    <rect x="70" y="22" width="40" height="9" rx="4.5" fill="#fff" /><rect x="90" y="36" width="42" height="9" rx="4.5" fill="#3aa7e8" /><rect x="70" y="50" width="34" height="9" rx="4.5" fill="#fff" /><rect x="96" y="64" width="36" height="9" rx="4.5" fill="#3aa7e8" />
    <path d="M10 88h150l-8 14H18z" fill="#c7c7cc" /><rect x="70" y="90" width="30" height="4" rx="2" fill="#a8a8ad" />
  </svg>
)
// Every Roar app and site signs in to the same Roar Account by itself, so the list has all of them (Alex, 2 Jan 2027).
// What a sign-in does not say of itself is called an app, never guessed.
const deviceOf = (u = navigator.userAgent) => {
  u = u || ''
  if (/^Roar Connector for Claude/.test(u)) return { os: 'Claude', br: 'Roar connector', kind: 'web' }
  const own = /^(Roar[A-Za-z]+)\/.*CFNetwork/.exec(u) // an iPhone app of ours written in Swift
  if (own) return { os: 'iPhone', br: own[1], kind: 'phone' }
  if (/^(node|undici|Python)/i.test(u)) return { os: 'Computer', br: 'App', kind: 'mac' }
  const os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Device'
  const desk = /Electron\//.test(u) && (/RoarFxMask\//.test(u) ? 'RoarFx Mask' : 'RoarMe app')
  const br = desk || (/Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /^(iPhone|iPad)$/.test(os) && /Mobile\/\w+$/.test(u) ? 'Roar app' : 'Browser')
  return { os, br, kind: /iPhone|Android/.test(os) ? 'phone' : desk ? 'mac' : 'web' }
}
const ago = (iso) => {
  const m = (Date.now() - new Date(iso).getTime()) / 60000
  return m < 2 ? 'now' : m < 60 ? `${Math.round(m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(m > 432000 ? { year: 'numeric' } : {}) }) // the year once it is ten months old
}
/* Settings > Contacts (Alex, 12 Dec 2026, A of https://claude.ai/artifact/DfGUZC7538dZeVSdrzxznP): the two-way contact
   sync. Only inside the iPhone app (book.jsx syncFromPhone / offerPhone / removeUploaded). */
function ContactsSync({ me, toast }) {
  const [s, setS] = useState(syncState)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const k = () => setS(syncState())
    const b = (e) => setBusy(!!e.detail)
    window.addEventListener('roarme-csync', k)
    window.addEventListener('roarme-csync-busy', b)
    return () => { window.removeEventListener('roarme-csync', k); window.removeEventListener('roarme-csync-busy', b) }
  }, [])
  const when = s.at ? new Date(s.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''
  const hint = busy ? tr('Syncing…') : s.on ? (s.at ? `${s.n} ${tr('contacts')} · ${tr('updated')} ${when}` : tr('Waiting for the first sync')) : tr('Off · nothing new goes up')
  const now = async () => {
    try { if (!s.on) setSync({ on: true, asked: true }); const r = await syncFromPhone(me.id, { force: true }); if (r) toast(r.added || r.changed ? `${r.added} ${tr('new')} · ${r.changed} ${tr('updated')}` : 'Your contacts are up to date'); else toast('RoarMe may not read your contacts. Allow it in the iPhone\'s Settings > RoarMe > Contacts.') } catch (x) { toast(errText(x)) }
  }
  const remove = async () => {
    if (!(await sure('Remove the contacts uploaded from your phone? They are taken out of your Roar Account. Your iPhone keeps all of them.'))) return
    try { await removeUploaded(me.id); toast('Uploaded contacts removed') } catch (x) { toast(errText(x)) }
  }
  return (
    <>
      <Box title="From your iPhone" note="New and changed contacts go up when you open RoarMe, at most once a day. Only you see them. Contacts with no phone number and no email are left out.">
        <Switch on={s.on} set={(v) => { setSync({ on: v, asked: true }); if (v) now() }} hint={hint}>Sync Contacts From Phone</Switch>
      </Box>
      <Box title="To your iPhone" note="Deleting a contact in RoarMe never deletes it from your iPhone.">
        <div className="set-row set-col"><span className="set-text">Save to iPhone Contacts<small>When you save or change a contact in RoarMe</small></span>
          <Lens className="seg" dep={s.toPhone}>{[['ask', 'Ask'], ['always', 'Always'], ['never', 'Never']].map(([v, t]) => <button key={v} type="button" className={s.toPhone === v ? 'on' : ''} onClick={() => setSync({ toPhone: v })}>{t}</button>)}</Lens></div>
      </Box>
      <div className="set-box">
        <button type="button" className="set-row set-pick" disabled={busy} onClick={now}><span className="set-text">Sync Now</span></button>
        <button type="button" className="set-row set-pick danger" onClick={remove}><span className="set-text">Remove Uploaded Contacts</span></button>
      </div>
    </>
  )
}

function Sessions({ me, setMe, toast }) {
  const [list, setList] = useState(null)
  const load = async () => {
    const { data, error } = await supabase.rpc('roar_my_sessions')
    setList(error ? [] : data || [])
  }
  useEffect(() => { load() }, [])
  const here = (list || []).find((x) => x.current)
  const others = (list || []).filter((x) => !x.current)
  const endOne = async (x) => {
    const d = deviceOf(x.user_agent)
    if (!(await sure(`Sign out ${d.os} · ${d.br}?`))) return
    const { error } = await supabase.rpc('roar_end_session', { sid: x.id })
    if (error) toast(errText(error)); else { toast('Signed out there'); load() }
  }
  // one row for each kind (Alex, 2 Jan 2027, 71): a sign-in says only "iPhone", never which one, so two iPhones share a
  // row and its count says how many sign-ins are in it; an address stays on each of them
  const [openKind, setOpenKind] = useState('')
  const kinds = [...others.reduce((m, x) => { const d = deviceOf(x.user_agent); const g = m.get(d.os) || { os: d.os, kind: d.kind, list: [] }; if (d.kind !== 'web') g.kind = d.kind; g.list.push(x); return m.set(d.os, g) }, new Map()).values()]
  const count = (n) => (n === 1 ? '1 sign-in' : `${n} sign-ins`)
  const endKind = async (g) => {
    if (!(await sure(`Sign out all ${g.list.length} sign-ins on ${g.os}? This device stays signed in.`))) return
    let bad = null
    for (const x of g.list) { const { error } = await supabase.rpc('roar_end_session', { sid: x.id }); if (error) bad = error }
    toast(bad ? errText(bad) : 'Signed out there')
    load()
  }
  const endOthers = async () => {
    if (!(await sure('Sign out on every other device? This one stays signed in.'))) return
    const { error } = await supabase.auth.signOut({ scope: 'others' })
    toast(error ? errText(error) : 'All other devices are signed out')
    load()
  }
  const days = Number(me.privacy?.session_days) || 180
  const setDays = async (v) => { const e = await saveMe(me, setMe, { privacy: { ...(me.privacy || {}), session_days: v } }); toast(e || 'Saved') }
  const ico = (kind) => <span className="nav-ico dev-ico" style={{ '--c': kind === 'phone' ? '#0a84ff' : kind === 'mac' ? '#30d158' : '#5e5ce6' }}>{kind === 'phone' ? DEV_PHONE : kind === 'mac' ? DEV_MAC : DEV_WEB}</span>
  const mine = (x) => {
    const d = deviceOf(x?.user_agent)
    return <div className="set-row set-dev">{ico(d.kind)}<span className="set-text"><b>{d.os} · {d.br}</b><small>{x?.ip || ' '}</small></span><small className="set-online">online</small></div>
  }
  const group = (g) => {
    const on = openKind === g.os
    return [
      <button key={g.os} type="button" className="set-row set-pick set-dev" aria-expanded={on} onClick={() => setOpenKind(on ? '' : g.os)}>{ico(g.kind)}
        <span className="set-text"><b>{g.os}</b><small>{`${tr(count(g.list.length))} · ${tr(`active ${ago(g.list[0].last_active)}`)}`}</small></span><span className={`dvk-arr${on ? ' on' : ''}`}>{I.down}</span></button>,
      ...(on ? g.list.map((x) => (
        <div key={x.id} className="set-row set-dev dvk-in mo-rise">
          <span className="set-text"><b data-raw>{((b) => (b === 'Chrome' ? b : tr(b)))(deviceOf(x.user_agent).br)}</b><small>{[x.ip, tr(ago(x.last_active))].filter(Boolean).join(' · ')}</small></span>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => endOne(x)}>Sign out</button>
        </div>)) : []),
      on && g.list.length > 1 && <button key={`${g.os}-all`} type="button" className="set-row set-pick danger mo-rise" onClick={() => endKind(g)}><span className="set-text">{`Sign Out All on ${g.os}`}<small>{`${count(g.list.length)}, the ones above`}</small></span></button>,
    ]
  }
  const [scan, setScan] = useState(false)
  return (
    <>
      {/* as Telegram's Devices (Alex, 30 Nov): a computer, a line, and Link a Device that reads the computer's QR */}
      {!MAIL_APP && <div className="dev-top">
        {DEV_LAPTOP}
        <p>Sign in to RoarMe on your computer or on roarme.app by scanning a QR code.</p>
        {onPhone() && <button type="button" className="btn btn-main dev-link" onClick={() => setScan(true)}>{DEV_QR}<span>Link a Device</span></button>}
        {!onPhone() && <small>On the computer choose Sign in with QR Code, then use Link a Device here on your phone.</small>}
      </div>}
      {scan && <QrScan onClose={() => { setScan(false); load() }} toast={toast} />}
      <Box title="This device">
        {mine(here)}
        {others.length > 0 && <button type="button" className="set-row set-pick danger" onClick={endOthers}><span className="set-text">Sign Out All Other Devices<small>Signs you out everywhere except here</small></span></button>}
      </Box>
      <Box title="Active devices">
        {list === null && <div className="set-row"><span className="set-text muted">Loading…</span></div>}
        {list && !others.length && <div className="set-row"><span className="set-text muted">No other devices</span></div>}
        {kinds.map(group)}
      </Box>
      <Box title="Sign out old devices by itself" note="A device that has not opened RoarMe for this long is signed out by itself.">
        <div className="set-row set-col">
          <span className="set-text">If Inactive For</span>
          <Lens className="seg" dep={days}>{[[30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']].map(([v, t]) => <button key={v} type="button" className={days === v ? 'on' : ''} onClick={() => setDays(v)}>{t}</button>)}</Lens>
        </div>
      </Box>
    </>
  )
}

// what Reset Appearance puts back
const LOOK_KEYS = ['toy', 'footWords', 'theme', 'mode', 'accent', 'accentHex', 'myBubble', 'theirBubble', 'bubbleR', 'chatTheme', 'font', 'textSize', 'uiText', 'listPanel', 'listPanelOp', 'listPanelFill', 'listPanelGrain', 'contactShape', 'listShape', 'density', 'radius', 'compact', 'background', 'appBackground', 'appWallStrength', 'accentOpacity', 'wallStrength', 'glassBubbles', 'motion', 'focusRings', 'lite']
const hasChatWalls = () => { try { return Object.keys(JSON.parse(localStorage.getItem('roarme-walls') || '{}')).length > 0 } catch { return false } }
// the size of every letter in RoarMe (Alex, 13 Nov): the number follows the hand, the app changes when the hand lets go,
// so the slider does not move under the finger while it is dragged
function AppTextSize({ p }) {
  const at = Math.min(130, Math.max(85, Number(p.uiText) || 100))
  const [v, setV] = useState(at)
  useEffect(() => setV(at), [at])
  return (
    <div className="set-row set-col">
      <span className="set-text">App Text Size<small>{`${v}%`}</small><small>All of RoarMe's letters; it changes when you let go</small></span>
      <div className="set-size">
        <small>A</small>
        <Slide min={85} max={130} step={5} value={at} onChange={setV} onDone={(n) => setPrefs({ uiText: n })} aria-label="App Text Size" />
        <b>A</b>
      </div>
    </div>
  )
}

// the little chat that shows what changes under it
function LookPreview({ p }) {
  const look = wallLook(p.background, useWalls(true), p.wallStrength)
  return (
    <div className="apx-pvbox" aria-hidden="true">
      <div className={`set-preview live apx-all${p.compact ? ' compact' : ''}`} data-bg={look['data-bg']} data-img={look['data-img']} data-own={look['data-own']} data-wop={look['data-wop']} style={{ ...look.style, '--fs': `${TEXT_SIZES[p.textSize] || 14.5}px` }}>
        <span className="pv-head"><i className="pv-ava">GK</i><span><b>Giorgos</b><small>online</small></span></span>
        <span className="pv">Are we shooting at 10?</span>
        <span className="pv mine">Yes, on set at 10 👍</span>
        <span className="pv-compose"><span>Write a message…</span><i /></span>
        <span className="apx-pvlist"><i className="apx-pvav">NS</i><span><b>Night Shoot</b><small>Nefeli: Call sheet is up</small></span><em>3</em></span>
        <span className="apx-pvfoot"><i className="on" /><i /><i /><i /></span>
      </div>
    </div>
  )
}

// one wallpaper for the chats and the whole app (Alex, 19 Nov); a chat can have its own from its ⋯ menu
function WallpaperPage({ p, toast }) {
  return (
    <>
      {!MAIL_APP && <LookPreview p={p} />}
      <div className="apx-one"><Box><div className="set-row set-col"><WallTiles value={p.background} toast={toast} onPick={(k) => setPrefs({ background: k })} /></div></Box></div>
    </>
  )
}

function Appearance({ p, toast, me, setMe }) {
  const toyNow = TOYS.some(([k]) => k === p.toy) ? p.toy : '' // a toy that was taken out counts as Off
  const [icon, setIcon] = useAppIcon()
  const [accentPick, setAccentPick] = useState(false)
  // B&W wears a plain white (black by Night) wallpaper; the one worn before comes back with any other colour (17 Dec)
  const pickAccent = (patch) => {
    const toBw = patch.accent === 'h-bw', wasBw = p.accent === 'h-bw'
    if (toBw && !wasBw) setPrefs({ ...patch, bwBack: p.background || '', bwWas: [p.accent, p.accentHex || ''], background: 'white' })
    else if (!toBw && wasBw) setPrefs({ ...patch, background: p.bwBack || startPrefs().background, bwBack: '' })
    else setPrefs(patch)
  }
  // B&W stands among the Toys too (Alex, 27 Dec: "put the black and white theme here"): the same look as the colour's dot, one
  // choice of four, so Off and Claws bring back the colour and the wallpaper worn before it
  const narrow = window.matchMedia('(max-width: 760px)').matches
  const handWord = (k, en) => { const t = tr(k); return t === k ? en : t } // 'Left' alone means what remains, in our dictionaries
  const toyOn = toyNow || (p.accent === 'h-bw' ? 'bw' : '')
  const pickToy = (k) => {
    if (k === toyOn) return
    if (k === 'bw') { pickAccent({ accent: 'h-bw', accentHex: '', toy: '' }); return }
    const [accent, accentHex] = p.bwWas || [startPrefs().accent, startPrefs().accentHex]
    if (p.accent === 'h-bw') pickAccent({ accent, accentHex, toy: k })
    else setPrefs({ toy: k })
  }
  // one page, no tabs (Alex, 22 Nov, version A of https://claude.ai/artifact/C7LfJgv4JLwTeQh9iJdekw): one preview on top
  // shows everything changed under it, then three small boxes, Colour, Messages and App
  const pickName = (c) => saveMe(me, setMe, { name_color: c }).then((e) => toast(e || 'Saved'))
  // Day and Night as a small capsule right under the preview, no title of its own (Alex, 22 Nov: "centred and compact")
  const modeRow = (
    <div className="set-row apx-mode" aria-label="Day and Night">
      <Lens className="seg" dep={`${p.mode}${p.theme}`}>{[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']].map(([k, l]) => <button key={k} type="button" className={p.mode === k ? 'on' : ''} onClick={(e) => revealFrom(e, () => { applyMode(k)(); setPrefs({ mode: k }) })}>{l}</button>)}</Lens>
    </div>
  )
  return (
    <>
      {!MAIL_APP && <LookPreview p={p} />}
      <div className="apx-one">
          <Box title="Colour">
            {modeRow}
            {/* one colour (Alex, 19 Nov): it paints one's own messages, Send and the buttons; Message Colours, Accent
                Opacity and Glass Look are gone */}
            <div className="set-row set-col apx-colour">
              <span className="apx-cap">Colour</span>
              <div className="accents halo-accents">
                <button type="button" className={`acc acc-halo${!HALO_ACCENTS.some(([k]) => k === p.accent) && !(p.accent === 'h-custom' && p.accentHex) ? ' on' : ''}`} style={{ '--c': '#f47318', background: 'linear-gradient(135deg, #ff9a3c, #f47318)' }} title="Orange" onClick={() => pickAccent({ accent: '', accentHex: '' })}><small>Orange</small></button>
                {HALO_ACCENTS.map(([k, l, c, , [x, y]]) => <button key={k} type="button" className={`acc acc-halo${p.accent === k ? ' on' : ''}`} style={{ '--c': c, background: k === 'h-bw' ? 'linear-gradient(135deg, #ffffff 50%, #111113 50%)' : `linear-gradient(135deg, ${x}, ${y})` }} title={l} onClick={() => pickAccent({ accent: k, accentHex: '' })}><small>{l}</small></button>)}
                {/* more plain colours on a computer (Alex, 22 Nov: "spread them on the desktop, and many more, just as basic") */}
                {MORE_COLOURS.map((h) => <button key={h} type="button" className={`acc acc-halo acc-more${p.accent === 'h-custom' && (p.accentHex || '').toLowerCase() === h ? ' on' : ''}`} style={{ '--c': h, background: h }} title={h.toUpperCase()} onClick={() => pickAccent({ accent: 'h-custom', accentHex: h })} />)}
                <button type="button" className={`acc acc-halo acc-any${p.accent === 'h-custom' && p.accentHex && !(window.matchMedia?.('(min-width: 761px) and (pointer: fine)').matches && MORE_COLOURS.includes(p.accentHex.toLowerCase())) ? ' on' : ''}`} style={p.accent === 'h-custom' && p.accentHex ? { '--c': p.accentHex, background: p.accentHex } : { '--c': '#8a8a96' }} title="Any colour" onClick={() => setAccentPick(true)}><small>Any colour</small></button>
                {accentPick && <ColorPick title="Colour" value={p.accent === 'h-custom' && p.accentHex ? p.accentHex.toUpperCase() : '#3AA7E8'} onSet={(h) => pickAccent({ accent: 'h-custom', accentHex: h })} onClose={() => setAccentPick(false)} />}
              </div>
            </div>
            {!MAIL_APP && <div className="set-row set-col apx-name">
              <span className="set-text">Name Colour<small>How your name shows to others in groups</small></span>
              <div className="accents">
                <button type="button" className={`acc acc-auto${!me.name_color ? ' on' : ''}`} title="Automatic" onClick={() => pickName('')}><small>Auto</small></button>
                {/* the second, lighter green is not offered (Alex, 12 Nov); names still take it by themselves */}
                {NAME_COLORS.filter((c) => c !== '#aed581').map((c) => <button key={c} type="button" className={`acc${me.name_color === c ? ' on' : ''}`} style={{ '--c': c }} onClick={() => pickName(c)}><small>{c}</small></button>)}
              </div>
            </div>}
          </Box>
          {!MAIL_APP && <Box title="Messages">
            <div className="set-row set-col">
              <span className="set-text">Message Text Size<small>{`${TEXT_SIZES[p.textSize] || 14.5} px`}</small></span>
              <div className="set-size">
                <small>A</small>
                <Slide min={0} max={TEXT_SIZES.length - 1} step={1} value={p.textSize} onChange={(n) => setPrefs({ textSize: n })} aria-label="Text Size" />
                <b>A</b>
              </div>
            </div>
            <Switch on={p.compact} set={(v) => setPrefs({ compact: v })}>Compact Messages</Switch>
            {/* Message Corners back (Alex, 21 Nov: "where did the squaring of the bubble's corners go?"): square at the left, round at the right */}
            <div className="set-row set-col">
              <span className="set-text">Message Corners<small>{p.bubbleR ? (p.bubbleR <= 1 ? 'Square' : `${p.bubbleR} px`) : "The theme's own"}</small></span>
              <Slide min={1} max={25} step={1} value={p.bubbleR || 17} onChange={(n) => setPrefs({ bubbleR: n })} aria-label="Message Corners" />
              <span className="range-labels"><small>Square</small><small>Round</small></span>
              {!!p.bubbleR && <button type="button" className="pill-btn corners-own" onClick={() => setPrefs({ bubbleR: 0 })}>Theme's Own</button>}
            </div>
          </Box>}
          <Box title="App">
            <AppTextSize p={p} />
            <div className="set-row apx-line">
              <span className="set-text">Font</span>
              <select className="input set-select" value={p.font || 'system'} onChange={(e) => setPrefs({ font: e.target.value })}>{FONTS.map(([k, l, f]) => <option key={k} value={k} style={{ fontFamily: f }}>{l}</option>)}</select>
            </div>
            <div className="set-row apx-line">
              <span className="set-text">Spacing</span>
              <Lens className="seg" dep={p.density || 'standard'}>{[['relaxed', 'Relaxed'], ['standard', 'Standard'], ['tight', 'Tight']].map(([k, l]) => <button key={k} type="button" className={(p.density || 'standard') === k ? 'on' : ''} onClick={() => setPrefs({ density: k })}>{l}</button>)}</Lens>
            </div>
            {/* Contacts: Plain or Capsule only (Alex, 19 Nov) */}
            {!MAIL_APP && <div className="set-row apx-line">
              <span className="set-text">Contacts</span>
              <Lens className="seg" dep={p.contactShape === 'plain' || !p.contactShape ? 'plain' : 'pill'}>{[['plain', 'Plain'], ['pill', 'Capsule']].map(([k, l]) => <button key={k} type="button" className={((p.contactShape || 'plain') === 'plain' ? 'plain' : 'pill') === k ? 'on' : ''} onClick={() => setPrefs({ contactShape: k })}>{l}</button>)}</Lens>
            </div>}
            <Switch on={p.footWords !== false} set={(v) => setPrefs({ footWords: v })} hint="The words under the icons of the menu">Menu Labels</Switch>
            {narrow && (
              <div className="set-row set-col ohm-set">
                <span className="set-text">One-Hand Mode<small>Brings the buttons at the top down, by your thumb</small></span>
                <Lens className="seg" dep={p.oneHand || 'off'}>{[['', 'Off'], ['right', handWord('Right Hand', 'Right')], ['left', handWord('Left Hand', 'Left')]].map(([k, l]) => <button key={k || 'off'} type="button" className={(p.oneHand || '') === k ? 'on' : ''} onClick={() => setPrefs({ oneHand: k })}>{l}</button>)}</Lens>
              </div>
            )}
            {/* Smooth Animations is always on, no switch (Alex, 22 Nov: "let it be smooth, give no choice") */}
          </Box>
          {!MAIL_APP && <Box title="Toys">
            <div className="set-row toy-pick"><Lens className="seg" dep={toyOn || 'off'}>{[TOYS[0], ['bw', 'B&W'], ...TOYS.slice(1)].map(([k, l]) => <button key={l} type="button" className={toyOn === k ? 'on' : ''} onClick={() => pickToy(k)}>{l}</button>)}</Lens></div>
          </Box>}
          {icon !== null && <Box title="App Icon"><AppIcons name={icon} setName={setIcon} toast={toast} /></Box>}
      </div>
    </>
  )
}

// Reset All Settings (Alex, 26 Nov: "a reset somewhere in Settings that takes you to the first settings in everything"):
// the look, notifications and sounds, chats, Data and Storage, calls and ROARMAIL's settings go back to how RoarMe starts,
// for this account on this device. Kept: the language, the folders (their order, names, hidden ones), the one-time
// moves of old settings, and everything that is not a setting (chats, contacts, accounts, mail accounts, the passcode).
const RESET_KEEP = ['lang', 'folderOrder', 'folderNames', 'hiddenFolders', 'folderExtra', 'folderTags', 'pro']
function ResetAll({ p, toast }) {
  const first = startPrefs()
  const go = async () => {
    if (!(await sure('Reset all settings? The look, notifications and sounds, chats, data and mail settings go back to how RoarMe starts. Your chats, contacts, folders and accounts stay.'))) return
    let raw = {}; try { raw = JSON.parse(localStorage.getItem('roarme-prefs') || '{}') || {} } catch { /* private window */ }
    const start = startPrefs(), next = { ...start }
    for (const [k, v] of Object.entries(raw)) if (RESET_KEEP.includes(k) || !(k in start)) next[k] = v
    try { localStorage.setItem('roarme-prefs', JSON.stringify(next)); localStorage.removeItem('roarme-walls') } catch { /* private window */ }
    window.dispatchEvent(new Event('roarme-prefs'))
    import('./mail.jsx').then((m) => m.resetMailPrefs()).catch(() => {})
    syncPushSound()
    toast('All settings are back to how RoarMe starts')
  }
  return (
    <Box note={MAIL_APP ? '' : "The look, notifications and sounds, chats, Data and Storage, and calls go back to how RoarMe starts. The language, your folders, chats, contacts and accounts stay as they are."}>
      {/* the look back to how RoarMe starts (Alex, 9 Nov); every chat's own wallpaper goes too */}
      <button type="button" className="set-row set-pick danger" disabled={LOOK_KEYS.every((k) => JSON.stringify(p[k]) === JSON.stringify(first[k])) && !hasChatWalls()} onClick={async () => {
        if (!(await sure('Reset the look of RoarMe on this device?'))) return
        setPrefs(Object.fromEntries(LOOK_KEYS.map((k) => [k, first[k]])))
        try { localStorage.removeItem('roarme-walls') } catch { /* private window */ }
        toast('The look is back to how RoarMe starts')
      }}><span className="set-text">Reset Appearance</span></button>
      {!MAIL_APP && <button type="button" className="set-row set-pick danger" onClick={go}><span className="set-text">Reset All Settings</span></button>}
    </Box>
  )
}

function Language() {
  const ui = lang()
  const setUi = (k) => { if (k === ui) return; setPrefs({ lang: k }); setTimeout(() => window.location.reload(), 150) }
  return (
    <>
      <Box title="Interface language" note="RoarMe restarts in the language you pick.">
        {UI_LANGS.map(([k, a, b]) => <Check key={k} on={ui === k} onClick={() => setUi(k)}><span data-raw="">{b}</span><small data-raw="">{a}</small></Check>)}
      </Box>
    </>
  )
}

/* the ready-made folders: name, icon, what they hold. They can be renamed, and all but All deleted (Alex, 16 Oct) */
const READY_FOLDERS = {
  all: ['All', I.chats, 'Every chat'],
  unread: ['Unread', I.unread, 'Chats with unread messages'],
  groups: ['Groups', I.people, 'Every group'],
  archived: ['Archived', I.archive, 'Chats you archived'],
}
function ReadyFolderEdit({ id, p, onDone, toast }) {
  const [name, setName] = useState(p.folderNames?.[id] || READY_FOLDERS[id][0])
  const keep = (v) => {
    setName(v)
    const names = { ...(p.folderNames || {}) }
    if (v.trim() && v.trim() !== READY_FOLDERS[id][0]) names[id] = v.trim(); else delete names[id]
    setPrefs({ folderNames: names })
  }
  const remove = async () => {
    if (!(await sure(`Delete the folder ${name.trim() || READY_FOLDERS[id][0]}? The chats in it stay.`))) return
    setPrefs({ hiddenFolders: [...new Set([...(p.hiddenFolders || []), id])] })
    toast?.('Folder deleted')
    onDone()
  }
  return (
    <>
      <Box title="Folder name" note={`A ready-made folder: ${READY_FOLDERS[id][2].toLowerCase()}.`}>
        <div className="set-row"><input className="fold-name" value={name} onChange={(e) => keep(e.target.value)} placeholder={READY_FOLDERS[id][0]} maxLength={40} /></div>
      </Box>
      {id !== 'all' && (
        <Box note="It can be brought back from Recommended folders.">
          <button type="button" className="set-row set-pick danger" onClick={remove}><span className="set-text">Delete Folder</span></button>
        </Box>
      )}
    </>
  )
}

/* One folder, like Telegram's folder settings (Alex, 16 Oct): its name, the chats and kinds of chats it
   includes, the chats it leaves out, and Delete. Every change is kept at once; a new folder is kept as soon
   as it has a name. */
function FolderEdit({ id, kit, onDone, toast }) {
  const [fid] = useState(() => (id === 'new' ? crypto.randomUUID() : id))
  const saved = kit.folders.find((f) => f.id === fid)
  const [draft, setDraft] = useState(() => (saved ? { exclude: [], types: {}, ...saved } : { id: fid, name: '', rooms: kit.seed || [], exclude: [], types: {} }))
  const [pick, setPick] = useState(() => (kit.pickNow && id !== 'new' ? 'in' : '')) // 'in' | 'out': the chats picker; an empty folder's Add Chats opens it at once
  const [q, setQ] = useState('')
  const first = useRef(true)
  const marks = useNameMarks(draft.name, (v) => setDraft((d) => ({ ...d, name: v })))
  const [paint, setPaint] = useState(false)
  const [anyPick, setAnyPick] = useState(false)
  useEffect(() => {
    if (first.current) { first.current = false; if (saved) return }
    if (!draft.name.trim()) return
    const clean = { ...draft, name: draft.name.trim() }
    kit.setFolders((list) => (list.some((f) => f.id === fid) ? list.map((f) => (f.id === fid ? clean : f)) : [...list, clean]))
  }, [draft])
  if (id !== 'new' && !saved) return <p className="muted">This folder is gone.</p>
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const roomOf = (rid) => kit.rooms.find((r) => r.room_id === rid)
  const types = draft.types || {}
  const flipChat = (rid, side) => {
    const inn = draft.rooms.includes(rid), out = draft.exclude.includes(rid)
    if (side === 'in') set({ rooms: inn ? draft.rooms.filter((x) => x !== rid) : [...draft.rooms, rid], exclude: draft.exclude.filter((x) => x !== rid) })
    else set({ exclude: out ? draft.exclude.filter((x) => x !== rid) : [...draft.exclude, rid], rooms: draft.rooms.filter((x) => x !== rid) })
  }
  const remove = async () => {
    if (!saved && !draft.name.trim()) { onDone(); return }
    if (!(await sure(`Delete the folder ${draft.name.trim() || ''}? The chats in it stay.`))) return
    kit.setFolders((list) => list.filter((f) => f.id !== fid))
    kit.onDeleted?.(fid)
    toast?.('Folder deleted')
    onDone()
  }
  const chatRow = (rid, side) => {
    const r = roomOf(rid)
    if (!r) return null
    return (
      <div key={rid} className="set-row fold-chat">
        {kit.face(r, 32)}
        <span className="set-text" data-raw="">{kit.titleOf(r)}</span>
        <button type="button" className="fold-x" onClick={() => flipChat(rid, side)} aria-label="Remove" title="Remove">{I.x}</button>
      </div>
    )
  }
  const typeRow = (k, label, ico) => (
    <div key={k} className="set-row fold-chat">
      <span className="fold-type">{ico}</span>
      <span className="set-text">{label}</span>
      <button type="button" className="fold-x" onClick={() => set({ types: { ...types, [k]: false } })} aria-label="Remove" title="Remove">{I.x}</button>
    </div>
  )
  const t = q.trim()
  const list = kit.rooms.filter((r) => !t || foldHas(kit.titleOf(r), t))
  return (
    <>
      <Box title="Folder name">
        <div className="set-row name-row"><input {...marks.inputProps} className={`fold-name${draft.color ? ' fold-tint' : ''}`} style={folderTint(draft.color)} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Folder name" autoFocus={!saved} maxLength={120} />{marks.bar}
          {/* the name's colour (Alex, 23 Nov): one round button beside B I U S opens a small palette */}
          <button type="button" className={`round fold-cbtn${paint ? ' open' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setPaint((v) => !v)} aria-label="Name colour" title="Name colour" aria-expanded={paint}><i style={draft.color ? { background: folderTint(draft.color)['--fc'] } : undefined} /></button>
        </div>
        {paint && (
          <div className="fold-pal" role="group" aria-label="Name colour">
            <button type="button" className={`fold-sw fold-sw-def${!draft.color ? ' on' : ''}`} onClick={() => { set({ color: '' }); setPaint(false) }} title="Default" aria-label="Default"><i /></button>
            {HALO_ACCENTS.map(([k, l, c]) => <button key={k} type="button" className={`fold-sw${draft.color === k ? ' on' : ''}`} style={{ '--c': c }} onClick={() => { set({ color: k }); setPaint(false) }} title={l} aria-label={l}><i /></button>)}
            {/* any colour (Alex, 23 Nov): the rainbow dot opens the same colour window as Appearance's Any colour */}
            <button type="button" className={`fold-sw fold-sw-any${draft.color?.startsWith('#') ? ' on' : ''}`} style={draft.color?.startsWith('#') ? { '--c': draft.color } : undefined} onClick={() => setAnyPick(true)} title="Any colour" aria-label="Any colour"><i /></button>
          </div>
        )}
        {anyPick && <ColorPick title="Colour" value={draft.color?.startsWith('#') ? draft.color.toUpperCase() : '#3AA7E8'} onSet={(h) => { set({ color: h }); setPaint(false) }} onClose={() => setAnyPick(false)} />}
      </Box>
      <Box title="Included chats" note="Choose the chats that will appear in this folder.">
        <button type="button" className="set-row set-pick set-add" onClick={() => { setQ(''); setPick('in') }}><i className="fold-plus">{I.plus}</i><span className="set-text">Add Chats</span></button>
        {types.private && typeRow('private', 'Private chats', I.person)}
        {types.groups && typeRow('groups', 'Groups', I.people)}
        {draft.rooms.map((rid) => chatRow(rid, 'in'))}
      </Box>
      <Box>
        <button type="button" className="set-row set-pick danger" onClick={remove}><span className="set-text">{saved ? 'Delete Folder' : 'Cancel'}</span></button>
      </Box>
      {pick && (
        <Modal title={pick === 'in' ? 'Included chats' : 'Excluded chats'} onClose={() => setPick('')} foot={<button type="button" className="btn btn-main" onClick={() => setPick('')}>Done</button>}>
          <label className="search fold-search">{I.search}<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" autoFocus /></label>
          <div className="people">
            {list.map((r) => {
              const on = (pick === 'in' ? draft.rooms : draft.exclude).includes(r.room_id)
              return (
                <button key={r.room_id} type="button" className="person" onClick={() => flipChat(r.room_id, pick)}>
                  {kit.face(r, 40)}
                  <span className="person-text"><b data-raw="">{kit.titleOf(r)}</b><small>{r.kind === 'group' ? 'Group' : 'Private chat'}</small></span>
                  <span className={`tick${on ? ' on' : ''}`} />
                </button>
              )
            })}
            {!list.length && <p className="muted">Nothing found.</p>}
          </div>
        </Modal>
      )}
    </>
  )
}

/* Drag a folder up or down to change the order of the tabs; a right click on one opens Edit / Delete
   (Alex, 16 Oct). The order is kept in prefs.folderOrder and the chat list's tabs follow it. */
function Folders({ p, folders, onFolders, onFolderMenu }) {
  const [list, setList] = useState(folders)
  const listRef = useRef(list)
  listRef.current = list
  const key = folders.map((f) => `${f.id}:${f.name}:${f.rooms?.length || 0}`).join('|')
  useEffect(() => { if (!drag.current?.moved) setList(folders) }, [key])
  const drag = useRef(null)
  const rowsRef = useRef(null)
  const [dragId, setDragId] = useState('')
  const [dy, setDy] = useState(0)
  useEffect(() => { if (drag.current) drag.current.lock = false }, [list]) // a swap waits for the rows to move
  // slide a folder to the left and Delete shows behind it, like Telegram (Alex, 21 Oct); All cannot go
  const [swipe, setSwipe] = useState({ id: '', x: 0, open: false })
  const DEL_W = 88
  const down = (e, f) => {
    if (e.button !== 0) return
    if (swipe.open && swipe.id !== f.id) setSwipe({ id: '', x: 0, open: false })
    const base = swipe.open && swipe.id === f.id ? -DEL_W : 0
    // on a phone a folder moves up or down only from its grip (Alex, 24 Nov: "the folders do not drag up and down"): the
    // row lets the page scroll (touch-action pan-y), so a vertical slide that starts on it is the page's; the grip takes
    // the finger itself (touch-action none) and the page's scroll is held while it drags
    const grip = e.pointerType === 'mouse' || !!e.target.closest?.('.fold-grip')
    drag.current = { id: f.id, y0: e.clientY, x0: e.clientX, moved: false, side: false, base, grip }
    const hold = (ev) => { if (drag.current?.moved && !drag.current.side) ev.preventDefault() }
    const move = (ev) => {
      const d = drag.current
      if (!d) return
      let off = ev.clientY - d.y0
      const sx = ev.clientX - d.x0
      if (d.side) { ev.preventDefault(); setSwipe({ id: d.id, x: Math.max(-DEL_W - 30, Math.min(0, d.base + sx)), open: false }); return }
      if (!d.moved && f.id !== 'all' && Math.abs(sx) > 8 && Math.abs(sx) > Math.abs(off) * 1.2) { d.side = true; d.moved = true; return }
      if (!d.moved) { if (Math.abs(off) < 6) return; if (!d.grip) { up(); return } d.moved = true; setDragId(d.id) }
      ev.preventDefault()
      if (d.lock) { setDy(off); return }
      // pass a neighbour's middle and the two swap places
      const rows = [...(rowsRef.current?.querySelectorAll('[data-fid]') || [])]
      const at = rows.findIndex((r) => r.dataset.fid === d.id)
      const next = rows[at + 1], prev = rows[at - 1]
      if ((next && off > next.offsetHeight / 2) || (prev && off < -prev.offsetHeight / 2)) d.lock = true
      if (next && off > next.offsetHeight / 2) { d.y0 += next.offsetHeight; off -= next.offsetHeight; setList((l) => { const n = [...l]; const i = n.findIndex((x) => x.id === d.id); [n[i], n[i + 1]] = [n[i + 1], n[i]]; return n }) }
      else if (prev && off < -prev.offsetHeight / 2) { d.y0 -= prev.offsetHeight; off += prev.offsetHeight; setList((l) => { const n = [...l]; const i = n.findIndex((x) => x.id === d.id); [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n }) }
      setDy(off)
    }
    const up = () => {
      window.removeEventListener('touchmove', hold)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const d = drag.current
      setDragId(''); setDy(0)
      if (d?.side) {
        setSwipe((w) => (w.x < -DEL_W / 2 ? { id: d.id, x: -DEL_W, open: true } : { id: '', x: 0, open: false }))
        setTimeout(() => { drag.current = null }, 0)
        return
      }
      if (d?.moved) {
        setPrefs({ folderOrder: listRef.current.map((x) => x.id) })
        setTimeout(() => { drag.current = null }, 0) // the click that ends a drag opens nothing
      } else drag.current = null
    }
    window.addEventListener('touchmove', hold, { passive: false })
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  return (
    <>
      <Box title="Folders" note={onPhone() ? 'Drag a folder to change the order of the tabs. Tap one to edit it.' : 'Drag a folder to change the order of the tabs. Click one to edit it, right click for more.'}>
        <div ref={rowsRef} className="fold-rows">
        {list.map((f) => {
          const sx = swipe.id === f.id ? swipe.x : 0
          return (
          <div key={f.id} data-fid={f.id} className={`fold-swipe${dragId === f.id ? ' dragging' : ''}`} style={dragId === f.id ? { transform: `translateY(${dy}px)` } : undefined}>
          {sx < 0 && <button type="button" className="fold-del" style={{ width: Math.max(DEL_W, -sx) }} onClick={() => { setSwipe({ id: '', x: 0, open: false }); onFolders(`delete:${f.id}`) }}>{I.trash}<span>Delete</span></button>}
          <button type="button" className={`set-row set-pick fold-row${f.custom ? '' : ' set-fixed'}${dragId === f.id ? ' dragging' : ''}`} style={sx ? { transform: `translateX(${sx}px)`, transition: drag.current?.side ? 'none' : undefined } : undefined}
            onPointerDown={(e) => down(e, f)}
            onContextMenu={(e) => { e.preventDefault(); onFolderMenu?.(f, e) }}
            onClick={() => { if (drag.current?.moved) return; if (swipe.open) { setSwipe({ id: '', x: 0, open: false }); return } onFolders(`folder:${f.id}`) }}>
            <span className="fold-grip" aria-hidden="true">{svg(<><circle cx="9" cy="6" r="1.2" /><circle cx="15" cy="6" r="1.2" /><circle cx="9" cy="12" r="1.2" /><circle cx="15" cy="12" r="1.2" /><circle cx="9" cy="18" r="1.2" /><circle cx="15" cy="18" r="1.2" /></>)}</span>
            <span className="fold-ico">{f.id === 'all' ? I.chats : f.id === 'unread' ? I.unread : f.id === 'groups' ? I.people : f.id === 'archived' ? I.archive : f.id === 'mail' ? MAIL_I.mail : I.folder}</span>
            <span className="set-text">{f.id === 'projects' ? <span className="tab-gold"><b>PRO</b><i>JECTS</i></span> : f.id === 'mail' ? <MailWord /> : f.color ? <span className="fold-tint" style={folderTint(f.color)}>{f.name}</span> : f.name}{f.custom && <small>{`${f.rooms.length} chat${f.rooms.length === 1 ? '' : 's'}`}</small>}</span>
            {f.custom && <><i className="fold-dot" style={{ background: colorOf(f.id) }} /><i className="set-chev">{I.right}</i></>}
          </button>
          </div>
          )
        })}
        </div>
        <button type="button" className="set-row set-pick set-add" onClick={() => onFolders('newfolder')}><span className="set-text">Add a Custom Folder</span><i className="set-chev">{I.right}</i></button>
      </Box>
      {(p.hiddenFolders || []).length > 0 && (
        <Box title="Recommended folders" note="Ready-made folders you deleted. Add one to bring it back.">
          {(p.hiddenFolders || []).filter((id) => READY_FOLDERS[id]).map((id) => (
            <div key={id} className="set-row">
              <span className="fold-ico">{READY_FOLDERS[id][1]}</span>
              <span className="set-text">{p.folderNames?.[id] || READY_FOLDERS[id][0]}<small>{READY_FOLDERS[id][2]}</small></span>
              <button type="button" className="btn btn-sm" onClick={() => setPrefs({ hiddenFolders: (p.hiddenFolders || []).filter((x) => x !== id) })}>Add</button>
            </div>
          ))}
        </Box>
      )}
      <Box><Switch on={!!p.folderAlone} set={(v) => setPrefs({ folderAlone: v })} hint="An unread chat shows only in Unread, a chat you put in a folder only there, a group only in Groups; All keeps the rest">Each Chat in One Folder</Switch></Box>
      <Box><Switch on={p.folderTags} set={(v) => setPrefs({ folderTags: v })} hint="The folder names of each chat, in the chat list">Show Folder Tags</Switch></Box>
    </>
  )
}

// the accounts on this device (Alex, 26 Nov, from Telegram's Settings): the one in use with a tick, the others a tap
// away (accounts.js switchAccount), and Add Account while there is room
const ADD_ACC_I = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{FULL.addPerson}</svg>
function AccountsBox({ me }) {
  const [list, setList] = useState(accounts)
  useMePro()
  const [busy, setBusy] = useState('')
  useEffect(() => { const f = () => setList(accounts()); window.addEventListener('roarme-accounts', f); return () => window.removeEventListener('roarme-accounts', f) }, [])
  const rows = [...list].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0))
  return (
    <div className="set-box set-accs">
      {rows.map((a) => {
        const mine = a.id === me.id
        const name = mine ? nameOf(me) : a.name || (a.username ? '@' + a.username : a.email)
        return (
          <button key={a.id} type="button" className={`set-row set-pick set-acc${mine ? ' on' : ''}`} disabled={!!busy && !mine}
            onClick={() => { if (mine) return; setBusy(a.id); switchAccount(a.id) }}>
            <Avatar src={mine ? me.avatar_url : a.avatar} name={name} size={30} />
            <span className="set-text">{name}{!mine && a.username && <small>@{a.username}</small>}</span>
            {mine ? <i className="set-tick">{I.check}</i> : busy === a.id ? <i className="set-acc-wait" /> : null}
          </button>
        )
      })}
      {roomForAccount() && (
        <button type="button" className="set-row set-pick set-acc-add" disabled={!!busy} onClick={() => { setBusy('add'); addAccount() }}>
          <span className="nav-ico set-acc-plus">{ADD_ACC_I}</span><span className="set-text">Add Account</span>
        </button>
      )}
    </div>
  )
}
