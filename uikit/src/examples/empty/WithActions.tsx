import { useCallback, useMemo, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import { FolderIcon, PlusIcon, UploadIcon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

import { PROJECTS } from "../../docs/samples/team.ts"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Listed {
  readonly id: string
  readonly name: string
  readonly description: string
}

// Each change swaps the visible buttons, so after a press the New project button that appears takes focus.
export default function WithActions() {
  const [projects, setProjects] = useState<ReadonlyArray<Listed>>([])
  const acted = useRef(false)
  const focusPrimary = useCallback((node: HTMLButtonElement | null) => {
    if (node !== null && acted.current) node.focus()
  }, [])
  const create = useCallback(() => {
    acted.current = true
    setProjects((list) => [
      ...list,
      { id: `new-${list.length}`, name: `Untitled project ${list.length + 1}`, description: "Just created" }
    ])
    toast.success("Project created")
  }, [])
  const importProjects = useCallback(async () => {
    await wait(1200)
    acted.current = true
    setProjects(PROJECTS.slice(0, 3))
    toast.success("3 projects imported", { description: "From the Acme Inc. export." })
  }, [])
  const clear = useCallback(() => {
    acted.current = true
    setProjects([])
  }, [])
  const actions = useMemo(
    () => (
      <>
        <Button ref={focusPrimary} onClick={create}>
          <PlusIcon aria-hidden="true" />
          New project
        </Button>
        <Button variant="secondary" onClick={importProjects}>
          <UploadIcon aria-hidden="true" />
          Import
        </Button>
      </>
    ),
    [create, focusPrimary, importProjects]
  )

  if (projects.length === 0) {
    return <Empty title="No projects yet" actions={actions} className="max-w-[440px] rounded-2xl bg-bg shadow-card" />
  }
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <ItemGroup className="rounded-2xl">
        {projects.map((project) => (
          <Item
            key={project.id}
            media={<FolderIcon aria-hidden="true" className="size-4 text-icon" />}
            title={project.name}
            actions={<span className="truncate text-sm text-fg-muted">{project.description}</span>}
          />
        ))}
      </ItemGroup>
      <div className="flex justify-center gap-2">
        <Button ref={focusPrimary} variant="secondary" onClick={create}>
          <PlusIcon aria-hidden="true" />
          New project
        </Button>
        <Button variant="ghost" onClick={clear}>
          Clear all
        </Button>
      </div>
    </div>
  )
}
