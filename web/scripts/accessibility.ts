/**
 * Scans every web route in the preview's sample workspace with axe-core, in both themes at desktop and phone widths,
 * and fails on any serious or critical WCAG 2.2 AA violation. Minor and moderate ones are review items, not gates.
 *
 * `node scripts/accessibility.ts` scans everything; `node scripts/accessibility.ts /people /settings/ai` scans only
 * the paths given, while fixing a known failure.
 */
import { AxeBuilder } from "@axe-core/playwright"
import { readFile } from "node:fs/promises"
import { type Browser, chromium, type Page } from "playwright"
import { createServer } from "vite"

const web = new URL("..", import.meta.url).pathname

const LAYOUTS = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false },
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true }
] as const
const THEMES = ["light", "dark"] as const
// The preview dates its posts from now, so on the real clock a page would pass or fail by the hour of the run.
const NOW = new Date("2026-12-24T12:00:00Z")

// Every page the router knows, read from its generated tree so a new page joins the scan. A path with an id is filled
// from the first link to it on its list page; the catch-all is a path nothing matches.
const tree = await readFile(web + "src/routeTree.gen.ts", "utf8")
const paths = [
  ...new Set(
    [...tree.slice(tree.indexOf("fullPaths:"), tree.indexOf("fileRoutesByTo:")).matchAll(/"(\/[^"]*)"/g)]
      .map(([, path]) => path!.replace(/(.)\/$/, "$1"))
  )
].filter((path) => path !== "/").map((path) => path === "/$" ? "/no-such-page" : path).sort()
const chosen = process.argv.slice(2)

// Content fades in, and a colour read mid-fade has less contrast than the one the page settles on. Spinners repeat
// forever, and scroll-driven fades move only with a scroll, so only animations on the clock with an end are awaited.
const settle = (page: Page) =>
  page.waitForFunction(
    () =>
      document.getAnimations().every((animation) =>
        animation.playState !== "running" || !(animation.timeline instanceof DocumentTimeline) ||
        animation.effect?.getComputedTiming().endTime === Infinity
      ),
    undefined,
    { timeout: 10_000 }
  )

// A preview page is ready once its screen is in and nothing has been loading for 300 ms (a skeleton can give way to
// another as data arrives), and nothing is still fading in.
const ready = async (page: Page) => {
  await page.waitForFunction(
    () => {
      const quiet = document.querySelector("main") !== null && document.querySelector("[aria-busy='true']") === null &&
        document.querySelector("[aria-label^='Loading']") === null
      const marks = window as { quietSince?: number | undefined }
      if (!quiet) marks.quietSince = undefined
      else marks.quietSince ??= performance.now()
      return quiet && performance.now() - marks.quietSince! >= 300
    },
    undefined,
    { polling: 50 }
  )
  await settle(page)
}

const scan = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()
  return violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) =>
      `${violation.id} (${violation.impact}): ` +
      violation.nodes.slice(0, 3).map((node) => node.target.join(" ") + " " + node.html.slice(0, 140)).join(" | ")
    )
}

// Moves to `path` the way the app's own links do, without a reload: a reload rebuilds the preview's world.
const visit = async (page: Page, path: string) => {
  const title = await page.evaluate((path) => {
    ;(window as { quietSince?: number | undefined }).quietSince = undefined
    const before = document.title
    history.pushState(history.state, "", path)
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }))
    return before
  }, path)
  // The old screen stays until the new route's code loads, and each page sets its own title once it renders. Pages
  // can share a title, so a title that never changes only means the page is on screen already.
  await page.waitForFunction((title) => document.title !== title, title, { timeout: 15_000 }).catch(() => undefined)
  await ready(page)
}

// The id routes, filled from the first link to each on the page that lists them.
const filled = async (page: Page, path: string): Promise<string | null> => {
  const at = path.indexOf("/$")
  if (at === -1) return path
  const list = path.slice(0, at)
  await visit(page, list)
  // A link to a page of its own beside the list, such as /library/saved, is not an id.
  return page.evaluate(({ list, known }) => {
    const link = [...document.querySelectorAll<HTMLAnchorElement>(`main a[href^="${list}/"]`)]
      .map((anchor) => new URL(anchor.href).pathname)
      .find((href) => href.split("/").length === list.split("/").length + 1 && !known.includes(href))
    return link ?? null
  }, { list, known: paths })
}

const run = async (browser: Browser, origin: string, layout: typeof LAYOUTS[number], theme: typeof THEMES[number]) => {
  const context = await browser.newContext({
    viewport: layout.viewport,
    isMobile: layout.isMobile,
    hasTouch: layout.isMobile,
    colorScheme: theme,
    timezoneId: "UTC"
  })
  await context.clock.setSystemTime(NOW)
  const page = await context.newPage()
  const found: Array<string> = []
  await page.goto(origin + "/home?preview=heavy")
  await ready(page)
  for (const path of chosen.length > 0 ? chosen : paths) {
    const target = await filled(page, path)
    if (target === null) {
      found.push(`${layout.name} ${theme} ${path}: no link to fill it from`)
      continue
    }
    const at = `${layout.name} ${theme} ${target}`
    try {
      await visit(page, target)
    } catch (error) {
      // A page that never settles is a finding too: name what was still moving, and go on to the next.
      const moving = await page.evaluate(() =>
        document.getAnimations().filter((animation) => animation.playState === "running").map((animation) =>
          (animation as CSSAnimation).animationName ??
            (animation.effect as KeyframeEffect | null)?.target?.outerHTML.slice(0, 120)
        )
      )
      found.push(`${at}: never settled (${String(error).split("\n")[0]}; running: ${moving.join(", ")})`)
      continue
    }
    // A fade can start after the page first settles, as when late data swaps a control. A real violation is still
    // there once the page settles again.
    let entries = await scan(page)
    if (entries.length > 0) {
      await page.evaluate(() => (window as { quietSince?: number | undefined }).quietSince = undefined)
      await ready(page)
      entries = await scan(page)
    }
    for (const entry of entries) found.push(`${at}: ${entry}`)
  }
  await context.close()
  return found
}

const server = await createServer({
  root: web,
  logLevel: "warn",
  server: { port: 0, strictPort: false, forwardConsole: false }
})
await server.listen()
const browser = await chromium.launch()
try {
  const origin = server.resolvedUrls!.local[0]!.replace(/\/$/, "")
  const found =
    (await Promise.all(LAYOUTS.flatMap((layout) => THEMES.map((theme) => run(browser, origin, layout, theme)))))
      .flat()
  console.log(found.join("\n"))
  console.log(`${found.length} serious or critical violations across ${chosen.length || paths.length} paths`)
  if (found.length > 0) process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
