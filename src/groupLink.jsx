import { Suspense, useEffect, useRef, useState } from 'react'
import { supabase, SUPABASE_URL, appUrl, errText } from './lib.js'
import { inApp } from './push.js'
import { part } from './part.js'
import { sure } from './sure.jsx'

/* A link that puts someone in a group (Alex, 28 Dec 2026, number 28 of https://claude.ai/artifact/GACdLxfBqvVG8SPSUPtje9).
   The page is roarme.app/g/?c=CODE (landing/g/index.html): in with just a name (a guest), with Apple or with Google. The
   database's half is supabase/group-link.sql and the Edge Function roar-guest. Here is what the start of RoarMe and a chat
   need; the admins' window is groupLinkWin.jsx, what a guest has is guest.jsx, both fetched when opened.
   What the page leaves for the app (not named roarme-…, for those follow the account, acctLocal.js):
     rm-glink {c, at}   join with this code once signed in     rm-groom  the group to open
     rm-gnew  {at}      someone new just came: tell them how to get notifications (install.jsx)
     rm-guest {t, id, name, at}   the guest's own sign-in, while the same person signs in with Apple or Google
     rm-gask  a code handed to the app from outside: asked about first */
const LinkWin = part(() => import('./groupLinkWin.jsx'))
const Guest = part(() => import('./guest.jsx'))

const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch { return null } }
const drop = (k) => { try { localStorage.removeItem(k) } catch { /* private window */ } }
export const keepFor = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }
const fresh = (k, ms) => { const v = get(k); if (v && Date.now() - v.at < ms) return v; if (v) drop(k); return null }

export const groupUrl = (code) => `${appUrl()}g/?c=${code}`
export const linkWork = () => !!(fresh('rm-glink', 864e5) || fresh('rm-guest', 36e5))
let room = '', note = ''
const isNew = !!get('rm-gnew') || (!!get('rm-glink') && !get('roarme-news-seen')) || !!get('rm-guest')
/** came by a link just now, for the first time: no What's New and no word on what they missed over the group they came for */
export const newHere = () => isNew
/** the group someone just came to, opened as the chats come up; once */
export const linkRoom = () => { const r = room || get('rm-groom') || ''; drop('rm-groom'); room = ''; return r }

export async function guestCall(body) {
  const { data } = await supabase.auth.getSession()
  const r = await fetch(`${SUPABASE_URL}/functions/v1/roar-guest`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: supabase.supabaseKey, Authorization: `Bearer ${data.session?.access_token || ''}` }, body: JSON.stringify(body) })
  return r.json()
}

/* a group's link handed to the app by the phone or read by the QR scanner: asked about by LinkHost, at once or after signing in */
export function takeGroupUrl(u) {
  const c = /^\/g\/?$/.test(u.pathname) ? (u.searchParams.get('c') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 40) : ''
  if (!c) return false
  keepFor('rm-gask', c)
  window.dispatchEvent(new Event('roarme-gask'))
  return true
}

/* Signed in, with a link's work still to do: before the chats come up (App.jsx). The first-time steps are passed over, a
   guest's group comes to the account the same person just signed in to, and the group is joined. */
