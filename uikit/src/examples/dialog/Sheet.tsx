import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@envoyos/tide-ui/dialog"
import { CopyIcon, LinkIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const LINK = "https://app.example.com/p/website"

async function copyLink() {
  try {
    await navigator.clipboard.writeText(LINK)
  } catch {
    toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
    return
  }
  toast.success("Link copied", { description: "Anyone with the link can view Website." })
}

export default function Sheet() {
  return (
    <Dialog presentation="sheet">
      <DialogTrigger variant="outline">
        <LinkIcon aria-hidden="true" />
        Open as a sheet
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Website</DialogTitle>
          <DialogDescription>Anyone with the link can view it.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose variant="primary" action={copyLink}>
            <CopyIcon aria-hidden="true" />
            Copy link
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
