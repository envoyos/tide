import { TideApiClient } from "../lib/api/client.ts"
import { cyclesReactivityKey, liveReactivityKey } from "../lib/api/reactivity.ts"

/** The agent's last 20 cycles, newest first: Home's header reads the newest, Settings lists them all. */
export const cyclesAtom = TideApiClient.query("cycles", "list", {
  query: {},
  reactivityKeys: [cyclesReactivityKey, liveReactivityKey]
})
