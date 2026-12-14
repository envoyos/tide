import { assert, describe, it } from "@effect/vitest"
import { changesOf } from "@envoyos/tide-domain/capture/ChangeHistory"

interface Counts {
  readonly likes: number
  readonly quotes: number
}
const same = (a: Counts, b: Counts) => a.likes === b.likes && a.quotes === b.quotes

describe("changesOf", () => {
  it("nothing stored, one sighting: added", () => {
    assert.deepStrictEqual(changesOf([], [{ at: 10, value: { likes: 1, quotes: 0 } }], same), {
      insert: [{ at: 10, value: { likes: 1, quotes: 0 } }],
      remove: []
    })
  })

  it("a later sighting with the same value: nothing", () => {
    assert.deepStrictEqual(
      changesOf([{ at: 10, value: { likes: 1, quotes: 0 } }], [{ at: 20, value: { likes: 1, quotes: 0 } }], same),
      { insert: [], remove: [] }
    )
  })

  it("a later sighting with a new value: added", () => {
    assert.deepStrictEqual(
      changesOf([{ at: 10, value: { likes: 1, quotes: 0 } }], [{ at: 20, value: { likes: 2, quotes: 0 } }], same),
      { insert: [{ at: 20, value: { likes: 2, quotes: 0 } }], remove: [] }
    )
  })

  it("the same sighting read again: nothing", () => {
    assert.deepStrictEqual(
      changesOf([{ at: 10, value: { likes: 1, quotes: 0 } }], [{ at: 10, value: { likes: 1, quotes: 0 } }], same),
      { insert: [], remove: [] }
    )
  })

  it("an earlier sighting with the stored value: it moves the change earlier", () => {
    assert.deepStrictEqual(
      changesOf([{ at: 20, value: { likes: 1, quotes: 0 } }], [{ at: 10, value: { likes: 1, quotes: 0 } }], same),
      { insert: [{ at: 10, value: { likes: 1, quotes: 0 } }], remove: [20] }
    )
  })

  it("an earlier sighting with another value: added before, the stored one kept", () => {
    assert.deepStrictEqual(
      changesOf([{ at: 20, value: { likes: 3, quotes: 0 } }], [{ at: 10, value: { likes: 1, quotes: 0 } }], same),
      { insert: [{ at: 10, value: { likes: 1, quotes: 0 } }], remove: [] }
    )
  })

  it("a sighting that didn't know a field: it takes the value before it", () => {
    assert.deepStrictEqual(
      changesOf(
        [{ at: 10, value: { likes: 1, quotes: 4 } }],
        [{ at: 20, value: { likes: 2, quotes: 0 }, unknown: ["quotes"] }],
        same
      ),
      { insert: [{ at: 20, value: { likes: 2, quotes: 4 }, unknown: ["quotes"] }], remove: [] }
    )
  })

  it("nothing before a sighting that didn't know a field: stored as read", () => {
    assert.deepStrictEqual(
      changesOf([], [{ at: 10, value: { likes: 2, quotes: 0 }, unknown: ["quotes"] }], same),
      { insert: [{ at: 10, value: { likes: 2, quotes: 0 }, unknown: ["quotes"] }], remove: [] }
    )
  })

  it("nothing before a sighting that didn't know a field, unanchored skip: left out", () => {
    assert.deepStrictEqual(
      changesOf([], [{ at: 10, value: { likes: 0, quotes: 0 }, unknown: ["likes", "quotes"] }], same, {
        unanchored: "skip"
      }),
      { insert: [], remove: [] }
    )
  })

  it("unanchored skip, a full sighting after it: only the full one added", () => {
    assert.deepStrictEqual(
      changesOf(
        [],
        [
          { at: 10, value: { likes: 0, quotes: 0 }, unknown: ["likes", "quotes"] },
          { at: 20, value: { likes: 7, quotes: 1 } }
        ],
        same,
        { unanchored: "skip" }
      ),
      { insert: [{ at: 20, value: { likes: 7, quotes: 1 } }], remove: [] }
    )
  })

  it("the same sightings in either order: the same history", () => {
    const a = { at: 10, value: { likes: 1, quotes: 0 } }
    const b = { at: 20, value: { likes: 2, quotes: 0 } }
    const first = changesOf([], [a], same)
    const thenB = changesOf(first.insert, [b], same)
    const second = changesOf([], [b], same)
    const thenA = changesOf(second.insert, [a], same)

    assert.deepStrictEqual(
      [[...first.insert, ...thenB.insert], [...second.insert, ...thenA.insert].sort((x, y) => x.at - y.at)],
      [[a, b], [a, b]]
    )
  })

  it("an earlier sighting lands before one that didn't know a field: it fills the field again", () => {
    assert.deepStrictEqual(
      changesOf(
        [
          { at: 10, value: { likes: 1, quotes: 4 } },
          { at: 30, value: { likes: 2, quotes: 4 }, unknown: ["quotes"] }
        ],
        [{ at: 20, value: { likes: 1, quotes: 9 } }],
        same
      ),
      {
        insert: [
          { at: 20, value: { likes: 1, quotes: 9 } },
          { at: 30, value: { likes: 2, quotes: 9 }, unknown: ["quotes"] }
        ],
        remove: [30]
      }
    )
  })

  it("sightings that didn't know a field, in any order: the same history", () => {
    const sightings = [
      { at: 10, value: { likes: 5, quotes: 7 } },
      { at: 20, value: { likes: 5, quotes: 0 }, unknown: ["quotes" as const] },
      { at: 30, value: { likes: 6, quotes: 8 } },
      { at: 40, value: { likes: 9, quotes: 0 }, unknown: ["quotes" as const] }
    ]
    const historyOf = (order: ReadonlyArray<number>) =>
      order.reduce<ReadonlyArray<{ readonly at: number; readonly value: Counts }>>((history, index) => {
        const changes = changesOf(history, [sightings[index]!], same)
        return [...history.filter((point) => !changes.remove.includes(point.at)), ...changes.insert]
          .sort((a, b) => a.at - b.at)
      }, []).map(({ at, value }) => ({ at, value }))

    const inOrder = historyOf([0, 1, 2, 3])
    assert.deepStrictEqual(inOrder, [
      { at: 10, value: { likes: 5, quotes: 7 } },
      { at: 30, value: { likes: 6, quotes: 8 } },
      { at: 40, value: { likes: 9, quotes: 8 } }
    ])
    for (const order of [[1, 0, 2, 3], [3, 1, 2, 0], [3, 2, 1, 0], [1, 3, 0, 2]]) {
      assert.deepStrictEqual(historyOf(order), inOrder)
    }
  })
})
