import { assert, it } from "@effect/vitest"
import { readdirSync, readFileSync } from "node:fs"
import * as Path from "node:path"

const source = Path.join(import.meta.dirname, "../../../../src")

// A cast to an ID's template type or brand skips the branded column, so a value of the wrong kind reaches the query.
const idCast = /as `[a-z]+_\$\{string\}`|\bas (?:\w+Id|Day|Handle|XHandle)\b/g

it("casts no ID to its template type", () => {
  const found = Object.fromEntries(
    readdirSync(source, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) =>
        [
          file.split(Path.sep).join("/"),
          readFileSync(Path.join(source, file), "utf8").match(idCast)?.length ?? 0
        ] as const
      )
      .filter(([, count]) => count > 0)
  )

  assert.deepStrictEqual(found, {})
})
