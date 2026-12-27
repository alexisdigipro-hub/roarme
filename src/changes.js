/* What each Mac / Windows app version brings, a few words a line (Alex, 19 Oct: "every update says what changed, in
   short bullets"). Shown in the update card before Restart to update, and once after it as "Updated to RoarMe x".
   Add the new version here, at the top, whenever desktop/package.json goes up: the release's text is made from it too
   (.github/workflows/desktop.yml). */
export const CHANGES = {
  '1.5.14': [
    'Four new Claws to choose as the app icon: Settings > Appearance > App Icon',
  ],
  '1.5.13': [
    "RoarMe's own icon in the Dock and the taskbar, also while it is closed",
  ],
  '1.5.12': [
    'On a Mac the usual icon keeps its size in the Dock every time RoarMe opens',
  ],
  '1.5.11': [
    'Choose the app icon you like: Settings > Appearance > App Icon',
  ],
  '1.5.10': [
    'Sign Out signs out only the device you are on. Your other devices and connections stay signed in.',
  ],
  '1.5.9': [
    'The Mac window buttons a touch bigger, grey until the pointer is over them',
  ],
  '1.5.8': [
    'The red, yellow and green buttons have more room on a Mac',
  ],
  '1.5.7': [
    'A newer, safer engine under the app',
  ],
  '1.5.6': [
    'Right spellings for Greek and Russian words in the right-click menu on a Mac',
  ],
  '1.5.4': [
    'Signed and checked by Apple: opens with no warning',
    'Sign in with Apple or Google',
  ],
  '1.5.3': [
    'Unlock with Touch ID',
    'The Workspace in a window of its own, snapped to the chat',
    'Sign in on a computer with a QR code from your phone',
  ],
  '1.5.1': [
    'New app icon',
  ],
  '1.4.11': [
    'Messages, sounds and notifications arrive with the window closed',
    'Send Test in Settings > Notifications',
  ],
  '1.4.10': [
    'Version and Check for Updates in the menu bar',
  ],
  '1.4.9': [
    'RoarMe updates itself: Restart to update',
  ],
}
export const notesFor = (v) => CHANGES[v] || []
