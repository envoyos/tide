import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@envoyos/tide-ui/hover-card"
import { FolderIcon } from "@envoyos/tide-ui/icons"

import { avatar, TEAM, teamMember } from "../../docs/samples/team.ts"

const CONTRIBUTORS = TEAM.slice(0, 5)

const REVIEWER = teamMember("marta_albescu")

export default function WithArrow() {
  return (
    <div className="max-w-[420px] text-center text-[17px] leading-[26px] text-fg-muted">
      Tokens moved to the{" "}
      <HoverCard>
        <HoverCardTrigger href="#design-system">Design system</HoverCardTrigger>
        <HoverCardContent side="top" arrow className="w-[300px]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <FolderIcon aria-hidden="true" className="size-4 text-icon" />
              <span className="font-semibold">Design system</span>
              <Badge size="sm" tone="live" className="ms-auto">
                Active
              </Badge>
            </div>
            <p className="text-sm text-fg-muted">Tokens and components shared by every product.</p>
            <div className="flex items-center justify-between">
              <span className="flex -space-x-1.5">
                {CONTRIBUTORS.map((member) => (
                  <Avatar
                    key={member.username}
                    size="xs"
                    name={member.name}
                    src={avatar(member.username)}
                    className="ring-2 ring-popover"
                  />
                ))}
              </span>
              <span className="text-[13px] text-fg-subtle">8 members, updated 3d ago</span>
            </div>
          </div>
        </HoverCardContent>
      </HoverCard>{" "}
      project, reviewed by{" "}
      <HoverCard>
        <HoverCardTrigger href={`#${REVIEWER.username}`}>@{REVIEWER.username}</HoverCardTrigger>
        <HoverCardContent side="top" arrow className="w-[260px]">
          <div className="flex items-center gap-3">
            <Avatar name={REVIEWER.name} src={avatar(REVIEWER.username)} />
            <div className="min-w-0">
              <p className="font-semibold">{REVIEWER.name}</p>
              <p className="text-sm text-fg-muted">{REVIEWER.role}, 9 tasks closed this week</p>
            </div>
          </div>
        </HoverCardContent>
      </HoverCard>.
    </div>
  )
}
