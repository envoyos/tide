import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList
} from "@envoyos/tide-ui/autocomplete"
import { FolderIcon } from "@envoyos/tide-ui/icons"

import { PROJECTS } from "../../docs/samples/team.ts"

const DEPARTMENTS = ["Design", "Engineering", "Marketing", "Product", "Support", "Sales"]

const FOLDER = <FolderIcon aria-hidden="true" className="size-5 text-fg-muted" />

export default function Groups() {
  return (
    <div className="w-80">
      <Autocomplete>
        <AutocompleteInput aria-label="Jump to" placeholder="Jump to a project or department" />
        <AutocompleteContent>
          <AutocompleteEmpty>Nothing found</AutocompleteEmpty>
          <AutocompleteList>
            <AutocompleteGroup>
              <AutocompleteGroupLabel>Projects</AutocompleteGroupLabel>
              {PROJECTS.map((project) => (
                <AutocompleteItem
                  key={project.id}
                  value={project.name}
                  label={project.name}
                  icon={FOLDER}
                  hint={`${project.members} members`}
                >
                  {project.name}
                </AutocompleteItem>
              ))}
            </AutocompleteGroup>
            <AutocompleteGroup>
              <AutocompleteGroupLabel>Departments</AutocompleteGroupLabel>
              {DEPARTMENTS.map((department) => (
                <AutocompleteItem key={department} value={department}>
                  {department}
                </AutocompleteItem>
              ))}
            </AutocompleteGroup>
          </AutocompleteList>
        </AutocompleteContent>
      </Autocomplete>
    </div>
  )
}
