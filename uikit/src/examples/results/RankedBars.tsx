import { RankedBars as Bars, type RankedRow } from "@envoyos/tide-ui/tide/charts/ranked-bars"

const COUNTRIES: ReadonlyArray<RankedRow> = [
  { key: "us", label: "United States", value: 43 },
  { key: "uk", label: "United Kingdom", value: 16 },
  { key: "in", label: "India", value: 13 },
  { key: "de", label: "Germany", value: 10 }
]
const percent = (value: number) => `${value}%`

export default function RankedBars() {
  return (
    <div className="w-full max-w-[420px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Bars rows={COUNTRIES} label="Example audience by country" format={percent} />
    </div>
  )
}
