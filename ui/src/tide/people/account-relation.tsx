import type { ReactNode } from "react"

import type { PersonRelation } from "@envoyos/tide-domain/people/Person"
import * as DateTime from "effect/DateTime"

import { Badge } from "../../badge.tsx"
import { useFormat } from "../../format-provider.tsx"
import { cn } from "../../lib/cn.ts"
import { AccountAvatar, type AccountRef } from "../account-avatar.tsx"
import { tieOf } from "./relationship-badges.tsx"

/** A change in how a person and an account follow each other. */
export interface RelationChange {
  readonly change: "followed" | "unfollowed" | "followedBy" | "unfollowedBy"
  readonly at: Date
}

const CHANGE: Readonly<Record<RelationChange["change"], string>> = {
  followed: "You followed them",
  unfollowed: "You unfollowed them",
  followedBy: "They followed you",
  unfollowedBy: "They unfollowed you"
}

/**
 * How a person stands with one of the user's accounts: the tie both ways, the latest change and how long ago, and the
 * smart lists they are on (`lists`, as chips).
 */
export function AccountRelation({
  relation,
  account,
  change,
  lists,
  now,
  className
}: {
  readonly relation: Pick<PersonRelation, "follows" | "followedBy">
  readonly account: AccountRef
  readonly change?: RelationChange
  readonly lists?: ReactNode
  readonly now: Date
  readonly className?: string
}) {
  const format = useFormat()
  const tie = tieOf(relation)
  const Icon = tie.icon
  return (
    <div data-slot="account-relation" className={cn("flex flex-col gap-2.5 py-3", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <AccountAvatar account={account} size="sm" />
        <span className="min-w-0 flex-1 truncate text-[14px] leading-5 font-medium text-fg">@{account.handle}</span>
        <Badge tone={tie.tone} className="h-6 gap-1 leading-4">
          <Icon aria-hidden="true" strokeWidth={2.25} />
          {tie.label}
        </Badge>
      </div>
      {change === undefined ? null : (
        <p className="text-[13px] leading-[18px] text-fg-muted">
          {`${CHANGE[change.change]} ${format.ago(change.at, now)}`}
        </p>
      )}
      {lists}
    </div>
  )
}

/** A change as it arrives from the API, for `AccountRelation`. */
export const relationChangeOf = (
  change: { readonly change: RelationChange["change"]; readonly at: DateTime.Utc }
): RelationChange => ({ change: change.change, at: DateTime.toDate(change.at) })
