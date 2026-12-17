import { InstalledSession } from "@envoyos/runtime/Installed"
import type { Draft, TrialSession, Write } from "@envoyos/tide-domain/trial/Workspace"
import { and, eq, lte } from "drizzle-orm"
import { Clock, Data, Effect } from "effect"
import { randomUUID } from "node:crypto"

import { Database } from "../../platform/db/Database.ts"
import { trialWorkspaces as trials } from "./tables.ts"

/** @internal */
export class TrialError extends Data.TaggedError("TrialError")<{ status: 403 | 409 | 422 }> {}

const examples = (): ReadonlyArray<typeof Draft.Type> => [
  {
    id: randomUUID(),
    account: "harbor",
    text: "The tide turns at dawn. Bring a warm layer for Saturday’s sail.",
    scheduledAt: null
  },
  {
    id: randomUUID(),
    account: "grove",
    text: "Our first peas are up. Which seed should we plant next?",
    scheduledAt: null
  }
]

/** @internal All identifiers come from the current installed session. */
export const workspace = Effect.fn("Trial.workspace")(function*(write?: typeof Write.Type) {
  const { actor, grant, installation, csrf, check } = yield* InstalledSession
  if (
    actor.kind !== "guest" || !grant?.tester || grant.workspace !== "test-" + grant.id ||
    !grant.actions.includes("trial.read") || grant.expires <= (yield* Clock.currentTimeMillis)
  ) return yield* new TrialError({ status: 403 })
  const writable = grant.actions.includes("trial.write")
  if (write && (!writable || write.id !== grant.id)) return yield* new TrialError({ status: 403 })
  const db = yield* Database
  const key = { installation, actor: actor.id, grant: grant.id }
  const scope = and(eq(trials.installation, installation), eq(trials.actor, actor.id), eq(trials.grant, grant.id))
  return yield* db.transaction((tx) => Effect.gen(function*() {
    if (!write) {
      yield* tx.insert(trials).values({ ...key, expires: grant.expires, revision: 0, drafts: examples() })
        .onConflictDoNothing()
    }
    const query = tx.select().from(trials).where(scope)
    const [row] = yield* (write ? query.for("update") : query)
    if (!row || (write && row.revision !== write.revision)) return yield* new TrialError({ status: 409 })
    const expires = Math.min(row.expires, grant.expires)
    let { revision, drafts } = row
    if (write) {
      const { change } = write
      if (change.action === "remove") {
        const kept = drafts.filter((item) => item.id !== change.id)
        if (kept.length === drafts.length) return yield* new TrialError({ status: 409 })
        drafts = kept
      } else {
        const { draft } = change
        const found = drafts.find((item) => item.id === draft.id)
        if (found && found.account !== draft.account) return yield* new TrialError({ status: 409 })
        if (!found && drafts.length >= 80) return yield* new TrialError({ status: 422 })
        drafts = found ? drafts.map((item) => item.id === draft.id ? draft : item) : [...drafts, draft]
      }
      // A queued edit may have waited behind another tab while the invitation was revoked.
      if ((yield* check("trial.write", "trial")).decision !== "allow") return yield* new TrialError({ status: 403 })
      revision++
      yield* tx.update(trials).set({ revision, drafts, expires }).where(scope)
    }
    if (expires <= (yield* Clock.currentTimeMillis)) return yield* new TrialError({ status: 403 })
    return {
      installation,
      actor: actor.id,
      csrf,
      grantRevision: grant.revision,
      workspace: { id: grant.id, expires, writable, revision, drafts }
    } satisfies typeof TrialSession.Type
  }))
})

/** @internal Expiration is enforced on access even between sweeps. */
export const expireTrials = Effect.gen(function*() {
  yield* (yield* Database).delete(trials).where(lte(trials.expires, yield* Clock.currentTimeMillis))
})
