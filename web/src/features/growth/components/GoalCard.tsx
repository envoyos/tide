/**
 * The card for one account's follower goal and how it is going.
 * @stability unstable
 * @since 0.0.1
 */
import type { GoalProgress as Progress } from "@envoyos/tide-domain/accounts/GoalProgress"
import { EmptyIcon } from "@envoyos/tide-ui/empty"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { TargetIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { GoalProgress } from "@envoyos/tide-ui/tide/results/goal-progress"
import { Link } from "@tanstack/react-router"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo } from "react"

import { DataCard } from "./DataCard.tsx"

const ICON = (
  <EmptyIcon>
    <TargetIcon />
  </EmptyIcon>
)

const LINK = "rounded-xs font-medium text-accent-700 underline-offset-4 focus-ring hover:underline dark:text-accent"

interface Shown {
  readonly progress: Progress | null
}

// The shape the skeleton is measured from.
const SAMPLE: Shown = {
  progress: {
    goal: {
      followers: 5_000,
      by: DateTime.makeUnsafe(0),
      since: DateTime.makeUnsafe(0),
      startValue: 3_000
    },
    current: 3_400,
    done: 0.4,
    neededPerDay: 20,
    onTrack: true
  }
}

/**
 * The follower goal in the account's brief and how it is going; with none set, where to set it.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function GoalCard({
  goal,
  onRetry
}: {
  readonly goal: AsyncResult.AsyncResult<Progress | null, unknown>
  readonly onRetry: () => void
}) {
  const format = useFormat()
  const render = useCallback(({ progress }: Shown) => {
    if (progress === null) {
      return (
        <div className="flex items-center gap-3">
          {ICON}
          <p className="text-[13px] leading-[18px] text-fg-muted text-pretty">
            Set a follower goal in <Link to="/settings/accounts" className={LINK}>Settings, Accounts</Link>.
          </p>
        </div>
      )
    }

    const by = format.date(progress.goal.by.epochMilliseconds, { year: "always" })
    return (
      <GoalProgress
        current={progress.current}
        target={progress.goal.followers}
        done={progress.done}
        by={by}
        neededPerDay={progress.neededPerDay}
        onTrack={progress.onTrack}
      />
    )
  }, [format])

  const data = useMemo(() => (AsyncResult.isSuccess(goal) ? { progress: goal.value } : undefined), [goal])
  return (
    <DataCard title="Goal">
      {AsyncResult.isFailure(goal) ?
        <LoadProblem onRetry={onRetry}>Couldn't load your goal.</LoadProblem> :
        (
          <Skeleton
            data={data}
            sample={SAMPLE}
            label="Loading your goal"
          >
            {render}
          </Skeleton>
        )}
    </DataCard>
  )
}
