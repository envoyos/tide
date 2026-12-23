import { createFileRoute } from "@tanstack/react-router"
import { NotFoundScreen } from "../../features/shell/screens/RouteProblem.tsx"

// Any address no screen answers lands here, under the frame, so the not-found screen keeps the navigation.
export const Route = createFileRoute("/_app/$")({
  component: NotFoundScreen
})
