import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import colorAndShape from "../../examples/avatar/ColorAndShape.tsx?example"
import fallbackColors from "../../examples/avatar/FallbackColors.tsx?example"
import group from "../../examples/avatar/Group.tsx?example"
import image from "../../examples/avatar/Image.tsx?example"
import onACard from "../../examples/avatar/OnACard.tsx?example"
import sizes from "../../examples/avatar/Sizes.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Avatar",
  group: "Display",
  order: 2,
  lead: "A person's image, with an initial as fallback.",
  uses: ["@ui-sdk/react/avatar"]
}

const PROPS = [
  {
    name: "name",
    type: "string",
    description: "Seeds the fallback; also the accessible name."
  },
  { name: "src", type: "string", description: "Image URL. Shows once loaded; the initial stays if it fails." },
  { name: "color", type: "string", description: "Overrides the derived colour." },
  {
    name: "size",
    type: "\"xs\" | \"sm\" | \"md\" | \"lg\" | \"xl\"",
    default: "\"md\"",
    description: "20, 28, 36, 48 or 64px."
  },
  {
    name: "shape",
    type: "\"circle\" | \"square\"",
    default: "\"circle\"",
    description: "Square uses a 30% radius, for collections."
  },
  { name: "children", type: "ReactNode", description: "Replaces the initials in the fallback." },
  {
    name: "max",
    type: "number",
    default: "4",
    description: "AvatarGroup: how many before a +N chip."
  },
  {
    name: "size",
    type: "\"xs\" | \"sm\" | \"md\" | \"lg\" | \"xl\"",
    default: "\"md\"",
    description: "AvatarGroup: sizes the +N chip. Give the avatars the same size."
  }
] as const

export default function AvatarPage() {
  return (
    <>
      <Section title="Sizes">
        <Preview example={sizes} />
      </Section>

      <Section title="Fallback colours">
        <Preview example={fallbackColors} />
      </Section>

      <Section title="Colour and shape">
        <Preview example={colorAndShape} />
      </Section>

      <Section title="Image">
        <Preview example={image} />
      </Section>

      <Section title="Group">
        <Preview example={group} />
      </Section>

      <Section title="On a card" lead="Join to see yourself added to the group.">
        <Preview example={onACard} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
