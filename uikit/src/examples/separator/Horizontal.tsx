import { Avatar } from "@envoyos/tide-ui/avatar"
import { Separator } from "@envoyos/tide-ui/separator"
import { CircleCheckIcon } from "lucide-react"

import { avatar, teamMember } from "../../docs/samples/team.ts"

const GUILLERMO = teamMember("rauchg")

export default function Horizontal() {
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-4 rounded-xl bg-bg p-5 shadow-card dark:bg-bg-2">
      <div className="flex items-center gap-3">
        <Avatar name={GUILLERMO.name} src={avatar(GUILLERMO.username)} />
        <span className="flex flex-col">
          <span className="font-semibold">{GUILLERMO.name}</span>
          <span className="text-sm text-fg-muted">{GUILLERMO.role}</span>
        </span>
      </div>
      <Separator />
      <span className="flex items-center gap-2 text-fg-muted">
        <CircleCheckIcon aria-hidden="true" className="size-4 text-icon" />
        24 tasks completed today
      </span>
    </div>
  )
}
