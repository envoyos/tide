/**
 * The release and the running process use the same signed declarations.
 * @stability unstable
 * @since 0.0.1
 */
import { Manifest } from "@envoyos/sdk/Application"

import { TideRelease } from "@envoyos/tide-domain/Contract"
import { NotificationKind } from "@envoyos/tide-domain/notifications/Notification"
import { Schema } from "effect"

import { toolJobs, tools } from "./modules/mcp/Installed.ts"
import { telegram, telegramJob } from "./modules/telegram/Bot.ts"

import { schedules } from "./roles/Control.ts"
import { optional, storage, workerJobs } from "./roles/Intents.ts"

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
  jobs: [...toolJobs, telegramJob, ...workerJobs, ...schedules]
})

/** @internal */
export const application = {
  ...declaration,
  database: { minimum: 2, recommended: 4, listeners: 0, workflows: 0, requiresIssuer: true }
}
