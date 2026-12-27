/**
 * The 30-day spend chart and the per-role cost table.
 * @stability unstable
 * @since 0.0.1
 */
import type { SpendRow } from "@envoyos/tide-domain/api/ModelsApi"
import { makeFormat } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@envoyos/tide-ui/table"
import { StackedColumns, type StackedSeries } from "@envoyos/tide-ui/tide/charts/stacked-columns"
import { useMemo } from "react"

import { useNow } from "../../../hooks/useNow.ts"
import { dollars, spendByDay, spendByRole } from "../model/ai.ts"

const DAYS = 30

const SERIES: ReadonlyArray<StackedSeries> = [
  { slot: 1, label: "Drafting" },
  { slot: 2, label: "Classification" },
  { slot: 3, label: "Other" }
]

/**
 * The last 30 days of spend as a column a day, split by role, then each role's calls and cost over them.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function SpendByDay({ rows }: { readonly rows: ReadonlyArray<SpendRow> }) {
  const now = useNow(60_000)
  const format = useFormat()
  // Spend days are UTC days, so they are named in UTC on the owner's locale.
  const days = useMemo(() => makeFormat({ ...format.settings, timeZone: "UTC" }), [format.settings])
  const today = new Date(now).toISOString().slice(0, 10)

  const columns = useMemo(() =>
    spendByDay(rows, DAYS, Date.parse(today)).map(({ day, parts }) => {
      const date = Date.parse(`${day}T00:00:00Z`)
      return { key: day, label: days.date(date, { weekday: true }), tick: days.date(date), parts }
    }), [days, rows, today])
  const roles = useMemo(() => spendByRole(rows), [rows])

  if (rows.length === 0) {
    return <p className="py-5 text-[14px] text-fg-muted">Nothing spent in the last 30 days.</p>
  }

  return (
    <div className="flex flex-col gap-5 py-4">
      <StackedColumns columns={columns} series={SERIES} label="Spend by day, the last 30 days" format={dollars} />
      <Table className="text-[14px]">
        <TableHeader>
          <TableRow>
            <TableHead>Role</TableHead>
            <TableHead numeric>Calls</TableHead>
            <TableHead numeric>Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {roles.map((row) => (
            <TableRow key={row.role}>
              <TableCell className="capitalize">{row.role}</TableCell>
              <TableCell numeric>{format.number(row.calls)}</TableCell>
              <TableCell numeric>{dollars(row.costMicros)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
