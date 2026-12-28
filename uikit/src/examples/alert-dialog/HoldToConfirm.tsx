import { useCallback, useState } from "react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHoldAction,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@envoyos/tide-ui/alert-dialog"
import { Button } from "@envoyos/tide-ui/button"
import { EraserIcon, RotateCcwIcon } from "@envoyos/tide-ui/icons"
import { Meter } from "@envoyos/tide-ui/meter"
import { toast } from "@envoyos/tide-ui/toast"

const STORAGE = { used: 3.4, files: 1204 } as const

const gigabytes = (value: number) => `${value} of 5 GB`

// The AlertDialog stays mounted while Reset replaces its trigger, so "Erased" shows before it closes.
export default function HoldToConfirm() {
  const [erased, setErased] = useState(false)
  const erase = useCallback(() => {
    setErased(true)
    toast.success("Website data erased", { description: `${STORAGE.files.toLocaleString("en")} files removed.` })
  }, [])
  const refill = useCallback(() => setErased(false), [])
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-4 rounded-xl bg-bg p-4 shadow-hairline">
      <Meter value={erased ? 0 : STORAGE.used} max={5} label="Website storage" format={gigabytes} />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-fg-muted">
          {erased ? "No files" : `${STORAGE.files.toLocaleString("en")} files`}
        </span>
        <AlertDialog>
          {erased ?
            (
              <Button variant="ghost" onClick={refill}>
                <RotateCcwIcon aria-hidden="true" />
                Reset
              </Button>
            ) :
            (
              <AlertDialogTrigger>
                <EraserIcon aria-hidden="true" />
                Erase data
              </AlertDialogTrigger>
            )}
          <AlertDialogContent>
            <AlertDialogHeader icon={<EraserIcon aria-hidden="true" />}>
              <AlertDialogTitle>Erase all data in Website?</AlertDialogTitle>
              <AlertDialogDescription>
                Every file, comment and activity entry goes. Your account stays untouched.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogHoldAction
                label="Hold to erase"
                holdingLabel="Keep holding"
                doneLabel="Erased"
                onConfirm={erase}
              />
              <AlertDialogCancel variant="ghost">Cancel</AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
