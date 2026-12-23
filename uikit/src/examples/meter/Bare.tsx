import { Meter } from "@envoyos/tide-ui/meter"

export default function Bare() {
  return (
    <div className="flex w-full max-w-[400px] flex-col gap-6">
      <Meter value={62} showValue={false} aria-label="Memory usage" />
      <Meter value={12} max={14} showValue={false} aria-label="Days of logs kept" />
    </div>
  )
}
