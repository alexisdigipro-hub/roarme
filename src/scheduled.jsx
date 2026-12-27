import { useCallback, useEffect, useRef, useState } from 'react'
import { sure } from './sure.jsx'
import { I, Modal } from './ui.jsx'
import { errText, supabase } from './lib.js'
import { lang, locale } from './i18n.js'
import { formatText } from './format.jsx'
import { FULL } from './fullIcons.jsx'

/* Scheduled messages, as in Telegram (Alex, 18 Oct): hold Send (or right click it) and the message waits for a day
   and a time, once or again and again. The text sits in roar_scheduled until a job on the server sends it, in your
   name, within the minute (supabase/scheduled.sql), so the app can be closed. The clock in the writing box shows how
   many wait in this chat; there each can be sent now, moved or deleted. */

export const REPEATS = [
  ['never', 'Never'], ['day', 'Daily'], ['week', 'Weekly'], ['2weeks', 'Biweekly'],
  ['month', 'Monthly'], ['3months', 'Every 3 Months'], ['6months', 'Every 6 Months'], ['year', 'Yearly'],
]
const repeatName = (k) => (REPEATS.find((r) => r[0] === k) || REPEATS[0])[1]

const pad = (n) => String(n).padStart(2, '0')
const dateIn = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const timeIn = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const dayText = (d) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
const hourText = (d) => d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) // as the wheels, and as the translations expect
export const whenText = (iso) => { const d = new Date(iso); return `${dayText(d)} at ${hourText(d)}` }

/* the chat's scheduled messages: what waits, and adding, moving, sending now, deleting */
export function useScheduled(roomId, meId) {
  const [list, setList] = useState([])
  const load = useCallback(async () => {
    const { data } = await supabase.from('roar_scheduled').select('id, body, reply_to, first_at, send_at, repeat, times').eq('room_id', roomId).eq('user_id', meId).order('send_at')
    setList(data || [])
    window.dispatchEvent(new Event('roarme-cal')) // the calendar under Tasks follows
  }, [roomId, meId])
  useEffect(() => { setList([]); load() }, [load])
  // the server sends them; look again around the time the next one is due
  useEffect(() => {
    if (!list.length) return undefined
    const wait = Math.max(5e3, Math.min(60e3, new Date(list[0].send_at).getTime() - Date.now() + 65e3))
    const id = setTimeout(load, wait)
    return () => clearTimeout(id)
  }, [list, load])
  const add = async ({ body, replyTo, at, repeat }) => {
    const iso = at.toISOString()
    const { error } = await supabase.from('roar_scheduled').insert({ room_id: roomId, user_id: meId, body, reply_to: replyTo || null, first_at: iso, send_at: iso, repeat })
    if (error) return errText(error)
    load()
    return ''
  }
  const move = async (id, { body, at, repeat }) => {
    const iso = at.toISOString()
    const { error } = await supabase.from('roar_scheduled').update({ body, first_at: iso, send_at: iso, repeat, times: 0 }).eq('id', id)
    if (error) return errText(error)
    load()
    return ''
  }
  const remove = async (id) => {
    const { error } = await supabase.from('roar_scheduled').delete().eq('id', id)
    if (error) return errText(error)
    setList((l) => l.filter((x) => x.id !== id))
    window.dispatchEvent(new Event('roarme-cal'))
    return ''
  }
  // sent now as a normal message; a repeating one keeps its next times
  const sendNow = async (s) => {
    const { error } = await supabase.from('roar_messages').insert({ room_id: roomId, user_id: meId, body: s.body, reply_to: s.reply_to || null })
    if (error) return errText(error)
    if (s.repeat === 'never') return remove(s.id)
    return ''
  }
  return { list, load, add, move, remove, sendNow }
}

/* RoarMe's own day and time pickers (Alex, 18 Oct: the browser's clock list was not beautiful): the days as tiles in a
   row you slide, the time as two wheels as on an iPhone, with the chosen line under a glass lens */
