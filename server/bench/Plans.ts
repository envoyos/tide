// The plans PostgreSQL executed for a service call, read back from auto_explain's JSON log (see Postgres.ts).
import { Effect } from "effect"
import { SqlClient } from "effect/sql"

/** A plan node as auto_explain's JSON format writes it: only the fields read here. */
interface PlanNode {
  readonly "Node Type": string
  readonly "Relation Name"?: string
  readonly "Index Name"?: string
  readonly "Actual Rows"?: number
  readonly "Actual Loops"?: number
  readonly "Rows Removed by Filter"?: number
  readonly "Shared Hit Blocks"?: number
  readonly "Shared Read Blocks"?: number
  readonly Plans?: ReadonlyArray<PlanNode>
}

/** One statement a service call sent, and how PostgreSQL ran it. */
export interface Statement {
  readonly operation: string
  readonly text: string
  readonly ms: number
  /** Shared buffers hit and read, for the whole statement. */
  readonly hit: number
  readonly read: number
  readonly rows: number
  /** Each index the plan read. */
  readonly indexes: ReadonlyArray<string>
  /** Each table the plan read whole, and how many rows that read. */
  readonly seqScans: ReadonlyArray<SeqScan>
}

/** A table a plan read whole, and the rows it read (kept and filtered out, over every loop). */
export interface SeqScan {
  readonly table: string
  readonly rows: number
}

/** A sequential scan reading fewer rows than this is a small table's, as cheap as an index: flagged lower case. */
export const LARGE_SCAN = 1000

const MARK = "tide-bench-mark:"

const nodesOf = (node: PlanNode): ReadonlyArray<PlanNode> => [node, ...(node.Plans ?? []).flatMap(nodesOf)]

const statementOf = (operation: string, ms: number, text: string, plan: PlanNode): Statement => {
  const nodes = nodesOf(plan)
  return {
    operation,
    text: text.replace(/\s+/g, " ").trim(),
    ms,
    hit: plan["Shared Hit Blocks"] ?? 0,
    read: plan["Shared Read Blocks"] ?? 0,
    rows: plan["Actual Rows"] ?? 0,
    indexes: [...new Set(nodes.flatMap((node) => node["Index Name"] === undefined ? [] : [node["Index Name"]]))],
    seqScans: mergeScans(nodes.flatMap((node) =>
      node["Node Type"] === "Seq Scan"
        ? [{
          table: node["Relation Name"] ?? "?",
          rows: Math.round(
            ((node["Actual Rows"] ?? 0) + (node["Rows Removed by Filter"] ?? 0)) * (node["Actual Loops"] ?? 1)
          )
        }]
        : []
    ))
  }
}

const mergeScans = (scans: ReadonlyArray<SeqScan>): ReadonlyArray<SeqScan> => {
  const rows = new Map<string, number>()
  for (const scan of scans) rows.set(scan.table, Math.max(rows.get(scan.table) ?? 0, scan.rows))
  return [...rows].map(([table, read]) => ({ table, rows: read })).sort((a, b) => b.rows - a.rows)
}

const scansOf = (scans: ReadonlyArray<SeqScan>) => scans.map((scan) => `Seq Scan on ${scan.table} (${scan.rows})`)

const flagOf = (scans: ReadonlyArray<SeqScan>) =>
  scans.some((scan) => scan.rows >= LARGE_SCAN) ? "SEQ  " : scans.length > 0 ? "seq  " : "     "

// An auto_explain message: `duration: 1.234 ms  plan:` and the plan as JSON.
const PLAN = /^duration: ([\d.]+) ms\s+plan:\s*([\s\S]*)$/

/**
 * Turns plan logging on and returns `measure`, which runs a service call twice (the first warms the caches) and
 * returns the statements of the second, as PostgreSQL executed them. Calls must not overlap.
 */
