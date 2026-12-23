import type { MouseEvent } from "react"

import { CardDescription, CardHeader, CardTitle, cardVariants } from "@envoyos/tide-ui/card"
import { toast } from "@envoyos/tide-ui/toast"
import { ChevronRightIcon, FolderIcon } from "lucide-react"

const VARIANTS = ["elevated", "outline", "flat", "field"] as const

const openWorkspace = (event: MouseEvent<HTMLAnchorElement>) => {
  event.preventDefault()
  toast("Opened Northwind", { description: event.currentTarget.dataset["variant"] })
}

export default function Interactive() {
  return (
    <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
      {VARIANTS.map((variant) => (
        <a
          key={variant}
          href="#interactive"
          data-variant={`${variant} card`}
          onClick={openWorkspace}
          aria-label={`Northwind, ${variant} card`}
          className={cardVariants({ variant, interactive: true, className: "no-underline" })}
        >
          <CardHeader className="pb-5">
            <span className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
                <CardTitle>Northwind</CardTitle>
              </span>
              <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
            </span>
            <CardDescription>{variant}, 1,947 members</CardDescription>
          </CardHeader>
        </a>
      ))}
    </div>
  )
}
