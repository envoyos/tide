import { afterEach, assert, beforeEach, describe, it, vi } from "@effect/vitest"
import { act } from "react"
import { userEvent } from "vitest/browser"
import { mount, unmountAll } from "../mount.ts"

import { type CalendarPost, PostCalendar } from "../../../src/tide/calendar/post-calendar.tsx"
import { LAYOUT_CSS } from "../../fixtures/layout.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
document.head.append(Object.assign(document.createElement("style"), { textContent: LAYOUT_CSS }))

const DAY = new Date(2026, 11, 10)
const NINE: CalendarPost = {
  id: "post",
  accountId: "account",
  at: new Date(2026, 11, 10, 9).getTime(),
  state: "scheduled",
  text: "Launch thread",
  original: true
}
// A day view of 08:00 to 12:00 holding one post at 09:00
const CALENDAR = {
  posts: [NINE],
  drafts: [],
  accounts: [{ id: "account", handle: "morgan_demo", color: "#2f6fed" }],
  date: DAY,
  view: "day",
  phone: false,
  shortcuts: false,
  dayStartHour: 8,
  dayEndHour: 12,
  onSchedule: () => Promise.resolve(),
  onUnschedule: () => Promise.resolve()
} as const

// The calendar reads the clock for the first free slot; this week is after the fixed today, so a placement starts at
// 09:00.
const TODAY = new Date(2026, 11, 25, 12)
const LATER = new Date(2030, 0, 8)
const DRAFTS = [{ id: "draft", accountId: "account", text: "Typed errors are documentation", original: true }]
const NO_POSTS: ReadonlyArray<never> = []
const settle = () => Promise.resolve()

beforeEach(() => {
  vi.setSystemTime(TODAY)
})

afterEach(async () => {
  await unmountAll()
  vi.useRealTimers()
})

