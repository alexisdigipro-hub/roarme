// App Icon on the computer (Alex, 25 Dec 2026: "I want my icon to change on the MacBook too"): the one picked in Settings >
// Appearance goes on the Dock (Mac) or the window and the taskbar (Windows), and again at every start. Only a name comes from the page, and only
// one of icons/. The app file itself is never touched (it is signed, and the updater checks that): closed, the Dock shows
// the usual icon until RoarMe opens again.
const { app, BrowserWindow, nativeImage } = require('electron')
const path = require('path')

const NAMES = ['Mane', 'Gummy', 'Lava', 'Chrome', 'LionEye', 'Slime', 'Sixties', 'Balloon', 'Claws', 'ClawsWhite', 'ClawsMono', 'ClawsLight', 'ClawsRed', 'Leopard', 'Roar', 'Thermal']
// On a Mac the usual icon is drawn too (null = nothing drawn yet): macOS makes the app file's own icon a little smaller, so without
// this it changed size between picking Classic and the next start (Alex, 26 Dec 2026)
let now = process.platform === 'darwin' ? null : ''
const known = (n) => (NAMES.includes(n) ? n : '')
const image = (n) => nativeImage.createFromPath(path.join(__dirname, 'icons', `${n || 'Classic'}.png`))

function set(name) {
  const n = known(name)
  if (n === now) return n
  const img = image(n)
  if (img.isEmpty()) return now || ''
  if (process.platform === 'darwin') app.dock.setIcon(img)
  else for (const w of BrowserWindow.getAllWindows()) w.setIcon(img)
  now = n
  return n
}
// a window made later (Windows) takes the picked icon too
app.on('browser-window-created', (_e, w) => { if (now && process.platform !== 'darwin') w.setIcon(image(now)) })

module.exports = { set, known, NAMES }
