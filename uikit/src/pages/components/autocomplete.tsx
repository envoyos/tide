import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteLabel,
  AutocompleteList
} from "@envoyos/tide-ui/autocomplete"

import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import { DEPARTMENTS } from "../../docs/select-demo.tsx"
import basic from "../../examples/autocomplete/Basic.tsx?example"
import groups from "../../examples/autocomplete/Groups.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Autocomplete",
  group: "Forms",
  order: 17,
  lead: "Free text with suggestions.",
  uses: ["@ui-sdk/react/autocomplete", "motion"]
}

const MANY_DEPARTMENTS = [...DEPARTMENTS, "Cross-functional launch team for the next major release"]

const PROPS = [
  { name: "value / defaultValue", type: "string", description: "The text in the input." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs as text is typed or a suggestion is picked."
  },
  {
    name: "filter",
    type: "\"contains\" | \"startsWith\" | fn | false",
    default: "\"contains\"",
    description: "How the text narrows suggestions."
  },
  {
    name: "search",
    type: "boolean",
    default: "true",
    description: "On AutocompleteInput: the leading glass."
  },
  {
    name: "clearable",
    type: "boolean",
    default: "true",
    description: "On AutocompleteInput: a clear button once there's text."
  },
  {
    name: "label / keywords",
    type: "string / string[]",
    description: "On AutocompleteItem: the text a pick puts in the field, and more words to match."
  },
  {
    name: "hint",
    type: "ReactNode",
    description: "On AutocompleteItem: trailing detail, like an email address."
  }
] as const

export default function AutocompletePage() {
  return (
    <>
      <Section title="Basic">
        <Preview height="lg" example={basic} />
      </Section>

      <Section title="Groups and icons">
        <Preview height="lg" example={groups} />
      </Section>

      <Section title="Many suggestions">
        <Preview height="lg">
          <div className="w-80">
            <Autocomplete>
              <AutocompleteLabel>Department</AutocompleteLabel>
              <AutocompleteInput placeholder="Pick or type a department" />
              <AutocompleteContent>
                <AutocompleteEmpty>No departments match. Press Enter to use it anyway.</AutocompleteEmpty>
                <AutocompleteList>
                  {MANY_DEPARTMENTS.map((department) => (
                    <AutocompleteItem key={department} value={department}>
                      {department}
                    </AutocompleteItem>
                  ))}
                </AutocompleteList>
              </AutocompleteContent>
            </Autocomplete>
          </div>
        </Preview>
      </Section>

      <Section title="Guidance">
        <Note>
          Pick autocomplete when any text is valid and suggestions only save typing. When the value must be one of the
          items, use a combobox.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
