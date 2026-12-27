/**
 * Shows tide's interface inside X while the settings ask for it.
 * @stability unstable
 * @since 0.0.1
 */
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Option from "effect/Option"
import * as Stream from "effect/Stream"
import { SettingsStore } from "../../platform/Settings.ts"
import { TAKEOVER } from "../page/Channel.ts"
import { offerReload } from "../ReloadHint.ts"
import { mount } from "./Mount.tsx"

/** How long a reloaded extension has to run its scripts in this page. */
const TAKEOVER_WAIT = "5 seconds"

// Chrome takes the runtime's id away from scripts of an extension that was updated, reloaded or removed. The event says
// the extension's new scripts already run here.
const replaced = Effect.callback<true>((resume) => {
  const told = () => {
    if (chrome.runtime?.id) return
    resume(Effect.succeed(true))
  }
  document.addEventListener(TAKEOVER, told)
  return Effect.sync(() => document.removeEventListener(TAKEOVER, told))
})
const extensionGone = Effect.sleep("2 seconds").pipe(
  Effect.repeat({ while: () => Boolean(chrome.runtime?.id) }),
  Effect.as(false)
)

/**
 * Mounts the overlay while it is on, paired and online, and again when what it shows changes. Settings that can't be
 * read leave it off. Once the extension is gone it removes the overlay. When it was reloaded, its new scripts take over
 * in this page; when they haven't within {@link TAKEOVER_WAIT}, it offers to reload X.
 * @stability unstable
 * @category entry points
 * @since 0.0.1
 */
export const followSettings = Effect.gen(function*() {
  const store = yield* SettingsStore
  let shown = false

  const following = yield* store.stream.pipe(
    Stream.map((settings) => settings.offline || !settings.overlay.on || !settings.paired ? null : settings.overlay),
    Stream.changes,
    Stream.tap((overlay) =>
      Effect.sync(() => {
        shown = overlay !== null
      })
    ),
    Stream.switchMap((overlay) =>
      overlay === null
        ? Stream.empty
        : Stream.fromEffect(Effect.scoped(Effect.andThen(mount(overlay), Effect.never)))
    ),
    Stream.runDrain,
    Effect.catchCause((cause) =>
      // Settings that can't be read are said in the popup.
      Cause.hasDies(cause) && chrome.runtime?.id ?
        Effect.logError("tide's interface inside X stopped", cause) :
        Effect.void
    ),
    Effect.forkChild
  )

  const alreadyReplaced = yield* Effect.race(replaced, extensionGone)
  // Its failure to stop listening is expected here: `chrome.storage` went with the extension.
  yield* Fiber.interrupt(following)
  if (alreadyReplaced || !shown) return

  const taken = yield* Effect.timeoutOption(replaced, TAKEOVER_WAIT)
  if (Option.isNone(taken)) offerReload()
})
