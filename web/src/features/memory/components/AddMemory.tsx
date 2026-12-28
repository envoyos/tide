/**
 * The box the owner types memory into: a preference, a fact, an example or an idea.
 * @stability unstable
 * @since 0.1.0
 */
import type { AccountId } from "@envoyos/tide-domain/Ids"
import { MEMORY_TEXT_LIMIT } from "@envoyos/tide-domain/memory/Memory"
import { Button } from "@envoyos/tide-ui/button"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { kindWords } from "@envoyos/tide-ui/tide/memory/memory-words"
import { type ChangeEvent, type ReactNode, useCallback, useId, useState } from "react"

import { useMemoryMove } from "../../../hooks/useMemoryMove.ts"

const KINDS = ["preference", "fact", "example", "idea"] as const

type Kind = typeof KINDS[number]

const HINTS: Readonly<Record<Kind, string>> = {
  preference: "How your agent should write and what it should avoid.",
  fact: "Something true your agent can use in a post.",
  example: "A post in the voice you want. Paste it as it is.",
  idea: "Something to post about later."
}

/**
 * Adds what the owner types to memory, active at once: for `account`, or for every account without one. `children`
 * sit beside the kinds, for a choice of account.
 * @stability unstable
 * @category components
 * @since 0.1.0
 */
export function AddMemory({ account, children }: {
  readonly account?: AccountId | undefined
  readonly children?: ReactNode
}) {
  const run = useMemoryMove()
  const hint = useId()

  const [kind, setKind] = useState<Kind>("preference")
  const pick = useCallback((value: string | null) => setKind((now) => KINDS.find((item) => item === value) ?? now), [])
  const [text, setText] = useState("")
  const write = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => setText(event.target.value), [])
  const [adding, setAdding] = useState(false)

  const add = useCallback(() => {
    const about = account === undefined ? { scope: "you" as const } : { scope: "account" as const, account }
    setAdding(true)
    void run({ _tag: "Write", input: { ...about, kind, text: text.trim(), source: "owner" } }, "Couldn't add it").then(
      (added) => {
        setAdding(false)
        if (added) setText("")
      }
    )
  }, [account, kind, run, text])

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl size="sm" value={kind} onValueChange={pick} aria-label="Kind to add">
          {KINDS.map((value) => (
            <SegmentedControlItem key={value} value={value}>
              {kindWords({ kind: value, field: null })}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        {children}
      </div>
      <Textarea
        aria-label="Add to memory"
        aria-describedby={hint}
        value={text}
        onChange={write}
        readOnly={adding}
        maxLength={MEMORY_TEXT_LIMIT}
        className="min-h-[88px] rounded-xl px-3 py-2"
      />
      <div className="flex items-center justify-between gap-4">
        <p id={hint} className="text-[13px] leading-[18px] text-fg-muted text-pretty">{HINTS[kind]}</p>
        <Button size="sm" disabled={adding || text.trim() === ""} onClick={add} className="shrink-0">Add</Button>
      </div>
    </div>
  )
}
