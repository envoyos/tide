import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { ButtonGroup, ButtonGroupSeparator } from "@envoyos/tide-ui/button-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  RocketIcon,
  RotateCcwIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon
} from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

import { copyText } from "../../docs/clipboard.ts"
import { Note, Preview, PropsTable, Section, Specimen } from "../../docs/kit.tsx"
import basic from "../../examples/button-group/Basic.tsx?example"
import splitButton from "../../examples/button-group/SplitButton.tsx?example"
import stepper from "../../examples/button-group/Stepper.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Button group",
  group: "Actions",
  order: 2,
  lead: "Buttons joined into one control."
}

const ZOOM_STEPS = [50, 75, 100, 125, 150, 200] as const

const WEEK_START = new Date(2026, 11, 7)
const DAY_MS = 86_400_000
const SHORT_DATE = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })

const EYE = <EyeIcon aria-hidden="true" />
const ROCKET = <RocketIcon aria-hidden="true" />
const UNDO = <UndoIcon aria-hidden="true" />

const slowly = () => new Promise((resolve) => setTimeout(resolve, 1200))

const copyPath = async () => {
  if (await copyText("src/components/header.tsx")) toast.success("Copied the file path")
}

const archive = () => toast("Archived 3 conversations")
const report = () => toast.warning("Reported 3 conversations as spam")
const snooze = () => toast("Snoozed 3 conversations until tomorrow")

const discard = () => toast("Discarded your changes")
const save = async () => {
  await slowly()
  toast.success("Settings saved")
}

const PROPS = [
  {
    name: "orientation",
    type: "\"horizontal\" | \"vertical\"",
    default: "\"horizontal\"",
    description: "Which way the buttons join."
  },
  {
    name: "attached",
    type: "boolean",
    default: "true",
    description: "Join the buttons, or space them 8px apart."
  },
  {
    name: "ButtonGroupSeparator",
    type: "component",
    description: "A divider for buttons that share a fill."
  },
  {
    name: "ButtonGroupText",
    type: "component",
    description: "A static cell, like a unit or a value."
  }
] as const

function DeployButton() {
  const deploy = useCallback(async () => {
    await slowly()
    toast.success("Deployed to production", { description: "main at 4f2a9c1, live in 38s" })
  }, [])
  const run = useCallback((value: string) => {
    if (value === "preview") {
      toast("Preview deployment started", { description: "feat/header at 4f2a9c1" })
    }
    if (value === "promote") {
      toast.success("Promoted the preview to production")
    }
    if (value === "rollback") {
      toast.warning("Rolled back to the deployment from yesterday")
    }
  }, [])

  return (
    <ButtonGroup aria-label="Deploy">
      <Button variant="accent" onClick={deploy} pendingAnnouncement="Deploying">
        Deploy
      </Button>
      <DropdownMenu onAction={run}>
        <DropdownMenuTrigger variant="accent" size="icon" aria-label="More deploy options">
          <ChevronDownIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem value="preview" icon={EYE}>
            Deploy a preview
          </DropdownMenuItem>
          <DropdownMenuItem value="promote" icon={ROCKET}>
            Promote to production
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem value="rollback" icon={UNDO}>
            Roll back
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}

function WeekPager() {
  const [offset, setOffset] = useState(0)
  const previous = useCallback(() => setOffset((value) => value - 1), [])
  const next = useCallback(() => setOffset((value) => value + 1), [])
  const today = useCallback(() => setOffset(0), [])
  const start = new Date(WEEK_START.getTime() + offset * 7 * DAY_MS)
  const end = new Date(start.getTime() + 6 * DAY_MS)

  return (
    <div className="flex flex-col items-center gap-2">
      <ButtonGroup aria-label="Week">
        <Button variant="secondary" size="icon" aria-label="Previous week" onClick={previous}>
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <ButtonGroupSeparator />
        <Button variant="secondary" onClick={today} disabled={offset === 0} focusableWhenDisabled>
          This week
        </Button>
        <ButtonGroupSeparator />
        <Button variant="secondary" size="icon" aria-label="Next week" onClick={next}>
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </ButtonGroup>
      <span className="text-[13px] text-fg-muted tabular" aria-live="polite">
        {SHORT_DATE.format(start)} to {SHORT_DATE.format(end)}
      </span>
    </div>
  )
}

function ZoomControls() {
  const [step, setStep] = useState(2)
  const zoomIn = useCallback(() => setStep((value) => Math.min(ZOOM_STEPS.length - 1, value + 1)), [])
  const zoomOut = useCallback(() => setStep((value) => Math.max(0, value - 1)), [])
  const reset = useCallback(() => setStep(2), [])

  return (
    <div className="flex items-center gap-3">
      <ButtonGroup orientation="vertical" aria-label="Zoom">
        <Button
          variant="outline"
          size="icon"
          aria-label="Zoom in"
          onClick={zoomIn}
          disabled={step === ZOOM_STEPS.length - 1}
          focusableWhenDisabled
        >
          <ZoomInIcon aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Reset zoom"
          onClick={reset}
          disabled={step === 2}
          focusableWhenDisabled
        >
          <RotateCcwIcon aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Zoom out"
          onClick={zoomOut}
          disabled={step === 0}
          focusableWhenDisabled
        >
          <ZoomOutIcon aria-hidden="true" />
        </Button>
      </ButtonGroup>
      <span className="w-12 text-sm font-medium tabular" aria-live="polite">{ZOOM_STEPS[step]}%</span>
    </div>
  )
}

export default function ButtonGroupPage() {
  return (
    <>
      <Section title="Basic">
        <Preview example={basic} />
      </Section>

      <Section title="Split button">
        <Preview example={splitButton} />
      </Section>

      <Section title="Joined fills">
        <Preview>
          <ButtonGroup aria-label="Conversation actions">
            <Button onClick={archive}>Archive</Button>
            <Button onClick={report}>Report</Button>
            <Button onClick={snooze}>Snooze</Button>
          </ButtonGroup>
          <WeekPager />
          <DeployButton />
          <ButtonGroup aria-label="Clipboard">
            <Button variant="secondary" onClick={copyPath}>
              Copy
            </Button>
            <ButtonGroupSeparator />
            <Button variant="secondary" disabled>
              Paste
            </Button>
          </ButtonGroup>
        </Preview>
      </Section>

      <Section title="Stepper">
        <Preview example={stepper} />
      </Section>

      <Section title="Orientation">
        <Preview height="lg">
          <Specimen label="vertical">
            <ZoomControls />
          </Specimen>
          <Specimen label="spaced">
            <ButtonGroup attached={false} aria-label="Confirm">
              <Button variant="ghost" onClick={discard}>
                Cancel
              </Button>
              <Button onClick={save} pendingAnnouncement="Saving">
                Save
              </Button>
            </ButtonGroup>
          </Specimen>
        </Preview>
      </Section>

      <Section title="Guidance">
        <Note tone="dont">
          Don't join buttons of different variants, except a split button. The shape stops reading as one.
        </Note>
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