describe("PostCalendar", () => {
  it.each([false, true])("opens on three days starting with the selected date (phone %s)", async (phone) => {
    const host = document.body.appendChild(document.createElement("div"))
    const root = mount(host)
    const { view: _view, ...props } = CALENDAR
    await act(async () => root.render(<PostCalendar {...props} phone={phone} onMove={settle} />))
    assert.deepStrictEqual(
      Array.from(
        host.querySelectorAll<HTMLElement>("[data-day]"),
        (column) => new Date(Number(column.dataset.day)).getUTCDate()
      ),
      [10, 11, 12]
    )
  })

  it("calendars with their shortcuts off claim no keys beside the one that has them", async () => {
    const warn = vi.spyOn(console, "warn")
    const root = mount(document.body.appendChild(document.createElement("div")))
    await act(async () =>
      root.render(
        <>
          <PostCalendar {...CALENDAR} shortcuts onMove={settle} />
          <PostCalendar {...CALENDAR} onMove={settle} />
          <PostCalendar {...CALENDAR} onMove={settle} />
        </>
      )
    )

    const taken = warn.mock.calls.filter(([message]) => String(message).includes("already registered"))
    warn.mockRestore()
    assert.deepStrictEqual(taken, [])
  })

  it("a post dragged an hour and a half down snaps to 10:30 and is moved there", async () => {
    const onMove = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar {...CALENDAR} onMove={onMove} />
      )
    )

    const block = host.querySelector<HTMLElement>("[data-post-id=post]")!
    const hourHeight = host.querySelector("[data-day]")!.getBoundingClientRect().height / 4
    const { left, top } = block.getBoundingClientRect()
    const pointer = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse" }
    await act(async () => {
      block.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: left + 10, clientY: top + 5 }))
      // 1.6 hours down: the 96 minutes snap to the nearest quarter hour, 90
      const y = top + 5 + hourHeight * 1.6
      window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: left + 10, clientY: y }))
      window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientX: left + 10, clientY: y }))
    })

    assert.deepStrictEqual(onMove.mock.calls, [["post", new Date(2026, 11, 10, 10, 30).getTime()]])
  })

  it("a finished drag leaves no listeners on the window", async () => {
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    await act(async () => mount(host).render(<PostCalendar {...CALENDAR} onMove={settle} />))
    const add = vi.spyOn(window, "addEventListener")
    const remove = vi.spyOn(window, "removeEventListener")

    const block = host.querySelector<HTMLElement>("[data-post-id=post]")!
    const { left, top } = block.getBoundingClientRect()
    const pointer = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse" }
    // Separate acts let the calendar re-render mid-drag, the way a real gesture does
    await act(async () =>
      block.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: left + 10, clientY: top + 5 }))
    )
    await act(async () =>
      window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: left + 10, clientY: top + 60 }))
    )
    await act(async () =>
      window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientX: left + 10, clientY: top + 60 }))
    )
    const removed = new Set(remove.mock.calls.map(([, listener]) => listener))
    const leaked = add.mock.calls.filter(([, listener]) => !removed.has(listener))
    add.mockRestore()
    remove.mockRestore()

    assert.deepStrictEqual(leaked.map(([type]) => type), [])
  })

  it("a refused move shows the new time until the refusal, then rolls back", async () => {
    let refuse: (error: Error) => void = () => undefined
    const onMove = vi.fn(() => new Promise<void>((_, reject) => (refuse = reject)))
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar {...CALENDAR} onMove={onMove} />
      )
    )

    const block = host.querySelector<HTMLElement>("[data-post-id=post]")!
    const hourHeight = host.querySelector("[data-day]")!.getBoundingClientRect().height / 4
    const { left, top } = block.getBoundingClientRect()
    const pointer = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse" }
    await act(async () => {
      block.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: left + 10, clientY: top + 5 }))
      const y = top + 5 + hourHeight
      window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: left + 10, clientY: y }))
      window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientX: left + 10, clientY: y }))
    })
    const label = () => host.querySelector("[data-post-id=post]")!.getAttribute("aria-label")!
    const moved = label()

    await act(async () => refuse(new Error("Refused")))

    assert.deepStrictEqual([moved.split(", ")[1], label().split(", ")[1]], ["10:00", "09:00"])
  })

  it("a draft placed from the keyboard is scheduled at the slot the arrows picked", async () => {
    const onSchedule = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar
          {...CALENDAR}
          posts={NO_POSTS}
          drafts={DRAFTS}
          date={LATER}
          onMove={settle}
          onSchedule={onSchedule}
        />
      )
    )

    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    host.querySelector<HTMLElement>("[data-draft-id=draft]")!.focus()
    await act(async () => userEvent.keyboard("{Enter}"))
    await act(async () => userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}"))
    await act(async () => userEvent.keyboard("{Enter}"))

    assert.deepStrictEqual(onSchedule.mock.calls, [["draft", new Date(2030, 0, 8, 9, 30).getTime()]])
  })

  it("a draft dragged from the opened panel onto 10:00 is scheduled there", async () => {
    const onSchedule = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar
          {...CALENDAR}
          posts={NO_POSTS}
          drafts={DRAFTS}
          date={LATER}
          onMove={settle}
          onSchedule={onSchedule}
        />
      )
    )

    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    const draft = host.querySelector<HTMLElement>("[data-draft-id=draft]")!
    const column = host.querySelector("[data-day]")!.getBoundingClientRect()
    const hourHeight = column.height / 4
    const from = draft.getBoundingClientRect()
    const pointer = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse" }
    // A draft hangs 10px under the pointer: two hours below the grid's top, and that grip, is 10:00
    const x = column.left + column.width / 4
    const y = column.top + 2 * hourHeight + 12
    await act(async () => {
      draft.dispatchEvent(
        new PointerEvent("pointerdown", { ...pointer, clientX: from.left + 10, clientY: from.top + 10 })
      )
      window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: x, clientY: y }))
      window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientX: x, clientY: y }))
    })

    assert.deepStrictEqual(onSchedule.mock.calls, [["draft", new Date(2030, 0, 8, 10).getTime()]])
  })

  it("a draft moved while its schedule is pending stays on the grid and moves after it", async () => {
    let confirm: () => void = () => undefined
    const onSchedule = vi.fn((_id: string, _at: number) => new Promise<void>((resolve) => (confirm = resolve)))
    const onMove = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    await act(async () =>
      mount(host).render(
        <PostCalendar
          {...CALENDAR}
          posts={NO_POSTS}
          drafts={DRAFTS}
          date={LATER}
          onMove={onMove}
          onSchedule={onSchedule}
        />
      )
    )
    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    host.querySelector<HTMLElement>("[data-draft-id=draft]")!.focus()
    await act(async () => userEvent.keyboard("{Enter}"))
    await act(async () => userEvent.keyboard("{Enter}"))

    const block = host.querySelector<HTMLElement>("[data-post-id=draft]")!
    const column = host.querySelector("[data-day]")!.getBoundingClientRect()
    const hourHeight = column.height / 4
    // The new block animates in; grab it once it rests at 09:00
    await vi.waitFor(() => assert.closeTo(block.getBoundingClientRect().top, column.top + hourHeight, 1))
    const { left, top } = block.getBoundingClientRect()
    const pointer = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, pointerType: "mouse" }
    await act(async () => {
      block.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientX: left + 10, clientY: top + 5 }))
      const y = top + 5 + hourHeight
      window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: left + 10, clientY: y }))
      window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientX: left + 10, clientY: y }))
    })
    const shown = host.querySelector("[data-post-id=draft]")?.getAttribute("aria-label")?.split(", ")[1]
    const early = onMove.mock.calls.length

    await act(async () => confirm())

    assert.deepStrictEqual(
      [shown, early, onMove.mock.calls],
      ["10:00", 0, [["draft", new Date(2030, 0, 8, 10).getTime()]]]
    )
  })

  it("Escape leaves a draft being placed in the tray", async () => {
    const onSchedule = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar
          {...CALENDAR}
          posts={NO_POSTS}
          drafts={DRAFTS}
          date={LATER}
          onMove={settle}
          onSchedule={onSchedule}
        />
      )
    )

    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    host.querySelector<HTMLElement>("[data-draft-id=draft]")!.focus()
    await act(async () => userEvent.keyboard("{Enter}{ArrowDown}{Escape}{Enter}"))

    assert.deepStrictEqual(onSchedule.mock.calls, [])
  })

  it("Enter on the placement's Cancel button cancels instead of scheduling", async () => {
    const onSchedule = vi.fn((_id: string, _at: number) => Promise.resolve())
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    await act(async () =>
      root.render(
        <PostCalendar
          {...CALENDAR}
          posts={NO_POSTS}
          drafts={DRAFTS}
          date={LATER}
          onMove={settle}
          onSchedule={onSchedule}
        />
      )
    )

    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    host.querySelector<HTMLElement>("[data-draft-id=draft]")!.focus()
    await act(async () => userEvent.keyboard("{Enter}"))
    const cancel = Array.from(
      document.querySelectorAll<HTMLButtonElement>("section[aria-label='Placing a draft'] button")
    ).find((button) => button.textContent === "Cancel")!
    cancel.focus()
    await act(async () => userEvent.keyboard("{Enter}"))

    assert.deepStrictEqual(onSchedule.mock.calls, [])
    assert.isNull(document.querySelector("section[aria-label='Placing a draft']"))
  })

  it("a post before the first hour drawn is pinned to the top of its day", async () => {
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    const root = mount(host)
    const early: CalendarPost = { ...NINE, id: "early", at: new Date(2026, 11, 10, 5, 30).getTime() }
    await act(async () =>
      root.render(<PostCalendar {...CALENDAR} posts={[early]} emptyLabel="Nothing planned" onMove={settle} />)
    )

    const block = host.querySelector<HTMLElement>("[data-post-id=early]")
    assert.isNotNull(block)
    assert.include(block!.getAttribute("aria-label"), "05:30")
    assert.strictEqual(
      block!.getBoundingClientRect().top,
      host.querySelector("[data-day]")!.getBoundingClientRect().top
    )
    assert.notInclude(host.textContent, "Nothing planned")
  })

  // From the first day, the chain is listed under its first post; from the next, the quote leads it.
  it.each([
    ["the chain's first day, under its first post", DAY, ["The post", "The quote", "The reply"]],
    ["the next day, whose earlier partner is not shown, under the quote", new Date(2026, 11, 11), [
      "The quote",
      "The reply"
    ]]
  ])("the list keeps linked posts from %s", async (_name, date, expected) => {
    const host = document.body.appendChild(document.createElement("div"))
    const post: CalendarPost = { ...NINE, id: "a", text: "The post" }
    const quote: CalendarPost = { ...NINE, id: "b", at: new Date(2026, 11, 11, 10).getTime(), text: "The quote" }
    const reply: CalendarPost = { ...NINE, id: "c", at: new Date(2026, 11, 12, 10).getTime(), text: "The reply" }
    const links = [{ from: "a", to: "b" }, { from: "b", to: "c" }]

    await act(async () =>
      mount(host).render(
        <PostCalendar
          {...CALENDAR}
          posts={[post, quote, reply]}
          links={links}
          date={date}
          view="agenda"
          phone
          onMove={settle}
        />
      )
    )

    const rows = Array.from(host.querySelectorAll("button"), (button) => button.textContent ?? "")
    const texts = ["The post", "The quote", "The reply"].filter((text) => rows.some((row) => row.includes(text)))
    assert.deepStrictEqual(texts, expected)
  })

  it("a desktop calendar opened on the list shows it and checks List in the view switch", async () => {
    const host = document.body.appendChild(document.createElement("div"))
    await act(async () => mount(host).render(<PostCalendar {...CALENDAR} view="agenda" onMove={settle} />))

    const checked = Array.from(
      host.querySelectorAll<HTMLElement>("[aria-label=View] [aria-checked=true]"),
      (option) => option.textContent
    )
    assert.deepStrictEqual(checked, ["List"])
    assert.include(host.textContent, "Launch thread")
  })

  it.each([
    ["Alt+ArrowUp from 03:00 passes the skipped hour", [7, 0], "{Alt>}{ArrowUp}", [6, 45], "01:45"],
    ["Alt+ArrowDown from 01:45 passes the skipped hour", [6, 45], "{Alt>}{ArrowDown}", [7, 0], "03:00"]
  ])("%s", async (_, [hour, minute], keys, [toHour, toMinute], said) => {
    const host = document.body.appendChild(document.createElement("div"))
    const onMove = vi.fn((_id: string, _at: number) => Promise.resolve())
    // New York's clocks go from 02:00 to 03:00 on this day, at 07:00Z.
    const post: CalendarPost = { ...NINE, at: Date.UTC(2027, 2, 14, hour, minute) }
    await act(async () =>
      mount(host).render(
        <PostCalendar
          {...CALENDAR}
          posts={[post]}
          date={new Date(2027, 2, 14)}
          timeZone="America/New_York"
          dayStartHour={0}
          dayEndHour={4}
          onMove={onMove}
        />
      )
    )

    host.querySelector<HTMLElement>("[data-post-id=post]")!.focus()
    await act(async () => userEvent.keyboard(keys))

    assert.deepStrictEqual(onMove.mock.calls, [["post", Date.UTC(2027, 2, 14, toHour, toMinute)]])
    assert.include(host.querySelector("[aria-live=polite].sr-only")!.textContent, said)
  })

  it("a post in the repeated hour after a clock change is spaced by its real time", async () => {
    const host = document.body.appendChild(
      Object.assign(document.createElement("div"), { style: "width:800px;height:900px" })
    )
    // 01:30 New York time, the second time round (EST): 06:30Z. The first 01:30 (EDT) is 05:30Z
    const repeated: CalendarPost = { ...NINE, id: "repeated", at: Date.UTC(2027, 10, 7, 6, 30) }
    await act(async () =>
      mount(host).render(
        <PostCalendar
          {...CALENDAR}
          posts={[repeated]}
          drafts={DRAFTS}
          date={new Date(2027, 10, 7)}
          timeZone="America/New_York"
          dayStartHour={0}
          dayEndHour={4}
          onMove={settle}
        />
      )
    )

    await act(async () => host.querySelector<HTMLElement>("[aria-controls]")!.click())
    host.querySelector<HTMLElement>("[data-draft-id=draft]")!.focus()
    // The placement starts at 03:45; twelve steps up is 00:45 EDT, 04:45Z: 105 minutes before the post
    await act(async () => userEvent.keyboard("{Enter}{ArrowUp>12/}"))

    const said = host.querySelector("[aria-live=polite].sr-only")!.textContent
    assert.include(said, "00:45")
    assert.notInclude(said, "Too close")
  })
})
