import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import autoplay from "../../examples/carousel/Autoplay.tsx?example"
import severalPerPage from "../../examples/carousel/SeveralPerPage.tsx?example"
import workspaces from "../../examples/carousel/Workspaces.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Carousel",
  group: "Display",
  order: 10,
  lead: "Slides you swipe or page through.",
  uses: ["@ui-sdk/react/carousel"]
}

const PROPS = [
  { name: "page / defaultPage", type: "number", default: "1", description: "Carousel: current page, from 1." },
  {
    name: "slidesPerPage",
    type: "number | \"auto\"",
    default: "1",
    description: "Carousel: how many slides one page holds."
  },
  { name: "loop", type: "boolean", default: "false", description: "Carousel: wrap from last to first." },
  {
    name: "defaultPlaying / interval",
    type: "boolean / number",
    default: "false / 5000",
    description: "Carousel: rotate on its own; pauses on hover and focus. Interval in ms."
  },
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Carousel: which way the slides scroll and which arrow keys page."
  },
  {
    name: "align",
    type: "\"start\" | \"center\" | \"end\"",
    default: "\"start\"",
    description: "Carousel: where a page lines up in the viewport."
  },
  {
    name: "drag",
    type: "boolean",
    default: "true",
    description: "Carousel: let swipes, drags and scrolling move the slides."
  },
  { name: "count", type: "number", description: "CarouselDots: how many pages to draw." },
  {
    name: "CarouselControls",
    type: "ReactNode",
    description: "The row under the slides: arrows and dots."
  }
] as const

export default function CarouselPage() {
  return (
    <>
      <Section title="Workspaces">
        <Preview height="xl" example={workspaces} />
      </Section>

      <Section title="Several per page">
        <Preview height="lg" example={severalPerPage} />
      </Section>

      <Section
        title="Autoplay"
        lead="Rotates on its own and pauses on hover or focus. It does not start when the reader prefers reduced motion."
      >
        <Preview height="lg" example={autoplay} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
