import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger
} from "@envoyos/tide-ui/combobox"
import { FolderIcon } from "@envoyos/tide-ui/icons"

import { PROJECTS } from "../../docs/samples/team.ts"

const FOLDER = <FolderIcon aria-hidden="true" className="size-5 text-fg-muted" />

export default function Basic() {
  return (
    <div className="w-72">
      <Combobox autoHighlight>
        <ComboboxLabel>Project</ComboboxLabel>
        <ComboboxField>
          <ComboboxInput placeholder="Search projects" />
          <ComboboxClear />
          <ComboboxTrigger />
        </ComboboxField>
        <ComboboxContent>
          <ComboboxEmpty>No projects match</ComboboxEmpty>
          <ComboboxList>
            {PROJECTS.map((project) => (
              <ComboboxItem key={project.id} value={project.id} label={project.name} icon={FOLDER}>
                {project.name}
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
