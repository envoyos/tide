import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Trash2Icon, UploadIcon } from "@envoyos/tide-ui/icons"
import { Meter } from "@envoyos/tide-ui/meter"
import { toast } from "@envoyos/tide-ui/toast"

const gigabytes = (value: number) => `${value} of 40 GB`

export default function Changing() {
  const [used, setUsed] = useState(18)
  const upload = useCallback(() => {
    const next = Math.min(used + 4, 40)
    setUsed(next)
    if (next / 40 >= 0.9) {
      toast.warning("Storage is almost full", { description: `${40 - next} GB left on your plan.` })
    }
  }, [used])
  const free = useCallback(() => {
    const freed = Math.min(used, 8)
    setUsed(used - freed)
    toast.success("Old backups deleted", { description: `${freed} GB freed.` })
  }, [used])
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <Meter value={used} max={40} label="Storage used" format={gigabytes} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={upload} disabled={used >= 40}>
          <UploadIcon aria-hidden="true" />
          Upload 4 GB
        </Button>
        <Button variant="secondary" onClick={free} disabled={used === 0}>
          <Trash2Icon aria-hidden="true" />
          Delete old backups
        </Button>
      </div>
    </div>
  )
}
