import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { useHotkey } from "@tanstack/react-hotkeys"
import { useDebouncedValue } from "@tanstack/react-pacer/debouncer"
import {
  type ColumnVisibilityState,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  useTable
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"

import { AnimatePresence, MotionConfig } from "motion/react"

import { DataTableBody } from "./data-table/body.tsx"
import { BulkBar } from "./data-table/bulk-bar.tsx"
import { type DataTableColumns, dataTableFeatures, type DataTableRow } from "./data-table/features.ts"
import { DataTableHeader } from "./data-table/header.tsx"
import { QueryContext } from "./data-table/highlight.tsx"
import { selectionColumn } from "./data-table/selection-column.tsx"
import { DataTableToolbar } from "./data-table/toolbar.tsx"
import { useScrollEdges } from "./data-table/use-scroll-edges.ts"
import { useTableFocus } from "./data-table/use-table-focus.ts"
import { Empty } from "./empty.tsx"
import { numbers } from "./format.ts"
import { useHaptics } from "./haptics.tsx"
import { cn } from "./lib/cn.ts"
import { Pagination } from "./pagination.tsx"

export { DataTableAction } from "./data-table/bulk-bar.tsx"
export {
  type DataTableCellContext,
  type DataTableColumns,
  dataTableColumns,
  type DataTableFeatures,
  dataTableFeatures,
  type DataTableRow
} from "./data-table/features.ts"
export { Highlight } from "./data-table/highlight.tsx"

const ROW_HEIGHT = 56
/** A phone card's first guess before it is measured: title plus four label lines. */
const CARD_HEIGHT = 168
const PHONE = "(max-width: 639px)"

export type DataTableProps<TData extends RowData> = {
  readonly data: ReadonlyArray<TData>
  readonly columns: DataTableColumns<TData>
  readonly getRowId: (row: TData) => string
  /** Names the table for screen readers. */
  readonly label: string
  readonly searchPlaceholder?: string
  /** `false` drops the search and the row count, for a short table that reads at a glance. */
  readonly searchable?: boolean
  /** Renders in the floating bar while rows are selected. */
  readonly bulkActions?: (rows: ReadonlyArray<DataTableRow<TData>>) => ReactNode
  /** Virtualize every row in a scroller this tall instead of paginating. */
  readonly virtualHeight?: number
  readonly pageSize?: number
  readonly loading?: boolean
  readonly preferences?: {
    readonly sorting: ReadonlyArray<{ readonly id: string; readonly desc: boolean }> | undefined
    readonly hidden: ReadonlyArray<string> | undefined
    readonly sort: (next: SortingState) => void
    readonly hide: (next: ReadonlyArray<string>) => void
  }
  readonly initialSorting?: ReadonlyArray<{ readonly id: string; readonly desc: boolean }>
  readonly initialHidden?: ReadonlyArray<string>
  readonly toolbar?: ReactNode
  readonly className?: string
} & DataTableSelection<TData>

/** Selection adds a checkbox column and the bulk-action bar. */
export type DataTableSelection<TData extends RowData> =
  | { readonly selectable?: false; readonly rowLabel?: (row: TData) => string }
  | {
    readonly selectable: true
    /** The row's name for its checkbox ("Select INV-204"), such as the invoice's number. Pass a stable function. */
    readonly rowLabel: (row: TData) => string
  }

/**
 * Sorting, debounced search, column visibility, selection, pagination or virtual scroll. Keys work while
 * focus is in the table: / search, j and k move, x selects, Escape clears.
 */
export function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  label,
  searchPlaceholder = "Search",
  searchable = true,
  selectable = false,
  rowLabel,
  bulkActions,
  virtualHeight,
  pageSize = 8,
  loading = false,
  preferences,
  initialSorting,
  initialHidden,
  toolbar,
  className
}: DataTableProps<TData>) {
  const haptic = useHaptics()
  const root = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState("")
  const [debounced, debouncer] = useDebouncedValue(query, { wait: 180 }, (state) => ({
    isPending: state.isPending
  }))
  const [localSorting, setSorting] = useState<SortingState>(() =>
    (initialSorting ?? []).map((sort) => ({ id: sort.id, desc: sort.desc }))
  )
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [localVisibility, setColumnVisibility] = useState<ColumnVisibilityState>(() =>
    Object.fromEntries((initialHidden ?? []).map((id) => [id, false]))
  )
  const sorting = useMemo(() => preferences?.sorting?.map((item) => ({ ...item })) ?? localSorting, [
    preferences?.sorting,
    localSorting
  ])
  const columnVisibility = useMemo(
    () => preferences?.hidden ? Object.fromEntries(preferences.hidden.map((id) => [id, false])) : localVisibility,
    [preferences?.hidden, localVisibility]
  )
  const [page, setPage] = useState<PaginationState>({ pageIndex: 0, pageSize })
  const [focused, setFocused] = useState(-1)
  const active = useTableFocus(root)
  const edges = useScrollEdges(scroller)

  const allColumns = useMemo(
    () => (selectable && rowLabel ? [selectionColumn(rowLabel), ...columns] : columns),
    [columns, rowLabel, selectable]
  )
  const rows = useMemo(() => [...data], [data])
  const virtual = virtualHeight !== undefined
  const pagination = useMemo(
    () => (virtual ? { pageIndex: 0, pageSize: Math.max(rows.length, 1) } : page),
    [page, rows.length, virtual]
  )
  const state = useMemo(
    () => ({ sorting, rowSelection, columnVisibility, pagination, globalFilter: debounced }),
    [columnVisibility, debounced, pagination, rowSelection, sorting]
  )

  const table = useTable({
    features: dataTableFeatures,
    columns: allColumns,
    data: rows,
    getRowId,
    state,
    onSortingChange: preferences
      ? (next) => preferences.sort(typeof next === "function" ? next(sorting) : next)
      : setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: preferences ?
      (next) => {
        const visibility = typeof next === "function" ? next(columnVisibility) : next
        preferences.hide(Object.keys(visibility).filter((id) => visibility[id] === false))
      } :
      setColumnVisibility,
    onPaginationChange: setPage,
    globalFilterFn: "includesString",
    enableRowSelection: selectable
  })

  const visibleRows = table.getRowModel().rows
  const filteredCount = table.getFilteredRowModel().rows.length
  // Rows the search hides stay out of the count and the bulk actions.
  const selected = table.getFilteredSelectedRowModel().rows

  // TanStack Virtual returns fresh functions each render by design; the table reads them per render.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: virtual ? visibleRows.length : 0,
    getScrollElement: () => scroller.current,
    estimateSize: () => (matchMedia(PHONE).matches ? CARD_HEIGHT : ROW_HEIGHT),
    overscan: 8
  })
  const items = virtualizer.getVirtualItems()
  const drawn = virtual ?
    {
      rows: items.flatMap((item) => {
        const row = visibleRows[item.index]
        return row ? [{ row, index: item.index }] : []
      }),
      virtual: {
        padTop: items[0]?.start ?? 0,
        padBottom: virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0),
        measure: virtualizer.measureElement
      }
    } :
    { rows: visibleRows.map((row, index) => ({ row, index })), virtual: null }

  const reveal = useCallback(
    (index: number) => {
      if (virtual) {
        virtualizer.scrollToIndex(index, { align: "auto" })
        return
      }
      scroller.current
        ?.querySelector(`[data-row-index="${index}"]`)
        ?.scrollIntoView({ block: "nearest" })
    },
    [virtual, virtualizer]
  )

  const move = useCallback(
    (step: number) => {
      setFocused((current) => {
        const next = Math.min(Math.max(current + step, 0), visibleRows.length - 1)
        reveal(next)
        return next
      })
    },
    [reveal, visibleRows.length]
  )

  // Every table on a page registers these; only the one holding focus is enabled.
  useHotkey("/", () => search.current?.focus(), { enabled: active && searchable, conflictBehavior: "allow" })
  useHotkey("J", () => move(1), { enabled: active, conflictBehavior: "allow" })
  useHotkey("K", () => move(-1), { enabled: active, conflictBehavior: "allow" })
  useHotkey(
    "X",
    () => {
      const row = visibleRows[focused]
      if (selectable && row) {
        row.toggleSelected()
        haptic("selection")
      }
    },
    { enabled: active, conflictBehavior: "allow" }
  )
  useHotkey(
    "Escape",
    () => {
      if (query) {
        setQuery("")
        return
      }
      table.resetRowSelection()
      setFocused(-1)
    },
    { enabled: active, ignoreInputs: false, conflictBehavior: "allow" }
  )

  const onQuery = useCallback((next: string) => {
    setQuery(next)
    setFocused(-1)
  }, [])
  const clearSelection = useCallback(() => table.resetRowSelection(), [table])
  // The bar unmounts once nothing is selected; keep keyboard focus in the table instead of dropping it on the page.
  const selectedCount = selected.length
  useEffect(() => {
    if (selectedCount === 0 && bar.current?.contains(document.activeElement)) {
      root.current?.focus()
    }
  }, [selectedCount])
  const onPageChange = useCallback((next: number) => table.setPageIndex(next - 1), [table])
  const pageCount = table.getPageCount()
  const start = page.pageIndex * page.pageSize
  const scrollStyle = useMemo(
    () => (virtual ? { height: virtualHeight } : undefined),
    [virtual, virtualHeight]
  )

  return (
    <QueryContext value={debounced}>
      {/* Reduced motion keeps the fades and drops the slide, scale and arrow spin. */}
      <MotionConfig reducedMotion="user">
        <section
          aria-label={label}
          ref={root}
          data-shortcut-table=""
          tabIndex={-1}
          className={cn("relative flex w-full flex-col gap-3 outline-none", className)}
        >
          <DataTableToolbar
            table={table}
            search={searchable ?
              {
                ref: search,
                query,
                placeholder: searchPlaceholder,
                pending: debouncer.state.isPending,
                active,
                onQuery
              } :
              null}
          >
            {toolbar}
          </DataTableToolbar>

          <div className="relative overflow-hidden rounded-xl bg-bg shadow-card">
            <div
              ref={scroller}
              data-overflow-start={edges.start || undefined}
              data-overflow-end={edges.end || undefined}
              style={scrollStyle}
              className={cn(
                "overflow-x-auto overscroll-contain transition-[padding] duration-300 ease-snappy",
                "data-overflow-start:[--fade-l:32px] data-overflow-end:[--fade-r:32px] [mask-image:linear-gradient(to_right,transparent,#000_var(--fade-l,0px),#000_calc(100%-var(--fade-r,0px)),transparent)]",
                virtual && "overflow-y-auto",
                selectable && selected.length > 0 && "pb-16"
              )}
            >
              {/* Phones stack each row into a card: the same table, laid out as blocks. A display other than the
                  table ones strips the implicit roles in Safari, so every part names its role. */}
              <table
                role="table"
                aria-busy={loading || undefined}
                className="w-full border-separate border-spacing-0 text-left text-[15px] max-sm:block sm:min-w-[640px]"
              >
                <DataTableHeader table={table} />
                <DataTableBody
                  table={table}
                  drawn={drawn}
                  focused={focused}
                  selectable={selectable}
                  loading={loading}
                />
              </table>
              {!loading && visibleRows.length === 0 ?
                (
                  <Empty
                    title={debounced ? "No matches" : "Nothing here yet"}
                    description={debounced ? `Nothing matches “${debounced}”.` : undefined}
                  />
                ) :
                null}
            </div>

            <AnimatePresence>
              {selectable && selected.length > 0 ?
                (
                  <BulkBar key="bulk" ref={bar} count={selected.length} onClear={clearSelection}>
                    {bulkActions?.(selected)}
                  </BulkBar>
                ) :
                null}
            </AnimatePresence>
          </div>

          {!virtual && pageCount > 1 ?
            (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-fg-muted tabular">
                  {`${numbers.number(start + 1)}–${numbers.number(Math.min(start + page.pageSize, filteredCount))} of ${
                    numbers.number(filteredCount)
                  }`}
                </span>
                <Pagination
                  page={page.pageIndex + 1}
                  pageCount={pageCount}
                  onPageChange={onPageChange}
                />
              </div>
            ) :
            null}
        </section>
      </MotionConfig>
    </QueryContext>
  )
}
