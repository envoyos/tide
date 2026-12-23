import {
  Combobox,
  ComboboxContent,
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger
} from "@envoyos/tide-ui/combobox"

import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import { PROJECT_OPTIONS } from "../../docs/samples/select-options.tsx"
import basic from "../../examples/combobox/Basic.tsx?example"
import groups from "../../examples/combobox/Groups.tsx?example"
import manyOptions from "../../examples/combobox/ManyOptions.tsx?example"
import multiple from "../../examples/combobox/Multiple.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Combobox",
  group: "Forms",
  order: 17,
  lead: "Type to narrow a list, then pick.",
  uses: ["@ui-sdk/react/combobox", "web-haptics"]
}

const projectLabel = (value: string) => PROJECT_OPTIONS.find((project) => project.value === value)?.label ?? value

const PROPS = [
  {
    name: "value / defaultValue",
    type: "T | T[] | null",
    description: "The chosen value, or values with multiple."
  },
  {
    name: "multiple",
    type: "boolean",
    default: "false",
    description: "Each choice toggles a chip; the list stays open."
  },
  {
    name: "itemToLabel",
    type: "(value) => string",
    description: "Labels for values whose items aren't rendered yet."
  },
  {
    name: "filter",
    type: "\"contains\" | \"startsWith\" | fn | false",
    default: "\"contains\"",
    description: "How typing narrows the list."
  },
  { name: "maxSelected", type: "number", description: "Disables unselected items once reached." },
  {
    name: "autoHighlight",
    type: "boolean | \"always\" | \"selected\"",
    default: "false",
    description:
      "Highlight the first match as you type, so Enter picks it. \"always\" and \"selected\" also highlight on open."
  },
  {
    name: "allowCustomValue",
    type: "boolean",
    default: "false",
    description: "Keep typed text that matches no item."
  }
] as const

export default function ComboboxPage() {
  return (
    <>
      <Section title="Basic">
        <Preview height="lg" example={basic} />
      </Section>

      <Section title="Multiple">
        <Preview height="lg" example={multiple} />
      </Section>

      <Section title="Many options">
        <Preview height="lg" example={manyOptions} />
      </Section>

      <Section title="Disabled">
        <Preview>
          <div className="w-72">
            <Combobox disabled defaultValue="prj_1" itemToLabel={projectLabel}>
              <ComboboxLabel>Project</ComboboxLabel>
              <ComboboxField>
                <ComboboxInput placeholder="Search projects" />
                <ComboboxTrigger />
              </ComboboxField>
              <ComboboxContent>
                <ComboboxList>
                  {PROJECT_OPTIONS.map((project) => (
                    <ComboboxItem key={project.value} value={project.value} label={project.label}>
                      {project.label}
                    </ComboboxItem>
                  ))}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
        </Preview>
      </Section>

      <Section title="Groups">
        <Preview height="lg" example={groups} />
      </Section>

      <Section title="Guidance">
        <Note tone="do">
          Use a combobox once a list passes about seven items, or when people know what they're looking for.
        </Note>
        <Note tone="dont">
          Don't use it for free text with suggestions. That's an autocomplete: the value is what was typed.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
