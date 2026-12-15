/**
 * Where the Sim Host gets the engine: the vendored copy served as static files.
 *
 * Both imports are left to runtime. `mjswan.js` is a finished library build whose chunks,
 * the MuJoCo WASM and the ONNX Runtime WASM find each other by relative URL, so it is served
 * whole rather than bundled (see scripts/vendor-mjswan.mjs); and loading it lazily means a
 * page that never opens a scene never downloads a 20 MB engine.
 */

import type { ManifestModule, MjswanModule } from './mjswanTypes'

function vendored(file: 'mjswan.js' | 'manifest.js'): string {
  return new URL(`${import.meta.env.BASE_URL}vendor/mjswan/${file}`, window.location.href).href
}

export function loadEngine(): Promise<MjswanModule> {
  return import(/* @vite-ignore */ vendored('mjswan.js')) as Promise<MjswanModule>
}

export function loadManifestReader(): Promise<ManifestModule> {
  return import(/* @vite-ignore */ vendored('manifest.js')) as Promise<ManifestModule>
}

export async function fetchJson(url: string, what: string): Promise<unknown> {
  return JSON.parse(await fetchText(url, what))
}

/** A document as text: a file a person may change is shown, and changed, as text. */
export async function fetchText(url: string, what: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(url, { cache: 'no-cache' })
  } catch (error) {
    throw new Error(`${what}请求不到（${(error as Error).message}）`)
  }
  if (!response.ok) throw new Error(`${what}读取失败（HTTP ${response.status}）`)
  return response.text()
}
