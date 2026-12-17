import { Workspace } from "@envoyos/tide-domain/trial/Workspace"
import { bigint, index, integer, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core"
import { jsonbSchema } from "../../platform/db/columns.ts"

/** @internal No foreign key to users or accounts. Testers never get production identities. */
export const trialWorkspaces = pgTable("trial_workspaces", {
  installation: uuid("installation").notNull(),
  actor: uuid("actor").notNull(),
  grant: uuid("grant").notNull(),
  expires: bigint("expires", { mode: "number" }).notNull(),
  revision: integer("revision").notNull(),
  drafts: jsonbSchema(Workspace.fields.drafts)("drafts").notNull()
}, (table) => [
  primaryKey({ columns: [table.installation, table.actor, table.grant] }),
  index("trial_workspaces_expiry").on(table.expires)
])
