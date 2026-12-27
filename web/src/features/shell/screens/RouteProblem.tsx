/**
 * What a route shows when no screen answers its address or a screen fails, and the wording both error pages share.
 * @stability unstable
 * @since 0.0.1
 */
import { Button, buttonVariants } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { CompassIcon, RotateCwIcon, TriangleAlertIcon } from "@envoyos/tide-ui/icons"
import { type ErrorComponentProps, Link, useRouter } from "@tanstack/react-router"
import { lazy, Suspense, useCallback, useEffect } from "react"

import { Page } from "../../../components/layout/Page.tsx"

const NOT_FOUND = "This page doesn't exist"
const NOT_FOUND_LEAD = "The link may be old, or the address mistyped."

/**
 * Title both error pages show when a screen or the frame fails.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const FAILED = "Something went wrong"

/**
 * Lead line under `FAILED`, pointing to Try again or Home.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const FAILED_LEAD = "This screen hit a problem. Try again, or go back to Home."

// The tab says why the page is empty: the route that would have named it never matched.
const useTitle = (title: string) =>
  useEffect(() => {
    document.title = title
  }, [title])

/**
 * Builds the Try again action: it clears the error boundary through `reset` and runs the routes' loaders again. The
 * error stays out of the page; React logs it.
 * @stability unstable
 * @category hooks
 * @since 0.0.1
 */
export const useRetry = (reset: () => void) => {
  const router = useRouter()

  return useCallback(() => {
    reset()
    void router.invalidate()
  }, [reset, router])
}

/**
 * Shows an address no screen answers, or a record id that can't exist, inside the app's frame. The tab title says Not
 * found.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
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

/**
 * Shows a screen that failed to render or load inside the app's frame, so the rest of the app stays in reach. Try again
 * runs the routes' loaders again.
 * @stability unstable
 * @category screens
 * @since 0.0.1
 */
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

// The page of its own draws the signed-out layout, whose motion stays off the startup path: it loads on failure.
const StandalonePage = lazy(() =>
  import("./StandaloneError.tsx").then((module) => ({ default: module.StandaloneError }))
)

/**
 * Shows the app's frame failure on a page of its own, with the same choices. The page loads only once something fails,
 * and nothing shows until it arrives.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function StandaloneError(props: ErrorComponentProps) {
  return (
    <Suspense fallback={null}>
      <StandalonePage {...props} />
    </Suspense>
  )
}
