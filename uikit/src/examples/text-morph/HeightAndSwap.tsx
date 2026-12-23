import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { MorphHeight, MorphSwap } from "@envoyos/tide-ui/morph"

const STEPS = [
  { title: "Pick a workspace", body: "Which workspace should this project live in?" },
  {
    title: "Choose a plan",
    body: "Free, Team or Enterprise. You can change it later from the workspace settings."
  },
  { title: "Done", body: "Your project is ready. Invite your team to get started." }
] as const

export default function HeightAndSwap() {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const back = useCallback(() => {
    setDirection(-1)
    setStep((value) => Math.max(0, value - 1))
  }, [])
  const next = useCallback(() => {
    setDirection(1)
    setStep((value) => (value + 1) % STEPS.length)
  }, [])
  const current = STEPS[step] ?? STEPS[0]
  return (
    <div className="flex w-full max-w-[340px] flex-col gap-4">
      <div className="rounded-2xl bg-bg shadow-card dark:bg-bg-2">
        <MorphHeight>
          <MorphSwap id={step} direction={direction} className="flex flex-col gap-1.5 p-5">
            <span className="text-[17px] leading-6 font-semibold">{current.title}</span>
            <p className="m-0 text-[15px] leading-[22px] text-fg-muted">{current.body}</p>
          </MorphSwap>
        </MorphHeight>
      </div>
      <div className="flex justify-between gap-2">
        <Button variant="secondary" onClick={back} disabled={step === 0}>
          Back
        </Button>
        <Button onClick={next}>{step === STEPS.length - 1 ? "Start over" : "Next"}</Button>
      </div>
    </div>
  )
}
