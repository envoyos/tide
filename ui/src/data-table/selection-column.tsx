import { useCallback } from "react"

import type { CellContext, HeaderContext, RowData } from "@tanstack/react-table"

import { Checkbox } from "../checkbox.tsx"
import { dataTableColumns, type DataTableFeatures } from "./features.ts"

// Acts on the current page only, so the owner never selects rows they have not seen. A virtual table's
// page is every filtered row.
function SelectAll<TData extends RowData>({
  table
}: HeaderContext<DataTableFeatures, TData, unknown>) {
  const all = table.getIsAllPageRowsSelected()
  const some = table.getIsSomePageRowsSelected()
  const paginated = table.getPageCount() > 1
  const toggle = useCallback(
    (checked: boolean | "indeterminate") => table.toggleAllPageRowsSelected(checked === true),
    [table]
  )
  return (
    <Checkbox
      aria-label={paginated ? "Select all rows on this page" : "Select all rows"}
      checked={all ? true : some ? "indeterminate" : false}
      onCheckedChange={toggle}
    />
  )
}

function SelectRow<TData extends RowData>(
  { row, label }: CellContext<DataTableFeatures, TData, unknown> & { readonly label: string }
) {
  const toggle = useCallback(
    (checked: boolean | "indeterminate") => row.toggleSelected(checked === true),
    [row]
  )
  return (
    <Checkbox
      aria-label={`Select ${label}`}
      checked={row.getIsSelected()}
      onCheckedChange={toggle}
      disabled={!row.getCanSelect()}
    />
  )
}

/** The checkbox column of a selectable table, each row's named "Select <rowLabel>" for screen readers. */
export function selectionColumn<TData extends RowData>(rowLabel: (row: TData) => string) {
  return dataTableColumns<TData>().display({
    id: "select",
    header: SelectAll,
    cell: (context) => <SelectRow {...context} label={rowLabel(context.row.original)} />,
    enableSorting: false,
    enableHiding: false,
    enableGlobalFilter: false
  })
}
