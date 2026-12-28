/* A video made again with its edits (Alex, 21 Nov: the photo editor on videos, with Trim): it plays once, unseen and
   unheard, from the trim's start to its end, each frame drawn through the edit steps (photoKit.js applySteps, colours on
   the GPU by videoGL.js) into a canvas that MediaRecorder records with the clip's own sound, as videoCompress.js does,
   so it takes as long as the trimmed part lasts; the quick way (videoFast.js, 27 Dec 2026), which does not, is tried
   first. Standard: at most 1280 px on the long side, about the bit rate the
   chat's own shrinking aims for (so it is not shrunk again); HD: at most 1920 px, 8 Mbit/s. The handle comes from
   prepareVideo, called inside the Send tap (Safari plays sound only from a tap). */
import { applySteps } from './photoKit.js'
import { getGL } from './videoGL.js'
import { bpsFor, once, even, pickType, quickVideo, releaseVideo } from './videoCompress.js'

export const canEditVideo = () => typeof window !== 'undefined' && !!window.MediaRecorder && !!HTMLCanvasElement.prototype.captureStream && !!pickType()

// one frame of a video into a canvas, its long side at most max
export function grabFrame(v, max, into) {
  const w0 = v.videoWidth, h0 = v.videoHeight
  if (!w0 || !h0) return null
  const k = Math.min(1, max / Math.max(w0, h0))
  const c = into || document.createElement('canvas')
  const W = Math.max(2, Math.round(w0 * k)), H = Math.max(2, Math.round(h0 * k))
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  c.getContext('2d').drawImage(v, 0, 0, W, H)
  return c
}

/* recipe: { steps, trim: [from, to] | null }. gif: small and with no sound (gif.jsx). from: how large the frames are read, when a
   crop leaves little of them (livePick.jsx). Returns the new File, or null (the original is sent then). */
