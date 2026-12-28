import { useCallback, useState } from "react"

import { buttonVariants } from "@envoyos/tide-ui/button"
import { ExternalLinkIcon, PauseIcon, PlayIcon, PlusIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"
import { TextMorph } from "torph/react"

const GHOST_ICON = buttonVariants({ variant: "ghost", size: "icon" })

const newProject = () => toast.success("Created Untitled project")
const openTab = () => toast("Opened Website in a new tab")

function PauseSync() {
  const [paused, setPaused] = useState(false)
  const toggle = useCallback(() => {
    setPaused(!paused)
    toast(paused ? "Sync resumed" : "Sync paused")
  }, [paused])
  return (
    <Tooltip closeOnPress={false}>
      <TooltipTrigger className={GHOST_ICON} aria-label={paused ? "Resume sync" : "Pause sync"} onClick={toggle}>
        {paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent>
        <TextMorph>{paused ? "Resume sync" : "Pause sync"}</TextMorph>
      </TooltipContent>
    </Tooltip>
  )
}

export default function Basic() {
  return (
    <div className="flex gap-2 rounded-xl bg-bg p-1.5 shadow-card">
      <Tooltip>
        <TooltipTrigger className={GHOST_ICON} aria-label="New project" onClick={newProject}>
          <PlusIcon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>New project</TooltipContent>
      </Tooltip>
      <PauseSync />
      <Tooltip>
        <TooltipTrigger className={GHOST_ICON} aria-label="Open in a new tab" onClick={openTab}>
          <ExternalLinkIcon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Open in a new tab</TooltipContent>
      </Tooltip>
    </div>
  )
}
