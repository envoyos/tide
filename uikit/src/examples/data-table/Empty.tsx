import { DataTable, dataTableColumns } from "@envoyos/tide-ui/data-table"

import type { Payment } from "../../docs/samples/team.ts"

const helper = dataTableColumns<Payment>()

const COLUMNS = helper.columns([
  helper.accessor("id", { header: "Invoice" }),
  helper.accessor("customer", { header: "Customer" }),
  helper.accessor("status", { header: "Status" }),
  helper.accessor("amount", { header: "Amount" })
])

const getRowId = (row: Payment) => row.id

const NO_ROWS: ReadonlyArray<Payment> = []

export default function Empty() {
  return <DataTable data={NO_ROWS} columns={COLUMNS} getRowId={getRowId} label="Invoices, none yet" pageSize={6} />
}