export async function exportEdited(h, recipe, { hd = false, gif = false, from = 0, onProgress, stopped } = {}) {
  if (!h) return null
  const { file, v, dest } = h
  let rec = null
  try {
    if (v.readyState < 1) await once(v, 'loadedmetadata', 20000)
    let d = v.duration
    if (d === Infinity) {
      // clips recorded in a browser often carry no length: seeking far past the end makes it known
      v.currentTime = 1e101
      await once(v, 'seeked', 15000).catch(() => {})
      d = v.duration
    }
    if (!Number.isFinite(d) || d <= 0) return null
    const a = Math.max(0, recipe.trim?.[0] || 0), b = Math.min(d, recipe.trim?.[1] || d)
    if (b - a < 0.3) return null
    const max = gif ? 480 : hd ? 1920 : 1280
    const read = from || max
    const gl = getGL()
    const pool = {}
    const src = document.createElement('canvas')
    v.pause()
    v.currentTime = a
    await once(v, 'seeked', 10000).catch(() => {})
    const first = applySteps(grabFrame(v, read, src), recipe.steps || [], gl, pool)
    // the output's size: the edited picture's, at most max on its long side
    const k = Math.min(1, max / Math.max(first.width, first.height))
    const W = even(first.width * k), H = even(first.height * k)
    const out = document.createElement('canvas'); out.width = W; out.height = H
    const g = out.getContext('2d')
    g.drawImage(first, 0, 0, W, H)
    // the still the chat shows for it (Alex, 21 Nov: an edited video came with no picture): its first edited frame
    const pk = Math.min(1, 640 / Math.max(W, H)), pc = document.createElement('canvas')
    pc.width = Math.round(W * pk); pc.height = Math.round(H * pk); pc.getContext('2d').drawImage(out, 0, 0, pc.width, pc.height)
    let poster = await new Promise((ok) => pc.toBlob((x) => ok(x), 'image/jpeg', 0.72))
    // a long part gets fewer bits a second, so it still fits the chat (videoCompress.js)
    const bps = gif ? 900_000 : hd ? 8_000_000 : bpsFor(b - a)
    const base = (file.name || 'video').replace(/\.[^.]+$/, '')
    const made = (blob, mime) => {
      const nf = new File([blob], `${base}.${mime === 'video/mp4' ? 'mp4' : 'webm'}`, { type: mime, lastModified: Date.now() })
      if (!hd) nf.shrunk = true // light already: the chat does not play it all again to make it smaller
      if (poster) nf.poster = new File([poster], `${base}-still.jpg`, { type: 'image/jpeg' })
      return nf
    }
    // an iPhone may hand over a black picture for a video that has not played yet: of a GIF or a profile photo the still is taken
    // again from the frames themselves, the first that shows something (29 Dec 2026)
    let seen = !gif, tries = 0
    const tiny = document.createElement('canvas'); tiny.width = 8; tiny.height = 8
    const takeStill = () => {
      if (seen || tries++ > 45) return
      const t = tiny.getContext('2d', { willReadFrequently: true }); t.drawImage(out, 0, 0, 8, 8)
      const px = t.getImageData(0, 0, 8, 8).data
      let lo = 255, hi = 0
      for (let i = 0; i < px.length; i += 4) { const y = (px[i] + px[i + 1] + px[i + 2]) / 3; lo = Math.min(lo, y); hi = Math.max(hi, y) }
      if (hi - lo < 24) return
      seen = true
      pc.getContext('2d').drawImage(out, 0, 0, pc.width, pc.height)
    }
    const raw = { w: even(src.width), h: even(src.height) }
    const quick = await quickVideo(h, {
      w: W, h: H, bps, ...(recipe.trim ? { from: a, to: b } : {}),
      onProgress: (p) => { if (stopped?.()) h.onStop?.(); else onProgress?.(p) },
      size: raw, mute: gif,
      draw: (sample) => {
        sample.draw(src.getContext('2d'), 0, 0, src.width, src.height)
        g.drawImage(applySteps(src, recipe.steps || [], gl, pool), 0, 0, W, H)
        takeStill()
        return out
      },
    })
    if (stopped?.() || h.done) return null
    if (gif && seen) poster = await new Promise((ok) => pc.toBlob((x) => ok(x || poster), 'image/jpeg', 0.72))
    if (quick) return made(quick, 'video/mp4')
    g.drawImage(first, 0, 0, W, H)
    const perFrame = !!v.requestVideoFrameCallback && !!window.CanvasCaptureMediaStreamTrack && 'requestFrame' in window.CanvasCaptureMediaStreamTrack.prototype
    const stream = out.captureStream(perFrame ? 0 : 30)
    const vtrack = stream.getVideoTracks()[0]
    const frame = () => { if (perFrame) vtrack.requestFrame() }
    if (!gif) dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
    const type = pickType()
    rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bps, audioBitsPerSecond: 128_000 })
    const chunks = []
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data) }
    const done = new Promise((resolve, reject) => { rec.onstop = resolve; rec.onerror = (e) => reject(e.error || new Error('Recording failed')) })
    done.catch(() => {})
    let drawing = true
    let finish
    const over = new Promise((r) => { finish = r })
    const schedule = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(draw) : requestAnimationFrame(draw))
    function draw() {
      if (!drawing) return
      if (stopped?.() || v.ended || v.currentTime >= b - 0.02) { finish(); return }
      g.drawImage(applySteps(grabFrame(v, read, src), recipe.steps || [], gl, pool), 0, 0, W, H)
      frame()
      onProgress?.(Math.min(1, (v.currentTime - a) / (b - a)))
      schedule()
    }
    // the end of the trim, or of the clip
    const tick = () => { if (v.currentTime >= b - 0.02 || v.ended) finish() }
    v.addEventListener('timeupdate', tick)
    v.addEventListener('ended', tick)
    rec.start(1000)
    frame()
    await v.play()
    schedule()
    // an iPhone may stop a breath before the end and say nothing: standing still for 3 s right by the end is the end
    let was = -1, still = 0
    const watch = setInterval(() => {
      if (stopped?.()) { finish(); return }
      still = v.currentTime === was ? still + 1 : 0
      was = v.currentTime
      if (still >= 6 && v.currentTime >= b - 0.5) finish()
    }, 500)
    await Promise.race([over, new Promise((r) => setTimeout(r, (b - a) * 2000 + 30000))])
    clearInterval(watch)
    drawing = false
    v.pause()
    v.removeEventListener('timeupdate', tick)
    v.removeEventListener('ended', tick)
    try { rec.requestData() } catch { /* none */ }
    if (rec.state !== 'inactive') rec.stop()
    // nor may it ever say that the recording stopped (Alex, 24 Dec 2026: "Preparing video" stuck at 100%): what is
    // recorded by then is all there, as in videoCompress.js
    await Promise.race([done, new Promise((r) => setTimeout(r, 4000))])
    if (stopped?.()) return null
    const mime = type.split(';')[0]
    const blob = new Blob(chunks, { type: mime })
    if (!blob.size) return null
    return made(blob, mime)
  } catch (e) {
    console.warn('video edit', e)
    return null
  } finally {
    try { if (rec && rec.state !== 'inactive') rec.stop() } catch { /* none */ }
    releaseVideo(h)
  }
}
