import { useCallback, useState } from "react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@envoyos/tide-ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import {
  ArchiveIcon,
  CopyIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  PlusIcon,
  QrCodeIcon,
  Trash2Icon
} from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const PLUS = <PlusIcon aria-hidden="true" />
const COPY = <CopyIcon aria-hidden="true" />
const EXTERNAL = <ExternalLinkIcon aria-hidden="true" />
const QR = <QrCodeIcon aria-hidden="true" />
const ARCHIVE = <ArchiveIcon aria-hidden="true" />
const TRASH = <Trash2Icon aria-hidden="true" />

const archiveSlowly = () => new Promise<void>((resolve) => setTimeout(resolve, 1500))

export default function DarkTone() {
  const [confirming, setConfirming] = useState(false)
  const run = useCallback((value: string) => {
    if (value === "new") {
      toast.success("Created a task in Website")
    }
    if (value === "duplicate") {
      toast("Duplicated Website as Website copy")
    }
    if (value === "open") {
      toast("Opened Website in a new tab")
    }
    if (value === "delete") {
      setConfirming(true)
    }
  }, [])
  const archive = useCallback(async () => {
    await archiveSlowly()
    toast("Archived Website", { action: { label: "Undo", onAction: () => toast.success("Restored Website") } })
  }, [])
  const remove = useCallback(() => toast.success("Deleted Website"), [])
  return (
    <>
      <DropdownMenu onAction={run}>
        <DropdownMenuTrigger size="icon" variant="soft" aria-label="Project actions">
          <EllipsisIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent tone="dark" align="end">
          <DropdownMenuItem value="new" icon={PLUS} shortcut="mod+n">
            New task
          </DropdownMenuItem>
          <DropdownMenuItem value="duplicate" icon={COPY} shortcut="mod+d">
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem value="open" icon={EXTERNAL}>
            Open in a new tab
          </DropdownMenuItem>
          <DropdownMenuItem icon={QR} disabled>
            QR code (needs a published project)
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem icon={ARCHIVE} onSelect={archive}>
            Archive
          </DropdownMenuItem>
          <DropdownMenuItem value="delete" icon={TRASH} destructive>
            Delete project
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader icon={TRASH}>
            <AlertDialogTitle>Delete the Website project?</AlertDialogTitle>
            <AlertDialogDescription>Its 24 tasks and every file in it are deleted for good.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction action={remove}>Delete</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
