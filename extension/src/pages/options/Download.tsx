import { useAtom } from "@effect/atom-react/Hooks"
import { Alert } from "@envoyos/tide-ui/alert"
import { Button } from "@envoyos/tide-ui/button"
import { Field, FieldLabel } from "@envoyos/tide-ui/field"
import { numbers } from "@envoyos/tide-ui/format"
import { Input } from "@envoyos/tide-ui/input"
import { NativeSelect, NativeSelectOption } from "@envoyos/tide-ui/native-select"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import * as Cause from "effect/Cause"
import * as Option from "effect/Option"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import type * as Atom from "effect/reactivity/Atom"
import { DownloadIcon } from "lucide-react"
import { type ChangeEvent, useCallback, useState } from "react"
import { type RangeChoice, rangeOf } from "../../archive/Ranges.ts"
import { problemWords } from "../../protocol/Background.ts"
import type { Status } from "../../protocol/Status.ts"
import { downloadAtom } from "./downloads.ts"
import { Section } from "./Section.tsx"

const timeOf = (value: string): number | null => {
  const at = new Date(value).getTime()
  return Number.isNaN(at) ? null : at
}

interface Outcome {
  readonly tone: "success" | "neutral" | "danger"
  readonly message: string
}

const outcomeOf = (result: Atom.Type<typeof downloadAtom>): Outcome | null => {
  if (result.waiting || AsyncResult.isInterrupted(result)) return null
  switch (result._tag) {
    case "Initial":
      return null
    case "Success":
      return result.value === null
        ? { tone: "neutral", message: "Nothing was kept from then." }
        : {
          tone: "success",
          message: `Saved ${numbers.number(result.value.records)} captures, ${numbers.bytes(result.value.bytes)}.`
        }
    case "Failure": {
      const error = Option.getOrUndefined(Cause.findErrorOption(result.cause))
      return {
        tone: "danger",
        message: error?._tag === "StorageError"
          ? problemWords(error)
          : "The download couldn't be prepared. Try again, or a shorter range."
      }
    }
  }
}

/** Downloads kept captures as a `.ndjson.gz` file, one record per line: a range, and one account or all. */
export function Download({ status }: { readonly status: Status }) {
  const [choice, setChoice] = useState<RangeChoice>("today")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [viewerId, setViewerId] = useState<string | null>(null)
  const [downloaded, start] = useAtom(downloadAtom)
  const outcome = outcomeOf(downloaded)

  // Whether the range can be downloaded doesn't depend on the time: only a custom one can be incomplete.
  const complete = rangeOf(choice, 0, 0, { from: timeOf(from), to: timeOf(to) }) !== undefined

  const download = useCallback(
    () => start({ range: choice, custom: { from: timeOf(from), to: timeOf(to) }, viewerId }),
    [choice, from, start, to, viewerId]
  )

  const chooseAccount = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => setViewerId(event.target.value === "" ? null : event.target.value),
    []
  )
  const pick = useCallback((value: string | null) => {
    if (value === "hour" || value === "today" || value === "all" || value === "custom") setChoice(value)
  }, [])

  return (
    <Section id="download" title="Download">
      <SegmentedControl size="sm" block value={choice} onValueChange={pick} aria-label="Range">
        <SegmentedControlItem value="hour">Last hour</SegmentedControlItem>
        <SegmentedControlItem value="today">Today</SegmentedControlItem>
        <SegmentedControlItem value="all">All</SegmentedControlItem>
        <SegmentedControlItem value="custom">Custom</SegmentedControlItem>
      </SegmentedControl>
      {choice === "custom" && (
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel>From</FieldLabel>
            <Input type="datetime-local" value={from} onValueChange={setFrom} />
          </Field>
          <Field>
            <FieldLabel>To</FieldLabel>
            <Input type="datetime-local" value={to} onValueChange={setTo} />
          </Field>
        </div>
      )}
      {status.handles.length > 0 && (
        <Field>
          <FieldLabel>Account</FieldLabel>
          <NativeSelect value={viewerId ?? ""} onChange={chooseAccount}>
            <NativeSelectOption value="">All accounts</NativeSelectOption>
            {status.handles.map(({ handle, viewerId: id }) => (
              <NativeSelectOption key={id} value={id}>@{handle}</NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      {outcome !== null && <Alert tone={outcome.tone}>{outcome.message}</Alert>}
      <div>
        <Button
          variant="accent"
          disabled={downloaded.waiting || !complete || status.kept.records === 0}
          onClick={download}
        >
          <DownloadIcon />
          {downloaded.waiting ? "Preparing" : "Download"}
        </Button>
      </div>
      {status.kept.records === 0 && (
        <p className="-mt-2 text-[13px] text-fg-muted">
          Nothing is kept here yet. Turn on offline or keep captures above.
        </p>
      )}
    </Section>
  )
}
