import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import { NOW } from "@envoyos/tide-preview/testing/FixedTime"
import { freshAccount, NEW_PERSON } from "@envoyos/tide-preview/world/cast"
import { accountRecordOf } from "@envoyos/tide-preview/world/World"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

import { BriefFields } from "../../../src/features/settings/components/BriefEditor.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"

afterEach(unmountAll)

const render = async () => {
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
  const { account } = accountRecordOf(NEW_PERSON, freshAccount(1), NOW)
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <BriefFields account={account} timeZone="UTC" />
      </RegistryContext.Provider>
    )
  )
}

describe("BriefFields", () => {
  it("names each field by its visible label, and the label focuses its field", async () => {
    await render()

    await expect.element(page.getByRole("textbox", { name: "Topics" })).toHaveAccessibleDescription(
      "Separate with commas"
    )
    await userEvent.click(page.getByText("Voice", { exact: true }))
    await expect.element(page.getByRole("textbox", { name: "Voice" })).toHaveFocus()
    await expect.element(page.getByRole("group", { name: "Posting frequency" })).toBeVisible()
    await expect.element(page.getByRole("group", { name: "Goal" }).getByRole("textbox", { name: "Followers" }))
      .toBeVisible()
  })
})
