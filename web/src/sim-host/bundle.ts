/**
 * A scene bundle as one file: what "另存为场景包" writes and what "打开本地场景包" reads.
 *
 * A bundle is a directory — `manifest.json`, `RoboSim.json`, the scene's archive with the
 * model, the policies' networks — under a folder of the bundle's own name; as a file it is
 * that folder zipped. Nothing in it is special to this page: put beside the site's other
 * bundles it is one of them.
 */

import { directory, inflate, writeZip } from './zip'

/** A bundle's files, each by its path in it. */
export type BundleFiles = Map<string, Uint8Array>

/** A name a bundle's folder may have: what the site's own bundles have, so that it fits beside them. */
export const BUNDLE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

/** Whether a path names a file inside the bundle, and nothing above it. */
const inside = (path: unknown): path is string =>
  typeof path === 'string' && path.length > 0 && !path.startsWith('/') && !path.includes('\\') && !path.split('/').includes('..')

/**
 * The files of a bundle from the zip a person picked. A folder around everything — the one a
 * saved bundle is zipped under — gives the bundle its name; without one, the file's own name does.
 */
export async function unpackBundle(bytes: ArrayBuffer, fallback: string): Promise<{ id: string; files: BundleFiles }> {
  const all: BundleFiles = new Map()
  for (const entry of directory(bytes)) {
    // What a desktop adds around a folder it zips is not the bundle's.
    if (entry.name.endsWith('/') || entry.name.startsWith('__MACOSX/') || entry.name.endsWith('/.DS_Store') || entry.name === '.DS_Store') continue
    const data = bytes.slice(entry.data, entry.data + entry.packed)
    all.set(entry.name, new Uint8Array(entry.method === 0 ? data : await inflate(data)))
  }
  const names = [...all.keys()]
  const folder = names[0]?.split('/')[0] ?? ''
  const wrapped = folder !== '' && names.every((name) => name.startsWith(`${folder}/`))
  if (wrapped) {
    const inner = [...all].map(([name, data]) => [name.slice(folder.length + 1), data] as const)
    all.clear()
    for (const [name, data] of inner) all.set(name, data)
  }
  if (!all.has('manifest.json')) {
    throw new Error('最外层没有 manifest.json，不是场景包：要「另存为场景包」存出来的 zip，或者把一个场景包目录压成的 zip')
  }
  const id = wrapped && BUNDLE_ID.test(folder) ? folder : fallback.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[._-]+|[._-]+$/g, '')
  if (!BUNDLE_ID.test(id)) throw new Error(`场景包的名字只能是字母、数字、点、横线和下划线，开头是字母或数字：从「${fallback}」里取不出这样的名字`)
  return { id, files: all }
}

/** The bundle's files zipped, under a folder of its name. An archive inside is already packed, and is written as it is. */
export function packBundle(id: string, files: readonly (readonly [string, Uint8Array])[]): Promise<ArrayBuffer> {
  return writeZip(files.map(([path, data]) => ({ name: `${id}/${path}`, data, stored: path.endsWith('.mjz') })))
}

/** The text of a bundle's `files.json`: every file of it, by path, the list itself included. */
export const fileListText = (paths: readonly string[]): string => `${JSON.stringify({ files: [...paths].sort() }, null, 2)}\n`

/** What a bundle's `files.json` names, read; anything else is not one. */
export function fileList(text: string): string[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('场景包的 files.json 读不出来：不是 JSON')
  }
  const files = (parsed as { files?: unknown } | null)?.files
  if (!Array.isArray(files) || files.length === 0 || !files.every(inside)) {
    throw new Error('场景包的 files.json 不是一份文件清单')
  }
  return files as string[]
}
