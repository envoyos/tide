import { Button } from "@envoyos/tide-ui/button"
import { SaveIcon } from "@envoyos/tide-ui/icons"
import { Spinner } from "@envoyos/tide-ui/spinner"
import { toast } from "@envoyos/tide-ui/toast"

// A button shows a spinner on its own while the Promise its onClick returns runs.
const save = async () => {
  await new Promise<void>((resolve) => setTimeout(resolve, 1500))
  toast.success("Changes saved")
}

export default function InContext() {
  return (
    <>
      <span className="inline-flex h-11 items-center gap-2.5 rounded-full bg-info-tint px-5 font-semibold text-info-fg">
        <Spinner size={18} />
        Syncing changes
      </span>
      <span className="inline-flex h-11 items-center gap-2.5 rounded-full bg-ink pr-5 pl-4 font-semibold text-on-ink">
        <Spinner size={18} />
        Importing files, 2 of 3
      </span>
      <span className="inline-flex h-11 items-center gap-2.5 rounded-full bg-accent-solid pr-5 pl-4 font-semibold text-white">
        <Spinner size={18} />
        Deploying
      </span>
      <span className="inline-flex items-center gap-2 text-sm text-fg-muted">
        <Spinner size={14} label="Loading projects" />
        Loading
      </span>
      <Button onClick={save}>
        <SaveIcon aria-hidden="true" />
        Save changes
      </Button>
    </>
  )
}
