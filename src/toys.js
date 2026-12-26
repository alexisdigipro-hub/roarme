// Toy looks (Alex, 25 Dec 2026: "a theme out of the Gummy icon, everything as if it were gummy candy", then Balloon the same
// way; Claws, the icon's torn paper, on 26 Dec, and "make these for everyone"): src/toys.css over the usual look. Settings >
// Appearance > Toys keeps the choice in prefs.toy. The style sheet and its pictures are fetched only when one is on.
import { useEffect } from 'react'

// [a toy's name, its looks]: a toy with two looks shows a second bar with 1 and 2
export const TOYS = [['Off', ['']], ['Gummy', ['gummy1', 'gummy2']], ['Balloon', ['balloon']], ['Claws', ['claws1', 'claws2']]]
export function useToy(p, me) {
  const t = me && p.toy && TOYS.some(([, looks]) => looks.includes(p.toy)) ? p.toy : ''
  useEffect(() => {
    const d = document.documentElement.dataset
    if (!t) { delete d.toy; return undefined }
    let on = true
    import('./toys.css').then(() => { if (on) d.toy = t }).catch(() => {})
    return () => { on = false }
  }, [t])
  useEffect(() => () => { delete document.documentElement.dataset.toy }, []) // signed out: the usual look
}
