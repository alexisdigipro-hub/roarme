// The light copy a chat plays of a RoarTransfer video (Alex, 24 Dec 2026: a 4K video of 320 MB stuck on an iPhone at
// Play; and a chat with such a card was slow to open, since the card read the original only to show a picture of it).
// While the original goes up, the sender's device makes a copy at 720p (the iPhone itself, or videoCompress.js) and a
// still. The chat shows the still and plays the copy; Download and the link always give the original. In the message:
// file.light (one file) or file.roartransfer.files[i].light: its path in roar-files, 'self' (the original is light
// enough to play), false (none yet, or this device could not make one: no Play), or missing (sent before this).
import { shrinkImage, supabase, tusUpload, uploadWithProgress, videoPoster } from './lib.js'
import { canCompressVideo, compressVideo, isVideoFile, mediaSize, prepareVideo, releaseVideo } from './videoCompress.js'
import { shrinkNative } from './camera.js'

const LIGHT_MIN = 30e6 // a smaller video plays as it is
export const needsLight = (f) => !!f && isVideoFile(f) && f.size > LIGHT_MIN
// the path of the light copy, '' when there is none
export const lightPath = (x) => (typeof x === 'string' && x !== 'self' ? x : '')

const stillOf = (f) => videoPoster(f, 1080, 0.78, 0.3).catch(() => null)
const jobs = new WeakMap() // a picked file -> { done: Promise<{ file } | { same } | null>, drop }
let line = Promise.resolve() // one at a time

/* Called inside the tap that sends, before any await: Safari lets a video play only from there. */
export function readyLight(files) {
  for (const f of files) {
    if (!isVideoFile(f) || jobs.has(f)) continue
    if (f.easy) { jobs.set(f, { done: Promise.resolve({ same: true }), drop() {} }); continue } // made again by the editor: light enough
    if (f.shrunk) { jobs.set(f, { done: Promise.resolve({ file: f }), drop() {} }); continue } // the lighter copy of a library video already
    const own = !!(f.libId || f.nativePath)
    if (!f.libId && !needsLight(f)) continue
    const handle = !f.libId && canCompressVideo() ? prepareVideo(f) : null
    // its still first, while the original goes up: made beside the copy it took too long and held the card back
    const still = f.size && !own ? stillOf(f) : Promise.resolve(null)
    const job = { gone: false, still, drop() { job.gone = true; releaseVideo(handle) } }
    job.done = Promise.all([line, still]).then(async () => {
      if (job.gone) return null
      if (own) {
        const r = await shrinkNative({ libId: f.libId, nativePath: f.nativePath, name: f.name, size: f.size })
        if (r) { releaseVideo(handle); return r.same ? { same: true } : r }
      }
      return handle && !job.gone ? compressVideo(handle, null, { patient: true }) : null
    }).catch(() => null)
    line = job.done
    jobs.set(f, job)
  }
}
// the whole original of a library video, fetched after its copy was begun: the same copy is its own
export const sameLight = (whole, f) => { if (whole !== f && jobs.has(f)) jobs.set(whole, jobs.get(f)) }
export const dropLight = (files) => files.forEach((f) => { jobs.get(f)?.drop(); jobs.delete(f) })

const put = async (roomId, file, name, type) => {
  const path = `${roomId}/${crypto.randomUUID()}-${name}`
  await (file.size > 20e6 ? tusUpload : uploadWithProgress)('roar-files', path, file, type, () => {}, {})
  return path
}

// the card never waits long for its picture
const soon = (p) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), 6000))])
// the iPhone hands a still over with its light copy
const lightStill = async (f) => (await jobs.get(f)?.done)?.file?.poster || null

/* The picture a card shows of a video or a photo: { thumb, tw, th }, or {} when this device cannot read it. */
export async function cardStill(roomId, f) {
  try {
    const vid = isVideoFile(f)
    if (!f || (!vid && !/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type || ''))) return {}
    const pic = vid ? await soon(jobs.get(f)?.still?.then((p) => p || lightStill(f)) || stillOf(f)) : await shrinkImage(f, 1080, 0.8)
    if (!pic || pic.size > 3e6) return {}
    const d = await mediaSize(pic)
    return { thumb: await put(roomId, pic, 'still.jpg', pic.type || 'image/jpeg'), ...(d ? { tw: d.w, th: d.h } : {}) }
  } catch { return {} }
}

/* Once the message is there: its light copy, when it is ready. i: which file of a card, null for a file of its own. */
export async function attachLight(msg, i, roomId, f) {
  const r = await jobs.get(f)?.done
  jobs.delete(f)
  if (!r) return
  try {
    const p = r.same ? 'self' : await put(roomId, r.file, 'light.mp4', r.file.type || 'video/mp4')
    for (let k = 0; k < 4; k++) {
      const { error } = await supabase.rpc('roar_set_light', { msg, i, p })
      if (!error) return
      await new Promise((ok) => setTimeout(ok, 2000 * (k + 1)))
    }
  } catch { /* no Play in the chat; Download works */ }
}
