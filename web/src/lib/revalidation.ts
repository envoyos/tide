/**
 * Asks the server again whether this page may stay open. A hidden tab goes blank until the check passes, so whoever
 * comes back never sees a screen that is no longer theirs. A check the network drops is tried again: only the server's
 * answer ends a page.
 * @stability unstable
 * @since 0.1.0
 */
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Queue from "effect/Queue"

/**
 * What a check found: the page is still `current`, the server didn't answer (`unanswered`, tried again), or it is
 * `over`: the check already replaced the page, so nothing watches it any more.
 * @stability unstable
 * @category models
 * @since 0.1.0
 */
export type Checked = "current" | "unanswered" | "over"

const FIRST_RETRY = Duration.seconds(1)
const LAST_RETRY = Duration.seconds(30)

// What brings a person back to the page, or the page back to the network.
const returns = (wake: () => void) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const controller = new AbortController()
      const { signal } = controller
      const blank = () => {
        document.body.hidden = true
      }

      window.addEventListener("focus", wake, { signal })
      window.addEventListener("online", wake, { signal })
      document.addEventListener("visibilitychange", () => document.hidden ? blank() : wake(), { signal })
      // Only a page kept for the back button comes back; any other is gone.
      window.addEventListener("pagehide", (event) => {
        if (event.persisted) blank()
      }, { signal })
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) wake()
      }, { signal })

      return controller
    }),
    (controller) => Effect.sync(() => controller.abort())
  )

/**
 * Runs `check` each time the person comes back to the tab or the network returns, and every `every` when given. An
 * unanswered check runs again after 1 second, then twice as long each time up to 30, or at once on the next return.
 * Ends when a check finds the page `over`.
 * @stability unstable
 * @category services
 * @since 0.1.0
 */
export const revalidate = Effect.fnUntraced(function*(
  check: Effect.Effect<Checked>,
  { every = Duration.infinity }: { readonly every?: Duration.Duration } = {}
) {
  const wakes = yield* Queue.sliding<void>(1)
  yield* returns(() => Queue.offerUnsafe(wakes, undefined))

  const wokenWithin = (wait: Duration.Duration) => Effect.raceFirst(Queue.take(wakes), Effect.sleep(wait))
  let wait = every
  let backoff = FIRST_RETRY

  while (true) {
    yield* wokenWithin(wait)
    wait = every
    if (document.hidden) continue

    const checked = yield* check
    // Coming back fires several events at once: the check that just ran answers them all.
    yield* Queue.clear(wakes)
    if (checked === "over") return

    if (checked === "unanswered") {
      wait = backoff
      backoff = Duration.min(Duration.times(backoff, 2), LAST_RETRY)
      continue
    }

    backoff = FIRST_RETRY
    document.body.hidden = document.hidden
  }
}, Effect.scoped)
