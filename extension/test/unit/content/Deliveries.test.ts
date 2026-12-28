import { assert, describe, it } from "@effect/vitest"
import { type Capture, makeDeliveries } from "../../../src/content/Deliveries.ts"
import type { Answer, Captured } from "../../../src/protocol/Messages.ts"

const captureOf = (operation: string, chars = 10): Capture => ({
  records: [{ kind: "response", operation, method: "GET", status: 200, body: "x".repeat(chars) }],
  viewerHandle: undefined,
  pageViewerId: "42",
  delayed: { capturedAt: Number(operation), viewerId: "42" }
})

const STORED: Answer<null> = { ok: true, value: null }
const FULL: Answer<null> = { ok: false, reason: "diskFull" }

// A background that answers each message with `respond`, and what reached it: each operation, with when it was
// captured when the message says.
const background = (respond: () => Promise<Answer<null> | undefined>) => {
  const sent: Array<readonly [string, number | undefined]> = []
  const deliveries = makeDeliveries((message: Captured) => {
    const [record] = message.records
    sent.push([record?.kind === "response" ? record.operation : "", message.delayed?.capturedAt])
    return respond()
  })
  return { deliveries, sent }
}

describe("makeDeliveries", () => {
  it("captures the background couldn't store: sent again oldest first with their own times, until one fails", async () => {
    let answer: Answer<null> = FULL
    const { deliveries, sent } = background(async () => answer)
    await deliveries.deliver(captureOf("1"))
    await deliveries.deliver(captureOf("2"))

    await deliveries.resend()
    answer = STORED
    await deliveries.resend()
    await deliveries.resend()

    assert.deepStrictEqual(sent, [["1", undefined], ["2", undefined], ["1", 1], ["1", 1], ["2", 2]])
  })

  it.each([
    ["no background to receive it", "Could not establish connection. Receiving end does not exist.", 2],
    ["an answer lost on its way back", "The message port closed before a response was received.", 1]
  ])("%s: sent again only when it surely wasn't stored", async (_, message, times) => {
    const { deliveries, sent } = background(() => Promise.reject(new Error(message)))

    await deliveries.deliver(captureOf("1"))
    await deliveries.resend()

    assert.strictEqual(sent.length, times)
  })

  it("more held than a tab may keep: the oldest go", async () => {
    let answer: Answer<null> = FULL
    const { deliveries, sent } = background(async () => answer)
    await deliveries.deliver(captureOf("1", 5_000_000))
    await deliveries.deliver(captureOf("2", 5_000_000))

    answer = STORED
    await deliveries.resend()

    assert.deepStrictEqual([sent.at(-1), sent.length], [["2", 2], 3])
  })
})
