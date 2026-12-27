import { useCallback, useEffect, useRef, useState } from "react"

import { buttonVariants } from "@envoyos/tide-ui/button"
import { CheckIcon, CopyIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@envoyos/tide-ui/tooltip"
import { TextMorph } from "torph/react"

const LINK = "https://app.example.com/p/website"

export default function CopyFeedback() {
  const [copied, setCopied] = useState(false)
  // One reset timer, restarted on each copy, so rapid presses keep "Copied" up until the last one settles.
  const reset = useRef(0)
  useEffect(() => () => window.clearTimeout(reset.current), [])
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(LINK)
    } catch {
      toast.error("Couldn't copy", { description: "Select the link and copy it by hand." })
      return
    }
    setCopied(true)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setCopied(false), 1500)
  }, [])
  return (
    <Tooltip closeOnPress={false}>
      <TooltipTrigger
        className={buttonVariants({ variant: "soft", size: "icon" })}
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy link"}
      >
        {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </TooltipTrigger>
      <TooltipContent>
        <TextMorph>{copied ? "Copied" : "Copy link"}</TextMorph>
      </TooltipContent>
    </Tooltip>
  )
}
