/**
 * Histories that keep a value only when it changes (a post's counts, a person's profile, a post's analytics), written
 * from sightings that can arrive in any order: a late capture older than what is stored lands in its place, and the
 * history is the same whatever order captures were read in.
 *
 * @since 0.0.1
 */

/**
 * A value seen at `at` (ms). `unknown` names the fields the sighting didn't know: they take the value before it.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface Sighting<A> {
  readonly at: number
  readonly value: A
  readonly unknown?: ReadonlyArray<keyof A> | undefined
}

/**
 * What to write: the points to add (with their unknown fields filled in, and naming them so a later, earlier sighting
 * can fill them again), and the stored points to remove because an added one now holds their value before them. A
 * stored point whose unknown fields now take another value is in both: removed, and added again with the new value.
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export interface HistoryChanges<A> {
  readonly insert: ReadonlyArray<Sighting<A>>
  readonly remove: ReadonlyArray<number>
}

/**
 * The changes that bring a history (`stored`, its points) up to date with `sightings`: a sighting is added when its
 * value differs from the one before it in time (stored or added); a stored point at the same time is kept as it is;
 * a stored point that an added one now repeats is removed. Reading the same sightings again adds nothing.
 *
 * A sighting that didn't know some fields takes them from the point before it. With nothing before it, `unanchored`
 * decides: `"keep"` (the default) stores it as read; `"skip"` leaves it out, for histories where an unknown field
 * read as zero would be a false change (a profile seen without its counts is not one with no followers).
 *
 * Points keep the fields they didn't know (`unknown`, stored with them), so a sighting that lands before one fills
 * them again: the history is the same whatever order the sightings were read in.
 *
 * **Example** (A late sighting older than the stored point)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { changesOf } from "@envoyos/tide-domain/capture/ChangeHistory"
 *
 * const same = (a: { likes: number }, b: { likes: number }) => a.likes === b.likes
 * const changes = changesOf([{ at: 20, value: { likes: 5 } }], [{ at: 10, value: { likes: 5 } }], same)
 * assert.deepStrictEqual(changes, { insert: [{ at: 10, value: { likes: 5 } }], remove: [20] })
 * ```
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const changesOf = <A extends object>(
  stored: ReadonlyArray<Sighting<A>>,
  sightings: ReadonlyArray<Sighting<A>>,
  same: (a: A, b: A) => boolean,
  options?: { readonly unanchored?: "keep" | "skip" }
): HistoryChanges<A> => {
  const storedAt = new Set(stored.map((point) => point.at))
  const points = [
    ...stored.map((point) => ({ ...point, stored: true })),
    ...sightings.filter((sighting) => !storedAt.has(sighting.at)).map((sighting) => ({ ...sighting, stored: false }))
  ].sort((a, b) => a.at - b.at || Number(b.stored) - Number(a.stored))

  const insert: Array<Sighting<A>> = []
  const remove: Array<number> = []
  let previous: A | undefined
  for (const point of points) {
    const unknown = point.unknown ?? []
    if (!point.stored && previous === undefined && unknown.length > 0 && options?.unanchored === "skip") continue
    const value = previous === undefined || unknown.length === 0
      ? point.value
      : { ...point.value, ...Object.fromEntries(unknown.map((key) => [key, previous![key]])) }
    const added = unknown.length === 0 ? { at: point.at, value } : { at: point.at, value, unknown }

    if (point.stored) {
      if (previous !== undefined && same(previous, value)) {
        remove.push(point.at)
        continue
      }
      // Its unknown fields now take another value: written again with it.
      if (!same(point.value, value)) {
        remove.push(point.at)
        insert.push(added)
      }
      previous = value
      continue
    }
    if (previous !== undefined && same(previous, value)) continue
    // Two sightings at the same time: the first stands, as a stored one would.
    if (insert.some((other) => other.at === point.at)) continue
    insert.push(added)
    previous = value
  }
  return { insert, remove }
}
