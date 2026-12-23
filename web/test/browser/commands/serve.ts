// The server, as the browser meets it: Playwright answers the page's requests to a path, so the code under test runs
// its own fetch and a dropped connection is a real network error.
import type { Page } from "playwright"

/** One answer: a response, sent `delay` ms late, or `null` for a connection that fails. */
export type Answer = { readonly status: number; readonly body?: unknown; readonly delay?: number } | null

const served = new Map<string, number>()

/** Answers requests to `path` with `answers` in order, the last one again after that. */
export const serve = async (
  { page }: { readonly page: Page },
  path: string,
  answers: ReadonlyArray<Answer>
): Promise<void> => {
  const pattern = `**${path}`
  served.set(path, 0)
  await page.unroute(pattern)
  await page.route(pattern, async (route) => {
    const count = served.get(path) ?? 0
    served.set(path, count + 1)
    const answer = answers[Math.min(count, answers.length - 1)] ?? null
    if (answer === null) return route.abort("internetdisconnected")
    if (answer.delay) await new Promise((resolve) => setTimeout(resolve, answer.delay))
    return route.fulfill({
      status: answer.status,
      contentType: "application/json",
      body: JSON.stringify(answer.body ?? null)
    })
  })
}

/** How many requests to `path` were answered since `serve`. */
export const answered = (_: unknown, path: string): number => served.get(path) ?? 0
