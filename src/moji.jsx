// RoarMoji (Alex, 23 Nov): RoarMe's own 3D emoji, made with Seedream 5.5, each with a comic motion of its own
// (squash, stretch, bounce; action lines round the strong ones). A message's ordinary emoji are drawn with these
// wherever there is one of ours; the cameras have no emoji of their own, so they go as '🎥' with file.moji.
import { Fragment } from 'react'

const KEYS = new Set(['lion', 'fire', 'heart', 'joy', 'rofl', 'hearteyes', 'love', 'kiss', 'smile', 'cool', 'thinking', 'mindblown', 'scream', 'sob', 'pleading', 'angry', 'sleepy', 'party', 'starstruck', 'wink', 'thumbsup', 'clap', 'pray', 'strong', 'eyes', 'hundred', 'sparkles', 'tada', 'rocket', 'clapper', 'popcorn', 'camera', 'trophy', 'cam-cinema', 'cam-cage', 'cam-gimbal', 'cam-drone', 'cam-shoulder', 'cam-tripod', 'cam-crane', 'cam-anamorphic', 'cam-dolly', 'cam-steadicam', 'roary-hello', 'roary-haha', 'roary-love', 'roary-action', 'roary-sad', 'roary-roar', 'roary-night', 'roary-gotit', 'roary-thinking', 'roary-angry', 'roary-shocked', 'roary-party', 'roary-coffee', 'roary-thanks', 'roary-facepalm', 'roary-shy', 'roary-dance', 'roary-popcorn', 'roary-camera', 'roary-cool'])
// Roar Emoji (Alex, 14 Dec 2026): a second pack, 60 glossy emoji of our own, worn in place of the phone's while
// Settings > Appearance > Roar Emoji is on (prefs.roarEmoji -> data-remoji on <html>). Keys carry 'e2-'; the files are
// in assets/moji2. Where the pack has an emoji the older RoarMoji also has, the pack's is shown while it is on.
const KEYS2 = new Set(['angry', 'beam', 'bolt', 'brokenheart', 'clap', 'clown', 'cold', 'cool', 'cry', 'devil', 'dislike', 'eyes', 'fire', 'flushed', 'ghost', 'grimace', 'grin', 'halo', 'handshake', 'heart', 'hearteyes', 'hearts', 'hot', 'hug', 'kiss', 'laugh', 'like', 'lips', 'mask', 'mindblown', 'muscle', 'neutral', 'ok', 'party', 'peace', 'plead', 'poop', 'pray', 'rofl', 'rolleyes', 'sad', 'scream', 'shh', 'sick', 'skull', 'sleep', 'smile', 'smirk', 'sparkles', 'star', 'stars', 'sweat', 'tada', 'think', 'upside', 'wave', 'wink', 'winktongue', 'wow', 'yum'])
export const mojiImg = (k) => {
  if (String(k).startsWith('e2-')) return KEYS2.has(k.slice(3)) ? new URL(`./assets/moji2/${k.slice(3)}.webp`, import.meta.url).href : null
  return KEYS.has(k) ? new URL(`./assets/moji/${k}.webp`, import.meta.url).href : null
}
export const packOn = () => { try { return document.documentElement.hasAttribute('data-remoji') } catch { return false } }

