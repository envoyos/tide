import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableValue } from "@envoyos/tide-ui/table"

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

function MembersTable() {
  return (
    <Table layout="stack">
      <TableHeader>
        <TableRow>
          <TableHead>Member</TableHead>
          <TableHead>Status</TableHead>
          <TableHead numeric>Projects</TableHead>
          <TableHead numeric>Last active</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {MEMBER_ROWS.slice(0, 4).map((member) => (
          <TableRow key={member.username}>
            <TableCell>
              <MemberCell member={member} />
            </TableCell>
            <TableCell label="Status">
              <PresenceBadge member={member} />
            </TableCell>
            <TableCell numeric label="Projects">
              <TableValue detail={tasksDetail(member)}>{member.projects}</TableValue>
            </TableCell>
            <TableCell numeric label="Last active" className="text-fg-muted">
              {activeLabel(member.lastActiveDays)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function Stacked() {
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="w-full">
        <MembersTable />
      </div>
      <div className="w-full max-w-[360px]">
        <MembersTable />
      </div>
    </div>
  )
}
