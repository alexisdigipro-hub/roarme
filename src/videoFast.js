/* A video made smaller, or made again with its edits, as fast as the machine can and not as long as the clip lasts
   (Alex, 27 Dec 2026: "why is ours so slow, Telegram and WhatsApp are much faster"). The clip used to play through once,
   unseen, while a copy of it was recorded: a video of three minutes took three minutes. Here its pictures are read
   straight from the file, drawn at the new size and handed to the device's own encoder (WebCodecs) one after the other;
   the library mediabunny (MPL-2.0, github.com/Vanilagy/mediabunny) opens the file and writes the new MP4.

   Fetched only when a video is sent. Returns the MP4 as a Blob, or null when this browser or this clip cannot go this way
   (no H.264 encoder, a kind of file it does not read, no sign of life for 20 s): videoCompress.js and videoEdit.js then
   play and record it as before. Every frame keeps its own time, so 24 stays 24 and 60 stays 60. */
import { BlobSource, BufferTarget, Conversion, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, Quality, VideoSampleSink, VideoSampleSource, WEBM, canEncodeAudio, canEncodeVideo } from 'mediabunny'

const AAC_BPS = 128_000
const chromium = () => /Chrom(e|ium)\//.test(navigator.userAgent)

// its sound: AAC that is light already goes as it is, any other is made AAC again; where the browser cannot make AAC, the
// clip's own AAC goes whatever its weight
async function soundOf(t) {
  const codec = await t.getCodec()
  const ch = Math.min(2, await t.getNumberOfChannels()), hz = await t.getSampleRate()
  const rate = hz === 44100 || hz === 48000 ? hz : 48000
  const make = await canEncodeAudio('aac', { numberOfChannels: ch, sampleRate: rate, quality: new Quality({ bitrate: AAC_BPS }) })
  if (codec === 'aac') {
    if (!make) return {}
    const { averageBitrate } = await t.computePacketStats(200)
    if (averageBitrate <= AAC_BPS * 1.1) return {}
  }
  return { codec: 'aac', numberOfChannels: ch, sampleRate: rate, quality: new Quality({ bitrate: AAC_BPS }), forceTranscode: true }
}

/* w, h: the new size. from, to: the part of it, in seconds (none: all of it). For the editor, draw(sample): the
   picture made from a frame, which comes to it at `size`. mute: with no sound (a GIF). onStop(fn): called with what stops the work. */
export async function fastVideo(file, { w, h, bps, from, to, draw, size, mute, onProgress, onStop }) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') return null
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] })
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  let sound = null, watch = 0, off = false, gaveUp = null
  const over = new Promise((_, no) => { gaveUp = no })
  over.catch(() => {})
  const stop = () => {
    if (off) return
    off = true
    gaveUp(new Error('stopped'))
  }
  onStop?.(stop)
  const work = async () => {
    const track = await input.getPrimaryVideoTrack(), audio = mute ? null : await input.getPrimaryAudioTrack()
    if (!track || !(await track.canDecode())) return null
    // the colours of an HDR clip are brought down by the browser as it draws; seen right in Chromium only
    if (!chromium() && await track.hasHighDynamicRange()) return null
    const quality = new Quality({ bitrate: bps })
    if (!(await canEncodeVideo('avc', { width: w, height: h, quality }))) return null
    const start = from ?? Math.max(0, await input.getFirstTimestamp(audio ? [track, audio] : [track]))
    const end = to ?? await track.computeDuration()
    // told to the encoder, which otherwise takes 30 for granted and gives a clip of 60 twice the weight
    const fps = Math.min(240, Math.max(1, (await track.computePacketStats(200)).averagePacketRate || 30))
    const source = new VideoSampleSource({
      codec: 'avc', quality, keyFrameInterval: 2, sizeChangeBehavior: 'fill',
      onEncoderConfig: (c) => { c.framerate = fps },
      transform: { width: size?.w || w, height: size?.h || h, fit: 'fill', force: true, ...(draw ? { process: draw } : {}) },
    })
    output.addVideoTrack(source)
    if (audio) {
      sound = await Conversion.init({
        input, output, composable: true, tracks: 'primary', trim: { start, ...(to ? { end } : {}) },
        video: { discard: true }, audio: soundOf, showWarnings: false,
      })
      if (!sound.utilizedTracks.length) return null // a sound it cannot carry over: never a video gone silent
    }
    if (off) return null
    await output.start()
    let told = 0
    const pictures = async () => {
      for await (const s of new VideoSampleSink(track).samples(start, to ?? Infinity)) {
        try {
          if (off) return
          const a = Math.max(start, s.timestamp), b = Math.min(to ?? Infinity, s.timestamp + s.duration)
          if (b < a || (b === a && s.duration > 0)) continue
          s.setTimestamp(a - start)
          s.setDuration(b - a)
          await source.add(s)
          quiet = 0
          const now = performance.now()
          if (now - told > 100) { told = now; onProgress?.(Math.min(1, (b - start) / (end - start))) }
        } finally { s.close() }
      }
      source.close()
    }
    await Promise.all([pictures(), sound?.execute()])
    if (off) return null
    await output.finalize()
    return target.buffer ? new Blob([target.buffer], { type: 'video/mp4' }) : null
  }
  let quiet = 0
  watch = setInterval(() => { quiet += 1; if (quiet > 20) stop() }, 1000)
  let blob = null
  try { blob = await Promise.race([work(), over]) } catch (e) { if (!off) console.warn('video, the quick way', e) }
  clearInterval(watch)
  if (!blob) {
    off = true
    sound?.cancel().catch(() => {})
    if (output.state !== 'finalized') output.cancel().catch(() => {})
  }
  input.dispose()
  return blob
}
