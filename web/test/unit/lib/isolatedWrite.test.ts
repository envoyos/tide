import { assert, describe, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { writeIsolated } from "../../../src/lib/isolatedWrite.ts"

describe("writeIsolated", () => {
  it("overlapping writes each finish and answer with their own result", async () => {
    const registry = AtomRegistry.make()
    const done: Array<string> = []
    const make = () =>
      Atom.fn(Effect.fnUntraced(function*(id: string) {
        yield* Effect.sleep(id === "A" ? 30 : 10)
        done.push(id)
        return id
      }))

    const [a, b] = await Promise.all([writeIsolated(registry, make, "A"), writeIsolated(registry, make, "B")])

    assert.deepStrictEqual([a, b], [Exit.succeed("A"), Exit.succeed("B")])
    assert.deepStrictEqual(done.toSorted(), ["A", "B"])
  })

  it("answers a failed write with its own failure", async () => {
    const registry = AtomRegistry.make()
    const make = () => Atom.fn((id: string) => id === "bad" ? Effect.fail("refused") : Effect.succeed(id))

    const [bad, good] = await Promise.all([
      writeIsolated(registry, make, "bad"),
      writeIsolated(registry, make, "good")
    ])

    assert.deepStrictEqual(bad, Exit.fail("refused"))
    assert.deepStrictEqual(good, Exit.succeed("good"))
  })
})
