import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import gauges from "../../examples/donut-chart/Gauges.tsx?example"
import trafficSources from "../../examples/donut-chart/TrafficSources.tsx?example"
import withoutLegend from "../../examples/donut-chart/WithoutLegend.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Donut and gauge",
  group: "Data",
  order: 2,
  lead: "Parts of a whole, and progress toward a cap.",
  uses: ["@tanstack/charts", "motion", "torph"]
}

const DONUT_PROPS = [
  {
    name: "segments",
    type: "readonly DonutSegment[]",
    description: "key, label, value, optional colour and icon."
  },
  { name: "label", type: "string", description: "Read to screen readers in place of the drawing." },
  {
    name: "centerLabel",
    type: "string",
    default: "\"Total\"",
    description: "Under the total; replaced by the hovered segment's label."
  },
  { name: "size", type: "number", default: "200", description: "Ring diameter." },
  {
    name: "thickness",
    type: "number",
    default: "22",
    description: "Ring width; the hovered segment grows by 4."
  },
  {
    name: "legend",
    type: "boolean",
    default: "true",
    description: "Rows beside the ring that highlight with it."
  },
  {
    name: "format",
    type: "(value: number) => string",
    default: "compact",
    description: "The total, the hovered value and the legend values."
  }
] as const

const GAUGE_PROPS = [
  { name: "value", type: "number", description: "Current value; the ring springs to it." },
  { name: "max", type: "number", default: "100", description: "The cap." },
  { name: "label", type: "string", description: "Names the meter for screen readers." },
  { name: "caption", type: "string", description: "Under the figure." },
  { name: "color", type: "ChartColor", default: "\"accent\"", description: "Ring color." },
  { name: "size", type: "number", default: "168", description: "Ring diameter." },
  { name: "thickness", type: "number", default: "14", description: "Ring width." },
  {
    name: "format",
    type: "(value: number) => string",
    default: "compact",
    description: "The figure in the middle."
  }
] as const

export default function DonutChartPage() {
  return (
    <>
      <Section title="Traffic by source">
        <Preview height="xl" example={trafficSources} />
      </Section>

      <Section title="Without a legend">
        <Preview example={withoutLegend} />
      </Section>

      <Section title="Gauge">
        <Preview height="lg" example={gauges} />
      </Section>

      <Section title="DonutChart props">
        <PropsTable rows={DONUT_PROPS} />
      </Section>
      <Section title="RadialGauge props">
        <PropsTable rows={GAUGE_PROPS} />
      </Section>
    </>
  )
}
