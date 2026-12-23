import { useCallback, useMemo, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import type { ScheduleDialogProps, ScheduleSlot } from "@envoyos/tide-ui/tide/suggestions/schedule-dialog"
import { ScheduleDialog } from "@envoyos/tide-ui/tide/suggestions/schedule-dialog"
import { toast } from "@envoyos/tide-ui/toast"

import { ChoiceBar } from "../../docs/choice-bar.tsx"
import { Note, Preview, Section } from "../../docs/kit.tsx"
import { DemoBar } from "../../docs/states.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Schedule dialog",
  group: "Suggestions",
  order: 4,
  lead:
    "When to be reminded to post, or to write a reply: the best times, or any day and quarter hour, on the user's clock.",
  uses: ["@ui-sdk/react/dialog", "@ui-sdk/react/calendar", "@ui-sdk/react/select"]
}

const ZONE = "Asia/Kolkata"

const HOUR = 3_600_000

const BEST = [
  { hours: 2, activity: 31 },
  { hours: 5, activity: 64 },
  { hours: 20, activity: 88 },
  { hours: 28, activity: 52 },
  { hours: 44, activity: 70 }
] as const

/** Example best times: whole hours from when the dialog opens, with made-up activity. */
const slotsFrom = (now: number): ReadonlyArray<ScheduleSlot> =>
  BEST.map(({ hours, activity }) => ({
    at: new Date(Math.ceil(now / HOUR + hours) * HOUR),
    activity
  }))
const NO_SLOTS: ReadonlyArray<ScheduleSlot> = []

const SAID = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, dateStyle: "medium", timeStyle: "short" })
const said = (at: Date) => {
  toast.success({ title: `Scheduled for ${SAID.format(at)}` })
  return true
}

type Demo = "post" | "shaded" | "reply" | "loading" | "none" | "scheduled"

/** Example shading: mornings, lunch and evenings good, nights not, on the dialog's clock. */
const HOUR_OF = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "numeric", hourCycle: "h23" })
const shading = (at: Date) => {
  const hour = Number(HOUR_OF.format(at))
  const peak = (centre: number, width: number) => Math.exp(-((hour - centre) ** 2) / (2 * width ** 2))
  return Math.min(1, peak(9, 1.5) * 0.8 + peak(13, 1.2) * 0.6 + peak(20, 1.8))
}

type DemoProps = Omit<ScheduleDialogProps, "open" | "onOpenChange" | "onSchedule">

const POST = "Schedule it"
const REPLY = "Schedule a reminder"

function demoProps(demo: Demo, now: number): DemoProps {
  const slots = slotsFrom(now)
  switch (demo) {
    case "post":
      return { slots, timeZone: ZONE, title: POST }
    case "shaded":
      return { slots, timeZone: ZONE, shading, title: POST }
    case "reply":
      return { slots, timeZone: ZONE, until: new Date(now + 6 * HOUR), title: REPLY }
    case "loading":
      return { slots: undefined, timeZone: ZONE, title: POST }
    case "none":
      return { slots: NO_SLOTS, timeZone: ZONE, title: POST }
    case "scheduled":
      return { slots, timeZone: ZONE, scheduledAt: slots[2]?.at ?? null, title: POST }
  }
}

const OPTIONS = [
  ["post", "A post"],
  ["shaded", "With shading"],
  ["reply", "A reply that expires"],
  ["loading", "Times loading"],
  ["none", "No best times"],
  ["scheduled", "Already scheduled"]
] as const

function Demos() {
  const [demo, setDemo] = useState<Demo>("post")
  const [open, setOpen] = useState(false)
  // Times are worked out on each open, so a tab left open for hours never offers best times in the past.
  const [now, setNow] = useState(Date.now)
  const show = useCallback(() => {
    setNow(Date.now())
    setOpen(true)
  }, [])
  const props = useMemo(() => demoProps(demo, now), [demo, now])
  return (
    <div className="flex w-full max-w-[600px] flex-col gap-4">
      <DemoBar>
        <ChoiceBar label="State" options={OPTIONS} value={demo} onChange={setDemo} />
      </DemoBar>
      <Button variant="secondary" onClick={show} className="self-center">Open the dialog</Button>
      <ScheduleDialog open={open} onOpenChange={setOpen} onSchedule={said} {...props} />
    </div>
  )
}

export default function ScheduleDialogPage() {
  return (
    <Section
      title="States"
      lead="A post, a post with each time shaded by how good it is, a reply with its expiry, times loading, none to suggest, and one already scheduled."
    >
      <Preview height="md">
        <Demos />
      </Preview>
      <Note>
        Open the time list to see the shading. With no best times, the list says so and the calendar still works. The
        best open time is chosen when the dialog opens, so Schedule is one press away. Only future times are available.
      </Note>
      <Note>
        A time past a reply's expiry keeps the suggestion through the scheduled day. An already scheduled suggestion
        offers Move. Open the dialog from a suggestion's menu, or press P in Suggestions. On phones it opens as a sheet.
      </Note>
    </Section>
  )
}
