import { useEffect, useMemo, useRef, useState } from 'react'
import { pickPhoto } from './photoPick.jsx'
import { errText, fold, initialsOf, lastSeenText, nameOf, shrinkImage, statusOf, supabase } from './lib.js'
import { batteryText } from './battery.js'
import { inviteLink } from './invite.jsx'
import { report } from './report.jsx'
import { Avatar, CropModal, I, Modal, svg } from './ui.jsx'
import { LookAvatar, PAIRS, BG_COLOURS, backdropOf, posterOf, toneOf, useTint, lookFor } from './look.jsx'
import { MOJI, MOJI_ON, mojiImg } from './moji.jsx'
import { HubMemberBox } from './hub.jsx'
import { ContactQr, QR_I } from './contactQr.jsx'
import { SOUNDS, chime } from './prefs.js'
import { choose } from './sure.jsx'
import { contactDigits, countryOf, friendsFromContacts, keptPhoneHits, sha256hex } from './phone.jsx'

/* RoarMe's address book (Alex, 22 Nov: "contacts as a real database for each user, in the cloud, to take out or join
   with another app whenever they want; a full contacts suite", from the sample https://claude.ai/artifact/DFB7sDjj3c7TyQhTTWmHnv,
   "βάλ' το", and "not full of buttons, nicely grouped and lean"). Every person keeps their own contacts in roar_book
   (supabase/address-book.sql: only the owner reads or writes), also people who are not on RoarMe; a contact can be
   linked to someone's RoarMe account (person). Import and export are vCard (.vcf), which every contacts app reads;
   inside the iPhone app the phone's own Contacts can be read in too. */

const CACHE = (me) => `roarme-c-book-${me}`
export const LABELS = {
  phones: ['mobile', 'work', 'home', 'other'],
  emails: ['work', 'home', 'other'],
  addresses: ['home', 'work', 'other'],
  websites: ['website', 'work', 'blog'],
  socials: ['instagram', 'linkedin', 'x', 'tiktok', 'facebook', 'youtube', 'other'],
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const emptyEntry = () => ({ first_name: '', last_name: '', nickname: '', company: '', job_title: '', photo_url: '', phones: [], emails: [], addresses: [], websites: [], socials: [], birth_day: null, birth_month: null, birth_year: null, notes: '', groups: [], favourite: false, person: null, look: {}, phone_id: null, from_phone: false })
export const entryName = (e) => [e.first_name, e.last_name].filter(Boolean).join(' ').trim() || e.nickname || e.company || e.emails?.[0]?.value || e.phones?.[0]?.value || 'No name'
export const sortKey = (e) => (e.first_name || e.last_name || e.nickname || e.company || '').trim()
export const entryText = (e) => [entryName(e), e.nickname, e.company, e.job_title, e.notes, ...(e.groups || []), ...['phones', 'emails', 'websites', 'socials'].flatMap((k) => (e[k] || []).map((x) => x.value)), ...(e.addresses || []).map((a) => [a.street, a.city, a.country].join(' '))].join(' ')
export const phoneDigits = (s) => String(s || '').replace(/[^\d]/g, '').replace(/^00/, '').slice(-10)

// what is kept: only the columns of roar_book
const COLS = ['first_name', 'last_name', 'nickname', 'company', 'job_title', 'photo_url', 'phones', 'emails', 'addresses', 'websites', 'socials', 'birth_day', 'birth_month', 'birth_year', 'notes', 'groups', 'favourite', 'person', 'look', 'phone_id', 'from_phone']
const clean = (e) => {
  const o = {}
  for (const k of COLS) o[k] = e[k] ?? emptyEntry()[k]
  for (const k of ['phones', 'emails', 'websites', 'socials']) o[k] = (o[k] || []).map((x) => ({ label: x.label || LABELS[k][0], value: String(x.value || '').trim() })).filter((x) => x.value)
  o.addresses = (o.addresses || []).map((a) => ({ label: a.label || 'home', street: (a.street || '').trim(), city: (a.city || '').trim(), postcode: (a.postcode || '').trim(), country: (a.country || '').trim() })).filter((a) => a.street || a.city || a.postcode || a.country)
  o.groups = [...new Set((o.groups || []).map((g) => g.trim()).filter(Boolean))]
  for (const k of ['first_name', 'last_name', 'nickname', 'company', 'job_title', 'notes']) o[k] = String(o[k] || '').trim()
  for (const k of ['birth_day', 'birth_month', 'birth_year']) o[k] = o[k] ? Number(o[k]) || null : null
  o.look = o.look && typeof o.look === 'object' && !Array.isArray(o.look) ? o.look : {}
  return o
}

export const keptBook = (me) => { try { return JSON.parse(localStorage.getItem(CACHE(me))) || [] } catch { return [] } }
const keepBook = (me, list) => { try { localStorage.setItem(CACHE(me), JSON.stringify(list)) } catch { /* full */ } }
export async function loadBook(me) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('roar_book').select('*').eq('owner', me).order('first_name').range(from, from + 999)
    if (error) throw error
    out.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  keepBook(me, out)
  return out
}
export async function saveEntry(me, e) {
  const row = { ...clean(e), updated_at: new Date().toISOString() }
  const q = e.id ? supabase.from('roar_book').update(row).eq('id', e.id).eq('owner', me) : supabase.from('roar_book').insert({ ...row, owner: me })
  const { data, error } = await q.select().single()
  if (error) throw error
  return data
}
export async function deleteEntry(me, id) {
  const { error } = await supabase.from('roar_book').delete().eq('id', id).eq('owner', me)
  if (error) throw error
}

