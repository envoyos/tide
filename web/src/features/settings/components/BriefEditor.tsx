/**
 * The writing brief editor: one autosaving field per brief entry, with that field's proposals to accept, edit or turn
 * down.
 * @stability unstable
 * @since 0.0.1
 */
import { TZDate } from "@date-fns/tz"
import { useAtomRefresh, useAtomValue } from "@effect/atom-react/Hooks"
import type { Account } from "@envoyos/tide-domain/accounts/Account"
import { type AccountBrief, briefOf } from "@envoyos/tide-domain/memory/Brief"
import type { BriefField, MemoryEntry } from "@envoyos/tide-domain/memory/Memory"
import { DateField } from "@envoyos/tide-ui/date-field"
import { Input } from "@envoyos/tide-ui/input"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { ProposalRow } from "@envoyos/tide-ui/tide/memory/proposal-row"
import { format } from "date-fns"
import * as Exit from "effect/Exit"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useEffect, useId, useMemo, useRef } from "react"

import { memoryListAtom, memoryMoveAtom } from "../../../atoms/memory.ts"
import { useIsolatedWrite } from "../../../hooks/useIsolatedWrite.ts"
import { useMemoryMove } from "../../../hooks/useMemoryMove.ts"
import { useNow } from "../../../hooks/useNow.ts"
import { useAutosave } from "../hooks/useAutosave.ts"
import { type BriefValues, briefValuesOf, briefWrites } from "../model/accountForm.ts"
import { SaveError } from "./SaveError.tsx"

const FIELDS: ReadonlyArray<readonly [BriefField, string, string?]> = [
  ["focus", "Focus"],
  ["audience", "Audience"],
  ["voice", "Voice"],
  ["pillars", "Topics", "Separate with commas"],
  ["avoid", "Avoid", "Separate with commas"],
  ["goal", "Goal"],
  ["cadence", "Posting frequency"]
]

const NO_ENTRIES: ReadonlyArray<MemoryEntry> = []
const EMPTY = briefOf([])
const EMPTY_VALUES = briefValuesOf(EMPTY)

function Proposal({ entry }: { readonly entry: MemoryEntry }) {
  const run = useMemoryMove()
  const accept = useCallback(() => run({ _tag: "Accept", id: entry.id }, "Couldn't accept it"), [entry.id, run])
  const reject = useCallback(
    (why?: string) =>
      run({ _tag: "Reject", id: entry.id, ...(why === undefined ? {} : { why }) }, "Couldn't turn it down"),
    [entry.id, run]
  )
  const edit = useCallback(
    (text: string) =>
      run({ _tag: "Update", id: entry.id, changes: { text } }, "Couldn't save it").then((saved) => saved && accept()),
    [accept, entry.id, run]
  )

  return <ProposalRow entry={entry} onAccept={accept} onEdit={edit} onReject={reject} />
}

/** The inputs for one field, bound to the form's values and named by the field's visible label. */
function Inputs({ field, id, hint, values, today, onValues }: {
  readonly field: BriefField
  readonly id: string
  readonly hint: string | undefined
  readonly values: BriefValues
  /** The first day a goal can end on, as "2026-12-31". */
  readonly today: string
  readonly onValues: (values: BriefValues) => void
}) {
  const text = useCallback(
    (key: "focus" | "audience" | "voice" | "pillars" | "avoid") =>
    (event: { readonly target: { readonly value: string } }) => onValues({ ...values, [key]: event.target.value }),
    [onValues, values]
  )
  const followers = useCallback(
    (event: { readonly target: { readonly value: string } }) =>
      onValues({ ...values, goal: { ...values.goal, followers: event.target.value } }),
    [onValues, values]
  )
  const by = useCallback((day: string) => onValues({ ...values, goal: { ...values.goal, by: day } }), [
    onValues,
    values
  ])
  const cadence = useCallback(
    (key: "posts" | "replies" | "threads" | "long") => (event: { readonly target: { readonly value: string } }) =>
      onValues({ ...values, cadence: { ...values.cadence, [key]: event.target.value } }),
    [onValues, values]
  )

  switch (field) {
    case "voice":
    case "focus":
    case "audience":
    case "pillars":
    case "avoid":
      return (
        <Textarea
          id={id}
          aria-describedby={hint === undefined ? undefined : id + "-hint"}
          value={values[field]}
          onChange={text(field)}
          maxLength={500}
          className="min-h-[68px] rounded-xl px-3 py-2"
        />
      )
    case "goal":
      return (
        <div
          role="group"
          aria-labelledby={id + "-label"}
          className="flex flex-wrap items-center gap-2 text-[14px] text-fg-muted"
        >
          <Input
            id={id}
            aria-label="Followers"
            inputMode="numeric"
            value={values.goal.followers}
            onChange={followers}
            className="w-28"
          />
          followers by
          <DateField aria-label="By date" value={values.goal.by} onValueChange={by} min={today} className="w-44" />
        </div>
      )
    case "cadence":
      return (
        <div
          role="group"
          aria-labelledby={id + "-label"}
          className="flex flex-wrap items-center gap-2 text-[14px] text-fg-muted"
        >
          <Input
            id={id}
            aria-label="Posts"
            inputMode="numeric"
            value={values.cadence.posts}
            onChange={cadence("posts")}
            className="w-16"
          />
          posts and
          <Input
            aria-label="Replies"
            inputMode="numeric"
            value={values.cadence.replies}
            onChange={cadence("replies")}
            className="w-16"
          />
          replies a day,
          <Input
            aria-label="Threads a week"
            inputMode="numeric"
            value={values.cadence.threads}
            onChange={cadence("threads")}
            className="w-16"
          />
          threads a week,
          <Input
            aria-label="Long pieces a month"
            inputMode="numeric"
            value={values.cadence.long}
            onChange={cadence("long")}
            className="w-16"
          />
          long pieces a month
        </div>
      )
    default:
      return null
  }
}

