/**
 * The release and the running process use the same signed declarations.
 * @stability unstable
 * @since 0.0.1
 */
import { Manifest } from "@envoyos/sdk/Application"
import { make } from "@envoyos/sdk/Jobs"
import { TideRelease } from "@envoyos/tide-domain/Contract"
import { NotificationKind } from "@envoyos/tide-domain/notifications/Notification"
import { Schema } from "effect"

import { toolJobs, tools } from "./modules/mcp/Installed.ts"
import { telegram, telegramJob } from "./modules/telegram/Bot.ts"

const storage = [
  "storage.objects.read",
  "storage.objects.write",
  "storage.objects.reserve",
  "storage.objects.publish",
  "storage.objects.delete"
]
const optional = ["notifications.send", "telegram.commands", "intelligence.use"]

/** @internal */
export const maintenance = make({
  name: "maintenance.tick",
  version: 1,
  timeout: 600000,
  attempts: 1,
  concurrency: 1,
  intervalMinutes: 1,
  input: Schema.Struct({ scheduled: Schema.optionalKey(Schema.Boolean) }),
  output: Schema.Boolean,
  capabilities: storage,
  optionalCapabilities: optional
})

/** @internal */
const declaration = Schema.decodeUnknownSync(Manifest)({
  format: 1,
  id: "tide",
  name: "Tide",
  version: TideRelease,
  icon: "/tide.svg",
  description: "Capture posts, plan drafts and review publishing activity.",
  surfaces: ["web", "api", "worker"],
  resources: [{ name: "files", label: "Captures and media" }],
  capabilities: {
    required: ["services.background", "jobs.run", ...storage],
    optional: [...optional, "mcp.tools", "telemetry.emit"]
  },
  intelligence: [
    { role: "drafting", title: "Drafting", modes: ["text", "structured", "vision"], streaming: true, tools: true },
    { role: "classification", title: "Classification", modes: ["structured"], streaming: false, tools: false }
  ],
  notifications: [...NotificationKind.literals, "conversation"],
  telegram,
  tools,
  jobs: [...toolJobs, telegramJob, maintenance]
})

/** @internal */
export const application = {
  ...declaration,
  database: { minimum: 5, recommended: 8, listeners: 1, workflows: 1, requiresIssuer: true }
}
