import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { ScrollArea } from "@envoyos/tide-ui/scroll-area"

import { avatar, type Member, TEAM } from "../../docs/samples/team.ts"

const PRESENCE: Record<Member["status"], { readonly label: string; readonly tone: "live" | "paused" | "neutral" }> = {
  online: { label: "Online", tone: "live" },
  away: { label: "Away", tone: "paused" },
  offline: { label: "Offline", tone: "neutral" }
}

export default function Vertical() {
  return (
    <ScrollArea className="h-72 w-full max-w-[340px] rounded-xl bg-bg shadow-hairline">
      <ul className="flex flex-col py-1">
        {TEAM.map((person) => (
          <li key={person.username} className="flex h-14 items-center gap-3 px-4">
            <Avatar name={person.name} src={avatar(person.username)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">{person.name}</span>
              <span className="truncate text-sm text-fg-muted">{person.role}</span>
            </span>
            <Badge tone={PRESENCE[person.status].tone} dot>
              {PRESENCE[person.status].label}
            </Badge>
          </li>
        ))}
      </ul>
    </ScrollArea>
  )
}