function FieldRow({ account, field, label, hint, brief, entries, today }: {
  readonly account: Account
  readonly field: BriefField
  readonly label: string
  readonly hint: string | undefined
  readonly brief: AccountBrief
  readonly entries: ReadonlyArray<MemoryEntry>
  readonly today: string
}) {
  const move = useIsolatedWrite(memoryMoveAtom)
  const active = entries.find((entry) => entry.field === field && entry.status === "active")
  const current = useRef(active)
  useEffect(() => {
    current.current = active
  }, [active])

  const defaults = useMemo(() => briefValuesOf(brief), [brief])
  const save = useCallback((values: BriefValues) => {
    // Only validate the field being edited. A past goal must not prevent a voice change.
    const result = briefWrites(account.id, EMPTY, { ...EMPTY_VALUES, [field]: values[field] }, today)
    if (result._tag === "Refused") return Promise.resolve(result.problem)

    const input = result.writes[0]
    const existing = current.current
    if (!input && !existing) return Promise.resolve(null)

    return move(input ? { _tag: "Write", input } : { _tag: "Retire", id: existing!.id }).then((exit) => {
      if (Exit.isFailure(exit)) return "Couldn’t save " + label.toLowerCase() + "."

      current.current = input ? exit.value : undefined
      return null
    })
  }, [account.id, field, label, move, today])

  const { value, change, flush, ...state } = useAutosave(defaults, save)
  const proposals = entries.filter((entry) => entry.field === field && entry.status === "proposed")
  const id = useId()

  return (
    <div className="grid min-w-0 gap-2 py-3" onBlur={flush}>
      {proposals.map((entry) => <Proposal key={entry.id} entry={entry} />)}
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <label id={id + "-label"} htmlFor={id} className="text-[15px] font-semibold">{label}</label>
        <SaveError {...state} />
      </div>
      {hint && <div id={id + "-hint"} className="text-[13px] text-fg-muted">{hint}</div>}
      <Inputs field={field} id={id} hint={hint} values={value} today={today} onValues={change} />
    </div>
  )
}

/**
 * Loads an account's brief entries and shows the brief's fields, with a skeleton while they load and a retry when they
 * fail.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function BriefEditor({ account, timeZone }: { readonly account: Account; readonly timeZone: string }) {
  const filters = useMemo(() => ({ scope: "account", account: account.id, kind: "brief" }) as const, [account.id])
  const result = useAtomValue(memoryListAtom(filters))
  const retry = useAtomRefresh(memoryListAtom(filters))
  const entries = AsyncResult.isSuccess(result) ? result.value.items : NO_ENTRIES

  if (AsyncResult.isFailure(result)) return <LoadProblem onRetry={retry}>Couldn't load the writing brief.</LoadProblem>

  return (
    <Skeleton loading={!AsyncResult.isSuccess(result)} label="Loading writing brief">
      <BriefFields account={account} timeZone={timeZone} entries={entries} />
    </Skeleton>
  )
}

/**
 * Shows the brief's fields for `entries` without loading them. Each field saves on its own and checks only itself, so a
 * past goal never blocks a voice change. Today is the date on the owner's `timeZone`.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function BriefFields(
  { account, timeZone, entries = NO_ENTRIES }: {
    readonly account: Account
    readonly timeZone: string
    readonly entries?: ReadonlyArray<MemoryEntry>
  }
) {
  const brief = useMemo(() => briefOf(entries.filter((entry) => entry.status === "active")), [entries])
  const now = useNow(60_000)
  const today = format(new TZDate(now, timeZone), "yyyy-MM-dd")

  return (
    <div className="flex flex-col">
      {FIELDS.map(([field, label, hint]) => (
        <FieldRow
          key={field}
          account={account}
          field={field}
          label={label}
          hint={hint}
          brief={brief}
          entries={entries}
          today={today}
        />
      ))}
    </div>
  )
}
