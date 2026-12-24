/* RoarMe's own camera inside the iPhone app (Alex, 21 Nov; mobile/ios-app/RoarCamera.swift): VIDEO, PHOTO, DUAL, the
   flash, flip, and the newest photo to go to the Gallery. openCamera({ only: 'photo' }) gives { files, raw } (several from rapid fire; raw for a DNG), 'gallery'
   when the Gallery was asked for, null when closed, or undefined where there is no such camera (the web, a build before
   it), so the caller falls back to the system's own camera through a file input. */
const plug = () => {
  const C = typeof window !== 'undefined' && window.Capacitor
  return C?.isNativePlatform?.() && C.nativePromise ? C : null
}
let ok = null
export async function hasCamera() {
  const C = plug()
  if (!C) return false
  if (ok === null) ok = await C.nativePromise('RoarCamera', 'available', {}).then((r) => !!r?.ok).catch(() => false)
  return ok
}
// the app's look for the camera (Alex, 21 Nov: "by the theme we have"): the accent pair and its ink as #hex, Day or
// Night, Frost
const hexOf = (css) => {
  try {
    const d = document.createElement('i')
    d.style.cssText = `position:absolute;opacity:0;pointer-events:none;color:${css}`
    document.body.appendChild(d)
    const m = getComputedStyle(d).color.match(/[\d.]+/g)
    d.remove()
    if (!m || m.length < 3) return ''
    return '#' + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('')
  } catch { return '' }
}
const look = () => {
  const r = document.documentElement
  const theme = { light: r.dataset.mode === 'light', frost: r.dataset.frost === '1' }
  const top = hexOf('var(--halo-mine-top, var(--halo))'), main = hexOf('var(--halo-mine, var(--halo))'), ink = hexOf('var(--halo-ink, #fff)')
  if (main) theme.accent = main
  if (top) theme.accentTop = top
  if (ink) theme.ink = ink
  return theme
}
export async function openCamera(opts = {}) {
  if (!(await hasCamera())) return undefined
  const C = plug()
  const r = await C.nativePromise('RoarCamera', 'open', { ...look(), ...opts }).catch(() => null)
  if (!r || r.cancelled || r.error) return null
  if (r.gallery) return 'gallery'
  if (r.tab) return { tab: r.tab }
  // one file, or several from rapid fire; RAW (DNG) goes as a file, untouched
  const read = async (path, i) => {
    const src = C.convertFileSrc ? C.convertFileSrc(path) : path
    const blob = await (await fetch(src)).blob()
    const name = (i === undefined && r.name) || String(path).split('/').pop() || 'camera'
    const f = new File([blob], name, { type: r.type || blob.type, lastModified: Date.now() })
    f.nativePath = path
    return f
  }
  const files = r.paths ? await Promise.all(r.paths.map((p, i) => read(p, i))) : [await read(r.path)]
  return { files, raw: !!r.raw }
}

// Sound files straight from the Files app inside the iPhone app (Alex, 5 Dec 2026; mobile/ios-app/RoarFiles.swift):
// File[] when picked, [] when closed, undefined where the plugin is not there (the web, an older build), so the
// caller falls back to its file input.
export async function pickAudio() {
  const C = plug()
  if (!C) return undefined
  const r = await C.nativePromise('RoarFiles', 'pick', { kind: 'audio', multiple: true }).catch((e) => (String(e?.message || e).match(/not implemented|unimplemented|not available/i) ? undefined : null))
  if (r === undefined) return undefined
  if (!r || r.cancelled || !r.paths) return []
  return Promise.all(r.paths.map(async (path) => {
    const src = C.convertFileSrc ? C.convertFileSrc(path) : path
    const blob = await (await fetch(src)).blob()
    const name = String(path).split('/').pop().replace(/^[0-9A-F-]{36}-/i, '') || 'sound'
    return new File([blob], name, { type: blob.type, lastModified: Date.now() })
  }))
}

