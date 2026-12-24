import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { PostMetrics } from "../../../../src/tide/post/post-metrics.tsx"
import "../../kit.css"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const COUNTS = { replies: 8_412, reposts: 1_204, quotes: 9, likes: 15_380, views: 1_482_000, bookmarks: 3_210 }

describe("PostMetrics", () => {
  for (const width of [230, 270, 300, 340, 360, 380]) {
    it(`a row ${width} px wide keeps four-digit counts apart and inside the row`, async () => {
      const host = document.createElement("div")
      host.style.width = `${width}px`
      await act(async () =>
        mount(host).render(<PostMetrics counts={COUNTS} layout="row" href="https://x.com/i/status/1" />)
      )
      const row = host.firstElementChild!.getBoundingClientRect()
      // What each item on screen draws: its icon and its count, which can spill past an item squeezed narrower than
      // them. An item left only for screen readers is a 1 px box.
      const shown = [...host.querySelectorAll("li")].filter((item) => item.getBoundingClientRect().width > 1)
        .flatMap((item) => {
          const boxes = [...item.querySelectorAll("svg, [aria-hidden='true'] > *")].map((part) =>
            part.getBoundingClientRect()
          ).filter((box) => box.width > 0)
          return boxes.length === 0 ? [] : [{
            left: Math.min(...boxes.map((box) => box.left)),
            right: Math.max(...boxes.map((box) => box.right))
          }]
        })

      for (const box of shown) assert.isAtMost(box.right, row.right + 0.5)
      for (let index = 1; index < shown.length; index++) {
        assert.isAtLeast(shown[index]!.left, shown[index - 1]!.right, `item ${index} overlaps the one before it`)
      }
    })
  }
})
