import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import interactive from "../../examples/card/Interactive.tsx?example"
import nameCards from "../../examples/card/NameCards.tsx?example"
import project from "../../examples/card/Project.tsx?example"
import reveal from "../../examples/card/Reveal.tsx?example"
import surfaces from "../../examples/card/Surfaces.tsx?example"
import withActions from "../../examples/card/WithActions.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Card",
  group: "Display",
  order: 1,
  lead: "A surface that groups related content.",
  uses: ["motion"]
}

const PROPS = [
  {
    name: "variant",
    type: "\"elevated\" | \"outline\" | \"flat\" | \"field\"",
    default: "\"elevated\"",
    description: "Card: surface and edge."
  },
  {
    name: "interactive",
    type: "boolean",
    default: "false",
    description: "Card: a shadow lift on hover and a focus ring."
  },
  { name: "name", type: "string", description: "NameCard: the title shown large." },
  {
    name: "color",
    type: "string",
    default: "accent-solid",
    description: "NameCard: background colour."
  },
  {
    name: "status",
    type: "ReactNode",
    description: "NameCard: top-right chip, usually a glass Badge."
  },
  { name: "mark", type: "ReactNode", description: "NameCard: the logo, top left, in place of the default mark." },
  { name: "count", type: "number", description: "NameCard: a count, bottom right." },
  { name: "countLabel", type: "string", default: "\"members\"", description: "NameCard: the word after the count." },
  {
    name: "reveal",
    type: "boolean",
    default: "false",
    description: "NameCard: flips up with a shine, once."
  }
] as const

export default function CardPage() {
  return (
    <>
      <Section title="Surfaces">
        <Preview height="lg" example={surfaces} />
      </Section>

      <Section
        title="Interactive"
        lead="Use cardVariants on a real link or button."
      >
        <Preview example={interactive} />
      </Section>

      <Section title="With actions">
        <Preview example={withActions} />
      </Section>

      <Section title="Project">
        <Preview height="lg" example={project} />
      </Section>

      <Section title="Name card">
        <Preview height="lg" example={nameCards} />
      </Section>

      <Section
        title="Reveal"
        lead="For a moment worth marking, like creating a workspace."
      >
        <Preview height="xl" example={reveal} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
