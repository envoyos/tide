import { useCallback, useState } from "react"

import { Avatar, AvatarGroup } from "@envoyos/tide-ui/avatar"
import { Checkbox } from "@envoyos/tide-ui/checkbox"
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
import { UsersIcon } from "@envoyos/tide-ui/icons"
import { Label } from "@envoyos/tide-ui/label"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, TEAM } from "../../docs/samples/team.ts"

export default function LongContent() {
  const [reviewers, setReviewers] = useState<ReadonlyArray<string>>(["leah_moreno", "dev_malhotra"])
  const [draft, setDraft] = useState<ReadonlyArray<string>>(reviewers)
  const sync = useCallback((open: boolean) => {
    if (open) {
      setDraft(reviewers)
    }
  }, [reviewers])
  const toggle = useCallback((username: string, checked: boolean) => {
    setDraft((list) => (checked ? [...list, username] : list.filter((item) => item !== username)))
  }, [])
  const save = useCallback(() => {
    setReviewers(draft)
    toast.success(draft.length === 1 ? "1 reviewer" : `${draft.length} reviewers`, {
      description: "They're notified when a change needs review."
    })
  }, [draft])
  const chosen = TEAM.filter((member) => reviewers.includes(member.username))
  return (
    <div className="flex flex-col items-center gap-4">
      <AvatarGroup max={5} size="sm">
        {chosen.map((member) => (
          <Avatar key={member.username} name={member.name} src={avatar(member.username)} size="sm" />
        ))}
      </AvatarGroup>
      <Dialog onOpenChange={sync}>
        <DialogTrigger variant="secondary">
          <UsersIcon aria-hidden="true" />
          Choose reviewers
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reviewers</DialogTitle>
            <DialogDescription>Pick who reviews changes to Website.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <ul className="overflow-hidden rounded-lg shadow-hairline">
              {TEAM.map((member) => (
                <li key={member.username} className="[&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]">
                  <ReviewerRow
                    username={member.username}
                    name={member.name}
                    role={member.role}
                    checked={draft.includes(member.username)}
                    onToggle={toggle}
                  />
                </li>
              ))}
            </ul>
          </DialogBody>
          <DialogFooter>
            <DialogClose>Cancel</DialogClose>
            <DialogClose variant="primary" action={save}>
              Save
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ReviewerRow({
  username,
  name,
  role,
  checked,
  onToggle
}: {
  readonly username: string
  readonly name: string
  readonly role: string
  readonly checked: boolean
  readonly onToggle: (username: string, checked: boolean) => void
}) {
  const change = useCallback((value: unknown) => onToggle(username, value === true), [onToggle, username])
  return (
    <Label className="flex h-14 w-full cursor-pointer items-center gap-3 px-4">
      <Checkbox checked={checked} onCheckedChange={change} />
      <Avatar name={name} src={avatar(username)} size="sm" />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="shrink-0 text-sm font-normal text-fg-muted">{role}</span>
    </Label>
  )
}
