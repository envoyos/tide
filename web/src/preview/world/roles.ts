/**
 * The four people each account has a fixed relationship with, so the log and the mentions fill every smart list:
 * someone it is close to, someone whose posts it reads and never answers, someone who engages with it and is never
 * answered, and someone it talked with weeks ago and not since. The log never engages with the second and third, and
 * nothing passes with the fourth in the last three weeks.
 * @stability unstable
 * @since 0.0.1
 */
import type { CastAccount } from "./cast.ts"
import { peopleOn } from "./people.ts"

/**
 * The four people an account has a fixed relationship with, each as the world's person index.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Roles {
  /** The world's person index of whoever the account is close to: they follow each other and talk a lot. */
  readonly inner: number
  /** Whose posts it reads, never engaged. */
  readonly reader: number
  /** Who engages with it, never answered. */
  readonly unanswered: number
  /** Who it talked with over a month ago, and not in the last three weeks. */
  readonly cold: number
}

/**
 * Picks the people of `account`'s topic in each role; the cold one talks launches, or indie work on a launch account.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const rolesOf = (account: Pick<CastAccount, "topic">): Roles => {
  const people = peopleOn(account.topic)
  const elsewhere = peopleOn(account.topic === "launch" ? "indie" : "launch")

  return { inner: people[1]!, reader: people[2]!, unanswered: people[3]!, cold: elsewhere[1]! }
}
