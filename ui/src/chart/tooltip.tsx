import { TextMorph } from "torph/react"

import { cn } from "../lib/cn.ts"
import { cssBezier, ease } from "../lib/motion.ts"
import { CHART_COLORS, type ChartColor, DOT_CLASS } from "./colors.ts"

const SNAPPY = cssBezier(ease.snappy)

/** One value of one series, as the marks draw it and the tooltip reads it. */
export interface Row {
  readonly id: string
  readonly label: string
  readonly key: string
  readonly series: string
  readonly value: number
  readonly color: string
}

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && "series" in value && "value" in value
}

export function TooltipBody({
  points,
  format
}: {
  readonly points: ReadonlyArray<{ readonly datum: unknown }>
  readonly format: (value: number) => string
}) {
  const rows = points.map((point) => point.datum).filter(isRow)
  const first = rows[0]
  if (!first) {
    return null
  }
  return (
    <div className="flex min-w-[140px] flex-col gap-0.5 rounded-[10px] bg-popover px-3 py-2 text-[13px] leading-[18px] text-fg shadow-popover">
      <p className="mb-0.5 font-medium text-fg-subtle">{first.label}</p>
      {rows.map((row) => (
        <p key={row.id} className="flex items-center gap-2">
          <ColorDot color={row.color} />
          <span className="text-fg-muted">{row.series}</span>
          <span className="ml-auto pl-3 font-semibold tabular">
            <TextMorph ease={SNAPPY} duration={200}>
              {format(row.value)}
            </TextMorph>
          </span>
        </p>
      ))}
    </div>
  )
}

const DOT_BY_VALUE = new Map(
  (Object.keys(CHART_COLORS) as Array<ChartColor>).map((key) => [CHART_COLORS[key], key] as const)
)

function ColorDot({ color }: { readonly color: string }) {
  const key = DOT_BY_VALUE.get(color) ?? "accent"
  return (
    <span
      className={cn("size-2 shrink-0 rounded-full", DOT_CLASS[key])}
    />
  )
}
