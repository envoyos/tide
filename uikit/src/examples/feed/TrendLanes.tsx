import { type LaneTick, type TrendLane, TrendLanes as Lanes } from "@envoyos/tide-ui/tide/feed/trend-lanes"

const LANES: ReadonlyArray<TrendLane> = [
  {
    key: "a",
    name: "#buildinpublic",
    context: "Trending in Technology",
    promoted: false,
    from: 0.05,
    to: 0.98,
    when: "01:00 to 23:30",
    bestPosition: 1,
    times: 32
  },
  {
    key: "b",
    name: "TypeScript 7",
    context: "Technology",
    promoted: false,
    from: 0.3,
    to: 0.85,
    when: "07:00 to 20:00",
    bestPosition: 2,
    times: 19
  },
  {
    key: "c",
    name: "Ship faster",
    context: null,
    promoted: true,
    from: 0.75,
    to: 0.88,
    when: "18:00 to 21:00",
    bestPosition: 1,
    times: 4
  },
  {
    key: "d",
    name: "Vercel",
    context: "Technology",
    promoted: false,
    from: 0.85,
    to: 0.99,
    when: "20:30 to 23:45",
    bestPosition: 7,
    times: 5
  }
]
const TICKS: ReadonlyArray<LaneTick> = [
  { at: 0, label: "00:00" },
  { at: 1 / 3, label: "08:00" },
  { at: 2 / 3, label: "16:00" },
  { at: 1, label: "Now" }
]

export default function TrendLanes() {
  return (
    <div className="w-full max-w-[640px] rounded-[14px] bg-bg p-5 shadow-card dark:bg-bg-2">
      <Lanes lanes={LANES} ticks={TICKS} />
    </div>
  )
}
