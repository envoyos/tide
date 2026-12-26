import type { ReactNode } from "react"

import type { RowData } from "@tanstack/react-table"

import { ArrowUpIcon } from "lucide-react"
import { motion } from "motion/react"

import { cn } from "../lib/cn.ts"
import { spring } from "../lib/motion.ts"
import type { AnyHeader, AnyTable } from "./features.ts"

const ARROW_UP = { rotate: 0, opacity: 1 } as const
const ARROW_DOWN = { rotate: 180, opacity: 1 } as const
const ARROW_IDLE = { rotate: 0, opacity: 0 } as const

function SortableHeader<TData extends RowData>({
  header,
  children
}: {
  readonly header: AnyHeader<TData>
  readonly children: ReactNode
}) {
  const sorted = header.column.getIsSorted()
  const toggle = header.column.getToggleSortingHandler()
  return (
    <button
      type="button"
      onClick={toggle}
      className="group/sort -mx-1.5 inline-flex h-7 items-center gap-1 rounded-sm px-1.5 transition-colors hover:text-ink focus-ring"
    >
      {children}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={sorted === "asc" ? ARROW_UP : sorted === "desc" ? ARROW_DOWN : ARROW_IDLE}
        transition={spring.snappy}
        className="grid size-4 place-items-center group-hover/sort:opacity-60!"
      >
        <ArrowUpIcon className="size-3.5" strokeWidth={2.25} />
      </motion.span>
    </button>
  )
}

/** The column headers: a row on a desktop, a sort bar on a phone. */
export function DataTableHeader<TData extends RowData>({ table }: { readonly table: AnyTable<TData> }) {
  return (
    <thead
      role="rowgroup"
      className="sticky top-0 z-10 max-sm:block max-sm:bg-bg-2/90 max-sm:shadow-[inset_0_-1px_0_var(--color-border)] max-sm:backdrop-blur-md"
    >
      {table.getHeaderGroups().map((group) => (
        <tr
          key={group.id}
          role="row"
          className="max-sm:flex max-sm:h-11 max-sm:items-center max-sm:gap-x-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)] max-sm:[scrollbar-width:none]"
        >
          {group.headers.map((header) => {
            const sorted = header.column.getIsSorted()
            return (
              <th
                key={header.id}
                role="columnheader"
                scope="col"
                aria-sort={sorted === "asc"
                  ? "ascending"
                  : sorted === "desc"
                  ? "descending"
                  : undefined}
                className={cn(
                  "h-10 bg-bg-2/90 px-3 text-[12px] sm:first:pl-4 sm:last:pr-4 font-semibold whitespace-nowrap text-fg-subtle shadow-[inset_0_-1px_0_var(--color-border)] backdrop-blur-md",
                  // On phones the header row is a sort bar: the select-all box, then the sortable columns.
                  "max-sm:flex max-sm:h-8 max-sm:shrink-0 max-sm:items-center max-sm:bg-transparent max-sm:px-0 max-sm:shadow-none max-sm:backdrop-blur-none",
                  header.column.id === "select" && "w-12 pr-0 max-sm:w-auto max-sm:pr-1",
                  // A column with no sort control has no place in the sort bar, but its cells still need a header.
                  header.column.id !== "select" && !header.column.getCanSort() && "max-sm:sr-only"
                )}
              >
                {header.isPlaceholder ? null : header.column.getCanSort() ?
                  (
                    <SortableHeader header={header}>
                      <table.FlexRender header={header} />
                    </SortableHeader>
                  ) :
                  <table.FlexRender header={header} />}
              </th>
            )
          })}
        </tr>
      ))}
    </thead>
  )
}
