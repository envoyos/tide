import { type ReactNode, useCallback, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { ActivityIcon, LayoutDashboardIcon, UsersIcon } from "@envoyos/tide-ui/icons"
import { MorphHeight, MorphSwap } from "@envoyos/tide-ui/morph"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

import { avatar, type Member, TEAM, teamMember } from "../../docs/samples/team.ts"

const VIEWS = ["Overview", "Activity", "Members"] as const
type View = (typeof VIEWS)[number]

const isView = (value: string | null): value is View => VIEWS.some((view) => view === value)

const VIEW_ICONS: Record<View, ReactNode> = {
  Overview: <LayoutDashboardIcon aria-hidden="true" />,
  Activity: <ActivityIcon aria-hidden="true" />,
  Members: <UsersIcon aria-hidden="true" />
}

interface Row {
  readonly label: string
  readonly member?: Member
}

const LEE = teamMember("leah_moreno")
const EMIL = teamMember("elias_brandt")

const PANES: Record<View, ReadonlyArray<Row>> = {
  Overview: [
    { label: "3 active projects" },
    { label: "12 open tasks" },
    { label: "2 invoices due this week" }
  ],
  Activity: [
    { label: `${LEE.name} merged a pull request, 2h`, member: LEE },
    { label: `${EMIL.name} commented on Design system, 1d`, member: EMIL }
  ],
  Members: TEAM.slice(0, 4).map((member) => ({ label: member.name, member }))
}

export default function SwitchingViews() {
  const [view, setView] = useState<View>("Overview")
  const [direction, setDirection] = useState(1)
  const change = useCallback(
    (next: string | null) => {
      if (!isView(next)) {
        return
      }
      setDirection(VIEWS.indexOf(next) >= VIEWS.indexOf(view) ? 1 : -1)
      setView(next)
    },
    [view]
  )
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
            {PANES[view].map((row) => (
              <li key={row.label} className="flex h-12 items-center gap-3 px-4 text-[15px] font-medium">
                {row.member === undefined
                  ? null
                  : <Avatar name={row.member.name} src={avatar(row.member.username)} size="sm" />}
                {row.label}
              </li>
            ))}
          </ul>
        </MorphSwap>
      </MorphHeight>
    </div>
  )
}