const ROW = 40
export function Wheel({ count, value, onChange, label }) {
  const ref = useRef(null)
  const timer = useRef(0)
  const quiet = useRef(false)
  // to the chosen number, at the start and when a quick choice moves it
  useEffect(() => {
    const el = ref.current
    if (!el || Math.round(el.scrollTop / ROW) === value) return
    quiet.current = true
    el.scrollTo({ top: value * ROW, behavior: el.dataset.ready ? 'smooth' : 'auto' })
    el.dataset.ready = '1'
    setTimeout(() => { quiet.current = false }, 400)
  }, [value])
  const onScroll = () => {
    if (quiet.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const n = Math.max(0, Math.min(count - 1, Math.round(ref.current.scrollTop / ROW)))
      if (n !== value) onChange(n)
    }, 90)
  }
  return (
    <div ref={ref} className="wheel" onScroll={onScroll} role="listbox" aria-label={label}>
      <div className="wheel-pad" />
      {Array.from({ length: count }, (_, n) => (
        <button key={n} type="button" role="option" aria-selected={n === value} className={n === value ? 'on' : ''} onClick={() => onChange(n)}>{String(n).padStart(2, '0')}</button>
      ))}
      <div className="wheel-pad" />
    </div>
  )
}

export function DayStrip({ value, onChange }) {
  const ref = useRef(null)
  const today = new Date(); today.setHours(12, 0, 0, 0)
  const days = Array.from({ length: 120 }, (_, n) => { const x = new Date(today); x.setDate(today.getDate() + n); return x })
  useEffect(() => { ref.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }, [value])
  return (
    <div ref={ref} className="dpick">
      {days.map((x, n) => {
        const k = dateIn(x)
        return (
          <button key={k} type="button" className={k === value ? 'on' : ''} onClick={() => onChange(k)}>
            <small>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : x.toLocaleDateString(locale(), { weekday: 'short' })}</small>
            <b>{x.getDate()}</b>
            <small>{x.toLocaleDateString(locale(), { month: 'short' })}</small>
          </button>
        )
      })}
    </div>
  )
}

const SHORT = { '3months': '3 Months', '6months': '6 Months' }

/* The window is one sentence (Alex, 27 Dec 2026: "this is 1983", then the third of three samples): Send it [Tomorrow]
   at [09:00] [just once]. A tap on a piece brings its own panel under it: a month, a number pad, the repeats. On a
   computer the time is typed too. The sentence has its own words in each language, as its order and endings need */
const SENTENCE = {
  en: { send: 'Send it', at: () => 'at', today: 'Today', tomorrow: 'Tomorrow', rep: ['just once', 'every day', 'every week', 'every 2 weeks', 'every month', 'every 3 months', 'every 6 months', 'every year'] },
  el: { send: 'Να φύγει', at: (h) => (h === 1 ? 'στη' : 'στις'), today: 'σήμερα', tomorrow: 'αύριο', rep: ['μία φορά', 'κάθε μέρα', 'κάθε εβδομάδα', 'κάθε 2 εβδομάδες', 'κάθε μήνα', 'κάθε 3 μήνες', 'κάθε 6 μήνες', 'κάθε χρόνο'] },
  ru: { send: 'Отправить', at: () => 'в', today: 'сегодня', tomorrow: 'завтра', rep: ['один раз', 'каждый день', 'каждую неделю', 'каждые 2 недели', 'каждый месяц', 'каждые 3 месяца', 'каждые 6 месяцев', 'каждый год'] },
  de: { send: 'Senden', at: () => 'um', today: 'heute', tomorrow: 'morgen', rep: ['einmal', 'jeden Tag', 'jede Woche', 'alle 2 Wochen', 'jeden Monat', 'alle 3 Monate', 'alle 6 Monate', 'jedes Jahr'] },
}
const midnight = (x) => { const d = new Date(x); d.setHours(0, 0, 0, 0); return d }
const plusDays = (x, n) => { const d = new Date(x); d.setDate(d.getDate() + n); return d }
const atTime = (x, h, m) => { const d = new Date(x); d.setHours(h, m, 0, 0); return d }
const sameDay = (a, b) => dateIn(a) === dateIn(b)

