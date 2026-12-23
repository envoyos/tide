import { useCallback, useState } from "react"

import { duration, ease, spring, transition } from "@envoyos/tide-ui/lib/motion"
import { motion } from "motion/react"

import { Replay } from "../../docs/foundations-demo.tsx"
import { springOvershoot, Track } from "../../docs/foundations-track.tsx"
import { CodeBlock, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import morph from "../../examples/motion/Morph.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Motion",
  group: "Motion",
  order: 1,
  lead: "Motion shows where things came from and where they went.",
  uses: ["motion", "torph"]
}

const PRINCIPLES = [
  {
    title: "Simplicity",
    body: "One action per view. Dialogs open over the page instead of replacing it."
  },
  {
    title: "Fluidity",
    body: "Things that stay on screen move between states instead of jumping."
  },
  {
    title: "Delight",
    body: "The rarer the moment, the bigger the reaction. Everyday actions stay quiet."
  }
] as const

const DURATION_COLUMNS = ["Token", "Duration", "Preset", "Used for"] as const

const DURATION_USES: Readonly<Record<keyof typeof duration, string>> = {
  instant: "Menus and tooltips.",
  fast: "Backdrops, exits and color changes.",
  base: "Toggles, popovers and toasts.",
  slow: "Dialogs and sheets.",
  morph: "Height changes and page swaps.",
  reveal: "Rare moments, like a goal reached."
}

// Each row reads ui's own values: the duration, and the `transition` preset built on it, if one is.
const DURATIONS = Object.entries(duration).map(([name, seconds]) => {
  const preset = Object.entries(transition).find(([, value]) => value.duration === seconds)?.[0]
  return {
    name,
    type: `${Math.round(seconds * 1000)}ms`,
    ...(preset === undefined ? {} : { default: `transition.${preset}` }),
    description: Object.entries(DURATION_USES).find(([token]) => token === name)?.[1] ?? ""
  }
})

const SPRINGS = [
  { name: "snappy", value: spring.snappy, use: "Sliding pills, active indicators" },
  { name: "smooth", value: spring.smooth, use: "Panels and drawers" },
  { name: "bouncy", value: spring.bouncy, use: "Badges and checks landing" }
] as const

function SpringLane({ name, value, use }: (typeof SPRINGS)[number]) {
  const [on, setOn] = useState(false)
  const toggle = useCallback(() => setOn((current) => !current), [])
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Play ${name} spring`}
      className="flex w-full flex-col gap-2.5 rounded-xl p-3 text-left focus-ring"
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <span className="font-semibold text-fg">{name}</span>
        <span className="text-[13px] text-fg-muted">{use}</span>
      </span>
      <Track
        on={on}
        transition={value}
        before={springOvershoot(value)}
        after={springOvershoot(value)}
        className="w-full max-w-[400px] bg-bg shadow-hairline"
        ballClassName="bg-accent"
      />
    </button>
  )
}

const POP = { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 } } as const
const POP_TRANSITIONS = [0.1, 0.2, 0.3].map((delay) => ({ duration: duration.reveal, ease: ease.overshoot, delay }))
const DOT_COLOURS = ["bg-sky", "bg-sun", "bg-leaf"] as const

export default function MotionPage() {
  return (
    <>
      <Section title="Principles">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PRINCIPLES.map((principle) => (
            <div key={principle.title} className="flex flex-col gap-2 rounded-2xl bg-bg p-5 shadow-hairline">
              <span className="font-display text-[22px] font-medium tracking-[-0.02em] text-fg">
                {principle.title}
              </span>
              <p className="text-[15px] leading-[22px] text-fg-muted">{principle.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Morph"
        lead="The title crossfades on its own while the pages scale past each other and the height follows."
      >
        <Preview example={morph} stage="tinted" height="lg" />
      </Section>

      <Section title="Springs" lead="For things you drag or interrupt. Press a lane, then press again mid-flight.">
        <Preview stage="tinted" height="sm">
          <div className="flex w-full flex-col gap-1">
            {SPRINGS.map((lane) => <SpringLane key={lane.name} {...lane} />)}
          </div>
        </Preview>
      </Section>

      <Section title="Pop" lead="Overshoot for arrivals worth noticing.">
        <Preview stage="tinted">
          <Replay>
            {POP_TRANSITIONS.map((transition, index) => (
              <motion.span
                key={DOT_COLOURS[index]}
                {...POP}
                transition={transition}
                className={`size-14 rounded-full ${DOT_COLOURS[index] ?? ""}`}
              />
            ))}
          </Replay>
        </Preview>
      </Section>

      <Section title="Durations">
        <PropsTable rows={DURATIONS} columns={DURATION_COLUMNS} />
      </Section>

      <Section title="Reduced motion" lead="Every component respects prefers-reduced-motion.">
        <CodeBlock
          code={`const reduced = useReducedMotion();\n<motion.div transition={reduced ? { duration: 0 } : transition.morph} />`}
        />
      </Section>
    </>
  )
}
