import react from '@vitejs/plugin-react'
import { copyFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

// GitHub Pages serves 404.html for unknown paths, so /app, /rack and /l/12 load the app.
let out = 'dist'
const pages: Plugin = { name: 'pages-404', apply: 'build', configResolved(c) { out = c.build.outDir }, transformIndexHtml(h) { return process.env.VITE_SITE ? h.replace(/(og:image" content=")[^"]*(img\/og\.png)/, `$1${process.env.VITE_SITE.replace(/\/$/, '')}/$2`) : h }, closeBundle() { copyFileSync(`${out}/index.html`, `${out}/404.html`) } }
export default defineConfig({ base: process.env.VITE_BASE ?? '/', plugins: [react(), pages], assetsInclude: ['**/*.riv'], build: { chunkSizeWarningLimit: 1400, emptyOutDir: true } })