export const planLog = Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  let offset = 0
  let marks = 0

  // Logs only what follows the mark; the text is a literal, so the logged query text carries it.
  const mark = Effect.suspend(() => {
    const id = `${MARK}${++marks}`
    return Effect.as(sql.unsafe(`SELECT '${id}'`), id)
  })

  // The log's entries from `offset`, up to the last whole line.
  const entries = Effect.gen(function*() {
    const [row] = yield* sql<{ readonly chunk: string }>`
      SELECT pg_read_file(pg_current_logfile('jsonlog'), ${offset}, 1000000000) AS chunk`
    const chunk = row?.chunk ?? ""
    const whole = chunk.slice(0, chunk.lastIndexOf("\n") + 1)
    offset += Buffer.byteLength(whole)
    return whole.split("\n").filter((line) => line !== "").map((line) =>
      JSON.parse(line) as { readonly message?: string }
    )
  })

  // The logging collector writes behind the backends, so wait until the closing mark is in the log.
  const until = (id: string, attempts = 200) =>
    Effect.gen(function*() {
      const seen: Array<{ readonly ms: number; readonly text: string; readonly plan: PlanNode }> = []
      for (let attempt = 0; attempt < attempts; attempt++) {
        for (const entry of yield* entries) {
          const match = PLAN.exec(entry.message ?? "")
          if (match === null) continue
          const explained = JSON.parse(match[2]!) as { readonly "Query Text": string; readonly Plan: PlanNode }
          if (explained["Query Text"].includes(`'${id}'`)) return seen
          seen.push({ ms: Number(match[1]), text: explained["Query Text"], plan: explained.Plan })
        }
        yield* Effect.sleep("50 millis")
      }
      return undefined
    })

  const logged = (id: string) =>
    Effect.flatMap(
      until(id),
      (seen) => seen === undefined ? Effect.die(`The plan log never showed ${id}`) : Effect.succeed(seen)
    )

  yield* sql`ALTER SYSTEM SET auto_explain.log_min_duration = 0`
  yield* sql`SELECT pg_reload_conf()`
  // Each backend applies the reload before its next statement, and the reload itself lands a moment later: mark
  // until a mark is logged.
  let ready = false
  for (let attempt = 0; attempt < 50 && !ready; attempt++) ready = (yield* until(yield* mark, 4)) !== undefined
  if (!ready) return yield* Effect.die("auto_explain never logged a plan")

  return <A, E, R>(operation: string, call: Effect.Effect<A, E, R>) =>
    Effect.gen(function*() {
      yield* call
      yield* logged(yield* mark)
      yield* call
      return (yield* logged(yield* mark))
        .filter((entry) => !entry.text.includes(MARK) && !entry.text.includes("pg_read_file"))
        .map((entry) => statementOf(operation, entry.ms, entry.text, entry.plan))
    })
})

const pad = (value: string, width: number) =>
  value.length > width ? value.slice(0, width - 1) + "…" : value.padEnd(width)

/** The statements as a table, the slowest first: what each read, its time and its shared buffers. */
export const statementTable = (statements: ReadonlyArray<Statement>) => {
  const rows = [...statements].sort((a, b) => b.ms - a.ms).map((statement) =>
    [
      pad(statement.operation, 34),
      flagOf(statement.seqScans),
      statement.ms.toFixed(2).padStart(9),
      String(statement.hit + statement.read).padStart(8),
      String(statement.rows).padStart(6),
      pad(
        [...scansOf(statement.seqScans), ...statement.indexes].join(", ") || "-",
        90
      ),
      pad(statement.text, 120)
    ].join("  ")
  )
  const header = [
    pad("operation", 34),
    "flag ",
    "ms".padStart(9),
    "buffers".padStart(8),
    "rows".padStart(6),
    pad("scans", 90),
    "query"
  ].join("  ")
  return [header, ...rows].join("\n")
}

/** Each operation's statements, time and sequential scans, the slowest first. */
export const operationTable = (statements: ReadonlyArray<Statement>) => {
  const byOperation = new Map<string, Array<Statement>>()
  for (const statement of statements) {
    const list = byOperation.get(statement.operation)
    if (list === undefined) byOperation.set(statement.operation, [statement])
    else list.push(statement)
  }
  const rows = [...byOperation].map(([operation, list]) => ({
    operation,
    count: list.length,
    ms: list.reduce((total, statement) => total + statement.ms, 0),
    buffers: list.reduce((total, statement) => total + statement.hit + statement.read, 0),
    seq: mergeScans(list.flatMap((statement) => statement.seqScans))
  })).sort((a, b) => b.ms - a.ms)
  return [
    [
      pad("operation", 34),
      "flag ",
      "statements",
      "total ms".padStart(9),
      "buffers".padStart(8),
      "sequential scans (rows read)"
    ].join("  "),
    ...rows.map((row) =>
      [
        pad(row.operation, 34),
        flagOf(row.seq),
        String(row.count).padStart(10),
        row.ms.toFixed(2).padStart(9),
        String(row.buffers).padStart(8),
        row.seq.map((scan) => `${scan.table} (${scan.rows})`).join(", ") || "-"
      ].join("  ")
    )
  ].join("\n")
}
