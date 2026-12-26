import type { ReactNode } from "react"

import { TextMorph } from "torph/react"

import { Badge } from "../badge.tsx"
import { cn } from "../lib/cn.ts"
import { cssBezier, ease } from "../lib/motion.ts"

const SNAPPY = cssBezier(ease.snappy)

export type Trend = "up" | "down" | "flat"

export type ChartCardProps = {
  readonly title: string
  readonly value: string
  readonly delta?: string
  readonly trend?: Trend
  /** Range picker or other controls, top right. */
  readonly actions?: ReactNode
  readonly children: ReactNode
  readonly className?: string
}

/** Title, a big figure that morphs when the range changes, a delta badge and the chart. */
export function ChartCard({
  title,
  value,
  delta,
  trend = "up",
  actions,
  children,
  className
}: ChartCardProps) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex w-full flex-col gap-5 rounded-2xl bg-bg p-5 shadow-card sm:p-6",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-[15px] font-medium text-fg-muted">{title}</h3>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display text-[34px] leading-10 font-semibold tracking-[-0.03em] text-ink tabular">
              <TextMorph ease={SNAPPY}>{value}</TextMorph>
            </span>
            {delta ?
              (
                <Badge
                  tone={trend === "down" ? "danger" : trend === "flat" ? "neutral" : "live"}
                  size="sm"
                >
                  <TextMorph ease={SNAPPY}>{delta}</TextMorph>
                </Badge>
              ) :
              null}
          </div>
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}
