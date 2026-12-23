import { SkeletonProvider } from "@envoyos/tide-ui/skeleton"

import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import boxes from "../../examples/skeleton/Boxes.tsx?example"
import measured from "../../examples/skeleton/Measured.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Skeleton",
  group: "Feedback",
  order: 4,
  lead: "Loading placeholders drawn from the real component.",
  uses: ["skullet"]
}

const PROPS = [
  { name: "data", type: "T | null | undefined", description: "Skeleton: loading while empty." },
  { name: "sample", type: "T", description: "Skeleton: stand-in data the shape is measured from." },
  {
    name: "children",
    type: "(data: T) => ReactNode",
    description: "Skeleton: renders the real component."
  },
  { name: "loading", type: "boolean", description: "Skeleton: force the skeleton." },
  { name: "label", type: "string", description: "Skeleton: what screen readers hear instead." },
  {
    name: "width / height / radius",
    type: "number | string",
    description: "SkeletonBox: a single bar."
  },
  {
    name: "reveal",
    type: "\"smart\" | \"together\" | \"sequence\" | \"sweep\" | RevealSpec",
    default: "instant, together",
    description: "SkeletonProvider: how content replaces bars. Tide swaps everything in at once, with no fade."
  },
  {
    name: "skeleton",
    type: "ReactNode",
    description: "SkeletonSuspense: content rendered from sample data, measured into the Suspense fallback."
  },
  {
    name: "id / label",
    type: "string",
    description: "SkeletonSuspense: keeps the shape across visits, and what screen readers hear while suspended."
  }
] as const

export default function SkeletonPage() {
  return (
    <SkeletonProvider>
      <Section title="Measured">
        <Preview height="lg" example={measured} />
      </Section>

      <Section title="Boxes">
        <Preview example={boxes} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </SkeletonProvider>
  )
}
