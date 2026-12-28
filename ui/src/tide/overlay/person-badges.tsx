import type { PersonStanding } from "@envoyos/tide-domain/people/Person"
import { HourglassIcon } from "../../icons.tsx"

import { Badge } from "../../badge.tsx"
import { waitingWords } from "../../format.ts"
import { cn } from "../../lib/cn.ts"
import { StandingBadges } from "../people/standing-badges.tsx"

export interface PersonBadgesProps {
  readonly circle: PersonStanding["circle"]
  readonly reply: PersonStanding["reply"]
  /** Since when they have waited for an answer from one of the accounts, the longest; `null` when they don't. */
  readonly waitingSince: Date | null
  readonly now: Date
  readonly className?: string
}

/**
 * Where a person stands, beside their name in X (a profile or a hover card): their circle, the reply rule, and
 * "Waiting 2d" when they wait for an answer. Draws nothing when tide holds none of it.
 *
 * @since 0.0.1
 * @category components
 * @stability unstable
 */
export function PersonBadges({ circle, reply, waitingSince, now, className }: PersonBadgesProps) {
  const standing = circle !== null || (reply !== null && reply !== "always")
  if (!standing && waitingSince === null) return null
  return (
    <span data-slot="person-badges" className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <StandingBadges circle={circle} reply={reply} />
      {waitingSince === null ? null : (
        <Badge tone="accent" size="sm">
          <HourglassIcon aria-hidden="true" />
          {waitingWords(waitingSince, now)}
        </Badge>
      )}
    </span>
  )
}
