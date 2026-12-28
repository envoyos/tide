import { assert, describe, it, vi } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { Options } from "../../../src/pages/options/Options.tsx"
import { Popup } from "../../../src/pages/popup/Popup.tsx"
import type { Answer } from "../../../src/protocol/Messages.ts"
import { show, STATUS } from "./ExtensionPage.tsx"

const FAILED: Answer<never> = { ok: false, reason: "failed" }
const FAILED_WORDS = "Something went wrong in the extension. Try again."

const eventually = <A,>(check: () => A) => Effect.promise(() => vi.waitFor(check, { timeout: 4000 }))

const shows = (words: string) => eventually(() => assert.include(document.body.innerText, words))

const button = (name: string) =>
  eventually(() => {
    const found = [...document.querySelectorAll<HTMLButtonElement>("button")].findLast((candidate) =>
      candidate.ariaLabel === name || candidate.textContent === name
    )
    assert.isDefined(found)
    return found!
  })

const switchOf = (name: string) =>
  eventually(() => {
    const label = [...document.querySelectorAll("label")].find((candidate) => candidate.textContent === name)
    const found = label?.querySelector<HTMLElement>("[role=switch]")
    assert.isOk(found)
    return found!
  })

const type = (placeholder: string, value: string) =>
  Effect.sync(() => {
    const input = document.querySelector<HTMLInputElement>(`[placeholder="${placeholder}"]`)!
    // React ignores a value set through its own property: it is set as the browser would, then announced.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })

describe("popup", () => {
  it.live("the background doesn't answer at first: says so, then shows the status once it does", () =>
    Effect.gen(function*() {
      let answer: Answer<unknown> = FAILED
      yield* show(<Popup />, { status: () => answer })

      yield* shows(FAILED_WORDS)
      answer = { ok: true, value: STATUS }

      yield* shows("3 waiting to upload.")
      assert.notInclude(document.body.innerText, FAILED_WORDS)
    }))

  it.live("Upload now fails in the background: says so and stays open", () =>
    Effect.gen(function*() {
      yield* show(<Popup />, { sync: () => FAILED })

      ;(yield* button("Upload now")).click()

      yield* shows(FAILED_WORDS)
      assert.include(document.body.innerText, "3 waiting to upload.")
      yield* eventually(() =>
        assert.isFalse(document.querySelector<HTMLButtonElement>("[aria-label='Upload now']")!.disabled)
      )
    }))

  it.live.each(["Pause", "Offline"])(
    "%s saved while the background fails: stays open, switched on",
    (name) =>
      Effect.gen(function*() {
        let answer: Answer<unknown> = { ok: true, value: STATUS }
        yield* show(<Popup />, { status: () => answer })
        const control = yield* switchOf(name)
        answer = FAILED

        control.click()

        yield* eventually(() => assert.strictEqual(control.ariaChecked, "true"))
        yield* shows("3 waiting to upload.")
      })
  )

  it.live("Pause can't be saved: says why and stays off", () =>
    Effect.gen(function*() {
      yield* show(<Popup />)
      const control = yield* switchOf("Pause")
      Object.assign(chrome.storage.local, { set: () => Promise.reject(new DOMException("full", "QuotaExceededError")) })

      control.click()

      yield* shows("That change wasn't saved")
      yield* shows("This computer's disk is full.")
      assert.strictEqual(control.ariaChecked, "false")
    }))

  it.live("two switches flipped one right after the other: both are saved", () =>
    Effect.gen(function*() {
      const { settings } = yield* show(<Popup />)
      const [dots, badges] = [yield* switchOf("Dots"), yield* switchOf("Badges")]

      dots.click()
      badges.click()

      yield* eventually(() =>
        assert.deepStrictEqual(settings().overlay, {
          on: true,
          dots: false,
          ask: true,
          check: true,
          badges: false
        })
      )
    }))

  it.live("captures can't be stored: says so, and why", () =>
    Effect.gen(function*() {
      yield* show(<Popup />, { status: () => ({ ok: true, value: { ...STATUS, captureFailure: "diskFull" } }) })

      yield* shows("New captures aren't being saved")
      yield* shows("This computer's disk is full.")
    }))
})

describe("pairing", () => {
  const unpaired = () => ({ ok: true, value: { ...STATUS, connection: "none" } }) as const

  it.live("the background fails: says so, and the code can be tried again", () =>
    Effect.gen(function*() {
      yield* show(<Popup />, { status: unpaired, pair: () => FAILED })
      const pair = yield* button("Connect")
      yield* type("ABCD-2345", "ABCD-2345")
      yield* eventually(() => assert.isFalse(pair.disabled))

      pair.click()

      yield* shows(FAILED_WORDS)
      assert.isFalse(pair.disabled)
    }))

  it.live("asks to reach tide's address within the click itself; not allowed: the code isn't sent", () =>
    Effect.gen(function*() {
      const { sent } = yield* show(<Popup />, { status: unpaired })
      const pair = yield* button("Connect")
      yield* type("ABCD-2345", "ABCD-2345")
      yield* eventually(() => assert.isFalse(pair.disabled))
      let clicking = false
      let askedWhileClicking = false
      Object.assign(chrome, {
        permissions: {
          request: async () => {
            askedWhileClicking = clicking
            return false
          }
        }
      })

      clicking = true
      pair.click()
      clicking = false

      yield* shows("Your browser has to let the extension reach tide.")
      assert.isTrue(askedWhileClicking)
      assert.notInclude(sent, "pair")
    }))
})

describe("options", () => {
  it.live("paired: the pairing form waits for Connect again", () =>
    Effect.gen(function*() {
      const paired = { ...STATUS, identity: { deviceName: "Chrome on macOS", userName: "Owner" } }
      yield* show(<Options />, { status: () => ({ ok: true, value: paired }) })
      yield* shows("Connected as Chrome on macOS for Owner.")
      assert.notInclude(document.body.innerText, "In tide: Settings, Extension, Use a code instead.")

      const again = yield* button("Connect again")
      again.click()
      yield* shows("In tide: Settings, Extension, Use a code instead.")

      const cancel = yield* button("Cancel")
      cancel.click()
      yield* eventually(() =>
        assert.notInclude(document.body.innerText, "In tide: Settings, Extension, Use a code instead.")
      )
    }))

  it.live("Clear fails in the background: says so and stays open", () =>
    Effect.gen(function*() {
      yield* show(<Options />, { clear: () => FAILED })
      ;(yield* button("Clear")).click()
      yield* shows("Clear captures kept here?")

      ;(yield* button("Clear")).click()

      yield* shows("Nothing was cleared")
      assert.include(document.body.innerText, "On this computer")
    }))
})
