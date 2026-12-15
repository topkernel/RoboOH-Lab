/**
 * The `.mjz` scene archive, which is a zip — read and rewritten here, in the browser, so that
 * the model a scene runs on can be looked at in the page itself, and changed there.
 *
 * Only as much of the format as these archives use (the rest is in zip.ts). The reader passes
 * over meshes and textures; the rewriter carries them over untouched.
 */

import { directory, inflate, writeZip } from './zip'

/** The endings worth showing. */
const TEXT = /\.(xml|json|txt|obj|mtl|yaml|yml)$/i

/** The text files in the archive, by name. */
export async function readMjz(bytes: ArrayBuffer): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const entry of directory(bytes)) {
    if (!TEXT.test(entry.name)) continue
    const data = bytes.slice(entry.data, entry.data + entry.packed)
    files[entry.name] = new TextDecoder().decode(entry.method === 0 ? data : await inflate(data))
  }
  return files
}

/** How many entries are neither text nor directories: the meshes and textures, carried over unnamed. */
export function binaryCount(bytes: ArrayBuffer): number {
  return directory(bytes).filter((entry) => !TEXT.test(entry.name) && !entry.name.endsWith('/')).length
}

/**
 * The same archive with some of its text files replaced: what a scene runs on once its model
 * was changed in the page. Every other entry is carried over exactly as it was, compressed
 * data and all, so a mesh is neither unpacked nor packed again.
 *
 * Only files the archive already has: the engine takes the last XML at the archive's root for
 * the model, so one added there would be read in its place.
 */
export async function rewriteMjz(bytes: ArrayBuffer, replaced: Record<string, string>): Promise<ArrayBuffer> {
  const entries = directory(bytes)
  const changed = new Map(Object.entries(replaced))
  for (const name of changed.keys()) {
    if (!entries.some((entry) => entry.name === name)) throw new Error(`归档里没有「${name}」，这里只改已有的文件`)
  }
  const encoder = new TextEncoder()
  return writeZip(
    entries.map((entry) => {
      const text = changed.get(entry.name)
      return text === undefined
        ? {
            name: entry.name,
            data: new Uint8Array(bytes, entry.data, entry.packed),
            packed: { method: entry.method, crc: entry.crc, size: entry.size },
            time: entry.time,
            date: entry.date,
            attrs: entry.attrs,
          }
        : { name: entry.name, data: encoder.encode(text), time: entry.time, date: entry.date, attrs: entry.attrs }
    }),
  )
}