/* one month, Monday first, from today to a year ahead */
function Month({ value, onPick }) {
  const [m, setM] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1))
  const today = midnight(new Date()), last = plusDays(today, 365)
  const next = new Date(m.getFullYear(), m.getMonth() + 1, 1)
  const count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()
  const go = (n) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1))
  return (
    <div className="sayw-cal">
      <div className="sayw-cal-head">
        <button type="button" className="round" onClick={() => go(-1)} disabled={m <= today} aria-label="Previous month">{I.left}</button>
        <b>{m.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</b>
        <button type="button" className="round" onClick={() => go(1)} disabled={next > last} aria-label="Next month">{I.right}</button>
      </div>
      <div className="sayw-days">
        {Array.from({ length: 7 }, (_, n) => <small key={n}>{new Date(2024, 0, 1 + n).toLocaleDateString(locale(), { weekday: 'short' }).slice(0, 2)}</small>)}
        {Array.from({ length: count }, (_, n) => {
          const d = new Date(m.getFullYear(), m.getMonth(), n + 1)
          return (
            <button key={dateIn(d)} type="button" style={n ? undefined : { gridColumnStart: ((m.getDay() + 6) % 7) + 1 }} disabled={d < today || d > last}
              className={`${sameDay(d, value) ? 'on' : ''}${sameDay(d, today) ? ' now' : ''}`} aria-pressed={sameDay(d, value)}
              aria-label={d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })} onClick={() => onPick(d)}>{n + 1}</button>
          )
        })}
      </div>
    </div>
  )
}

const DEL = <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FULL.backspace}</svg>

/* the window: day, time, repeat, and the button that says when it goes */
export function ScheduleMessage({ item, body: firstBody = '', onSave, onClose }) {
  const [at, setAt] = useState(() => (item ? new Date(item.send_at) : new Date(Math.ceil((Date.now() + 2 * 60e3) / 60e3) * 60e3 + 60 * 60e3)))
  const [repeat, setRepeat] = useState(item?.repeat || 'never')
  const [body, setBody] = useState(item?.body || firstBody)
  const [part, setPart] = useState('time') // which piece of the sentence is open: day, time, repeat
  const [typed, setTyped] = useState(null) // the digits of a time half written, null when it is whole
  const [busy, setBusy] = useState(false)
  const [fail, setFail] = useState('')
  const say = SENTENCE[lang()] || SENTENCE.en
  // the usual moments, one tap each
  const quick = (() => {
    const now = new Date()
    const hour = new Date(Math.ceil((now.getTime() + 60 * 60e3) / (5 * 60e3)) * 5 * 60e3)
    const tonight = atTime(now, 20, 0)
    const early = atTime(plusDays(now, 1), 8, 0) // a call time (Alex, 20 Oct)
    const morning = atTime(plusDays(now, 1), 9, 0)
    const monday = atTime(plusDays(now, ((8 - now.getDay()) % 7) || 7), 9, 0)
    return [['In 1 hour', hour], ...(tonight > now ? [['Tonight 20:00', tonight]] : []), ['Tomorrow 08:00', early], ['Tomorrow 09:00', morning], ['Monday 09:00', monday]]
  })()
  const err = typed !== null ? 'Pick a time.'
    : at.getTime() < Date.now() + 30e3 ? 'Pick a time later than now.'
    : at.getTime() > Date.now() + 366 * 864e5 ? 'At most a year ahead.'
    : !body.trim() ? 'Write the message.' : ''
  const save = async () => {
    if (err || busy) return
    setBusy(true); setFail('')
    const e = await onSave({ body: body.trim(), at, repeat })
    setBusy(false)
    if (e) setFail(e)
  }
  const open = (k) => { setTyped(null); setPart(k) }
  // four digits make a time: 2130, or 9 for 09; what cannot be a time is not taken
  const press = (k) => {
    let s = typed ?? ''
    if (k === 'x') s = typed === null ? timeIn(at).replace(':', '').slice(0, 3) : s.slice(0, -1)
    else {
      if (!s && +k > 2) s = '0'
      if ((s === '2' && +k > 3) || (s.length === 2 && +k > 5)) return
      s += k
    }
    if (s.length < 4) { setTyped(s); return }
    setAt(atTime(at, +s.slice(0, 2), +s.slice(2))); setTyped(null)
  }
  // on a computer the digits are typed, unless one writes in the message itself
  const pressRef = useRef(press)
  pressRef.current = part === 'time' ? press : null
  useEffect(() => {
    document.activeElement?.blur?.() // the chat's own box, under the window, must not take them
    const k = (e) => {
      if (!pressRef.current || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea')) return
      if (/^\d$/.test(e.key)) pressRef.current(e.key)
      else if (e.key === 'Backspace') pressRef.current('x')
      else return
      e.preventDefault()
    }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [])
  const today = new Date()
  const day = sameDay(at, today) ? say.today : sameDay(at, plusDays(today, 1)) ? say.tomorrow
    : at.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[,.]/g, '')
  const time = typed === null ? timeIn(at) : typed.slice(0, 2) + (typed.length > 1 ? ':' : '') + typed.slice(2)
  const piece = (k, words, label) => <button type="button" className={part === k ? 'on' : ''} aria-label={`${label}: ${words}`} aria-expanded={part === k} onClick={() => open(k)}>{words}{k === 'time' && typed !== null && <i />}</button>
  return (
    <Modal title={item ? 'Edit Scheduled Message' : 'Schedule Message'} onClose={onClose}
      foot={<button type="button" className="btn btn-main sch-send smsg-go" disabled={!!err || busy} onClick={save}>{I.timer}<span>{err || (item ? `Save for ${whenText(at)}` : `Send on ${whenText(at)}`)}</span></button>}>
      <div className="sch smsg sayw">
        {(item || !firstBody) && (
          <div className="sch-box">
            <label className="sch-note"><textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 8000))} rows={2} placeholder="Message" /></label>
          </div>
        )}
        <div className="squick sayw-quick">
          {quick.map(([label, when]) => <button key={label} type="button" className={typed === null && dateIn(when) === dateIn(at) && timeIn(when) === timeIn(at) ? 'on' : ''} onClick={() => { setTyped(null); setAt(when) }}>{label}</button>)}
        </div>
        <div className="sayw-line">
          <span>{say.send}</span>{piece('day', day, 'Day')}<span>{say.at(at.getHours())}</span>{piece('time', time, 'Time')}{piece('repeat', say.rep[REPEATS.findIndex((r) => r[0] === repeat)] || say.rep[0], 'Repeat')}
        </div>
        <div className="sayw-panel">
          {part === 'day' && <Month key={`${at.getFullYear()}-${at.getMonth()}`} value={at} onPick={(d) => setAt(atTime(d, at.getHours(), at.getMinutes()))} />}
          {part === 'time' && (
            <div className="sayw-keys">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" onClick={() => press(String(n))}>{n}</button>)}
              <button type="button" className="sayw-half" onClick={() => { setTyped(null); setAt(new Date(at.getTime() + 30 * 60e3)) }}>+30 min</button>
              <button type="button" onClick={() => press('0')}>0</button>
              <button type="button" onClick={() => press('x')} aria-label="Delete">{DEL}</button>
            </div>
          )}
          {part === 'repeat' && (
            <div className="sayw-reps">
              {REPEATS.map(([k, n]) => <button key={k} type="button" className={repeat === k ? 'on' : ''} aria-pressed={repeat === k} onClick={() => setRepeat(k)}>{SHORT[k] || n}</button>)}
            </div>
          )}
        </div>
        {fail && <p className="sch-err">{fail}</p>}
        <p className="sch-hint">It goes out by itself at that time, even with RoarMe closed.</p>
      </div>
    </Modal>
  )
}

