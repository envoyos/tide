import { Button } from "@envoyos/tide-ui/button"

import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import disabled from "../../examples/button/Disabled.tsx?example"
import iconButtons from "../../examples/button/IconButtons.tsx?example"
import longLabels from "../../examples/button/LongLabels.tsx?example"
import pending from "../../examples/button/Pending.tsx?example"
import sizes from "../../examples/button/Sizes.tsx?example"
import variants from "../../examples/button/Variants.tsx?example"
import withIcons from "../../examples/button/WithIcons.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Button",
  group: "Actions",
  order: 1,
  lead: "Triggers an action. Async handlers show a pending state.",
  uses: ["@ui-sdk/react/button", "web-haptics"]
}

const VARIANTS = [
  "primary",
  "secondary",
  "soft",
  "outline",
  "ghost",
  "accent",
  "danger",
  "danger-soft",
  "link"
] as const

const PROPS = [
  {
    name: "variant",
    type:
      "\"primary\" | \"secondary\" | \"soft\" | \"outline\" | \"ghost\" | \"accent\" | \"danger\" | \"danger-soft\" | \"link\"",
    default: "\"primary\"",
    description: "Visual weight."
  },
  {
    name: "size",
    type: "\"xs\" | \"sm\" | \"md\" | \"lg\" | \"xl\" | \"icon-xs\" | \"icon-sm\" | \"icon\" | \"icon-lg\"",
    default: "\"md\"",
    description: "Height and padding."
  },
  {
    name: "shape",
    type: "\"rounded\" | \"pill\"",
    default: "\"rounded\"",
    description: "Pill for marketing surfaces."
  },
  { name: "block", type: "boolean", default: "false", description: "Fill the container width." },
  {
    name: "loading",
    type: "boolean",
    default: "false",
    description: "Show the spinner for state you track yourself."
  },
  {
    name: "haptic",
    type: "HapticKind | false",
    default: "\"light\"",
    description: "Tap feedback on supported phones."
  },
  {
    name: "onClick",
    type: "(event, details) => unknown",
    description: "Return a Promise to keep the button pending until it settles."
  },
  {
    name: "pendingAnnouncement",
    type: "string",
    default: "\"Loading\"",
    description: "What screen readers hear after a second of pending."
  }
] as const

export default function ButtonPage() {
  return (
    <>
      <Section title="Variants">
        <Preview example={variants} />
      </Section>

      <Section title="On a card">
        <Preview stage="plain" className="p-4 sm:p-6">
          <div className="flex w-full flex-wrap items-center justify-center gap-3 rounded-[14px] bg-bg-2 p-5 shadow-card">
            {VARIANTS.map((variant) => (
              <Button key={variant} variant={variant}>
                {variant}
              </Button>
            ))}
          </div>
        </Preview>
      </Section>

      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="With icons">
        <Preview example={withIcons} />
      </Section>

      <Section
        title="Icon buttons"
        lead="Name each with aria-label."
      >
        <Preview example={iconButtons} />
      </Section>

      <Section
        title="Pending"
        lead="The width never changes while pending."
      >
        <Preview example={pending} />
      </Section>

      <Section
        title="Disabled"
        lead="Keep it focusable when a tooltip explains why."
      >
        <Preview example={disabled} />
      </Section>

      <Section
        title="Long and short labels"
        lead="Labels never wrap. Wrap one in a truncate span to clip it."
      >
        <Preview example={longLabels} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
