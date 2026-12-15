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
 *
 * Opened on its own, a person's own model can be put in the scene's policy slot from a button
 * over the viewport: the file is read there, checked against the slot, and goes no further
 * than the engine. The scene's own files — its model, the bundle's manifest — are in "看内部",
 * and can be changed there.
 */

import { fetchJson } from './engine'
import { SimHost } from './host'
import { createTransport } from './transport'
import type { FromHost } from '../shared/protocol'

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
// What the viewport should say of its own messages, once there is a host to say it with.
let react: ((message: FromHost) => void) | null = null
const transport = createTransport({
  log: (...args) => console.debug(...args),
  mirror: (message) => {
    react?.(message)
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

// The file goes into the slot of the policy now selected; the scene's own choice when none is.
async function putOwn(file: File): Promise<void> {
  const info = host.info
  if (!info) return
  host.handle(
    {
      type: 'load',
      build_id: info.build_id,
      project_id: info.project_id,
      scene_id: info.scene_id,
      ...(info.policy_id ? { policy_id: info.policy_id } : {}),
      policy_file: { name: file.name, bytes: await file.arrayBuffer() },
    },
    'app',
  )
}

if (alone) {
  const button = document.createElement('button')
  const input = document.createElement('input')
  button.type = 'button'
  button.className = 'RoboSim-own-policy'
  button.textContent = '载入 ONNX'
  button.title = '选一个自己训练出来的 .onnx 文件，放到这个场景的策略位上跑'
  // Until it is known whether the scene has a policy slot at all.
  button.hidden = true
  input.type = 'file'
  input.accept = '.onnx'
  input.hidden = true
  button.addEventListener('click', () => input.click())
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    // Cleared, so that picking the same file again asks again.
    input.value = ''
    if (file) void putOwn(file)
  })

  // A bundle from a person's own files: one saved from the page, or come from elsewhere. It is
  // kept for as long as the page lives; a refusal is said over the viewport.
  const bundle = document.createElement('button')
  const bundleInput = document.createElement('input')
  bundle.type = 'button'
  bundle.className = 'RoboSim-own-policy'
  bundle.textContent = '打开场景包'
  bundle.title = '打开一个场景包（zip）：在这里用「另存为场景包」存出来的，或者把一个场景包目录压成的。它只在这个页面里有效，刷新之后要重新打开。'
  bundleInput.type = 'file'
  bundleInput.accept = '.zip,application/zip'
  bundleInput.hidden = true
  bundleInput.setAttribute('aria-label', '要打开的场景包')
  bundle.addEventListener('click', () => bundleInput.click())
  bundleInput.addEventListener('change', () => {
    const file = bundleInput.files?.[0]
    bundleInput.value = ''
    // What went wrong is said over the viewport by the message's own answer.
    if (file) host.openBundle(file).catch(() => undefined)
  })
  const tools = document.createElement('div')
  tools.className = 'RoboSim-own-tools'
  tools.append(bundle, bundleInput, input, button)
  viewport.append(tools)

  // With no page around it, what becomes of a file is said over the viewport: a person's own
  // model, or a description file they changed.
  const refused = new Set(['not_onnx', 'policy_mismatch', 'no_policy_slot', 'own_policy_failed', 'bad_edit', 'edits_unkept', 'bad_bundle', 'no_bundle'])
  react = (message) => {
    if (message.type === 'loaded') button.hidden = !host.sceneMeta?.policies.length
    if (message.type === 'loaded' && message.local) {
      host.notice(`正在跑你打开的场景包「${message.build_id}」：它只在这个页面里有效，刷新之后要重新打开。`)
    }
    if (message.type === 'loaded' && message.policy_file) {
      const { name, replaces } = message.policy_file
      host.notice(`正在跑你的模型「${name}」${replaces ? `，放在「${replaces}」的位置上` : ''}。`)
    } else if (message.type === 'error' && refused.has(message.code)) {
      host.notice(`${message.reason}${message.fix ? ` ${message.fix}` : ''}`)
    }
  }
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
