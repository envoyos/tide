import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"

import { Slider } from "../../src/slider.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const percent = (value: number) => `${Math.round(value * 100)}%`
const thumbs = () => Array.from(document.querySelectorAll<HTMLInputElement>("input[type=range]"))

describe("Slider", () => {
  it("announces the value as the bubble shows it", async () => {
    await act(async () =>
      mount(document.createElement("div")).render(
        <Slider defaultValue={0.42} min={0} max={1} step={0.01} formatValue={percent} />
      )
    )

    assert.strictEqual(thumbs()[0]?.getAttribute("aria-valuetext"), "42%")
  })

  it("names a range's thumbs Minimum and Maximum, or as the caller says", async () => {
    await act(async () =>
      mount(document.createElement("div")).render(
        <>
          <Slider defaultValue={[20, 80]} />
          <Slider defaultValue={[20, 80]} thumbLabels={["Lowest price", "Highest price"]} />
        </>
      )
    )

    assert.deepStrictEqual(thumbs().map((thumb) => thumb.getAttribute("aria-label")), [
      "Minimum",
      "Maximum",
      "Lowest price",
      "Highest price"
    ])
  })
})
