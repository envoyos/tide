import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { type ErrorComponentProps, Link } from "@tanstack/react-router"

import { Standalone } from "../../../components/layout/Standalone.tsx"
import { FAILED, FAILED_LEAD, useRetry } from "./RouteProblem.tsx"

/** The app's frame itself failed: the same choices as inside it, on a page of its own. */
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
