import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import basic from "../../examples/breadcrumb/Basic.tsx?example"
import collapsed from "../../examples/breadcrumb/Collapsed.tsx?example"
import customSeparator from "../../examples/breadcrumb/CustomSeparator.tsx?example"
import longNames from "../../examples/breadcrumb/LongNames.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Breadcrumb",
  group: "Navigation",
  order: 3,
  lead: "Shows where you are in a tree of pages."
}

const PROPS = [
  {
    name: "Breadcrumb",
    type: "nav",
    description: "Named \"Breadcrumb\" unless you pass aria-label."
  },
  { name: "BreadcrumbLink", type: "a", description: "A level you can go back to." },
  { name: "BreadcrumbPage", type: "span", description: "The current level, with aria-current." },
  { name: "BreadcrumbSeparator", type: "li", description: "A chevron, or your own children." },
  { name: "BreadcrumbEllipsis", type: "span", description: "Stands in for collapsed levels." }
] as const

export default function BreadcrumbPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} />
      </Section>

      <Section title="Collapsed">
        <Preview height="sm" example={collapsed} />
      </Section>

      <Section title="Custom separator">
        <Preview height="sm" example={customSeparator} />
      </Section>

      <Section title="Long names">
        <Preview height="sm" example={longNames} />
      </Section>

      <Section title="Parts">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
