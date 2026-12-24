/**
 * Turns preview mode on and off for a tab. The scenario comes from the `preview` query parameter and stays in session
 * storage until the tab leaves it.
 * @stability unstable
 * @since 0.0.1
 */
import { forgetBlobs } from "./blobs.ts"
import { type ScenarioId, scenarioOf } from "./world/cast.ts"

const KEY = "tide:preview"

/**
 * Reads the scenario this tab previews, or `null` when it talks to the real server. `?preview=off` leaves preview, and
 * a scenario other than the one kept forgets the tab's saved changes and images.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const previewScenario = (): ScenarioId | null => {
  const asked = new URLSearchParams(window.location.search).get("preview")
  if (asked === "off") {
    sessionStorage.removeItem(KEY)
    return null
  }

  const kept = sessionStorage.getItem(KEY)
  if (asked === null && kept === null) return null

  const scenario = scenarioOf(asked ?? kept!)
  // Another scenario starts fresh: the changes saved were made to the one before (or to one since removed).
  if (kept !== scenario) {
    sessionStorage.removeItem(`${KEY}:actions`)
    void forgetBlobs()
  }

  sessionStorage.setItem(KEY, scenario)
  return scenario
}

/**
 * Switches the tab to another scenario (or off, with `null`) and starts it fresh: it forgets the saved changes and
 * images, then loads the page again without the `preview` parameter.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const switchPreview = (scenario: ScenarioId | null) => {
  if (scenario === null) sessionStorage.removeItem(KEY)
  else sessionStorage.setItem(KEY, scenario)
  sessionStorage.removeItem(`${KEY}:actions`)

  return forgetBlobs().then(() => {
    const url = new URL(window.location.href)
    url.searchParams.delete("preview")
    window.location.assign(url.toString())
  })
}
