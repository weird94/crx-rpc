import {
  EXTENSION_PRESENCE_PING_EVENT_NAME,
  EXTENSION_PRESENCE_READY_EVENT_NAME,
} from './const'

export interface ExtensionPresenceDetail {
  version?: string
}

const DEFAULT_PRESENCE_TIMEOUT_MS = 2_500
// Ping cadence (ms after start). A present content script answers the first
// ping in a few ms; the later pings only matter when the content script is
// still injecting. Pings past the caller's timeout are skipped.
const PRESENCE_PING_DELAYS_MS = [0, 200, 500, 1_000, 1_800] as const

function hasWindow(): boolean {
  return typeof window !== 'undefined' && typeof window.dispatchEvent === 'function'
}

function dispatchPresenceEvent(name: string, detail: ExtensionPresenceDetail): void {
  window.dispatchEvent(new CustomEvent(name, { detail }))
}

/**
 * Content-script side. Lets a web page detect the extension without a full
 * background RPC round-trip — which fails when the MV3 service worker is asleep
 * or the content script injected after the page loaded.
 *
 * - Replies to presence pings with a READY beacon.
 * - Broadcasts READY once on startup, covering pages that were already
 *   listening before this content script injected.
 *
 * Returns a disposer that removes the ping listener.
 */
export function announceExtensionPresence(detail: ExtensionPresenceDetail = {}): () => void {
  if (!hasWindow()) {
    return () => {}
  }

  const handlePing = () => {
    dispatchPresenceEvent(EXTENSION_PRESENCE_READY_EVENT_NAME, detail)
  }

  window.addEventListener(EXTENSION_PRESENCE_PING_EVENT_NAME, handlePing)
  dispatchPresenceEvent(EXTENSION_PRESENCE_READY_EVENT_NAME, detail)

  return () => {
    window.removeEventListener(EXTENSION_PRESENCE_PING_EVENT_NAME, handlePing)
  }
}

/**
 * Web-page side. Resolves true if the extension announces presence within
 * `timeoutMs`. Sends pings with backoff and resolves on the first READY beacon,
 * so a slow or late content-script injection is still detected. Resolves false
 * (never rejects) on timeout or abort.
 */
export function detectExtensionPresence(
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<boolean> {
  if (!hasWindow()) {
    return Promise.resolve(false)
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_PRESENCE_TIMEOUT_MS

  return new Promise<boolean>(resolve => {
    let settled = false
    let timeoutTimer = 0
    const pingTimers: number[] = []

    const cleanup = () => {
      window.removeEventListener(EXTENSION_PRESENCE_READY_EVENT_NAME, handleReady)
      window.clearTimeout(timeoutTimer)
      pingTimers.forEach(timer => window.clearTimeout(timer))
      options.signal?.removeEventListener('abort', handleAbort)
    }

    const settle = (value: boolean) => {
      if (settled) {
        return
      }
      settled = true
      cleanup()
      resolve(value)
    }

    const handleReady = () => settle(true)
    const handleAbort = () => settle(false)

    if (options.signal?.aborted) {
      resolve(false)
      return
    }

    window.addEventListener(EXTENSION_PRESENCE_READY_EVENT_NAME, handleReady)
    options.signal?.addEventListener('abort', handleAbort, { once: true })
    timeoutTimer = window.setTimeout(() => settle(false), timeoutMs)

    for (const delay of PRESENCE_PING_DELAYS_MS) {
      if (delay >= timeoutMs) {
        break
      }
      pingTimers.push(
        window.setTimeout(() => {
          dispatchPresenceEvent(EXTENSION_PRESENCE_PING_EVENT_NAME, {})
        }, delay)
      )
    }
  })
}

/**
 * Web-page side. Persistent listener that fires whenever the extension
 * (re)announces presence — e.g. it was installed or updated while the page was
 * already open. Lets the page flip from "not installed" to "ready" without a
 * reload. Pings once on subscribe so an already-present extension answers
 * immediately. Returns an unsubscribe function.
 */
export function subscribeExtensionPresence(
  onReady: (detail: ExtensionPresenceDetail) => void
): () => void {
  if (!hasWindow()) {
    return () => {}
  }

  const handleReady = (event: Event) => {
    const customEvent = event as CustomEvent<ExtensionPresenceDetail>
    onReady(customEvent.detail ?? {})
  }

  window.addEventListener(EXTENSION_PRESENCE_READY_EVENT_NAME, handleReady)
  dispatchPresenceEvent(EXTENSION_PRESENCE_PING_EVENT_NAME, {})

  return () => {
    window.removeEventListener(EXTENSION_PRESENCE_READY_EVENT_NAME, handleReady)
  }
}
