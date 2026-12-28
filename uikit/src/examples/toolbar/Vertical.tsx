import { type MouseEvent, useCallback, useState } from "react"

import { DownloadIcon, PauseIcon, PlayIcon, ShareIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"
import { Toolbar, ToolbarButton, ToolbarLink, ToolbarSeparator, ToolbarToggle } from "@envoyos/tide-ui/toolbar"

const LINK = "https://app.example.com/p/website"

export default function Vertical() {
  const [paused, setPaused] = useState(false)
  const share = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(LINK)
    } catch {
      toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
      return
    }
    toast.success("Link copied", { description: "app.example.com/p/website" })
  }, [])
  const togglePause = useCallback((pressed: boolean) => {
    setPaused(pressed)
    toast(pressed ? "Deployments paused" : "Deployments resumed")
  }, [])
  const exportCsv = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    toast.success("Exported the Website project as CSV")
  }, [])
  return (
    <Toolbar orientation="vertical" aria-label="Project actions">
      <ToolbarButton aria-label="Copy share link" onClick={share}>
        <ShareIcon aria-hidden="true" />
      </ToolbarButton>
      <ToolbarToggle
        aria-label={paused ? "Resume deployments" : "Pause deployments"}
        pressed={paused}
        onPressedChange={togglePause}
      >
        {paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
      </ToolbarToggle>
      <ToolbarSeparator />
      <ToolbarLink href="#vertical" aria-label="Export CSV" onClick={exportCsv}>
        <DownloadIcon aria-hidden="true" />
      </ToolbarLink>
    </Toolbar>
  )
}
