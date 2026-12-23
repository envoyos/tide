import { Kbd } from "@envoyos/tide-ui/kbd"

import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import empty from "../../examples/data-table/Empty.tsx?example"
import invoices from "../../examples/data-table/Invoices.tsx?example"
import loading from "../../examples/data-table/Loading.tsx?example"
import tenThousandRows from "../../examples/data-table/TenThousandRows.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Data table",
  group: "Data",
  order: 3,
  lead: "Sort, search, select and page through rows.",
  uses: [
    "@tanstack/react-table",
    "@tanstack/react-virtual",
    "@tanstack/react-pacer",
    "@tanstack/react-hotkeys"
  ]
}

const SHORTCUTS = [
  { keys: ["/"], does: "Focus search" },
  { keys: ["J"], does: "Next row" },
  { keys: ["K"], does: "Previous row" },
  { keys: ["X"], does: "Select the focused row" },
  { keys: ["Esc"], does: "Clear search, then selection" }
] as const

const PROPS = [
  {
    name: "data",
    type: "readonly TData[]",
    description: "Rows. Keep the array stable between renders."
  },
  {
    name: "columns",
    type: "DataTableColumns<TData>",
    description: "From dataTableColumns<TData>().columns([...])."
  },
  {
    name: "getRowId",
    type: "(row: TData) => string",
    description: "Stable ids keep selection across sorting and paging."
  },
  { name: "label", type: "string", description: "Names the table for screen readers." },
  {
    name: "searchable",
    type: "boolean",
    default: "true",
    description: "false drops the search and the row count, for a short table."
  },
  {
    name: "searchPlaceholder",
    type: "string",
    default: "\"Search\"",
    description: "The search field's placeholder and accessible name."
  },
  { name: "toolbar", type: "ReactNode", description: "Controls beside the search, like a status filter." },
  {
    name: "selectable",
    type: "boolean",
    default: "false",
    description: "Checkbox column and the floating bulk bar."
  },
  {
    name: "bulkActions",
    type: "(rows) => ReactNode",
    description: "Buttons in the bulk bar; use DataTableAction."
  },
  {
    name: "virtualHeight",
    type: "number",
    description: "Scroll every row in a box this tall instead of paging."
  },
  {
    name: "pageSize",
    type: "number",
    default: "8",
    description: "Rows per page when not virtual."
  },
  {
    name: "loading",
    type: "boolean",
    default: "false",
    description: "Skeleton rows in place of data."
  },
  {
    name: "initialSorting",
    type: "ReadonlyArray<{ id: string; desc: boolean }>",
    description: "Starting sort, like newest first."
  },
  {
    name: "initialHidden",
    type: "readonly string[]",
    description: "Column ids hidden until shown from the Columns menu."
  },
  {
    name: "preferences",
    type: "{ sorting, hidden, sort, hide }",
    description: "Keep sorting and hidden columns in your own store, such as saved user settings."
  },
  { name: "className", type: "string", description: "Classes for the table's section." },
  {
    name: "tone",
    type: "\"default\" | \"danger\"",
    default: "\"default\"",
    description: "DataTableAction: danger tints the label red."
  }
] as const

export default function DataTablePage() {
  return (
    <>
      <Section title="Invoices">
        <Preview height="xl" className="block p-4 sm:p-6" example={invoices} />
      </Section>

      <Section
        title="Ten thousand rows"
        lead="Only the visible rows render."
      >
        <Preview height="xl" className="block p-4 sm:p-6" example={tenThousandRows} />
      </Section>

      <Section title="Loading">
        <Preview height="xl" className="block p-4 sm:p-6" example={loading} />
      </Section>

      <Section title="Empty">
        <Preview height="lg" className="block p-4 sm:p-6" example={empty} />
      </Section>

      <Section
        title="Keyboard"
        lead="Active while focus is in the table."
      >
        <ul className="overflow-hidden rounded-xl shadow-hairline">
          {SHORTCUTS.map((shortcut) => (
            <li
              key={shortcut.does}
              className="flex h-12 items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
            >
              {shortcut.keys.map((key) => <Kbd key={key}>{key}</Kbd>)}
              <span className="text-[15px] text-fg">{shortcut.does}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
