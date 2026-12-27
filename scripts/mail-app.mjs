/* RoarMail for iPhone (27 Dec 2026), the Vite half: `vite build --mode mail` makes the mail app out of RoarMe's own files.
   Two things differ from RoarMe's build:
   - the name: where a text says RoarMe it says RoarMail, in the code and in the dictionaries at once, so every
     translation is still found. What truly speaks of RoarMe stays: the desktop app's own button names, RoarMe Pro, the
     RoarMe app among the devices, the font's name, and the Privacy Policy and the Terms (legal.jsx) as they are.
   - what only the chat needs is left out of the folder, and the icon is RoarMail's (mail-ios/web). */
import fs from 'fs'
import path from 'path'

const KEEP = /Jost RoarMe|My mail in RoarMe|Send to RoarMe|RoarMe Pro|RoarMe app|a RoarMe person/
const AS_IS = /\/src\/(legal|whatsnew|whatsnew-el|meProPage|admin\w*)\.jsx?$/
export const rename = (s) => s.replace(new RegExp(`(${KEEP.source})|\\bRoarMe\\b`, 'g'), (all, kept) => kept || 'RoarMail')
const DROP = ['rx', 'transfer', 'icons', 'sounds', '404.html', 'manifest.webmanifest', 'sw.js', 'icon-512.png']

export default function mailApp() {
  let out = 'dist'
  return {
    name: 'roarmail-app',
    enforce: 'pre',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir) },
    transform(code, id) {
      const f = id.split('?')[0]
      if (!/\/src\/.*\.jsx?$/.test(f) || AS_IS.test(f) || !code.includes('RoarMe')) return null
      return { code: rename(code), map: null }
    },
    transformIndexHtml: (h) => rename(h).replace(/\n\s*<!-- an app of its own on the Home Screen[^\n]*\n\s*<link rel="manifest"[^\n]*/, '').replace(/<meta name="description"[^>]*>/, '<meta name="description" content="RoarMail, your mail by The Mad Lions." />'),
    closeBundle() {
      for (const f of DROP) fs.rmSync(path.join(out, f), { recursive: true, force: true })
      fs.cpSync('mail-ios/web', out, { recursive: true })
    },
  }
}
