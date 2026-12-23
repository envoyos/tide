import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import { AccountId } from "@envoyos/tide-domain/Ids"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { act } from "react"
import { page } from "vitest/browser"

import { PeopleNavigation } from "../../../src/features/people/components/PeopleNavigation.tsx"
import { apiConnectionAtom } from "../../../src/lib/api/client.ts"
import { mount, unmountAll } from "../mount.ts"
import { answered, serve } from "../server.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const ACCOUNT = AccountId.make("account_01jf8zq3m27ab8c4d5e6f7g8h1")
const COUNTS = {
  engagesUnanswered: 2,
  goingCold: 0,
  innerCircle: 3,
  mutuals: 412,
  readNotEngaged: 7,
  newFollowers: 31,
  notableFollowers: 1,
  rising: 0,
  unfollowed: 4
}

const render = async () => {
  const registry = AtomRegistry.make()
  registry.set(apiConnectionAtom, { origin: location.origin, csrf: "csrf" })
  await act(async () =>
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={registry}>
        <PeopleNavigation account={ACCOUNT} selected="waiting" onSelect={() => {}} searching={false} />
      </RegistryContext.Provider>
    )
  )
}

describe("PeopleNavigation", () => {
  it("counts every list from one request, none of the lists' pages", async () => {
    await serve("/tide/lists?*", { status: 200, body: COUNTS })
    await serve("/tide/lists/*", { status: 200, body: { items: [], nextPageToken: null } })
    await serve("/tide/people/waiting*", { status: 200, body: { items: [], nextPageToken: null } })
    await render()

    await expect.element(page.getByRole("button", { name: /Mutuals\s*412/ })).toBeVisible()
    await expect.element(page.getByRole("button", { name: /New followers\s*31/ })).toBeVisible()
    expect([await answered("/tide/lists?*"), await answered("/tide/lists/*")]).toEqual([1, 0])
  })
})
