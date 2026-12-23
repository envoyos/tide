import { Button } from "@envoyos/tide-ui/button"
import { toast } from "@envoyos/tide-ui/toast"
import { FileTextIcon, SaveIcon } from "lucide-react"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

let attempt = 0

const buildReport = () =>
  toast.promise(() => wait(2000), {
    loading: "Building the report…",
    success: { title: "Report ready", description: "12 pages, ready to download." },
    error: "Report failed"
  })

const flakySave = async () => {
  attempt += 1
  await wait(1500)
  if (attempt % 2 === 1) {
    throw new Error("Network error")
  }
}

const saveSettings = () =>
  toast.promise(flakySave, {
    loading: "Saving settings…",
    success: "Settings saved",
    error: {
      title: "Couldn't save settings",
      description: "Check your connection and try again.",
      action: { label: "Retry", onAction: saveSettings }
    }
  })

export default function PromiseToast() {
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
