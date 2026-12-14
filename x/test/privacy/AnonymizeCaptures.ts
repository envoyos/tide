/**
 * Turns captured X responses into fixtures: `node x/test/privacy/AnonymizeCaptures.ts <file>...` replaces every
 * personal value in the files, in place, with synthetic ones that no other fixture uses, then checks that none is left.
 * Run it on new captures only: an anonymized fixture would get new stand-ins.
 * @internal
 */
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Effect, FileSystem } from "effect"
import * as Path from "node:path"
import { argv } from "node:process"
import { anonymize, takenBy } from "./Anonymizer.ts"
import { parseFixture, printFixture } from "./Policy.ts"
import { violationsOf } from "./Violations.ts"

const FIXTURES = Path.join(import.meta.dirname, "../fixtures")

Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const files = argv.slice(2).map((file) => Path.resolve(file))
  if (files.length === 0) return yield* Effect.fail("Usage: node x/test/privacy/AnonymizeCaptures.ts <capture.json>...")

  const read = (file: string) =>
    fs.readFileString(file).pipe(
      Effect.flatMap((text) => Effect.try({ try: () => parseFixture(text), catch: () => `${file} isn't JSON` }))
    )
  // REST operations' folders are named like files: `1.1_friendships_create.json/`.
  const others = yield* Effect.forEach(
    (yield* fs.readDirectory(FIXTURES, { recursive: true })).map((file) => Path.join(FIXTURES, file)),
    (file) => fs.stat(file).pipe(Effect.map(({ type }) => type === "File" && file.endsWith(".json") ? [file] : []))
  )
  const taken = takenBy(yield* Effect.forEach(others.flat().filter((file) => !files.includes(file)), read))
  const anonymized = anonymize(yield* Effect.forEach(files, read), taken)

  yield* Effect.forEach(files, (file, index) => fs.writeFileString(file, printFixture(anonymized[index])))
  const left = anonymized.flatMap((fixture, index) =>
    violationsOf(fixture).map((violation) => `${files[index]}: ${violation.path} (${violation.kind})`)
  )
  if (left.length > 0) return yield* Effect.fail(`Values that aren't synthetic yet:\n${left.join("\n")}`)
  yield* Effect.log(`Anonymized ${files.length} capture(s). Run pnpm exec dprint fmt on them.`)
}).pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain)
