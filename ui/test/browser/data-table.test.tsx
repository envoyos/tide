import { afterEach, assert, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { DataTable, dataTableColumns } from "../../src/data-table.tsx"
import { mount, unmountAll } from "./mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

interface Row {
  readonly id: string
  readonly name: string
}

const COLUMNS = [dataTableColumns<Row>().accessor("name", { header: "Name" })]
const ROWS: ReadonlyArray<Row> = [{ id: "a", name: "Alpha" }, { id: "b", name: "Beta" }]
const rowId = (row: Row) => row.id

describe("DataTable", () => {
  it("keeps keyboard focus in the table when the bulk bar clears the selection", async () => {
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(<DataTable data={ROWS} columns={COLUMNS} getRowId={rowId} label="Rows" selectable />)
    )
    await userEvent.click(host.querySelector<HTMLElement>("[aria-label='Select row']")!)
    host.querySelector<HTMLElement>("[aria-label='Clear selection']")!.focus()

    await userEvent.keyboard("{Enter}")
    await vi.waitFor(() => assert.isNull(host.querySelector("[aria-label='Clear selection']")))

    assert.strictEqual(document.activeElement, host.querySelector("section[aria-label=Rows]"))
  })
})
