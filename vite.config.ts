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
      /engine-.*\.js$/.test(file) ? [{ tag: 'link', attrs: { rel: 'modulepreload', href: `/${file}` }, injectTo: 'head' as const }]
      : /skin-.*\.pak$/.test(file) ? [{ tag: 'link', attrs: { rel: 'preload', href: `/${file}`, as: 'fetch', crossorigin: '' }, injectTo: 'head' as const }]
      : [])
  }
}
// A skeleton of the first screen is part of the built page, together with its styles, so
// something is on screen before any JavaScript has run.
const boot = {
  name: 'boot-skeleton',
  apply: 'build' as const,
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string, { bundle }: { bundle?: Record<string, { type: string; source?: string | Uint8Array }> }) {
      for (const [file, asset] of Object.entries(bundle ?? {}))
        if (file.endsWith('.css') && asset.type === 'asset')
          html = html.replace(new RegExp(`<link rel="stylesheet"[^>]*href="/${file}"[^>]*>`), () => `<style>${asset.source}</style>`)
      const bar = (style: string) => `<div class="sk" style="${style}"></div>`
      const panda = `<div class="pet loading"><div class="pet-sk"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`
      const top = `<header class="top boot-top">${bar('width:120px;height:42px')}${bar('width:104px;height:46px')}</header>`
      const intro = `<div class="intro boot-intro">${bar('width:84%;height:38px')}${bar('width:52%;height:38px')}${bar('width:92%;height:14px;margin-top:8px')}${bar('width:100%;height:210px;border-radius:30px;margin-top:8px')}</div>`
      return html.replace('<div id="root"></div>', () => `<div id="root"><main aria-busy="true">${top}<div class="hero"><div class="stage"><div class="pet-wrap">${panda}</div></div>${intro}</div></main></div>`)
    }
  }
}
// Social crawlers need absolute image URLs.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = process.env.SITE_URL || (host ? `https://${host}` : '')
export default defineConfig({
  build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0 },
  plugins: [react(), { name: 'site-url', transformIndexHtml: html => html.replaceAll('__SITE__', site) }, precompress, preload3d, boot],
  server: { proxy: { '/api': 'http://localhost:3000' } }
})
