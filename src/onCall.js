// Is a call on? (Alex, 28 Dec 2026: the passcode lock takes the chats off the screen, and with them went the call.) calls.jsx and
// groupcall.jsx say when theirs starts and ends; lock.jsx waits for the end, which it hears as the window event roarme-call-over.
const on = new Set()
export const callIsOn = () => on.size > 0
export function setCallOn(which, yes) {
  const was = on.size
  if (yes) on.add(which); else on.delete(which)
  if (was && !on.size) window.dispatchEvent(new Event('roarme-call-over'))
}
