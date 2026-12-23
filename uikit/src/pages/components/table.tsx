import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import dataTable from "../../examples/table/DataTable.tsx?example"
import groupedLists from "../../examples/table/GroupedLists.tsx?example"
import stacked from "../../examples/table/Stacked.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Table",
  group: "Display",
  order: 7,
  lead: "Grouped lists and data tables."
}

const PROPS = [
  { name: "title", type: "ReactNode", description: "GroupedList: heading above the card." },
  {
    name: "title / media / value / trailing",
    type: "ReactNode",
    description: "GroupedListRow: the row's slots."
  },
  {
    name: "onPress",
    type: "() => void",
    description: "GroupedListRow: makes the row a button with a chevron."
  },
  {
    name: "layout",
    type: "\"scroll\" | \"stack\"",
    default: "\"scroll\"",
    description: "Table: scroll sideways or stack rows when narrow."
  },
  {
    name: "containerClassName",
    type: "string",
    description: "Table: classes for the scrolling card."
  },
  {
    name: "sort",
    type: "\"ascending\" | \"descending\" | \"none\"",
    description: "TableHead: sets aria-sort and the arrow."
  },
  { name: "onSort", type: "() => void", description: "TableHead: makes the header a sort button." },
  {
    name: "numeric",
    type: "boolean",
    default: "false",
    description: "TableHead, TableCell: right-align, with tabular figures."
  },
  {
    name: "label",
    type: "string",
    description: "TableCell: the column name shown beside the value when the table stacks."
  },
  {
    name: "data-selected",
    type: "attribute",
    description: "TableRow: marks the row selected (aria-selected works too)."
  },
  {
    name: "detail",
    type: "ReactNode",
    description: "TableValue: the muted second line under a value."
  }
] as const

export default function TablePage() {
  return (
    <>
      <Section title="Grouped list">
        <Preview height="xl" example={groupedLists} />
      </Section>

      <Section title="Data table" lead="Scroll the table to see the header stick.">
        <Preview height="xl" example={dataTable} />
      </Section>

      <Section title="Stacked on phones">
        <Preview height="xl" example={stacked} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
