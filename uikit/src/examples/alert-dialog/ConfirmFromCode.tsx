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
  createConfirm
} from "@envoyos/tide-ui/alert-dialog"
import { Avatar } from "@envoyos/tide-ui/avatar"
import { Button } from "@envoyos/tide-ui/button"
import { Trash2Icon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"

const ask = createConfirm<{ readonly name: string }>()

const MEMBERS = TEAM.slice(2, 5)

export default function ConfirmFromCode() {
  const [members, setMembers] = useState<ReadonlyArray<Member>>(MEMBERS)
  const reset = useCallback(() => setMembers(MEMBERS), [])
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-3">
      <ItemGroup>
        {members.map((member) => <MemberRow key={member.username} member={member} onRemoved={setMembers} />)}
        {members.length === 0 ?
          (
            <div className="flex h-14 items-center justify-center text-[15px] text-fg-muted">
              No members
            </div>
          ) :
          null}
      </ItemGroup>
      {members.length < MEMBERS.length ?
        (
          <Button variant="ghost" className="self-center" onClick={reset}>
            Reset
          </Button>
        ) :
        null}
      <AlertDialog controller={ask.controller}>
        <AlertDialogContent>
          <AlertDialogHeader icon={<Trash2Icon aria-hidden="true" />}>
            <AlertDialogTitle>Remove this member?</AlertDialogTitle>
            <AlertDialogDescription>
              They lose access to every project, and their open tasks become unassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Remove</AlertDialogAction>
            <AlertDialogCancel>Keep</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function MemberRow({
  member,
  onRemoved
}: {
  readonly member: Member
  readonly onRemoved: (update: (members: ReadonlyArray<Member>) => ReadonlyArray<Member>) => void
}) {
  const remove = useCallback(async () => {
    if (!(await ask({ name: member.name }))) {
      return
    }
    onRemoved((list) => list.filter((item) => item.username !== member.username))
    toast(`${member.name} removed`, {
      action: {
        label: "Undo",
        onAction: () =>
          onRemoved((list) => list.some((item) => item.username === member.username) ? list : [...list, member])
      }
    })
  }, [member, onRemoved])
  return (
    <Item
      media={<Avatar name={member.name} src={avatar(member.username)} size="sm" />}
      title={member.name}
      description={member.role}
      actions={
        <Button
          variant="ghost"
          size="icon"
          className="text-icon hover:text-danger"
          aria-label={`Remove ${member.name}`}
          onClick={remove}
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      }
    />
  )
}
