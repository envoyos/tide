import { useCallback, useLayoutEffect, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Change, Figure } from "@envoyos/tide-ui/tide/figure"
import { typography } from "@envoyos/tide-ui/typography"

import { CodeBlock, Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Typography",
  group: "Basics",
  order: 2,
  lead: "Inter for everything you read and press, Inter Tight for display headlines. Tracking tightens as size grows.",
  uses: ["Inter", "Inter Tight", "JetBrains Mono"]
}

// The styles come from ui's `typography`, and each spec is read off the rendered sample, so neither can drift.
const SCALE = [
  { name: "h1", className: typography.h1, sample: "Your week on X" },
  { name: "h2", className: typography.h2, sample: "Suggestions" },
  { name: "h3", className: typography.h3, sample: "Reply windows" },
  { name: "h4", className: typography.h4, sample: "Connected devices" },
  { name: "lead", className: typography.lead, sample: "What your agent drafted while you were away." },
  {
    name: "p",
    className: typography.p,
    sample: "tide reads what you see on X and drafts posts and replies for you to keep, edit or skip."
  },
  { name: "large", className: typography.large, sample: "3 new suggestions" },
  { name: "small", className: typography.small, sample: "Reply window closes in 2 hours" },
  { name: "muted", className: typography.muted, sample: "Updated 12 minutes ago" },
  { name: "mono", className: "font-mono text-[13px] leading-5 text-fg", sample: "0xd8dA…6045" }
] as const

const px = (value: string) => `${Math.round(Number.parseFloat(value) * 100) / 100}`

/** Family, weight, size/leading and tracking in px, as the browser computed them at this width. */
function specOf(element: HTMLElement) {
  const style = getComputedStyle(element)
  const family = style.fontFamily.split(",")[0]?.replaceAll("\"", "").trim() ?? ""
  const tracking = style.letterSpacing === "normal" ? "0" : px(style.letterSpacing)
  return `${family} ${style.fontWeight}, ${px(style.fontSize)}/${px(style.lineHeight)}, ${tracking.replace("-", "−")}`
}

function ScaleRow({ name, className, sample }: (typeof SCALE)[number]) {
  const [spec, setSpec] = useState("")
  const sampleRef = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const element = sampleRef.current
    if (element === null) return
    const measure = () => setSpec(specOf(element))
    measure()
    // h1 grows from the sm breakpoint, so the spec follows the width.
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div className="flex flex-col gap-2 px-6 py-6 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
      <p ref={sampleRef} className={`${className} min-w-0 text-balance`}>{sample}</p>
      <div className="flex shrink-0 flex-col sm:items-end">
        <span className="font-mono text-[13px] font-semibold text-fg">{name}</span>
        <span className="font-mono text-[11px] text-fg-subtle">{spec}</span>
      </div>
    </div>
  )
}

// Each press moves to the next value, so the digits roll both up and down.
const VALUES = [4812, 5306, 4977, 12480, 9631] as const
const NUMBER_SIZES = [
  { name: "44", className: "text-[44px] leading-none font-semibold tracking-[-0.03em]" },
  { name: "28", className: "text-[28px] leading-none font-semibold tracking-[-0.02em]" },
  { name: "16", className: "text-base leading-none font-medium" }
] as const

function NumberScale() {
  const [shown, setShown] = useState({ index: 0, change: 0 })
  const next = useCallback(() =>
    setShown(({ index }) => {
      const following = (index + 1) % VALUES.length
      return { index: following, change: (VALUES[following] ?? 0) - (VALUES[index] ?? 0) }
    }), [])
  const value = VALUES[shown.index] ?? 0
  return (
    <div className="flex flex-col gap-6 rounded-2xl bg-bg p-8 shadow-hairline">
      {NUMBER_SIZES.map((size) => (
        <div key={size.name} className="flex items-baseline gap-4">
          <span className="w-8 shrink-0 font-mono text-[11px] text-fg-subtle">{size.name}</span>
          <Figure value={value} compact={false} className={size.className} />
          {size.name === "44" ? <Change value={shown.change} className="text-sm" /> : null}
        </div>
      ))}
      <Button variant="secondary" size="sm" className="self-start" onClick={next}>
        Change
      </Button>
    </div>
  )
}

export default function TypographyPage() {
  return (
    <>
      <Section title="Scale">
        <div className="flex flex-col divide-y divide-hairline rounded-2xl shadow-hairline">
          {SCALE.map((row) => <ScaleRow key={row.name} {...row} />)}
        </div>
        <p className="text-[15px] leading-[22px] text-fg-muted">
          Text with no style takes the page's body: Inter at 16px, a line height of 1.4 and −0.008em tracking.
        </p>
        <CodeBlock
          code={`import { TypographyH2, typography } from "@envoyos/tide-ui/typography"

<TypographyH2>Suggestions</TypographyH2>
<p className={typography.muted}>Updated 12 minutes ago</p>`}
        />
      </Section>

      <Section title="Numbers" lead="Tabular figures, rolling by place value as they change.">
        <NumberScale />
        <CodeBlock code={`<Figure value={4812} compact={false} />`} />
      </Section>
    </>
  )
}
