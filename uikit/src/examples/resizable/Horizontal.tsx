import { useCallback, useState } from "react"

import { Avatar, AvatarGroup } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { Resizable, ResizableHandle, ResizablePanel } from "@envoyos/tide-ui/resizable"
import { FolderIcon } from "lucide-react"

import { avatar, type Project, PROJECTS, TEAM } from "../../docs/samples/team.ts"

const LISTED = PROJECTS.slice(0, 5)

const STATUS_TONE = { active: "live", paused: "paused", archived: "neutral" } as const

function ProjectButton({
  project,
  selected,
  onSelect
}: {
  readonly project: Project
  readonly selected: boolean
  readonly onSelect: (id: string) => void
}) {
  const select = useCallback(() => onSelect(project.id), [onSelect, project.id])
  return (
    <button
      type="button"
      onClick={select}
      aria-pressed={selected}
      className="flex h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-start text-[15px] text-fg-muted transition-colors hover:bg-hover hover:text-fg focus-ring aria-pressed:bg-pressed aria-pressed:font-medium aria-pressed:text-fg"
    >
      <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />
      <span className="truncate">{project.name}</span>
    </button>
  )
}

function Workspace() {
  const [selectedId, setSelectedId] = useState("prj_1")
  const project = LISTED.find((item) => item.id === selectedId)
  if (project === undefined) return null
  const members = TEAM.slice(0, project.members)
  return (
    <Resizable>
      <ResizablePanel defaultSize={35} minSize={20}>
        <nav aria-label="Projects" className="flex h-full flex-col gap-0.5 p-2">
          <span className="px-2.5 pt-1 pb-2 text-[13px] font-medium text-fg-subtle">Projects</span>
          {LISTED.map((item) => (
            <ProjectButton key={item.id} project={item} selected={item.id === selectedId} onSelect={setSelectedId} />
          ))}
        </nav>
      </ResizablePanel>
      <ResizableHandle aria-label="Resize sidebar" />
      <ResizablePanel minSize={30}>
        <div className="flex h-full flex-col gap-3 bg-bg-2/50 p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-[17px] font-semibold">{project.name}</span>
            <Badge tone={STATUS_TONE[project.status]} dot>
              {project.status === "active" ? "Active" : project.status === "paused" ? "Paused" : "Archived"}
            </Badge>
          </div>
          <span className="text-fg-muted">{project.description}</span>
          <div className="mt-auto flex items-center justify-between gap-3">
            <AvatarGroup max={3} size="sm">
              {members.map((member) => (
                <Avatar key={member.username} name={member.name} src={avatar(member.username)} size="sm" />
              ))}
            </AvatarGroup>
            <span className="text-sm text-fg-muted">Updated {project.updated}</span>
          </div>
        </div>
      </ResizablePanel>
    </Resizable>
  )
}

export default function Horizontal() {
  return (
    <div className="h-64 w-full max-w-[560px] overflow-hidden rounded-xl bg-bg shadow-hairline">
      <Workspace />
    </div>
  )
}
