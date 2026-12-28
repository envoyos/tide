/**
 * The "More like this" action that keeps a post in memory as an example.
 * @stability unstable
 * @since 0.0.1
 */
import { useAtomValue } from "@effect/atom-react/Hooks"
import type { XPostId } from "@envoyos/tide-domain/Ids"
import { Button } from "@envoyos/tide-ui/button"
import { SparklesIcon } from "@envoyos/tide-ui/icons"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo, useState } from "react"

import { memoryListAtom } from "../../../atoms/memory.ts"
import { useMemoryMove } from "../../../hooks/useMemoryMove.ts"

/**
 * "More like this": keeps the post in memory as an example for the agent to write from, once. Then it says so, with
 * Undo, which retires the example.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function MoreLikeThis({ postId, text }: { readonly postId: XPostId; readonly text: string }) {
  const filters = useMemo(() => ({ scope: "post", post: postId, kind: "example" }) as const, [postId])
  const examples = useAtomValue(memoryListAtom(filters))
  const run = useMemoryMove()
  const [busy, setBusy] = useState(false)
  const example = AsyncResult.isSuccess(examples) ?
    examples.value.items.find((entry) => entry.status === "active") :
    undefined

  const add = useCallback(() => {
    setBusy(true)

    return run({
      _tag: "Write",
      input: {
        scope: "post",
        post: postId,
        kind: "example",
        text: `More like this: ${text.slice(0, 400)}`,
        source: "owner",
        evidence: [{ type: "post", id: postId }]
      }
    }, "Couldn't keep it as an example").then(() => setBusy(false))
  }, [postId, run, text])
  const undo = useCallback(() => {
    if (example === undefined) return

    setBusy(true)

    return run({ _tag: "Retire", id: example.id }, "Couldn't undo it").then(() => setBusy(false))
  }, [example, run])

  if (!AsyncResult.isSuccess(examples)) return null

  if (example !== undefined) {
    return (
      <p className="flex items-center gap-2 text-[14px] leading-5 text-fg-muted">
        <SparklesIcon aria-hidden="true" className="size-4 shrink-0 text-accent-700" />
        <span className="flex-1">In memory as an example</span>
        <Button size="xs" variant="ghost" onClick={undo} loading={busy}>Undo</Button>
      </p>
    )
  }

  return (
    <Button size="sm" variant="secondary" onClick={add} loading={busy} className="self-start">
      <SparklesIcon aria-hidden="true" />
      More like this
    </Button>
  )
}
