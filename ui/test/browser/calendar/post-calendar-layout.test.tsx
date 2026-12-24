import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { type CalendarPost, PostCalendar } from "../../../src/tide/calendar/post-calendar.tsx"
import "../kit.css"
import { mount, unmountAll } from "../mount.ts"

// The blocks' geometry with the kit's real stylesheet: line clamps, padding and hover or focus states decide how much
// room a block's text takes. Apart from post-calendar.test.tsx, whose drags assume the bare layout CSS.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const LONG = "I tried moving setup to the first time you need it, and onboarding finally clicked for everyone who"
const at = (hour: number, minute: number) => new Date(2026, 11, 10, hour, minute).getTime()
const POST: CalendarPost = { id: "a", accountId: "maya", at: at(9, 6), state: "scheduled", text: LONG, original: true }
const POSTS: ReadonlyArray<CalendarPost> = [
  POST,
  { ...POST, id: "b", accountId: "pat" },
  { ...POST, id: "c", at: at(9, 22), state: "proposed" },
  // 54 minutes after the first: apart in time, but only just clear at the smallest hour height
  { ...POST, id: "d", at: at(10, 0) }
]
const ACCOUNTS = [
  { id: "maya", handle: "maya_demo", color: "#e8590c" },
  { id: "pat", handle: "pat_demo", color: "#2f6fed" }
]
const settle = () => Promise.resolve()

const render = async () => {
  const host = document.body.appendChild(
    Object.assign(document.createElement("div"), { style: "width:1180px;height:800px" })
  )
  await act(async () =>
    mount(host).render(
      <PostCalendar
        posts={POSTS}
        drafts={[]}
        accounts={ACCOUNTS}
        date={new Date(2026, 11, 10)}
        view="3day"
        phone={false}
        shortcuts={false}
        onMove={settle}
        onSchedule={settle}
        onUnschedule={settle}
      />
    )
  )
  return host
}

describe("PostCalendar blocks", () => {
  it("posts close in time sit side by side without covering each other", async () => {
    const host = await render()

    const boxes = Array.from(host.querySelectorAll<HTMLElement>("[data-post-id]"), (block) => ({
      id: block.dataset.postId,
      box: block.getBoundingClientRect()
    }))
    const covered = boxes.flatMap((a, index) =>
      boxes.slice(index + 1)
        .filter(({ box: b }) =>
          a.box.left < b.right && b.left < a.box.right && a.box.top < b.bottom && b.top < a.box.bottom
        )
        .map((b) => `${a.id} ${b.id}`)
    )
    assert.deepStrictEqual([boxes.length, covered], [4, []])
  })

  it("a focused post shows its whole text", async () => {
    const host = await render()
    const block = host.querySelector<HTMLElement>("[data-post-id=a]")!

    await act(async () => block.focus())

    const text = Array.from(block.querySelectorAll<HTMLElement>("span")).find((span) => span.textContent === LONG)!
    assert.strictEqual(document.activeElement, block)
    assert.isAtMost(text.scrollHeight, text.clientHeight)
    assert.isAtMost(block.scrollHeight, block.clientHeight)
  })
})
