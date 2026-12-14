/**
 * Keep the Tide release descriptor and private workspace versions together.
 * @internal
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Effect, FileSystem, Schema } from "effect"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { relative } from "node:path"
import { argv, cwd } from "node:process"

Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const write = argv.includes("--write")
  const decode = Schema.decodeEffect(Schema.fromJsonString(Schema.Struct({
    version: Schema.String,
    private: Schema.Literal(true)
  })))
  const manifest = (file: string) => fs.readFileString(file).pipe(Effect.flatMap(decode))
  const { version } = yield* manifest("domain/package.json")
  const { version: previous } = yield* manifest("package.json")
  const notes = new Set<string>()
  const released = write || (yield* fs.exists("domain/CHANGELOG.md"))

  if (!write && previous !== version) return yield* Effect.fail("Tide workspace version mismatch")
  if (yield* fs.exists(".changeset/pre")) {
    const history = new Set(yield* fs.readDirectory(".changeset/pre"))
    const duplicate = (yield* fs.readDirectory(".changeset")).find((name) => history.has(name))
    if (duplicate) return yield* Effect.fail("Rename changeset already in prerelease history: " + duplicate)
  }

  const listing = yield* spawner.string(ChildProcess.make("pnpm", ["-r", "list", "--parseable", "--depth", "-1"]))
  for (const path of listing.trim().split(/\r?\n/).map((dir) => relative(cwd(), dir)).sort()) {
    if (!path) continue
    if ((yield* manifest(path + "/package.json")).version !== version) {
      return yield* Effect.fail("Tide version mismatch in " + path)
    }
    if (!released) continue
    const changelog = yield* fs.readFileString(path + "/CHANGELOG.md")
    const [heading, body] = changelog.split(/^## /m)[1]?.split(/\n([\s\S]*)/) ?? []
    if (heading !== version) return yield* Effect.fail("Missing current changelog in " + path)

    // Shared changesets appear once per package alongside dependency updates.
    for (const entry of body.split(/^(?=- |### )/m)) {
      if (!entry.startsWith("- ") || entry.startsWith("- Updated dependencies") || entry.startsWith("- @envoyos/")) {
        continue
      }
      notes.add(entry.trimEnd())
    }
  }

  const contract = "domain/src/Contract.ts"
  const source = yield* fs.readFileString(contract)
  const declaration = "export const TideRelease = \"" + previous + "\""
  if (!source.split("\n").includes(declaration)) return yield* Effect.fail("Stale TideRelease")
  if (!released) return
  if (!notes.size) return yield* Effect.fail("Missing release notes")

  const record = JSON.stringify({ version, notes: [...notes].join("\n") }, null, 2) + "\n"
  if (write) {
    const root = yield* Schema.decodeEffect(Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)))(
      yield* fs.readFileString("package.json")
    )
    yield* fs.writeFileString("package.json", JSON.stringify({ ...root, version }, null, 2) + "\n")
    yield* fs.writeFileString(contract, source.replace(declaration, "export const TideRelease = \"" + version + "\""))
    yield* fs.writeFileString("tide-release.json", record)
  }
  if ((yield* fs.readFileString("tide-release.json")) !== record) {
    return yield* Effect.fail("Stale Tide release metadata")
  }
}).pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
