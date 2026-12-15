/**
 * The bench page's end of the link to the Sim Host (`design §5.10`): the viewport is an
 * `<iframe>` of `sim-host.html`, spoken to with the messages of `shared/protocol.ts`.
 *
 * What comes back is kept here as it stands — what was loaded, the last telemetry, how the
 * last episode ended — and a revision number is bumped whenever any of it changes, which is
 * what a React component subscribes to.
 */

import type { EpisodeEnd, FromHost, LoadedInfo, PolicyFile, SimState, ToHost } from '../shared/protocol'

export type ToolResult = Extract<FromHost, { type: 'tool_result' }>

export interface SimError {
  code: string
  reason: string
  fix?: string
}

export class SimClient {
  readonly frame: HTMLIFrameElement
  ready = false
  /** The simulation engine's name and version, as the Sim Host reports them. */
  engineVersion: string | null = null
  backend = false
  loaded: LoadedInfo | null = null
  state: SimState | null = null
  /** How the episode that ended last ended; cleared when another scene is loaded. */
  lastEnd: EpisodeEnd | null = null
  /** The last thing that went wrong, as the Sim Host said it. */
  error: SimError | null = null
  /** The scene whose loading was asked for last and not yet answered: `loaded` or a refusal. */
  asked: { build_id: string; scene_id: string } | null = null
  /** Whether a person has used the keys in the viewport yet. */
  typed = false
  /** How many keys were used, episodes ended and instructions run since the page opened: what
   *  a lesson's experiment asks of a step is asked of these, not of what the page did. */
  typings = 0
  ends = 0
  /** How many instructions were carried to their finish since the page opened: the plan called
   *  `finish`, and the Sim Host answered. Whether the task succeeded stays the scene's to say. */
  finishes = 0
  /** How many times the Sim Host has said a scene is loaded since the page opened. */
  loads = 0
  /** Whether the Sim Host's panel over the viewport is open, by whichever hand it was opened. */
  internalsOpen = false
  revision = 0
  private readonly pending = new Map<string, (result: ToolResult) => void>()
  private readonly listeners = new Set<() => void>()
  private serial = 0

  /** Told whenever something above changed; returns what stops it. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  constructor() {
    this.frame = document.createElement('iframe')
    this.frame.className = 'RoboSim-viewport'
    this.frame.title = '仿真视口'
    this.frame.src = `${import.meta.env.BASE_URL}sim-host.html`
    window.addEventListener('message', this.receive)
    // The Sim Host does not announce itself; it answers a greeting, and messages that reach it
    // before it is listening are kept and handed over once it is. Asked again until it answers.
    const greet = (): void => {
      if (this.ready) return
      this.send({ type: 'hello' })
      window.setTimeout(greet, 400)
    }
    this.frame.addEventListener('load', greet, { once: true })
  }

  private receive = (event: MessageEvent<FromHost>): void => {
    if (event.source !== this.frame.contentWindow) return
    const message = event.data
    if (!message || typeof message.type !== 'string') return
    switch (message.type) {
      case 'ready':
        this.ready = true
        this.engineVersion = message.engine.version
        break
      case 'backend':
        this.backend = message.connected
        break
      case 'loaded':
        this.loads += 1
        this.asked = null
        this.loaded = message
        this.lastEnd = null
        this.error = null
        // What was said of the scene before is not said of this one. Its first telemetry follows
        // within a moment; until then nothing is held, running or demonstrated.
        this.state = null
        break
      case 'state':
        this.state = message
        break
      case 'episode_end':
        this.lastEnd = message
        this.ends += 1
        break
      case 'error':
        this.error = { code: message.code, reason: message.reason, fix: message.fix }
        this.asked = null
        break
      case 'input':
        this.typed = true
        this.typings += 1
        break
      case 'internals':
        this.internalsOpen = message.open
        break
      case 'tool_result': {
        const resolve = this.pending.get(message.call_id)
        if (!resolve) return
        this.pending.delete(message.call_id)
        resolve(message)
        break
      }
      default:
        return
    }
    this.revision += 1
    for (const listener of this.listeners) listener()
  }

  send(message: ToHost): void {
    this.frame.contentWindow?.postMessage(message, location.origin)
  }

  /**
   * Loads a scene. With `file`, a person's own model runs in the scene's policy slot in place
   * of the policy asked for; the Sim Host says so if it does not belong there.
   */
  load(
    scene: { build_id: string; project_id: string; scene_id: string; policy_id?: string | null },
    file?: PolicyFile,
  ): void {
    const policy = scene.policy_id === undefined ? {} : { policy_id: scene.policy_id }
    this.asked = { build_id: scene.build_id, scene_id: scene.scene_id }
    this.send({
      type: 'load',
      build_id: scene.build_id,
      project_id: scene.project_id,
      scene_id: scene.scene_id,
      ...policy,
      ...(file ? { policy_file: file } : {}),
    })
  }

