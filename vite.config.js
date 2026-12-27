import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import cssBuckets from './scripts/css-buckets.mjs'
import mailApp from './scripts/mail-app.mjs'

// base './' so the same build works on GitHub Pages under /roarme/ and inside the desktop app
// --mode mail: the RoarMail app for iPhone, from the same files (scripts/mail-app.mjs, src/mailOnly.js), into dist-mail
export default defineConfig(({ mode }) => ({
  plugins: [...(mode === 'mail' ? [mailApp()] : []), react(), cssBuckets()],
  base: './',
  ...(mode === 'mail' ? { build: { outDir: 'dist-mail' } } : {}),
}))
