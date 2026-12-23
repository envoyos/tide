import { buttonVariants } from "@envoyos/tide-ui/button"
import { toast } from "@envoyos/tide-ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"
import { SearchIcon } from "lucide-react"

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
