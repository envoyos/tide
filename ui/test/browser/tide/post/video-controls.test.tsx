import { afterEach, assert, describe, it } from "@effect/vitest"
import { act } from "react"
import { cdp } from "vitest/browser"

import { type Playback, type PlaybackActions, VideoControls } from "../../../../src/tide/post/video-controls.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(async () => {
  await unmountAll()
  await cdp().send("Emulation.setEmulatedMedia", { features: [] })
})

const PAUSED: Playback = {
  playing: false,
  time: 0,
  duration: 30,
  buffered: 10,
  muted: false,
  volume: 1,
  fullscreen: false
}
const ACTIONS: PlaybackActions = {
  toggle: () => {},
  seek: () => {},
  toggleMute: () => {},
  setVolume: () => {},
  toggleFullscreen: () => {}
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

describe("VideoControls", () => {
  it("swaps the play icon without scaling or blurring under reduced motion", async () => {
    const query = matchMedia("(prefers-reduced-motion: reduce)")
    // Motion follows the media query's change event, which fires a task after the emulation lands.
    const changed = new Promise((resolve) => query.addEventListener("change", resolve, { once: true }))
    await cdp().send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }]
    })
    await changed
    const root = mount(document.createElement("div"))
    await act(async () => root.render(<VideoControls playback={PAUSED} actions={ACTIONS} />))

    await act(async () => root.render(<VideoControls playback={{ ...PAUSED, playing: true }} actions={ACTIONS} />))
    await frame()
    await frame()
    const icon = getComputedStyle(document.querySelector<HTMLElement>("button[aria-label=Pause] > span")!)

    assert.deepStrictEqual([icon.transform, icon.filter], ["none", "none"])
  })
})
