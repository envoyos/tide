// What every chart shares: the page theme, the grid lines and the smoothing.
import type { ChartCurve, ChartTheme } from "@tanstack/charts"

import { type Point, smoothPath } from "../lib/data-chart.ts"
import { CHART_COLORS } from "./colors.ts"

/**
 * Lines are `ink` at low alpha rather than the opaque light hairline, so the grid sits on any
 * surface and flips with the theme (black on light, white on dark).
 */
export const GRID_LINE = "color-mix(in srgb, var(--color-ink) 10%, transparent)"
export const CROSSHAIR_LINE = "color-mix(in srgb, var(--color-ink) 22%, transparent)"
export const HOVER_BAND = "color-mix(in srgb, var(--color-ink) 8%, transparent)"

export const THEME: Partial<ChartTheme> = {
  foreground: "var(--color-fg)",
  muted: "var(--color-fg-subtle)",
  grid: GRID_LINE,
  background: "transparent",
  palette: [CHART_COLORS.accent, CHART_COLORS.sky, CHART_COLORS.leaf, CHART_COLORS.sun]
}

/** Monotone smoothing that never overshoots a data point, so a flat run stays flat. */
export const SMOOTH: ChartCurve = {
  line: (points) => smoothPath(toPoints(points)),
  area: (top, bottom) => {
    const upper = smoothPath(toPoints(top))
    const lower = toPoints(bottom).toReversed()
    return `${upper}${lower.map((point) => `L${point.x},${point.y}`).join("")}Z`
  }
}

function toPoints(points: ReadonlyArray<readonly [number, number]>): Array<Point> {
  return points.map(([x, y]) => ({ x, y }))
}
