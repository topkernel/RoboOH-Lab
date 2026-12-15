/**
 * The scenes there are, read from the bundles the site itself hosts (`public/sim`, written by
 * `pnpm sim:builtins`): an index of builds, and each build's own account of its scenes.
 * With no backend behind it the bench still has its built-in scenes to show.
 */

import type { SceneMeta } from '../shared/scene'

export interface BuildMeta {
  id: string
  name: string
  description: string
  scenes: SceneMeta[]
}

const base = `${import.meta.env.BASE_URL}sim`

async function readJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`读取 ${url} 失败（${response.status}）`)
  return (await response.json()) as T
}

/** Every build the site hosts, in the index's order: the introduction's scene first. */
export async function fetchBuilds(): Promise<BuildMeta[]> {
  const index = await readJson<{ builds: string[] }>(`${base}/index.json`)
  return Promise.all(index.builds.map((id) => readJson<BuildMeta>(`${base}/${id}/RoboSim.json`)))
}
