import { ArrowLeftIcon, ArrowLeftRightIcon, ArrowRightIcon, type LucideIcon, MinusIcon } from "../../icons.tsx"

import { Badge, type BadgeProps } from "../../badge.tsx"
import { cn } from "../../lib/cn.ts"
import { AccountAvatar, type AccountRef } from "../account-avatar.tsx"

/** How a person stands towards one of the user's accounts. */
export interface Standing {
  readonly account: AccountRef
  /** The account follows them. */
  readonly follows: boolean
  /** They follow the account. */
  readonly followedBy: boolean
}

/** No ties: the default for a person seen with no account's standing. */
export const NO_STANDINGS: ReadonlyArray<Standing> = []

/** How a follow tie reads and looks wherever it shows: its words, badge tone and icon. */
export interface Tie {
  readonly kind: "mutual" | "followedBy" | "follows" | "none"
  readonly label: string
  readonly tone: NonNullable<BadgeProps["tone"]>
  readonly icon: LucideIcon
}

const TIES: Readonly<Record<Tie["kind"], Tie>> = {
  mutual: { kind: "mutual", label: "Mutual", tone: "live", icon: ArrowLeftRightIcon },
  followedBy: { kind: "followedBy", label: "Follows you", tone: "accent", icon: ArrowLeftIcon },
  follows: { kind: "follows", label: "You follow", tone: "neutral", icon: ArrowRightIcon },
  none: { kind: "none", label: "No tie yet", tone: "neutral", icon: MinusIcon }
}

/** The tie between a person and an account, from who follows whom. */
export const tieOf = ({ follows, followedBy }: Pick<Standing, "follows" | "followedBy">): Tie =>
  TIES[follows && followedBy ? "mutual" : followedBy ? "followedBy" : follows ? "follows" : "none"]

const sentence = ({ account, follows, followedBy }: Standing): string =>
  follows && followedBy ?
    `@${account.handle} and they follow each other` :
    followedBy ?
    `They follow @${account.handle}` :
    `@${account.handle} follows them`

/**
 * One small pill per account that has a tie with the person: the account's avatar and the tie in a word or two.
 * Accounts with no tie are left out, so an empty list draws nothing.
 */
export function RelationshipBadges({
  standings,
  className
}: {
  readonly standings: ReadonlyArray<Standing>
  readonly className?: string
}) {
  const shown = standings.flatMap((standing) => {
    const tie = tieOf(standing)
    return tie.kind === "none" ? [] : [{ standing, tie }]
  })
  if (shown.length === 0) {
    return null
  }
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {shown.map(({ standing, tie }) => (
        <li key={standing.account.id} className="flex">
          <Badge tone={tie.tone} className="h-6 ps-0.5 leading-4 font-medium">
            <AccountAvatar account={standing.account} size="xs" />
            <span className="sr-only">{sentence(standing)}</span>
            <span aria-hidden="true">{tie.label}</span>
          </Badge>
        </li>
      ))}
    </ul>
  )
}
