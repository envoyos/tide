import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import {
  BotIcon,
  CheckIcon,
  ChevronLeftIcon,
  EyeIcon,
  type LucideIcon,
  PencilIcon,
  PuzzleIcon
} from "@envoyos/tide-ui/icons"
import { MorphHeight, MorphSwap } from "@envoyos/tide-ui/morph"
import { AnimatePresence, motion } from "motion/react"

interface Choice {
  readonly id: string
  readonly Icon: LucideIcon
  readonly title: string
  readonly detail: string
  readonly tag: string
}

const STEPS: ReadonlyArray<
  { readonly title: string; readonly action: string; readonly choices: ReadonlyArray<Choice> }
> = [
  {
    title: "Connect a device",
    action: "Continue",
    choices: [
      { id: "extension", Icon: PuzzleIcon, title: "The extension", detail: "Reads X as you browse", tag: "Code" },
      { id: "agent", Icon: BotIcon, title: "An agent", detail: "Claude or another MCP client", tag: "Token" }
    ]
  },
  {
    title: "What it may do",
    action: "Make the device",
    choices: [
      {
        id: "read",
        Icon: EyeIcon,
        title: "Read",
        detail: "Accounts, captures, suggestions and results",
        tag: "1 scope"
      },
      {
        id: "write",
        Icon: PencilIcon,
        title: "Read and write",
        detail: "Also suggestions, notes and plans",
        tag: "2 scopes"
      }
    ]
  }
]

// ConnectKit's heading: the title sits outside the pages and crossfades on its own.
const TITLE_IN = { opacity: 0 } as const
const TITLE_SHOWN = { opacity: 1 } as const
const TITLE_TRANSITION = { duration: 0.17 } as const

function ChoiceRow({ choice, selected, onSelect }: {
  readonly choice: Choice
  readonly selected: boolean
  readonly onSelect: (id: string) => void
}) {
  const select = useCallback(() => onSelect(choice.id), [choice.id, onSelect])
  const { Icon } = choice
  return (
    <li className="[&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]">
      <button
        type="button"
        aria-pressed={selected}
        onClick={select}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-hover focus-ring"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-bg-3 text-icon-strong">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium text-fg">{choice.title}</span>
          <span className="truncate text-[13px] text-fg-muted">{choice.detail}</span>
        </span>
        <span className="text-sm font-medium text-fg tabular">{choice.tag}</span>
        <span
          className={`grid size-5 shrink-0 place-items-center rounded-full transition-colors ${
            selected ? "bg-accent-solid text-white" : "shadow-[inset_0_0_0_1.5px_var(--color-border-strong)]"
          }`}
        >
          {selected ? <CheckIcon className="size-3.5" aria-hidden="true" /> : null}
        </span>
      </button>
    </li>
  )
}

export default function Morph() {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [chosen, setChosen] = useState<ReadonlyArray<string>>(["agent", "write"])
  const forward = useCallback(() => {
    setDirection(1)
    setStep((value) => (value + 1) % STEPS.length)
  }, [])
  const back = useCallback(() => {
    setDirection(-1)
    setStep((value) => Math.max(0, value - 1))
  }, [])
  const choose = useCallback(
    (id: string) => setChosen((current) => current.map((value, index) => (index === step ? id : value))),
    [step]
  )
  const current = STEPS[step]
  if (current === undefined) return null
  return (
    <div className="w-[420px] max-w-full overflow-hidden rounded-2xl bg-bg shadow-hairline">
      <div className="relative flex h-14 items-center justify-between px-3">
        <AnimatePresence initial={false}>
          {step > 0 ?
            (
              <motion.span
                key="back"
                initial={TITLE_IN}
                animate={TITLE_SHOWN}
                exit={TITLE_IN}
                transition={TITLE_TRANSITION}
              >
                <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={back}>
                  <ChevronLeftIcon aria-hidden="true" />
                </Button>
              </motion.span>
            ) :
            null}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          <motion.p
            key={current.title}
            initial={TITLE_IN}
            animate={TITLE_SHOWN}
            exit={TITLE_IN}
            transition={TITLE_TRANSITION}
            className="pointer-events-none absolute inset-x-14 text-center text-[17px] font-semibold"
          >
            {current.title}
          </motion.p>
        </AnimatePresence>
        <span className="ms-auto pe-2 text-[13px] text-fg-subtle tabular">
          {step + 1} of {STEPS.length}
        </span>
      </div>
      <MorphHeight>
        <MorphSwap id={step} direction={direction}>
          <div className="flex flex-col gap-4 px-5 pt-1 pb-5">
            <ul className="overflow-hidden rounded-xl shadow-hairline">
              {current.choices.map((choice) => (
                <ChoiceRow
                  key={choice.id}
                  choice={choice}
                  selected={chosen[step] === choice.id}
                  onSelect={choose}
                />
              ))}
            </ul>
            <Button block size="lg" onClick={forward}>
              {current.action}
            </Button>
          </div>
        </MorphSwap>
      </MorphHeight>
    </div>
  )
}
