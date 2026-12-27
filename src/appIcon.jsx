// App Icon (Alex, 25 Dec 2026: "as Telegram does, change the icon on the iPhone from inside the app"): sixteen icons beside
// the usual one, in Settings > Appearance of the iPhone app and of the Mac and Windows app. The iPhone itself keeps the choice (mobile/ios-app/
// RoarIcon.swift), the computer's app in its own settings (desktop/appIcon.js); the names are the pictures' in mobile/icons (the app's) and public/icons (the small ones here).
import { useEffect, useState } from 'react'
import { inApp } from './push.js'

const ICONS = [['', 'Classic'], ['Mane', 'Mane'], ['Gummy', 'Gummy'], ['Lava', 'Lava'], ['Chrome', 'Chrome'], ['LionEye', 'Lion Eye'], ['Slime', 'Slime'], ['Sixties', 'Sixties'], ['Balloon', 'Balloon'], ['Claws', 'Claws'], ['ClawsWhite', 'White Claws'], ['ClawsMono', 'Mono Claws'], ['ClawsLight', 'Light Claws'], ['ClawsRed', 'Red Claws'], ['Leopard', 'Leopard'], ['Roar', 'Roar'], ['Thermal', 'Thermal']]
// the four quieter Claws (Alex, 28 Dec 2026). The computer's app loads this page from the web, so an older one (up to 1.5.13, no `names`)
// would be offered pictures it does not have: they show only where the app says it knows them. The iPhone carries its own page.
const LATER = ['ClawsWhite', 'ClawsMono', 'ClawsLight', 'ClawsRed']
const desk = () => window.roarDesktop?.icon // the Mac or Windows app, from 1.5.11
export const canIcon = () => inApp() || !!desk()
const native = (fn, args = {}) => {
  const C = window.Capacitor
  return C?.Plugins?.RoarIcon?.[fn]?.(args) || C?.nativePromise?.('RoarIcon', fn, args) || Promise.reject(new Error('no plugin'))
}

// null until the app says it can: an older build has no such plugin, and shows nothing
export function useAppIcon() {
  const [name, setName] = useState(null)
  useEffect(() => {
    const d = desk()
    if (d) { d.get().then((n) => setName(n || '')).catch(() => {}); return undefined }
    if (!inApp()) return undefined
    let on = true
    try { native('get').then((r) => { if (on && r?.can) setName(r.name || '') }).catch(() => {}) } catch { /* an older build */ }
    return () => { on = false }
  }, [])
  return [name, setName]
}

export function AppIcons({ name, setName, toast }) {
  const [known, setKnown] = useState(desk() ? [] : LATER)
  useEffect(() => { desk()?.names?.().then((n) => setKnown(Array.isArray(n) ? n : [])).catch(() => {}) }, [])
  const pick = async (k) => {
    if (k === name) return
    const was = name
    setName(k)
    try { const d = desk(); if (d) { if ((await d.set(k)) !== k) throw new Error('not set') } else await native('set', { name: k }) } catch { setName(was); toast('The icon did not change. Try again.') }
  }
  return (
    <div className="set-row apic-grid">
      {ICONS.filter(([k]) => !LATER.includes(k) || known.includes(k)).map(([k, l]) => (
        <button key={k} type="button" className={`apic${name === k ? ' on' : ''}`} aria-pressed={name === k} onClick={() => pick(k)}>
          <img src={`${import.meta.env.BASE_URL}icons/${k || 'AppIcon'}.webp`} alt="" width="54" height="54" draggable={false} />
          <small>{l}</small>
        </button>
      ))}
    </div>
  )
}
