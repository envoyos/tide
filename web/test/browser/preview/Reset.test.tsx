import { afterEach, expect, it, vi } from "@effect/vitest"
import { ACTIONS } from "@envoyos/tide-preview/actions"
import { putBlob, readBlob } from "@envoyos/tide-preview/blobs"
import { Panel } from "@envoyos/tide-preview/panel/Panel"
import { createPreviewStore } from "@envoyos/tide-preview/store"
import { NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { startCycle } from "@envoyos/tide-preview/world/session"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { mount, unmountAll } from "../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

it("a saved change that no longer plays: preview starts, says so, and Reset forgets changes and images", async () => {
  sessionStorage.clear()
  const store = createPreviewStore("heavy", ACTIONS, () => {})
  store.act(startCycle(NOW))
  // Made by an older preview: a suggestion saved in a shape this one can't read.
  const saved = JSON.parse(sessionStorage.getItem("tide:preview:actions")!) as Array<{ counter: number }>
  sessionStorage.setItem(
    "tide:preview:actions",
    JSON.stringify([...saved, {
      name: "createSuggestion",
      args: ["{\"account\":", NOW],
      counter: saved[0]!.counter
    }])
  )
  await putBlob("media_kept", new Blob(["image"], { type: "image/png" }))

  const reload = vi.fn<() => void>()
  const reloaded = createPreviewStore("heavy", ACTIONS, reload)
  await act(async () => mount(document.createElement("div")).render(<Panel settings={[]} />))

  await expect.element(page.getByText("1 saved change no longer applies")).toBeVisible()
  expect(reloaded.actions.map((action) => action.name)).toEqual(["startCycle"])
  await userEvent.click(page.getByRole("button", { name: "Reset changes" }))

  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
  expect([sessionStorage.getItem("tide:preview:actions"), await readBlob("media_kept")]).toEqual([null, undefined])
})
