import { Button } from "@envoyos/tide-ui/button"
import { toast } from "@envoyos/tide-ui/toast"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const showDefault = () => toast("Link copied")
const showSuccess = () => toast.success("Invite sent", { description: "To leah@example.com for the Website project" })
const showInfo = () => toast.info("Sync catches up in a minute")
const showWarning = () => toast.warning("Storage is almost full")
const showError = () => toast.error("Couldn't export the report", { description: "The server timed out. Try again." })

const syncNow = () =>
  toast.promise(() => wait(1500), {
    loading: "Syncing 3 projects…",
    success: "Everything is up to date",
    error: "Sync failed"
  })

const showLong = () =>
  toast.info("Sync is catching up on Website, Mobile app and Analytics", {
    description: "The last sync was interrupted, so the next update may arrive a few minutes later than usual today.",
    action: { label: "Sync all projects", onAction: syncNow }
  })

export default function Types() {
  return (
    <>
      <Button variant="secondary" onClick={showDefault}>
        Default
      </Button>
      <Button variant="secondary" onClick={showSuccess}>
        Success
      </Button>
      <Button variant="secondary" onClick={showInfo}>
        Info
      </Button>
      <Button variant="secondary" onClick={showWarning}>
        Warning
      </Button>
      <Button variant="secondary" onClick={showError}>
        Error
      </Button>
      <Button variant="secondary" onClick={showLong}>
        Long text
      </Button>
    </>
  )
}
