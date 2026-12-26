/**
 * The trial's draft editor dialog.
 * @stability unstable
 * @since 0.0.1
 */
import type { Change, Draft, Workspace } from "@envoyos/tide-domain/trial/Workspace"
import { Button } from "@envoyos/tide-ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@envoyos/tide-ui/dialog"
import { Input } from "@envoyos/tide-ui/input"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { format } from "date-fns"
import { useEffect, useState } from "react"

import { browserZone } from "../../../lib/browserZone.ts"
import { confirmed } from "../model/confirmation.ts"

/**
 * Trial workspace and how to change it, shared by the trial screen and its editor.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface TrialProps {
  readonly workspace: typeof Workspace.Type
  readonly save: (change: typeof Change.Type) => void
  readonly busy: boolean
  readonly error: string
  readonly reconnecting: boolean
}

const localTime = (at: number) => format(at, "yyyy-MM-dd'T'HH:mm")

/**
 * Shows a dialog to write, schedule or delete a trial draft. It closes only once the workspace holds its own change,
 * and stays open on an error. Times are local to the browser.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function DraftEditor({ draft, account, workspace, save, busy, error, close }: TrialProps & {
  readonly draft: typeof Draft.Type
  readonly account: string
  readonly close: (change?: typeof Change.Type) => void
}) {
  const [text, setText] = useState(draft.text)
  const [time, setTime] = useState(draft.scheduledAt === null ? "" : localTime(draft.scheduledAt))
  const [removing, setRemoving] = useState(false)
  const [pending, setPending] = useState<{ readonly revision: number; readonly change: typeof Change.Type }>()

  const saved = workspace.drafts.some((item) => item.id === draft.id)

  const scheduledAt = time ? new Date(time).getTime() : null
  const invalidTime = scheduledAt !== null &&
    (scheduledAt < 0 || !Number.isFinite(scheduledAt) || localTime(scheduledAt) !== time)

  useEffect(() => {
    if (!busy && !error && pending && confirmed(workspace, pending.revision, pending.change)) close(pending.change)
  }, [busy, error, pending, workspace, close])

  const submit = () => {
    if (busy || !workspace.writable) return

    const change: typeof Change.Type = removing ?
      { action: "remove", id: draft.id } :
      { action: "save", draft: { ...draft, text: text.trim(), scheduledAt } }

    setPending({ revision: workspace.revision, change })
    save(change)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
    >
      <DialogContent morph={false} showClose={!busy}>
        <DialogHeader>
          <DialogTitle>{removing ? "Delete this draft?" : saved ? "Edit draft" : "New draft"}</DialogTitle>
          <DialogDescription>{account} in trial {workspace.id.slice(0, 8)}</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          {removing ?
            <p>This removes the draft from your trial and calendar. You can’t undo it.</p> :
            (
              <>
                <label className="grid gap-2 text-sm font-medium">
                  Draft text
                  <Textarea
                    value={text}
                    disabled={busy}
                    maxLength={4000}
                    placeholder="What’s on your mind?"
                    className="font-normal"
                    onChange={(event) => {
                      setPending(undefined)
                      setText(event.currentTarget.value)
                    }}
                  />
                </label>
                <label className="grid min-w-0 gap-2 text-sm font-medium">
                  Calendar time (optional)
                  <Input
                    type="datetime-local"
                    value={time}
                    aria-invalid={invalidTime}
                    disabled={busy}
                    onChange={(event) => {
                      setPending(undefined)
                      setTime(event.currentTarget.value)
                    }}
                  />
                </label>
                {invalidTime && <p role="alert" className="text-sm text-danger-fg">Choose a valid local time.</p>}
                <p className="text-sm text-fg-muted">
                  Times use {browserZone()}. Nothing is published from this trial.
                </p>
              </>
            )}
          {pending && error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
        </DialogBody>
        <DialogFooter>
          {saved && !removing && (
            <Button variant="danger-soft" disabled={busy} onClick={() => setRemoving(true)}>Delete</Button>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => removing ? setRemoving(false) : close()}>
            {removing ? "Back" : "Cancel"}
          </Button>
          <Button
            variant={removing ? "danger" : "primary"}
            disabled={!removing && (!text.trim() || invalidTime)}
            loading={busy}
            onClick={submit}
          >
            {removing ? "Delete draft" : "Save draft"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
