#!/usr/bin/env node
/**
 * Places mjswan's published engine build next to the app, untouched.
 *
 * The Sim Host loads the engine with a runtime `import()` rather than through the bundler.
 * `dist/mjswan.js` is already a bundled library whose chunks, the MuJoCo WASM and the ONNX
 * Runtime WASM all address each other by relative URL, so having Vite serve that tree as
 * plain static files keeps every reference intact and on this origin: nothing is fetched
 * from a CDN while a scene runs.
 *
 * Run by `pnpm dev` and `pnpm build`. Writes public/vendor/mjswan/ (not committed).
 */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const target = join(projectRoot, 'public', 'vendor', 'mjswan')
const stampFile = join(target, 'vendor.json')

let dist
try {
  // The package's `exports` map resolves "." to dist/mjswan.js; that file's directory is the build.
  dist = dirname(createRequire(import.meta.url).resolve('mjswan'))
} catch (error) {
  console.error('[vendor-mjswan] cannot find the mjswan package; run `pnpm install` first.\n', error.message)
  process.exit(1)
}
const version = JSON.parse(readFileSync(join(dist, '..', 'package.json'), 'utf8')).version

const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, 'utf8')) : null
if (stamp?.version === version && existsSync(join(target, 'mjswan.js')) && existsSync(join(target, 'manifest.js'))) {
  console.log(`[vendor-mjswan] ${version} already in place`)
  process.exit(0)
}

rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
// Left out: the package's own demo viewer (its index.html and the index-* chunks) and site
// files. The engine never imports them, and they are a second, larger copy of the same libs.
const isDemoViewer = (path) => {
  const name = path.split(/[\\/]/).pop()
  return ['index.html', 'logo.svg', 'robots.txt'].includes(name) || /^index-.*\.(js|css)$/.test(name)
}
cpSync(dist, target, {
  recursive: true,
  filter: (path) => !isDemoViewer(path),
})
writeFileSync(stampFile, JSON.stringify({ package: 'mjswan', version, source: 'node_modules/mjswan/dist' }, null, 2))
console.log(`[vendor-mjswan] copied mjswan ${version} → public/vendor/mjswan`)
