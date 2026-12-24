/**
 * The post story's numbers at a glance: impressions now and at 24 and 72 hours, and the engagement rate.
 * @stability unstable
 * @since 0.0.1
 */
import type { PostStory } from "@envoyos/tide-domain/results/Results"
import { numbers } from "@envoyos/tide-ui/format"
import { Figure } from "@envoyos/tide-ui/tide/figure"
import { type Stat, StatStrip } from "@envoyos/tide-ui/tide/overview/stat-strip"
import { useMemo } from "react"

import { againstMedian, checkpoints } from "../model/story.ts"
import { metricOf, rateOf } from "../model/table.ts"
import { DataCard } from "./DataCard.tsx"

const DASH = <span className="text-fg-subtle">–</span>

const figure = (value: number | null) => (value === null ? DASH : <Figure value={value} />)

/**
 * The post's numbers at a glance: impressions now against the account's median, at 24 and 72 hours (or when a late
 * capture was taken), and the engagement rate with the profile visits and follows it brought.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function CheckpointsCard({ story, median }: { readonly story: PostStory; readonly median: number | null }) {
  const stats = useMemo((): ReadonlyArray<Stat> => {
    const marks = checkpoints(story.analytics, story.card.post.createdAt.epochMilliseconds, [24, 72])
    const latest = story.analytics.at(-1) ?? null
    const seen = latest?.impressions ?? story.card.post.counts.views
    const rate = rateOf(latest)
    const compared = median === null ? null : againstMedian(seen, median)
    return [
      { label: "Seen", value: figure(seen), ...(compared === null ? {} : { detail: compared }) },
      ...marks.map(({ detail, impressions, label }) => ({ label, value: figure(impressions), detail })),
      {
        label: "Engaged",
        value: rate === null ? DASH : numbers.percent(rate),
        detail: `${metricOf(latest, "profileVisits") ?? 0} visits, ${metricOf(latest, "follows") ?? 0} follows`
      }
    ]
  }, [median, story])
  return (
    <DataCard title="How it did">
      <StatStrip stats={stats} />
    </DataCard>
  )
}
