import { Sparkline } from "@envoyos/tide-ui/chart"
import { LogOutIcon, MousePointerClickIcon, UserPlusIcon, UsersIcon } from "lucide-react"

import { TRAFFIC } from "../../docs/samples/team.ts"

const SPARKS = [
  {
    title: "Visitors",
    Icon: UsersIcon,
    value: "44.9K",
    delta: "+9.1%",
    color: "accent",
    values: TRAFFIC.map((month) => month.visitors)
  },
  {
    title: "Signups",
    Icon: UserPlusIcon,
    value: "1,720",
    delta: "+8.2%",
    color: "sky",
    values: TRAFFIC.map((month) => month.signups)
  },
  {
    title: "Conversion",
    Icon: MousePointerClickIcon,
    value: "3.8%",
    delta: "+0.1%",
    color: "leaf",
    values: TRAFFIC.map((month) => Math.round((month.signups / month.visitors) * 1000))
  },
  {
    title: "Bounce rate",
    Icon: LogOutIcon,
    value: "41%",
    delta: "−2.3%",
    color: "ember",
    values: [48, 47, 49, 46, 45, 46, 44, 43, 44, 42, 42, 41]
  }
] as const

export default function Sparklines() {
  return (
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SPARKS.map((spark) => (
        <div key={spark.title} className="flex flex-col gap-3 rounded-xl bg-bg p-4 shadow-card">
          <span className="flex items-center gap-2 text-[13px] font-medium text-fg-muted">
            <spark.Icon aria-hidden="true" className="size-4 text-icon" />
            {spark.title}
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-semibold tracking-[-0.03em] whitespace-nowrap text-ink tabular">
              {spark.value}
            </span>
            <span
              className={spark.delta.startsWith("−")
                ? "text-[13px] font-semibold text-danger-fg"
                : "text-[13px] font-semibold text-valid-fg"}
            >
              {spark.delta}
            </span>
          </div>
          <Sparkline values={spark.values} color={spark.color} label={`${spark.title}, last 12 months`} />
        </div>
      ))}
    </div>
  )
}
