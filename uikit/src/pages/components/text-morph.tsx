import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import buttonLabels from "../../examples/text-morph/ButtonLabels.tsx?example"
import counters from "../../examples/text-morph/Counters.tsx?example"
import heightAndSwap from "../../examples/text-morph/HeightAndSwap.tsx?example"
import statusText from "../../examples/text-morph/StatusText.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Text morph",
  group: "Display",
  order: 2,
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

const MORPH_PROPS = [
  {
    name: "id",
    type: "string | number",
    description: "MorphSwap: change it to swap to the new view."
  },
  {
    name: "direction",
    type: "number",
    default: "1",
    description: "MorphSwap: 1 scales the new view in, -1 reverses the motion for going back."
  },
  {
    name: "className",
    type: "string",
    description: "MorphHeight: classes for the box that animates its height. MorphSwap: classes for each view."
  }
] as const

export default function TextMorphPage() {
  return (
    <>
      <Section title="Button labels">
        <Preview example={buttonLabels} />
        <Note>
          Keep the accessible name equal to the text on screen. TextMorph renders the final string for screen readers.
        </Note>
      </Section>

      <Section title="Counters">
        <Preview height="lg" example={counters} />
      </Section>

      <Section title="Status text">
        <Preview example={statusText} />
      </Section>

      <Section
        title="Height and swap"
        lead="MorphHeight follows its content's height. MorphSwap crossfades one view into the next with a scale. Under reduced motion the height jumps and the views only fade."
      >
        <Preview height="lg" example={heightAndSwap} />
      </Section>

      <Section title="TextMorph props">
        <PropsTable rows={PROPS} />
      </Section>

      <Section title="MorphHeight and MorphSwap props">
        <PropsTable rows={MORPH_PROPS} />
      </Section>
    </>
  )
}
