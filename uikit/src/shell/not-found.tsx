import { useEffect } from "react"

import { buttonVariants } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { CompassIcon } from "@envoyos/tide-ui/icons"
import { Link } from "@tanstack/react-router"

/** An address the catalog has no page for, inside its frame, with the way back to the index. */
export function NotFound() {
  useEffect(() => {
    document.title = "Page not found, tide UI"
  }, [])

  return (
    <div className="mx-auto w-full max-w-[860px] px-4 pt-16 pb-24 sm:px-8 lg:pt-24">
      <Empty
        icon={<CompassIcon />}
        title="This page doesn't exist"
        description="The link may be old, or the page renamed."
        actions={<Link to="/" className={buttonVariants({ variant: "secondary" })}>All components</Link>}
      />
    </div>
  )
}
