import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { FolderIcon } from "@envoyos/tide-ui/icons"
import { MorphHeight } from "@envoyos/tide-ui/morph"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"

import { PROJECT_STATUS } from "../../docs/samples/status.ts"
import { type Project, PROJECTS } from "../../docs/samples/team.ts"

type Filter = "all" | Project["status"]

const FILTERS: ReadonlyArray<readonly [Filter, string]> = [
  ["all", "All"],
  ["active", PROJECT_STATUS.active.label],
  ["paused", PROJECT_STATUS.paused.label],
  ["archived", PROJECT_STATUS.archived.label]
]

const isFilter = (value: string | null): value is Filter => FILTERS.some(([filter]) => filter === value)

export default function Default() {
  const [status, setStatus] = useState<Filter>("all")
  const change = useCallback((next: string | null) => setStatus(isFilter(next) ? next : "all"), [])
  const shown = status === "all" ? PROJECTS : PROJECTS.filter((project) => project.status === status)
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4">
      <SegmentedControl value={status} onValueChange={change} aria-label="Project status">
        {FILTERS.map(([value, label]) => (
          <SegmentedControlItem key={value} value={value}>
            {label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <MorphHeight className="w-full rounded-lg bg-bg shadow-hairline">
        <ul aria-live="polite" className="[&>*+*]:shadow-[inset_0_1px_0_var(--color-hairline)]">
          {shown.map((project) => (
            <li key={project.id} className="flex h-12 items-center gap-3 px-4">
              <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{project.name}</span>
              <Badge size="sm" tone={PROJECT_STATUS[project.status].tone}>
                {PROJECT_STATUS[project.status].label}
              </Badge>
            </li>
          ))}
        </ul>
      </MorphHeight>
    </div>
  )
}
