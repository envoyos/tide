import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import buttonLabels from "../../examples/text-morph/ButtonLabels.tsx?example"
import counters from "../../examples/text-morph/Counters.tsx?example"
import heightAndSwap from "../../examples/text-morph/HeightAndSwap.tsx?example"
import statusText from "../../examples/text-morph/StatusText.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Text morph",
  group: "Display",
  order: 1,
  lead: "Animates text changes letter by letter.",
  uses: ["torph"]
}

const PROPS = [
  { name: "children", type: "string", description: "The text. Change it and the morph runs." },
  {
    name: "duration",
    type: "number",
    default: "400",
    description: "Milliseconds. Ignored with a spring."
  },
  {
    name: "ease",
    type: "string | { stiffness, damping, mass }",
    default: "cubic-bezier(0.19, 1, 0.22, 1)",
    description: "A CSS curve or a spring."
  },
  {
    name: "respectReducedMotion",
    type: "boolean",
    default: "true",
    description: "Swap instantly under reduced motion."
  },
  { name: "as", type: "string", default: "\"span\"", description: "Element to render." }
] as const

export default function TextMorphPage() {
  return (
    <>
      <Section title="Button labels">
        <Preview example={buttonLabels} />
      </Section>

      <Section title="Counters">
        <Preview height="lg" example={counters} />
      </Section>

      <Section title="Status text">
        <Preview example={statusText} />
      </Section>

      <Section title="Height and swap">
        <Preview height="lg" example={heightAndSwap} />
      </Section>

      <Note>
        Keep the accessible name equal to the text on screen. TextMorph renders the final string for screen readers.
      </Note>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
