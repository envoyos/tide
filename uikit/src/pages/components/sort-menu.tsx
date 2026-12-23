import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import sortingList from "../../examples/sort-menu/SortingList.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Sort menu",
  group: "Forms",
  order: 20,
  lead: "How a list is ordered: a small quiet button naming the order in use, and a menu of every order.",
  uses: ["@ui-sdk/react/menu"]
}

const PROPS = [
  { name: "orders", type: "ReadonlyArray<[value, label]>", description: "The orders offered, in the menu's order." },
  { name: "value", type: "string", description: "The order in use, named on the button and checked in the menu." },
  { name: "onValueChange", type: "(value) => void", description: "Runs with the order picked." },
  { name: "label", type: "string", default: "\"Sort\"", description: "What is sorted: the menu's title." }
] as const

export default function SortMenuPage() {
  return (
    <>
      <Section title="Sorting a list">
        <Preview height="md" example={sortingList} />
        <Note>
          Home sorts its suggestions with it, next to the page title. It is quieter than a segmented control, so the
          title and tabs lead. On small touch screens it opens as a sheet.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
