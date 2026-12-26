/**
 * An account's brief: what the owner wants it to be, one field an entry, read from its active memory.
 *
 * @since 0.0.1
 */
import type * as DateTime from "effect/DateTime"
import type { BriefField, MemoryData, MemoryEntry } from "./Memory.ts"

/**
 * An account's posting rhythm, from its brief's `cadence`.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Cadence = Extract<MemoryData, { readonly _tag: "cadence" }>

/**
 * An account's brief, each field read from its active entry: text fields are `null` and lists empty when unset. The
 * follower goal starts (`since`) when its entry was written, so progress has a start.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface AccountBrief {
  readonly focus: string | null
  readonly audience: string | null
  readonly voice: string | null
  readonly pillars: ReadonlyArray<string>
  readonly avoid: ReadonlyArray<string>
  readonly goal: { readonly followers: number; readonly by: DateTime.Utc; readonly since: DateTime.Utc } | null
  readonly cadence: Cadence | null
}

/**
 * The brief of an account from its active brief entries (other entries are ignored).
 *
 * **Example** (Pillars set, nothing else)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { briefOf } from "@envoyos/tide-domain/memory/Brief"
 * import * as DateTime from "effect/DateTime"
 *
 * const brief = briefOf([{
 *   kind: "brief",
 *   field: "pillars",
 *   text: "Effect, TypeScript",
 *   data: { _tag: "pillars", values: ["Effect", "TypeScript"] },
 *   createdAt: DateTime.makeUnsafe(0)
 * }])
 * assert.deepStrictEqual(brief.pillars, ["Effect", "TypeScript"])
 * assert.strictEqual(brief.goal, null)
 * ```
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const briefOf = (
  entries: ReadonlyArray<Pick<MemoryEntry, "kind" | "field" | "text" | "data" | "createdAt">>
): AccountBrief => {
  const briefs = entries.filter((entry) => entry.kind === "brief")
  const entryOf = (field: BriefField) => briefs.find((entry) => entry.field === field)
  const textOf = (field: BriefField) => entryOf(field)?.text ?? null
  const dataOf = <Tag extends MemoryData["_tag"]>(tag: Tag) => {
    const data = entryOf(tag as BriefField)?.data
    return data?._tag === tag ? data as Extract<MemoryData, { readonly _tag: Tag }> : undefined
  }

  const goal = dataOf("goal")
  return {
    focus: textOf("focus"),
    audience: textOf("audience"),
    voice: textOf("voice"),
    pillars: dataOf("pillars")?.values ?? [],
    avoid: dataOf("avoid")?.values ?? [],
    goal: goal === undefined ? null : { followers: goal.followers, by: goal.by, since: entryOf("goal")!.createdAt },
    cadence: dataOf("cadence") ?? null
  }
}
