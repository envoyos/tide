/**
 * The preview's scenarios and the cast each starts with: the person and their X accounts.
 * @stability unstable
 * @since 0.0.1
 */
import type { AccountRole } from "@envoyos/tide-domain/accounts/Account"
import type { AccountId, UserId } from "@envoyos/tide-domain/Ids"

import { previewId } from "./ids.ts"

/**
 * Which scenario a preview tab runs.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type ScenarioId = "newPerson" | "heavy"

/**
 * A scenario the panel offers: its id, and the label and description the panel shows.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Scenario {
  readonly id: ScenarioId
  readonly label: string
  readonly description: string
}

/**
 * The scenarios the panel offers, in the order it lists them.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SCENARIOS: ReadonlyArray<Scenario> = [
  {
    id: "newPerson",
    label: "New person",
    description: "Just joined: no accounts, nothing captured, no suggestions or plan. Every empty state."
  },
  {
    id: "heavy",
    label: "Heavy",
    description: "Two example accounts with six weeks of browsing, mentions, suggestions and growth history."
  }
]

/**
 * Reads the scenario a tab asked for: `newPerson` in any case, with or without dashes, picks New person, and anything
 * else picks Heavy.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const scenarioOf = (asked: string): ScenarioId =>
  asked.replaceAll("-", "").toLowerCase() === "newperson" ? "newPerson" : "heavy"

/**
 * One of the person's X accounts, as the world grows it.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface CastAccount {
  readonly id: AccountId
  /** Its number in the world: posts, people and suggestions are made per account from it. */
  readonly n: number
  readonly handle: string
  readonly name: string
  readonly colour: string
  readonly hue: number
  /** `main` when not given. */
  readonly role?: AccountRole
  readonly followers: number
  /** Followers gained over the last week. */
  readonly weekGain: number
  readonly verified: boolean
  /** How long ago the extension last captured it: fresh (minutes), stale (days), or never. */
  readonly capture: "fresh" | "stale" | "never"
  readonly ageDays: number
  /** The topic its feed and suggestions are about (`posts.ts`). */
  readonly topic: "indie" | "launch" | "design"
}

/**
 * The person and the accounts a scenario starts with.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Cast {
  readonly scenario: ScenarioId
  readonly userId: UserId
  readonly userName: string
  readonly accounts: ReadonlyArray<CastAccount>
}

/**
 * The made-up person's user id, the same in every scenario.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const USER_ID = previewId("user", 1) as UserId

/**
 * New person's cast: just joined, no accounts yet.
 * @stability unstable
 * @category fixtures
 * @since 0.0.1
 */
export const NEW_PERSON: Cast = { scenario: "newPerson", userId: USER_ID, userName: "Maya Okafor", accounts: [] }

/**
 * Builds the `n`th account the panel adds: just connected, nothing captured yet, on the indie topic.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const freshAccount = (n: number): CastAccount => ({
  id: previewId("account", n) as AccountId,
  n,
  handle: `newaccount${n}`,
  name: `New account ${n}`,
  colour: "#f76b15",
  hue: 25,
  followers: 0,
  weekGain: 0,
  verified: false,
  capture: "never",
  ageDays: 0,
  topic: "indie"
})
