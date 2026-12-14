import { NodeRuntime } from "@effect/platform-node"
import { migrations } from "@envoyos/tide-server/Migrate"

NodeRuntime.runMain(migrations)
