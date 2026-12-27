/* Admin > New People's Look (Alex, 27 Dec 2026: "with one button, the way I have made my chat, with its colours and icons,
   to be how it starts for whoever opens it"). Two small pictures side by side, what new people see and one's own RoarMe now; the
   button makes the second the first. It holds from that moment for accounts made after it (startLook.js), so nobody who has
   RoarMe sees a change. What goes with it is chosen by parts; a part that is off stays as new people have it. */
import { useMemo, useState } from 'react'
import { sure } from './sure.jsx'
import { errText, supabase } from './lib.js'
import { Lens, PEOPLE_BG } from './ui.jsx'
import { DEFAULTS, FONTS, HALO_ACCENTS, SOUNDS, loadFont, usePrefs } from './prefs.js'
import { RXNAME } from './rx.jsx'
import { WALL_BUCKET, ownColor, ownPhoto, photoValue, useWalls, wallUrl } from './walls.js'
import { appData } from './startLook.js'
import { heardConf, useAppConf } from './appConf.js'
import { Main, SwitchRow, day } from './adminBits.jsx'
