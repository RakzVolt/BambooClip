import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Social crawlers need absolute image URLs.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = process.env.SITE_URL || (host ? `https://${host}` : '')
export default defineConfig({
  build: { chunkSizeWarningLimit: 700 },
  plugins: [react(), { name: 'site-url', transformIndexHtml: html => html.replaceAll('__SITE__', site) }],
  server: { proxy: { '/api': 'http://localhost:3000' } }
})
