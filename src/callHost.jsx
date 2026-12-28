import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Chat from './Chat.jsx'
import { useCalls } from './calls.jsx'
import { GroupCallHost } from './groupcall.jsx'
import { lsGet } from './cache.js'
import { haptic } from './lib.js'
import { peopleRows } from './peopleRows.js'

/* The calls live here, outside Chat (Alex, 28 Dec 2026: "so you talk at once, with the chats locked"). The passcode lock takes
   Chat off the page and the calls lived in it, so one answered on the iPhone's own screen had no sound until the lock opened.
   Now a call rings, is answered and goes on over the lock, and stays as it is when the lock opens or comes back. Nothing of
   the chats is reached from it while locked: Message, Remind Me and Add Person wait for the lock to open (calls.jsx).
   Chat, while it is on the page, lends its people, its chats and its small notes; without it this has its own. */
export default function CallHost({ me, setMe, locked }) {
  const people = useRef(null) // id -> profile
  if (!people.current) people.current = lsGet(`people-${me.id}`) || {}
  const rooms = useRef([])
  const chat = useRef(null) // { loadPeople, toast } of the Chat on the page
  const [note, setNote] = useState('')
  const noteTimer = useRef(0)
  const toast = useCallback((s) => {
    if (chat.current) { chat.current.toast(s); return }
    if (s) haptic(6)
    setNote(s)
    clearTimeout(noteTimer.current)
    noteTimer.current = setTimeout(() => setNote(''), 2200)
  }, [])
  useEffect(() => () => clearTimeout(noteTimer.current), [])
  const loadPeople = useCallback(async (ids) => {
    if (chat.current) { await chat.current.loadPeople(ids); return }
    const got = await peopleRows(ids)
    if (got) people.current = { ...people.current, ...Object.fromEntries(got.map((x) => [x.id, x])) }
  }, [])
  const { startCall, screen } = useCalls({ me, people, loadPeople, toast, locked })
  const calls = useMemo(() => ({ startCall, people, rooms, chat }), [startCall])
  // what lies over the lock while it is shut: the call, and what is said as it ends (end of styles.css)
  useEffect(() => {
    document.documentElement.classList.toggle('lkn-shut', !!locked)
    return () => document.documentElement.classList.remove('lkn-shut')
  }, [locked])
  return (
    <>
      {!locked && <Chat me={me} setMe={setMe} calls={calls} />}
      <GroupCallHost me={me} people={people} rooms={rooms} toast={toast} />
      {screen}
      {locked && note && <div className="toast" role="status">{note}</div>}
    </>
  )
}
