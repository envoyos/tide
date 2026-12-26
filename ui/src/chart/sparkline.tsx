import { useMemo } from "react"

import { areaY, defineChart, dot, lineY } from "@tanstack/charts"
import { Chart as ChartSurface } from "@tanstack/charts/react/tooltip"
import { scaleLinear } from "@tanstack/charts/scales/linear"

import { cn } from "../lib/cn.ts"
import { CHART_COLORS, type ChartColor } from "./colors.ts"
import { SMOOTH, THEME } from "./surface.ts"

export type SparklineProps = {
  readonly values: ReadonlyArray<number>
  readonly color?: ChartColor
  readonly height?: number
  readonly label: string
  readonly className?: string
}

interface SparkRow {
  readonly index: number
  readonly value: number
}

const NO_AXIS = { axis: false } as const

/**
 * A small area line with the latest point marked and pulsing. Fewer than two values draw an empty surface of the same
 * height, so a loading or empty trend keeps the layout and callers need no guard.
 */
export function Sparkline({
  values,
  color = "accent",
  height = 44,
  label,
  className
}: SparklineProps) {
  const surface = cn("w-full overflow-visible", className)
  const definition = useMemo(() => {
    if (values.length < 2) {
      return null
    }
    const stroke = CHART_COLORS[color]
    const rows: Array<SparkRow> = values.map((value, index) => ({ index, value }))
    const last = rows.slice(-1)
    const fill = `spark-${color}`
    // The area fills down to the lowest value, not zero, so a small move on a large number still shows its shape.
    const floor = Math.min(...values)
    return defineChart({
      marks: [
        areaY(rows, {
          x: "index",
          y1: floor,
          y2: "value",
          fill: `url(#${fill})`,
          fillOpacity: 1,
          curve: SMOOTH
        }),
        lineY(rows, { x: "index", y: "value", stroke, strokeWidth: 2, curve: SMOOTH }),
        dot(last, { x: "index", y: "value", r: 7, fill: stroke, fillOpacity: 0.2 }),
        dot(last, {
          x: "index",
          y: "value",
          r: 3.5,
          fill: stroke,
          stroke: "var(--color-bg)",
          strokeWidth: 1.5
        })
      ],
      scales: {
        x: { scale: scaleLinear, ...NO_AXIS },
        y: { scale: scaleLinear, ...NO_AXIS }
      },
      gradients: [
        {
          id: fill,
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: stroke, opacity: 0.2 },
            { offset: 1, color: stroke, opacity: 0 }
          ]
        }
      ],
      margin: 4,
      theme: THEME,
      pointer: false,
      keyboard: false,
      tooltip: false,
      svgAnimation: false
    })
  }, [color, values])

  if (!definition) {
    return <div aria-hidden="true" className={surface} style={{ height }} />
  }

  return (
    <div className={surface}>
      <ChartSurface definition={definition} height={height} ariaLabel={label} />
    </div>
  )
}
