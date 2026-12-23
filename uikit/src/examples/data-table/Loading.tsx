import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { DataTable, dataTableColumns } from "@envoyos/tide-ui/data-table"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"

import { type Payment, PAYMENTS } from "../../docs/samples/team.ts"

const STATUS: Record<
  Payment["status"],
  { readonly label: string; readonly tone: "info" | "live" | "neutral" | "danger" }
> = {
  paid: { label: "Paid", tone: "live" },
  pending: { label: "Pending", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" }
}

const helper = dataTableColumns<Payment>()

const COLUMNS = helper.columns([
  helper.accessor("id", {
    header: "Invoice",
    cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>
  }),
  helper.accessor("customer", { header: "Customer" }),
  helper.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => (
      <Badge tone={STATUS[getValue()].tone} size="sm">
        {STATUS[getValue()].label}
      </Badge>
    )
  }),
  helper.accessor("amount", {
    header: "Amount",
    sortFn: "basic",
    cell: ({ getValue }) => <span className="tabular">${getValue().toLocaleString("en-US")}</span>
  })
])

const getRowId = (row: Payment) => row.id

export default function Loading() {
  const [loading, setLoading] = useState(true)
  const toggle = useCallback((checked: boolean) => setLoading(checked), [])
  return (
    <div className="flex w-full flex-col gap-4">
      <Label className="flex items-center gap-3 self-start">
        <Switch checked={loading} onCheckedChange={toggle} />
        Loading
      </Label>
      <DataTable
        data={PAYMENTS}
        columns={COLUMNS}
        getRowId={getRowId}
        label="Invoices, loading"
        loading={loading}
        pageSize={6}
      />
    </div>
  )
}
