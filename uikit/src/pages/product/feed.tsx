import { Preview, Section } from "../../docs/kit.tsx"
import nicheMeter from "../../examples/feed/NicheMeter.tsx?example"
import shareBar from "../../examples/feed/ShareBar.tsx?example"
import trendLanes from "../../examples/feed/TrendLanes.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Feed charts",
  group: "Feed",
  order: 1,
  lead:
    "What X shows an account: where its For You comes from, how focused its own posts are, and the trends of the day.",
  uses: ["torph", "@ui-sdk/react"]
}

export default function FeedChartsPage() {
  return (
    <>
      <Section
        title="Share bar"
        lead="One whole split in parts: blocks in fixed series colors with 2px between, each share printed when it fits, a legend with every number."
      >
        <Preview example={shareBar} />
      </Section>

      <Section
        title="Niche meter"
        lead="The share of the latest originals on the account's pillars, against X's 50, 75 and 90% marks, and each post filled (on topic) or hollow (off)."
      >
        <Preview example={nicheMeter} height="lg" />
      </Section>

      <Section
        title="Trend lanes"
        lead="Trends on the day's time line, from first to last seen, with their best place; a promoted one in the second series color and named so."
      >
        <Preview example={trendLanes} />
      </Section>
    </>
  )
}
