import { useCallback, useMemo, useState } from "react"

import { Alert } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { PauseIcon, PlayIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const finishProfile = () => toast.success("Profile complete", { description: "You can invite teammates now." })

export default function WithAction() {
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-3">
      <ProfileAlert />
      <DeploymentsAlert />
    </div>
  )
}

function ProfileAlert() {
  const [done, setDone] = useState(false)
  const finish = useCallback(() => {
    setDone(true)
    finishProfile()
  }, [])
  const undo = useCallback(() => setDone(false), [])
  const action = useMemo(
    () =>
      done ?
        (
          <Button size="sm" variant="ghost" onClick={undo}>
            Reset
          </Button>
        ) :
        (
          <Button size="sm" variant="primary" onClick={finish}>
            Finish setup
          </Button>
        ),
    [done, finish, undo]
  )
  return done ?
    <Alert tone="success" title="Your profile is complete" action={action} /> :
    <Alert tone="warning" title="Finish your profile to invite teammates" action={action} />
}

function DeploymentsAlert() {
  const [paused, setPaused] = useState(true)
  const resume = useCallback(() => {
    setPaused(false)
    toast.success("Deployments resumed", { description: "3 queued deploys are starting." })
  }, [])
  const pause = useCallback(() => {
    setPaused(true)
    toast("Deployments paused")
  }, [])
  const action = useMemo(
    () =>
      paused ?
        (
          <Button size="sm" variant="outline" onClick={resume}>
            <PlayIcon aria-hidden="true" />
            Resume
          </Button>
        ) :
        (
          <Button size="sm" variant="outline" onClick={pause}>
            <PauseIcon aria-hidden="true" />
            Pause
          </Button>
        ),
    [pause, paused, resume]
  )
  return paused ?
    <Alert title="Deployments are paused" action={action}>3 deploys are waiting.</Alert> :
    <Alert tone="success" title="Deployments are running" action={action} />
}
