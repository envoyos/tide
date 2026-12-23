import { Note, Preview, PropsTable, Section } from "../../docs/kit.tsx"
import asyncAction from "../../examples/alert-dialog/AsyncAction.tsx?example"
import confirmFromCode from "../../examples/alert-dialog/ConfirmFromCode.tsx?example"
import destructiveConfirm from "../../examples/alert-dialog/DestructiveConfirm.tsx?example"
import holdToConfirm from "../../examples/alert-dialog/HoldToConfirm.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Alert dialog",
  group: "Overlays",
  order: 2,
  lead: "Asks before something you can't take back.",
  uses: ["@ui-sdk/react/alert-dialog", "torph", "web-haptics"]
}

const PROPS = [
  {
    name: "AlertDialogTrigger.variant",
    type: "ButtonProps[\"variant\"]",
    default: "\"danger-soft\"",
    description: "Takes every Button look prop."
  },
  {
    name: "AlertDialogHeader.icon",
    type: "ReactNode",
    description: "Shown in a tinted circle that pops in."
  },
  {
    name: "AlertDialogHeader.tone",
    type: "\"danger\" | \"warning\" | \"neutral\"",
    default: "\"danger\"",
    description: "Tint behind the icon."
  },
  {
    name: "AlertDialogAction variant / size / block",
    type: "ButtonProps[\"variant\" | \"size\" | \"block\"]",
    default: "\"danger\" / \"lg\" / true",
    description: "AlertDialogCancel has the same props, with \"secondary\" for variant."
  },
  {
    name: "AlertDialogAction.value",
    type: "string",
    default: "\"confirm\"",
    description: "What createConfirm() resolves true for."
  },
  {
    name: "AlertDialogAction.action",
    type: "(event, details) => unknown",
    description: "Runs first; a Promise keeps it open."
  },
  {
    name: "AlertDialogHoldAction.onConfirm",
    type: "() => void",
    description: "Runs once the 1.5s hold completes, then the dialog closes."
  },
  {
    name: "AlertDialogHoldAction.label",
    type: "string",
    default: "\"Hold to confirm\"",
    description: "Morphs to holdingLabel and doneLabel."
  },
  {
    name: "AlertDialogHoldAction.holdingLabel / doneLabel",
    type: "string",
    default: "\"Keep holding\" / \"Done\"",
    description: "Shown while held, and once the hold completes."
  },
  {
    name: "AlertDialogHoldAction.armedLabel",
    type: "string",
    default: "\"Press again to confirm\"",
    description: "A screen reader or switch click can't hold, so it arms the button. A second click confirms."
  },
  {
    name: "dismissible",
    type: "boolean",
    default: "true",
    description: "Escape closes it. An outside press never does."
  }
] as const

export default function AlertDialogPage() {
  return (
    <>
      <Section title="Destructive confirm">
        <Preview example={destructiveConfirm} />
        <Note>
          When a control replaces the trigger, keep both inside the AlertDialog. The dialog then closes with its
          animation and returns focus to the new control.
        </Note>
      </Section>

      <Section
        title="Hold to confirm"
        lead="For answers that can't be undone."
      >
        <Preview example={holdToConfirm} />
      </Section>

      <Section
        title="Async action"
        lead="A Promise keeps the dialog open while pending."
      >
        <Preview height="lg" example={asyncAction} />
      </Section>

      <Section title="Confirm from code">
        <Preview height="lg" example={confirmFromCode} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
