import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/pagination/Basic.tsx?example"
import controlled from "../../examples/pagination/Controlled.tsx?example"
import edges from "../../examples/pagination/Edges.tsx?example"
import withLabels from "../../examples/pagination/WithLabels.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Pagination",
  group: "Navigation",
  order: 5,
  lead: "Moves between pages of results.",
  uses: ["@ui-sdk/react/pagination", "motion", "torph"]
}

const PROPS = [
  { name: "page / defaultPage", type: "number", description: "The current page, from 1." },
  {
    name: "onPageChange",
    type: "(page, details) => void",
    description: "Runs when a page link or step is pressed."
  },
  { name: "pageCount", type: "number", description: "How many pages. Or pass total and pageSize." },
  { name: "total", type: "number", description: "How many items, to count pages with pageSize." },
  { name: "pageSize", type: "number", default: "10", description: "How many items fit on a page, with total." },
  { name: "disabled", type: "boolean", default: "false", description: "Every page and step does nothing." },
  {
    name: "siblings",
    type: "number",
    default: "1",
    description: "Pages shown on each side of the current one."
  },
  {
    name: "boundaries",
    type: "number",
    default: "1",
    description: "Pages always shown at each end."
  },
  {
    name: "getHref",
    type: "(page) => string",
    description: "Render real links."
  },
  {
    name: "labels",
    type: "boolean",
    default: "false",
    description: "Show Previous and Next beside the arrows."
  }
] as const

export default function PaginationPage() {
  return (
    <>
      <Section title="Basic">
        <Preview height="sm" example={basic} />
      </Section>

      <Section title="With labels">
        <Preview height="sm" example={withLabels} />
      </Section>

      <Section title="Edges">
        <Preview height="sm" example={edges} />
      </Section>

      <Section title="Controlled">
        <Preview height="lg" example={controlled} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
