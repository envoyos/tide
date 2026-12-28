import { useCallback, useState } from "react"

import { Empty } from "@envoyos/tide-ui/empty"
import { LibraryIcon } from "@envoyos/tide-ui/icons"
import { SegmentedControl, SegmentedControlItem } from "@envoyos/tide-ui/segmented-control"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { PostCard } from "@envoyos/tide-ui/tide/post/post-card"

import { PERSONAL_REF, PRODUCT_REF } from "../../docs/samples/accounts.ts"
import { TEXT_POST } from "../../docs/samples/x.ts"

type State = "ready" | "loading" | "empty" | "error"

const STATES: ReadonlyArray<readonly [State, string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"],
  ["empty", "Empty"],
  ["error", "Error"]
]

const ICON = <LibraryIcon />
const SEEN_BY = [PERSONAL_REF, PRODUCT_REF]

export default function States() {
  const [state, setState] = useState<State>("ready")
  const change = useCallback((next: string | null) => {
    const picked = STATES.find(([value]) => value === next)
    if (picked !== undefined) setState(picked[0])
  }, [])
  const retry = useCallback(() => setState("ready"), [])
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-4">
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        {/* Scrolls sideways on a narrow phone instead of being cut off. */}
        <div className="-m-1 max-w-[calc(100%+8px)] shrink-0 overflow-x-auto overscroll-x-contain p-1">
          <SegmentedControl size="sm" value={state} onValueChange={change} aria-label="State">
            {STATES.map(([value, words]) => (
              <SegmentedControlItem key={value} value={value}>{words}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <span className="ms-auto inline-flex h-6 items-center rounded-full bg-pill px-2.5 text-[12px] font-medium text-fg-muted">
          Example data
        </span>
      </div>
      {state === "error" ?
        <LoadProblem onRetry={retry}>Couldn't load this post.</LoadProblem> :
        state === "empty" ?
        (
          <Empty
            icon={ICON}
            title="No posts yet"
            description="Posts appear here once the extension sees them on X."
          />
        ) :
        (
          <Skeleton data={state === "loading" ? null : TEXT_POST} sample={TEXT_POST} label="Loading post">
            {(card) => <PostCard card={card} seenBy={SEEN_BY} />}
          </Skeleton>
        )}
    </div>
  )
}
