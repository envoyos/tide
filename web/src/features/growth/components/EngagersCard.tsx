/**
 * The post story's list of the people who engaged with the post.
 * @stability unstable
 * @since 0.0.1
 */
import { PostStory } from "@envoyos/tide-domain/results/Results"
import { HeartIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { PersonRow } from "@envoyos/tide-ui/tide/results/person-row"
import { useCallback } from "react"

import { PersonLink } from "../../../components/RouteLinks.tsx"
import { SAMPLE_POST } from "../../../components/skeletonSamples.ts"
import { samplePerson } from "../model/samplePeople.ts"
import { sinceWords } from "../model/story.ts"
import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

const ICON = <HeartIcon />

const KIND: Readonly<Record<string, string>> = {
  like: "Liked",
  repost: "Reposted",
  reply: "Replied",
  quote: "Quoted",
  bookmark: "Saved",
  follow: "Followed"
}

// The shape the skeleton is measured from.
const SAMPLE = new PostStory({
  card: SAMPLE_POST,
  analytics: [],
  metrics: [],
  engagers: [0, 1, 2].map((index) => ({ person: samplePerson(index), kind: "like", at: SAMPLE_POST.post.createdAt }))
})

/**
 * The people X's notifications showed engaging with the post: what each did, and how long after it went out.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function EngagersCard({ story }: { readonly story: PostStory | undefined }) {
  const render = useCallback((shown: PostStory) => {
    if (shown.engagers.length === 0) {
      return <CardEmpty icon={ICON} title="Who engaged shows up from your notifications" />
    }

    const posted = shown.card.post.createdAt.epochMilliseconds
    return (
      <ul className="-mx-2 flex flex-col">
        {shown.engagers.map((engager) => (
          <li key={`${engager.person.id}-${engager.kind}`}>
            <PersonRow
              person={engager.person}
              link={<PersonLink handle={engager.person.handle} />}
              trailing={`${KIND[engager.kind] ?? engager.kind}, ${
                sinceWords(engager.at.epochMilliseconds - posted)
              } in`}
            />
          </li>
        ))}
      </ul>
    )
  }, [])
  return (
    <DataCard title="Who engaged">
      <Skeleton data={story} sample={SAMPLE} label="Loading who engaged">{render}</Skeleton>
    </DataCard>
  )
}
