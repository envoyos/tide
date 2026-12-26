import { afterEach, assert, describe, expect, it, vi } from "@effect/vitest"
import { act } from "react"
import { page, userEvent } from "vitest/browser"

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
const rowName = (row: Row) => row.name

const renderBulk = async (props: { readonly pageSize?: number }) => {
  let acted: ReadonlyArray<string> = []
  const host = document.createElement("div")
  await act(async () =>
    mount(host).render(
      <DataTable
        data={ROWS}
        columns={COLUMNS}
        getRowId={rowId}
        label="Rows"
        selectable
        rowLabel={rowName}
        {...props}
        bulkActions={(rows) => {
          acted = rows.map((row) => row.original.id)
          return null
        }}
      />
    )
  )
  return { host, acted: () => acted }
}

describe("DataTable", () => {
  it("keeps keyboard focus in the table when the bulk bar clears the selection", async () => {
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(
        <DataTable data={ROWS} columns={COLUMNS} getRowId={rowId} label="Rows" selectable rowLabel={rowName} />
      )
    )
    await userEvent.click(host.querySelector<HTMLElement>("[aria-label='Select Alpha']")!)
    host.querySelector<HTMLElement>("[aria-label='Clear selection']")!.focus()

    await userEvent.keyboard("{Enter}")
    await vi.waitFor(() => assert.isNull(host.querySelector("[aria-label='Clear selection']")))

    assert.strictEqual(document.activeElement, host.querySelector("section[aria-label=Rows]"))
  })

  it("selects all rows on the current page only", async () => {
    const { host, acted } = await renderBulk({ pageSize: 1 })

    await userEvent.click(page.getByRole("checkbox", { name: "Select all rows on this page" }).element())

    assert.deepStrictEqual([acted(), host.textContent?.includes("1 selected")], [["a"], true])
  })

  it("leaves rows the search hides out of the bulk action", async () => {
    const { acted } = await renderBulk({})

    await userEvent.click(page.getByRole("checkbox", { name: "Select Beta" }).element())
    await userEvent.fill(page.getByRole("textbox", { name: "Search" }).element(), "Alpha")
    await vi.waitFor(() => assert.strictEqual(document.querySelectorAll("tbody tr").length, 1))
    await userEvent.click(page.getByRole("checkbox", { name: "Select all rows" }).element())

    assert.deepStrictEqual(acted(), ["a"])
  })

  it("moves only the focused table when the pointer rests on another", async () => {
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(
        <>
          <DataTable data={ROWS} columns={COLUMNS} getRowId={rowId} label="First" selectable rowLabel={rowName} />
          <DataTable data={ROWS} columns={COLUMNS} getRowId={rowId} label="Second" selectable rowLabel={rowName} />
        </>
      )
    )
    const [first, second] = [...host.querySelectorAll<HTMLElement>("section[aria-label]")]

    await act(async () => first!.focus())
    await userEvent.hover(second!.querySelector("tbody tr")!)
    await userEvent.keyboard("j")
    await userEvent.keyboard("x")

    const checked = (table: HTMLElement) =>
      [...table.querySelectorAll("[aria-label='Select Alpha'], [aria-label='Select Beta']")].map((box) =>
        box.matches(":checked, [aria-checked=true], [data-checked]")
      )
    assert.deepStrictEqual([checked(first!), checked(second!)], [[true, false], [false, false]])
  })

  it("reads out nothing of the skeleton rows while loading", async () => {
    const host = document.createElement("div")
    await act(async () =>
      mount(host).render(<DataTable data={[]} columns={COLUMNS} getRowId={rowId} label="Rows" loading />)
    )

    assert.isAbove(host.querySelectorAll("tbody tr").length, 0)
    await expect.element(page.getByRole("table")).toHaveAttribute("aria-busy", "true")
    // The header's row only.
    assert.strictEqual(page.getByRole("row").elements().length, 1)
  })

  // Phones lay the rows out as cards; Safari drops the implicit roles once the parts change `display`.
  it("names the table roles in the phone card layout", async () => {
    const host = document.createElement("div")
    const columns = [...COLUMNS, dataTableColumns<Row>().accessor("id", { header: "Key", enableSorting: false })]
    await act(async () =>
      mount(host).render(<DataTable data={ROWS.slice(0, 1)} columns={columns} getRowId={rowId} label="Rows" />)
    )
    const roles = [...host.querySelectorAll("table, thead, tbody, tr, th, td")].map((node) => node.getAttribute("role"))

    assert.deepStrictEqual(roles, [
      "table",
      "rowgroup",
      "row",
      "columnheader",
      "columnheader",
      "rowgroup",
      "row",
      "cell",
      "cell"
    ])
  })
})
