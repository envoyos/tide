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
import { toast } from "@envoyos/tide-ui/toast"
import { ArrowRightIcon } from "lucide-react"

const LIVE = (
  <Badge tone="glass" size="sm" dot="pulse">
    Active
  </Badge>
)

const WORKSPACES = [
  { id: "northwind", name: "Northwind", color: "#7c3aed", members: 1947 },
  { id: "acme", name: "Acme Inc.", color: "#0b5db3", members: 4812 },
  { id: "fabrikam", name: "Fabrikam", color: "#0b7a52", members: 312 }
] as const

export default function Workspaces() {
  const [page, setPage] = useState(1)
  const change = useCallback((next: number) => setPage(next), [])
  const workspace = WORKSPACES[page - 1] ?? WORKSPACES[0]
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
