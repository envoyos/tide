import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Timeline, TimelineConnector, TimelineItem, TimelineMarker, TimelineTitle } from "@envoyos/tide-ui/timeline"
import { toast } from "@envoyos/tide-ui/toast"
import { CheckIcon, RotateCcwIcon } from "lucide-react"

const SETUP = ["Create your workspace", "Invite your team", "Connect a payment method"] as const

export default function Status() {
  const [current, setCurrent] = useState(1)
  const finished = current === SETUP.length
  const complete = useCallback(() => {
    setCurrent((value) => value + 1)
    if (current === SETUP.length - 1) {
      toast.success("Setup complete", { description: "Your workspace is ready." })
    }
  }, [current])
  const restart = useCallback(() => setCurrent(0), [])
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-5">
      <Timeline aria-label="Setup">
        {SETUP.map((title, index) => {
          const status = index < current ? "complete" : index === current ? "current" : "upcoming"
          return (
            <TimelineItem key={title} status={status}>
              <TimelineMarker tone={status === "complete" ? "valid" : "dot"}>
                {status === "complete" ? <CheckIcon aria-hidden="true" strokeWidth={3} /> : null}
              </TimelineMarker>
              <TimelineConnector />
              <TimelineTitle className={status === "upcoming" ? "text-fg-subtle" : ""}>{title}</TimelineTitle>
            </TimelineItem>
          )
        })}
      </Timeline>
      {finished ?
        (
          <Button variant="secondary" onClick={restart} className="self-start">
            <RotateCcwIcon aria-hidden="true" />
            Start over
          </Button>
        ) :
        (
          <Button onClick={complete} className="self-start">
            <CheckIcon aria-hidden="true" />
            Complete this step
          </Button>
        )}
    </div>
  )
}
