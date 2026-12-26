import { RegistryContext } from "@effect/atom-react/RegistryContext"
import { afterEach, describe, expect, it } from "@effect/vitest"
import * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Atom from "effect/reactivity/Atom"
import * as AtomRegistry from "effect/reactivity/AtomRegistry"
import { useState } from "react"
import { page, userEvent } from "vitest/browser"

import { usePaged } from "../../../src/hooks/usePaged.ts"
import { pagedList } from "../../../src/lib/paging.ts"
import { mount, unmountAll } from "../mount.ts"

afterEach(unmountAll)

// Each account's list has two pages, and says which one an item is on.
const list = pagedList(({ account }: { readonly account: string }, { pageToken }) =>
  Atom.make(AsyncResult.success(
    pageToken === undefined ?
      { items: [`${account} first`], nextPageToken: "2" } :
      { items: [`${account} second`], nextPageToken: null }
  ))
)

function List() {
  const [account, setAccount] = useState("ana")
  const [, renderAgain] = useState(0)
  // Written in place, as the screens do: a new object on each render.
  const { items, loadMore } = usePaged(list, { account })

  return (
    <>
      <output>{items?.join(", ")}</output>
      <button type="button" onClick={loadMore}>More</button>
      <button type="button" onClick={() => renderAgain((count) => count + 1)}>Render again</button>
      <button type="button" onClick={() => setAccount("ben")}>Next account</button>
    </>
  )
}

const click = (name: string) => userEvent.click(page.getByRole("button", { name }))

describe("usePaged", () => {
  it("keeps the pages it loaded while the query's values stay, and starts over when they change", async () => {
    mount(document.createElement("div")).render(
      <RegistryContext.Provider value={AtomRegistry.make()}>
        <List />
      </RegistryContext.Provider>
    )
    const shown = () => page.getByRole("status").element().textContent

    await click("More")
    await click("Render again")
    await expect.poll(shown).toBe("ana first, ana second")

    await click("Next account")
    await expect.poll(shown).toBe("ben first")
  })
})