// A video made smaller by the iPhone itself (Alex, 6 Dec 2026: "it does not compress, it sends the whole file", then
// "why is it slow, the others are much faster"): RoarFiles.compress reads the video where it lies (file.libId: a video
// of the photo library, never copied or passed through the page; file.nativePath: a file of the camera), writes it at
// 720p on the phone's hardware and hands back the small file with a still for the chat. onP gets 0..1.
// Gives { file } (the smaller one, file.poster its still, file.shrunk true), { same: true } when it came out no
// smaller, or null when the phone could not do it (an older build), so the caller falls back to the page's way.
// trim [from, to] in seconds: only that part (Alex, 24 Dec 2026). A build that does not know it answers without
// trimmed, and that is null too: the page cuts it itself. A cut whose length is not the one asked is null as well.
// file.job (startJob below): the editor is already making the same lighter copy, so it is waited for, never made twice.
export async function shrinkNative(file, onP, trim, ctl) {
  if (file?.job && !trim) { file.job.onP = onP; return file.job.done }
  const C = plug()
  const from = file?.libId ? { identifier: file.libId } : file?.nativePath ? { path: file.nativePath } : null
  if (!C || !from) return null
  const id = Math.random().toString(36).slice(2)
  let alive = true
  const tick = async () => {
    while (alive) {
      await new Promise((r) => setTimeout(r, 300))
      if (!alive) break
      const r = await C.nativePromise('RoarFiles', 'progress', { id }).catch(() => null)
      if (r && typeof r.p === 'number' && alive) onP?.(Math.min(1, r.p))
    }
  }
  tick()
  if (ctl) ctl.stop = () => { ctl.stopped = true; C.nativePromise('RoarFiles', 'stop', { id }).catch(() => {}) }
  const got = []
  try {
    const r = await C.nativePromise('RoarFiles', 'compress', { id, ...from, ...(trim ? { from: trim[0], to: trim[1] } : {}) })
    if (!r?.path) return null
    got.push(r.path)
    if (r.poster) got.push(r.poster)
    if (trim && (!r.trimmed || (r.seconds > 0 && Math.abs(r.seconds - (trim[1] - trim[0])) > 1.2))) return null
    const read = async (path) => (await fetch(C.convertFileSrc ? C.convertFileSrc(path) : path)).blob()
    const blob = await read(r.path)
    if (!blob.size) return null
    if (!trim && file.size && blob.size >= file.size * 0.9) return { same: true }
    const base = (file.name || 'video').replace(/\.[^.]+$/, '')
    const out = new File([blob], `${base}.mp4`, { type: 'video/mp4', lastModified: Date.now() })
    out.shrunk = true
    if (r.poster) { try { const pb = await read(r.poster); if (pb.size) out.poster = new File([pb], `${base}-still.jpg`, { type: 'image/jpeg' }) } catch {} }
    return { file: out }
  } catch (e) {
    if (!ctl?.stopped) console.warn('RoarFiles.compress', String(e?.message || e))
    return null
  } finally {
    alive = false
    if (got.length) C.nativePromise('RoarFiles', 'drop', { paths: got }).catch(() => {})
  }
}

/* A library video opened in the editor (Alex, 24 Dec 2026: "it is slow to open the video to cut it"): the editor comes up
   at once on stills straight from the phone (RoarFiles.frames) while the lighter copy, which it plays and the chat sends,
   is made behind it. startJob(file) begins that copy: file.job = { done: Promise<{ file } | null>, stop, onP }. */
export function startJob(file) {
  if (!file?.libId || file.job) return file?.job
  const job = { onP: null, stop: () => { job.stopped = true } }
  job.done = shrinkNative({ libId: file.libId, name: file.name, size: 0 }, (p) => job.onP?.(p), null, job).then((r) => {
    if (!r?.file) return null
    r.file.libId = file.libId
    r.file.whole = file.whole
    return r
  })
  file.job = job
  return job
}
export async function libFrames(id, o) {
  const C = plug()
  if (!C || !id) return null
  const r = await C.nativePromise('RoarFiles', 'frames', { identifier: id, ...o }).catch(() => null)
  return r?.frames?.length ? { dur: r.dur, frames: r.frames.map((d) => (d ? `data:image/jpeg;base64,${d}` : '')) } : null
}
