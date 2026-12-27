// RoarMail for iPhone (Alex, 27 Dec 2026): the mail of RoarMe as an app of its own, built from these same files with
// `vite build --mode mail` (scripts/mail-app.mjs). Here is the one switch: true only in that build, never in RoarMe's own.
// A change to mail.jsx or to the look reaches both.
export const MAIL_APP = import.meta.env.MODE === 'mail'
