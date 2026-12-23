import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import area from "../../examples/charts/Area.tsx?example"
import bar from "../../examples/charts/Bar.tsx?example"
import line from "../../examples/charts/Line.tsx?example"
import sparklines from "../../examples/charts/Sparklines.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Charts",
  group: "Data",
  order: 1,
  lead: "Area, line and bar charts with a headline figure.",
  uses: ["@tanstack/charts", "torph"]
}

const CHART_PROPS = [
  { name: "type", type: "\"area\" | \"line\" | \"bar\"", default: "\"area\"", description: "Mark shape." },
  {
    name: "labels",
    type: "readonly string[]",
    description: "One per point or bar, along the x axis."
  },
  {
    name: "series",
    type: "readonly ChartSeries[]",
    description: "Each with key, label, values and an optional color."
  },
  {
    name: "series[].color",
    type: "\"accent\" | \"sky\" | \"leaf\" | \"sun\" | \"ember\" | \"ink\"",
    default: "\"accent\"",
    description: "A chart color token."
  },
  { name: "label", type: "string", description: "Read to screen readers in place of the drawing." },
  {
    name: "description",
    type: "string",
    description: "Read after the label: the takeaway a sighted reader gets at a glance."
  },
  {
    name: "height",
    type: "number",
    default: "240",
    description: "Total height including axis labels."
  },
  {
    name: "format",
    type: "(value: number) => string",
    default: "compact",
    description: "Tooltip values."
  },
  {
    name: "axisFormat",
    type: "(value: number) => string",
    default: "compact",
    description: "Y axis ticks."
  }
] as const

const CARD_PROPS = [
  { name: "title", type: "string", description: "What the figure measures." },
  { name: "value", type: "string", description: "The figure; morphs when it changes." },
  { name: "delta", type: "string", description: "Change against the previous range." },
  {
    name: "trend",
    type: "\"up\" | \"down\" | \"flat\"",
    default: "\"up\"",
    description: "Colours the delta."
  },
  {
    name: "actions",
    type: "ReactNode",
    description: "Top-right controls, usually a range picker."
  }
] as const

const SPARKLINE_PROPS = [
  { name: "values", type: "readonly number[]", description: "The points, oldest first." },
  { name: "label", type: "string", description: "Read to screen readers in place of the drawing." },
  {
    name: "color",
    type: "\"accent\" | \"sky\" | \"leaf\" | \"sun\" | \"ember\" | \"ink\"",
    default: "\"accent\"",
    description: "Line and fill color."
  },
  { name: "height", type: "number", default: "44", description: "Height in pixels." }
] as const

export default function ChartsPage() {
  return (
    <>
      <Section title="Area">
        <Preview height="xl" className="block p-4 sm:p-6" example={area} />
      </Section>

      <Section title="Line">
        <Preview height="xl" className="block p-4 sm:p-6" example={line} />
      </Section>

      <Section title="Bar">
        <Preview height="xl" className="block p-4 sm:p-6" example={bar} />
      </Section>

      <Section title="Sparklines">
        <Preview height="sm" className="block p-4 sm:p-6" example={sparklines} />
      </Section>

      <Section title="Chart props">
        <PropsTable rows={CHART_PROPS} />
      </Section>
      <Section title="ChartCard props">
        <PropsTable rows={CARD_PROPS} />
      </Section>
      <Section title="Sparkline props">
        <PropsTable rows={SPARKLINE_PROPS} />
      </Section>
    </>
  )
}
