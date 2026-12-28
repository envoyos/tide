/**
 * The link that sets up the browser extension for capture.
 * @stability unstable
 * @since 0.0.1
 */
import { buttonVariants } from "@envoyos/tide-ui/button"
import { PuzzleIcon } from "@envoyos/tide-ui/icons"
import { Link } from "@tanstack/react-router"

/**
 * Shows the way into capture: Settings, Extension, which installs the extension or connects it.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CaptureSetup() {
  return (
    <Link to="/settings/extension" className={buttonVariants({ size: "sm", shape: "pill" })}>
      <PuzzleIcon aria-hidden="true" /> Connect the extension
    </Link>
  )
}
