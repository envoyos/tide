import { AlignCenterIcon, AlignLeftIcon } from "@envoyos/tide-ui/icons"
import { ToggleGroup, ToggleGroupItem } from "@envoyos/tide-ui/toggle-group"

import { Preview, PropsTable, Section, Specimen } from "../../docs/kit.tsx"
import fill from "../../examples/toggle-group/Fill.tsx?example"
import multiple from "../../examples/toggle-group/Multiple.tsx?example"
import variantsAndSizes from "../../examples/toggle-group/VariantsAndSizes.tsx?example"
import withText from "../../examples/toggle-group/WithText.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Toggle group",
  group: "Forms",
  order: 14,
  lead: "Toggles that share one value.",
  uses: ["@ui-sdk/react/toggle", "web-haptics"]
}

const LEFT = ["left"]

const PROPS = [
  {
    name: "multiple",
    type: "boolean",
    default: "false",
    description: "Allow several pressed at once."
  },
  { name: "value / defaultValue", type: "string[]", description: "The pressed items' values." },
  { name: "onValueChange", type: "(value, details) => void", description: "Also plays a selection haptic." },
  {
    name: "variant",
    type: "\"ghost\" | \"outline\" | \"solid\" | \"fill\"",
    default: "\"ghost\"",
    description: "How the items look. Fill fills the icon in."
  },
  {
    name: "tone",
    type: "\"accent\" | \"danger\" | \"warning\"",
    default: "\"accent\"",
    description: "The color of a fill item's icon; also on one item."
  },
  { name: "size", type: "\"sm\" | \"md\" | \"lg\"", default: "\"md\"", description: "32, 40 or 48px items." },
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Which arrow keys move between items."
  },
  { name: "disabled", type: "boolean", description: "On the group or on one item." },
  { name: "deselectable", type: "boolean", description: "Whether pressing the only pressed item releases it." }
] as const

export default function ToggleGroupPage() {
  return (
    <>
      <Section title="Variants and sizes">
        <Preview height="lg" example={variantsAndSizes} />
      </Section>

      <Section title="Multiple">
        <Preview example={multiple} />
      </Section>

      <Section title="Fill" lead="Each icon fills in its tone when picked.">
        <Preview example={fill} />
      </Section>

      <Section title="With text, controlled">
        <Preview example={withText} />
      </Section>

      <Section title="Vertical and disabled">
        <Preview>
          <Specimen label="vertical, outline">
            <ToggleGroup variant="outline" orientation="vertical" defaultValue={LEFT} aria-label="Alignment">
              <ToggleGroupItem value="left">Left</ToggleGroupItem>
              <ToggleGroupItem value="center">Center</ToggleGroupItem>
              <ToggleGroupItem value="right">Right</ToggleGroupItem>
            </ToggleGroup>
          </Specimen>
          <Specimen label="group disabled">
            <ToggleGroup disabled defaultValue={LEFT} aria-label="Alignment">
              <ToggleGroupItem value="left" aria-label="Align left">
                <AlignLeftIcon aria-hidden="true" />
              </ToggleGroupItem>
              <ToggleGroupItem value="center" aria-label="Align center">
                <AlignCenterIcon aria-hidden="true" />
              </ToggleGroupItem>
            </ToggleGroup>
          </Specimen>
          <Specimen label="one item disabled">
            <ToggleGroup variant="outline" defaultValue={LEFT} aria-label="Alignment">
              <ToggleGroupItem value="left">Left</ToggleGroupItem>
              <ToggleGroupItem value="center" disabled>
                Center
              </ToggleGroupItem>
              <ToggleGroupItem value="right">Right</ToggleGroupItem>
            </ToggleGroup>
          </Specimen>
        </Preview>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
