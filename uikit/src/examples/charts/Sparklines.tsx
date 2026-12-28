import { type ChartColor, Sparkline } from "@envoyos/tide-ui/chart"
import { LogOutIcon, type LucideIcon, MousePointerClickIcon, UserPlusIcon, UsersIcon } from "@envoyos/tide-ui/icons"

import { TRAFFIC } from "../../docs/samples/team.ts"

interface Spark {
  readonly title: string
  readonly Icon: LucideIcon
  readonly color: ChartColor
  readonly values: ReadonlyArray<number>
  readonly format: (value: number) => string
  /** Whether a rise is good news, so the change is colored by what it means, not by its sign. */
  readonly better: "up" | "down"
}

const SPARKS: ReadonlyArray<Spark> = [
  {
    title: "Visitors",
    Icon: UsersIcon,
    color: "accent",
    values: TRAFFIC.map((month) => month.visitors),
    format: (value) => `${(value / 1000).toFixed(1)}K`,
    better: "up"
  },
  {
    title: "Signups",
    Icon: UserPlusIcon,
    color: "sky",
    values: TRAFFIC.map((month) => month.signups),
    format: (value) => value.toLocaleString("en"),
    better: "up"
  },
  {
    title: "Conversion",
    Icon: MousePointerClickIcon,
    color: "leaf",
    values: TRAFFIC.map((month) => (month.signups / month.visitors) * 100),
    format: (value) => `${value.toFixed(1)}%`,
    better: "up"
  },
  {
    title: "Bounce rate",
    Icon: LogOutIcon,
    color: "ember",
    values: [48, 47, 49, 46, 45, 46, 44, 43, 44, 42, 42, 41],
    format: (value) => `${value}%`,
    better: "down"
  }
]

/** The last month against the one before, as a signed percentage. */
function change(values: ReadonlyArray<number>): number {
  const last = values.at(-1) ?? 0
  const previous = values.at(-2) ?? 0
  return previous === 0 ? 0 : ((last - previous) / previous) * 100
}

const formatChange = (value: number) => `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(1)}%`

function SparkCard({ spark }: { readonly spark: Spark }) {
  const delta = change(spark.values)
  const good = spark.better === "up" ? delta >= 0 : delta <= 0
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-bg p-4 shadow-card">
      <span className="flex items-center gap-2 text-[13px] font-medium text-fg-muted">
        <spark.Icon aria-hidden="true" className="size-4 text-icon" />
        {spark.title}
      </span>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-2xl font-semibold tracking-[-0.03em] whitespace-nowrap text-ink tabular">
          {spark.format(spark.values.at(-1) ?? 0)}
        </span>
        <span className={good ? "text-[13px] font-semibold text-valid-fg" : "text-[13px] font-semibold text-danger-fg"}>
          {formatChange(delta)}
        </span>
      </div>
      <Sparkline values={spark.values} color={spark.color} label={`${spark.title}, last 12 months`} />
    </div>
  )
}

export default function Sparklines() {
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SPARKS.map((spark) => <SparkCard key={spark.title} spark={spark} />)}
    </div>
  )
}
