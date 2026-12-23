import { InstalledSession } from "@envoyos/runtime/Installed"
import { InstallationId, PrincipalId } from "@envoyos/sdk/Identifiers"
import { Effect, type Schema } from "effect"
import { SqlClient } from "effect/sql"
import { reference } from "../../src/roles/Intents.ts"
import { work } from "../../src/roles/Workers.ts"

// Consume only this fixture owner's committed intents. The database is shared by parallel suites.
export const drain = Effect.fnUntraced(
  function*(
    user: string,
    job: string,
    invoke: InstalledSession["Service"]["invoke"] = () => Effect.die("Unexpected provider request"),
    limit = Infinity
  ) {
    const sql = yield* SqlClient.SqlClient
    const owner = reference(user)
    let count = 0
    while (true) {
      const rows = yield* sql<
        { installation: string; input: Schema.Json }
      >`UPDATE job_outbox SET run_id=gen_random_uuid(),due=NULL WHERE id IN (
          SELECT id FROM job_outbox WHERE owner_id=${owner} AND job=${job} AND due IS NOT NULL AND run_id IS NULL
          ORDER BY due,id LIMIT ${Math.min(100, limit - count)}
        ) RETURNING installation,request->'input' AS input`
      if (!rows.length) return count
      for (const row of rows) {
        yield* assignment(owner, job, row.input, row.installation, invoke)
        if (++count >= limit) return count
      }
    }
  }
)

export const assignment = (
  owner: string,
  job: string,
  input: Schema.Json,
  installation: string,
  invoke: InstalledSession["Service"]["invoke"] = () => Effect.die("Unexpected provider request")
) =>
  work(owner, job, input).pipe(Effect.provideService(InstalledSession, {
    installation: InstallationId.make(installation),
    actor: { kind: "owner", id: PrincipalId.make(owner), fresh: false },
    revision: 1,
    csrf: "",
    name: "Tide",
    check: () => Effect.die("Unexpected check"),
    invoke
  }))
