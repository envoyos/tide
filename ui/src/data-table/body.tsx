import { type ReactNode, useMemo } from "react"

import type { RowData } from "@tanstack/react-table"

import { cn } from "../lib/cn.ts"
import { SkeletonBox } from "../skeleton.tsx"
import { type AnyTable, columnLabel, type DataTableRow } from "./features.ts"

/**
 * How a cell sits in a phone card: the selection checkbox pinned top left, the first column as the
 * card's title, every other column as a label and value line.
 */
type CellRole = "select" | "title" | "field"

function cellRole(columnId: string, titleId: string | undefined): CellRole {
  return columnId === "select" ? "select" : columnId === titleId ? "title" : "field"
}

const CELL_ROLE: Record<CellRole, string> = {
  select:
    "w-12 pr-0 max-sm:absolute max-sm:top-3 max-sm:left-4 max-sm:flex max-sm:h-7 max-sm:w-auto max-sm:items-center max-sm:p-0",
  // The title column takes the width the others leave and truncates, down to a readable minimum, so
  // the table fits its card where it can and scrolls sideways only when it must.
  title:
    "sm:w-full sm:max-w-0 sm:min-w-[180px] sm:overflow-hidden sm:text-ellipsis max-sm:block max-sm:min-h-7 max-sm:min-w-0 max-sm:truncate max-sm:leading-7 max-sm:font-medium",
  field:
    "max-sm:flex max-sm:min-h-7 max-sm:items-center max-sm:justify-between max-sm:gap-4 max-sm:before:shrink-0 max-sm:before:text-[13px] max-sm:before:text-fg-muted max-sm:before:content-[attr(data-label)]"
}

// A component rather than an inline `<td>`, which jsx-a11y mistakes for an unlabelled control.
function BodyCell({
  label,
  className,
  children
}: {
  readonly label: string | undefined
  readonly className: string
  readonly children: ReactNode
}) {
  return (
    <td role="cell" data-label={label} className={className}>
      {children}
    </td>
  )
}

const ROW =
  "max-sm:relative max-sm:flex max-sm:flex-col max-sm:gap-0.5 max-sm:px-4 max-sm:py-3 max-sm:[&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
/** Room on the left of a phone card for the pinned checkbox. */
const SELECTABLE_ROW = "max-sm:pl-13"

const CELL =
  "h-14 px-3 whitespace-nowrap sm:first:pl-4 sm:last:pr-4 text-fg [tr+tr>&]:shadow-[inset_0_1px_0_var(--color-hairline)] max-sm:h-auto max-sm:px-0 max-sm:[tr+tr>&]:shadow-none"

const SKELETON_WIDTHS = ["62%", "48%", "70%", "40%", "56%", "66%"] as const

/** The rows drawn now; a virtual table draws those near the screen and stands in for the rest with space. */
export interface DrawnRows<TData extends RowData> {
  readonly rows: ReadonlyArray<{ readonly row: DataTableRow<TData>; readonly index: number }>
  /** A virtual table's: the space above and below its drawn rows, and the ref that measures each. */
  readonly virtual: {
    readonly padTop: number
    readonly padBottom: number
    readonly measure: (row: HTMLTableRowElement | null) => void
  } | null
}

/** The rows, or skeleton rows while `loading`. */
export function DataTableBody<TData extends RowData>({ table, drawn, focused, selectable, loading }: {
  readonly table: AnyTable<TData>
  readonly drawn: DrawnRows<TData>
  /** The index of the row the keyboard is on; -1 for none. */
  readonly focused: number
  readonly selectable: boolean
  readonly loading: boolean
}) {
  const titleId = table.getVisibleLeafColumns().find((column) => column.id !== "select")?.id
  const padTop = drawn.virtual?.padTop ?? 0
  const padBottom = drawn.virtual?.padBottom ?? 0
  const padTopStyle = useMemo(() => ({ height: padTop }), [padTop])
  const padBottomStyle = useMemo(() => ({ height: padBottom }), [padBottom])

  return (
    <tbody role="rowgroup" className="max-sm:block">
      {loading ?
        (
          SKELETON_WIDTHS.map((width, index) => (
            <tr
              key={width + String(index)}
              role="row"
              aria-hidden="true"
              className={cn(ROW, selectable && SELECTABLE_ROW)}
            >
              {table.getVisibleLeafColumns().map((column) => {
                const role = cellRole(column.id, titleId)
                return (
                  <td
                    key={column.id}
                    role="cell"
                    data-label={role === "field" ? columnLabel(column) : undefined}
                    className={cn(
                      CELL,
                      CELL_ROLE[role],
                      role === "title" && "max-sm:flex max-sm:items-center"
                    )}
                  >
                    <SkeletonBox
                      width={column.id === "select" ? 20 : role === "field" ? 72 : width}
                      height={12}
                    />
                  </td>
                )
              })}
            </tr>
          ))
        ) :
        (
          <>
            {padTop > 0 ? <tr aria-hidden="true" style={padTopStyle} /> : null}
            {drawn.rows.map(({ row, index }) => (
              <tr
                key={row.id}
                role="row"
                ref={drawn.virtual?.measure}
                data-index={index}
                data-row-index={index}
                data-selected={row.getIsSelected() || undefined}
                data-focused={index === focused || undefined}
                className={cn(
                  ROW,
                  selectable && SELECTABLE_ROW,
                  "group/row transition-colors duration-100 hover:bg-hover data-focused:bg-hover data-selected:bg-accent-50 data-selected:hover:bg-accent-100/70"
                )}
              >
                {row.getVisibleCells().map((cell, cellIndex) => {
                  const role = cellRole(cell.column.id, titleId)
                  return (
                    <BodyCell
                      key={cell.id}
                      label={role === "field" ? columnLabel(cell.column) : undefined}
                      className={cn(
                        CELL,
                        CELL_ROLE[role],
                        // The focused row's accent bar; phones show focus with the row fill alone.
                        cellIndex === 0 &&
                          "relative before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-accent before:opacity-0 before:transition-opacity group-data-focused/row:before:opacity-100 max-sm:before:hidden"
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </BodyCell>
                  )
                })}
              </tr>
            ))}
            {padBottom > 0 ? <tr aria-hidden="true" style={padBottomStyle} /> : null}
          </>
        )}
    </tbody>
  )
}
