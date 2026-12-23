import { useCallback, useMemo, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Checkbox } from "@envoyos/tide-ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import {
  type SortDirection,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableValue
} from "@envoyos/tide-ui/table"
import { toast } from "@envoyos/tide-ui/toast"
import { CopyIcon, EllipsisIcon, MailIcon, UserMinusIcon } from "lucide-react"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"

interface Row extends Member {
  readonly projects: number
  readonly tasks: number
  readonly lastActiveDays: number
}

const WORKLOAD = [
  { projects: 6, tasks: 41, lastActiveDays: 0 },
  { projects: 4, tasks: 18, lastActiveDays: 0 },
  { projects: 3, tasks: 7, lastActiveDays: 2 },
  { projects: 8, tasks: 63, lastActiveDays: 1 },
  { projects: 2, tasks: 1, lastActiveDays: 9 },
  { projects: 5, tasks: 22, lastActiveDays: 3 }
] as const

// Pair each workload with the team member in the same place, and drop any without one.
const MEMBER_ROWS: ReadonlyArray<Row> = WORKLOAD.flatMap((workload, index) => {
  const member = TEAM[index]
  return member === undefined ? [] : [{ ...member, ...workload }]
})

type Key = "name" | "projects" | "active"

const COMPARE: Record<Key, (a: Row, b: Row) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  projects: (a, b) => a.projects - b.projects,
  active: (a, b) => a.lastActiveDays - b.lastActiveDays
}

const PRESENCE: Record<Member["status"], { readonly label: string; readonly tone: "live" | "paused" | "neutral" }> = {
  online: { label: "Online", tone: "live" },
  away: { label: "Away", tone: "paused" },
  offline: { label: "Offline", tone: "neutral" }
}

const tasksDetail = (member: Row) => `${member.tasks} open ${member.tasks === 1 ? "task" : "tasks"}`

const activeLabel = (days: number) => (days === 0 ? "Today" : `${days}d ago`)

function MemberCell({ member }: { readonly member: Row }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={member.name} src={avatar(member.username)} size="sm" />
      <TableValue detail={member.email}>{member.name}</TableValue>
    </span>
  )
}

function PresenceBadge({ member }: { readonly member: Row }) {
  const presence = PRESENCE[member.status]
  return (
    <Badge tone={presence.tone} size="sm">
      {presence.label}
    </Badge>
  )
}

function SelectBox({
  member,
  checked,
  onToggle
}: {
  readonly member: Row
  readonly checked: boolean
  readonly onToggle: (username: string, checked: boolean) => void
}) {
  const change = useCallback((next: boolean | string) => onToggle(member.username, next === true), [
    onToggle,
    member.username
  ])
  return <Checkbox aria-label={`Select ${member.name}`} checked={checked} onCheckedChange={change} />
}

const COPY_ICON = <CopyIcon aria-hidden="true" />
const MAIL_ICON = <MailIcon aria-hidden="true" />
const REMOVE_ICON = <UserMinusIcon aria-hidden="true" />

function RowActions({
  member,
  onRemove
}: {
  readonly member: Row
  readonly onRemove: (username: string) => void
}) {
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(member.email)
    } catch {
      toast.error("Couldn't copy", { description: "Select the email and copy it by hand." })
      return
    }
    toast.success("Email copied", { description: member.email })
  }, [member.email])
  const message = useCallback(() => toast(`Message to ${member.name} started`), [member.name])
  const remove = useCallback(() => {
    onRemove(member.username)
    toast(`Removed ${member.name} from the workspace`)
  }, [member.name, member.username, onRemove])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="ghost" size="icon" aria-label={`Actions for ${member.name}`}>
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem icon={MAIL_ICON} onSelect={message}>
          Send a message
        </DropdownMenuItem>
        <DropdownMenuItem icon={COPY_ICON} onSelect={copy}>
          Copy email
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={REMOVE_ICON} destructive onSelect={remove}>
          Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function DataTable() {
  const [sort, setSort] = useState<{ key: Key; dir: SortDirection }>({
    key: "projects",
    dir: "descending"
  })
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(["leerob"]))
  const [members, setMembers] = useState<ReadonlyArray<Row>>(MEMBER_ROWS)
  const rows = useMemo(() => {
    const sign = sort.dir === "descending" ? -1 : 1
    return members.toSorted((a, b) => COMPARE[sort.key](a, b) * sign)
  }, [members, sort])
  const remove = useCallback((username: string) => {
    setMembers((current) => current.filter((member) => member.username !== username))
    setSelected((current) => {
      const next = new Set(current)
      next.delete(username)
      return next
    })
  }, [])
  const allSelected = members.length > 0 && selected.size === members.length
  const toggleAll = useCallback(
    (next: boolean | string) =>
      setSelected(next === true ? new Set(members.map((member) => member.username)) : new Set()),
    [members]
  )
  const toggleSort = useCallback(
    (key: Key) =>
      setSort((current) => ({
        key,
        dir: current.key === key && current.dir === "descending" ? "ascending" : "descending"
      })),
    []
  )
  const byName = useCallback(() => toggleSort("name"), [toggleSort])
  const byProjects = useCallback(() => toggleSort("projects"), [toggleSort])
  const byActive = useCallback(() => toggleSort("active"), [toggleSort])
  const toggleRow = useCallback(
    (username: string, checked: boolean) =>
      setSelected((current) => {
        const next = new Set(current)
        if (checked) {
          next.add(username)
        } else {
          next.delete(username)
        }
        return next
      }),
    []
  )
  const direction = (key: Key): SortDirection => (sort.key === key ? sort.dir : "none")
  return (
    <Table className="min-w-[640px]" containerClassName="max-h-[320px]">
      <TableCaption>{selected.size} of {members.length} selected, scroll the card to see the header stick</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-12 pr-0">
            <Checkbox
              aria-label="Select all members"
              checked={allSelected ? true : selected.size > 0 ? "indeterminate" : false}
              onCheckedChange={toggleAll}
            />
          </TableHead>
          <TableHead sort={direction("name")} onSort={byName}>
            Member
          </TableHead>
          <TableHead>Status</TableHead>
          <TableHead numeric sort={direction("projects")} onSort={byProjects}>
            Projects
          </TableHead>
          <TableHead numeric sort={direction("active")} onSort={byActive}>
            Last active
          </TableHead>
          <TableHead className="w-14">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((member) => {
          const isSelected = selected.has(member.username)
          return (
            <TableRow key={member.username} data-selected={isSelected ? "" : undefined}>
              <TableCell className="w-12 pr-0">
                <SelectBox member={member} checked={isSelected} onToggle={toggleRow} />
              </TableCell>
              <TableCell>
                <MemberCell member={member} />
              </TableCell>
              <TableCell>
                <PresenceBadge member={member} />
              </TableCell>
              <TableCell numeric>
                <TableValue detail={tasksDetail(member)}>{member.projects}</TableValue>
              </TableCell>
              <TableCell numeric className="text-fg-muted">
                {activeLabel(member.lastActiveDays)}
              </TableCell>
              <TableCell className="w-14 pl-0">
                <RowActions member={member} onRemove={remove} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
