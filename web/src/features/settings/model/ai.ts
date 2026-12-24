// Settings → AI in words: the budget, each job grouped by when it stops, and spend by day and by role.
import type { ModelsStatus, SpendRow } from "@envoyos/tide-domain/api/ModelsApi"
import { JOBS, type JobTier, type ModelJob, type SpendCheck } from "@envoyos/tide-domain/models/Jobs"
import { numbers } from "@envoyos/tide-ui/format"

const MICROS = 1_000_000
const DAY_MS = 86_400_000

// Dollars and cents, as "$1,234.50".
const usd = (dollars: number) => "$" + numbers.number(dollars, { fractionDigits: 2, minimumFractionDigits: 2 })

/**
 * Micro-dollars as people read money: whole cents under a dollar ("42¢"), "under 1¢" for a sliver, dollars and cents
 * above ("$1.23"); nothing spent is "$0".
 */
export const dollars = (micros: number): string => {
  if (micros <= 0) return "$0"
  if (micros < 10_000) return "under 1¢"
  if (micros < MICROS) return `${Math.round(micros / 10_000)}¢`
  return usd(micros / MICROS)
}

/** A cap as typed in dollars: "$8", "$150", "$0.50". */
export const capDollars = (micros: number): string =>
  micros % MICROS === 0 ? `$${micros / MICROS}` : usd(micros / MICROS)

const spendPeriod = ({ spentMicros, capMicros }: ModelsStatus["day"]) =>
  dollars(spentMicros) + (capMicros === null ? "" : " of " + capDollars(capMicros))

/** Application-wide caps only. The gateway also checks more specific policies. */
export const spendWords = (status: Pick<ModelsStatus, "day" | "month">): string =>
  `${spendPeriod(status.day)} today, ${spendPeriod(status.month)} this month.`

/** A job's state in words: on, off, or paused until a cap resets. */
export const checkWords = (check: SpendCheck): string => {
  switch (check._tag) {
    case "Ok":
      return "On"
    case "Off":
      return "Off"
    case "Deferred":
    case "Stopped":
      return check.until === "tomorrow" ? "Paused until midnight UTC" : "Paused until next month"
  }
}

/** One job as Settings lists it. */
export interface JobRow {
  readonly job: ModelJob
  readonly label: string
  readonly description: string
  /** The owner's switch. */
  readonly on: boolean
  readonly words: string
}

export interface JobGroup {
  readonly tier: JobTier
  readonly title: string
  readonly jobs: ReadonlyArray<JobRow>
}

/** The tiers in the order Settings shows them, owner-facing first. */
export const TIERS: ReadonlyArray<{ readonly tier: JobTier; readonly title: string }> = [
  { tier: 3, title: "For you" },
  { tier: 2, title: "Between cycles" },
  { tier: 1, title: "In the background" }
]

/** Every job the status lists, grouped by tier ("For you", "Between cycles", "In the background"), in that order. */
export const jobGroups = (status: Pick<ModelsStatus, "jobs">): ReadonlyArray<JobGroup> =>
  TIERS.map(({ tier, title }) => ({
    tier,
    title,
    jobs: status.jobs.flatMap(({ job, on, check }) => {
      const info = JOBS[job]
      if (info.tier !== tier) return []
      return [{ job, label: info.label, description: info.description, on, words: checkWords(check) }]
    })
  })).filter((group) => group.jobs.length > 0)

/** Settled cost by role, including calls from other gateway clients. */
export const spendByDay = (rows: ReadonlyArray<SpendRow>, days: number, now: number) =>
  Array.from({ length: days }, (_, index) => {
    const day = new Date(now - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10)
    const parts = { 1: 0, 2: 0, 3: 0 }

    for (const row of rows) {
      if (row.day !== day) continue
      parts[row.role === "drafting" ? 1 : row.role === "classification" ? 2 : 3] += row.costMicros
    }

    return { day, parts }
  })

/** Most expensive roles first. */
export const spendByRole = (rows: ReadonlyArray<SpendRow>) => {
  const totals = new Map<string, { calls: number; costMicros: number }>()

  for (const row of rows) {
    const total = totals.get(row.role) ?? { calls: 0, costMicros: 0 }
    totals.set(row.role, { calls: total.calls + row.calls, costMicros: total.costMicros + row.costMicros })
  }

  return [...totals].map(([role, total]) => ({ role, ...total })).toSorted((a, b) => b.costMicros - a.costMicros)
}

/** Describe the server's decision without duplicating its budget or role checks. */
export function askRestriction(
  status: Pick<ModelsStatus, "drafting" | "classification" | "on" | "paused" | "day" | "month" | "jobs">
) {
  if (status.paused) return { message: "AI is paused in Console.", action: "Manage budgets", target: "budgets" }

  if (!status.drafting) {
    return status.classification ?
      {
        message: "Ask needs a drafting profile. Classification can run independently.",
        action: "Assign drafting",
        target: "roles"
      } :
      {
        message: "Ask needs a provider and a drafting profile. You can still write and edit drafts.",
        action: "Set up AI",
        target: "settings"
      }
  }

  const ask = status.jobs.find(({ job }) => job === "ask")
  if (!status.on || !ask?.on || ask.check._tag === "Off") {
    return { message: "Ask is switched off for your account.", action: "AI settings", target: "settings" }
  }

  if (ask.check._tag === "Ok") return null

  const monthly = ask.check.until === "nextMonth"
  const limit = monthly ? status.month.capMicros : status.day.capMicros
  const period = monthly ? "monthly" : "daily"
  const reset = monthly ? "the first day of next month at 00:00 UTC" : "tomorrow at 00:00 UTC"

  return {
    message: `You've reached the ${period} AI limit${
      limit === null ? "" : " of " + capDollars(limit)
    }. It resets ${reset}.`,
    action: "Manage budgets",
    target: "budgets"
  }
}

/**
 * Why reply windows get no drafts now, said before any is due: AI paused or not set up, no drafting model, or the
 * budget spent. Null while they can, and when the owner switched AI or the job off themselves.
 */
export function draftingRestriction(
  status: Pick<ModelsStatus, "drafting" | "classification" | "paused" | "jobs">
): string | null {
  if (status.paused) return "AI is paused in Console. Reply windows get no drafts until it resumes."
  if (!status.drafting && !status.classification) return "AI isn't set up. Reply windows get no drafts until it is."
  if (!status.drafting) return "No drafting model is set up. Reply windows get no drafts until one is."

  const check = status.jobs.find(({ job }) => job === "windowDraft")?.check
  if (check === undefined || check._tag === "Ok" || check._tag === "Off") return null

  return check.until === "tomorrow" ?
    "The day's AI budget is spent. Reply windows get drafts again after 00:00 UTC." :
    "The month's AI budget is spent. Reply windows get drafts again next month."
}
