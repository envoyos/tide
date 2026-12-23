import { buttonVariants } from "@envoyos/tide-ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"

const SIDES = ["top", "right", "bottom", "left"] as const

export default function Sides() {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {SIDES.map((side) => (
        <Tooltip key={side}>
          <TooltipTrigger className={buttonVariants({ variant: "outline" })}>{side}</TooltipTrigger>
          <TooltipContent side={side} arrow>
            Opens on {side}
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
