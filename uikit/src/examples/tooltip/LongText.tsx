import { buttonVariants } from "@envoyos/tide-ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"

export default function LongText() {
  return (
    <Tooltip>
      <TooltipTrigger className={buttonVariants({ variant: "secondary" })}>Why archived?</TooltipTrigger>
      <TooltipContent arrow>
        Projects archive after 90 days without activity. Restore one any time from settings.
      </TooltipContent>
    </Tooltip>
  )
}
