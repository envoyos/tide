/**
 * The Niche card with the account's pillars and how much of the feed each takes.
 * @stability unstable
 * @since 0.0.1
 */
import type { FeedMix } from "@envoyos/tide-domain/feeds/Feeds"
import { numbers } from "@envoyos/tide-ui/format"
import { HashIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { RankedBars, type RankedRow } from "@envoyos/tide-ui/tide/charts/ranked-bars"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { useCallback, useMemo } from "react"

import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

const ICON = <HashIcon />

const SAMPLE: ReadonlyArray<RankedRow> = ["A topic", "Another topic", "A third", "Everything else"].map((
  label,
  index
) => ({
  key: label,
  label,
  value: 300 - index * 80
}))

/** The account's pillars, each with its posts in the For You and its share of them; the rest as "Everything else". */
const rowsOf = (mix: FeedMix): ReadonlyArray<RankedRow> => {
  const onPillars = mix.topics.reduce((sum, topic) => sum + topic.posts, 0)
  const share = (posts: number) => `${numbers.percent(mix.posts === 0 ? 0 : posts / mix.posts)} of your feed`
  return [
    ...mix.topics.map((topic) => ({
      key: topic.topic,
      label: topic.topic,
      value: topic.posts,
      detail: share(topic.posts)
    })),
    ...(mix.posts > onPillars ?
      [{ key: "other", label: "Everything else", value: mix.posts - onPillars, detail: share(mix.posts - onPillars) }] :
      [])
  ]
}

/**
 * What the For You is about: the account's pillars and how much of the feed each takes.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function TopicsCard({
  mix,
  onRetry
}: {
  readonly mix: AsyncResult.AsyncResult<FeedMix, unknown>
  readonly onRetry: () => void
}) {
  const render = useCallback(
    (rows: ReadonlyArray<RankedRow>) =>
      rows.length === 0 ?
        (
          <CardEmpty
            icon={ICON}
            title="Topics show up once you have pillars"
            description="Add your account's pillars in Settings."
          />
        ) :
        <RankedBars rows={rows} label="Posts in your For You by topic" />,
    []
  )
  const data = useMemo(
    () => (AsyncResult.isSuccess(mix) ? (mix.value.topics.length === 0 ? [] : rowsOf(mix.value)) : undefined),
    [mix]
  )
  return (
    <DataCard title="Topics in your feed">
      {AsyncResult.isFailure(mix) ?
        <LoadProblem onRetry={onRetry}>Couldn't load your topics.</LoadProblem> :
        (
          <Skeleton
            data={data}
            sample={SAMPLE}
            label="Loading your topics"
          >
            {render}
          </Skeleton>
        )}
    </DataCard>
  )
}
