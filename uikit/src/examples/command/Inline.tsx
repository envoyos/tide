import { useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@envoyos/tide-ui/command"
import { toast } from "@envoyos/tide-ui/toast"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"

export default function Inline() {
  const [assignee, setAssignee] = useState<Member | undefined>(TEAM[2])
  const choose = useCallback((value: string) => {
    const member = TEAM.find((person) => person.name === value)
    setAssignee(member)
    if (member) {
      toast.success(`Assigned to ${member.name}`)
    }
  }, [])
  return (
    <div className="flex w-full max-w-[420px] flex-col gap-3">
      <p className="flex h-6 items-center gap-2 text-sm text-fg-muted" aria-live="polite">
        {assignee ?
          (
            <>
              <Avatar name={assignee.name} src={avatar(assignee.username)} size="xs" />
              Assigned to <span className="font-medium text-fg">{assignee.name}</span>
            </>
          ) :
          "Nobody assigned"}
      </p>
      <div className="overflow-hidden rounded-2xl bg-bg shadow-card">
        <Command onAction={choose}>
          <CommandInput aria-label="Search people" placeholder="Search people" />
          <CommandEmpty>Nobody by that name.</CommandEmpty>
          <CommandList>
            {TEAM.map((person) => (
              <CommandItem key={person.username} value={person.name}>
                <Avatar name={person.name} src={avatar(person.username)} size="sm" />
                {person.name}
                <span className="ms-auto text-[13px] font-normal text-fg-subtle">{person.email}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </div>
    </div>
  )
}
