import { Chart } from "@envoyos/tide-ui/chart"
import { defaultFormatSettings, makeFormat } from "@envoyos/tide-ui/format"
import { Figure } from "@envoyos/tide-ui/tide/figure"
import { useMemo } from "react"
import { HOUR_MINUTES } from "../../protocol/Counts.ts"

// The extension has no owner settings: the browser's zone on the default 24-hour clock.
const TIME = makeFormat(defaultFormatSettings)

/** Records captured in each of the last 60 minutes, as bars, with the hour's total. */
export function Activity({ lastHour, now }: { readonly lastHour: ReadonlyArray<number>; readonly now: number }) {
  // Labels change once a minute, not with every read, so the bars only rise when the window moves.
  const minute = Math.floor(now / 60_000)
  const labels = useMemo(
    () => Array.from({ length: HOUR_MINUTES }, (_, index) => TIME.time((minute - HOUR_MINUTES + 1 + index) * 60_000)),
    [minute]
  )
  const series = useMemo(() => [{ key: "records", label: "Records", values: lastHour }], [lastHour])
  const total = lastHour.reduce((sum, records) => sum + records, 0)

  return (
    <section aria-label="Last hour" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between text-[13px] text-fg-muted">
        <span>Last hour</span>
        <span>
          <Figure value={total} compact={total >= 10_000} className="font-medium text-fg" /> records
        </span>
      </div>
      <Chart
        type="bar"
        labels={labels}
        series={series}
        height={96}
        label="Records captured each minute over the last hour"
        className="[&_text]:text-[10px]"
      />
    </section>
  )
}
