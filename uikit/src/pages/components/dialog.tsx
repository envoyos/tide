import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import asyncClose from "../../examples/dialog/AsyncClose.tsx?example"
import basic from "../../examples/dialog/Basic.tsx?example"
import form from "../../examples/dialog/Form.tsx?example"
import longContent from "../../examples/dialog/LongContent.tsx?example"
import sheet from "../../examples/dialog/Sheet.tsx?example"
import steps from "../../examples/dialog/Steps.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Dialog",
  group: "Overlays",
  order: 1,
  lead: "A modal tray for focused tasks.",
  uses: ["@ui-sdk/react/dialog", "motion"]
}

const PROPS = [
  {
    name: "presentation",
    type: "\"dialog\" | \"sheet\" | \"auto\"",
    default: "\"auto\"",
    description: "Sheet on small touch screens, centered elsewhere."
  },
  {
    name: "dismissible",
    type: "boolean",
    default: "true",
    description: "Escape, outside press and swipe can close it."
  },
  {
    name: "showClose",
    type: "boolean",
    default: "true",
    description: "On DialogContent: the corner close button."
  },
  {
    name: "morph",
    type: "boolean",
    default: "true",
    description: "On DialogContent: animate height to fit the content."
  },
  {
    name: "action",
    type: "(event, details) => unknown",
    description: "On DialogClose: runs first; a Promise keeps the dialog open."
  }
] as const

export default function DialogPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} />
      </Section>

      <Section title="Form" lead="Submitting closes it and adds the invite.">
        <Preview height="lg" example={form} />
      </Section>

      <Section title="Steps">
        <Preview example={steps} />
      </Section>

      <Section title="Async close">
        <Preview example={asyncClose} />
      </Section>

      <Section
        title="Long content"
        lead="Only the body scrolls."
      >
        <Preview example={longContent} />
      </Section>

      <Section
        title="Sheet"
        lead="What small touch screens get by default."
      >
        <Preview example={sheet} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
