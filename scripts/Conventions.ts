/**
 * Counts conventions lint can't see: display formatting outside `@envoyos/tide-ui/format`, middle dots or bullets
 * used as separators, tests that run effects by hand or read the wall clock, web modules without a module TSDoc
 * block, promises the extension leaves to fail unseen, controls the browser draws instead of the kit, and icons from
 * another set or in another size or weight. Each file's count may only shrink from `conventions.baseline.json`; run
 * with `--write` to record a smaller one.
 * @internal
 */
import { globSync, readFileSync, writeFileSync } from "node:fs"
import { argv, exit } from "node:process"

/** The rules this check counts. */
export type Rule =
  | "local-formatter"
  | "middle-dot"
  | "effect-run-in-test"
  | "date-now-in-test"
  | "module-since"
  | "loose-promise"
  | "native-control"
  | "icon-source"
  | "icon-look"

/** Each rule's hits per workspace-relative file; a file with none is left out. */
export type Counts = Readonly<Record<Rule, Readonly<Record<string, number>>>>

// Browser code shows times, dates and numbers through `@envoyos/tide-ui/format`, which owns the zone and the clock.
// Calendar offsets read `Intl` for zone arithmetic and show none of it.
const formatterScope = /^(web|ui|extension)\/src\//
const formatterExempt = new Set(["ui/src/format.ts", "ui/src/tide/calendar/time-zone.ts"])
const localFormatter =
  /\btoLocale(?:Time|Date)?String\(|\bnew Intl\.(?:DateTimeFormat|NumberFormat|RelativeTimeFormat)\b(?!\(\)\.resolvedOptions)/g
// date-fns display calls; a "yyyy-MM-dd" key is a value, not display.
const dateFnsDisplay = /(?<![.\w])format(?:Distance\w*|Relative)?\((?![^\n]*"yyyy-MM-dd(?:'T'HH:mm)?"\))/g

// Labels, statuses, dates and counts are never joined with middle dots or bullets, in any surface.
const copyScope = /^(web|ui|extension|uikit|domain|server|x)\/src\/|^web\/index\.html$/
const middleDot = /[·•]|\\u00[bB]7|\\u2022|&middot;|&bull;|&#183;/g

// Tests run effects through `it.effect` and read time from `TestClock`, `vi.setSystemTime` or a constant, in test
// files and the utilities they share. Benchmarks run outside Vitest's tests, a `globalSetup` must return a Promise, and
// this check's own test holds the forbidden calls as its inputs.
const testScope = /^(web|ui|uikit|extension|domain|server|x)\/test\/(?!bench\/)/
const runExempt = new Set(["server/test/utils/Postgres.ts"])
const effectRun = /\bEffect\.run(?:Promise|PromiseExit|Sync|SyncExit)\b/g
const dateNow = /\bDate\.now\(\)/g

// Every web module opens with a TSDoc block that carries `@since`. The router plugin writes the route tree.
const moduleDocScope = /^web\/src\/.*\.tsx?$/
const moduleDocExempt = new Set(["web/src/routeTree.gen.ts"])
const moduleDoc = /^\/\*\*(?:(?!\*\/)[\s\S])*@since\b/

// In the extension a failure no one handles is a capture or an answer lost without a word: Promises become effects with
// typed errors where they are made. The scripts inside X's page have no Effect to use.
const promiseScope = /^extension\/src\/(?!content\/(?:page\/|hook\.ts$))/
const loosePromise = /\bEffect\.promise\(|\.then\(|\bvoid [a-z]\w*[.(]/g

// A browser's own select, date field and disclosure look and behave differently in each browser and match nothing else
// on the page. Only the kit's `NativeSelect` may hold one.
const controlScope = /^(web|ui|extension|preview)\/src\//
const controlExempt = new Set(["ui/src/native-select.tsx"])
const nativeControl =
  /<(?:select|details)\b|<NativeSelect\b|\btype=(?:\{?["'])(?:date|time|datetime-local|month|week)["']/g

// Icons come from the kit's one module, at 14, 16 or 20 px and at the set's own stroke. A command's icon slot and the
// app's own mark are named like icons and are none.
const iconScope = /^(web|ui|extension|preview|uikit)\/src\//
const iconExempt = new Set(["ui/src/icons.tsx"])
const iconSource = /\bfrom ["'](?:lucide-react|react-icons|@hugeicons\/|@tabler\/icons|@phosphor-icons\/)/g
const iconLook =
  /<(?!CommandItemIcon|AppIcon)[\w.]*Icon\b(?:[^<>]|=>)*?(?:\bstrokeWidth=|\ssize=\{\d|(?<![\w:-])size-(?!(?:3\.5|4|5)(?![\d.]))[\d[])/g

const hits = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

/** Counts each rule's hits in a map of workspace-relative paths to source text. */
export function countConventions(sources: ReadonlyMap<string, string>): Counts {
  const counts: Record<Rule, Record<string, number>> = {
    "local-formatter": {},
    "middle-dot": {},
    "effect-run-in-test": {},
    "date-now-in-test": {},
    "module-since": {},
    "loose-promise": {},
    "native-control": {},
    "icon-source": {},
    "icon-look": {}
  }
  for (const [file, text] of [...sources].toSorted(([a], [b]) => a.localeCompare(b))) {
    if (formatterScope.test(file) && !formatterExempt.has(file)) {
      const found = hits(text, localFormatter) + (/from "date-fns"/.test(text) ? hits(text, dateFnsDisplay) : 0)
      if (found > 0) counts["local-formatter"][file] = found
    }
    const dots = copyScope.test(file) ? hits(text, middleDot) : 0
    if (dots > 0) counts["middle-dot"][file] = dots
    if (moduleDocScope.test(file) && !moduleDocExempt.has(file) && !moduleDoc.test(text)) {
      counts["module-since"][file] = 1
    }
    const promises = promiseScope.test(file) ? hits(text, loosePromise) : 0
    if (promises > 0) counts["loose-promise"][file] = promises
    const natives = controlScope.test(file) && !controlExempt.has(file) ? hits(text, nativeControl) : 0
    if (natives > 0) counts["native-control"][file] = natives
    if (iconScope.test(file) && !iconExempt.has(file)) {
      const sources = hits(text, iconSource)
      if (sources > 0) counts["icon-source"][file] = sources
      const looks = hits(text, iconLook)
      if (looks > 0) counts["icon-look"][file] = looks
    }
    if (!testScope.test(file)) continue
    const runs = runExempt.has(file) ? 0 : hits(text, effectRun)
    if (runs > 0) counts["effect-run-in-test"][file] = runs
    const clocks = hits(text, dateNow)
    if (clocks > 0) counts["date-now-in-test"][file] = clocks
  }
  return counts
}

/** Every file whose count grew past the baseline, as "file: rule count (baseline n)". */
export function growth(counts: Counts, baseline: Counts): Array<string> {
  return (Object.keys(counts) as Array<Rule>).flatMap((rule) =>
    Object.entries(counts[rule]).flatMap(([file, count]) => {
      const allowed = baseline[rule]?.[file] ?? 0
      return count > allowed ? [`${file}: ${rule} ${count} (baseline ${allowed})`] : []
    })
  )
}

const baselineFile = new URL("conventions.baseline.json", import.meta.url)

const advice: Record<Rule, string> = {
  "local-formatter": "Format times, dates and numbers through @envoyos/tide-ui/format.",
  "middle-dot": "Write separators as words, not middle dots or bullets.",
  "effect-run-in-test": "Run a test's effects with it.effect or layer from @effect/vitest, not Effect.run*.",
  "date-now-in-test": "Read a test's time from TestClock, vi.setSystemTime or a fixed constant, not Date.now().",
  "module-since": "Open each web module with a TSDoc block that has @stability and @since.",
  "loose-promise":
    "Turn the Promise into an effect with a typed error (Effect.tryPromise) and handle it, not Effect.promise, .then or void.",
  "native-control":
    "Use the kit's Select or ChoiceSelect, DateField, DateTimeField or TimePicker, and Collapsible, not the browser's own.",
  "icon-source": "Import icons from @envoyos/tide-ui/icons (./icons.tsx in the kit); add a missing one there.",
  "icon-look": "Show icons at size-3.5, size-4 or size-5, with no strokeWidth of their own."
}

if (import.meta.main) {
  const sources = globSync(["{web,preview,ui,extension,uikit,domain,server,x}/src/**/*.{ts,tsx}", "web/index.html"], {
    exclude: (path) => /(^|\/)(node_modules|dist)(\/|$)|\.(test|spec)\.tsx?$|\.d\.ts$/.test(path)
  })
  const tests = globSync("{web,preview,ui,uikit,extension,domain,server,x}/test/**/*.{ts,tsx}", {
    exclude: (path) => /(^|\/)(node_modules|dist)(\/|$)|\.d\.ts$/.test(path)
  })
  const files = [...sources, ...tests]
  const counts = countConventions(new Map(files.map((file) => [file, readFileSync(file, "utf8")])))
  const baseline = JSON.parse(readFileSync(baselineFile, "utf8")) as Counts
  const grown = growth(counts, baseline)
  if (grown.length > 0) {
    const rules = (Object.keys(advice) as Array<Rule>).filter((rule) =>
      grown.some((line) => line.includes(` ${rule} `))
    )
    console.error([...grown, "", ...rules.map((rule) => `${rule}: ${advice[rule]}`)].join("\n"))
    exit(1)
  }
  if (argv.includes("--write")) writeFileSync(baselineFile, JSON.stringify(counts, null, 2) + "\n")
  console.log("Convention counts are within the baseline")
}
