// What forming one upload batch costs with 500 MB queued (tide unreachable for hours): the time `Queue.next` takes and
// the most JavaScript heap in use while it runs, sampled through the DevTools protocol. Runs in a page, not the service
// worker, but the queue's code and IndexedDB are the same.
import { it } from "@effect/vitest"
import * as Effect from "effect/Effect"
import { cdp } from "vitest/browser"
import { BATCH_LIMITS } from "../../src/background/Batches.ts"
import { Queue } from "../../src/background/Queue.ts"
import type { CaptureRecord } from "../../src/capture/PageRecord.ts"

const RECORD_CHARS = 300_000
const RECORDS = 1_700
const PER_ADD = 50

const response = (index: number): CaptureRecord =>
  ({
    kind: "response",
    operation: "HomeTimeline",
    method: "GET",
    status: 200,
    pageUrl: "https://x.com/home",
    body: `{"n":${index},"pad":"${"x".repeat(RECORD_CHARS)}"}`,
    capturedAt: Date.UTC(2026, 11, 9, 10) + index,
    viewerId: "42"
  }) as CaptureRecord

const heapUsed = async () => ((await cdp().send("Runtime.getHeapUsage")) as { usedSize: number }).usedSize

const DATABASE = `tide-bench-${crypto.randomUUID()}`

it("forming a batch from a 500 MB queue", async () => {
  await Effect.gen(function*() {
    const queue = yield* Queue
    for (let start = 0; start < RECORDS; start += PER_ADD) {
      yield* queue.add("a", Array.from({ length: PER_ADD }, (_, offset) => response(start + offset)))
    }
    const queued = yield* queue.totals

    yield* Effect.promise(() => cdp().send("HeapProfiler.collectGarbage"))
    const baseline = yield* Effect.promise(heapUsed)
    let peak = baseline
    let sampling = true
    const sample = async (): Promise<void> => {
      peak = Math.max(peak, await heapUsed())
      if (sampling) return sample()
    }
    const sampler = sample()

    const started = performance.now()
    const batch = yield* queue.next(BATCH_LIMITS)
    const elapsed = performance.now() - started
    peak = Math.max(peak, yield* Effect.promise(heapUsed))
    sampling = false
    yield* Effect.promise(() => sampler)

    const mb = (bytes: number) => Math.round(bytes / 1_000_000)
    console.log(JSON.stringify(
      {
        bench: "queue next",
        queuedMb: mb(queued.bytes),
        queuedRecords: queued.records,
        batchRecords: batch?.records.length,
        nextMs: Math.round(elapsed),
        peakHeapAboveBaselineMb: mb(peak - baseline)
      },
      null,
      2
    ))
  }).pipe(Effect.provide(Queue.layerAt(DATABASE)), Effect.runPromise)
  indexedDB.deleteDatabase(DATABASE)
})
