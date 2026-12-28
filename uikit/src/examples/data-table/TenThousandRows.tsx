import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import { DataTable, dataTableColumns, Highlight } from "@envoyos/tide-ui/data-table"
import { BanknoteIcon, CreditCardIcon, type LucideIcon, WalletIcon } from "@envoyos/tide-ui/icons"

import { type Payment, PAYMENTS } from "../../docs/samples/team.ts"

interface InvoiceRow extends Payment {
  readonly issued: number
}

const STATUS: Record<
  Payment["status"],
  { readonly label: string; readonly tone: "info" | "live" | "neutral" | "danger" }
> = {
  paid: { label: "Paid", tone: "live" },
  pending: { label: "Pending", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
  refunded: { label: "Refunded", tone: "neutral" }
}

const METHOD: Record<Payment["method"], { readonly label: string; readonly Icon: LucideIcon }> = {
  card: { label: "Card", Icon: CreditCardIcon },
  bank: { label: "Bank transfer", Icon: BanknoteIcon },
  paypal: { label: "PayPal", Icon: WalletIcon }
}

const DAY = 86_400_000
const LATEST = Date.UTC(2026, 11, 9)

const formatDate = (issued: number) =>
  new Date(issued).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })

const formatAmount = (amount: number) => `$${amount.toLocaleString("en-US")}`

const COUNT = 10_000

// Ten thousand rows built from the sample payments, each a few hours older than the one before.
const ROWS: ReadonlyArray<InvoiceRow> = Array.from(
  { length: Math.ceil(COUNT / PAYMENTS.length) },
  (_, round) =>
    PAYMENTS.map((base, offset) => {
      const index = round * PAYMENTS.length + offset
      return {
        ...base,
        id: `INV-${20_000 - index}`,
        amount: base.amount + (index * 37) % 500,
        issued: LATEST - index * DAY / 4
      }
    })
).flat().slice(0, COUNT)

const HIDDEN = ["method"] as const

const helper = dataTableColumns<InvoiceRow>()

const COLUMNS = helper.columns([
  helper.accessor("id", {
    header: "Invoice",
    cell: ({ row }) => (
      <span className="block truncate font-medium" title={row.original.id}>
        <Highlight text={row.original.id} />
      </span>
    )
  }),
  helper.accessor("customer", {
    header: "Customer",
    cell: ({ row }) => (
      <span className="flex items-center gap-2 text-fg-muted">
        <Avatar name={row.original.customer} size="xs" />
        <Highlight text={row.original.customer} />
      </span>
    )
  }),
  helper.accessor("method", {
    header: "Method",
    cell: ({ getValue }) => {
      const { label, Icon } = METHOD[getValue()]
      return (
        <span className="flex items-center gap-2 text-fg-muted">
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </span>
      )
    }
  }),
  helper.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => {
      const status = STATUS[getValue()]
      return (
        <Badge tone={status.tone} dot={getValue() === "pending" ? "pulse" : false} size="sm">
          {status.label}
        </Badge>
      )
    }
  }),
  helper.accessor("issued", {
    header: "Issued",
    sortFn: "basic",
    enableGlobalFilter: false,
    cell: ({ getValue }) => <span className="text-fg-muted tabular">{formatDate(getValue())}</span>
  }),
  helper.accessor("amount", {
    header: "Amount",
    sortFn: "basic",
    enableGlobalFilter: false,
    cell: ({ getValue }) => <span className="tabular">{formatAmount(getValue())}</span>
  })
])

const getRowId = (row: InvoiceRow) => row.id

const INITIAL_SORT = [{ id: "issued", desc: true }] as const

export default function TenThousandRows() {
  return (
    <DataTable
      data={ROWS}
      columns={COLUMNS}
      getRowId={getRowId}
      label="Ten thousand generated invoices"
      searchPlaceholder="Search 10,000 invoices"
      selectable
      rowLabel={getRowId}
      initialSorting={INITIAL_SORT}
      initialHidden={HIDDEN}
      virtualHeight={480}
    />
  )
}
