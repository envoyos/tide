// Read only for the token names, so a new token shows up under "Other" before anyone groups it.
import lightSource from "../../../../ui/src/styles/index.css?raw"

import { Swatch, type Token } from "../../docs/foundations-swatch.tsx"
import { themeValues } from "../../docs/foundations-tokens.ts"
import { Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Colors",
  group: "Basics",
  order: 1,
  lead:
    "Neutral greys and an accent, blue unless the person picks another. Every token has a light and a dark value. Press a swatch to copy its variable."
}

const t = (name: string, variable: string): Token => ({ name, variable, ...themeValues(variable) })

const TEXT = [
  t("Ink", "--color-ink"),
  t("Ink hover", "--color-ink-hover"),
  t("On ink", "--color-on-ink"),
  t("Foreground", "--color-fg"),
  t("Muted", "--color-fg-muted"),
  t("Subtle", "--color-fg-subtle"),
  t("Faint", "--color-fg-faint"),
  t("Icon", "--color-icon"),
  t("Icon strong", "--color-icon-strong")
]

const SURFACES = [
  t("Background", "--color-bg"),
  t("Surface 2", "--color-bg-2"),
  t("Surface 3", "--color-bg-3"),
  t("Surface 3 hover", "--color-bg-3-hover"),
  t("Field", "--color-field"),
  t("Field 2", "--color-field-2"),
  t("Popover", "--color-popover"),
  t("Tooltip", "--color-tooltip"),
  t("Tooltip text", "--color-tooltip-fg"),
  t("Overlay", "--color-overlay"),
  t("Scrim", "--color-scrim")
]

const LINES = [
  t("Hairline", "--color-hairline"),
  t("Divider", "--color-divider"),
  t("Border", "--color-border"),
  t("Border strong", "--color-border-strong"),
  t("Hover", "--color-hover"),
  t("Pressed", "--color-pressed")
]

const SOFT = [
  t("Beige", "--color-beige"),
  t("Pill", "--color-pill"),
  t("Pill hover", "--color-pill-hover"),
  t("Outline", "--color-outline")
]

const ACCENT = [
  t("50", "--color-accent-50"),
  t("100", "--color-accent-100"),
  t("200", "--color-accent-200"),
  t("300", "--color-accent-300"),
  t("400", "--color-accent-400"),
  t("Blue", "--color-accent"),
  t("600", "--color-accent-600"),
  t("700", "--color-accent-700"),
  t("800", "--color-accent-800"),
  t("Solid", "--color-accent-solid"),
  t("Solid hover", "--color-accent-solid-hover"),
  t("On accent", "--color-accent-fg"),
  t("X link", "--color-x-link")
]

const ACCENTS = ["blue", "yellow", "pink", "purple", "orange", "green"] as const

const STATUS = [
  t("Valid", "--color-valid"),
  t("Valid text", "--color-valid-fg"),
  t("Valid tint", "--color-valid-tint"),
  t("Valid solid", "--color-valid-solid"),
  t("Warning", "--color-warning"),
  t("Warning text", "--color-warning-fg"),
  t("Warning tint", "--color-warning-tint"),
  t("Warning solid", "--color-warning-solid"),
  t("Danger", "--color-danger"),
  t("Danger text", "--color-danger-fg"),
  t("Danger tint", "--color-danger-tint"),
  t("Danger solid", "--color-danger-solid"),
  t("Info", "--color-info"),
  t("Info text", "--color-info-fg"),
  t("Info tint", "--color-info-tint"),
  t("Info solid", "--color-info-solid")
]

const GRAPHIC = [
  t("Sky", "--color-sky"),
  t("Leaf", "--color-leaf"),
  t("Sun", "--color-sun"),
  t("Ember", "--color-ember")
]

const CHARTS = [
  t("Series 1", "--color-chart-1"),
  t("Series 2", "--color-chart-2"),
  t("Series 3", "--color-chart-3")
]

const GROUPED = new Set(
  [TEXT, SURFACES, LINES, SOFT, ACCENT, STATUS, GRAPHIC, CHARTS].flat().map((token) => token.variable)
)
const THEME_START = lightSource.indexOf("@theme {")
const THEME = lightSource.slice(THEME_START, lightSource.indexOf("\n}", THEME_START))
const OTHER = Array.from(new Set(THEME.match(/--color-[\w-]+(?=\s*:)/g) ?? []))
  .filter((variable) => !GROUPED.has(variable))
  .map((variable) => t(variable.slice("--color-".length), variable))

function Grid({ tokens }: { readonly tokens: ReadonlyArray<Token> }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
      {tokens.map((token) => <Swatch key={token.variable} token={token} />)}
    </div>
  )
}

export default function ColorsPage() {
  return (
    <>
      <Section title="Text and icons" lead="Faint is for decoration and disabled text only.">
        <Grid tokens={TEXT} />
      </Section>
      <Section title="Surfaces" lead="Flat, with hairlines instead of shadows.">
        <Grid tokens={SURFACES} />
      </Section>
      <Section
        title="Lines and state layers"
        lead="State layers are the text color at low alpha, so they work on any surface."
      >
        <Grid tokens={LINES} />
      </Section>
      <Section title="Soft fills" lead="Quiet cards, pills and outlines.">
        <Grid tokens={SOFT} />
      </Section>
      <Section title="Accent" lead="Accent text uses 700 in light. White text sits on Solid.">
        <Grid tokens={ACCENT} />
        <div className="flex flex-col gap-3 rounded-xl bg-bg p-4 shadow-hairline">
          <div className="flex flex-wrap gap-3">
            {ACCENTS.map((accent) => (
              <span key={accent} className="flex items-center gap-2 text-[13px] text-fg-muted">
                <span data-swatch={accent} className="size-5 rounded-full bg-(--swatch)" />
                {accent}
              </span>
            ))}
          </div>
          <p className="text-[15px] leading-[22px] text-fg-muted">
            Settings, Appearance offers these six accents. Any but blue sets data-accent on the root element, and every
            accent token above is mixed from that color instead. The swatches show the blue values.
          </p>
        </div>
      </Section>
      <Section title="Status" lead="A fill, a text color and a tint for each.">
        <Grid tokens={STATUS} />
      </Section>
      <Section title="Graphic" lead="Avatars and charts. Not for text.">
        <Grid tokens={GRAPHIC} />
      </Section>
      <Section title="Charts" lead="The series colors of tide's own charts, in order. Not for text.">
        <Grid tokens={CHARTS} />
      </Section>
      {OTHER.length === 0 ?
        null :
        (
          <Section title="Other" lead="Tokens in the stylesheet that this page doesn't group yet.">
            <Grid tokens={OTHER} />
          </Section>
        )}
    </>
  )
}
