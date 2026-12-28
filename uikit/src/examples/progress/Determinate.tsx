import { useCallback, useEffect, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { UploadIcon, XIcon } from "@envoyos/tide-ui/icons"
import { Progress } from "@envoyos/tide-ui/progress"
import { toast } from "@envoyos/tide-ui/toast"

export default function Determinate() {
  const [value, setValue] = useState(0)
  const [running, setRunning] = useState(false)
  const timer = useRef(0)
  const progress = useRef(0)
  const start = useCallback(() => {
    window.clearInterval(timer.current)
    progress.current = 0
    setValue(0)
    setRunning(true)
    timer.current = window.setInterval(() => {
      progress.current = Math.min(100, progress.current + 4 + Math.round(Math.random() * 8))
      setValue(progress.current)
      if (progress.current === 100) {
        window.clearInterval(timer.current)
        setRunning(false)
        toast.success("6 files uploaded", { description: "brand-assets, 48 MB" })
      }
    }, 250)
  }, [])
  const cancel = useCallback(() => {
    window.clearInterval(timer.current)
    setRunning(false)
    setValue(0)
    toast("Upload canceled")
  }, [])
  useEffect(() => () => window.clearInterval(timer.current), [])
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <Progress
        value={value}
        label={value >= 100 ? "Uploaded brand-assets" : running ? "Uploading brand-assets" : "brand-assets, 6 files"}
        showValue
      />
      <div className="flex gap-2">
        {running ?
          (
            <Button variant="secondary" onClick={cancel}>
              <XIcon aria-hidden="true" />
              Cancel
            </Button>
          ) :
          (
            <Button onClick={start}>
              <UploadIcon aria-hidden="true" />
              {value >= 100 ? "Upload again" : "Upload"}
            </Button>
          )}
      </div>
    </div>
  )
}
