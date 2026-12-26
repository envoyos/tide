import { useCallback, useMemo } from "react"

import { areaY, barY, defineChart, dot, group, lineY, whenFocused } from "@tanstack/charts"
import { crosshair } from "@tanstack/charts/crosshair"
import { Chart as ChartSurface, type ChartTooltipBodyRenderContext } from "@tanstack/charts/react/tooltip"
import { scaleBand } from "@tanstack/charts/scales/band"
import { scaleLinear } from "@tanstack/charts/scales/linear"
import { scalePoint } from "@tanstack/charts/scales/point"
import { tooltip } from "@tanstack/charts/tooltip"

import { CHART_COLORS, type ChartColor, DOT_CLASS } from "./chart/colors.ts"
import { CROSSHAIR_LINE, GRID_LINE, HOVER_BAND, SMOOTH, THEME } from "./chart/surface.ts"
import { type Row, TooltipBody } from "./chart/tooltip.tsx"
import { cn } from "./lib/cn.ts"
import { compactNumber } from "./lib/data-chart.ts"

export { ChartCard, type ChartCardProps, type Trend } from "./chart/card.tsx"
export { CHART_COLORS, type ChartColor } from "./chart/colors.ts"
export { Sparkline, type SparklineProps } from "./chart/sparkline.tsx"

export interface ChartSeries {
  readonly key: string
  readonly label: string
  readonly values: ReadonlyArray<number>
  readonly color?: ChartColor
}

const GRID = { stroke: GRID_LINE, strokeOpacity: 1, strokeWidth: 1 } as const
const TICK_LABELS = { fontSize: 12, thin: { minGap: 18 } } as const

function toRows(labels: ReadonlyArray<string>, series: ReadonlyArray<ChartSeries>): Array<Row> {
  return series.flatMap((entry) =>
    labels.map((label, index) => ({
      id: `${entry.key}:${label}`,
      label,
      key: entry.key,
      series: entry.label,
      value: entry.values[index] ?? 0,
      color: CHART_COLORS[entry.color ?? "accent"]
    }))
  )
}

const gradientId = (key: string) => `fill-${key.replaceAll(/[^a-zA-Z0-9-]/g, "")}`

const colorOf = (row: Row) => row.color
const fillOf = (row: Row) => `url(#${gradientId(row.key)})`

const SURFACE =
  "relative w-full [&_.ts-chart-host]:outline-none [&_.ts-chart-host:focus-visible]:rounded-md [&_.ts-chart-host:focus-visible]:shadow-focus"

export type ChartProps = {
  readonly type?: "area" | "line" | "bar"
  readonly labels: ReadonlyArray<string>
  readonly series: ReadonlyArray<ChartSeries>
  /** Describes the chart for screen readers. */
  readonly label: string
  /** Read after the label, for the takeaway a sighted reader gets at a glance. */
  readonly description?: string
  readonly height?: number
  readonly format?: (value: number) => string
  readonly axisFormat?: (value: number) => string
  readonly className?: string
}

/**
 * Area, line and bar charts on TanStack Charts, on a hairline grid. A tooltip in the page theme follows focus.
 */
export function Chart({
  type = "area",
  labels,
  series,
  label,
  description,
  height = 240,
  format = compactNumber,
  axisFormat = compactNumber,
  className
}: ChartProps) {
  const definition = useMemo(() => {
    const rows = toRows(labels, series)
    const perSeries = series.map((entry) => rows.filter((row) => row.key === entry.key))
    const y = {
      scale: scaleLinear,
      nice: true,
      grid: GRID,
      axis: {
        line: false,
        ticks: { count: 4, size: 0, padding: 10, format: axisFormat },
        tickLabels: TICK_LABELS
      }
    }
    const xAxis = { line: false, ticks: { size: 0, padding: 10 }, tickLabels: TICK_LABELS }
    // Beside the focused point rather than above it, so the tooltip never covers the bar or dot it describes.
    const tooltipOptions = { use: tooltip, placement: ["right", "left"] as const, offset: 16 }

    if (type === "bar") {
      return defineChart({
        marks: [
          crosshair({
            x: { band: { fill: HOVER_BAND, fillOpacity: 1, radius: 8, inset: -4 } },
            y: false
          }),
          barY(rows, {
            x: "label",
            y: "value",
            z: "key",
            key: "id",
            fill: colorOf,
            radius: { end: 6 },
            maxThickness: 36,
            ...(series.length > 1 ? { layout: group() } : {})
          })
        ],
        scales: { x: { scale: () => scaleBand<string>().padding(0.34), axis: xAxis }, y },
        theme: THEME,
        focus: "group-x",
        svgAnimation: false,
        tooltip: tooltipOptions
      })
    }

    return defineChart({
      marks: [
        ...(type === "area"
          ? [
            areaY(rows, {
              x: "label",
              y1: 0,
              y2: "value",
              z: "key",
              key: "id",
              fill: fillOf,
              fillOpacity: 1,
              curve: SMOOTH
            })
          ]
          : []),
        crosshair({ x: { stroke: CROSSHAIR_LINE, strokeWidth: 1 }, y: false }),
        lineY(rows, {
          x: "label",
          y: "value",
          z: "key",
          key: "id",
          stroke: colorOf,
          strokeWidth: 2.25,
          curve: SMOOTH
        }),
        ...perSeries.map((entryRows, index) =>
          whenFocused(
            dot(entryRows, {
              id: `focus-${series[index]?.key ?? index}`,
              x: "label",
              y: "value",
              key: "id",
              r: 5,
              fill: "var(--color-bg)",
              stroke: entryRows[0]?.color ?? CHART_COLORS.accent,
              strokeWidth: 2.5
            }),
            { match: "x" }
          )
        )
      ],
      scales: { x: { scale: () => scalePoint<string>().padding(0.02), axis: xAxis }, y },
      gradients: series.map((entry) => {
        const color = CHART_COLORS[entry.color ?? "accent"]
        return {
          id: gradientId(entry.key),
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color, opacity: 0.22 },
            { offset: 1, color, opacity: 0 }
          ]
        }
      }),
      theme: THEME,
      focus: "group-x",
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: false,
      tooltip: tooltipOptions
    })
  }, [axisFormat, labels, series, type])

  const renderTooltipBody = useCallback(
    ({ points }: ChartTooltipBodyRenderContext<unknown>) => <TooltipBody points={points} format={format} />,
    [format]
  )

  return (
    <div className={cn(SURFACE, className)}>
      {series.length > 1 ?
        (
          <ul
            className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-fg-muted"
            aria-hidden="true"
          >
            {series.map((entry) => (
              <li key={entry.key} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", DOT_CLASS[entry.color ?? "accent"])} />
                {entry.label}
              </li>
            ))}
          </ul>
        ) :
        null}
      <ChartSurface
        definition={definition}
        height={height}
        ariaLabel={label}
        {...(description ? { ariaDescription: description } : {})}
        renderTooltipBody={renderTooltipBody}
      />
    </div>
  )
}
