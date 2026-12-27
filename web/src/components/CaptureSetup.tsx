/**
 * Links that set up the browser extension for capture.
 * @stability unstable
 * @since 0.0.1
 */
import { buttonVariants } from "@envoyos/tide-ui/button"
import { PuzzleIcon } from "@envoyos/tide-ui/icons"
import { Link } from "@tanstack/react-router"

/**
 * Shows the two ways into capture: a new browser needs the install steps, and a returning one can go straight to
 * pairing.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CaptureSetup() {
  return (
    <>
      <Link to="/settings/extension" className={buttonVariants({ size: "sm", shape: "pill" })}>
        <PuzzleIcon aria-hidden="true" /> Set up extension
      </Link>
      <Link to="/settings/devices" className={buttonVariants({ size: "sm", shape: "pill", variant: "outline" })}>
        Pair the extension
      </Link>
    </>
  )
}
