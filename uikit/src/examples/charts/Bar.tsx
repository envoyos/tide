import { Chart, ChartCard, type ChartSeries } from "@envoyos/tide-ui/chart"

import { PAYMENTS, TRAFFIC } from "../../docs/samples/team.ts"

const formatNumber = (value: number) => value.toLocaleString()
const formatMoney = (value: number) => `$${value.toLocaleString()}`

const MONTH_LABELS = TRAFFIC.map((month) => month.month)

const SIGNUP_SERIES: ReadonlyArray<ChartSeries> = [
  { key: "signups", label: "Signups", values: TRAFFIC.map((month) => month.signups), color: "leaf" }
]
const SIGNUP_TOTAL = TRAFFIC.reduce((sum, month) => sum + month.signups, 0)

const METHODS = ["card", "bank", "paypal"] as const
const METHOD_LABELS = ["Card", "Bank transfer", "PayPal"]
const METHOD_VALUES = METHODS.map((method) =>
  PAYMENTS.filter((payment) => payment.method === method && payment.status === "paid").reduce(
    (sum, payment) => sum + payment.amount,
    0
  )
)
const METHOD_SERIES: ReadonlyArray<ChartSeries> = [
  { key: "revenue", label: "Revenue", values: METHOD_VALUES, color: "sky" }
]
const METHOD_TOTAL = METHOD_VALUES.reduce((sum, value) => sum + value, 0)

export default function Bar() {
  return (
    <div className="grid w-full gap-4">
      <ChartCard title="Monthly signups" value={formatNumber(SIGNUP_TOTAL)} delta="+21.6%">
        <Chart
          type="bar"
          labels={MONTH_LABELS}
          series={SIGNUP_SERIES}
          label="Signups per month, last 12 months"
          format={formatNumber}
          height={220}
        />
      </ChartCard>
      <ChartCard title="Revenue by payment method" value={formatMoney(METHOD_TOTAL)} delta="+5.1%">
        <Chart
          type="bar"
          labels={METHOD_LABELS}
          series={METHOD_SERIES}
          label="Paid revenue by payment method"
          format={formatMoney}
          height={220}
        />
      </ChartCard>
    </div>
  )
}
