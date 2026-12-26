export type ChartColor = "accent" | "sky" | "leaf" | "sun" | "ember" | "ink"

export const CHART_COLORS: Record<ChartColor, string> = {
  accent: "var(--color-accent)",
  sky: "var(--color-sky)",
  leaf: "var(--color-leaf)",
  sun: "var(--color-sun)",
  ember: "var(--color-ember)",
  ink: "var(--color-ink)"
}

export const DOT_CLASS: Record<ChartColor, string> = {
  accent: "bg-accent",
  sky: "bg-sky",
  leaf: "bg-leaf",
  sun: "bg-sun",
  ember: "bg-ember",
  ink: "bg-ink"
}
