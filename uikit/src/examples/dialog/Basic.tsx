import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@envoyos/tide-ui/dialog"
import { Input } from "@envoyos/tide-ui/input"
import { toast } from "@envoyos/tide-ui/toast"
import { CopyIcon, Share2Icon } from "lucide-react"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const LINK = "https://app.example.com/p/website"

const LEVELS = ["Owner", "Can edit", "Can view"] as const

const ACCESS = TEAM.slice(1, 4).map((member, index) => ({ member, level: LEVELS[index] }))

async function copyLink() {
  try {
    await navigator.clipboard.writeText(LINK)
  } catch {
    toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
    return
  }
  toast.success("Link copied", { description: "Anyone with the link can view Website." })
}

export default function Basic() {
  return (
    <Dialog>
      <DialogTrigger variant="secondary">
        <Share2Icon aria-hidden="true" />
        Share
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Website</DialogTitle>
          <DialogDescription>Anyone with the link can view it.</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-5">
          <div className="flex gap-2">
            <Input readOnly value={LINK} aria-label="Project link" className="min-w-0 flex-1" />
            <Button variant="secondary" onClick={copyLink}>
              <CopyIcon aria-hidden="true" />
              Copy
            </Button>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-fg-muted">People with access</p>
            <ul>
              {ACCESS.map(({ member, level }) => (
                <li key={member.username} className="flex h-14 items-center gap-3">
                  <Avatar name={member.name} src={avatar(member.username)} size="sm" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{member.name}</span>
                    <span className="truncate text-sm text-fg-muted">{member.email}</span>
                  </div>
                  <span className="shrink-0 text-sm text-fg-muted">{level}</span>
                </li>
              ))}
            </ul>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose>Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
