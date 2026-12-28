// Puts the rendered page and its styles into dist/index.html, so the whole interface is on
// screen before any JavaScript has run.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const { html } = await import(new URL('../.prerender/prerender.js', import.meta.url))
const styles = readdirSync('dist/assets').filter(f => f.endsWith('.css'))
let page = readFileSync('dist/index.html', 'utf8')
for (const file of styles) {
  const css = readFileSync(`dist/assets/${file}`, 'utf8')
  page = page.replace(new RegExp(`<link rel="stylesheet"[^>]*href="/assets/${file}"[^>]*>`), () => `<style>${css}</style>`)
}
page = page.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`)
writeFileSync('dist/index.html', page)
writeFileSync('dist/index.html.br', brotliCompressSync(page))
writeFileSync('dist/index.html.gz', gzipSync(page, { level: 9 }))
rmSync('.prerender', { recursive: true, force: true })