/* vCard 3.0 out, 2.1 / 3.0 / 4.0 in */
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const unesc = (s) => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')
const TYPE_OUT = { mobile: 'CELL', work: 'WORK', home: 'HOME', other: 'OTHER' }
export function toVcf(list) {
  return list.map((e) => {
    const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(e.last_name)};${esc(e.first_name)};;;`, `FN:${esc(entryName(e))}`]
    if (e.nickname) L.push(`NICKNAME:${esc(e.nickname)}`)
    if (e.company) L.push(`ORG:${esc(e.company)}`)
    if (e.job_title) L.push(`TITLE:${esc(e.job_title)}`)
    for (const p of e.phones || []) L.push(`TEL;TYPE=${TYPE_OUT[p.label] || 'VOICE'}:${p.value}`)
    for (const m of e.emails || []) L.push(`EMAIL;TYPE=INTERNET,${TYPE_OUT[m.label] || 'OTHER'}:${m.value}`)
    for (const a of e.addresses || []) L.push(`ADR;TYPE=${TYPE_OUT[a.label] || 'OTHER'}:;;${esc(a.street)};${esc(a.city)};;${esc(a.postcode)};${esc(a.country)}`)
    for (const w of e.websites || []) L.push(`URL:${w.value}`)
    for (const s of e.socials || []) L.push(`X-SOCIALPROFILE;TYPE=${s.label}:${s.value}`)
    if (e.birth_month && e.birth_day) L.push(`BDAY:${e.birth_year ? String(e.birth_year) : '--'}${String(e.birth_month).padStart(2, '0')}${String(e.birth_day).padStart(2, '0')}`)
    if (e.groups?.length) L.push(`CATEGORIES:${e.groups.map(esc).join(',')}`)
    if (e.notes) L.push(`NOTE:${esc(e.notes)}`)
    if (e.photo_url) L.push(`PHOTO;VALUE=URI:${e.photo_url}`)
    L.push('END:VCARD')
    return L.join('\r\n')
  }).join('\r\n') + '\r\n'
}
const labelOf = (params, kind) => {
  const t = params.toUpperCase()
  if (kind === 'phones' && /CELL|MOBILE|IPHONE/.test(t)) return 'mobile'
  if (/WORK/.test(t)) return 'work'
  if (/HOME/.test(t)) return 'home'
  return kind === 'phones' ? 'mobile' : kind === 'emails' ? 'other' : kind === 'addresses' ? 'home' : 'other'
}
const qp = (s) => s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
export function parseVcf(text) {
  const lines = String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const out = []
  let e = null
  for (const raw of lines) {
    const line = raw.trim()
    if (/^BEGIN:VCARD/i.test(line)) { e = emptyEntry(); continue }
    if (/^END:VCARD/i.test(line)) { if (e && (entryName(e) !== 'No name' || e.phones.length || e.emails.length)) out.push(e); e = null; continue }
    if (!e) continue
    const i = line.indexOf(':')
    if (i < 0) continue
    let head = line.slice(0, i)
    let val = line.slice(i + 1)
    head = head.replace(/^item\d+\./i, '')
    const [name, ...ps] = head.split(';')
    const params = ps.join(';')
    if (/ENCODING=QUOTED-PRINTABLE/i.test(params)) { try { val = decodeURIComponent(escape(qp(val))) } catch { val = qp(val) } }
    const N = name.toUpperCase()
    if (N === 'N') { const [last, first] = val.split(';').map(unesc); e.last_name = last || ''; e.first_name = first || '' }
    else if (N === 'FN') { if (!e.first_name && !e.last_name) { const parts = unesc(val).trim().split(/\s+/); e.first_name = parts.shift() || ''; e.last_name = parts.join(' ') } }
    else if (N === 'NICKNAME') e.nickname = unesc(val)
    else if (N === 'ORG') e.company = unesc(val.split(';')[0])
    else if (N === 'TITLE') e.job_title = unesc(val)
    else if (N === 'TEL') e.phones.push({ label: labelOf(params, 'phones'), value: val.replace(/^tel:/i, '').trim() })
    else if (N === 'EMAIL') e.emails.push({ label: labelOf(params, 'emails'), value: val.trim() })
    else if (N === 'ADR') { const p = val.split(';').map(unesc); e.addresses.push({ label: labelOf(params, 'addresses'), street: [p[1], p[2]].filter(Boolean).join(' '), city: p[3] || '', postcode: p[5] || '', country: p[6] || '' }) }
    else if (N === 'URL') e.websites.push({ label: 'website', value: unesc(val) })
    else if (N === 'X-SOCIALPROFILE') { const t = (params.match(/TYPE=([^;:]+)/i)?.[1] || 'other').toLowerCase(); e.socials.push({ label: LABELS.socials.includes(t) ? t : 'other', value: unesc(val) }) }
    else if (N === 'BDAY') { const d = val.replace(/[^\d-]/g, ''); const m = d.match(/^(?:(\d{4})|--)-?(\d{2})-?(\d{2})/); if (m) { e.birth_year = m[1] ? Number(m[1]) : null; e.birth_month = Number(m[2]); e.birth_day = Number(m[3]) } }
    else if (N === 'CATEGORIES') e.groups = unesc(val).split(',').map((g) => g.trim()).filter(Boolean)
    else if (N === 'NOTE') e.notes = unesc(val)
    else if (N === 'PHOTO' && /^https?:/i.test(val)) e.photo_url = val
  }
  return out
}

/* the same person already in the book: a shared email, a shared phone number (its last 10 digits) or the same name
   with nothing else to tell them apart */
export function findSame(book, e) {
  const mails = new Set((e.emails || []).map((m) => m.value.toLowerCase()))
  const tels = new Set((e.phones || []).map((p) => phoneDigits(p.value)).filter((d) => d.length >= 7))
  return book.find((b) => (b.emails || []).some((m) => mails.has(m.value.toLowerCase())) || (b.phones || []).some((p) => tels.has(phoneDigits(p.value))))
    || (!mails.size && !tels.size ? book.find((b) => fold(entryName(b)) === fold(entryName(e))) : null)
}
const union = (a = [], b = [], key = (x) => x.value.toLowerCase()) => { const seen = new Set(a.map(key)); return [...a, ...b.filter((x) => !seen.has(key(x)))] }
export function mergeEntry(a, b) {
  const o = { ...a }
  for (const k of ['first_name', 'last_name', 'nickname', 'company', 'job_title', 'photo_url', 'notes', 'birth_day', 'birth_month', 'birth_year']) if (!o[k] && b[k]) o[k] = b[k]
  o.phones = union(a.phones, b.phones, (x) => phoneDigits(x.value))
  o.emails = union(a.emails, b.emails)
  o.websites = union(a.websites, b.websites)
  o.socials = union(a.socials, b.socials)
  o.addresses = union(a.addresses, b.addresses, (x) => fold(`${x.street} ${x.city}`))
  o.groups = [...new Set([...(a.groups || []), ...(b.groups || [])])]
  return o
}
export async function importEntries(me, book, incoming, onStep) {
  let added = 0
  let merged = 0
  const now = [...book]
  for (let i = 0; i < incoming.length; i++) {
    const e = incoming[i]
    const same = findSame(now, e)
    if (same) {
      const m = mergeEntry(same, e)
      if (JSON.stringify(clean(m)) !== JSON.stringify(clean(same))) { const saved = await saveEntry(me, m); now[now.indexOf(same)] = saved; merged++ }
    } else { now.push(await saveEntry(me, e)); added++ }
    onStep?.(i + 1, incoming.length)
  }
  keepBook(me, now)
  return { added, merged, book: now }
}

// the phone's own Contacts, inside the iPhone app (the same plugin as Find Friends, phone.jsx)
const phonePlugin = () => {
  const C = typeof window !== 'undefined' ? window.Capacitor : null
  if (!C?.isNativePlatform?.()) return null
  return C.Plugins?.Contacts || C.registerPlugin?.('Contacts') || (C.nativePromise ? { requestPermissions: (o = {}) => C.nativePromise('Contacts', 'requestPermissions', o), getContacts: (o = {}) => C.nativePromise('Contacts', 'getContacts', o), createContact: (o = {}) => C.nativePromise('Contacts', 'createContact', o), checkPermissions: (o = {}) => C.nativePromise('Contacts', 'checkPermissions', o) } : null)
}
export const phoneBookOn = () => !!phonePlugin()
export async function readPhoneContacts({ silent = false } = {}) {
  const P = phonePlugin()
  if (!P) throw new Error('The phone\'s contacts can be read only in the RoarMe app for iPhone.')
  const perm = silent ? await (P.checkPermissions ? P.checkPermissions() : P.requestPermissions()) : await P.requestPermissions()
  if (perm?.contacts !== 'granted' && perm?.contacts !== 'limited') throw new Error('RoarMe may not read your contacts. Allow it in the iPhone\'s Settings > RoarMe > Contacts.')
  // no note: an iPhone hands the notes only to apps with Apple's special Contacts Notes entitlement, and asking for them
  // without it brought back nothing at all (Alex, 30 Nov: "it does not show the phone's contacts"); if the fuller ask
  // still comes back empty, ask again for what Find Friends asks, which is known to work
  let contacts = []
  try { ({ contacts = [] } = await P.getContacts({ projection: { name: true, organization: true, birthday: true, phones: true, emails: true, urls: true, postalAddresses: true } })) } catch { contacts = [] }
  if (!contacts.length) ({ contacts = [] } = await P.getContacts({ projection: { name: true, phones: true, emails: true } }))
  if (!silent) setTimeout(() => window.dispatchEvent(new CustomEvent('roarme-contacts-ok')), 0)
  const lab = (t, kind) => labelOf(String(t || ''), kind)
  return contacts.map((c) => ({
    ...emptyEntry(),
    first_name: c.name?.given || '', last_name: c.name?.family || '', nickname: '',
    company: c.organization?.company || '', job_title: c.organization?.jobTitle || '',
    phones: (c.phones || []).map((p) => ({ label: lab(p.type || p.label, 'phones'), value: p.number || '' })).filter((p) => p.value),
    emails: (c.emails || []).map((m) => ({ label: lab(m.type || m.label, 'emails'), value: m.address || '' })).filter((m) => m.value),
    websites: (c.urls || []).map((u) => ({ label: 'website', value: typeof u === 'string' ? u : u.url || '' })).filter((u) => u.value),
    addresses: (c.postalAddresses || []).map((a) => ({ label: lab(a.type || a.label, 'addresses'), street: a.street || '', city: a.city || '', postcode: a.postcode || '', country: a.country || '' })),
    birth_day: c.birthday?.day || null, birth_month: c.birthday?.month || null, birth_year: c.birthday?.year || null,
    notes: c.note || '', phone_id: c.contactId || c.id || null,
  })).filter((e) => entryName(e) !== 'No name' || e.phones.length || e.emails.length)
}
/* Merge with iPhone Contact (Alex, 30 Nov): the iPhone contact that is this same person. A RoarMe person is found the way
   Find Friends finds them (only hashes of the iPhone contact's numbers and emails are compared with what the server
   said, kept on the phone by friendsFromContacts); anyone else by the same number or email. null when nothing matches:
   then the person picks the contact from the list by hand. */
export async function phoneMatch(me, e, list) {
  if (e.person) {
    let hits = keptPhoneHits(me.id)
    if (!Object.keys(hits).length) { try { await friendsFromContacts() } catch { /* no answer: by hand */ } hits = keptPhoneHits(me.id) }
    const { data: { user } } = await supabase.auth.getUser()
    const cc = user?.phone ? countryOf(user.phone) : '30'
    for (const c of list) {
      const keys = [...c.phones.map((p) => contactDigits(p.value, cc)).filter((d) => d.length >= 8), ...c.emails.map((m) => m.value.trim().toLowerCase())]
      for (const k of keys) if (hits[await sha256hex(k)]?.id === e.person) return c
    }
  }
  return findSame(list.filter((c) => c.phones.length || c.emails.length), e) || null
}

// one contact into the phone's own Contacts; elsewhere (or if the plugin cannot) its .vcf goes to the share sheet / a download
const phoneShape = (e) => ({
  name: { given: e.first_name, family: e.last_name },
  organization: { company: e.company, jobTitle: e.job_title },
  phones: (e.phones || []).map((p) => ({ type: p.label === 'mobile' ? 'mobile' : p.label, label: p.label, number: p.value })),
  emails: (e.emails || []).map((m) => ({ type: m.label, label: m.label, address: m.value })),
  urls: (e.websites || []).map((w) => w.value),
  postalAddresses: (e.addresses || []).map((a) => ({ type: a.label, label: a.label, street: a.street, city: a.city, postcode: a.postcode, country: a.country })),
  birthday: e.birth_month && e.birth_day ? { day: e.birth_day, month: e.birth_month, ...(e.birth_year ? { year: e.birth_year } : {}) } : undefined,
})
/* One contact into the iPhone's Contacts through RoarMe's own plugin (mobile/ios-app/RoarContacts.swift): bound to an
   iPhone contact (phone_id) it updates that very contact, else it adds one and the entry keeps its id, so the next
   change goes to the same contact. undefined when this build has no such plugin, null outside the iPhone app. */
export async function writePhone(me, e) {
  const C = typeof window !== 'undefined' ? window.Capacitor : null
  if (!C?.isNativePlatform?.() || !C.nativePromise) return null
  const r = await C.nativePromise('RoarContacts', 'save', { id: e.phone_id || '', contact: phoneShape(e) })
    .catch((x) => { if (/not implemented|unimplemented|not available/i.test(String(x?.message || x))) return undefined; throw x })
  if (r === undefined) return undefined
  const id = r?.id || null
  if (id && id !== e.phone_id && e.id && me) await supabase.from('roar_book').update({ phone_id: id }).eq('id', e.id).eq('owner', me)
  return id
}
export async function toPhone(e, me) {
  const P = phonePlugin()
  if (P) {
    try { const id = await writePhone(me, e); if (id) return 'phone' } catch { /* the older way */ }
  }
  if (P?.createContact) {
    try {
      await P.requestPermissions()
      await P.createContact({ contact: { ...phoneShape(e), note: e.notes } })
      return 'phone'
    } catch { /* fall through to the file */ }
  }
  await shareVcf([e], `${entryName(e)}.vcf`)
  return 'file'
}
export async function shareVcf(list, name = 'RoarMe contacts.vcf') {
  const file = new File([toVcf(list)], name.replace(/[\\/:*?"<>|]/g, ''), { type: 'text/vcard' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return } catch (err) { if (err?.name === 'AbortError') return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file); a.download = file.name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/* small line signs of our own, in the hand of ui.jsx I */
const LK = {
  brush: svg(<><path d="M14.5 4.5l5 5L10 19H5v-5z" /><path d="M12.5 6.5l5 5" /></>),
  photo: svg(<><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 17 5-4 4 3 3-2 4 3" /></>),
  auto: svg(<><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /><circle cx="12" cy="12" r="3.2" /></>),
  none: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M6 18 18 6" /></>),
}
const B = {
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></>),
  pin: svg(<><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  cake: svg(<><path d="M4 20h16M5 20v-7h14v7M8 13V9M12 13V9M16 13V9" /><path d="M8 6.5c0-1 1-2 0-3M12 6.5c0-1 1-2 0-3M16 6.5c0-1 1-2 0-3" /></>),
  globe: svg(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
  tag: svg(<><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8" r="1.5" /></>),
  note: svg(<><path d="M5 4h14v16H5z" /><path d="M8 9h8M8 13h8M8 17h5" /></>),
  at: svg(<><circle cx="12" cy="12" r="4" /><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" /></>),
  star: svg(<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />),
  share: svg(<><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 13v6h14v-6" /></>),
  down: svg(<><path d="M12 4v12M7 11l5 5 5-5M5 20h14" /></>),
  add: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>),
  del: svg(<><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>),
}
const telHref = (v) => `tel:${String(v).replace(/[^\d+]/g, '')}`
const ageOf = (e) => {
  if (!e.birth_year || !e.birth_month || !e.birth_day) return null
  const t = new Date()
  let a = t.getFullYear() - e.birth_year
  if (t.getMonth() + 1 < e.birth_month || (t.getMonth() + 1 === e.birth_month && t.getDate() < e.birth_day)) a--
  return a >= 0 && a < 130 ? a : null
}
const socialHref = (s) => {
  const v = s.value.replace(/^@/, '')
  if (/^https?:/i.test(s.value)) return s.value
  return { instagram: `https://instagram.com/${v}`, x: `https://x.com/${v}`, tiktok: `https://www.tiktok.com/@${v}`, linkedin: `https://www.linkedin.com/in/${v}`, facebook: `https://facebook.com/${v}`, youtube: `https://youtube.com/@${v}` }[s.label] || ''
}
const webHref = (v) => (/^https?:/i.test(v) ? v : `https://${v}`)

function Row({ icon, label, children, href, onCopy }) {
  const body = <><span className="bk-ico">{icon}</span><span className="bk-txt"><small>{label}</small><span>{children}</span></span></>
  if (href) return <a className="bk-row" href={href} target={/^https?:/.test(href) ? '_blank' : undefined} rel="noopener noreferrer">{body}</a>
  return <button type="button" className="bk-row" onClick={onCopy}>{body}</button>
}

/* a contact's card: the picture, the name and what they do; the round actions; then one soft box for each kind of
   detail, no lines inside a box; Share / Save to Phone / Favourite grouped; Delete alone */
/* One card for every contact (Alex, 30 Nov: "the same card, and the notes shown when something is written; only what is
   filled shows"): an address-book entry, a RoarMe person in it, or a RoarMe person not yet in it (inBook false: an
   entry made from them, Add to Contacts in place of Delete). A RoarMe person adds the last seen line, the link
   button, @username, Block and Report. */
export function BookCard({ me, entry: e, person, onShare, onEdit, onClose, onMessage, onCall, onInvite, onFav, onDelete, toast, inBook = true, onAddBook, blocked, onBlock }) {
  const name = entryName(e)
  const sub = [e.job_title, e.company].filter(Boolean).join(' · ')
  const copy = async (v, what) => { try { await navigator.clipboard.writeText(v); toast?.(`${what} copied`) } catch { toast?.(v) } }
  const tel = e.phones?.[0]?.value
  const mail = e.emails?.[0]?.value
  const age = ageOf(e)
  // on RoarMe and with a number: Call asks which (Alex, 22 Nov: "the choice to call through the carrier")
  const [callMenu, setCallMenu] = useState(false)
  const [qrOpen, setQrOpen] = useState(false) // their QR code over the whole screen
  const copyLink = async (v, done) => {
    try { await navigator.clipboard.writeText(v); toast?.(done); return } catch { /* not allowed here */ }
    try { const t = document.createElement('textarea'); t.value = v; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); toast?.(ok ? done : v) } catch { toast?.(v) }
  }
  const seen = person ? [statusOf(person), lastSeenText(person), batteryText(person)].filter(Boolean).join(' · ') : ''
  const photo = e.photo_url || person?.avatar_url || ''
  const tint = useTint(photo)
  const look = lookFor(e.look, e.person || person?.id)
  const imgTint = useTint(posterOf(look, photo))
  const tone = toneOf(backdropOf(look, tint, photo, imgTint))
  return (
    <Modal title="" onClose={onClose} page back tone={tone}>
      <div className="cc bk">
        <div className="cc-top"><button type="button" className="pill-btn" onClick={onEdit}>Edit</button></div>
        <LookAvatar look={look} photo={photo} name={name} size={96} />
        <h2 className="cc-name">{name}</h2>
        {(sub || e.nickname) && <p className="cc-sub">{sub || e.nickname}</p>}
        {person ? (seen ? <p className="cc-sub">{seen}</p> : <p className="bk-on"><i />On RoarMe</p>) : null}
        <div className="cc-acts">
          {person && <button type="button" onClick={onMessage} aria-label="Message">{I.chats}</button>}
          {person
            ? <span className="bk-callwrap"><button type="button" className={callMenu ? 'on' : ''} onClick={() => (e.phones?.length ? setCallMenu((v) => !v) : onCall(false))} aria-label="Call">{I.phone}</button>
              {callMenu && (
                <>
                  <button type="button" className="scrim" aria-label="Close" onClick={() => setCallMenu(false)} />
                  <div className="menu bk-callmenu">
                    <button type="button" onClick={() => { setCallMenu(false); onCall(false) }}>{I.chats}<span>RoarMe Call</span></button>
                    {e.phones.map((p, i) => <a key={i} href={telHref(p.value)} onClick={() => setCallMenu(false)}>{I.phone}<span>{`Phone Call · ${p.value}`}</span></a>)}
                  </div>
                </>
              )}</span>
            : tel && <a href={telHref(tel)} aria-label="Call">{I.phone}</a>}
          {person && <button type="button" onClick={() => onCall(true)} aria-label="Video call">{I.video}</button>}
          {!person && tel && <a href={`sms:${tel.replace(/[^\d+]/g, '')}`} aria-label="Message">{I.chats}</a>}
          {mail && <a href={`mailto:${mail}`} aria-label="Email">{B.mail}</a>}
          {person && <button type="button" onClick={() => copyLink(inviteLink(person.username), 'Contact link copied')} aria-label="Copy Link">{I.link}</button>}
        </div>
        {person && <div className="bk-box bk-qrwrap"><Row icon={B.at} label="username" onCopy={() => copyLink(`@${person.username}`, 'Username copied')}>@{person.username}</Row>
          <button type="button" className="bk-qr" onClick={() => setQrOpen(true)} aria-label="QR Code" title="QR Code">{QR_I}</button></div>}
        {qrOpen && person && <ContactQr username={person.username} toast={toast} onClose={() => setQrOpen(false)} />}
        {!person && tel && <div className="bk-invite"><span>{(e.first_name || name).split(' ')[0]} isn't on RoarMe yet</span><button type="button" className="pill-btn" onClick={onInvite}>Invite</button></div>}
        {!!e.phones?.length && <div className="bk-box">{e.phones.map((p, i) => <Row key={i} icon={I.phone} label={p.label} href={telHref(p.value)}>{p.value}</Row>)}</div>}
        {!!e.emails?.length && <div className="bk-box">{e.emails.map((m, i) => <Row key={i} icon={B.mail} label={m.label} href={`mailto:${m.value}`}>{m.value}</Row>)}</div>}
        {!!e.addresses?.length && <div className="bk-box">{e.addresses.map((a, i) => {
          const one = [a.street, [a.postcode, a.city].filter(Boolean).join(' '), a.country].filter(Boolean)
          return <Row key={i} icon={B.pin} label={a.label} href={`https://maps.apple.com/?q=${encodeURIComponent(one.join(', '))}`}>{one.map((l, j) => <span key={j} className="bk-line">{l}</span>)}</Row>
        })}</div>}
        {(e.birth_month || e.websites?.length || e.socials?.length) ? (
          <div className="bk-box">
            {e.birth_month && e.birth_day ? <Row icon={B.cake} label="birthday" onCopy={() => {}}>{`${e.birth_day} ${MONTHS[e.birth_month - 1]}${e.birth_year ? ` ${e.birth_year}` : ''}${age != null ? ` · ${age} years` : ''}`}</Row> : null}
            {(e.websites || []).map((w, i) => <Row key={`w${i}`} icon={B.globe} label={w.label} href={webHref(w.value)}>{w.value}</Row>)}
            {(e.socials || []).map((s, i) => <Row key={`s${i}`} icon={B.at} label={s.label} href={socialHref(s) || undefined} onCopy={() => copy(s.value, s.label)}>{s.value}</Row>)}
          </div>
        ) : null}
        {(e.groups?.length || e.notes) ? (
          <div className="bk-box">
            {!!e.groups?.length && <div className="bk-row bk-still"><span className="bk-ico">{B.tag}</span><span className="bk-txt"><small>groups</small><span className="bk-chips">{e.groups.map((g) => <i key={g} className="bk-chip">{g}</i>)}</span></span></div>}
            {e.notes && <div className="bk-row bk-still"><span className="bk-ico">{B.note}</span><span className="bk-txt"><small>notes</small><span className="bk-notes">{e.notes}</span></span></div>}
          </div>
        ) : null}
        {person?.id && <HubMemberBox me={me} personId={person.id} toast={toast} />}
        <div className="bk-box bk-links">
          {!inBook && onAddBook && <button type="button" onClick={onAddBook}>{B.add}<span>Save Contact</span></button>}
          <button type="button" onClick={() => (onShare ? onShare() : shareVcf([e], `${name}.vcf`))}>{B.share}<span>Share Contact</span></button>
          {phoneBookOn() && !(e.look?.merged || (e.person && e.phones?.length)) && <button type="button" onClick={() => onEdit({ merge: true })}>{I.phone}<span>Merge with iPhone Contact</span></button>}
          <button type="button" onClick={onFav}>{B.star}<span>{e.favourite ? 'Remove from Favourites' : 'Add to Favourites'}</span></button>
        </div>
        {/* Block and Report side by side, Delete under them (Alex, 6 Dec 2026) */}
        {person && (
          <div className="bk-pair">
            {onBlock && <div className="bk-box bk-links"><button type="button" className="danger" onClick={onBlock}><span>{blocked ? 'Unblock' : 'Block'}</span></button></div>}
            <div className="bk-box bk-links"><button type="button" className="danger" onClick={() => report({ person })}><span>Report</span></button></div>
          </div>
        )}
        {inBook && onDelete && <div className="bk-box bk-links"><button type="button" className="danger bk-del" onClick={onDelete}><span>Delete Contact</span></button></div>}
      </div>
    </Modal>
  )
}

/* New Contact / Edit Contact: the soft boxes of the sample; "add phone" and the rest add a line, the red minus takes
   it away, the blue word in front of a line changes its kind */
function Lines({ kind, items, set, placeholder, inputMode }) {
  const labels = LABELS[kind]
  const put = (i, patch) => set(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <>
      {items.map((x, i) => (
        <div key={i} className="bk-line-in">
          <button type="button" className="bk-minus" onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Remove">{B.del}</button>
          <button type="button" className="bk-lab" onClick={() => put(i, { label: labels[(labels.indexOf(x.label) + 1) % labels.length] })}>{x.label}</button>
          <input value={x.value} onChange={(ev) => put(i, { value: ev.target.value })} placeholder={placeholder} inputMode={inputMode} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        </div>
      ))}
      <button type="button" className="bk-add" onClick={() => set([...items, { label: labels[Math.min(items.length, labels.length - 1)], value: '' }])}>{B.add}<span>add {kind === 'phones' ? 'phone' : kind === 'emails' ? 'email' : kind === 'websites' ? 'website' : 'social profile'}</span></button>
    </>
  )
}

export function BookEdit({ me, entry, allGroups = [], onSaved, onClose, findPerson, onDelete, toneRoom, autoMerge = false }) {
  // Text Tone (Alex, 30 Nov, from the iPhone's Edit Contact): the sound of this person's messages, kept on my side of our
  // chat (roar_members.sound, the same the profile's Notifications and Sounds sets); shown only when there is a chat
  const [tone, setTone] = useState(null)
  useEffect(() => {
    if (!toneRoom) return
    supabase.from('roar_members').select('*').eq('room_id', toneRoom).eq('user_id', me.id).maybeSingle().then(({ data }) => setTone(data?.sound || ''))
  }, [toneRoom, me.id])
  const pickTone = async (k) => {
    setTone(k); if (k) chime(k)
    const { error } = await supabase.from('roar_members').update({ sound: k || null }).eq('room_id', toneRoom).eq('user_id', me.id)
    if (error) setErr(errText(error))
  }
  const [e, setE] = useState(() => ({ ...emptyEntry(), ...(entry || {}) }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [savedNote, setSavedNote] = useState('')
  const [crop, setCrop] = useState(null)
  const [groupIn, setGroupIn] = useState('')
  const [bdayOpen, setBdayOpen] = useState(!!(entry?.birth_month))
  const [linkIn, setLinkIn] = useState('')
  const picRef = useRef(null)
  const set = (patch) => setE((o) => ({ ...o, ...patch }))
  const groupsOffer = useMemo(() => allGroups.filter((g) => !e.groups.includes(g)), [allGroups, e.groups])
  const save = async () => {
    const c = clean(e)
    if (!c.first_name && !c.last_name && !c.company && !c.nickname && !c.phones.length && !c.emails.length) { setErr('Give the contact a name, a phone or an email.'); return }
    setBusy(true); setErr('')
    try { onSaved(await saveEntry(me.id, { ...e, id: entry?.id })) } catch (x) { setErr(errText(x)) } finally { setBusy(false) }
  }
  const pickPic = async (file) => {
    setCrop(null)
    if (!file) return
    try {
      const path = `${me.id}/book-${Date.now()}.jpg`
      const up = await supabase.storage.from('roar-avatars').upload(path, file, { contentType: 'image/jpeg' })
      if (up.error) throw up.error
      setE((o) => ({ ...o, photo_url: supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl, look: { ...(o.look || {}), pic: { ...(o.look?.pic || {}), kind: 'photo' } } }))
    } catch (x) { setErr(errText(x)) }
  }
  const addGroup = (g) => { const v = (g ?? groupIn).trim(); if (v && !e.groups.includes(v)) set({ groups: [...e.groups, v] }); setGroupIn('') }
  const link = async () => {
    const u = linkIn.trim().replace(/^@/, '').toLowerCase()
    if (!u) return
    const p = await findPerson(u)
    if (!p) { setErr(`No one on RoarMe is @${u}.`); return }
    set({ person: p.id, photo_url: e.photo_url || '' }); setLinkIn(''); setErr('')
  }
  const linked = e.person ? findPerson.byId?.(e.person) : null
  // Merge with iPhone Contact: the match found, or the iPhone's list to pick from by hand
  const [mp, setMp] = useState(null) // null | { busy } | { match } | { list, q }
  const mergeIn = (c) => { setE((o) => ({ ...mergeEntry(o, { ...c, first_name: '', last_name: '', nickname: '', photo_url: '' }), look: { ...(o.look || {}), merged: true } })); setMp(null) }
  const startMerge = async () => {
    setErr(''); setMp({ busy: true })
    try {
      const list = await readPhoneContacts()
      const match = await phoneMatch(me, e, list)
      setMp(match ? { match, list } : { list, q: '' })
    } catch (x) { setMp(null); setErr(errText(x)) }
  }
  // Merge pressed on the contact's card: start it as Edit opens
  useEffect(() => { if (autoMerge && phoneBookOn()) startMerge() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const pickList = useMemo(() => {
    if (!mp?.list || mp.match) return []
    const nm = fold(entryName(e)), words = nm.split(/\s+/).filter((w) => w.length > 1)
    const q = fold(mp.q || '')
    const score = (c) => { const n = fold(entryName(c)); return n === nm ? 3 : words.filter((w) => n.includes(w)).length ? 2 : 0 }
    return mp.list.filter((c) => !q || fold(`${entryName(c)} ${c.company} ${c.phones.map((p) => p.value).join(' ')} ${c.emails.map((m) => m.value).join(' ')}`).includes(q))
      .map((c) => [score(c), c]).sort((a, b) => b[0] - a[0] || entryName(a[1]).localeCompare(entryName(b[1]))).map(([, c]) => c).slice(0, 200)
  }, [mp, e])
  const shown = entryName(e) === 'No name' ? '' : entryName(e)
  const photo = e.photo_url || linked?.avatar_url || ''
  const tint = useTint(photo)
  const imgTint = useTint(posterOf(e.look, photo))
  const pageTone = toneOf(backdropOf(e.look, tint, photo, imgTint))
  const [lookOpen, setLookOpen] = useState(false)
  return (
    <Modal title="" onClose={onClose} page tone={pageTone}>
      <div className="cc bk bk-form">
        <div className="bk-ftop">
          <button type="button" className="round" onClick={onClose} aria-label="Cancel">{I.x}</button>
          <b>{entry?.id || entry?.person ? 'Edit Contact' : 'New Contact'}</b>
          <button type="button" className="round bk-save" disabled={busy} onClick={save} aria-label="Save">{I.check}</button>
        </div>
        <div className="bk-pic">
          <button type="button" className="bk-pic-face" onClick={() => setLookOpen(true)} aria-label="Style">
            {photo || shown || e.look?.pic?.kind ? <LookAvatar look={e.look} photo={photo} name={shown || '?'} size={88} /> : <span className="bk-pic-empty">{I.camera}</span>}
          </button>
          <button type="button" className="pill-btn bk-style" onClick={() => setLookOpen(true)}>{LK.brush}<span>Style</span></button>
        </div>
        <div className="bk-box bk-fields">
          <input value={e.first_name} onChange={(ev) => set({ first_name: ev.target.value })} placeholder="First name" autoComplete="off" />
          <input value={e.last_name} onChange={(ev) => set({ last_name: ev.target.value })} placeholder="Last name" autoComplete="off" />
          <input value={e.job_title} onChange={(ev) => set({ job_title: ev.target.value })} placeholder="Job title" autoComplete="off" />
          <input value={e.company} onChange={(ev) => set({ company: ev.target.value })} placeholder="Company" autoComplete="off" />
        </div>
        <div className="bk-box"><Lines kind="phones" items={e.phones} set={(v) => set({ phones: v })} placeholder="Phone" inputMode="tel" /></div>
        <div className="bk-box"><Lines kind="emails" items={e.emails} set={(v) => set({ emails: v })} placeholder="Email" inputMode="email" /></div>
        <div className="bk-box">
          {e.addresses.map((a, i) => {
            const put = (patch) => set({ addresses: e.addresses.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
            return (
              <div key={i} className="bk-addr">
                <div className="bk-line-in">
                  <button type="button" className="bk-minus" onClick={() => set({ addresses: e.addresses.filter((_, j) => j !== i) })} aria-label="Remove">{B.del}</button>
                  <button type="button" className="bk-lab" onClick={() => put({ label: LABELS.addresses[(LABELS.addresses.indexOf(a.label) + 1) % LABELS.addresses.length] })}>{a.label}</button>
                  <input value={a.street} onChange={(ev) => put({ street: ev.target.value })} placeholder="Street" />
                </div>
                <div className="bk-addr-2">
                  <input value={a.postcode} onChange={(ev) => put({ postcode: ev.target.value })} placeholder="Postcode" />
                  <input value={a.city} onChange={(ev) => put({ city: ev.target.value })} placeholder="City" />
                  <input value={a.country} onChange={(ev) => put({ country: ev.target.value })} placeholder="Country" />
                </div>
              </div>
            )
          })}
          <button type="button" className="bk-add" onClick={() => set({ addresses: [...e.addresses, { label: e.addresses.length ? 'work' : 'home', street: '', city: '', postcode: '', country: '' }] })}>{B.add}<span>add address</span></button>
        </div>
        <div className="bk-box">
          {bdayOpen ? (
            <div className="bk-line-in bk-bday">
              <button type="button" className="bk-minus" onClick={() => { setBdayOpen(false); set({ birth_day: null, birth_month: null, birth_year: null }) }} aria-label="Remove">{B.del}</button>
              <span className="bk-lab">birthday</span>
              <select value={e.birth_day || ''} onChange={(ev) => set({ birth_day: Number(ev.target.value) || null })} aria-label="Day"><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
              <select value={e.birth_month || ''} onChange={(ev) => set({ birth_month: Number(ev.target.value) || null })} aria-label="Month"><option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
              <input value={e.birth_year || ''} onChange={(ev) => set({ birth_year: ev.target.value.replace(/\D/g, '').slice(0, 4) || null })} placeholder="Year" inputMode="numeric" />
            </div>
          ) : <button type="button" className="bk-add" onClick={() => setBdayOpen(true)}>{B.add}<span>add birthday</span></button>}
          <Lines kind="websites" items={e.websites} set={(v) => set({ websites: v })} placeholder="Website" inputMode="url" />
          <Lines kind="socials" items={e.socials} set={(v) => set({ socials: v })} placeholder="@username" />
        </div>
        <div className="bk-box bk-groups">
          <span className="bk-lab">groups</span>
          <span className="bk-chips">
            {e.groups.map((g) => <button key={g} type="button" className="bk-chip on" onClick={() => set({ groups: e.groups.filter((x) => x !== g) })}>{g} ×</button>)}
            {groupsOffer.slice(0, 8).map((g) => <button key={g} type="button" className="bk-chip" onClick={() => addGroup(g)}>+ {g}</button>)}
            <input className="bk-chip-in" value={groupIn} onChange={(ev) => setGroupIn(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addGroup() } }} onBlur={() => addGroup()} placeholder="New group" maxLength={40} />
          </span>
        </div>
        {toneRoom && tone !== null && (
          <div className="bk-box bk-tone">
            <span className="bk-tone-l">Text Tone</span>
            <span className="bk-tone-v">{(SOUNDS.find(([k]) => k === tone) || [])[1] || 'Default'}</span>
            <span className="bk-tone-c" aria-hidden="true">›</span>
            <select value={tone} onChange={(ev) => pickTone(ev.target.value)} aria-label="Text Tone"><option value="">Default</option>{SOUNDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </div>
        )}
        <div className="bk-box bk-fields"><textarea rows={3} value={e.notes} onChange={(ev) => set({ notes: ev.target.value })} placeholder="Notes" maxLength={4000} /></div>
        <div className="bk-box bk-fields">
          {e.person ? (
            <div className="bk-linked"><span>On RoarMe{linked ? ` · @${linked.username}` : ''}</span><button type="button" className="pill-btn" onClick={() => set({ person: null })}>Unlink</button></div>
          ) : (
            <div className="bk-linked"><input value={linkIn} onChange={(ev) => setLinkIn(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); link() } }} placeholder="Their RoarMe @username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />{linkIn.trim() && <button type="button" className="pill-btn" onClick={link}>Link</button>}</div>
          )}
        </div>
        <div className="bk-box bk-links">
          <button type="button" onClick={async () => { setErr(''); try { const how = await toPhone({ ...clean(e), id: entry?.id }, me.id); if (how === 'phone') setSavedNote('Saved to your iPhone Contacts') } catch (x) { setErr(errText(x)) } }}>{B.down}<span>{phoneBookOn() ? 'Save to iPhone Contacts' : 'Download Contact'}</span></button>
        </div>
        {savedNote && <p className="bk-mnote">{savedNote}</p>}
        {mp?.busy && <p className="bk-mnote">Looking in your iPhone…</p>}
        {entry?.id && onDelete && <div className="bk-box bk-links"><button type="button" className="danger" onClick={onDelete}><span>Delete Contact</span></button></div>}
        {err && <p className="auth-err">{err}</p>}
      </div>
      <input ref={picRef} type="file" accept="image/*" hidden onChange={(ev) => { setCrop(ev.target.files?.[0] || null); ev.target.value = '' }} />
      {crop && <CropModal file={crop} title="Contact photo" onDone={pickPic} onClose={() => setCrop(null)} />}
      {lookOpen && <LookSheet me={me} look={e.look} photo={photo} name={shown || '?'} tint={tint} onPhoto={() => pickPhoto(picRef)} onDone={(look) => { set({ look: e.look?.merged ? { ...look, merged: true } : look }); setLookOpen(false) }} onClose={() => setLookOpen(false)} />}
      {mp?.match && (
        <Modal title="Merge with iPhone Contact" onClose={() => setMp(null)}>
          <div className="bk bk-mfound">
            <p className="bk-mnote">Found in your iPhone Contacts</p>
            <div className="bk-box bk-mrow"><Avatar name={entryName(mp.match)} size={40} /><span><b>{entryName(mp.match)}</b><small>{[mp.match.phones[0]?.value, mp.match.emails[0]?.value].filter(Boolean).join(' · ')}</small></span></div>
            <p className="bk-mnote">Their numbers, emails, company, address, birthday and notes join this contact. The name and photo you gave them stay. Nothing changes on your iPhone.</p>
            <div className="bk-macts">
              <button type="button" className="pill-btn" onClick={() => setMp({ list: mp.list, q: '' })}>Not Them</button>
              <button type="button" className="pill-btn btn-main" onClick={() => mergeIn(mp.match)}>Merge</button>
            </div>
          </div>
        </Modal>
      )}
      {mp?.list && !mp.match && (
        <Modal title="Pick from iPhone Contacts" onClose={() => setMp(null)}>
          <div className="bk bk-mpick">
            <label className="search"><input value={mp.q} onChange={(ev) => setMp({ ...mp, q: ev.target.value })} placeholder="Search" autoComplete="off" autoCorrect="off" spellCheck={false} /></label>
            {!pickList.length && <p className="bk-mnote">No contact found.</p>}
            {pickList.length > 0 && <div className="bk-box bk-mlist">
              {pickList.map((c, i) => (
                <button key={i} type="button" className="bk-mrow" onClick={() => mergeIn(c)}>
                  <Avatar name={entryName(c)} size={34} />
                  <span><b>{entryName(c)}</b><small>{[c.phones[0]?.value, c.emails[0]?.value].filter(Boolean).join(' · ')}</small></span>
                </button>
              ))}
            </div>}
          </div>
        </Modal>
      )}
    </Modal>
  )
}

/* Style: the contact's picture and the page behind it (Alex, 30 Nov, after the iPhone's poster: "something like it, but
   not named the same and not made the same"). Two tabs: Picture (their photo, a pair of colours with the initials, or a
   RoarMoji or Roary on a pair) and Backdrop (Auto from the picture, the theme's own, a colour, or a photo laid soft and
   dark). A tall card on top shows the contact's page as it will be. Kept in the entry's look, seen only by its owner. */
function LookSheet({ me, look, photo, name, tint, onPhoto, onDone, onClose }) {
  const [tab, setTab] = useState('pic')
  const [l, setL] = useState(() => ({ pic: { kind: photo ? 'photo' : 'initials', pair: 0, ...(look?.pic || {}) }, bg: { kind: 'auto', ...(look?.bg || {}) } }))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const bgRef = useRef(null)
  const firstPhoto = useRef(photo)
  // a photo just chosen through Choose a Photo becomes the picture
  useEffect(() => { if (photo && photo !== firstPhoto.current) { firstPhoto.current = photo; setL((o) => ({ ...o, pic: { ...o.pic, kind: 'photo' } })) } }, [photo])
  const pic = (patch) => setL((o) => ({ ...o, pic: { ...o.pic, ...patch } }))
  const bg = (patch) => setL((o) => ({ ...o, bg: { ...o.bg, ...patch } }))
  const imgTint = useTint(posterOf(l, photo))
  const bd = backdropOf(l, tint, photo, imgTint)
  const upBg = async (f) => {
    if (!f) return
    setBusy(true); setErr('')
    try {
      const img = await shrinkImage(f, 1600, 0.82)
      const path = `${me.id}/backdrop-${Date.now()}.jpg`
      const up = await supabase.storage.from('roar-avatars').upload(path, img, { contentType: img.type || 'image/jpeg' })
      if (up.error) throw up.error
      bg({ kind: 'photo', img: supabase.storage.from('roar-avatars').getPublicUrl(path).data.publicUrl })
    } catch (x) { setErr(errText(x)) }
    setBusy(false)
  }
  const autoBd = backdropOf({ pic: l.pic, bg: { kind: 'auto' } }, tint, photo)
  const mojis = MOJI_ON ? MOJI.filter((m) => mojiImg(m.k) && !m.k.startsWith('cam-')) : [] // off for now (15 Dec 2026)
  return (
    <Modal title="Style" onClose={onClose} foot={<button type="button" className="btn-main pill-btn lk-done" onClick={() => onDone(l)}>Done</button>}>
      <div className="lk">
        <div className="lk-tabs" role="tablist">
          <button type="button" className={tab === 'pic' ? 'on' : ''} onClick={() => setTab('pic')}>Picture</button>
          <button type="button" className={tab === 'bg' ? 'on' : ''} onClick={() => setTab('bg')}>Backdrop</button>
        </div>
        <div className={`lk-card${bd ? ' tinted' : ''}${bd?.img && tab === 'bg' ? ' poster' : ''}`} style={bd ? { '--pg-bg': bd.bg, '--pg-img': bd.img ? `url("${bd.img}")` : 'none' } : undefined}>
          {bd?.img && <i className="lk-card-img" />}
          <LookAvatar look={l} photo={photo} name={name} size={tab === 'pic' ? 112 : 84} />
          <b>{name}</b>
          <span className="lk-card-acts"><i /><i /><i /></span>
        </div>
        {tab === 'pic' ? (
          <>
            <p className="lk-cap">Photo</p>
            <div className="lk-row">
              {photo && <button type="button" className={`lk-opt${l.pic.kind === 'photo' ? ' on' : ''}`} onClick={() => pic({ kind: 'photo' })} aria-label="Their photo"><Avatar src={photo} name={name} size={52} /></button>}
              <button type="button" className="lk-opt lk-plain" onClick={onPhoto} aria-label="Choose a photo">{LK.photo}</button>
            </div>
            <p className="lk-cap">{l.pic.kind === 'moji' ? 'Colours' : 'Initials'}</p>
            <div className="lk-row lk-wrap">
              {PAIRS.map(([a, b], i) => (
                <button key={i} type="button" className={`lk-opt${(l.pic.kind === 'initials' || l.pic.kind === 'moji') && (l.pic.pair || 0) === i ? ' on' : ''}`} onClick={() => pic(l.pic.kind === 'moji' ? { pair: i } : { kind: 'initials', pair: i })} aria-label={`Colours ${i + 1}`}>
                  {l.pic.kind === 'moji'
                    ? <span className="av lk-av lk-moji" style={{ width: 52, height: 52, '--ia': a, '--ib': b }}><img src={mojiImg(l.pic.moji)} alt="" draggable="false" /></span>
                    : <span className="av av-init lk-av" style={{ width: 52, height: 52, fontSize: 19, '--ia': a, '--ib': b }}>{initialsOf(name)}</span>}
                </button>
              ))}
            </div>
            {l.pic.kind === 'moji' && <button type="button" className="pill-btn lk-change" onClick={() => pic({ kind: 'initials' })}>Use Initials</button>}
            {MOJI_ON && <p className="lk-cap">RoarMoji</p>}
            <div className="lk-grid">
              {mojis.map((m) => (
                <button key={m.k} type="button" className={`lk-opt${l.pic.kind === 'moji' && l.pic.moji === m.k ? ' on' : ''}`} onClick={() => pic({ kind: 'moji', moji: m.k })} aria-label={m.name}>
                  <img src={mojiImg(m.k)} alt="" loading="lazy" draggable="false" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="lk-row lk-wrap">
              <button type="button" className={`lk-sw${l.bg.kind === 'auto' ? ' on' : ''}`} onClick={() => bg({ kind: 'auto' })} style={autoBd ? { background: autoBd.bg } : undefined}><span>{LK.auto}</span><small>Auto</small></button>
              {photo && <button type="button" className={`lk-sw lk-sw-poster${l.bg.kind === 'poster' ? ' on' : ''}`} onClick={() => bg({ kind: 'poster' })} style={{ backgroundImage: `url("${photo}")` }}><small>Poster</small></button>}
              <button type="button" className={`lk-sw lk-sw-photo${l.bg.kind === 'photo' ? ' on' : ''}`} disabled={busy} onClick={() => (l.bg.img && l.bg.kind !== 'photo' ? bg({ kind: 'photo' }) : pickPhoto(bgRef))} style={l.bg.img ? { backgroundImage: `url("${l.bg.img}")` } : undefined}><span>{LK.photo}</span><small>{busy ? 'Adding…' : 'Photo'}</small></button>
            </div>
            {l.bg.img && l.bg.kind === 'photo' && <button type="button" className="pill-btn lk-change" onClick={() => pickPhoto(bgRef)}>Change Photo</button>}
            <p className="lk-cap">Colour</p>
            <div className="lk-row lk-dots">
              {BG_COLOURS.map((c) => <button key={c} type="button" className={`lk-dot${l.bg.kind === 'color' && l.bg.color === c ? ' on' : ''}`} style={{ background: c }} onClick={() => bg({ kind: 'color', color: c })} aria-label={c} />)}
            </div>
          </>
        )}
        {err && <p className="auth-err">{err}</p>}
      </div>
      <input ref={bgRef} type="file" accept="image/*" hidden onChange={(ev) => { upBg(ev.target.files?.[0]); ev.target.value = '' }} />
    </Modal>
  )
}

/* Import: a .vcf file from anywhere, or (in the iPhone app) the phone's own Contacts; the same person already in the
   book is joined, not doubled. Export: everyone, or one group, as one .vcf. One small window for both. */
export function BookIO({ me, book, groups, onDone, onClose, toast }) {
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [group, setGroup] = useState('')
  const fileRef = useRef(null)
  const run = async (list) => {
    if (!list.length) { setErr('No contacts were found there.'); return }
    setBusy(`Adding 0 of ${list.length}`)
    try {
      const r = await importEntries(me.id, book, list, (n, all) => setBusy(`Adding ${n} of ${all}`))
      onDone(r.book); toast?.(`${r.added} added${r.merged ? `, ${r.merged} joined with ones you had` : ''}`); onClose()
    } catch (x) { setErr(errText(x)); setBusy('') }
  }
  const fromFile = async (f) => { if (!f) return; setErr(''); try { run(parseVcf(await f.text())) } catch (x) { setErr(errText(x)) } }
  const fromPhone = async () => {
    // consent before the contacts go up (App Review, 17 Dec 2026)
    const a = await choose({ icon: 'cloud', title: 'Import your iPhone contacts?', text: 'Your iPhone contacts are uploaded to our server and kept in your Roar Account, where only you see them. You can delete them at any time.', choices: [{ v: 'no', label: 'Not Now' }, { v: 'yes', label: 'Import', main: true }] })
    if (a !== 'yes') return
    setErr(''); setBusy('Reading your contacts'); try { await run(await readPhoneContacts()) } catch (x) { setErr(errText(x)); setBusy('') } }
  const out = group ? book.filter((e) => e.groups?.includes(group)) : book
  return (
    <Modal title="Import and Export" onClose={onClose}>
      <div className="bk bk-io">
        <small className="bk-cap">Import</small>
        <div className="bk-box bk-links">
          <button type="button" disabled={!!busy} onClick={() => fileRef.current?.click()}>{B.down}<span>From a .vcf File</span></button>
          {phoneBookOn() && <button type="button" disabled={!!busy} onClick={fromPhone}>{I.phone}<span>From iPhone Contacts</span></button>}
        </div>
        <small className="bk-cap">Export</small>
        {groups.length > 0 && (
          <div className="bk-chips bk-io-groups">
            <button type="button" className={`bk-chip${group ? '' : ' on'}`} onClick={() => setGroup('')}>All</button>
            {groups.map((g) => <button key={g} type="button" className={`bk-chip${group === g ? ' on' : ''}`} onClick={() => setGroup(g)}>{g}</button>)}
          </div>
        )}
        <div className="bk-box bk-links">
          <button type="button" disabled={!out.length || !!busy} onClick={() => shareVcf(out, group ? `RoarMe ${group}.vcf` : 'RoarMe contacts.vcf')}>{B.share}<span>{`Export ${out.length} ${out.length === 1 ? 'Contact' : 'Contacts'}`}</span></button>
        </div>
        <p className="bk-hint">A .vcf file opens in every contacts app: iPhone, Mac, Google, Outlook. Contacts already here are joined, not doubled.</p>
        {busy && <p className="bk-hint bk-busy">{busy}…</p>}
        {err && <p className="auth-err">{err}</p>}
      </div>
      <input ref={fileRef} type="file" accept=".vcf,text/vcard,text/x-vcard" hidden onChange={(ev) => { fromFile(ev.target.files?.[0]); ev.target.value = '' }} />
    </Modal>
  )
}

// a RoarMe person's own picture and name on a contact that is linked to them
export const personOf = (e, people) => (e.person ? people[e.person] || null : null)
export const displayOf = (e, people) => { const p = personOf(e, people); return { name: entryName(e), avatar: e.photo_url || p?.avatar_url || '', p, nameOfP: p ? nameOf(p) : '' } }

/* Two-way contact sync (Alex, 12 Dec 2026, A of https://claude.ai/artifact/DfGUZC7538dZeVSdrzxznP).
   Phone -> Roar Account: once allowed, the iPhone's contacts that have a phone number or an email go into roar_book,
   joined with the same person where they already are (findSame), each bound to its iPhone contact (phone_id). After
   that, on opening RoarMe at most once a day, only contacts new or changed since the last time go up (a signature of
   each, kept on the device). A change on the phone wins over the entry it is bound to; a contact deleted on the phone
   stays in RoarMe. Roar Account -> phone: offerPhone after a save, by Settings > Contacts > Save to iPhone Contacts
   (Ask, Always, Never). Nothing is ever deleted from the iPhone. The state is localStorage roarme-csync, per account. */
const SYNC_KEY = 'roarme-csync'
const SYNC_START = { on: false, asked: false, at: 0, n: 0, toPhone: 'ask', sig: {} }
export const syncState = () => { try { return { ...SYNC_START, ...JSON.parse(localStorage.getItem(SYNC_KEY) || '{}') } } catch { return { ...SYNC_START } } }
export function setSync(patch) {
  const s = { ...syncState(), ...patch }
  try { localStorage.setItem(SYNC_KEY, JSON.stringify(s)) } catch { /* full */ }
  window.dispatchEvent(new CustomEvent('roarme-csync'))
  return s
}
const PHONE_KEYS = ['first_name', 'last_name', 'company', 'job_title', 'phones', 'emails', 'websites', 'addresses', 'birth_day', 'birth_month', 'birth_year']
const sigOf = (c) => { const o = clean(c); return JSON.stringify(PHONE_KEYS.map((k) => o[k])) }
const phoneOver = (a, c) => { const o = mergeEntry(a, c); for (const k of ['first_name', 'last_name', 'company', 'job_title', 'birth_day', 'birth_month', 'birth_year']) if (c[k]) o[k] = c[k]; return o }
const allowed = async (P) => { try { const r = P.checkPermissions ? await P.checkPermissions() : null; return r?.contacts === 'granted' || r?.contacts === 'limited' } catch { return false } }
let syncing = null
export function syncFromPhone(me, { force = false } = {}) {
  if (syncing) return syncing
  syncing = (async () => {
    const s = syncState()
    const P = phonePlugin()
    if (!me || !s.on || !P) return null
    if (!force && Date.now() - (s.at || 0) < 864e5) return null
    if (!(await allowed(P))) return null
    window.dispatchEvent(new CustomEvent('roarme-csync-busy', { detail: true }))
    const list = (await readPhoneContacts({ silent: true })).filter((c) => c.phones.length || c.emails.length)
    const book = await loadBook(me)
    const byPid = new Map(book.filter((b) => b.phone_id).map((b) => [b.phone_id, b]))
    const sig = {}
    const fresh = []
    let changed = 0
    for (const c of list) {
      const h = sigOf(c)
      if (c.phone_id) sig[c.phone_id] = h
      const bound = c.phone_id ? byPid.get(c.phone_id) : null
      if (bound && s.sig[c.phone_id] === h) continue
      const same = bound || findSame(book, c)
      if (same) {
        const m = bound ? phoneOver(same, c) : mergeEntry(same, c)
        if (!m.phone_id && c.phone_id) m.phone_id = c.phone_id
        if (JSON.stringify(clean(m)) !== JSON.stringify(clean(same))) {
          const saved = await saveEntry(me, m)
          book[book.indexOf(same)] = saved
          if (saved.phone_id) byPid.set(saved.phone_id, saved)
          changed++
        }
        continue
      }
      const twin = findSame(fresh, c)
      if (twin) { Object.assign(twin, mergeEntry(twin, c)); continue }
      fresh.push({ ...c, from_phone: true })
    }
    const now = new Date().toISOString()
    let added = 0
    for (let i = 0; i < fresh.length; i += 200) {
      const rows = fresh.slice(i, i + 200).map((e) => ({ ...clean(e), owner: me, updated_at: now }))
      const { data, error } = await supabase.from('roar_book').insert(rows).select()
      if (error) throw error
      book.push(...(data || []))
      added += data?.length || 0
    }
    keepBook(me, book)
    setSync({ at: Date.now(), sig, n: list.length })
    window.dispatchEvent(new CustomEvent('roarme-book-changed', { detail: { added, changed } }))
    return { added, changed, total: list.length }
  })().finally(() => { syncing = null; window.dispatchEvent(new CustomEvent('roarme-csync-busy', { detail: false })) })
  return syncing
}
// the first time, once the phone's contacts may be read: "Keep your contacts in your Roar Account?"
let asking = false
export async function maybeAskSync(me) {
  const P = phonePlugin()
  if (!me || !P || asking) return
  const s = syncState()
  if (s.asked) { if (s.on) syncFromPhone(me).catch(() => {}); return }
  if (!(await allowed(P))) return
  asking = true
  try {
    const a = await choose({ icon: 'cloud', title: 'Keep your contacts in your Roar Account?', text: 'Your iPhone contacts are uploaded to our server and kept in your Roar Account, so you have them in RoarMe and ROARMAIL on every device. Only you see them. You can turn this off or remove them in Settings > Contacts.',
      choices: [{ v: 'no', label: 'Not Now' }, { v: 'yes', label: 'Keep in Sync', main: true }] })
    setSync({ asked: true, on: a === 'yes' })
    if (a === 'yes') syncFromPhone(me, { force: true }).catch(() => {})
  } finally { asking = false }
}
// after a contact is saved in RoarMe: into the iPhone's Contacts too, by Settings (Ask, Always, Never). One already
// bound to an iPhone contact is kept in step without asking, unless Never. Gives the iPhone contact's id, or null.
export async function offerPhone(me, e) {
  if (!phonePlugin() || !e) return null
  const s = syncState()
  if (s.toPhone === 'never') return null
  if (!e.phone_id && s.toPhone !== 'always') {
    const a = await choose({ icon: 'phone', title: 'Also save to iPhone Contacts?', text: `${entryName(e)} goes into your phone's contacts too.`,
      choices: [{ v: 'no', label: 'No' }, { v: 'always', label: 'Always' }, { v: 'yes', label: 'Yes', main: true }] })
    if (a === 'always') setSync({ toPhone: 'always' })
    if (a !== 'yes' && a !== 'always') return null
  }
  try { return (await writePhone(me, e)) || null } catch { return null }
}
// Settings > Contacts > Remove Uploaded: the entries that came up from the phone go; what was added in RoarMe stays
export async function removeUploaded(me) {
  const { error } = await supabase.from('roar_book').delete().eq('owner', me).eq('from_phone', true)
  if (error) throw error
  await supabase.from('roar_book').update({ phone_id: null }).eq('owner', me).not('phone_id', 'is', null)
  setSync({ on: false, sig: {}, n: 0, at: 0 })
  try { keepBook(me, keptBook(me).filter((b) => !b.from_phone).map((b) => ({ ...b, phone_id: null }))) } catch { /* kept copy */ }
  window.dispatchEvent(new CustomEvent('roarme-book-changed', { detail: { removed: true } }))
}
