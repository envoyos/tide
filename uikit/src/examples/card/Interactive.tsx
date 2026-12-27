import type { MouseEvent } from "react"

import { CardDescription, CardHeader, CardTitle, cardVariants } from "@envoyos/tide-ui/card"
import { ChevronRightIcon, FolderIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { NORTHWIND } from "../../docs/samples/workspaces.ts"

const VARIANTS = ["elevated", "outline", "flat", "field"] as const

const openWorkspace = (event: MouseEvent<HTMLAnchorElement>) => {
  event.preventDefault()
  toast(`Opened ${NORTHWIND.name}`, { description: event.currentTarget.dataset["variant"] })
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
          aria-label={`${NORTHWIND.name}, ${variant} card`}
          className={cardVariants({ variant, interactive: true, className: "no-underline" })}
        >
          <CardHeader className="pb-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
                <CardTitle>{NORTHWIND.name}</CardTitle>
              </div>
              <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
            </div>
            <CardDescription>
              {variant}, {NORTHWIND.members.toLocaleString("en")} members
            </CardDescription>
          </CardHeader>
        </a>
      ))}
    </div>
  )
}
