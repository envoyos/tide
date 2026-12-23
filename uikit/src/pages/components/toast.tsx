import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import action from "../../examples/toast/Action.tsx?example"
import promise from "../../examples/toast/PromiseToast.tsx?example"
import stacking from "../../examples/toast/Stacking.tsx?example"
import types from "../../examples/toast/Types.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Toast",
  group: "Overlays",
  order: 8,
  lead: "Short messages that fade on their own.",
  uses: ["@ui-sdk/react/toast", "motion", "web-haptics"]
}

const PROPS = [
  {
    name: "toast(title, options)",
    type: "→ id",
    description: "Also toast.success / info / warning / error / loading."
  },
  {
    name: "toast.promise(fn, { loading, success, error })",
    type: "→ id",
    description: "One toast that updates as the promise settles."
  },
  { name: "description", type: "ReactNode", description: "A second, quieter line." },
  {
    name: "action",
    type: "{ label, onAction }",
    description: "A button on the toast."
  },
  {
    name: "duration",
    type: "number",
    default: "5000",
    description: "Infinity keeps it until dismissed. A loading toast stays until it settles."
  },
  {
    name: "side / align",
    type: "\"bottom\" | \"top\" / \"start\" | \"center\" | \"end\"",
    default: "\"bottom\" / \"center\"",
    description: "On Toaster."
  },
  {
    name: "maxVisible",
    type: "number",
    default: "3",
    description: "On Toaster: the rest wait, timers paused."
  },
  {
    name: "expanded",
    type: "boolean",
    default: "true",
    description: "On Toaster: keep the stack spread out. False spreads it only while the pointer or focus is in it."
  },
  {
    name: "createToaster(options)",
    type: "→ Toaster",
    description: "A second queue for a region of its own. Pass it to that Toaster as toaster."
  }
] as const

export default function ToastPage() {
  return (
    <>
      <Section title="Types">
        <Preview example={types} />
      </Section>

      <Section title="Promise">
        <Preview example={promise} />
      </Section>

      <Section title="Action">
        <Preview height="lg" example={action} />
      </Section>

      <Section title="Stacking">
        <Preview example={stacking} />
        <Note>Short messages fit their text. On narrow screens the action wraps below the message.</Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
