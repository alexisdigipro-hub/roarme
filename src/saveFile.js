/* Saving a photo, a video or a file, the same everywhere (Alex, 27 Dec 2026: "Save Image doesn't save, it takes me to the photo").
   On a computer it comes down with its name; on a phone the share sheet opens on it, where Save Image and Save to Files are.
   Nothing here ever opens the photo itself, or its address in a browser. */
import { fileLink, picNow, vidNow } from './lib.js'
import { inApp } from './push.js'
import { sure } from './sure.jsx'
import { songFile, songName } from './songMeta.js'

const onTouch = () => !!window.matchMedia?.('(pointer: coarse)').matches

/* a link that already carries its download name (fileLink(file, name)): too big for the page's memory, so it goes straight to
   the disk. The Mac and Windows app sends every page that is not ours to the browser, so there it is asked for in a hidden frame */
export function getLink(url, target = '') {
  if (!url) return
  if (window.roarDesktop) {
    const f = document.createElement('iframe')
    f.hidden = true; f.src = url
    document.body.appendChild(f)
    setTimeout(() => f.remove(), 6e4)
    return
  }
  window.open(url, target || (inApp() ? '_blank' : '_self'), 'noopener')
}

export function downBlob(f) {
  const u = URL.createObjectURL(f)
  const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 6e4)
}

/* a song, with the name, the artist and the cover it was given inside it (songMeta.js songFile). One sent with RoarMe Pro may be
   up to 2 GB: over what the page can hold it goes straight to the disk, with its name only */
export async function saveSong(file, room, text = '') {
  if (file?.store === 'pro') {
    let f = null
    if (file.size && file.size <= (onTouch() ? 6e7 : 2.5e8)) f = await songFile(file, room).catch(() => null)
    if (!f) { const l = await fileLink(file, (await songName(file, room)).name); if (!l) throw new Error("Couldn't save it. Try again."); getLink(l); return }
    await handFile(f, text)
    return
  }
  let f
  try { f = await songFile(file, room) } catch { throw new Error("Couldn't save it. Try again.") }
  await handFile(f, text)
}

/* file: a message's file; or url with name and type, where only those are known. Throws when it could not be brought */
export async function saveMedia({ file, url = '', name = '', type = '' }) {
  const kind = type || file?.type || ''
  const called = name || file?.name || (/^video\//.test(kind) ? 'video.mp4' : 'photo.jpg')
  if (file?.store === 'pro') {
    const l = await fileLink(file, called)
    if (!l) throw new Error("Couldn't save it. Try again.")
    getLink(l)
    return
  }
  let f
  try {
    const from = url || (file && (/^video\//.test(kind) ? vidNow(file) : picNow(file))) || await fileLink(file)
    const r = await fetch(from)
    if (!r.ok) throw new Error('download')
    const blob = await r.blob()
    f = new File([blob], called, { type: kind || blob.type || 'application/octet-stream' })
  } catch { throw new Error("Couldn't save it. Try again.") }
  await handFile(f)
}
export async function handFile(f, text = '') {
  const it = { files: [f], ...(text ? { text } : {}) }
  if (!onTouch() || !navigator.canShare?.({ files: [f] })) { downBlob(f); return }
  try { await navigator.share(it) } catch (e) {
    if (e?.name !== 'NotAllowedError') return // the sheet was closed
    // it took so long to come that the phone no longer counts the tap: one more, with the file ready
    if (await sure('It is ready to save.', 'Save')) await navigator.share(it).catch(() => {})
  }
}
