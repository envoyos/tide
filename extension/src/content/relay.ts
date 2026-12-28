// The relay's entry: runs in the extension's isolated world on X at document_start. Opens the private channel to the
// hook, watches what is on screen and done, and hands everything to the background. Responses go at once; the rest
// every ten seconds and when the tab is hidden or left. The background also runs it in pages of X that were open when
// the extension was reloaded, where it takes over from the relay before it.
import type { PageRecord } from "../capture/PageRecord.ts"
import { twidOf, viewerIdOf } from "../capture/Viewer.ts"
import { makeDeliveries } from "./Deliveries.ts"
import { CHANNEL_KEY, LEFT, TAKEN, TAKEOVER } from "./page/Channel.ts"
import { viewerHandleOf, watchInterface } from "./page/Interface.ts"
import { watchSeen } from "./page/Seen.ts"
import { offerReload } from "./ReloadHint.ts"

const FLUSH_MS = 10_000

/** How long the hook has to answer. The relay before this one may need a moment to let go of it. */
const TAKEN_MS = 3_000

// Run in a page that was already open, rather than as it loads.
const joined = document.readyState !== "loading"

// The account this page was opened as: switching accounts in another tab changes the cookie, not what this page shows.
// Only the account's id is read from the cookie. In a page that was already open the cookie may be a later account's.
const pageViewerId = joined ? null : viewerIdOf(twidOf(document.cookie))

const lifetime = new AbortController()

const pending: Array<PageRecord> = []

const stop = () => {
  lifetime.abort()
  channel.port1.postMessage(LEFT)
  channel.port1.close()
  pending.length = 0
  deliveries.clear()
}

const deliveries = makeDeliveries((message) => chrome.runtime.sendMessage(message))

const send = (records: ReadonlyArray<PageRecord>) => {
  if (records.length === 0 || lifetime.signal.aborted) return
  if (!chrome.runtime?.id) return stop()
  void deliveries.deliver({
    records,
    viewerHandle: viewerHandleOf(document),
    pageViewerId,
    delayed: { capturedAt: Date.now(), viewerId: viewerIdOf(twidOf(document.cookie)) }
  })
}

let taken = false
const channel = new MessageChannel()
channel.port1.onmessage = (event: MessageEvent<PageRecord | typeof TAKEN>) => {
  if (event.data === TAKEN) taken = true
  else if (event.data.kind === "response") send([event.data])
  else pending.push(event.data)
}
document.dispatchEvent(new Event(TAKEOVER))
window.postMessage({ [CHANNEL_KEY]: true }, location.origin, [channel.port2])
document.addEventListener(TAKEOVER, () => {
  // X could send this event too: only a relay cut off from its extension gives way.
  if (!chrome.runtime?.id) stop()
}, { signal: lifetime.signal })
if (joined) {
  // An older build's hook stays with the relay it had.
  setTimeout(() => {
    if (!taken && !lifetime.signal.aborted) offerReload()
  }, TAKEN_MS)
}

const start = () => {
  const seen = watchSeen(document)
  const { signal } = lifetime
  watchInterface(document, (record) => pending.push(record), signal)

  const flush = () => {
    if (!chrome.runtime?.id) return stop()
    void deliveries.resend()
    const posts = seen.take()
    if (posts.length > 0) pending.push({ kind: "seen", posts })
    send(pending.splice(0))
  }
  const timer = setInterval(flush, FLUSH_MS)
  signal.addEventListener("abort", () => {
    clearInterval(timer)
    seen.disconnect()
  }, { once: true })

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return
    seen.leave()
    flush()
  }, { signal })
  window.addEventListener("pagehide", () => {
    seen.leave()
    flush()
  }, { signal })
}

if (document.documentElement === null) document.addEventListener("DOMContentLoaded", start, { once: true })
else start()
