/**
 * The Niche card with the accounts X suggested following.
 * @stability unstable
 * @since 0.0.1
 */
import { Recommended } from "@envoyos/tide-domain/feeds/Feeds"
import { CheckIcon, UserPlusIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { PersonRow } from "@envoyos/tide-ui/tide/results/person-row"
import * as DateTime from "effect/DateTime"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo } from "react"

import { PersonLink } from "../../../components/RouteLinks.tsx"
import { samplePerson } from "../model/samplePeople.ts"
import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

const ICON = <UserPlusIcon />
const SHOWN = 6

// The shape the skeleton is measured from.
const SAMPLE: ReadonlyArray<Recommended> = [0, 1, 2].map((index) =>
  new Recommended({ person: samplePerson(index), times: 4, lastAt: DateTime.makeUnsafe(0), follows: false })
)

function Row({ recommended }: { readonly recommended: Recommended }) {
  const trailing = useMemo(() => <Trailing recommended={recommended} />, [recommended])
  return (
    <PersonRow
      person={recommended.person}
      link={<PersonLink handle={recommended.person.handle} />}
      trailing={trailing}
    />
  )
}

function Trailing({ recommended }: { readonly recommended: Recommended }) {
  return (
    <span className="flex flex-col items-end">
      <span className="text-fg">{recommended.times === 1 ? "Once" : `${recommended.times} times`}</span>
      {recommended.follows ?
        (
          <span className="inline-flex items-center gap-1 text-valid-fg">
            <CheckIcon aria-hidden="true" className="size-3.5" />You follow
          </span>
        ) :
        null}
    </span>
  )
}

/**
 * Who X suggested the account follow over 30 days, the most often first, and whether it follows them now.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function SuggestedCard({
  recommendations,
  onRetry
}: {
  readonly recommendations: AsyncResult.AsyncResult<ReadonlyArray<Recommended>, unknown>
  readonly onRetry: () => void
}) {
  const render = useCallback(
    (shown: ReadonlyArray<Recommended>) =>
      shown.length === 0 ?
        <CardEmpty icon={ICON} title="No follow suggestions seen yet" /> :
        (
          <ul className="-mx-2 flex flex-col">
            {shown.toSorted((a, b) => b.times - a.times).slice(0, SHOWN).map((recommended) => (
              <li key={recommended.person.id}>
                <Row recommended={recommended} />
              </li>
            ))}
          </ul>
        ),
    []
  )
  return (
    <DataCard title="Who X suggests you follow" line="Last 30 days, the most often first">
      {AsyncResult.isFailure(recommendations) ?
        <LoadProblem onRetry={onRetry}>Couldn't load who X suggests.</LoadProblem> :
        (
          <Skeleton
            data={AsyncResult.isSuccess(recommendations) ? recommendations.value : undefined}
            sample={SAMPLE}
            label="Loading who X suggests"
          >
            {render}
          </Skeleton>
        )}
    </DataCard>
  )
}
