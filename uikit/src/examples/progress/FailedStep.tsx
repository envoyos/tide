import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { RotateCcwIcon } from "@envoyos/tide-ui/icons"
import { ProgressSteps, type Step, type StepStatus } from "@envoyos/tide-ui/progress"
import { toast } from "@envoyos/tide-ui/toast"

const FAILED: readonly [StepStatus, StepStatus, StepStatus] = ["done", "error", "pending"]

const STEPS = [
  { id: "install", label: "Install dependencies", meta: "318 packages" },
  { id: "build", label: "Build the app", meta: "Website" },
  { id: "deploy", label: "Deploy to production", meta: "3 regions" }
] as const

export default function FailedStep() {
  const [statuses, setStatuses] = useState(FAILED)
  const timers = useRef<Array<number>>([])
  useEffect(
    () => () => {
      for (const id of timers.current) {
        window.clearTimeout(id)
      }
    },
    []
  )
  const retry = useCallback(() => {
    setStatuses(["done", "active", "pending"])
    timers.current = [
      window.setTimeout(() => setStatuses(["done", "done", "active"]), 1400),
      window.setTimeout(() => {
        setStatuses(["done", "done", "done"])
        toast.success("Deployed on the second try")
      }, 2600)
    ]
  }, [])
  const reset = useCallback(() => setStatuses(FAILED), [])
  const steps = useMemo<Array<Step>>(
    () => STEPS.map((step, index) => ({ ...step, status: statuses[index] ?? "pending" })),
    [statuses]
  )
  const failed = statuses.includes("error")
  const running = statuses.includes("active")
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-4">
      <ProgressSteps steps={steps} />
      {failed || running ?
        (
          <Button block onClick={retry} loading={running}>
            <RotateCcwIcon aria-hidden="true" />
            Retry build
          </Button>
        ) :
        (
          <Button block variant="secondary" onClick={reset}>
            Reset
          </Button>
        )}
    </div>
  )
}
