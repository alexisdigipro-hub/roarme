// RoarMe updates itself (Alex, 18 Oct: "something you press and it updates, without downloading by hand").
// The app looks at the newest GitHub release itself, downloads the right installer in the background, and when it
// is ready the page shows "Restart to update". Restarting (or simply quitting) swaps the app for the new one:
// on a Mac a small script waits for RoarMe to close, copies the new RoarMe.app over the old one and opens it; on
// Windows the installer runs silently and opens RoarMe again. If the app cannot be replaced where it sits (a
// folder it may not write to), the downloaded installer is opened instead, as before.
const { app, BrowserWindow, Notification, net, shell } = require('electron')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const REPO = 'alexisdigipro-hub/roarme'
const EVERY = 2 * 3600e3

let state = { status: 'idle', version: '', progress: 0, error: '' }
let file = ''
let timer = null
let busy = false
let notified = ''
let hook = null // main.js: the menu bar's paw shows the update too (1.4.10)

const send = (patch) => {
  state = { ...state, ...patch }
  BrowserWindow.getAllWindows().forEach((w) => { try { w.webContents.send('roar:update', state) } catch { /* closing */ } })
  if (hook) try { hook(state) } catch { /* no menu */ }
}
const newer = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}
// the installer for this computer among the release's files
const pick = (assets) => {
  const re = process.platform === 'win32' ? /Windows-Setup\.exe$/
    : process.arch === 'arm64' ? /Mac-arm64\.dmg$/ : /Mac-x64\.dmg$/
  const list = assets.filter((a) => re.test(a.name))
  return list.find((a) => /\d+\.\d+\.\d+/.test(a.name)) || list[0] || null
}
const dir = () => path.join(app.getPath('userData'), 'updates')

async function check() {
  if (!app.isPackaged || busy || state.status === 'ready') return state
  busy = true
  try {
    send({ status: 'checking', error: '' })
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'RoarMe' } })
    if (!r.ok) throw new Error(`GitHub ${r.status}`)
    const d = await r.json()
    const version = (String(d.name || '').match(/(\d+\.\d+\.\d+)/) || [])[1] || ''
    if (!version || !newer(version, app.getVersion())) { send({ status: 'idle', version: '' }); return state }
    const asset = pick(d.assets || [])
    if (!asset) { send({ status: 'idle', version: '' }); return state }
    fs.mkdirSync(dir(), { recursive: true })
    // anything older left from before goes
    for (const f of fs.readdirSync(dir())) if (!f.includes(version)) { try { fs.rmSync(path.join(dir(), f), { force: true, recursive: true }) } catch { /* in use */ } }
    const target = path.join(dir(), asset.name.includes(version) ? asset.name : `${version}-${asset.name}`)
    if (!(fs.existsSync(target) && fs.statSync(target).size === asset.size)) {
      send({ status: 'downloading', version, progress: 0 })
      const res = await net.fetch(asset.browser_download_url, { headers: { 'User-Agent': 'RoarMe' } })
      if (!res.ok || !res.body) throw new Error(`download ${res.status}`)
      const total = Number(res.headers.get('content-length')) || asset.size || 0
      const part = `${target}.part`
      const out = fs.createWriteStream(part)
      const reader = res.body.getReader()
      let got = 0, last = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        got += value.length
        if (!out.write(Buffer.from(value))) await new Promise((ok) => out.once('drain', ok))
        const p = total ? Math.floor((got / total) * 100) : 0
        if (p !== last) { last = p; send({ progress: p }) }
      }
      await new Promise((ok, bad) => { out.end(); out.on('finish', ok); out.on('error', bad) })
      if (asset.size && fs.statSync(part).size !== asset.size) throw new Error('incomplete download')
      fs.renameSync(part, target)
    }
    file = target
    send({ status: 'ready', version, progress: 100 })
    if (notified !== version && Notification.isSupported()) {
      notified = version
      const n = new Notification({ title: `RoarMe ${version} is ready`, body: 'Restart RoarMe to update. It takes a few seconds.' })
      n.on('click', () => { BrowserWindow.getAllWindows()[0]?.show() })
      n.show()
    }
  } catch (e) {
    send({ status: 'error', error: String(e?.message || e) })
  } finally {
    busy = false
  }
  return state
}

