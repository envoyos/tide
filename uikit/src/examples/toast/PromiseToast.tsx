import { useCallback, useRef } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { FileTextIcon, SaveIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const fetchReport = () => wait(2000)

const buildReport = () =>
  toast.promise(fetchReport, {
    loading: "Building the report…",
    success: { title: "Report ready", description: "12 pages, ready to download." },
    error: "Report failed"
  })

export default function PromiseToast() {
  const attempts = useRef(0)
  // Every odd attempt fails, so the first save fails and its retry goes through.
  const saveSettings = useCallback(function save() {
    toast.promise(
      async () => {
        attempts.current += 1
        await wait(1500)
        if (attempts.current % 2 === 1) throw new Error("Network error")
      },
      {
        loading: "Saving settings…",
        success: "Settings saved",
        error: {
          title: "Couldn't save settings",
          description: "Check your connection and try again.",
          action: { label: "Retry", onAction: save }
        }
      }
    )
  }, [])
  return (
    <>
      <Button onClick={buildReport}>
        <FileTextIcon aria-hidden="true" />
        Build report
      </Button>
      <Button variant="outline" onClick={saveSettings}>
        <SaveIcon aria-hidden="true" />
        Save settings, fails first
      </Button>
    </>
  )
}
