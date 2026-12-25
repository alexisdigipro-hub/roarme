// Toy looks (Alex, 25 Dec 2026: "a theme out of the Gummy icon, everything as if it were gummy candy", then Balloon the same
// way, "so that only I see it"): src/toys.css over the usual look, for who is in the lab (inThemeLab). Settings > Appearance >
// Toys keeps the choice in prefs.toy. The style sheet and its pictures are fetched only when one is on.
import { useEffect } from 'react'
import { inThemeLab } from './prefs.js'

export const TOYS = [['', 'Off'], ['gummy1', 'Gummy 1'], ['gummy2', 'Gummy 2'], ['balloon', 'Balloon']]
export function useToy(p, me) {
  const t = inThemeLab(me) && TOYS.some(([k]) => k && k === p.toy) ? p.toy : ''
  useEffect(() => {
    const d = document.documentElement.dataset
    if (!t) { delete d.toy; return undefined }
    let on = true
    import('./toys.css').then(() => { if (on) d.toy = t }).catch(() => {})
    return () => { on = false }
  }, [t])
  useEffect(() => () => { delete document.documentElement.dataset.toy }, []) // signed out: the usual look
}
