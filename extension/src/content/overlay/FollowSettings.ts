/**
 * Shows tide's interface inside X while the settings ask for it.
 * @stability unstable
 * @since 0.0.1
 */
import { isPrivatePage } from "@envoyos/tide-x/Pages"
import * as Effect from "effect/Effect"
import * as Fiber from "effect/Fiber"
import * as Stream from "effect/Stream"
import { SettingsStore } from "../../platform/Settings.ts"
import { mount } from "./Mount.tsx"

const reloadButton = Effect.acquireRelease(
  Effect.sync(() => {
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = "Reload X to reconnect tide"
    // A deeper blue than X's: white 14px text on #1d9bf0 reads 3.0:1, and text needs 4.5:1.
    button.style.cssText =
      "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);z-index:2147483645;background:#1679bd;color:#fff;font:600 14px system-ui;padding:10px 16px;border-radius:24px;border:0;cursor:pointer"
    button.onclick = () => location.reload()
    document.body.append(button)
    return button
  }),
  (button) => Effect.sync(() => button.remove())
)

// Offers a reload until the person goes to a private page or X drops the button.
const offerReload = Effect.gen(function*() {
  if (isPrivatePage(location.pathname)) return
  const button = yield* reloadButton
  yield* Effect.sleep("500 millis").pipe(
    Effect.repeat({ while: () => button.isConnected && !isPrivatePage(location.pathname) })
  )
}).pipe(Effect.scoped)

// Chrome takes the runtime's id away from scripts of an extension that was updated, reloaded or removed.
const extensionGone = Effect.sleep("2 seconds").pipe(Effect.repeat({ while: () => Boolean(chrome.runtime?.id) }))

/**
 * Mounts the overlay while it is on, paired and online, and again when what it shows changes. Settings that can't be
 * read leave it off. Once the extension is gone it removes the overlay and offers to reload X, since a new relay
 * cannot reclaim the document-start channel; drafts in X stay as they are.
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
    Effect.catchCause((cause) => Effect.logError("tide's interface inside X stopped.", cause)),
    Effect.forkChild
  )

  yield* extensionGone
  // Its failure to stop listening is expected here: `chrome.storage` went with the extension.
  yield* Fiber.interrupt(following)
  if (shown) yield* offerReload
})
