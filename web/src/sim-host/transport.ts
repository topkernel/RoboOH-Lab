/**
 * Carries messages between the Sim Host, the page that embeds it and the backend.
 *
 *   page  ──postMessage──▶  Sim Host  ◀──WebSocket /ws/sim──  backend
 *   page  ◀──postMessage──  Sim Host  ──WebSocket /ws/sim──▶  backend
 *
 * Inbound messages from the two sides are handed to one handler, so either can drive the
 * viewport. Outbound ones go to the page always and to the backend when it is connected:
 * the backend keeps the records (datasets, evaluations, RUA sessions), the page only shows
 * them. Without a backend the viewport still runs — it just has nobody keeping score.
 *
 * The link to the backend is opened at once and reopened with backoff whenever it drops, so
 * a backend started after the page is still picked up. Nothing a listener throws is allowed
 * to stop that.
 */

import type { FromHost, RegisterMessage, ToHost } from '../shared/protocol'

export type Sender = 'app' | 'backend'

type MessageHandler = (message: ToHost, from: Sender) => void
type LinkHandler = (connected: boolean) => void

export interface Transport {
  /** Inbound messages. Until a handler is set they are kept, then handed over in order. */
  onMessage: MessageHandler | null
  /** The backend link came up or went down. */
  onBackendChange: LinkHandler | null
  /** To the embedding page, and to the backend when connected. */
  emit(message: FromHost): void
  /** To the embedding page only. */
  emitToPage(message: FromHost): void
  /** To the backend when connected; false when it was dropped. */
  sendToBackend(message: FromHost | RegisterMessage): boolean
  readonly backendConnected: boolean
  close(): void
}

/** How many messages sent before anyone was listening are kept. */
const PENDING_LIMIT = 1000

/** Call a listener; a throw is reported and never propagated into a socket's event. */
function safely(call: () => void, log: (...args: unknown[]) => void): void {
  try {
    call()
  } catch (error) {
    log('[sim-host] a listener failed:', error)
  }
}

/** `mirror` sees every message the Sim Host sends, for whoever else keeps a record of them. */
export function createTransport(
  options: { log?: (...args: unknown[]) => void; mirror?: (message: FromHost) => void } = {},
): Transport {
  const log = options.log ?? (() => undefined)
  const mirror = options.mirror ?? (() => undefined)
  let onMessage: MessageHandler | null = null
  let onBackendChange: LinkHandler | null = null
  const pending: [message: ToHost, from: Sender][] = []

  const deliver = (message: ToHost, from: Sender): void => {
    if (onMessage) safely(() => onMessage?.(message, from), log)
    else {
      pending.push([message, from])
      if (pending.length > PENDING_LIMIT) pending.splice(0, PENDING_LIMIT / 2)
    }
  }

  // ── the embedding page ──
  const page: Window | null = window.parent !== window ? window.parent : (window.opener ?? null)
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (!page || event.source !== page) return
    if (event.origin !== window.location.origin) {
      log('[sim-host] ignored a message from another origin:', event.origin)
      return
    }
    const data: unknown = event.data
    if (data && typeof data === 'object' && typeof (data as ToHost).type === 'string') {
      deliver(data as ToHost, 'app')
    }
  })

  // ── the backend ──
  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let retryDelay = 1000
  let closed = false

  function connect(): void {
    if (closed || socket) return
    const url = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/sim`
    let candidate: WebSocket
    try {
      candidate = new WebSocket(url)
    } catch (error) {
      log('[sim-host] backend socket could not be opened:', (error as Error).message)
      scheduleRetry()
      return
    }
    candidate.addEventListener('open', () => {
      if (candidate !== socket) return
      retryDelay = 1000
      safely(() => onBackendChange?.(true), log)
    })
    candidate.addEventListener('message', (event) => {
      const data: unknown = event.data
      if (typeof data !== 'string') return
      try {
        const message = JSON.parse(data) as ToHost
        if (message && typeof message.type === 'string') deliver(message, 'backend')
      } catch {
        log('[sim-host] backend sent something that is not JSON')
      }
    })
    // A missing backend is the normal state of a demo machine, so this backs off quietly.
    candidate.addEventListener('error', () => candidate.close())
    candidate.addEventListener('close', () => {
      if (candidate !== socket) return
      socket = null
      safely(() => onBackendChange?.(false), log)
      scheduleRetry()
    })
    socket = candidate
  }

  function scheduleRetry(): void {
    if (closed || retryTimer) return
    retryDelay = Math.min(retryDelay * 2, 15000)
    retryTimer = setTimeout(() => {
      retryTimer = null
      connect()
    }, retryDelay)
  }

  connect()

  return {
    get onMessage() {
      return onMessage
    },
    set onMessage(handler: MessageHandler | null) {
      onMessage = handler
      while (handler && pending.length) {
        const next = pending.shift()
        if (next) deliver(next[0], next[1])
      }
    },
    get onBackendChange() {
      return onBackendChange
    },
    set onBackendChange(handler: LinkHandler | null) {
      onBackendChange = handler
    },
    emit(message) {
      mirror(message)
      if (page) page.postMessage(message, window.location.origin)
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
    },
    emitToPage(message) {
      mirror(message)
      if (page) page.postMessage(message, window.location.origin)
    },
    sendToBackend(message) {
      if (socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(message))
      return true
    },
    get backendConnected() {
      return socket?.readyState === WebSocket.OPEN
    },
    close() {
      closed = true
      if (retryTimer) clearTimeout(retryTimer)
      socket?.close()
      socket = null
    },
  }
}
