// Generates src/panda/skin.pak, the panda's body mesh, from src/panda/skin.bake.ts.
import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const { outputFiles } = await build({ entryPoints: ['src/panda/skin.bake.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'warning' })
const { bakeSkin } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`)
const packed = gzipSync(bakeSkin(), { level: 9 })
writeFileSync('src/panda/skin.pak', packed)
console.log(`skin.pak ${(packed.length / 1024).toFixed(0)} KB`)
