/**
 * The history position the settings dialog opened at, so closing it can return there.
 * @stability unstable
 * @since 0.0.1
 */
import { createContext } from "react"

/**
 * Context holding the history index the settings dialog opened at, or null when it was opened directly. Closing goes
 * back that far, or home when it is null.
 * @stability unstable
 * @category routing
 * @since 0.0.1
 */
export const SettingsOrigin = createContext<number | null>(null)
