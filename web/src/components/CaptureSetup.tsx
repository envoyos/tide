import { buttonVariants } from "@envoyos/tide-ui/button"
import { Link } from "@tanstack/react-router"
import { PuzzleIcon } from "lucide-react"

/** A new browser needs the install steps. A returning one can go straight to pairing. */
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
