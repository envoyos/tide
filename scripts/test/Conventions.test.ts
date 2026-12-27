import { assert, describe, it } from "@effect/vitest"

import { countConventions, growth } from "../Conventions.ts"

const counts = (sources: Record<string, string>) => countConventions(new Map(Object.entries(sources)))
const none = countConventions(new Map())

describe("conventions", () => {
  it("fails on a new middle dot in copy", () => {
    const now = counts({ "ui/src/Home.tsx": "<p>Review next · {draft}</p>" })

    assert.deepStrictEqual(growth(now, none), ["ui/src/Home.tsx: middle-dot 1 (baseline 0)"])
  })

  it("counts local display formatting, but not the formatter, day keys or the browser's zone", () => {
    const now = counts({
      "web/src/Row.tsx": `import { format } from "date-fns"\nformat(at, "HH:mm")\nformat(at, "yyyy-MM-dd")`,
      "ui/src/chart.tsx": `const COUNT = new Intl.NumberFormat("en")\nnew Intl.DateTimeFormat().resolvedOptions()`,
      "ui/src/format.ts": `new Intl.DateTimeFormat(locale)`
    })

    assert.deepStrictEqual(now["local-formatter"], { "ui/src/chart.tsx": 1, "web/src/Row.tsx": 1 })
  })

  it("counts web modules without a module-level @since, but not the route tree or other workspaces", () => {
    const header = "/**\n * The Home screen.\n * @stability unstable\n * @since 0.0.1\n */\nimport {} from \"react\"\n"
    const now = counts({
      "web/src/Home.tsx": header,
      "web/src/Row.tsx": "// The row.\nimport {} from \"react\"\n/** @since 0.0.1 */\nexport const row = 1",
      "web/src/routeTree.gen.ts": "export const routeTree = {}",
      "ui/src/chart.tsx": "export const chart = 1"
    })

    assert.deepStrictEqual(now["module-since"], { "web/src/Row.tsx": 1 })
  })

  it("counts promises the extension leaves to fail unseen, but not in X's page or other workspaces", () => {
    const loose =
      "Effect.promise(read)\nread().then(show)\nvoid runtime.runPromise(read)\nconst isVoid: void = undefined"
    const now = counts({
      "extension/src/pages/atoms.ts": loose,
      "extension/src/content/page/Hook.ts": loose,
      "web/src/open.ts": "// .then(show)"
    })

    assert.deepStrictEqual(now["loose-promise"], { "extension/src/pages/atoms.ts": 3 })
  })

  it("counts the browser's own selects, date fields and disclosures, but not the kit's wrapper or other inputs", () => {
    const now = counts({
      "web/src/Editor.tsx":
        `<Input type="date" /><input type="datetime-local" /><details><select /></details><NativeSelect>`,
      "web/src/Search.tsx": `<Input type="search" /><time dateTime={at} /><Select /><Collapsible />`,
      "ui/src/native-select.tsx": "<select />"
    })

    assert.deepStrictEqual(now["native-control"], { "web/src/Editor.tsx": 5 })
  })

  it("counts icons from another set, and ones in another size or weight", () => {
    const now = counts({
      "web/src/Row.tsx":
        `import { XIcon } from "lucide-react"\n<XIcon className="size-[18px]" /><XIcon strokeWidth={3} /><XIcon size={12} />`,
      "ui/src/close.tsx":
        `import { XIcon } from "./icons.tsx"\n<XIcon className="size-3.5" /><Avatar className="size-9" />`,
      "ui/src/icons.tsx": `export { XIcon } from "lucide-react"`
    })

    assert.deepStrictEqual([now["icon-source"], now["icon-look"]], [{ "web/src/Row.tsx": 1 }, { "web/src/Row.tsx": 3 }])
  })

  it("passes while each file stays at or under its baseline", () => {
    const baseline = counts({ "ui/src/chart.tsx": "a.toLocaleString() b.toLocaleString()" })

    assert.deepStrictEqual(growth(counts({ "ui/src/chart.tsx": "a.toLocaleString()" }), baseline), [])
  })

  it("counts tests that run effects by hand or read the wall clock, but not a globalSetup or a benchmark", () => {
    const now = counts({
      "web/test/unit/Store.test.ts": "Effect.runSync(load)\nconst at = Date.now()",
      "web/test/utils/PreviewApi.ts": "new PreviewStore(Date.now())",
      "server/test/utils/Postgres.ts": "await Effect.runPromise(setup)",
      "extension/test/bench/Queue.bench.ts": "Effect.runPromise(fill) Date.now()",
      "web/src/Clock.ts": "Date.now()"
    })

    assert.deepStrictEqual(
      [now["effect-run-in-test"], now["date-now-in-test"]],
      [{ "web/test/unit/Store.test.ts": 1 }, { "web/test/unit/Store.test.ts": 1, "web/test/utils/PreviewApi.ts": 1 }]
    )
  })
})