// key, the emoji it stands for (several where they look alike), its motion, a name
export const MOJI = [
  ['lion', '🦁', 'roar', 'Lion'], ['fire', '🔥', 'flick', 'Fire'], ['heart', '❤ ♥ 💖 💗', 'beat', 'Heart'],
  ['joy', '😂', 'shake', 'Tears of Joy'], ['rofl', '🤣', 'shake', 'Rolling'], ['hearteyes', '😍', 'beat', 'Heart Eyes'],
  ['love', '🥰', 'beat', 'In Love'], ['kiss', '😘', 'boing', 'Kiss'], ['smile', '😊 ☺ 🙂', 'boing', 'Smile'],
  ['cool', '😎', 'boing', 'Cool'], ['thinking', '🤔', 'jelly', 'Thinking'], ['mindblown', '🤯', 'blast', 'Mind Blown'],
  ['scream', '😱', 'shake', 'Scream'], ['sob', '😭', 'shake', 'Sob'], ['pleading', '🥺 🥹', 'jelly', 'Pleading'],
  ['angry', '😡 😠', 'shake', 'Angry'], ['sleepy', '😴', 'jelly', 'Sleepy'], ['party', '🥳', 'blast', 'Party'],
  ['starstruck', '🤩', 'blast', 'Star-Struck'], ['wink', '😜 😉', 'boing', 'Wink'], ['thumbsup', '👍', 'boing', 'Thumbs Up'],
  ['clap', '👏', 'clap', 'Clap'], ['pray', '🙏', 'boing', 'Thanks'], ['strong', '💪', 'boing', 'Strong'],
  ['eyes', '👀', 'jelly', 'Eyes'], ['hundred', '💯', 'blast', '100'], ['sparkles', '✨', 'blast', 'Sparkles'],
  ['tada', '🎉 🎊', 'blast', 'Tada'], ['rocket', '🚀', 'zoom', 'Rocket'], ['clapper', '🎬', 'clap', 'Clapper'],
  ['popcorn', '🍿', 'boing', 'Popcorn'], ['camera', '🎥', 'jelly', 'Film Camera'], ['trophy', '🏆', 'blast', 'Trophy'],
  ['cam-cinema', '📹', 'jelly', 'Cinema Camera'], ['cam-cage', '', 'jelly', 'Camera Cage'], ['cam-gimbal', '', 'jelly', 'Gimbal'],
  ['cam-drone', '', 'zoom', 'Drone'], ['cam-shoulder', '', 'jelly', 'Shoulder Rig'], ['cam-tripod', '', 'jelly', 'Tripod'],
  ['cam-crane', '', 'jelly', 'Crane'], ['cam-anamorphic', '', 'blast', 'Anamorphic'], ['cam-dolly', '', 'zoom', 'Dolly'],
  ['cam-steadicam', '', 'jelly', 'Steadicam'],
  // Roary, RoarMe's own sticker character (Alex, 23 Nov): a plush lion cub puppet in 20 poses; since 5 Dec each pose
  // is a real animation (animated WebP), so the motion 'live' adds none of ours on top
  ['roary-hello', '', 'live', 'Hello'],
  ['roary-haha', '', 'live', 'Haha'],
  ['roary-love', '', 'live', 'Love You'],
  ['roary-action', '', 'live', 'Action!'],
  ['roary-sad', '', 'live', 'Sad'],
  ['roary-roar', '', 'live', 'Roar!'],
  ['roary-night', '', 'live', 'Good Night'],
  ['roary-gotit', '', 'live', 'Got It'],
  ['roary-thinking', '', 'live', 'Thinking'],
  ['roary-angry', '', 'live', 'Grumpy'],
  ['roary-shocked', '', 'live', 'Shocked'],
  ['roary-party', '', 'live', 'Party'],
  ['roary-coffee', '', 'live', 'Coffee'],
  ['roary-thanks', '', 'live', 'Thank You'],
  ['roary-facepalm', '', 'live', 'Facepalm'],
  ['roary-shy', '', 'live', 'Shy'],
  ['roary-dance', '', 'live', 'Dance'],
  ['roary-popcorn', '', 'live', 'Popcorn'],
  ['roary-camera', '', 'live', 'On Camera'],
  ['roary-cool', '', 'live', 'Cool'],
].map(([k, e, a, name]) => ({ k, e: e ? e.split(' ') : [], a, name })).filter((m) => mojiImg(m.k))