export function LinkIn({ user, profile, onDone }) {
  const ran = useRef(false)
  useEffect(() => {
    if (ran.current) return
    ran.current = true
    ;(async () => {
      const link = get('rm-glink'), was = get('rm-guest'), g = was && was.id !== user.id ? was : null
      if (!g) drop('rm-guest')
      let me = profile
      try {
        if (!me) {
          const m = user.user_metadata || {}
          const { error } = await supabase.rpc('roar_link_profile', { nm: g?.name || m.full_name || m.name || '' })
          if (error) throw error
          const r = await supabase.from('roar_people').select('*').eq('id', user.id).maybeSingle()
          if (r.error) throw r.error
          me = r.data
        }
        if (g) {
          const r = await guestCall({ do: 'move', guest: g.t })
          drop('rm-guest')
          if (r.error) note = r.error
          else room = g.room || ''
        }
        if (link) {
          const { data, error } = await supabase.rpc('roar_link_join', { c: link.c })
          drop('rm-glink')
          if (error) note = errText(error)
          else if (data.wait) note = 'An admin of the group will let you in.'
          else room = data.room
        }
        if (g || !profile) keepFor('rm-gnew', { at: Date.now() })
      } catch (e) { note = errText(e); drop('rm-glink'); drop('rm-guest') }
      onDone(me)
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/* in Chat: the link's window when an admin asks for it, a link handed to the app, the word on notifications for whoever just
   came, and all that a guest has */
export function LinkHost({ me, setMe, rooms, titleOf, listed, activeId, loadRooms, loadPeople, openRoom, toast }) {
  const [win, setWin] = useState('')
  const open = useRef(null)
  open.current = { openRoom, loadPeople, toast }
  useEffect(() => {
    if (note) { const n = note; note = ''; setTimeout(() => open.current.toast(n), 600) }
    const onWin = (e) => setWin(e.detail)
    const ask = async () => {
      const c = get('rm-gask')
      if (!c || me.guest) return
      drop('rm-gask')
      const { data: g, error } = await supabase.rpc('roar_link_see', { c })
      if (error || !g) { open.current.toast(error ? errText(error) : 'This link no longer works. Ask for a new one.'); return }
      if (!g.room) {
        if (!await sure(`Join this group? ${g.title}`, 'Join')) return
        const { data, error: e } = await supabase.rpc('roar_link_join', { c })
        if (e || data.wait) { open.current.toast(e ? errText(e) : 'An admin of the group will let you in.'); return }
        g.room = data.room
      }
      open.current.openRoom(g.room)
    }
    ask()
    window.addEventListener('roarme-link-win', onWin)
    window.addEventListener('roarme-gask', ask)
    const who = (e) => open.current.loadPeople([e.detail])
    window.addEventListener('roarme-who', who)
    let t = 0
    if (fresh('rm-gnew', 36e5)) { drop('rm-gnew'); if (!inApp()) t = setTimeout(() => window.dispatchEvent(new Event('roarme-get-app')), 3500) }
    return () => { clearTimeout(t); window.removeEventListener('roarme-link-win', onWin); window.removeEventListener('roarme-gask', ask); window.removeEventListener('roarme-who', who) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // a guest's group opens by itself at the start; back to the list is theirs to choose
  const opened = useRef(!!activeId)
  useEffect(() => { if (me.guest && !opened.current && rooms.length) { opened.current = true; open.current.openRoom(rooms[0].room_id) } }, [rooms, me.guest])
  const r = win && rooms.find((x) => x.room_id === win)
  return (
    <Suspense fallback={null}>
      {r && <LinkWin room={r} title={titleOf(r)} toast={toast} onClose={() => setWin('')} />}
      {me.guest && <Guest me={me} setMe={setMe} rooms={rooms} listed={listed} loadRooms={loadRooms} toast={toast} />}
    </Suspense>
  )
}
export const openLinkWin = (id) => window.dispatchEvent(new CustomEvent('roarme-link-win', { detail: id }))
export const keepPlace = () => window.dispatchEvent(new Event('roarme-keep'))

// on the line that says someone asks to join, for an admin: who asks is not one of the group's people yet, so their name is fetched
export function AskIn({ room: r, id, known }) {
  useEffect(() => { if (!known) window.dispatchEvent(new CustomEvent('roarme-who', { detail: id })) }, [id, known])
  return <button type="button" className="jg-ans" onClick={() => openLinkWin(r)}>Answer</button>
}
// under the head of a guest's chat
export const GuestBar = () => (
  <div className="jg-bar"><span>You are here as a guest</span><button type="button" onClick={keepPlace}>Keep My Place</button></div>
)
