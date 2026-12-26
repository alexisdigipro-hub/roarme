// Toys: Claws, the icon's torn paper as a look for the whole app (Alex, 26 Dec 2026; Gummy and Balloon stood beside it for a day
// and he took them out): src/toys.css over the usual look. Settings > Appearance > Toys keeps the choice in prefs.toy. The style
// sheet and its pictures are fetched only when it is on.
import { useEffect } from 'react'

export const TOYS = [['', 'Off'], ['claws1', 'Claws 1'], ['claws2', 'Claws 2']]
export function useToy(p, me) {
  const t = me && p.toy && TOYS.some(([k]) => k === p.toy) ? p.toy : ''
  useEffect(() => {
    const d = document.documentElement.dataset
    if (!t) { delete d.toy; return undefined }
    let on = true
    import('./toys.css').then(() => { if (on) d.toy = t }).catch(() => {})
    return () => { on = false }
  }, [t])
  useEffect(() => () => { delete document.documentElement.dataset.toy }, []) // signed out: the usual look
}
