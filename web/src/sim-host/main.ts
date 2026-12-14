/**
 * Entry of the Sim Host page (`sim-host.html`).
 *
 * Normally embedded by the bench app, which sends a `load`. Opened on its own it takes the
 * scene from the URL, which is also how a scene can be looked at without the app:
 *
 *     sim-host.html?build=builtin_cartpole&policy=balance&seed=7
 *
 * With `demo=1` the scene's own demonstration starts as soon as it has loaded. The scene runs
 * its default policy unless `policy=` names another one, or asks for `none`. With `internals=1`
 * the panel that shows what goes on under the viewport starts open (the key `I` toggles it).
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
// Opened on its own, there is no page to show what the viewport reports, so it goes to the
// console instead: what happens at the usual level, and the telemetry once a second at the
// level the console keeps out of sight (show "Verbose" to see it).
const alone = window.parent === window && !window.opener
let telemetryAt = -Infinity
const transport = createTransport({
  log: (...args) => console.debug(...args),
  mirror: (message) => {
    if (!alone) return
    if (message.type !== 'state') console.info('[仿真视口]', message)
    else if (performance.now() - telemetryAt >= 1000) {
      telemetryAt = performance.now()
      console.debug('[仿真视口]', message)
    }
  },
})
// Embedded, the page offers "看内部" its own way and keeps the viewport's corner.
const host = new SimHost(viewport, transport, await engineVersion(), { internalsButton: alone })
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
      ...(params.has('policy') ? { policy_id: params.get('policy') === 'none' ? null : params.get('policy') } : {}),
      ...(params.has('seed') && Number.isFinite(seed) ? { seed } : {}),
    },
    'app',
  )
  // Messages are handled in order, so this waits for the load.
  if (params.get('demo') === '1') host.handle({ type: 'demo', enabled: true }, 'app')
  if (params.get('internals') === '1') host.showInternals(true)
}
