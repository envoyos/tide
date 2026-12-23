import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import counts from "../../examples/badge/Counts.tsx?example"
import everyTone from "../../examples/badge/EveryTone.tsx?example"
import onColor from "../../examples/badge/OnColor.tsx?example"
import sizesAndIcons from "../../examples/badge/SizesAndIcons.tsx?example"
import tones from "../../examples/badge/Tones.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Badge",
  group: "Feedback",
  order: 3,
  lead: "Short status pills."
}

const PROPS = [
  {
    name: "tone",
    type:
      "\"neutral\" | \"live\" | \"paused\" | \"accent\" | \"danger\" | \"info\" | \"solid\" | \"outline\" | \"glass\"",
    default: "\"neutral\"",
    description: "Meaning, carried by tint."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "22, 26 or 32px tall."
  },
  {
    name: "dot",
    type: "boolean | \"pulse\"",
    default: "false",
    description: "Leading status dot; pulse adds a slow ring."
  },
  { name: "count", type: "number", description: "BadgeCount: the number shown." },
  { name: "max", type: "number", default: "99", description: "BadgeCount: above this shows max+." }
] as const

export default function BadgePage() {
  return (
    <>
      <Section title="Tones">
        <Preview example={tones} />
      </Section>

      <Section title="Sizes and icons">
        <Preview example={sizesAndIcons} />
      </Section>

      <Section title="Tones at every size" lead="Glass needs color behind it, so it has its own section below.">
        <Preview example={everyTone} />
      </Section>

      <Section title="On color">
        <Preview example={onColor} />
      </Section>

      <Section title="Counts">
        <Preview height="lg" example={counts} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
