import { afterEach, assert, it, vi } from "@effect/vitest"
import { MIN_DWELL_MS, watchSeen } from "../../../src/page/Seen.ts"
import home from "../../fixtures/x/home.html?raw"

const page = document.createElement("div")
const path = location.href
afterEach(() => {
  vi.useRealTimers()
  page.remove()
  history.replaceState(null, "", path)
})

it("counts posts on screen, never the ones in the messages drawer", async () => {
  history.replaceState(null, "", "/home")
  page.innerHTML = home
  document.body.append(page)
  vi.useFakeTimers({ toFake: ["Date"] })
  const seen = watchSeen(document)

  // Each try stays on screen long enough, once the observer has reported what is on screen.
  const posts = await vi.waitFor(() => {
    vi.setSystemTime(Date.now() + MIN_DWELL_MS)
    seen.leave()
    const taken = seen.take()
    assert.isNotEmpty(taken)
    return taken
  })
  seen.disconnect()

  assert.deepStrictEqual(posts.map((post) => post.postId), ["42"])
})
