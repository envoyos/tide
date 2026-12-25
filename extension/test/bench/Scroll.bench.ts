// Main-thread time the overlay costs on a scrolling home timeline: a page shaped like X's (virtualized cells, each
// with its action row, counts that tick), scrolled for about five seconds with the overlay off and then on. Chrome's own task
// and script time come from the DevTools protocol; the difference is the overlay's, scaled to a minute.
import { assert, it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Scope from "effect/Scope"
import { cdp } from "vitest/browser"
import { mount } from "../../src/content/overlay/Mount.tsx"
import { TIDE_HOST } from "../../src/content/PostDom.ts"
import { DEFAULT_SETTINGS } from "../../src/platform/Settings.ts"
import type { View } from "../../src/protocol/Overlay.ts"

const STEPS = 100
const STEP_MS = 50
const CELL_PX = 300
const CELLS = 30

const cellHtml = (id: number) => `
  <article data-testid="tweet">
    <div data-testid="User-Name"><a href="/author${id % 7}">Author</a></div>
    <a href="/author${id % 7}/status/${id}"><time>Now</time></a>
    <div data-testid="tweetText">Post ${id}</div>
    <div role="group">
      <button data-testid="reply" aria-label="3 Replies. Reply">3</button>
      <button data-testid="retweet" aria-label="4 reposts. Repost">4</button>
      <button data-testid="like" aria-label="5 Likes. Like">5</button>
      <a href="/author${id % 7}/status/${id}/analytics" aria-label="100 views">100</a>
      <div><button data-testid="bookmark" aria-label="Bookmark"></button></div>
    </div>
  </article>`

// Posts every other one tide knows, so dots render.
const view = (postIds: ReadonlyArray<string>): View => ({
  accounts: [{ id: "a1", handle: "me", colour: "#1d9bf0" }] as unknown as View["accounts"],
  viewer: null,
  posts: postIds.filter((id) => Number(id) % 2 === 0).map((postId) => ({
    postId,
    posted: { suggestionId: "s1", accountId: "a1" },
    open: null
  })) as unknown as View["posts"],
  people: []
})

const metrics = async () => {
  const { metrics } = await cdp().send("Performance.getMetrics") as {
    metrics: ReadonlyArray<{ name: string; value: number }>
  }
  const of = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0
  return { task: of("TaskDuration"), script: of("ScriptDuration") }
}

// X's timeline as it scrolls: the window moves, a cell enters at the bottom and one leaves at the top for each cell's
// height, and the visible posts' counts change.
const scroll = async (timeline: HTMLElement) => {
  let next = 0
  const add = () => {
    const cell = document.createElement("div")
    cell.dataset["testid"] = "cellInnerDiv"
    cell.style.height = `${CELL_PX}px`
    cell.innerHTML = cellHtml(next++)
    timeline.append(cell)
  }
  for (let i = 0; i < CELLS; i++) add()
  let removed = 0
  for (let tick = 1; tick <= STEPS; tick++) {
    await new Promise((resolve) => setTimeout(resolve, STEP_MS))
    window.scrollBy(0, CELL_PX / 3)
    if (tick % 3 === 0) {
      add()
      timeline.firstElementChild?.remove()
      removed += 1
      timeline.style.paddingTop = `${removed * CELL_PX}px`
    }
    for (const like of [...timeline.querySelectorAll("[data-testid='like']")].slice(0, 6)) {
      like.setAttribute("aria-label", `${tick} Likes. Like`)
      like.textContent = String(tick)
    }
  }
}

const run = async (overlay: boolean) => {
  const timeline = document.createElement("div")
  timeline.dataset["testid"] = "primaryColumn"
  document.body.append(timeline)
  window.scrollTo(0, 0)
  const shown = Scope.makeUnsafe()
  if (overlay) Effect.runSync(Scope.provide(mount(DEFAULT_SETTINGS.overlay), shown))
  const before = await metrics()
  const started = performance.now()
  await scroll(timeline)
  const elapsed = performance.now() - started
  const after = await metrics()
  // A broken overlay would cost nothing: it must have placed Ask on the posts on screen.
  if (overlay) assert.isAbove(timeline.querySelectorAll(`[${TIDE_HOST}]`).length, 0)
  Effect.runSync(Scope.close(shown, Exit.void))
  timeline.remove()
  // Seconds of main-thread time per minute of scrolling, in ms.
  const perMinute = (seconds: number) => Math.round((seconds * 60_000 * 1000) / elapsed)
  return { task: perMinute(after.task - before.task), script: perMinute(after.script - before.script) }
}

it("the overlay's main-thread time on a scrolling timeline", async () => {
  history.replaceState(null, "", "/home")
  Object.assign(globalThis, {
    chrome: {
      runtime: {
        id: "bench",
        sendMessage: async (message: { readonly type: string; readonly postIds?: ReadonlyArray<string> }) => ({
          ok: true,
          value: message.type === "overlayRead" ? view(message.postIds ?? []) : null
        })
      }
    }
  })
  await cdp().send("Performance.enable")

  const off = await run(false)
  const on = await run(true)
  console.log(JSON.stringify(
    {
      bench: "overlay scroll",
      taskMsPerMinute: { off: off.task, on: on.task, overlay: on.task - off.task },
      scriptMsPerMinute: { off: off.script, on: on.script, overlay: on.script - off.script }
    },
    null,
    2
  ))
})
