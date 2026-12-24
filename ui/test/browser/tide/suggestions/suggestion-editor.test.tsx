import { afterEach, assert, describe, expect, it, vi } from "@effect/vitest"
import { MediaId } from "@envoyos/tide-domain/Ids"
import * as Effect from "effect/Effect"
import { act } from "react"
import { userEvent } from "vitest/browser"

import { SuggestionEditor, type SuggestionEditorProps } from "../../../../src/tide/suggestions/suggestion-editor.tsx"
import { mount, unmountAll } from "../../mount.ts"

// React flushes renders inside `act` only when told it runs under a test
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
afterEach(unmountAll)

const THREAD = { kind: "thread", parts: [{ text: "First." }, { text: "Second." }, { text: "Third." }] } as const

const render = async (props: Partial<SuggestionEditorProps>) => {
  const host = document.createElement("div")
  const root = mount(host)
  await act(async () =>
    root.render(
      <SuggestionEditor
        kind="thread"
        draft={THREAD}
        limit={280}
        onSave={vi.fn(() => true)}
        onCancel={vi.fn()}
        {...props}
      />
    )
  )
  const button = (name: string) =>
    [...host.querySelectorAll("button")].find((element) =>
      (element.getAttribute("aria-label") ?? element.textContent?.trim()) === name
    )!
  const field = (name: string) => host.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${name}"]`)!
  return { host, button, field }
}

