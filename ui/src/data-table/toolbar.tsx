import { type ChangeEvent, type ReactNode, type RefObject, useCallback } from "react"

import type { RowData } from "@tanstack/react-table"

import { Columns3Icon, SearchIcon, XIcon } from "lucide-react"
import { TextMorph } from "torph/react"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from "../dropdown-menu.tsx"
import { numbers } from "../format.ts"
import { Kbd } from "../kbd.tsx"
import { Spinner } from "../spinner.tsx"
import { type AnyTable, columnLabel } from "./features.ts"

/** The search as the toolbar shows it. */
export interface TableSearch {
  readonly ref: RefObject<HTMLInputElement | null>
  readonly query: string
  readonly placeholder: string
  /** The last keys typed haven't reached the rows yet. */
  readonly pending: boolean
  /** The table holds focus, so its "/" key is on. */
  readonly active: boolean
  readonly onQuery: (query: string) => void
}

function SearchField({ search }: { readonly search: TableSearch }) {
  const { active, onQuery, pending, placeholder, query, ref } = search
  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => onQuery(event.target.value), [onQuery])
  const clear = useCallback(() => {
    onQuery("")
    ref.current?.focus()
  }, [onQuery, ref])

  return (
    <label className="flex h-10 min-w-0 basis-full items-center gap-2 rounded-md bg-field px-3 sm:flex-1 transition-[background-color,box-shadow] duration-150 focus-within:bg-bg focus-within:shadow-[inset_0_0_0_1px_var(--color-hairline),var(--shadow-focus)] sm:max-w-[320px]">
      {pending ?
        <Spinner size={16} className="text-icon" /> :
        <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-icon" />}
      <input
        ref={ref}
        data-table-search={active ? "" : undefined}
        value={query}
        onChange={change}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-fg-subtle"
      />
      {query ?
        (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="grid size-6 place-items-center rounded-full text-icon transition-colors hover:bg-field-2 hover:text-ink focus-ring"
          >
            <XIcon aria-hidden="true" className="size-3.5" />
          </button>
        ) :
        (
          // A touch screen has no "/" key to press, so the hint shows only with a fine pointer.
          <Kbd size="sm" variant="soft" className="pointer-coarse:hidden">
            /
          </Kbd>
        )}
    </label>
  )
}

/** The search with its row count, the caller's own controls, and the menu that shows and hides columns. */
export function DataTableToolbar<TData extends RowData>({ table, search, children }: {
  readonly table: AnyTable<TData>
  readonly search: TableSearch | null
  readonly children: ReactNode
}) {
  const filteredCount = table.getFilteredRowModel().rows.length
  const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide())
  const onColumnToggle = useCallback(
    (checked: boolean, details: { readonly value: string }) =>
      table.getColumn(details.value)?.toggleVisibility(checked),
    [table]
  )

  if (search === null && children === undefined && hideable.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      {search === null ?
        null :
        (
          <>
            <SearchField search={search} />
            <span className="px-1 text-sm text-fg-muted tabular">
              <TextMorph>
                {`${numbers.number(filteredCount)} ${filteredCount === 1 ? "row" : "rows"}`}
              </TextMorph>
            </span>
          </>
        )}
      <div className="ml-auto flex items-center gap-2">
        {children}
        {hideable.length > 0 ?
          (
            <DropdownMenu onCheckedChange={onColumnToggle}>
              <DropdownMenuTrigger variant="secondary" size="sm">
                <Columns3Icon aria-hidden="true" />
                Columns
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                  {hideable.map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      value={column.id}
                      checked={column.getIsVisible()}
                    >
                      {columnLabel(column)}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) :
          null}
      </div>
    </div>
  )
}
