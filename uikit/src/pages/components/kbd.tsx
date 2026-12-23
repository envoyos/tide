import { Kbd, KbdGroup } from "@envoyos/tide-ui/kbd"

import { Preview, PropsTable, Section, Specimen } from "../../docs/kit.tsx"
import combinations from "../../examples/kbd/Combinations.tsx?example"
import inButton from "../../examples/kbd/InButton.tsx?example"
import liveKeys from "../../examples/kbd/LiveKeys.tsx?example"
import shortcutList from "../../examples/kbd/ShortcutList.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Kbd",
  group: "Actions",
  order: 3,
  lead: "A key cap for shortcuts."
}

const PROPS = [
  {
    name: "variant",
    type: "\"cap\" | \"soft\" | \"dark\"",
    default: "\"cap\"",
    description: "Dark sits on an ink fill, like a primary button, in either theme."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "20, 24 or 28px tall."
  },
  { name: "KbdGroup", type: "component", description: "Spaces a combination of keys." }
] as const

export default function KbdPage() {
  return (
    <>
      <Section title="Keys and combinations">
        <Preview height="sm" example={combinations} />
      </Section>

      <Section title="Variants and sizes">
        <Preview height="sm">
          <Specimen label="cap">
            <Kbd>⌘</Kbd>
          </Specimen>
          <Specimen label="soft">
            <Kbd variant="soft">⌘</Kbd>
          </Specimen>
          <Specimen label="dark, on ink">
            <span className="inline-flex items-center gap-2 rounded-md bg-ink py-1.5 pr-1.5 pl-3 text-sm font-medium text-on-ink">
              Search
              <KbdGroup>
                <Kbd variant="dark">⌘</Kbd>
                <Kbd variant="dark">K</Kbd>
              </KbdGroup>
            </span>
          </Specimen>
          <Specimen label="cap, on card">
            <span className="rounded-md bg-bg-2 p-2 shadow-card">
              <Kbd>Esc</Kbd>
            </span>
          </Specimen>
          <Specimen label="sm">
            <Kbd size="sm">K</Kbd>
          </Specimen>
          <Specimen label="lg">
            <Kbd size="lg">K</Kbd>
          </Specimen>
        </Preview>
      </Section>

      <Section title="In a button">
        <Preview height="sm" example={inButton} />
      </Section>

      <Section title="Shortcut list">
        <Preview example={shortcutList} />
      </Section>

      <Section title="Live keys">
        <Preview height="sm" example={liveKeys} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
