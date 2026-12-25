// App Icon (Alex, 25 Dec 2026: "as Telegram does, change the icon on the iPhone from inside the app"): twelve icons beside
// the usual one, in Settings > Appearance of the iPhone app. The iPhone itself keeps the choice (mobile/ios-app/
// RoarIcon.swift); the names are the pictures' in mobile/icons (the app's) and public/icons (the small ones here).
import { useEffect, useState } from 'react'
import { inApp } from './push.js'

const ICONS = [['', 'Classic'], ['Mane', 'Mane'], ['Gummy', 'Gummy'], ['Lava', 'Lava'], ['Chrome', 'Chrome'], ['LionEye', 'Lion Eye'], ['Slime', 'Slime'], ['Sixties', 'Sixties'], ['Balloon', 'Balloon'], ['Claws', 'Claws'], ['Leopard', 'Leopard'], ['Roar', 'Roar'], ['Thermal', 'Thermal']]
const native = (fn, args = {}) => {
  const C = window.Capacitor
  return C?.Plugins?.RoarIcon?.[fn]?.(args) || C?.nativePromise?.('RoarIcon', fn, args) || Promise.reject(new Error('no plugin'))
}

// null until the app says it can: an older build has no such plugin, and shows nothing
export function useAppIcon() {
  const [name, setName] = useState(null)
  useEffect(() => {
    if (!inApp()) return undefined
    let on = true
    try { native('get').then((r) => { if (on && r?.can) setName(r.name || '') }).catch(() => {}) } catch { /* an older build */ }
    return () => { on = false }
  }, [])
  return [name, setName]
}

export function AppIcons({ name, setName, toast }) {
  const pick = async (k) => {
    if (k === name) return
    const was = name
    setName(k)
    try { await native('set', { name: k }) } catch { setName(was); toast('The icon did not change. Try again.') }
  }
  return (
    <div className="set-row apic-grid">
      {ICONS.map(([k, l]) => (
        <button key={k} type="button" className={`apic${name === k ? ' on' : ''}`} aria-pressed={name === k} onClick={() => pick(k)}>
          <img src={`${import.meta.env.BASE_URL}icons/${k || 'AppIcon'}.webp`} alt="" width="54" height="54" draggable={false} />
          <small>{l}</small>
        </button>
      ))}
    </div>
  )
}