// the pack: key, the emoji it stands for, its motion, a name
const PACK = [
  ['grin', '😀 😃 😄', 'boing', 'Grin'], ['beam', '😁', 'boing', 'Beaming'], ['laugh', '😂', 'shake', 'Tears of Joy'], ['rofl', '🤣', 'shake', 'Rolling'],
  ['sweat', '😅', 'boing', 'Phew'], ['smile', '😊 ☺ 🙂', 'boing', 'Smile'], ['halo', '😇', 'jelly', 'Angel'], ['wink', '😉', 'boing', 'Wink'],
  ['upside', '🙃', 'jelly', 'Upside Down'], ['hearteyes', '😍', 'beat', 'Heart Eyes'], ['hearts', '🥰', 'beat', 'In Love'], ['kiss', '😘 😚', 'boing', 'Kiss'],
  ['yum', '😋', 'boing', 'Yum'], ['winktongue', '😜 😝 😛', 'boing', 'Cheeky'], ['hug', '🤗', 'jelly', 'Hug'], ['shh', '🤫', 'jelly', 'Shh'],
  ['think', '🤔', 'jelly', 'Thinking'], ['smirk', '😏', 'jelly', 'Smirk'], ['neutral', '😐 😑', 'jelly', 'Neutral'], ['rolleyes', '🙄', 'jelly', 'Eye Roll'],
  ['grimace', '😬', 'shake', 'Grimace'], ['cool', '😎', 'boing', 'Cool'], ['stars', '🤩', 'blast', 'Star-Struck'], ['party', '🥳', 'blast', 'Party'],
  ['flushed', '😳', 'jelly', 'Flushed'], ['plead', '🥺 🥹', 'jelly', 'Pleading'], ['wow', '😮 😲 😯', 'boing', 'Wow'], ['sad', '😢 😥', 'jelly', 'Sad'],
  ['cry', '😭', 'shake', 'Sob'], ['scream', '😱', 'shake', 'Scream'], ['angry', '😡 😠', 'shake', 'Angry'], ['mindblown', '🤯', 'blast', 'Mind Blown'],
  ['hot', '🥵', 'jelly', 'Hot'], ['cold', '🥶', 'shake', 'Cold'], ['sick', '🤢 🤮', 'jelly', 'Sick'], ['mask', '😷', 'jelly', 'Mask'],
  ['sleep', '😴', 'jelly', 'Sleepy'], ['devil', '😈 👿', 'jelly', 'Devil'], ['clown', '🤡', 'boing', 'Clown'], ['skull', '💀 ☠', 'shake', 'Skull'],
  ['ghost', '👻', 'jelly', 'Ghost'], ['poop', '💩', 'boing', 'Poop'],
  ['like', '👍', 'boing', 'Thumbs Up'], ['dislike', '👎', 'boing', 'Thumbs Down'], ['clap', '👏', 'clap', 'Clap'], ['pray', '🙏', 'boing', 'Thanks'],
  ['muscle', '💪', 'boing', 'Strong'], ['ok', '👌', 'boing', 'OK'], ['peace', '✌', 'boing', 'Peace'], ['wave', '👋', 'jelly', 'Wave'], ['handshake', '🤝', 'boing', 'Handshake'],
  ['heart', '❤ ♥', 'beat', 'Heart'], ['brokenheart', '💔', 'jelly', 'Broken Heart'], ['lips', '💋', 'boing', 'Kiss Mark'], ['fire', '🔥', 'flick', 'Fire'],
  ['sparkles', '✨', 'blast', 'Sparkles'], ['star', '⭐ 🌟', 'blast', 'Star'], ['bolt', '⚡', 'blast', 'Lightning'], ['tada', '🎉 🎊', 'blast', 'Tada'], ['eyes', '👀', 'jelly', 'Eyes'],
].map(([k, e, a, name]) => ({ k: `e2-${k}`, e: e.split(' '), a, name })).filter((m) => mojiImg(m.k))

const BY_KEY = Object.fromEntries([...MOJI, ...PACK].map((m) => [m.k, m]))
const plain = (e) => String(e || '').replace(/️/g, '')
const BY_EMOJI = {}
MOJI.forEach((m) => m.e.forEach((e) => { BY_EMOJI[plain(e)] = m }))
const BY_EMOJI2 = {}
PACK.forEach((m) => m.e.forEach((e) => { BY_EMOJI2[plain(e)] = m }))
const LINES = new Set(['roar', 'shake', 'blast', 'zoom', 'clap', 'beat'])
// Off for now (Alex, 15 Dec 2026: "take out all the emoji we have put in, disable them, they come out too basic;
// leave only the ones each device has"). Everything of ours stays in the code and the assets; turn this on again
// when the packs have been worked on.
export const MOJI_ON = false
export const isSticker = (k) => MOJI_ON && String(k || '').startsWith('roary-')

