/// <reference types="node" />
import { assert, describe, it } from "@effect/vitest"
import { globSync, readFileSync } from "node:fs"

import { exampleSource } from "../catalog-examples.ts"

const root = new URL("../src/", import.meta.url)

const EXAMPLE = `import { Button } from "@envoyos/tide-ui/button"

import { TEAM } from "../../docs/samples/team.ts"

export default function Invite() {
  return <Button>Invite {TEAM[0]?.name}</Button>
}
`

describe("catalog examples", () => {
  it("shows an example's own module as its snippet", () => {
    assert.strictEqual(exampleSource("/kit/src/examples/invite/Invite.tsx", EXAMPLE), EXAMPLE)
  })

  it("rejects an example that imports a catalog helper", () => {
    const helper = `import { Note } from "../../docs/kit.tsx"\n\nexport default () => <Note>Hi</Note>\n`
    assert.throws(
      () => exampleSource("/kit/src/examples/invite/Helper.tsx", helper),
      /imports "\.\.\/\.\.\/docs\/kit\.tsx"/
    )
  })

  it("every example imports only what an app can", () => {
    const files = globSync("examples/*/*.tsx", { cwd: root })
    assert.isAbove(files.length, 0)

    for (const file of files) {
      const path = new URL(file, root).pathname
      const source = readFileSync(path, "utf8")
      assert.strictEqual(exampleSource(path, source), source)
    }
  })
})
