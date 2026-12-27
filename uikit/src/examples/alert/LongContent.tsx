import { Alert } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { PlugIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const retryExport = () =>
  toast.promise(() => wait(1600), {
    loading: "Exporting 3 projects…",
    success: { title: "Export ready", description: "Design system, 3 projects, 214 files." },
    error: "Export failed again"
  })

const reload = () => toast.success("Updated to version 2.4", { description: "Your work was kept." })

const finishProfile = () => toast.success("Profile complete", { description: "You can invite teammates now." })

// Sized to the alert's line, like its own icon; a medium button would make a one-line alert taller.
const RETRY = (
  <Button size="sm" variant="outline" onClick={retryExport}>
    Retry
  </Button>
)

const RELOAD = (
  <Button size="sm" variant="outline" onClick={reload}>
    Reload
  </Button>
)

const FINISH = (
  <Button size="sm" variant="primary" onClick={finishProfile}>
    Finish setup
  </Button>
)

const PLUG = <PlugIcon aria-hidden="true" />

export default function LongContent() {
  return (
    <div className="flex w-full max-w-[280px] flex-col gap-3">
      <Alert tone="danger" title="Export failed for 3 projects in the Design system workspace" action={RETRY}>
        The session expired before the export finished. Sign in again, then retry from the exports list. Nothing was
        exported twice.
      </Alert>
      <Alert tone="info" icon={PLUG} title="A new version is available" action={RELOAD} />
      <Alert tone="warning" title="Finish your profile to invite teammates" action={FINISH} />
      <Alert tone="success" icon={false} title="Without an icon">
        For a dense list where the tint already says it.
      </Alert>
    </div>
  )
}
