import type { TestProject } from "vitest/node"
import { startPostgres } from "../test/utils/Postgres.ts"

// auto_explain logs each statement's executed plan as JSON lines that Plans.ts reads back, so the benchmark measures the
// SQL the services send without retyping it. It stays off (its default) while the seed loads; a setting given here
// would outrank the ALTER SYSTEM that turns it on.
export default async function setup(project: TestProject) {
  const { superuser, stop } = await startPostgres([
    "shared_preload_libraries=auto_explain",
    "auto_explain.log_analyze=on",
    "auto_explain.log_buffers=on",
    "auto_explain.log_timing=on",
    "auto_explain.log_nested_statements=on",
    "auto_explain.log_format=json",
    "logging_collector=on",
    "log_destination=jsonlog",
    "log_directory=log",
    "log_rotation_size=0",
    "log_rotation_age=0"
  ])
  // ALTER SYSTEM needs the superuser.
  project.provide("tideConnection", superuser)
  return stop
}
