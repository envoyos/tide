/**
 * Rows for a person on the people screens.
 * @stability unstable
 * @since 0.0.1
 */
import type { ListedPerson } from "@envoyos/tide-domain/people/Person"
import type { XUser } from "@envoyos/tide-domain/x/XUser"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import type { AccountRef } from "@envoyos/tide-ui/tide/account-avatar"
import { PersonCard } from "@envoyos/tide-ui/tide/people/person-card"
import { StandingBadges } from "@envoyos/tide-ui/tide/people/standing-badges"
import { useMemo } from "react"

import { PersonLink } from "../../../components/RouteLinks.tsx"
import type { PeopleSearch } from "../model/lists.ts"
import { exchangesLine } from "../model/person.ts"
import { LatestPost } from "./PersonPost.tsx"

/**
 * Shows someone on a smart list: who they are, how they stand with the account, what passed between them, and a toggle
 * for their latest post. Their link keeps `search`, so going back returns to the same list.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function ListedPersonRow({
  listed,
  search,
  account,
  now
}: {
  readonly search: PeopleSearch
  readonly listed: ListedPerson
  readonly account: AccountRef
  readonly now: number
}) {
  const link = useMemo(() => <PersonLink handle={listed.profile.handle} search={search} />, [
    listed.profile.handle,
    search
  ])
  const standings = useMemo(
    () => [{ account, follows: listed.follows, followedBy: listed.followedBy }],
    [account, listed.followedBy, listed.follows]
  )

  const format = useFormat()
  const line = exchangesLine(listed, now, format)

  const { circle, reply } = listed.standing
  const standing = circle !== null || (reply !== null && reply !== "always")

  return (
    <PersonCard className="px-4 hover:bg-fg/[0.025]" person={listed.profile} standings={standings} link={link}>
      <div className="grid gap-1">
        {line === null && !standing ? undefined : (
          <div className="flex flex-col gap-2">
            {line === null ? null : <p className="text-[13px] leading-[18px] text-fg-muted">{line}</p>}
            <StandingBadges circle={circle} reply={reply} />
          </div>
        )}
        <LatestPost handle={listed.profile.handle} account={account.id} />
      </div>
    </PersonCard>
  )
}

/**
 * Shows someone found by search: who they are, linking to their page with `search` kept.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function FoundPersonRow({ person, search }: { readonly search: PeopleSearch; readonly person: XUser }) {
  const link = useMemo(() => <PersonLink handle={person.handle} search={search} />, [person.handle, search])

  return <PersonCard className="px-4 hover:bg-fg/[0.025]" person={person} link={link} />
}
