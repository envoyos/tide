/**
 * The Audience card with the account's closest people and newest followers.
 * @stability unstable
 * @since 0.0.1
 */
import { ListedPerson } from "@envoyos/tide-domain/people/Person"
import type { Format } from "@envoyos/tide-ui/format"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { UserPlusIcon, UsersIcon } from "@envoyos/tide-ui/icons"
import { Skeleton } from "@envoyos/tide-ui/skeleton"
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from "@envoyos/tide-ui/tabs"
import { LoadProblem } from "@envoyos/tide-ui/tide/load-problem"
import { PersonRow } from "@envoyos/tide-ui/tide/results/person-row"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import { type ReactNode, useCallback } from "react"

import { PersonLink } from "../../../components/RouteLinks.tsx"
import { useNow } from "../../../hooks/useNow.ts"
import { samplePerson } from "../model/samplePeople.ts"
import { CardEmpty } from "./CardEmpty.tsx"
import { DataCard } from "./DataCard.tsx"

type People = ReadonlyArray<ListedPerson>
type Result = AsyncResult.AsyncResult<{ readonly items: People }, unknown>

const CLOSE_ART = <UsersIcon />
const NEW_ART = <UserPlusIcon />
const CLOSE_EMPTY = (
  <CardEmpty
    icon={CLOSE_ART}
    title="No regulars yet"
    description="People who reply to you, and you to them, show up here."
  />
)
const NEW_EMPTY = <CardEmpty icon={NEW_ART} title="No new followers this week" />

const interactions = (person: ListedPerson) => {
  const count = person.fromThem + person.fromAccount
  return count === 1 ? "1 interaction" : `${count} interactions`
}

const followedWhen = (person: ListedPerson, format: Format, now: number) =>
  person.lastInteractionAt === null ?
    (person.follows ? "You follow back" : "New") :
    format.ago(person.lastInteractionAt.epochMilliseconds, now)

function List({
  result,
  empty,
  trailing,
  onRetry,
  label
}: {
  readonly result: Result
  readonly empty: ReactNode
  readonly trailing: (person: ListedPerson) => string
  readonly onRetry: () => void
  readonly label: string
}) {
  const render = useCallback(
    (people: People) =>
      people.length === 0 ? empty : (
        <ul className="-mx-2 flex flex-col">
          {people.map((person) => (
            <li key={person.profile.id}>
              <PersonRow
                person={person.profile}
                trailing={trailing(person)}
                link={<PersonLink handle={person.profile.handle} />}
              />
            </li>
          ))}
        </ul>
      ),
    [empty, trailing]
  )
  if (AsyncResult.isFailure(result)) return <LoadProblem onRetry={onRetry}>{`Couldn't load ${label}.`}</LoadProblem>

  return (
    <Skeleton
      data={AsyncResult.isSuccess(result) ? result.value.items : undefined}
      label={`Loading ${label}`}
      sample={SAMPLE}
    >
      {render}
    </Skeleton>
  )
}

// The shape the skeleton is measured from.
const SAMPLE: People = [0, 1, 2].map((index) =>
  new ListedPerson({
    profile: samplePerson(index),
    follows: true,
    followedBy: true,
    fromThem: 4,
    fromAccount: 3,
    read: 9,
    lastInteractionAt: null,
    standing: { circle: null, reply: null }
  })
)

/**
 * The people around the account: the closest (most interactions both ways, recently) and its newest followers.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function PeopleCard({
  closest,
  newFollowers,
  onRetryClosest,
  onRetryNew
}: {
  readonly closest: Result
  readonly newFollowers: Result
  readonly onRetryClosest: () => void
  readonly onRetryNew: () => void
}) {
  const format = useFormat()
  const now = useNow(60_000)
  const followed = useCallback((person: ListedPerson) => followedWhen(person, format, now), [format, now])
  return (
    <DataCard title="People">
      <Tabs defaultValue="closest" className="gap-3">
        <TabsList variant="pill" aria-label="Which people">
          <TabsTab value="closest" className="h-8 px-3 text-[13px]">Most engaged</TabsTab>
          <TabsTab value="new" className="h-8 px-3 text-[13px]">New followers</TabsTab>
        </TabsList>
        <TabsPanels>
          <TabsPanel value="closest">
            <List
              result={closest}
              label="the people closest to you"
              trailing={interactions}
              onRetry={onRetryClosest}
              empty={CLOSE_EMPTY}
            />
          </TabsPanel>
          <TabsPanel value="new">
            <List
              result={newFollowers}
              label="your new followers"
              trailing={followed}
              onRetry={onRetryNew}
              empty={NEW_EMPTY}
            />
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </DataCard>
  )
}
