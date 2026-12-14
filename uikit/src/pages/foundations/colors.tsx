import { Swatch, type Token } from "../../docs/foundations-swatch.tsx"
import { themeValues } from "../../docs/foundations-tokens.ts"
import { Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Colors",
  group: "Basics",
  order: 1,
  lead:
    "Neutral greys and one blue accent. Every token has a light and a dark value. Press a swatch to copy its variable."
}

const t = (name: string, variable: string): Token => ({ name, variable, ...themeValues(variable) })

const TEXT = [
  t("Ink", "--color-ink"),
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
  t("Overlay", "--color-overlay"),
  t("Scrim", "--color-scrim")
]

const LINES = [
  t("Hairline", "--color-hairline"),
  t("Border", "--color-border"),
  t("Border strong", "--color-border-strong"),
  t("Hover", "--color-hover"),
  t("Pressed", "--color-pressed")
]

const SOFT = [
  t("Beige", "--color-beige"),
  t("Pill", "--color-pill"),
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
  t("Solid", "--color-accent-solid")
]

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
        lead="State layers are the text colour at low alpha, so they work on any surface."
      >
        <Grid tokens={LINES} />
      </Section>
      <Section title="Soft fills" lead="Quiet cards, pills and outlines.">
        <Grid tokens={SOFT} />
      </Section>
      <Section title="Accent" lead="Accent text uses 700 in light. White text sits on Solid.">
        <Grid tokens={ACCENT} />
      </Section>
      <Section title="Status" lead="A fill, a text colour and a tint for each.">
        <Grid tokens={STATUS} />
      </Section>
      <Section title="Graphic" lead="Avatars and charts. Not for text.">
        <Grid tokens={GRAPHIC} />
      </Section>
    </>
  )
}
