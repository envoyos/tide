import { NicheMeter as Meter } from "@envoyos/tide-ui/tide/feed/niche-meter"

const LATEST = [true, true, false, true, true, true, true, false, true, true, true, true, true, false, true]

const SCATTERED = [true, false, false, true, false]

export default function NicheMeter() {
  return (
    <div className="grid w-full max-w-[760px] gap-4 sm:grid-cols-2">
      <div className="rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        <Meter share={0.8} level="strong" onTopic={12} posts={15} latest={LATEST} />
      </div>
      <div className="rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
        <Meter share={0.4} level="scattered" onTopic={2} posts={5} latest={SCATTERED} />
      </div>
    </div>
  )
}