/* everything waiting in this chat */
export function ScheduledList({ sched, onEdit, onClose, toast }) {
  const act = async (fn, done) => { const e = await fn(); if (e) toast(e); else if (done) toast(done) }
  return (
    <Modal title="Scheduled Messages" onClose={onClose}>
      <div className="smsg-list">
        {!sched.list.length && <p className="muted pf-empty">Nothing scheduled in this chat.</p>}
        {sched.list.map((s) => (
          <div key={s.id} className="smsg-row">
            <div className="smsg-text">
              <span className="smsg-when">{I.timer}<b>{whenText(s.send_at)}</b>{s.repeat !== 'never' && <i>{repeatName(s.repeat)}</i>}</span>
              <span className="smsg-body">{formatText(s.body)}</span>
            </div>
            <div className="smsg-acts">
              <button type="button" className="round" onClick={() => act(() => sched.sendNow(s), 'Sent')} aria-label="Send Now" title="Send Now">{I.send}</button>
              <button type="button" className="round" onClick={() => onEdit(s)} aria-label="Edit" title="Edit">{I.edit}</button>
              <button type="button" className="round danger" onClick={async () => { if ((await sure('Delete this scheduled message?'))) act(() => sched.remove(s.id), 'Deleted') }} aria-label="Delete" title="Delete">{I.trash}</button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  )
}
