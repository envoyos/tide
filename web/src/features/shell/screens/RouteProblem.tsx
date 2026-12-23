import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router"
import { CompassIcon, RotateCwIcon, TriangleAlertIcon } from "lucide-react"
import { useCallback, useEffect } from "react"
import { Page } from "../../../components/layout/Page.tsx"
import { Standalone } from "../../../components/layout/Standalone.tsx"

const NOT_FOUND = "This page doesn't exist"
const NOT_FOUND_LEAD = "The link may be old, or the address mistyped."
const FAILED = "Something went wrong"
const FAILED_LEAD = "This screen hit a problem. Try again, or go back to Home."

// The tab says why the page is empty: the route that would have named it never matched.
const useTitle = (title: string) =>
  useEffect(() => {
    document.title = title
  }, [title])

// Try again clears the boundary and runs the routes' loaders again. The error stays out of the page: React logs it.
const useRetry = (reset: () => void) => {
  const router = useRouter()
  return useCallback(() => {
    reset()
    void router.invalidate()
  }, [reset, router])
}

/** An address no screen answers, or a record id that can't exist, inside the app's frame. */
export function NotFoundScreen() {
  useTitle("Not found")
  return (
    <Page title="Not found">
      <Empty
        icon={<CompassIcon />}
        title={NOT_FOUND}
        description={NOT_FOUND_LEAD}
        actions={<Link to="/home" className={buttonVariants({ variant: "secondary" })}>Go to Home</Link>}
      />
    </Page>
  )
}

/** A screen that failed to render or load, inside the app's frame, so the rest of the app stays in reach. */
export function ErrorScreen({ reset }: ErrorComponentProps) {
  const retry = useRetry(reset)
  return (
    <Page title="Error">
      <Empty
        icon={<TriangleAlertIcon />}
        title={FAILED}
        description={FAILED_LEAD}
        actions={
          <>
            <Button onClick={retry}>
              <RotateCwIcon aria-hidden="true" />
              Try again
            </Button>
            <Link to="/home" className={buttonVariants({ variant: "secondary" })}>Go to Home</Link>
          </>
        }
      />
    </Page>
  )
}

/** The app's frame itself failed: the same choices, on a page of its own. */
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
