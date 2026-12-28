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
import { CopyIcon, Share2Icon } from "@envoyos/tide-ui/icons"
import { Input } from "@envoyos/tide-ui/input"
import { Item } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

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
            <div className="flex flex-col">
              {ACCESS.map(({ member, level }) => (
                <Item
                  key={member.username}
                  className="px-0"
                  media={<Avatar name={member.name} src={avatar(member.username)} size="sm" />}
                  title={member.name}
                  description={member.email}
                  actions={<span className="text-sm text-fg-muted">{level}</span>}
                />
              ))}
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose>Done</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
