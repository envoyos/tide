import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import defaultExample from "../../examples/password-input/Default.tsx?example"
import sizes from "../../examples/password-input/Sizes.tsx?example"
import states from "../../examples/password-input/States.tsx?example"
import strengthRules from "../../examples/password-input/StrengthRules.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Password input",
  group: "Forms",
  order: 6,
  lead: "An input with a show and hide toggle.",
  uses: ["@ui-sdk/react/password-input", "torph"]
}

const PROPS = [
  { name: "value / defaultValue", type: "string", description: "Controlled or starting text." },
  {
    name: "onValueChange",
    type: "(value, details) => void",
    description: "Runs on each change: typing, a reset or a controller."
  },
  {
    name: "visible / defaultVisible",
    type: "boolean",
    default: "false",
    description: "Whether the text shows."
  },
  {
    name: "onVisibleChange",
    type: "(visible, details) => void",
    description: "Runs when visibility changes."
  },
  {
    name: "autoComplete",
    type: "\"current-password\" | \"new-password\" | string",
    description: "Tells password managers what to fill."
  },
  { name: "size", type: "\"sm\" | \"md\" | \"lg\"", default: "\"md\"", description: "Matches Input." },
  { name: "disabled", type: "boolean", default: "false", description: "Or from the surrounding Field." },
  { name: "placeholder / id", type: "string", description: "Passed to the inner input." },
  { name: "aria-label", type: "string", description: "Names the field when there is no FieldLabel." }
] as const

export default function PasswordInputPage() {
  return (
    <>
      <Section title="Default">
        <Preview example={defaultExample} />
        <Note>While the field has focus, a Caps Lock badge shows when Caps Lock is on.</Note>
      </Section>

      <Section title="With strength rules">
        <Preview height="lg" example={strengthRules} />
      </Section>

      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="States">
        <Preview example={states} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
