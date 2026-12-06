/* RoarMe's own camera wherever a picture is picked (Alex, 6 Dec 2026: "our camera's UI everywhere"): inside the iPhone
   app a tap on a photo button asks Take Photo (RoarCamera, photo only) or Choose from Library (the page's own file
   input, clicked inside that tap so the phone allows it); a photo taken is handed to the same input's onChange, as if
   it had been picked, so every caller keeps its own handling. On the web, or a build without the camera, the input
   opens at once as before. */
import { createRoot } from 'react-dom/client'
import { hasCamera, openCamera } from './camera.js'
import { I } from './ui.jsx'

let camOk = false
hasCamera().then((v) => { camOk = v }).catch(() => {})

const give = (input, files) => {
  try {
    const dt = new DataTransfer()
    files.forEach((f) => dt.items.add(f))
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  } catch { /* an old WebKit: nothing to hand over */ }
}

function Menu({ onCamera, onLibrary, onClose, video }) {
  return (
    <div className="phsrc-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="menu phsrc" role="menu">
        <button type="button" role="menuitem" onClick={onCamera}>{I.camera}<span>{video ? 'Take Photo or Video' : 'Take Photo'}</span></button>
        <button type="button" role="menuitem" onClick={onLibrary}>{I.image}<span>Choose from Library</span></button>
      </div>
    </div>
  )
}

// ref: the file input's ref (or the input itself); video: the camera may also record
export function pickPhoto(ref, { video = false } = {}) {
  const input = ref?.current || ref
  if (!input) return
  if (!camOk) { input.click(); return }
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const close = () => { root.unmount(); host.remove() }
  const camera = async () => {
    close()
    const r = await openCamera(video ? {} : { only: 'photo' })
    if (r === undefined) { input.click(); return }
    if (r === 'gallery') { input.click(); return }
    if (r?.files?.length) give(input, input.multiple ? r.files : r.files.slice(0, 1))
  }
  root.render(<Menu video={video} onClose={close} onCamera={camera} onLibrary={() => { input.click(); close() }} />)
}

// a button that only takes a picture (the $'s receipt): RoarMe's camera at once, else the input's own camera
export function takePhoto(ref) {
  const input = ref?.current || ref
  if (!input) return
  if (!camOk) { input.click(); return }
  openCamera({ only: 'photo' }).then((r) => {
    if (r === undefined) input.click()
    else if (r?.files?.length) give(input, r.files.slice(0, 1))
  })
}