describe("SuggestionEditor", () => {
  it("adds a ready reply without replacing the idea", async () => {
    const saved: Array<unknown> = []
    const { host, button, field } = await render({
      kind: "reply",
      draft: { kind: "reply", angle: "Ask about retries." },
      onSave: (draft) => saved.push(draft) > 0
    })
    assert.strictEqual(host.querySelectorAll("textarea").length, 1)
    await userEvent.click(button("Add a ready reply"))
    assert.strictEqual(document.activeElement, field("Ready reply"))
    await userEvent.fill(field("Ready reply"), "Did retrying help?")
    await userEvent.click(button("Save"))
    assert.deepStrictEqual(saved, [{ kind: "reply", angle: "Ask about retries.", text: "Did retrying help?" }])
  })

  it("a thread: moved, removed and added posts come back in their new order, trimmed", async () => {
    const onSave = vi.fn(() => true)
    const { host, button } = await render({ onSave })

    await userEvent.click(button("Move post 3 up"))
    await userEvent.click(button("Remove post 1"))
    await userEvent.click(button("Add post"))
    const fields = host.querySelectorAll("textarea")
    await userEvent.fill(fields[2]!, "  Fourth.  ")
    await userEvent.click(button("Save"))

    assert.deepStrictEqual(onSave.mock.calls, [[{
      kind: "thread",
      parts: [{ text: "Third." }, { text: "Second." }, { text: "Fourth." }]
    }]])
  })

  it("won't save a thread with an empty part", async () => {
    const { button } = await render({})

    await userEvent.click(button("Add post"))

    assert.isTrue(button("Save").disabled)
  })

  it("nothing changed: Save is off", async () => {
    const { button } = await render({})

    assert.isTrue(button("Save").disabled)
  })

  it("a post emptied: Save is off", async () => {
    const { field, button } = await render({ kind: "post", draft: { kind: "post", text: "Ship it." } })

    await userEvent.fill(field("Post"), "   ")

    assert.isTrue(button("Save").disabled)
  })

  it("edits an article's headings and parts", async () => {
    const onSave = vi.fn(() => true)
    const { field, button } = await render({
      kind: "article",
      draft: { kind: "article", title: "Old title", parts: [{ text: "Body." }] },
      onSave
    })

    await userEvent.fill(field("Title"), "New title")
    await userEvent.fill(field("Section 1 heading"), "Why")
    await userEvent.click(button("Add section"))
    await userEvent.fill(field("Section 2"), "More.")
    await userEvent.click(button("Save"))

    assert.deepStrictEqual(onSave.mock.calls, [[{
      kind: "article",
      title: "New title",
      parts: [{ heading: "Why", text: "Body." }, { text: "More." }]
    }]])
  })

  it("edits a video idea's hook and beats", async () => {
    const onSave = vi.fn(() => true)
    const { field, button } = await render({
      kind: "videoIdea",
      draft: { kind: "videoIdea", hook: "Old hook", beats: ["One"] },
      onSave
    })

    await userEvent.fill(field("Hook"), "New hook")
    await userEvent.click(button("Add beat"))
    await userEvent.fill(field("Beat 2"), "Two")
    await userEvent.fill(field("Length"), "60 s")
    await userEvent.click(button("Save"))

    assert.deepStrictEqual(onSave.mock.calls, [[{
      kind: "videoIdea",
      hook: "New hook",
      beats: ["One", "Two"],
      length: "60 s"
    }]])
  })

  it("edits a visual's brief and caption", async () => {
    const onSave = vi.fn(() => true)
    const { field, button } = await render({
      kind: "visual",
      draft: { kind: "visual", brief: "A chart" },
      onSave
    })

    await userEvent.fill(field("Image to make"), "A bar chart of retries")
    await userEvent.fill(field("Caption"), "Fewer retries.")
    await userEvent.click(button("Save"))

    assert.deepStrictEqual(onSave.mock.calls, [[{
      kind: "visual",
      brief: "A bar chart of retries",
      caption: "Fewer retries."
    }]])
  })

  it("an image added to a thread's second post uploads to that post and is saved with it", async () => {
    const onSave = vi.fn(() => true)
    const sent = vi.fn((part: number) =>
      Effect.succeed({ id: MediaId.make(`media_01m9d3xr80f8dr5gymwqvafe6${part}`), url: "" })
    )
    const images = { known: [], upload: (part: number) => () => sent(part), remove: vi.fn() }
    const { host, button } = await render({ images, onSave })

    const pickers = host.querySelectorAll<HTMLInputElement>("input[type=file]")
    await userEvent.upload(pickers[1]!, new File(["png"], "chart.png", { type: "image/png" }))
    await expect.poll(() => button("Save").disabled).toBe(false)
    await userEvent.click(button("Save"))

    assert.deepStrictEqual(
      [sent.mock.calls, onSave.mock.calls],
      [
        [[1]],
        [[{
          kind: "thread",
          parts: [
            { text: "First." },
            { text: "Second.", media: ["media_01m9d3xr80f8dr5gymwqvafe61"] },
            { text: "Third." }
          ]
        }]]
      ]
    )
  })

  it("an image added to a moved post uploads to that post's saved part", async () => {
    const sent = vi.fn((part: number) =>
      Effect.succeed({ id: MediaId.make(`media_01m9d3xr80f8dr5gymwqvafe6${part}`), url: "" })
    )
    const images = { known: [], upload: (part: number) => () => sent(part), remove: vi.fn() }
    const { host, button } = await render({ images })

    await userEvent.click(button("Move post 3 up"))
    await userEvent.click(button("Move post 2 up"))
    await userEvent.upload(
      host.querySelectorAll<HTMLInputElement>("input[type=file]")[0]!,
      new File(["png"], "chart.png", { type: "image/png" })
    )

    assert.deepStrictEqual(sent.mock.calls, [[2]])
  })

  it("keeps both images when two uploads finish together", async () => {
    const onSave = vi.fn(() => true)
    const first = MediaId.make("media_01m9d3xr80f8dr5gymwqvafe61")
    const second = MediaId.make("media_01m9d3xr80f8dr5gymwqvafe62")
    const images = {
      known: [],
      upload: () => (file: File) => Effect.succeed({ id: file.name === "a.png" ? first : second, url: "" }),
      remove: vi.fn()
    }
    const { host, button } = await render({ images, onSave, kind: "post", draft: { kind: "post", text: "Both" } })
    await userEvent.upload(host.querySelector<HTMLInputElement>("input[type=file]")!, [
      new File(["png"], "a.png", { type: "image/png" }),
      new File(["png"], "b.png", { type: "image/png" })
    ])
    await userEvent.click(button("Save"))
    assert.deepStrictEqual(onSave.mock.calls, [[{ kind: "post", text: "Both", media: [first, second] }]])
  })

  it("removing an image mid-transfer interrupts its upload, and it never joins the draft", async () => {
    const aborted = vi.fn()
    const onSave = vi.fn(() => true)
    const images = {
      known: [],
      // A transfer that runs until it is interrupted, half sent.
      upload: () => (_file: File, onProgress: (fraction: number) => void) =>
        Effect.callback<never>(() => {
          onProgress(0.5)
          return Effect.sync(aborted)
        }),
      remove: vi.fn()
    }
    const { host, button } = await render({ images, onSave, kind: "post", draft: { kind: "post", text: "One" } })
    await userEvent.upload(
      host.querySelector<HTMLInputElement>("input[type=file]")!,
      new File(["png"], "a.png", { type: "image/png" })
    )
    await expect.poll(() => host.querySelector("[aria-label=Uploading]")?.getAttribute("aria-valuenow")).toBe("50")

    await userEvent.click(button("Remove image"))

    await expect.poll(() => aborted.mock.calls.length).toBe(1)
    await expect.poll(() => host.querySelector("[aria-label=Uploading]")).toBeNull()
    assert.deepStrictEqual(images.remove.mock.calls, [])
  })

  it("a file over X's size limit is refused before it is sent, saying why", async () => {
    const sent = vi.fn(() => Effect.succeed({ id: MediaId.make("media_01m9d3xr80f8dr5gymwqvafe61"), url: "" }))
    const images = { known: [], upload: () => sent, remove: vi.fn() }
    const { host } = await render({ images, kind: "post", draft: { kind: "post", text: "One" } })

    await userEvent.upload(
      host.querySelector<HTMLInputElement>("input[type=file]")!,
      new File([new Uint8Array(5_000_001)], "huge.png", { type: "image/png" })
    )

    assert.deepStrictEqual(
      [sent.mock.calls.length, host.querySelector("[role=alert]")?.textContent],
      [0, "huge.png is over X's limit: 5 MB an image, 15 MB a GIF."]
    )
  })

  it("a save that fails keeps the edits, says so, and can be tried again", async () => {
    const onSave = vi.fn(() => Promise.reject(new Error("offline")))
    const { host, button, field } = await render({ kind: "post", draft: { kind: "post", text: "One" }, onSave })

    await userEvent.fill(field("Post"), "Two")
    await userEvent.click(button("Save"))

    await expect.poll(() => host.querySelector("[role=alert]")?.textContent).toBe("That didn't go through. Try again.")
    assert.deepStrictEqual([field("Post").value, button("Save").disabled], ["Two", false])
  })

  it("over the limit: the count says by how much", async () => {
    const { host } = await render({ kind: "post", draft: { kind: "post", text: "x".repeat(290) } })

    assert.isTrue(host.textContent?.includes("10 over"))
  })

  it("a reply idea past its limit keeps every character, says how far over, and can't be saved", async () => {
    const { host, button, field } = await render({ kind: "reply", draft: { kind: "reply", angle: "Ask." } })

    await userEvent.fill(field("Reply idea"), "x".repeat(300))

    const count = [...host.querySelectorAll("span")].find((span) => span.textContent === "20 over")
    assert.deepStrictEqual(
      [field("Reply idea").value.length, count?.className.includes("text-danger"), button("Save").disabled],
      [300, true, true]
    )
  })

  it("Escape cancels", async () => {
    const onCancel = vi.fn()
    await render({ onCancel })

    await userEvent.keyboard("{Escape}")

    assert.strictEqual(onCancel.mock.calls.length, 1)
  })
})
