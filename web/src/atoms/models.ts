/**
 * The server's models status, as Home's meter and Settings read it.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, modelsReactivityKey, settingsReactivityKey } from "../lib/api/reactivity.ts"

/**
 * The server's models now: on or off, spend against the caps, and each job's state (Home's meter, Settings → AI).
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const modelsStatusAtom = TideApiClient.query("models", "status", {
  reactivityKeys: [modelsReactivityKey, settingsReactivityKey, liveReactivityKey]
})
