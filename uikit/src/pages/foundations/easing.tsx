import { duration, ease } from "@envoyos/tide-ui/lib/motion"

import { CurveCard } from "../../docs/foundations-curve.tsx"
import { CodeBlock, Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Easing",
  group: "Motion",
  order: 2,
  lead: "Eight named curves, and two more inside the press utility. Press one to play it.",
  uses: ["easing.dev", "motion"]
}

const CURVES = [
  {
    name: "Snappy out",
    curve: ease.snappy,
    duration: duration.morph,
    use: "Height changes and sliding pills"
  },
  { name: "Swift out", curve: ease.swift, duration: duration.base, use: "Toggles, popovers and toasts" },
  {
    name: "Overshoot out",
    curve: ease.overshoot,
    duration: duration.reveal,
    use: "Rare moments"
  },
  { name: "Sheet", curve: ease.sheet, duration: 0.32, use: "Bottom sheets" },
  { name: "Out quint", curve: ease.outQuint, duration: 0.5, use: "Content loading in" },
  { name: "Quick out", curve: ease.quickOut, duration: 0.18, use: "Cross-fades" },
  {
    name: "In out",
    curve: ease.inOut,
    duration: 0.6,
    use: "Loops and shimmers"
  },
  {
    name: "Anticipate",
    curve: ease.anticipate,
    duration: 0.6,
    use: "Things leaving"
  }
] as const

// The press utility in ui's stylesheet writes these inline, so lib/motion has no names for them.
const PRESS = [
  { name: "Press sink", curve: [0.2, 0, 0, 1], duration: 0.09, use: "A press going down" },
  { name: "Press settle", curve: [0.3, 1.6, 0.5, 1], duration: 0.32, use: "A press springing back" }
] as const

export default function EasingPage() {
  return (
    <>
      <Section title="Curves">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CURVES.map((curve) => <CurveCard key={curve.name} {...curve} />)}
        </div>
      </Section>

      <Section title="Press" lead="The press utility sinks fast and settles back with a small overshoot.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRESS.map((curve) => <CurveCard key={curve.name} {...curve} />)}
        </div>
      </Section>

      <Section title="In CSS">
        <CodeBlock
          code={`<div className="transition-[height] duration-400 ease-snappy" />

.panel {
  transition: height 400ms var(--ease-snappy);
}`}
        />
      </Section>

      <Section title="In motion and torph">
        <CodeBlock
          code={`import { ease, spring, transition } from "@envoyos/tide-ui/lib/motion";

<motion.div animate={{ height }} transition={transition.morph} />
<motion.span layout transition={spring.snappy} />
<TextMorph ease={ease.snappy}>{label}</TextMorph>`}
        />
      </Section>
    </>
  )
}