export const mojiOf = (e) => !MOJI_ON ? null : (packOn() && BY_EMOJI2[plain(e)]) || BY_EMOJI[plain(e)] || null
export const mojiKey = (k) => BY_KEY[k] || null
// what a picked moji sends: its own emoji as the words (lists, notifications and other apps read that),
// for the cameras, which have none, '🎥' with file.moji, and for Roary's stickers '🦁' with file.moji
export const mojiSend = (k) => {
  const m = BY_KEY[k]
  if (!m) return null
  if (isSticker(k)) return { body: '🦁', file: { moji: k } }
  return m.e.length ? { body: m.e[0], file: null } : { body: '🎥', file: { moji: k } }
}

let n = 0
export function Moji({ k, e, still }) {
  if (!MOJI_ON) return e || (k && BY_KEY[k]?.e[0]) || (String(k || '').startsWith('roary-') ? '🦁' : k ? '🎥' : null) // the device's own emoji
  let m = k ? BY_KEY[k] : mojiOf(e)
  if (!m) return e || null
  if (k && !k.startsWith('e2-') && m.e.length && packOn()) m = BY_EMOJI2[plain(m.e[0])] || m
  const d = ((m.k.length * 7 + (n++ % 9) * 3) % 24) / 10 // not all in step
  return (
    <span className={`moji m-${m.a}${LINES.has(m.a) ? ' ln' : ''}${still ? ' still' : ''}`} style={{ '--md': `-${d}s` }} role="img" aria-label={m.name}>
      <img src={mojiImg(m.k)} alt="" draggable="false" loading="lazy" decoding="async" />
    </span>
  )
}

// ordinary text with ours in place of the emoji we have
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
const PICT = /\p{Extended_Pictographic}/u
export function mojify(s) {
  if (!MOJI_ON || !seg || typeof s !== 'string' || !PICT.test(s)) return s
  const out = []
  let buf = ''
  let i = 0
  for (const { segment } of seg.segment(s)) {
    const m = PICT.test(segment) ? mojiOf(segment) : null
    if (m) { if (buf) out.push(buf); buf = ''; out.push(<Moji key={`mj${i++}`} k={m.k} />) } else buf += segment
  }
  if (buf) out.push(buf)
  return out.length === 1 && typeof out[0] === 'string' ? out[0] : out.map((p, j) => (typeof p === 'string' ? <Fragment key={`mt${j}`}>{p}</Fragment> : p))
}

// how many of ours a message of only emoji holds (0 when any is not ours)
export function mojiCount(s) {
  if (!MOJI_ON || !seg) return 0
  let c = 0
  for (const { segment } of seg.segment(String(s || '').trim())) {
    if (/^\s+$/.test(segment)) continue
    if (!mojiOf(segment)) return 0
    c++
  }
  return c
}

// the RoarMoji tab of the attach sheet: every one of ours, a tap sends it
export function MojiPick({ onPick }) {
  const roary = MOJI.filter((m) => isSticker(m.k))
  const faces = MOJI.filter((m) => !m.k.startsWith('cam-') && !isSticker(m.k))
  const cams = MOJI.filter((m) => m.k.startsWith('cam-'))
  return (
    <div className="mj-pick">
      <div className="mj-cap">Roary</div>
      <div className="mj-grid mj-stk">{roary.map((m) => <button key={m.k} type="button" title={m.name} onClick={() => onPick(m.k)}><Moji k={m.k} /></button>)}</div>
      <div className="mj-cap">Cameras</div>
      <div className="mj-grid">{cams.map((m) => <button key={m.k} type="button" title={m.name} onClick={() => onPick(m.k)}><Moji k={m.k} /></button>)}</div>
      <div className="mj-cap">RoarMoji</div>
      <div className="mj-grid">{faces.map((m) => <button key={m.k} type="button" title={m.name} onClick={() => onPick(m.k)}><Moji k={m.k} /></button>)}</div>
    </div>
  )
}
