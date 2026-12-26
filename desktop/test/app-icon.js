// Runs on a Mac (desktop.yml, on a pull request): every App Icon is there and goes on the Dock. ROAR_SHOT: a folder for a picture.
const { app, nativeImage, BrowserWindow } = require('electron')
const { execFileSync } = require('child_process')
const path = require('path')
const icon = require('../appIcon')
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 500, height: 300, title: 'RoarMe' })
  // the usual one is drawn at the start as well, not left to macOS
  let drawn = 0; const dock = app.dock.setIcon.bind(app.dock); app.dock.setIcon = (i) => { drawn++; dock(i) }
  icon.set(''); if (drawn !== 1) throw new Error('the usual icon was not drawn at the start')
  for (const n of [...icon.NAMES, '']) {
    const i = nativeImage.createFromPath(path.join(__dirname, '..', 'icons', `${n || 'Classic'}.png`))
    if (i.isEmpty() || i.getSize().width !== 512) throw new Error(`no picture: ${n}`)
    if (icon.set(n) !== n) throw new Error(`not set: ${n}`)
  }
  if (icon.set('../../etc') !== '') throw new Error('a name that is not ours')
  icon.set('Gummy')
  await new Promise((ok) => setTimeout(ok, 2500))
  if (process.env.ROAR_SHOT) try { execFileSync('screencapture', ['-x', path.join(process.env.ROAR_SHOT, 'dock-gummy.png')]) } catch (e) { console.log('no picture', e.message.slice(0, 80)) }
  w.destroy(); console.log('app icons: all well'); app.exit(0)
}).catch((e) => { console.error('FAILED:', e.message); app.exit(1) })
app.on('window-all-closed', () => {})
