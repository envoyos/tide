/**
 * The fallback page for addresses no screen answers.
 * @stability unstable
 * @since 0.0.1
 */
import { createFileRoute } from "@tanstack/react-router"

import { NotFoundScreen } from "../../features/shell/screens/RouteProblem.tsx"

/**
 * Answers any address no screen matches with the not-found screen, inside the frame, so the navigation stays.
 * @stability unstable
 * @category navigation
 * @since 0.0.1
 */
export const Route = createFileRoute("/_app/$")({
  component: NotFoundScreen
})
