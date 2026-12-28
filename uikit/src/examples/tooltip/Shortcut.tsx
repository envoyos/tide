import { buttonVariants } from "@envoyos/tide-ui/button"
import { SearchIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"

const search = () => toast("Opened search")

export default function Shortcut() {
  return (
    <Tooltip shortcut="mod+k">
      <TooltipTrigger
        className={buttonVariants({ variant: "soft", size: "icon" })}
        aria-label="Search"
        onClick={search}
      >
        <SearchIcon aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent showShortcut>Search</TooltipContent>
    </Tooltip>
  )
}
