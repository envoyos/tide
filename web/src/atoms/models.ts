import { TideApiClient } from "../lib/api/client.ts"
import { liveReactivityKey, modelsReactivityKey, settingsReactivityKey } from "../lib/api/reactivity.ts"

/** The server's models now: on or off, spend against the caps, and each job's state (Home's meter, Settings → AI). */
export const modelsStatusAtom = TideApiClient.query("models", "status", {
  reactivityKeys: [modelsReactivityKey, settingsReactivityKey, liveReactivityKey]
})
