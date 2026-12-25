/**
 * Hands the background what this tab captured, and keeps what it couldn't store to send again. Without Effect: this
 * runs on every page of X.
 * @stability unstable
 * @since 0.0.1
 */
import type { PageRecord } from "../capture/PageRecord.ts"
import type { Answer, Captured } from "../protocol/Messages.ts"

/** The most characters of captures a tab holds while the background can't store them; past it the oldest go. */
const HELD_CHARS = 8_000_000

const sizeOf = (records: ReadonlyArray<PageRecord>) =>
  records.reduce((sum, record) => sum + 500 + (record.kind === "response" ? record.body.length : 0), 0)

/**
 * What a tab captured at one moment, as the relay hands it over.
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type Capture = Omit<Captured, "type" | "delayed"> & { readonly delayed: NonNullable<Captured["delayed"]> }

// Only what surely wasn't stored is sent again: an answer lost on its way back may have been, and would count twice.
const wasNotStored = (answer: Answer<null> | undefined) =>
  answer?.ok === false && (answer.reason === "diskFull" || answer.reason === "unavailable")

const neverArrived = (error: unknown) => String(error).includes("Receiving end does not exist")

/**
 * Makes a tab's deliveries over `send` (a message to the background). `lost` is told of captures given up.
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const makeDeliveries = (
  send: (message: Captured) => Promise<Answer<null> | undefined>,
  lost: (records: number) => void
) => {
  let held: Array<{ readonly capture: Capture; readonly size: number }> = []
  let resending = false

  const hold = (capture: Capture) => {
    held.push({ capture, size: sizeOf(capture.records) })
    let size = held.reduce((sum, each) => sum + each.size, 0)
    while (size > HELD_CHARS) {
      const oldest = held.shift()!
      size -= oldest.size
      lost(oldest.capture.records.length)
    }
  }

  // Whether the background surely didn't store it.
  const attempt = async (message: Captured): Promise<boolean> => {
    try {
      const answer = await send(message)
      if (wasNotStored(answer)) return true
      if (answer?.ok !== true) lost(message.records.length)
    } catch (error) {
      if (neverArrived(error)) return true
      lost(message.records.length)
    }
    return false
  }

  return {
    /** Hands over a capture now, or holds it when the background can't store it. */
    deliver: async (capture: Capture): Promise<void> => {
      const { delayed: _, ...now } = capture
      if (await attempt({ type: "captured", ...now })) hold(capture)
    },
    /** Sends what is held again, oldest first, until one still can't be stored. */
    resend: async (): Promise<void> => {
      if (resending) return
      resending = true
      while (held.length > 0) {
        const [{ capture }, ...rest] = held as [typeof held[number], ...typeof held]
        held = rest
        if (await attempt({ type: "captured", ...capture })) {
          held = [{ capture, size: sizeOf(capture.records) }, ...held]
          break
        }
      }
      resending = false
    },
    /** Forgets what is held. */
    clear: () => {
      held = []
    }
  }
}
