import { type MouseEvent, useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { SkipDialog, type SkipFeedback } from "@envoyos/tide-ui/tide/suggestions/skip-dialog"
import { toast } from "@envoyos/tide-ui/toast"

import { Note, Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Skip popover",
  group: "Suggestions",
  order: 5,
  lead:
    "Skip, with why: the reasons as chips to pick any of, and the user's own words for the agent. Nothing picked is a quick skip.",
  uses: ["@ui-sdk/react/popover"]
}

const restored = () => toast("Back in the tray")
const skipped = ({ reasons, note }: SkipFeedback) => {
  toast.success({
    title: reasons.length === 0 && note === undefined ? "Skipped" : "Skipped. Your agent will read why.",
    action: { label: "Undo", onAction: restored }
  })
  return true
}

function Demos() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  const show = useCallback((event: MouseEvent<HTMLElement>) => {
    setAnchor(event.currentTarget)
    setOpen(true)
  }, [])
  return (
    <div className="flex w-full max-w-[600px] flex-col gap-4">
      <DemoBar />
      <Button variant="secondary" onClick={show} className="self-center">Skip…</Button>
      <SkipDialog anchor={anchor} open={open} onOpenChange={setOpen} onSkip={skipped} />
    </div>
  )
}

export default function SkipDialogPage() {
  return (
    <Section
      title="States"
      lead="Open it, pick none, one or several of the ten reasons, and say why in your own words, or not."
    >
      <Preview height="md">
        <Demos />
      </Preview>
      <Note>
        The line beside Skip says what will go to the agent: a quick skip, the reasons picked, or the user's words. ⌘↩
        in the field skips. Open it from a row's ⋯ menu, or press S in Suggestions. The agent reads the reasons and
        words before it proposes again.
      </Note>
    </Section>
  )
}
