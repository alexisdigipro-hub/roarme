/* The sign-in and sign-up page's background (Alex, 26 Nov: "in admin, change the sign in / sign up background whenever
   I want"): the photo an admin picks in Settings > Admin > Wallpapers is kept in roar_app_look ('auth_bg', a path in the
   public bucket roar-walls; supabase/app-look.sql). The page shows the one kept on this device at once and asks again
   each time it opens; a wide screen (a computer, a phone on its side) takes 'auth_bg_wide' when there is one (24 Dec); '' is the built-in streaks (src/assets/auth-bg.jpg). The device key is shared by every account. */
import { useEffect, useState } from 'react'
import { supabase } from './lib.js'
import { wallUrl } from './walls.js'

const KEYS = { auth_bg: 'roarme-auth-bg', auth_bg_wide: 'roarme-auth-bg-wide' }
const read = (k) => { try { return localStorage.getItem(KEYS[k]) || '' } catch { return '' } }
const keep = (k, url) => {
  try { if (url) localStorage.setItem(KEYS[k], url); else localStorage.removeItem(KEYS[k]) } catch { /* private window */ }
  window.dispatchEvent(new Event('roarme-auth-bg'))
}

export async function loadAuthBg() {
  const { data, error } = await supabase.from('roar_app_look').select('key,path').in('key', Object.keys(KEYS))
  if (error) return
  for (const k of Object.keys(KEYS)) {
    const path = data?.find((r) => r.key === k)?.path
    const url = path ? wallUrl(path) : ''
    if (url !== read(k)) keep(k, url)
  }
}

// an admin sets a photo (a path already in roar-walls) or takes it off (null); key: 'auth_bg' or 'auth_bg_wide'
export async function setAuthBg(key, path) {
  const { error } = await supabase.from('roar_app_look').upsert({ key, path: path || null, updated_at: new Date().toISOString() })
  if (error) throw error
  keep(key, path ? wallUrl(path) : '')
}

const both = () => ({ tall: read('auth_bg'), wide: read('auth_bg_wide') })
export function useAuthBg() {
  const [urls, setUrls] = useState(both)
  useEffect(() => {
    const on = () => setUrls(both())
    window.addEventListener('roarme-auth-bg', on)
    loadAuthBg().catch(() => {})
    return () => window.removeEventListener('roarme-auth-bg', on)
  }, [])
  return urls
}
