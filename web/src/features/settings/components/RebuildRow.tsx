/**
 * One rebuild or restore in the capture history.
 * @stability unstable
 * @since 0.0.1
 */
import type { Rebuild } from "@envoyos/tide-domain/capture/Rebuild"
import { useFormat } from "@envoyos/tide-ui/format-provider"
import { CircleCheckIcon, FlaskConicalIcon, LoaderCircleIcon, TriangleAlertIcon } from "@envoyos/tide-ui/icons"
import { SettingsRow } from "@envoyos/tide-ui/tide/settings/settings-section"
import * as DateTime from "effect/DateTime"

import { rebuildWords, reportWords, restoreWords } from "../model/captures.ts"

const DONE = <CircleCheckIcon className="text-valid-fg" />
const DRY = <FlaskConicalIcon />
const FAILED = <TriangleAlertIcon className="text-warning-fg" />
const RUNNING = <LoaderCircleIcon className="text-accent-700 dark:text-accent" />

/**
 * One run: a dry run, a real rebuild or a restore, how far it got, when, with which parser, and a dry run's findings or
 * why it stopped.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function RebuildRow({ rebuild }: { readonly rebuild: Rebuild }) {
  const format = useFormat()
  const started = format.dateTime(DateTime.toEpochMillis(rebuild.startedAt), { weekday: true })
  const restore = rebuild.kind === "restore"
  const progress = !restore ?
    rebuildWords(rebuild) :
    rebuild.restore !== null ?
    restoreWords(rebuild.restore) :
    rebuild.status === "running" ?
    "Reading the batches kept in storage." :
    "Nothing restored."
  const state = rebuild.status === "running" ? ", running" : rebuild.status === "failed" ? ", stopped" : ""

  return (
    <div className="not-last:shadow-[inset_0_-1px_0_var(--color-hairline)]">
      <SettingsRow
        icon={rebuild.status === "running"
          ? RUNNING
          : rebuild.status === "failed"
          ? FAILED
          : rebuild.dryRun
          ? DRY
          : DONE}
        title={restore ?
          `Restore from storage${state}` :
          `${rebuild.dryRun ? "Dry run" : "Rebuild"} with parser ${rebuild.parserVersion}${state}`}
        description={`${progress} Started ${started}.`}
        className="shadow-none!"
      />
      {rebuild.report === null && rebuild.error === null ?
        null :
        (
          <p className="mb-3.5 ms-12 rounded-[10px] bg-bg-2 px-3 py-2.5 text-[13px] leading-[18px] text-fg-muted dark:bg-bg-3">
            {rebuild.error ?? (rebuild.report === null ? null : reportWords(rebuild.report))}
          </p>
        )}
    </div>
  )
}
