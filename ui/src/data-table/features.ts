// What a data table can do, and the types that follow from it.
import {
  type CellContext,
  type ColumnDef,
  columnFilteringFeature,
  type ColumnHelper,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  type Header,
  type ReactTable,
  type Row,
  type RowData,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures
} from "@tanstack/react-table"

export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    basic: sortFn_basic,
    datetime: sortFn_datetime
  },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  columnVisibilityFeature,
  rowSelectionFeature,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel()
})

export type DataTableFeatures = typeof dataTableFeatures
export type DataTableRow<TData extends RowData> = Row<DataTableFeatures, TData>
export type DataTableCellContext<TData extends RowData, TValue = unknown> = CellContext<
  DataTableFeatures,
  TData,
  TValue
>
// oxlint-disable-next-line typescript/no-explicit-any -- mirrors ColumnHelper.columns, which mixes value types.
type AnyColumn<T extends RowData> = ColumnDef<DataTableFeatures, T, any>
export type DataTableColumns<TData extends RowData> = ReadonlyArray<AnyColumn<TData>>

export function dataTableColumns<TData extends RowData>(): ColumnHelper<DataTableFeatures, TData> {
  return createColumnHelper<DataTableFeatures, TData>()
}

export type AnyTable<TData extends RowData> = ReactTable<DataTableFeatures, TData>
export type AnyHeader<TData extends RowData> = Header<DataTableFeatures, TData, unknown>

export function columnLabel<TData extends RowData>(column: AnyHeader<TData>["column"]): string {
  return typeof column.columnDef.header === "string" ? column.columnDef.header : column.id
}
