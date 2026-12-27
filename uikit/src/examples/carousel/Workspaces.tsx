import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { NameCard } from "@envoyos/tide-ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselControls,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport
} from "@envoyos/tide-ui/carousel"
import { ArrowRightIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { NORTHWIND, WORKSPACES } from "../../docs/samples/workspaces.ts"

const LIVE = (
  <Badge tone="glass" size="sm" dot="pulse">
    Active
  </Badge>
)

export default function Workspaces() {
  const [page, setPage] = useState(1)
  const change = useCallback((next: number) => setPage(next), [])
  const workspace = WORKSPACES[page - 1] ?? NORTHWIND
  const open = useCallback(() => toast.success(`Switched to ${workspace.name}`), [workspace.name])
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-5">
      <Carousel aria-label="Workspaces" page={page} onPageChange={change}>
        <CarouselViewport>
          <CarouselContent>
            {WORKSPACES.map((item) => (
              <CarouselItem key={item.id}>
                <NameCard
                  name={item.name}
                  color={item.color}
                  count={item.members}
                  countLabel="members"
                  status={LIVE}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </CarouselViewport>
        <CarouselControls>
          <CarouselPrevious />
          <CarouselDots count={WORKSPACES.length} />
          <CarouselNext />
        </CarouselControls>
      </Carousel>
      <Button block onClick={open}>
        Open {workspace.name}
        <ArrowRightIcon aria-hidden="true" />
      </Button>
    </div>
  )
}
