import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { RocketIcon } from "@envoyos/tide-ui/icons"
import { ProgressSteps, type Step } from "@envoyos/tide-ui/progress"
import { toast } from "@envoyos/tide-ui/toast"

const STEPS = [
  { id: "install", label: "Install dependencies", meta: "318 packages" },
  { id: "build", label: "Build the app", meta: "Website" },
  { id: "deploy", label: "Deploy to production", meta: "3 regions" }
] as const

export default function Steps() {
  const [done, setDone] = useState(-1)
  const timers = useRef<Array<number>>([])
  const start = useCallback(() => {
    for (const id of timers.current) {
      window.clearTimeout(id)
    }
    setDone(0)
    timers.current = [1400, 2800, 3800].map((at, index) => window.setTimeout(() => setDone(index + 1), at))
    timers.current.push(
      window.setTimeout(
        () => toast.success("Deployed to production", { description: "Website is live in 3 regions." }),
        3800
      )
    )
  }, [])
  useEffect(
    () => () => {
      for (const id of timers.current) {
        window.clearTimeout(id)
      }
    },
    []
  )
  const steps = useMemo<Array<Step>>(
    () =>
      STEPS.map((step, index) => ({
        ...step,
        status: done < 0 ? "pending" : index < done ? "done" : index === done ? "active" : "pending"
      })),
    [done]
  )
  const running = done >= 0 && done < STEPS.length
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-4">
      <ProgressSteps steps={steps} />
      <Button block onClick={start} loading={running}>
        <RocketIcon aria-hidden="true" />
        {done >= STEPS.length ? "Deploy again" : "Deploy"}
      </Button>
    </div>
  )
}
