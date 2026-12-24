// The Mac's red, yellow and green as RoarMe draws them (Alex, 24 Dec 2026: "a touch bigger, grey like the strip behind them
// until the pointer passes over, then as they are"). macOS lets an app change neither their size nor their colour, so the page
// draws its own (src/winButtons.js) and asks here to put the system's away. They come back by themselves whenever the page
// goes: a reload, a page that did not load, a page that fell. A window is never left without a way to close it.
const { BrowserWindow, ipcMain } = require('electron')

const own = new WeakSet() // the pages that have drawn theirs
function system(w, on) { try { if (!w.isDestroyed()) w.setWindowButtonVisibility(on) } catch { /* the window is going */ } }

// every window of the app passes from here
function watch(w) {
  if (process.platform !== 'darwin') return
  const c = w.webContents
  c.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) { own.delete(c); system(w, true) } })
  c.on('did-fail-load', (_e, _code, _what, _url, main) => { if (main) system(w, true) })
  c.on('render-process-gone', () => system(w, true))
  c.on('unresponsive', () => system(w, true))
  c.on('responsive', () => { if (own.has(c)) system(w, false) })
}

ipcMain.on('roar:win', (e, what) => {
  const w = BrowserWindow.fromWebContents(e.sender)
  if (process.platform !== 'darwin' || !w || e.senderFrame !== e.sender.mainFrame) return
  if (what === 'own') { own.add(e.sender); system(w, false) }
  else if (what === 'close') w.close()
  else if (what === 'min') w.minimize()
  else if (what === 'full') w.setFullScreen(!w.isFullScreen())
  else if (what === 'zoom') { if (w.isMaximized()) w.unmaximize(); else w.maximize() }
})

module.exports = { watch }
