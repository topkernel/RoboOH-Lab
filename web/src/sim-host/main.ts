/**
 * Entry of the Sim Host page (`sim-host.html`).
 *
 * Normally embedded by the bench app, which sends a `load`. Opened on its own it takes the
 * scene from the URL, which is also how a scene can be looked at without the app:
 *
 *     sim-host.html?build=builtin_cartpole&policy=balance&seed=7
 */

import { fetchJson } from './engine'
import { SimHost } from './host'
import { createTransport } from './transport'

const viewport = document.getElementById('viewport')
if (!viewport) throw new Error('sim-host.html 缺少 #viewport')

async function engineVersion(): Promise<string> {
  try {
    const stamp = (await fetchJson(`${import.meta.env.BASE_URL}vendor/mjswan/vendor.json`, '引擎信息')) as {
      version?: string
    }
    return stamp.version ?? '未知版本'
  } catch {
    return '未知版本'
  }
}

// The link is opened first so a backend that is already up is found without delay; anything
// that arrives before the handlers exist is kept by the transport and handed over below.
const transport = createTransport({ log: (...args) => console.debug(...args) })
const host = new SimHost(viewport, transport, await engineVersion())
transport.onMessage = (message, from) => host.handle(message, from)
transport.onBackendChange = (connected) => {
  if (connected) host.register()
  host.announceBackend(connected)
}

const params = new URLSearchParams(window.location.search)
const build = params.get('build')
if (build) {
  const seed = Number(params.get('seed'))
  host.handle(
    {
      type: 'load',
      build_id: build,
      project_id: params.get('project'),
      scene_id: params.get('scene'),
      policy_id: params.get('policy'),
      ...(params.has('seed') && Number.isFinite(seed) ? { seed } : {}),
    },
    'app',
  )
}
