/**
 * The Settings index: the frame with no section open.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

/**
 * Matches `/settings` itself, which shows the frame with no section open.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/settings/")({})
