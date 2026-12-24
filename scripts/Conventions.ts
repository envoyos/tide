/**
 * Counts two copy conventions lint can't see: display formatting outside `@envoyos/tide-ui/format`, and middle dots
 * or bullets used as separators. Each file's count may only shrink from `conventions.baseline.json`; run with
 * `--write` to record a smaller one.
 * @internal
 */
import { globSync, readFileSync, writeFileSync } from "node:fs"
import { argv, exit } from "node:process"

/** The rules this check counts. */
export type Rule = "local-formatter" | "middle-dot"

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

const hits = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

/** Counts each rule's hits in a map of workspace-relative paths to source text. */
export function countConventions(sources: ReadonlyMap<string, string>): Counts {
  const counts: Record<Rule, Record<string, number>> = { "local-formatter": {}, "middle-dot": {} }
  for (const [file, text] of [...sources].toSorted(([a], [b]) => a.localeCompare(b))) {
    if (formatterScope.test(file) && !formatterExempt.has(file)) {
      const found = hits(text, localFormatter) + (/from "date-fns"/.test(text) ? hits(text, dateFnsDisplay) : 0)
      if (found > 0) counts["local-formatter"][file] = found
    }
    const dots = copyScope.test(file) ? hits(text, middleDot) : 0
    if (dots > 0) counts["middle-dot"][file] = dots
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

if (import.meta.main) {
  const files = globSync(["{web,ui,extension,uikit,domain,server,x}/src/**/*.{ts,tsx}", "web/index.html"], {
    exclude: (path) => /(^|\/)(node_modules|dist)(\/|$)|\.(test|spec)\.tsx?$|\.d\.ts$/.test(path)
  })
  const counts = countConventions(new Map(files.map((file) => [file, readFileSync(file, "utf8")])))
  const baseline = JSON.parse(readFileSync(baselineFile, "utf8")) as Counts
  const grown = growth(counts, baseline)
  if (grown.length > 0) {
    console.error(
      "Format times, dates and numbers through @envoyos/tide-ui/format, and write separators as words:\n" +
        grown.join("\n")
    )
    exit(1)
  }
  if (argv.includes("--write")) writeFileSync(baselineFile, JSON.stringify(counts, null, 2) + "\n")
  console.log("Convention counts are within the baseline")
}
