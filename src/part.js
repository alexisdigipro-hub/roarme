// a piece of the app fetched when it is first needed; one that is gone after a new version makes the page load again, once
import { lazy } from 'react'

export const part = (load) => lazy(() => load().catch((e) => {
  try {
    const last = Number(sessionStorage.getItem('roarme-fresh') || 0)
    if (Date.now() - last > 20000) { sessionStorage.setItem('roarme-fresh', String(Date.now())); window.location.reload(); return new Promise(() => {}) }
  } catch { /* private window */ }
  throw e
}))
