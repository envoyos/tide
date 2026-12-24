/**
 * While the app is open, its grant is checked again whenever the tab comes back. A hidden tab stays blank until the
 * check passes, so a changed owner never sees the last owner's screen. A check that can't reach the server keeps the
 * app, still blank, and tries again: only the server's answer ends the session.
 * @stability unstable
 * @since 0.0.1
 */
import { Effect } from "effect"

import { keepHeldDones, scopeDones } from "./heldDones.ts"
import type { readIdentity } from "./identity.ts"

type Identity = Effect.Success<ReturnType<typeof readIdentity>>
type Session = Exclude<Identity, string>

/**
 * Why the server ended the session: the app gives way to the screen that says so.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type GrantEnd = Exclude<Identity, Session | "unavailable">

const FIRST_RETRY_MS = 1_000
const LAST_RETRY_MS = 30_000

/**
 * Checks `session` again with `read` on each return to the tab. `end` replaces the app when the server ends the
 * session; `reload` loads it afresh when the same owner's session changed. Returns a function that stops watching.
 * @stability unstable
 * @category services
 * @since 0.0.1
 */
export function watchGrant(
  read: Effect.Effect<Identity, unknown>,
  session: Session,
  { end, reload }: { readonly end: (reason: GrantEnd) => void; readonly reload: () => void }
): () => void {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let checking = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let backoff = FIRST_RETRY_MS

  const stop = () => {
    controller.abort()
    clearTimeout(retry)
  }

  const check = Effect.gen(function*() {
    const next = yield* read.pipe(Effect.catch(() => Effect.succeed("unavailable" as const)))
    if (controller.signal.aborted) return

    if (next === "unavailable") {
      // A visible app has nothing to hide. A hidden one waits, blank, for an answer.
      if (!document.body.hidden) return

      clearTimeout(retry)
      retry = setTimeout(revalidate, backoff)
      backoff = Math.min(backoff * 2, LAST_RETRY_MS)
      return
    }

    backoff = FIRST_RETRY_MS
    clearTimeout(retry)

    if (typeof next === "string") {
      stop()
      // The same owner can come back by signing in or reloading, and send the Dones still held. A guest can't.
      if (next === "guest") scopeDones()
      else keepHeldDones(Date.now())
      return end(next)
    }

    if (next.actor.id !== session.actor.id || next.installation !== session.installation) {
      stop()
      scopeDones()
      return reload()
    }

    if (next.revision !== session.revision || next.csrf !== session.csrf) {
      stop()
      // The same owner, with a new release or session: the page that loads next sends them with its own token.
      keepHeldDones(Date.now())
      return reload()
    }

    document.body.hidden = document.hidden
  })

  function revalidate() {
    if (checking || document.hidden || controller.signal.aborted) return

    checking = true
    Effect.runFork(check.pipe(Effect.ensuring(Effect.sync(() => {
      checking = false
    }))))
  }

  window.addEventListener("online", revalidate, options)
  window.addEventListener("focus", revalidate, options)
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) document.body.hidden = true
    else revalidate()
  }, options)
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) document.body.hidden = true
  }, options)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) revalidate()
  }, options)

  return stop
}
