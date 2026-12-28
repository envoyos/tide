import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Checkbox } from "@envoyos/tide-ui/checkbox"
import { CheckIcon } from "@envoyos/tide-ui/icons"
import { Label } from "@envoyos/tide-ui/label"
import { TextMorph } from "torph/react"

export default function WithLabel() {
  const [accepted, setAccepted] = useState(false)
  const [created, setCreated] = useState(false)
  const change = useCallback((checked: boolean | "indeterminate") => {
    setAccepted(checked === true)
    setCreated(false)
  }, [])
  const create = useCallback(() => setCreated(true), [])
  return (
    <div className="flex w-full max-w-80 flex-col gap-4">
      <Label>
        <Checkbox checked={accepted} onCheckedChange={change} />
        Accept the terms of service
      </Label>
      <Label>
        <Checkbox defaultChecked />
        Send me a weekly summary
      </Label>
      <Label className="items-start leading-snug">
        <Checkbox className="mt-px" />
        Keep me signed in on this device for 30 days, and ask me to confirm again before any change to billing or
        security settings
      </Label>
      <Label>
        <Checkbox disabled />
        Enable beta features (coming soon)
      </Label>
      <Button disabled={!accepted} onClick={create} className="mt-1 self-start">
        {created ? <CheckIcon aria-hidden="true" /> : null}
        <TextMorph>{created ? "Account created" : "Create account"}</TextMorph>
      </Button>
    </div>
  )
}
