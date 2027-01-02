// What the RoarMe site may ask of the Mac/Windows app (Settings > General and Notifications):
// the unread count on the icon, the paw in the menu bar, opening at login, running with the window closed.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('roarDesktop', {
  platform: process.platform,
  tallBar: process.platform === 'darwin', // the window's buttons stand lower (main.js y 13), so the page gives them the taller strip
  // the page draws the window's buttons itself on a Mac (winButtons.js): own, close, min, full, zoom
  win: process.platform === 'darwin' ? (what) => ipcRenderer.send('roar:win', String(what || '')) : undefined,
  passwords: process.platform === 'darwin', // opens apple-otpauth: the two-step key goes into Passwords (twoStep.jsx)
  arch: process.arch, // arm64 on a Mac with Apple chips, for the right download
  setBadge: (n) => ipcRenderer.send('roar:badge', Number(n) || 0),
  getSettings: () => ipcRenderer.invoke('roar:get'),
  setSetting: (key, value) => ipcRenderer.invoke('roar:set', key, value),
  // the app's icon on the Dock or the taskbar (appIcon.js)
  icon: { get: () => ipcRenderer.invoke('roar:icon'), names: () => ipcRenderer.invoke('roar:icon-names'), set: (name) => ipcRenderer.invoke('roar:icon-set', String(name || '')) },
  // the Mac App Store's copy: updates come from the App Store, so it has no update below and the page offers no downloads
  store: !!process.mas,
  // Touch ID for the passcode lock (Mac only)
  touchId: process.platform === 'darwin' ? { can: () => ipcRenderer.invoke('roar:touchid-can'), ask: () => ipcRenderer.invoke('roar:touchid') } : undefined,
  // Sign in with Apple or Google in the Mac's own browser; answers the roarme://auth-callback address, or null
  oauth: (url) => ipcRenderer.invoke('roar:oauth', String(url || '')),
  // the Workspace of a PROjects group in a window of its own, snapped to the main one (26 Nov; src/wsPop.js)
  ws: {
    open: (room) => ipcRenderer.invoke('roar:ws-open', String(room || '')),
    dock: () => ipcRenderer.invoke('roar:ws-dock'),
    focus: (room) => ipcRenderer.invoke('roar:ws-focus', String(room || '')),
    list: () => ipcRenderer.invoke('roar:ws-list'),
    on: (fn) => { const h = (_e, l) => fn(l); ipcRenderer.on('roar:ws', h); return () => ipcRenderer.removeListener('roar:ws', h) },
  },
  // updates (1.4.9 on): the app downloads a new version by itself; the page shows it and offers Restart
  update: process.mas ? undefined : {
    state: () => ipcRenderer.invoke('roar:update-state'),
    check: () => ipcRenderer.invoke('roar:update-check'),
    install: () => ipcRenderer.invoke('roar:update-install'),
    on: (fn) => { const h = (_e, s) => fn(s); ipcRenderer.on('roar:update', h); return () => ipcRenderer.removeListener('roar:update', h) },
  },
})
