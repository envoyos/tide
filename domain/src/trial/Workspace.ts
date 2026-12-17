import { Schema } from "effect"

const id = Schema.String.check(Schema.isUUID())
const timestamp = Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 0, maximum: 8640000000000000 }))
const revision = Schema.Number.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0))

/** A reminder in a fictional calendar. It never schedules a job.
 * @category schemas
 * @stability unstable
 * @since 0.0.1
 */
export const Draft = Schema.Struct({
  id,
  account: Schema.Literals(["harbor", "grove"]),
  text: Schema.String.check(
    Schema.isMaxLength(4000),
    Schema.makeFilter((value) => value.trim().length > 0 && !value.includes("\0") && !/[\ud800-\udfff]/u.test(value))
  ),
  scheduledAt: Schema.NullOr(timestamp)
})

/** One edit within the current trial.
 * @category schemas
 * @stability unstable
 * @since 0.0.1
 */
export const Change = Schema.Union([
  Schema.Struct({ action: Schema.Literal("save"), draft: Draft }),
  Schema.Struct({ action: Schema.Literal("remove"), id })
])

/** The only mutable data available to an invited tester.
 * @category schemas
 * @stability unstable
 * @since 0.0.1
 */
export const Workspace = Schema.Struct({
  id,
  expires: timestamp,
  writable: Schema.Boolean,
  revision,
  drafts: Schema.Array(Draft).check(Schema.isMaxLength(80))
})

/** Compare the browser's invitation and revision before accepting an edit.
 * @category schemas
 * @stability unstable
 * @since 0.0.1
 */
export const Write = Schema.Struct({ id, revision, change: Change })

/** Session-bound trial response. Never persist the CSRF token.
 * @category schemas
 * @stability unstable
 * @since 0.0.1
 */
export const TrialSession = Schema.Struct({
  workspace: Workspace,
  csrf: Schema.String,
  installation: id,
  actor: id,
  grantRevision: revision
})
