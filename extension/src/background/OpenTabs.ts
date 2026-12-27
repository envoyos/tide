/**
 * Pages of X that were open before the extension was: Chrome runs its scripts only in pages that load after it, and
 * cuts off the ones an earlier load left there.
 * @stability unstable
 * @since 0.0.1
 */
import * as Effect from "effect/Effect"

/**
 * Runs the extension's scripts in every open page of X. The one in X's own page (`hook.js`) outlives a reload of the
 * extension, so only a first install adds it. A page that can't be reached keeps working as it is, and its next load
 * brings the scripts.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const joinOpenTabs = Effect.fn("OpenTabs.join")(function*(installed: "install" | "update") {
  // A browser without `chrome.scripting` (Orion may lack it) offers a reload in the page instead.
  if (chrome.scripting?.executeScript === undefined) return

  const matches = chrome.runtime.getManifest().content_scripts?.[0]?.matches ?? []
  const tabs = yield* Effect.tryPromise(() => chrome.tabs.query({ url: matches, discarded: false }))

  yield* Effect.forEach(
    tabs.flatMap(({ id }) => id === undefined ? [] : [{ tabId: id }]),
    (target) =>
      Effect.tryPromise(async () => {
        if (installed === "install") {
          await chrome.scripting.executeScript({ target, files: ["hook.js"], world: "MAIN" })
        }
        await chrome.scripting.executeScript({ target, files: ["relay.js", "overlay.js"] })
      }).pipe(Effect.ignore),
    { concurrency: 4, discard: true }
  )
}, (joining) => Effect.ignore(joining))
