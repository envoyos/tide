import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { MorphHeight } from "@envoyos/tide-ui/morph"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { FolderIcon } from "lucide-react"

import { PROJECTS } from "../../docs/samples/team.ts"

const STATUSES = ["all", "active", "paused", "archived"] as const

const STATUS_TONE = { active: "live", paused: "paused", archived: "neutral" } as const

export default function Default() {
  const [status, setStatus] = useState<string>("all")
  const change = useCallback((next: string | null) => setStatus(next ?? "all"), [])
  const shown = status === "all" ? PROJECTS : PROJECTS.filter((project) => project.status === status)
  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4">
      <SegmentedControl value={status} onValueChange={change} aria-label="Project status">
        {STATUSES.map((item) => (
          <SegmentedControlItem key={item} value={item} className="capitalize">
            {item}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <MorphHeight className="w-full rounded-lg bg-bg shadow-hairline">
        <ul aria-live="polite" className="[&>*+*]:shadow-[inset_0_1px_0_var(--color-hairline)]">
          {shown.map((project) => (
            <li key={project.id} className="flex h-12 items-center gap-3 px-4">
              <FolderIcon aria-hidden="true" className="size-[18px] shrink-0 text-icon" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{project.name}</span>
              <Badge size="sm" tone={STATUS_TONE[project.status]} className="capitalize">
                {project.status}
              </Badge>
            </li>
          ))}
        </ul>
      </MorphHeight>
    </div>
  )
}
