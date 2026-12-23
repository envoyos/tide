/** How the sample statuses in `team.ts` read on a Badge, so every page labels and colors them the same way. */
import type { Member, Project } from "./team.ts"

interface StatusLook {
  readonly label: string
  readonly tone: "live" | "paused" | "neutral"
}

export const PRESENCE: Record<Member["status"], StatusLook> = {
  online: { label: "Online", tone: "live" },
  away: { label: "Away", tone: "paused" },
  offline: { label: "Offline", tone: "neutral" }
}

export const PROJECT_STATUS: Record<Project["status"], StatusLook> = {
  active: { label: "Active", tone: "live" },
  paused: { label: "Paused", tone: "paused" },
  archived: { label: "Archived", tone: "neutral" }
}
