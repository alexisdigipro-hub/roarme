// Runs on a Mac (desktop.yml, on a pull request): the page's own window buttons, in a real window with the app's own preload.
// The system's three go and come back, and each of ours does its work. ROAR_SHOT: a folder for pictures of the window.
const { app, BrowserWindow } = require('electron')
const { execFileSync } = require('child_process')
const path = require('path')
const { watch } = require('../winButtons')
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const until = async (name, fn) => { for (let i = 0; i < 60; i++) { if (fn()) { console.log('ok', name); return } await wait(200) } throw new Error(name) }
const page = (n) => `data:text/html,<title>${n}</title><body style="margin:0;background:%23dcebf5"><p style="margin:80px">${n}</p>`
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 700, height: 500, x: 60, y: 60, titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 22, y: 13 }, webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, '..', 'preload.js') } })
  const seen = []
  const real = w.setWindowButtonVisibility.bind(w)
  w.setWindowButtonVisibility = (on) => { seen.push(on); real(on) }
  watch(w)
  const shot = (n) => { if (process.env.ROAR_SHOT) try { execFileSync('screencapture', ['-x', path.join(process.env.ROAR_SHOT, `${n}.png`)]) } catch (e) { console.log('no picture', e.message.slice(0, 80)) } }
  const press = (what) => w.webContents.executeJavaScript(`window.roarDesktop.win('${what}')`)
  await w.loadURL(page('one')); await wait(800); shot('1-system')
  await press('own'); await until('ours in place: the system\'s go', () => seen.at(-1) === false); await wait(600); shot('2-own')
  await w.loadURL(page('two')); await until('a new page: the system\'s come back', () => seen.at(-1) === true); await wait(600); shot('3-back')
  await press('own'); await until('own again', () => seen.at(-1) === false)
  await press('min'); await until('minimize', () => w.isMinimized()); w.restore(); await until('restore', () => !w.isMinimized()); await wait(800)
  await press('full'); await until('full screen', () => w.isFullScreen()); await wait(1500)
  await press('full'); await until('out of full screen', () => !w.isFullScreen()); await wait(1500)
  await press('zoom'); await until('zoom', () => w.isMaximized())
  let closed = false; w.on('closed', () => { closed = true })
  await press('close').catch(() => {}); await until('close', () => closed)
  console.log('window buttons: all well'); app.exit(0)
}).catch((e) => { console.error('FAILED:', e.message); app.exit(1) })
app.on('window-all-closed', () => {})
setTimeout(() => { console.error('FAILED: too slow'); app.exit(1) }, 90000)
