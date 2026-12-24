/**
 * The entry address, which sends the owner Home.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute, redirect } from "@tanstack/react-router"

/**
 * Redirects `/` to Home before anything loads.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/home" })
  }
})
