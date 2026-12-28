import { chime, getPrefs } from './prefs.js'
import { callIsOn } from './onCall.js'
import { inApp, pushIsOn } from './push.js'

/* A message arrives while RoarMe is open (Alex, 28 Dec 2026: "no message sound, nor the vibration on silent"). In the iPhone app
   the phone plays the sound itself (mobile/ios-app/RoarCall.swift, arrived): heard with the ring on, felt with the silent
   switch, as Messages. It was the page's own sound engine alone, which an iPhone may leave asleep, and nothing ever buzzed.
   Since the same day every message is also sent to the phone as a notification, RoarMe open or not (supabase/push-always.sql),
   and that one rings and buzzes: so this plays only where notifications are off. During a call, and wherever the phone does not answer, it is the page's chime as before. */
let last = 0
export const recNow = { on: false } // a voice or video message is being recorded: nothing rings into it (Room.jsx)
export async function arrive(kind) {
  const now = Date.now()
  if (now - last < 700) return // many at once ring once
  last = now
  if (inApp() && await pushIsOn().catch(() => false)) return
  const want = kind || getPrefs().soundKind || 'glass'
  const C = window.Capacitor
  if (inApp() && !callIsOn()) {
    const p = C.nativePromise?.('RoarCall', 'arrived', { sound: want })
    if (p?.then) { p.then((r) => { if (!r?.played) chime(want) }).catch(() => chime(want)); return }
  }
  chime(want)
  try { if (navigator.userActivation?.hasBeenActive && !callIsOn()) navigator.vibrate?.([60, 60, 60]) } catch { /* no buzz here */ }
}
