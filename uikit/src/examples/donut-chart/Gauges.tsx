import { useCallback, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { RadialGauge } from "@envoyos/tide-ui/donut-chart"
import { PlusIcon, Trash2Icon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const formatCount = (value: number) => value.toLocaleString()
const formatPercent = (value: number) => `${value}%`

function UsageGauge() {
  const [used, setUsed] = useState(724)
  const gain = useCallback(() => {
    setUsed((value) => Math.min(value + 61, 1000))
    if (used + 61 >= 900) {
      toast.warning("Storage almost full", { description: "Free up space or upgrade your plan." })
    }
  }, [used])
  const clear = useCallback(() => {
    setUsed(0)
    toast.success(`Freed ${used.toLocaleString()} GB`, { description: "Old backups and trash were removed." })
  }, [used])
  return (
    <div className="flex flex-col items-center gap-4">
      <RadialGauge
        value={used}
        max={1000}
        label="Storage used"
        caption="of 1,000 GB"
        format={formatCount}
      />
      <div className="flex gap-2">
        <Button variant="secondary" onClick={clear} disabled={used === 0}>
          <Trash2Icon aria-hidden="true" />
          Clean up
        </Button>
        <Button onClick={gain} disabled={used >= 1000}>
          <PlusIcon aria-hidden="true" />
          Upload 61 GB
        </Button>
      </div>
    </div>
  )
}

export default function Gauges() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-8">
      <UsageGauge />
      <RadialGauge
        value={38}
        max={100}
        color="leaf"
        label="Sprint progress"
        caption="complete"
        format={formatPercent}
        size={140}
        thickness={12}
      />
      <RadialGauge
        value={92}
        max={100}
        color="ember"
        label="API quota used"
        caption="of quota"
        format={formatPercent}
        size={140}
        thickness={12}
      />
    </div>
  )
}
