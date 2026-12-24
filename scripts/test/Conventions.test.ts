import { assert, describe, it } from "@effect/vitest"

import { countConventions, growth } from "../Conventions.ts"

const counts = (sources: Record<string, string>) => countConventions(new Map(Object.entries(sources)))
const none = countConventions(new Map())

describe("conventions", () => {
  it("fails on a new middle dot in copy", () => {
    const now = counts({ "web/src/Home.tsx": "<p>Review next · {draft}</p>" })

    assert.deepStrictEqual(growth(now, none), ["web/src/Home.tsx: middle-dot 1 (baseline 0)"])
  })

  it("counts local display formatting, but not the formatter, day keys or the browser's zone", () => {
    const now = counts({
      "web/src/Row.tsx": `import { format } from "date-fns"\nformat(at, "HH:mm")\nformat(at, "yyyy-MM-dd")`,
      "ui/src/chart.tsx": `const COUNT = new Intl.NumberFormat("en")\nnew Intl.DateTimeFormat().resolvedOptions()`,
      "ui/src/format.ts": `new Intl.DateTimeFormat(locale)`
    })

    assert.deepStrictEqual(now["local-formatter"], { "ui/src/chart.tsx": 1, "web/src/Row.tsx": 1 })
  })

  it("passes while each file stays at or under its baseline", () => {
    const baseline = counts({ "ui/src/chart.tsx": "a.toLocaleString() b.toLocaleString()" })

    assert.deepStrictEqual(growth(counts({ "ui/src/chart.tsx": "a.toLocaleString()" }), baseline), [])
  })
})
