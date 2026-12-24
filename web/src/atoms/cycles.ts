/**
 * The agent's cycles, as Home and Settings read them.
 * @stability unstable
 * @since 0.0.1
 */
import { TideApiClient } from "../lib/api/client.ts"
import { cyclesReactivityKey, liveReactivityKey } from "../lib/api/reactivity.ts"

/**
 * The agent's last 20 cycles, newest first: Home's header reads the newest, Settings lists them all.
 * @stability unstable
 * @category queries
 * @since 0.0.1
 */
export const cyclesAtom = TideApiClient.query("cycles", "list", {
  query: {},
  reactivityKeys: [cyclesReactivityKey, liveReactivityKey]
})
