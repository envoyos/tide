import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import group from "../../examples/item/Group.tsx?example"
import oneItem from "../../examples/item/OneItem.tsx?example"
import sizes from "../../examples/item/Sizes.tsx?example"
import variants from "../../examples/item/Variants.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Item",
  group: "Display",
  order: 9,
  lead: "A row with media, a title, a line under it and actions."
}

const PROPS = [
  { name: "media", type: "ReactNode", description: "Avatar, icon or image on the left." },
  { name: "title", type: "ReactNode", description: "One line, truncated." },
  { name: "description", type: "ReactNode", description: "Muted line under the title." },
  { name: "actions", type: "ReactNode", description: "Badges, values or buttons on the right." },
  {
    name: "variant",
    type: "\"plain\" | \"outline\" | \"card\" | \"muted\"",
    default: "\"plain\"",
    description: "Surface."
  },
  {
    name: "size",
    type: "\"sm\" | \"md\" | \"lg\"",
    default: "\"md\"",
    description: "48, 56 or 72px minimum height."
  },
  {
    name: "interactive",
    type: "boolean",
    default: "false",
    description: "Hover and pressed states. Pair with ItemLink."
  },
  {
    name: "ItemLink",
    type: "a",
    description: "The title as a link covering the row. `render` draws a router's `<Link>` in its place."
  }
] as const

export default function ItemPage() {
  return (
    <>
      <Section title="Variants">
        <Preview height="xl" example={variants} />
      </Section>

      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="Group">
        <Preview example={group} />
      </Section>

      <Section title="One item">
        <Preview example={oneItem} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
