import { afterEach, expect, it } from "@effect/vitest"
import { page } from "vitest/browser"

import { serve } from "./server.ts"

afterEach(() => document.body.replaceChildren())

it("the app can't be downloaded: says so and offers a reload, instead of the opening mark forever", async () => {
  await serve("/src/client.tsx*", null)
  const root = document.createElement("div")
  root.id = "root"
  const script = document.createElement("script")
  script.type = "module"
  script.src = "/src/open.ts"

  document.body.append(root, script)

  await expect.element(page.getByText("This page couldn’t load", { exact: false })).toBeVisible()
  await expect.element(page.getByRole("button", { name: "Reload" })).toBeVisible()
})
