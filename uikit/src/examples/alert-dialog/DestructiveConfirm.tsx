import { useCallback, useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@envoyos/tide-ui/alert-dialog"
import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { FolderIcon, PauseIcon, PlayIcon, RotateCcwIcon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

// Each AlertDialog wraps the state it changes, so it stays mounted while its trigger is swapped out. It then closes
// with its animation and returns focus to the control that took the trigger's place.
export default function DestructiveConfirm() {
  const [trashed, setTrashed] = useState(false)
  const [paused, setPaused] = useState(false)
  const restore = useCallback(() => setTrashed(false), [])
  const trash = useCallback(() => {
    setTrashed(true)
    toast("Billing moved to trash", { action: { label: "Undo", onAction: restore } })
  }, [restore])
  const pause = useCallback(() => {
    setPaused(true)
    toast.info("Billing paused", { description: "Invoices keep going out." })
  }, [])
  const resume = useCallback(() => {
    setPaused(false)
    toast.success("Billing resumed")
  }, [])

  return (
    <AlertDialog>
      {trashed ?
        (
          <div className="flex w-full max-w-[440px] items-center justify-between gap-3 rounded-xl bg-bg-2 px-4 py-3 text-fg-muted shadow-hairline">
            Billing is in the trash.
            <Button variant="ghost" onClick={restore}>
              <RotateCcwIcon aria-hidden="true" />
              Restore
            </Button>
          </div>
        ) :
        (
          <div className="flex w-full max-w-[440px] flex-wrap items-center gap-3 rounded-xl bg-bg p-4 shadow-hairline">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-field text-icon-strong">
              <FolderIcon aria-hidden="true" className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium">Billing</span>
              <span className="text-sm text-fg-muted">Invoices and payouts, 6 members</span>
            </div>
            <Badge tone={paused ? "paused" : "live"} dot>
              {paused ? "Paused" : "Live"}
            </Badge>
            <div className="flex w-full justify-end gap-2">
              <AlertDialog>
                {paused ?
                  (
                    <Button variant="secondary" onClick={resume}>
                      <PlayIcon aria-hidden="true" />
                      Resume
                    </Button>
                  ) :
                  (
                    <AlertDialogTrigger variant="secondary">
                      <PauseIcon aria-hidden="true" />
                      Pause
                    </AlertDialogTrigger>
                  )}
                <AlertDialogContent>
                  <AlertDialogHeader tone="warning" icon={<PauseIcon aria-hidden="true" />}>
                    <AlertDialogTitle>Pause the Billing project?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Invoices keep going out. You can resume any time.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogAction variant="primary" action={pause}>Pause</AlertDialogAction>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <AlertDialogTrigger>
                <Trash2Icon aria-hidden="true" />
                Move to trash
              </AlertDialogTrigger>
            </div>
          </div>
        )}
      <AlertDialogContent>
        <AlertDialogHeader icon={<Trash2Icon aria-hidden="true" />}>
          <AlertDialogTitle>Move Billing to the trash?</AlertDialogTitle>
          <AlertDialogDescription>
            Its 48 tasks go with it. You can restore it for 30 days.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction action={trash}>Move to trash</AlertDialogAction>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
