import { SkeletonProvider } from "@envoyos/tide-ui/skeleton"
import { PostCard } from "@envoyos/tide-ui/tide/post/post-card"

import { Note, Preview, Section } from "../../docs/kit.tsx"
import { PERSONAL_REF, PRODUCT_REF } from "../../docs/samples/accounts.ts"
import {
  GIF_POST,
  LINK_POST,
  MISSING_PHOTO_POST,
  PHOTO_POSTS,
  QUOTE_POST,
  REPLY_POST,
  SENSITIVE_POST,
  STREAM_POST,
  TEXT_POST,
  UNKNOWN_AUTHOR_POST,
  VIDEO_POST
} from "../../docs/samples/x.ts"
import { DemoBar } from "../../docs/states.tsx"
import states from "../../examples/post-card/States.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Post card",
  group: "Posts",
  order: 1,
  lead: "A post as X shows it, read from what the extension captured. Everything links out to X.",
  uses: ["skullet", "torph", "hls.js", "usehooks-ts", "date-fns"]
}

const SEEN_BY = [PERSONAL_REF, PRODUCT_REF]

export default function PostCardPage() {
  return (
    <SkeletonProvider>
      <Section title="States" lead="Loading draws the card's own shape, so nothing moves when the post lands.">
        <Preview example={states} height="lg" />
      </Section>

      <Section title="Replies, quotes and links" lead="Use the full card where the post is the subject.">
        <Preview height="xl">
          <div className="flex w-full max-w-[560px] flex-col gap-4">
            <DemoBar />
            <PostCard card={REPLY_POST} />
            <PostCard card={QUOTE_POST} seenBy={SEEN_BY} />
            <PostCard card={LINK_POST} />
            <PostCard card={UNKNOWN_AUTHOR_POST} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Photos"
        lead="One to four, laid out as X lays them out. Each box is sized before the image loads."
      >
        <Preview height="xl">
          <div className="flex w-full max-w-[560px] flex-col gap-4">
            <DemoBar />
            {PHOTO_POSTS.map((card) => <PostCard key={card.post.id} card={card} />)}
            <PostCard card={MISSING_PHOTO_POST} />
            <PostCard card={SENSITIVE_POST} />
          </div>
        </Preview>
      </Section>

      <Section
        title="Video and GIFs"
        lead="Videos load nothing until played, then pick the MP4 that fits the screen, or stream with hls.js. GIFs loop only while on screen."
      >
        <Preview height="xl">
          <div className="flex w-full max-w-[560px] flex-col gap-4">
            <DemoBar />
            <PostCard card={VIDEO_POST} />
            <PostCard card={STREAM_POST} />
            <PostCard card={GIF_POST} />
          </div>
        </Preview>
        <Note>
          Keys while the player has focus: Space or K plays and pauses, the arrows skip 5 seconds, M mutes, F goes full
          screen.
        </Note>
      </Section>

      <Section title="Compact" lead="Use it in lists beside other content: the Today page, a suggestion's target.">
        <Preview height="lg">
          <div className="flex w-full max-w-[420px] flex-col gap-3">
            <DemoBar />
            <PostCard card={TEXT_POST} variant="compact" seenBy={SEEN_BY} />
            <PostCard card={PHOTO_POSTS[3]} variant="compact" />
            <PostCard card={QUOTE_POST} variant="compact" />
          </div>
        </Preview>
      </Section>
    </SkeletonProvider>
  )
}
