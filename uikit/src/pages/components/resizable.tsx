import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import horizontal from "../../examples/resizable/Horizontal.tsx?example"
import vertical from "../../examples/resizable/Vertical.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Resizable",
  group: "Layout",
  order: 4,
  lead: "Panels the reader can drag to resize.",
  uses: ["@ui-sdk/react/resizable"]
}

const PROPS = [
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Resizable: side by side or stacked."
  },
  {
    name: "autoSaveId",
    type: "string",
    description: "Resizable: remember the layout between visits."
  },
  {
    name: "layout / defaultLayout",
    type: "number[]",
    description: "Resizable: each panel's size in percent, in order, like [25, 75]."
  },
  {
    name: "onLayoutChange",
    type: "(layout, details) => void",
    description: "Resizable: runs on every frame of a drag and every key."
  },
  {
    name: "onLayoutCommit",
    type: "(layout, details) => void",
    description: "Resizable: runs once a drag or key press ends. Save the layout here."
  },
  {
    name: "step",
    type: "number",
    default: "1",
    description: "Resizable: how far an arrow key moves a handle, in percent."
  },
  {
    name: "defaultSize / minSize / maxSize",
    type: "ResizableSize",
    description: "ResizablePanel: a percent, or a size with a unit like \"240px\"."
  },
  {
    name: "collapsible / collapsedSize",
    type: "boolean / ResizableSize",
    description: "ResizablePanel: collapse past half the minimum."
  }
] as const

export default function ResizablePage() {
  return (
    <>
      <Section title="Horizontal">
        <Preview height="lg" example={horizontal} />
      </Section>

      <Section title="Vertical">
        <Preview height="lg" example={vertical} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
