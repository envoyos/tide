/**
 * The release and the running process use the same signed declarations.
 * @stability unstable
 * @since 0.0.1
 */
import { Manifest } from "@envoyos/sdk/Manifest"

import { extensionId, TideRelease } from "@envoyos/tide-domain/Contract"
import { NotificationKind } from "@envoyos/tide-domain/notifications/Notification"
import { Schema } from "effect"

import { topics } from "./modules/events/LiveEvents.ts"
import { mcp } from "./modules/mcp/Content.ts"
import { toolJobs, tools } from "./modules/mcp/Installed.ts"
import { telegram, telegramJob } from "./modules/telegram/Bot.ts"

import { schedules } from "./roles/Control.ts"
import { optional, storage, workerJobs } from "./roles/Intents.ts"

/** @internal */
export const application = Schema.decodeUnknownSync(Manifest)({
  format: 1,
  profile: "background",
  id: "tide",
  name: "Tide",
  version: TideRelease,
  icon: "/tide.svg",
  description: "Capture posts, plan drafts and review publishing activity.",
  surfaces: ["web", "api", "worker"],
  settings: [
    { key: "TIDE_TESTERS", kind: "boolean", label: "Accept trial invitations", required: false },
    { key: "TIDE_DRAFT_REVIEWS", kind: "boolean", label: "Allow draft reviews", required: false },
    { key: "TIDE_EXTENSION_ORIGIN", kind: "extension-origin", extensionId, label: "Extension origin", required: true },
    { key: "TIDE_AUDIT_IP_SALT", kind: "secret", label: "Audit address salt", required: true, generated: true },
    { key: "TIDE_LIMIT_ACCOUNTS_PER_USER", kind: "number", label: "Account limit", required: false },
    { key: "TIDE_TRUSTED_PROXY_HOPS", kind: "number", label: "Trusted proxy hops", required: false }
  ],
  resources: [{ name: "files", label: "Captures and media" }, { name: "draft", label: "Draft review" }],
  database: { minimum: 2, recommended: 4, listeners: 0, workflows: 0, requiresIssuer: true },
  access: { actions: ["trial.read", "trial.write"], tester: true },
  capabilities: {
    required: ["services.background", "jobs.run", ...storage, "trial.read", "trial.write"],
    optional: [
      ...optional,
      "mcp.tools",
      "mcp.skills",
      "mcp.resources",
      "mcp.prompts",
      "telemetry.emit",
      "sharing.documents",
      "events.publish"
    ]
  },
  intelligence: [
    { role: "drafting", title: "Drafting", modes: ["text", "structured", "vision"], streaming: true, tools: true },
    { role: "classification", title: "Classification", modes: ["structured"], streaming: false, tools: false }
  ],
  // Core live hints may name only declared topics. Tide publishes none to other apps.
  events: topics,
  notifications: [...NotificationKind.literals, "conversation"],
  telegram,
  provides: tools,
  mcp,
  jobs: [...toolJobs, telegramJob, ...workerJobs, ...schedules]
})
