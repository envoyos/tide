// The background's front door for what tabs capture: drops what names a private page, stamps each record with when,
// as which X account and by which build, keeps it on this computer for as long as the settings say, hands it to the
// uploader unless offline, and counts it. Also the status the popup and the options page show, and the sweep that forgets what is past keeping.
import { RECORD_VERSION } from "@envoyos/tide-domain/capture/Capture"
import * as Clock from "effect/Clock"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Ref from "effect/Ref"
import { Archive, ARCHIVE_LIMIT_BYTES } from "../archive/Archive.ts"
import { dayOf, offsetAt, startOfDay } from "../capture/Day.ts"
import type { CaptureRecord } from "../capture/PageRecord.ts"
import { publicPartOf } from "../capture/Privacy.ts"
import { handleFor, viewerIdOf } from "../capture/Viewer.ts"
import { keepMsOf, SettingsStore } from "../platform/Settings.ts"
import type { StorageError } from "../platform/StorageError.ts"
import { HOUR_MINUTES, todayOf } from "../protocol/Counts.ts"
import type { Captured } from "../protocol/Messages.ts"
import type { Status } from "../protocol/Status.ts"
import { isWanted } from "./Batches.ts"
import { Tally } from "./Tally.ts"
import { Uploader } from "./Uploader.ts"

/** The tally keeps a week of minutes. */
const TALLY_DAYS = 7

// The X account signed in now: X's `twid` cookie holds its id (and nothing else tide reads). A browser without the
// cookies API (it may be missing in Orion) captures as signed out rather than not at all.
export const signedInViewer = Effect.suspend(() =>
  chrome.cookies?.get === undefined
    ? Effect.succeed(null)
    : Effect.tryPromise(() => chrome.cookies.get({ url: "https://x.com", name: "twid" })).pipe(
      Effect.map((cookie) => viewerIdOf(cookie?.value)),
      Effect.tapError((error) => Effect.logWarning("The browser didn't give X's account cookie", error)),
      Effect.orElseSucceed(() => null)
    )
)

export class Recorder extends Context.Service<Recorder, {
  /**
   * Takes what a tab captured: only what the settings keep and names no private page, stamped, kept, queued and
   * counted. `viewerHandle` is the handle the page showed, kept only when the page was opened as `pageViewerId` and
   * that is still the account signed in. When it fails nothing was kept or queued, and the records can be sent again.
   */
  readonly capture: (captured: Omit<Captured, "type">) => Effect.Effect<void, StorageError>
  /** Forgets kept records past the keep-local duration or the archive's size limit (never those captured offline) and old counts. */
  readonly sweep: Effect.Effect<void, StorageError>
  readonly status: Effect.Effect<Status, StorageError>
}>()("@envoyos/tide-extension/Recorder") {
  static readonly layer = Layer.effect(
    Recorder,
    Effect.gen(function*() {
      const archive = yield* Archive
      const tally = yield* Tally
      const uploader = yield* Uploader
      const settingsStore = yield* SettingsStore
      const version = chrome.runtime.getManifest().version
      // In memory: with a full disk there is nowhere else to note it.
      const captureFailure = yield* Ref.make<Status["captureFailure"]>(null)

      const capture = Effect.fn("Recorder.capture")(function*(
        { delayed, pageViewerId, records, viewerHandle }: Omit<Captured, "type">
      ) {
        const settings = yield* settingsStore.read
        const wanted = records.flatMap((record) => {
          const kept = isWanted(record, settings) ? publicPartOf(record) : undefined
          return kept === undefined ? [] : [kept]
        })
        if (wanted.length === 0) return

        const capturedAt = delayed?.capturedAt ?? (yield* Clock.currentTimeMillis)
        const viewerId = delayed === undefined ? yield* signedInViewer : delayed.viewerId
        const handle = handleFor(viewerHandle, pageViewerId, viewerId)
        const stamped = wanted.map((record) =>
          ({
            ...record,
            capturedAt,
            viewerId,
            ...(handle === undefined ? {} : { viewerHandle: handle }),
            extensionVersion: version,
            recordVersion: RECORD_VERSION
          }) as CaptureRecord
        )

        // One store decides whether the records were captured, so sending them again never keeps them twice. A second
        // copy and the counts can fail on their own.
        yield* settings.offline ? archive.add(stamped, true) : uploader.enqueue(stamped)
        if (!settings.offline && settings.keepLocal !== "off") {
          yield* archive.add(stamped, false).pipe(
            Effect.catch((error) => Effect.logWarning("A capture's copy on this computer wasn't kept", error))
          )
        }
        yield* tally.add(stamped, handle ?? null, offsetAt(capturedAt)).pipe(
          Effect.catch((error) => Effect.logWarning("A capture wasn't counted", error))
        )
      }, (effect) =>
        effect.pipe(
          Effect.tap(Ref.set(captureFailure, null)),
          Effect.tapError(({ reason }) => Ref.set(captureFailure, reason))
        ))

      const sweep = Effect.gen(function*() {
        const settings = yield* settingsStore.read
        const now = yield* Clock.currentTimeMillis
        yield* archive.prune({
          before: settings.keepLocal === "off" ? Number.POSITIVE_INFINITY : now - keepMsOf(settings.keepLocal),
          maxBytes: ARCHIVE_LIMIT_BYTES
        })
        yield* tally.prune(now - TALLY_DAYS * 86_400_000, dayOf(now, offsetAt(now)))
      }).pipe(Effect.withSpan("Recorder.sweep"))

      const status = Effect.gen(function*() {
        const settings = yield* settingsStore.read
        const now = yield* Clock.currentTimeMillis
        const dayStart = startOfDay(now, offsetAt(now))
        const minutes = yield* tally.since(Math.min(dayStart, now - HOUR_MINUTES * 60_000))
        const viewers = yield* tally.viewers
        return {
          ...(yield* uploader.status),
          paused: settings.paused,
          offline: settings.offline,
          keepLocal: settings.keepLocal,
          kept: yield* archive.totals,
          today: todayOf(minutes, viewers, { dayStart, now }),
          handles: [...viewers].map(([viewerId, { handle }]) => ({ viewerId, handle })),
          captureFailure: yield* Ref.get(captureFailure)
        } satisfies Status
      }).pipe(Effect.withSpan("Recorder.status"))

      return Recorder.of({ capture, sweep, status })
    })
  )
}
