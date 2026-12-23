import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import bottomSheet from "../../examples/drawer/BottomSheet.tsx?example"
import sides from "../../examples/drawer/Sides.tsx?example"
import snapPoints from "../../examples/drawer/SnapPoints.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Drawer",
  group: "Overlays",
  order: 3,
  lead: "A sheet that slides in from an edge and rests at snap points.",
  uses: ["@ui-sdk/react/drawer"]
}

const PROPS = [
  {
    name: "side",
    type: "\"bottom\" | \"top\" | \"left\" | \"right\" | \"start\" | \"end\"",
    default: "\"bottom\"",
    description: "The edge it comes from."
  },
  {
    name: "snapPoints",
    type: "SnapPoint[]",
    description: "Where it can rest."
  },
  { name: "defaultSnapPoint", type: "SnapPoint", description: "Where it opens." },
  {
    name: "expandOnScroll",
    type: "boolean",
    default: "true",
    description: "Dragging scrollable content grows the sheet first, until it's at its largest."
  },
  {
    name: "modalAbove",
    type: "SnapPoint",
    description: "At or below it, the page stays usable."
  },
  {
    name: "modal",
    type: "boolean | \"trap-focus\"",
    default: "true",
    description: "False leaves the page usable beside the drawer. \"trap-focus\" traps focus only."
  },
  {
    name: "dismissible",
    type: "boolean",
    default: "true",
    description: "Escape, an outside press and a swipe can close it."
  },
  {
    name: "preventEdgeSwipe",
    type: "boolean",
    default: "false",
    description: "Keeps presses near the screen edges from starting the iOS Safari back swipe."
  },
  {
    name: "grip",
    type: "boolean",
    default: "true",
    description: "On DrawerContent: the grab handle."
  },
  {
    name: "showClose",
    type: "boolean",
    default: "false",
    description: "On DrawerContent: a corner close button."
  },
  {
    name: "DrawerHandle",
    type: "component",
    description: "A grabber you place yourself, with grip={false}. Press it to step through snap points."
  }
] as const

export default function DrawerPage() {
  return (
    <>
      <Section title="Bottom sheet">
        <Preview example={bottomSheet} />
      </Section>

      <Section title="Snap points">
        <Preview example={snapPoints} />
      </Section>

      <Section title="Sides">
        <Preview example={sides} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
