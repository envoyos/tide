/**
 * The error page shown when the app's frame itself fails. It loads only once something fails.
 * @stability unstable
 * @since 0.0.1
 */
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { type ErrorComponentProps, Link } from "@tanstack/react-router"

import { Standalone } from "../../../components/layout/Standalone.tsx"
import { FAILED, FAILED_LEAD, useRetry } from "./RouteProblem.tsx"

/**
 * Shows the app's frame failure on a page of its own, with the same choices as inside it: try again, or go to Home.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function StandaloneError({ reset }: ErrorComponentProps) {
  const retry = useRetry(reset)

  return (
    <Standalone title={FAILED} lead={FAILED_LEAD}>
      <Button size="lg" shape="pill" block onClick={retry}>Try again</Button>
      <Link to="/home" className={buttonVariants({ size: "lg", shape: "pill", variant: "secondary", block: true })}>
        Go to Home
      </Link>
    </Standalone>
  )
}
