import { useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { LayoutGridIcon, ListIcon } from "@envoyos/tide-ui/icons"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

import { avatar, PROJECTS, TEAM } from "../../docs/samples/team.ts"

const OWNERS = new Map(TEAM.map((member) => [member.username, member.name]))
const SHOWN = PROJECTS.slice(0, 4)

export default function WithText() {
  const [view, setView] = useState<Array<string>>(["grid"])
  const grid = view[0] === "grid"
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">Projects</span>
        <ToggleGroup variant="outline" value={view} onValueChange={setView} deselectable={false} aria-label="View">
          <ToggleGroupItem value="grid">
            <LayoutGridIcon aria-hidden="true" />
            Grid
          </ToggleGroupItem>
          <ToggleGroupItem value="list">
            <ListIcon aria-hidden="true" />
            List
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <ul className={grid ? "grid grid-cols-2 gap-2" : "overflow-hidden rounded-xl shadow-hairline"}>
        {SHOWN.map((project) => {
          const owner = OWNERS.get(project.owner) ?? project.owner
          return grid ?
            (
              <li key={project.id} className="flex flex-col gap-3 rounded-xl bg-bg-2 p-3 shadow-hairline">
                <Avatar size="sm" name={owner} src={avatar(project.owner)} />
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">{project.name}</span>
                  <span className="truncate text-[13px] text-fg-muted">{project.description}</span>
                </span>
              </li>
            ) :
            (
              <li
                key={project.id}
                className="flex h-12 items-center gap-3 px-3 text-sm [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
              >
                <Avatar size="xs" name={owner} src={avatar(project.owner)} />
                <span className="font-medium">{project.name}</span>
                <span className="ms-auto text-[13px] text-fg-subtle">{project.updated}</span>
              </li>
            )
        })}
      </ul>
    </div>
  )
}
