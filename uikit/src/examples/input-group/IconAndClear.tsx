import { useCallback, useMemo, useState } from "react"

import { FolderIcon, SearchIcon } from "@envoyos/tide-ui/icons"
import { InputClear, InputGroup, InputGroupInput, InputIcon } from "@envoyos/tide-ui/input"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"

import { PROJECTS } from "../../docs/samples/team.ts"

const FOLDER = <FolderIcon aria-hidden="true" className="size-5 text-icon" />

function ProjectRow({
  name,
  description,
  members
}: {
  readonly name: string
  readonly description: string
  readonly members: number
}) {
  const count = useMemo(
    () => <span className="text-[13px] text-fg-subtle tabular-nums">{members} members</span>,
    [members]
  )
  return <Item size="sm" media={FOLDER} title={name} description={description} actions={count} />
}

export default function IconAndClear() {
  const [query, setQuery] = useState("design")
  const change = useCallback((value: string) => setQuery(value), [])
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return PROJECTS.filter((project) => `${project.name} ${project.description}`.toLowerCase().includes(needle))
  }, [query])
  return (
    <div className="flex w-full max-w-96 flex-col gap-3">
      <InputGroup>
        <InputIcon>
          <SearchIcon />
        </InputIcon>
        <InputGroupInput
          value={query}
          onValueChange={change}
          placeholder="Search projects"
          aria-label="Search projects"
        />
        <InputClear />
      </InputGroup>
      <p aria-live="polite" className="px-1 text-[13px] text-fg-subtle">
        {matches.length === 1 ? "1 project" : `${matches.length} projects`}
      </p>
      {matches.length === 0 ?
        <p className="rounded-xl bg-field px-4 py-6 text-center text-sm text-fg-muted">No projects match "{query}"</p> :
        (
          <ItemGroup>
            {matches.map((project) => (
              <ProjectRow
                key={project.id}
                name={project.name}
                description={project.description}
                members={project.members}
              />
            ))}
          </ItemGroup>
        )}
    </div>
  )
}
