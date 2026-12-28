import type { ReactNode } from "react"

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
import { Button } from "@envoyos/tide-ui/button"
import { Trash2Icon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const TRASH = <Trash2Icon aria-hidden="true" />

const LINK = "https://app.example.com/p/website"

async function share() {
  try {
    await navigator.clipboard.writeText(LINK)
  } catch {
    toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
    return
  }
  toast.success("Copied the project link")
}

function Labeled({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex min-h-12 items-center justify-center">{children}</div>
      <span className="font-mono text-[11px] text-fg-subtle">{label}</span>
    </div>
  )
}

function Confirm({
  variant,
  label,
  title,
  description,
  confirmLabel
}: {
  readonly variant: "danger" | "danger-soft"
  readonly label: string
  readonly title: string
  readonly description: string
  readonly confirmLabel: string
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger variant={variant}>{label}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader icon={TRASH}>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction>{confirmLabel}</AlertDialogAction>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default function Variants() {
  return (
    <>
      <Labeled label="primary">
        <Button>Continue</Button>
      </Labeled>
      <Labeled label="secondary">
        <Button variant="secondary">Add member</Button>
      </Labeled>
      <Labeled label="soft">
        <Button variant="soft">Edit</Button>
      </Labeled>
      <Labeled label="outline">
        <Button variant="outline" onClick={share}>Share</Button>
      </Labeled>
      <Labeled label="ghost">
        <Button variant="ghost">Cancel</Button>
      </Labeled>
      <Labeled label="accent">
        <Button variant="accent">Upgrade</Button>
      </Labeled>
      <Labeled label="danger">
        <Confirm
          variant="danger"
          label="Delete"
          title="Delete the Website project?"
          description="The project, its 24 tasks and its files are gone for good."
          confirmLabel="Delete"
        />
      </Labeled>
      <Labeled label="danger-soft">
        <Confirm
          variant="danger-soft"
          label="Clear history"
          title="Clear your history?"
          description="Recent searches and opened files are forgotten on every device."
          confirmLabel="Clear history"
        />
      </Labeled>
      <Labeled label="link">
        <Button variant="link">View changelog</Button>
      </Labeled>
    </>
  )
}
