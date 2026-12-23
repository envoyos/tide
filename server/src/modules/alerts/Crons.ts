import * as Duration from "effect/Duration"
import { measuredCron } from "../../platform/engine/Measured.ts"
import { Alerts } from "./Alerts.ts"
import { DriftAlerts } from "./DriftAlerts.ts"

/**
 * The morning brief, looked for every 15 minutes (it goes once the owner's clock passes their time).
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const BriefCron = measuredCron({
  name: "alerts.brief",
  cron: "*/15 * * * *",
  execute: (owner) => Alerts.use((alerts) => alerts.brief(owner)),
  skipIfOlderThan: Duration.minutes(10)
})

/**
 * Check every quarter hour so Sunday at 10:00 also works in zones offset by 15 or 30 minutes.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const ProposalsCron = measuredCron({
  name: "telegram.proposals",
  cron: "*/15 * * * *",
  execute: (owner) => Alerts.use((alerts) => alerts.proposals(owner)),
  skipIfOlderThan: Duration.minutes(10)
})

/**
 * Milestones, hourly.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const ResultsAlertsCron = measuredCron({
  name: "alerts.results",
  cron: "20 * * * *",
  execute: (owner) => Alerts.use((alerts) => alerts.milestones(owner)),
  skipIfOlderThan: Duration.minutes(30)
})

/**
 * The capture nudge, looked for every 30 minutes in the evening of the owner's day.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const CaptureNudgeCron = measuredCron({
  name: "alerts.captureNudge",
  cron: "10,40 * * * *",
  execute: (owner) => Alerts.use((alerts) => alerts.captureNudge(owner)),
  skipIfOlderThan: Duration.minutes(15)
})

/**
 * X's changes (an operation tide can't read, read again, or requests it doesn't know), every 15 minutes.
 *
 * @stability unstable
 * @category operations
 * @since 0.0.1
 */
export const XChangedCron = measuredCron({
  name: "alerts.xChanged",
  cron: "7,22,37,52 * * * *",
  execute: (owner) => DriftAlerts.use((drift) => drift.xChanged(owner)),
  skipIfOlderThan: Duration.minutes(10)
})
