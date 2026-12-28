import { supabase } from './lib.js'
import { setNameColor } from './ui.jsx'

// people's rows with what I set for them, for the chats (Chat.jsx) and for the calls while they are locked (callHost.jsx); null with no answer
export async function peopleRows(want) {
  const [{ data }, { data: mine }] = await Promise.all([
    supabase.from('roar_people').select('*').in('id', want),
    supabase.from('roar_contacts').select('person, photo_url, nickname, note').in('person', want),
  ])
  // what I set for someone, only for me (Alex, 19 Oct: "edit other people's profiles, shown only to them"):
  // my name for them, my photo for them, my note; their own stay in real_name / real_avatar
  const mineOf = Object.fromEntries((mine || []).map((c) => [c.person, c]))
  if (!data) return null
  data.forEach((x) => {
    setNameColor(x.id, x.name_color)
    const c = mineOf[x.id] || {}
    x.own_photo = !!x.avatar_url
    x.real_avatar = x.avatar_url
    x.real_name = x.display_name
    x.my_photo = c.photo_url || ''
    x.nickname = (c.nickname || '').trim()
    x.my_note = c.note || ''
    if (x.my_photo) x.avatar_url = x.my_photo
    if (x.nickname) x.display_name = x.nickname
  })
  return data
}
