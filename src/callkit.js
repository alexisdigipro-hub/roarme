/* Calls that ring as the Phone app's, inside the iPhone app (Alex, 30 Nov; mobile/ios-app/RoarCall.swift).
   Apple's VoIP push wakes RoarMe even when it is closed and CallKit shows the call over the lock screen. This side
   keeps the phone's VoIP token in roar_voip_tokens (supabase/callkit.sql) for the signed-in account, so roar-push knows
   where to ring, and hands CallKit's Answer / Decline / hang up / mute to calls.jsx. Off the iPhone app, or in a build
   without the plugin, nothing here does anything and calls ring as before. */
import { supabase } from './lib.js'
import { inApp } from './push.js'

const C = () => (typeof window !== 'undefined' ? window.Capacitor : null)
export const hasCallKit = () => {
  if (!inApp()) return false
  const c = C()
  try {
    if (c?.isPluginAvailable) return !!c.isPluginAvailable('RoarCall')
    return !!(c?.PluginHeaders || []).some((h) => h.name === 'RoarCall')
  } catch { return false }
}
const call = (m, args = {}) => {
  const c = C()
  try {
    const p = c?.Plugins?.RoarCall
    if (p?.[m]) return p[m](args)
    return c?.nativePromise ? c.nativePromise('RoarCall', m, args) : Promise.reject(new Error('no RoarCall'))
  } catch (e) { return Promise.reject(e) }
}
const listen = (eventName, fn) => {
  const c = C()
  const p = c?.Plugins?.RoarCall
  if (p?.addListener) { const h = p.addListener(eventName, fn); return () => Promise.resolve(h).then((x) => x?.remove?.()).catch(() => {}) }
  if (!c?.nativeCallback) return () => {}
  const callbackId = c.nativeCallback('RoarCall', 'addListener', { eventName }, fn)
  return () => { c.nativePromise('RoarCall', 'removeListener', { eventName, callbackId }).catch(() => {}) }
}

// Speaker in RoarMe's own call screen: the iPhone app only (a page cannot choose the loudspeaker)
export const hasSpeaker = () => hasCallKit()
export const callSpeaker = (on) => call('speaker', { on: !!on })

let kept = ''
// the iPhone's own call screen rings for this phone's calls (a token is with the server)
export const callKitOn = () => hasCallKit() && !!kept
async function keepToken(me, token) {
  if (!token || !me || token === kept) return
  kept = token
  try {
    await supabase.from('roar_voip_tokens').upsert({ token, user_id: me, updated_at: new Date().toISOString() }, { onConflict: 'token,user_id' })
  } catch { kept = '' }
}

// on: { answer(callId), decline(callId), hangup(callId), mute(callId, muted) }; returns a stop function
export function startCallKit(me, on) {
  if (!hasCallKit()) return () => {}
  const offs = [
    listen('token', (d) => keepToken(me, d?.token)),
    listen('answer', (d) => d?.callId && on.answer?.(d.callId)),
    listen('decline', (d) => d?.callId && on.decline?.(d.callId)),
    listen('hangup', (d) => d?.callId && on.hangup?.(d.callId)),
    listen('mute', (d) => d?.callId && on.mute?.(d.callId, !!d.muted)),
    listen('redial', (d) => d?.handle && fireRedial(d)),
  ]
  // listening now: an answer given on the lock screen before RoarMe had opened comes through here
  call('ready').then((r) => keepToken(me, r?.token)).catch(() => {})
  return () => offs.forEach((f) => f())
}

// the call is over on RoarMe's side: CallKit lets its screen go
export function callKitEnd(callId) {
  if (!callId || !hasCallKit()) return
  call('end', { callId }).catch(() => {})
}

// Recents in the Phone app (Alex, 6 Dec 2026): a call answered in RoarMe's own screen is marked answered on CallKit
// (an older build without it lets CallKit's ring go, as before); a call made from RoarMe goes through CallKit as outgoing
export function callKitAnswered(callId) {
  if (!callId || !hasCallKit()) return
  call('answered', { callId }).then((r) => { if (!r?.ok) callKitEnd(callId) }, () => callKitEnd(callId))
}
export function callKitOut(callId, name, video) {
  if (!callId || !hasCallKit()) return
  call('outgoing', { callId, name: name || 'RoarMe', video: !!video }).catch(() => {})
}
export function callKitConnected(callId) {
  if (!callId || !hasCallKit()) return
  call('connected', { callId }).catch(() => {})
}

// this account leaves this phone (Sign Out): its calls stop ringing here
export async function callKitForget(me) {
  if (!hasCallKit() || !me) return
  try {
    const r = await call('token')
    if (r?.token) await supabase.from('roar_voip_tokens').delete().eq('token', r.token).eq('user_id', me)
  } catch { /* offline */ }
  kept = ''
}

/* Calling back from the Phone app's Recents (Alex, 6 Dec 2026): the iPhone hands over the name the call was shown under;
   who that is was kept here when the call was on screen (roarme-call-names, per account). Chat.jsx takes it and calls. */
const NAMES = 'roarme-call-names'
export function rememberCallName(name, id) {
  if (!name || !id || !hasCallKit()) return
  try {
    const m = JSON.parse(localStorage.getItem(NAMES) || '{}')
    if (m[name] === id) return
    m[name] = id
    const keys = Object.keys(m)
    if (keys.length > 300) delete m[keys[0]]
    localStorage.setItem(NAMES, JSON.stringify(m))
  } catch { /* private window */ }
}
export function callNameId(name) {
  try { return JSON.parse(localStorage.getItem(NAMES) || '{}')[name] || null } catch { return null }
}
let pendingRedial = null
function fireRedial(d) {
  pendingRedial = { handle: String(d.handle), video: !!d.video, at: Date.now() }
  window.dispatchEvent(new CustomEvent('roarme-redial'))
}
// the newest call-back asked for, once (a minute at most, so an old one never rings by itself)
export function takeRedial() {
  const r = pendingRedial
  pendingRedial = null
  return r && Date.now() - r.at < 60000 ? r : null
}
