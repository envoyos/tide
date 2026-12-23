import { type DiffPart, DraftDiff as Diff } from "@envoyos/tide-ui/tide/results/draft-diff"

const DIFF: ReadonlyArray<DiffPart> = [
  { kind: "same", text: "Week 9" },
  { kind: "removed", text: ": " },
  { kind: "added", text: " numbers: " },
  { kind: "same", text: "212 signups, 19 paid. " },
  { kind: "removed", text: "Changing the price " },
  { kind: "added", text: "The pricing change " },
  { kind: "same", text: "did nothing." }
]

export default function DraftDiff() {
  return <Diff parts={DIFF} className="w-full max-w-[720px]" />
}