  /**
   * Opens a bundle from a person's own files and loads its first scene, on its own policy. The
   * Sim Host keeps the bundle for as long as its page lives, under the name its zip gives it.
   */
  openBundle(file: File): void {
    void file
      .arrayBuffer()
      .then((bytes) => {
        this.asked = null
        this.send({ type: 'load', build_id: '', project_id: null, scene_id: null, bundle_file: { name: file.name, bytes } })
      })
  }

  /**
   * Resolves once the Sim Host says a scene is loaded — the one asked for — or once it says it
   * cannot; false if it never does. A step of a lesson that opens a scene and then acts in it
   * waits on this, so that it does not act in the scene that was there before. The wait is long:
   * a first load on a slow network takes minutes, and the Sim Host is not done until it says so.
   */
  settled(scene: { build_id: string; scene_id: string }, timeout_ms = 300000): Promise<boolean> {
    // Only a "loaded" that comes after the asking says the scene asked for is up. One already
    // there says nothing: the same scene may be asked for again, and is not up until again.
    const asked = this.loads
    const shown = (): boolean => this.loads > asked && this.loaded?.build_id === scene.build_id && this.loaded?.scene_id === scene.scene_id
    // An error that was already there is not this load's refusal.
    const before = this.error
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        stop()
        resolve(false)
      }, timeout_ms)
      const stop = this.subscribe(() => {
        // An error after the asking is the load having been refused.
        if (this.error && this.error !== before) {
          window.clearTimeout(timer)
          stop()
          resolve(false)
          return
        }
        if (!shown()) return
        window.clearTimeout(timer)
        stop()
        resolve(true)
      })
    })
  }

  /**
   * Resolves once the Sim Host's telemetry says `so` of the scene in the viewport, or once
   * `timeout_ms` has passed without its saying it: false where it never did.
   */
  when(so: (state: SimState | null) => boolean, timeout_ms: number): Promise<boolean> {
    if (so(this.state)) return Promise.resolve(true)
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        stop()
        resolve(false)
      }, timeout_ms)
      const stop = this.subscribe(() => {
        if (!so(this.state)) return
        window.clearTimeout(timer)
        stop()
        resolve(true)
      })
    })
  }

  /** Runs one of an agent's tools, and answers with what the Sim Host said of it. */
  call(name: string, args: Record<string, unknown> = {}, timeout_s = 30): Promise<ToolResult> {
    const call_id = `bench-${++this.serial}`
    return new Promise((resolve, reject) => {
      // The Sim Host answers every call, on a timeout of its own. This is for the answer that
      // never comes — a page reloaded under a plan — so that no plan waits forever.
      const timer = window.setTimeout(() => {
        this.pending.delete(call_id)
        reject(new Error(`等了 ${timeout_s + 5} 秒，没有等到「${name}」的结果`))
      }, (timeout_s + 5) * 1000)
      this.pending.set(call_id, (result) => {
        window.clearTimeout(timer)
        if (name === 'finish' && result.call_ok) this.finishes += 1
        resolve(result)
      })
      this.send({ type: 'tool_call', call_id, session_id: 'bench', name, arguments: args, timeout_s })
    })
  }

  internals(open: boolean): void {
    this.send({ type: 'internals', open })
    // Taken as done at once: the layout is worked out from it in the same frame, and the Sim
    // Host's own word arrives a frame or two later and says the same.
    if (this.internalsOpen === open) return
    this.internalsOpen = open
    this.revision += 1
    for (const listener of this.listeners) listener()
  }
}
