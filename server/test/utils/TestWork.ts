// Background work on the runtime's own path. The outbox dispatcher delivers committed intents through the runtime's
// sender, and the runtime's worker runs each leased run through Tide's job dispatch. Only Core is faked, in process.
import type { InstalledSession } from "@envoyos/runtime/Installed"
import { dispatch as deliverDue } from "@envoyos/runtime/Outbox"
import { run as work, sender } from "@envoyos/runtime/Worker"
import { PrincipalId } from "@envoyos/sdk/Identifiers"
import { type Assignment, Command } from "@envoyos/sdk/Jobs"
import { type Cause, Clock, ConfigProvider, Deferred, Effect, Fiber, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { SqlClient } from "effect/sql"
import { randomUUID } from "node:crypto"

import { application } from "../../src/Application.ts"
import { Idempotency } from "../../src/platform/http/Idempotency.ts"
import { dispatch } from "../../src/roles/Dispatch.ts"
import { reference } from "../../src/roles/Intents.ts"
import { CoreFiles } from "./TestStores.ts"

type Invoke = InstalledSession["Service"]["invoke"]

interface Run {
  readonly id: string
  readonly installation: string
  readonly owner: string
  readonly revision: number
  readonly job: string
  readonly version: number
  readonly input: Schema.Json
}

const ISSUER = "https://api.tide.test"

// Core keeps the runs it took between drains: a drain of one job delivers every due intent of the installation, and a
// later drain of another job runs what it left. Each key is taken once, as Core does.
const taken = new Map<string, string>()
const pending: Array<Run> = []
let down = false

const unexpected: Invoke = () => Effect.die("Unexpected provider request")

const settings = Effect.fnUntraced(function*(installation: string) {
  const installed = ConfigProvider.fromUnknown({
    ENVOYOS_ISSUER: ISSUER,
    ENVOYOS_INSTALLATION: installation,
    ENVOYOS_CREDENTIAL: "x".repeat(40),
    ENVOYOS_ORIGIN: "https://tide.os.localhost"
  })
  return ConfigProvider.orElse(installed, yield* ConfigProvider.ConfigProvider)
})

// Core's installed endpoint, which refuses a command off the wire contract. Every other host goes to the network the
// test already has.
const issuer = Effect.fnUntraced(function*(
  answer: (operation: typeof Command.Type["operation"]) => Effect.Effect<Response>
) {
  const network = yield* HttpClient.HttpClient
  return HttpClient.make((request) => {
    if (!request.url.startsWith(ISSUER)) return network.execute(request)
    const body = JSON.parse(new TextDecoder().decode((request.body as { readonly body: Uint8Array }).body))
    return Schema.decodeUnknownEffect(Command)(body).pipe(
      Effect.orDie,
      Effect.flatMap(({ operation }) => answer(operation)),
      Effect.map((response) => HttpClientResponse.fromWeb(request, response))
    )
  })
})

const deliver = Effect.fnUntraced(function*(installation: string) {
  const client = yield* issuer((operation) => {
    if (operation._tag !== "Deliver") return Effect.die(new Error("Unexpected " + operation._tag))
    if (down) return Effect.succeed(new Response(null, { status: 503 }))
    const { job, version, key, input } = operation.request
    const known = installation + "/" + operation.owner + "/" + job + "/" + key
    let id = taken.get(known)
    if (!id) {
      id = randomUUID()
      taken.set(known, id)
      pending.push({ id, installation, owner: operation.owner, revision: operation.revision, job, version, input })
    }
    return Effect.succeed(Response.json(id))
  })

  const outbox = yield* sender(application).pipe(
    Effect.provideService(HttpClient.HttpClient, client),
    Effect.provideService(ConfigProvider.ConfigProvider, yield* settings(installation))
  )
  while ((yield* deliverDue(installation, outbox.deliver)) > 0) continue
})

// Lease `runs` one at a time to one worker slot, as Core does for a job with concurrency 1, and stop the worker once
// each has settled. A failed run fails the drain with the job's own cause.
const perform = Effect.fnUntraced(function*(installation: string, runs: ReadonlyArray<Run>, invoke: Invoke) {
  const queue = [...runs]
  const core = yield* CoreFiles
  // One worker slot, so the run last claimed is the one asking.
  let current: Run | undefined
  const settled = yield* Deferred.make<void>()
  let left = runs.length
  let failure: Cause.Cause<unknown> | undefined
  const client = yield* issuer((operation) =>
    Effect.gen(function*() {
      switch (operation._tag) {
        case "Claim": {
          const next = queue.shift()
          if (!next) return yield* Effect.never
          current = next
          const { timeout } = application.jobs!.find(({ name }) => name === next.job)!
          const lease = {
            installation,
            installationRevision: next.revision,
            restoreGeneration: 1,
            owner: next.owner,
            id: next.id,
            generation: 1,
            job: next.job,
            version: next.version,
            input: next.input,
            deadline: (yield* Clock.currentTimeMillis) + timeout,
            traceId: null,
            parentSpanId: null
          }
          return Response.json({ generation: 1, assignments: [lease] })
        }
        case "Service": {
          // A job reaches Core's storage through its own lease, as in production.
          const target = operation.resource === "files" && current ?
            core.session(PrincipalId.make(current.owner)).invoke :
            invoke
          return Response.json({
            value: yield* Effect.orDie(target(operation.capability, operation.resource, operation.payload))
          })
        }
        case "Complete":
        case "Fail":
          if (--left === 0) yield* Deferred.succeed(settled, undefined)
      }
      return Response.json({})
    })
  )

  const handle = (assignment: typeof Assignment.Type) =>
    dispatch(assignment).pipe(Effect.tapCause((cause) => Effect.sync(() => (failure ??= cause))))
  const worker = yield* work(application, Object.fromEntries(application.jobs!.map(({ name }) => [name, handle])), 1)
    .pipe(
      // The server provides it beside the features, for tool jobs.
      Effect.provide(Idempotency.layer),
      Effect.provideService(HttpClient.HttpClient, client),
      Effect.provideService(ConfigProvider.ConfigProvider, yield* settings(installation)),
      Effect.forkChild
    )

  // Joining surfaces a worker that stopped instead of leaving the drain waiting.
  yield* Effect.raceFirst(Deferred.await(settled), Effect.orDie(Fiber.join(worker)))
  yield* Fiber.interrupt(worker)
  if (failure) return yield* Effect.failCause(failure)
})

/**
 * Deliver every due intent of `user`'s installations to Core, then run up to `limit` of `user`'s `job` runs, again
 * while those runs commit more. Returns how many ran.
 */
export const drain = Effect.fnUntraced(
  function*(user: string, job: string, invoke: Invoke = unexpected, limit = Infinity) {
    const sql = yield* SqlClient.SqlClient
    const owner = reference(user)
    let count = 0
    while (count < limit) {
      const installations = yield* sql<{ installation: string }>`
        SELECT DISTINCT installation FROM job_outbox WHERE owner_id=${owner} AND due IS NOT NULL`
      for (const { installation } of installations) yield* deliver(installation)

      const runs = pending.filter((run) => run.owner === owner && run.job === job).slice(0, limit - count)
      if (!runs.length) return count
      for (const run of runs) pending.splice(pending.indexOf(run), 1)
      for (const installation of new Set(runs.map((run) => run.installation))) {
        yield* perform(installation, runs.filter((run) => run.installation === installation), invoke)
      }
      count += runs.length
    }
    return count
  }
)

/** Run one Core-started assignment, such as a timer's, for `owner` on the worker. */
export const assignment = (
  owner: string,
  job: string,
  input: Schema.Json,
  installation: string,
  invoke: Invoke = unexpected
) => perform(installation, [{ id: randomUUID(), installation, owner, revision: 1, job, version: 1, input }], invoke)

/** End `user`'s taken `job` runs without running them, as a run Core lost does. Returns how many ended. */
export const lose = (user: string, job: string) =>
  Effect.sync(() => {
    const owner = reference(user)
    const lost = pending.filter((run) => run.owner === owner && run.job === job)
    for (const run of lost) pending.splice(pending.indexOf(run), 1)
    return lost.length
  })

/** Set `outage` to answer every delivery as Core does in an outage; set it back before the test ends. */
export const coreDown = (outage: boolean) =>
  Effect.sync(() => {
    down = outage
  })
