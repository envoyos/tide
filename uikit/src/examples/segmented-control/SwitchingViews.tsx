import { type ReactNode, useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { MorphHeight, MorphSwap } from "@envoyos/tide-ui/morph"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { ActivityIcon, LayoutDashboardIcon, UsersIcon } from "lucide-react"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const VIEWS = ["Overview", "Activity", "Members"] as const
const ORDER: Record<string, number> = { Overview: 0, Activity: 1, Members: 2 }
const VIEW_ICONS: Record<string, ReactNode> = {
  Overview: <LayoutDashboardIcon aria-hidden="true" />,
  Activity: <ActivityIcon aria-hidden="true" />,
  Members: <UsersIcon aria-hidden="true" />
}

const PANES: Record<string, ReadonlyArray<{ readonly label: string; readonly username?: string }>> = {
  Overview: [
    { label: "3 active projects" },
    { label: "12 open tasks" },
    { label: "2 invoices due this week" }
  ],
  Activity: [
    { label: "Lee Robinson merged a pull request, 2h", username: "leerob" },
    { label: "Emil Kowalski commented on Design system, 1d", username: "emilkowalski" }
  ],
  Members: TEAM.slice(0, 4).map((member) => ({ label: member.name, username: member.username }))
}

export default function SwitchingViews() {
  const [view, setView] = useState<string>("Overview")
  const [direction, setDirection] = useState(1)
  const change = useCallback(
    (next: string | null) => {
      if (!next) {
        return
      }
      setDirection((ORDER[next] ?? 0) >= (ORDER[view] ?? 0) ? 1 : -1)
      setView(next)
    },
    [view]
  )
  const rows = PANES[view] ?? []
  return (
    <div className="flex w-full max-w-96 flex-col gap-4">
      <SegmentedControl block value={view} onValueChange={change} aria-label="View">
        {VIEWS.map((item) => (
          <SegmentedControlItem key={item} value={item}>
            {VIEW_ICONS[item]}
            {item}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <MorphHeight className="rounded-lg bg-bg shadow-hairline">
        <MorphSwap id={view} direction={direction}>
          <ul className="[&>*+*]:shadow-[inset_0_1px_0_var(--color-hairline)]">
            {rows.map((row) => (
              <li key={row.label} className="flex h-12 items-center gap-3 px-4 text-[15px] font-medium">
                {row.username === undefined
                  ? null
                  : <Avatar name={row.label} src={avatar(row.username)} size="sm" />}
                {row.label}
              </li>
            ))}
          </ul>
        </MorphSwap>
      </MorphHeight>
    </div>
  )
}