// where this RoarMe.app lives (…/RoarMe.app/Contents/MacOS/RoarMe)
const macBundle = () => path.resolve(path.dirname(process.execPath), '..', '..')
const canReplace = (bundle) => {
  if (!/\.app$/.test(bundle) || bundle.includes('/Volumes/') || bundle.includes('AppTranslocation')) return false
  try { fs.accessSync(path.dirname(bundle), fs.constants.W_OK); fs.accessSync(bundle, fs.constants.W_OK); return true } catch { return false }
}

/* swap the app for the downloaded one; relaunch after a restart, not after a quit */
function install(relaunch) {
  if (state.status !== 'ready' || !file || !fs.existsSync(file)) return false
  if (process.platform === 'darwin') {
    const bundle = macBundle()
    if (!canReplace(bundle)) { shell.openPath(file); return false }
    const script = path.join(dir(), 'swap.sh')
    fs.writeFileSync(script, MAC_SWAP, { mode: 0o755 })
    spawn('/bin/bash', [script, String(process.pid), file, bundle, relaunch ? '1' : '0'], { detached: true, stdio: 'ignore' }).unref()
  } else if (process.platform === 'win32') {
    spawn(file, relaunch ? ['/S', '--force-run'] : ['/S'], { detached: true, stdio: 'ignore' }).unref()
  } else return false
  state = { ...state, status: 'installing' }
  return true
}

// waits for RoarMe to close, puts the new RoarMe.app in place of the old (the old stays if anything fails or the new one's
// signature does not hold), opens it. Since 1.5.4 the app is signed with Developer ID and notarized by Apple, so
// nothing about the downloaded app is changed by hand (the old line that cleared Apple's quarantine mark is gone)
const MAC_SWAP = `#!/bin/bash
PID="$1"; DMG="$2"; APP="$3"; RELAUNCH="$4"
for i in $(seq 1 100); do kill -0 "$PID" 2>/dev/null || break; sleep 0.2; done
# a version that needs a newer macOS than this Mac has is never put in place of one that works (22 Dec 2026)
runs_here() {
  NEED="$(/usr/libexec/PlistBuddy -c 'Print :LSMinimumSystemVersion' "$1/Contents/Info.plist" 2>/dev/null)"; HAVE="$(sw_vers -productVersion)"
  [ -z "$NEED" ] || [ "$(printf '%s\\n%s\\n' "$NEED" "$HAVE" | sort -t. -k1,1n -k2,2n -k3,3n | head -1)" = "$NEED" ]
}
MNT="$(mktemp -d /tmp/roarme-update.XXXXXX)"
if hdiutil attach -nobrowse -readonly -noautoopen -mountpoint "$MNT" "$DMG" >/dev/null 2>&1; then
  SRC="$(ls -d "$MNT"/*.app 2>/dev/null | head -1)"
  if [ -n "$SRC" ] && ditto "$SRC" "$APP.new" && [ -x "$APP.new/Contents/MacOS/RoarMe" ] && codesign --verify --deep --strict "$APP.new" 2>/dev/null && runs_here "$APP.new"; then
    rm -rf "$APP.old" && mv "$APP" "$APP.old" && mv "$APP.new" "$APP" && rm -rf "$APP.old"
    [ -d "$APP" ] || mv "$APP.old" "$APP"
    rm -f "$DMG"
  else
    rm -rf "$APP.new"
  fi
  hdiutil detach "$MNT" -quiet -force >/dev/null 2>&1
fi
rmdir "$MNT" 2>/dev/null
[ "$RELAUNCH" = "1" ] && open "$APP"
exit 0
`

// restart into the new version now (the page's Restart to update and the paw's menu)
function restart(onQuitting) {
  if (!install(true)) return false
  onQuitting()
  setTimeout(() => app.quit(), 200)
  return true
}

function start(ipcMain, onQuitting, onState) {
  hook = onState || null
  ipcMain.handle('roar:update-state', () => state)
  ipcMain.handle('roar:update-check', () => check())
  ipcMain.handle('roar:update-install', () => restart(onQuitting))
  // quitting with an update waiting installs it (no reopening)
  app.on('will-quit', () => { if (state.status === 'ready') install(false) })
  setTimeout(check, 15e3)
  timer = setInterval(check, EVERY)
}

module.exports = { start, check, restart, getState: () => state, MAC_SWAP }
