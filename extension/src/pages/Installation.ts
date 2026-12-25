/**
 * A paired Tide installation serves both the extension API and the browser UI.
 * @stability unstable
 * @since 0.0.1
 */
import { serverOrigin } from "../platform/Settings.ts"

/** @internal */
export function installation(server: string | null) {
  const origin = server && serverOrigin(server)

  if (!origin) return undefined

  return { name: new URL(origin).hostname, app: "Tide", origin }
}
