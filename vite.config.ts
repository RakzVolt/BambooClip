import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
// Ship .br and .gz copies of the hashed files so the Rust server never compresses on the fly.
const precompress = {
  name: 'precompress',
  closeBundle() {
    for (const file of readdirSync('dist/assets')) {
      if (!/\.(js|css|svg)$/.test(file)) continue
      const data = readFileSync(`dist/assets/${file}`)
      writeFileSync(`dist/assets/${file}.br`, brotliCompressSync(data))
      writeFileSync(`dist/assets/${file}.gz`, gzipSync(data, { level: 9 }))
    }
  }
}
// Ask for the 3D code and mesh together with the page, not after the app has started.
const preload3d = {
  name: 'preload-3d',
  transformIndexHtml: {
    order: 'post' as const,
    handler: (_html: string, { bundle }: { bundle?: Record<string, unknown> }) => Object.keys(bundle ?? {}).flatMap(file =>
      /skin-.*\.pak$/.test(file) ? [{ tag: 'link', attrs: { rel: 'preload', href: `/${file}`, as: 'fetch', crossorigin: '' }, injectTo: 'head' as const }]
      : [])
  }
}
// Social crawlers need absolute image URLs.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = process.env.SITE_URL || (host ? `https://${host}` : '')
export default defineConfig({
  build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0 },
  plugins: [react(), { name: 'site-url', transformIndexHtml: html => html.replaceAll('__SITE__', site) }, precompress, preload3d],
  server: { proxy: { '/api': 'http://localhost:3000' } }
})
