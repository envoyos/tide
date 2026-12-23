import { useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Pagination } from "@envoyos/tide-ui/pagination"
import { TextMorph } from "torph/react"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const PAGE_SIZE = 4
const PAGES = Math.ceil(TEAM.length / PAGE_SIZE)

const STATUS_TONE = { online: "live", away: "paused", offline: "neutral" } as const

export default function Controlled() {
  const [page, setPage] = useState(1)
  const members = TEAM.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4">
      <ul className="w-full overflow-hidden rounded-xl bg-bg shadow-card">
        {members.map((member) => (
          <li
            key={member.username}
            className="flex h-14 items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
          >
            <Avatar name={member.name} src={avatar(member.username)} size="sm" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{member.name}</span>
              <span className="truncate text-[13px] text-fg-muted">{member.role}</span>
            </span>
            <Badge size="sm" tone={STATUS_TONE[member.status]} className="ms-auto capitalize">
              {member.status}
            </Badge>
          </li>
        ))}
      </ul>
      <Pagination page={page} onPageChange={setPage} pageCount={PAGES} />
      <p className="text-sm text-fg-muted">
        <TextMorph>
          {`Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, TEAM.length)} of ${TEAM.length} members`}
        </TextMorph>
      </p>
    </div>
  )
}
