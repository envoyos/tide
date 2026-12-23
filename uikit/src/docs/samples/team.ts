/**
 * Sample data for the component pages: a team with drawn portraits, and the projects, payments and activity a typical
 * app shows. Product pages keep their own data in `tide.ts`.
 */
import { portrait } from "./pictures.ts"

export interface Member {
  readonly name: string
  /** Username; also seeds the portrait. */
  readonly username: string
  readonly role: string
  readonly email: string
  readonly status: "online" | "away" | "offline"
}

/** A member's portrait, drawn locally so the catalog requests nothing from GitHub. */
export const avatar = (username: string): string => portrait(username)

export const TEAM: ReadonlyArray<Member> = [
  { name: "Iris Chen", username: "iris_chen", role: "Design engineer", email: "iris@example.com", status: "online" },
  { name: "Tomas Reyes", username: "tomas_reyes", role: "Founder", email: "tomas@example.com", status: "online" },
  {
    name: "Leah Moreno",
    username: "leah_moreno",
    role: "Developer relations",
    email: "leah@example.com",
    status: "away"
  },
  { name: "Gabriel Stone", username: "gabe_stone", role: "CEO", email: "gabriel@example.com", status: "online" },
  { name: "Dev Malhotra", username: "dev_malhotra", role: "Engineer", email: "dev@example.com", status: "offline" },
  {
    name: "Signe Halvorsen",
    username: "signe_h",
    role: "Open source",
    email: "signe@example.com",
    status: "away"
  },
  { name: "Elin Sato", username: "elin_sato", role: "Framework author", email: "elin@example.com", status: "online" },
  { name: "Ruth Adeyemi", username: "ruth_adeyemi", role: "Engineer", email: "ruth@example.com", status: "offline" },
  { name: "Kit Donnelly", username: "kit_donnelly", role: "Educator", email: "kit@example.com", status: "away" },
  {
    name: "Marta Albescu",
    username: "marta_albescu",
    role: "Engineer",
    email: "marta@example.com",
    status: "online"
  },
  {
    name: "Elias Brandt",
    username: "elias_brandt",
    role: "Design engineer",
    email: "elias@example.com",
    status: "online"
  },
  { name: "Pia Castell", username: "pia_castell", role: "Designer", email: "pia@example.com", status: "offline" },
  {
    name: "Tobias Lind",
    username: "tobias_lind",
    role: "Library author",
    email: "tobias@example.com",
    status: "away"
  }
]

/** A team member by username, so a demo names the person it shows whatever the order of `TEAM`. */
export function teamMember(username: string): Member {
  const found = TEAM.find((candidate) => candidate.username === username)
  if (found === undefined) throw new Error(`No sample member ${username}`)
  return found
}

export interface Project {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly owner: string
  readonly status: "active" | "paused" | "archived"
  readonly updated: string
  readonly members: number
}

export const PROJECTS: ReadonlyArray<Project> = [
  {
    id: "prj_1",
    name: "Website",
    description: "Marketing site and docs",
    owner: "leah_moreno",
    status: "active",
    updated: "2h ago",
    members: 6
  },
  {
    id: "prj_2",
    name: "Mobile app",
    description: "iOS and Android",
    owner: "tomas_reyes",
    status: "active",
    updated: "Yesterday",
    members: 4
  },
  {
    id: "prj_3",
    name: "Design system",
    description: "Tokens and components",
    owner: "iris_chen",
    status: "active",
    updated: "3d ago",
    members: 8
  },
  {
    id: "prj_4",
    name: "Billing",
    description: "Plans, invoices and usage",
    owner: "gabe_stone",
    status: "paused",
    updated: "1w ago",
    members: 3
  },
  {
    id: "prj_5",
    name: "Analytics",
    description: "Events and dashboards",
    owner: "tobias_lind",
    status: "active",
    updated: "5h ago",
    members: 5
  },
  {
    id: "prj_6",
    name: "Legacy API",
    description: "v1 endpoints",
    owner: "dev_malhotra",
    status: "archived",
    updated: "Mar 2",
    members: 2
  }
]

export interface Payment {
  readonly id: string
  readonly customer: string
  readonly email: string
  readonly amount: number
  readonly status: "paid" | "pending" | "failed" | "refunded"
  readonly method: "card" | "bank" | "paypal"
  readonly date: string
}

export const PAYMENTS: ReadonlyArray<Payment> = [
  {
    id: "INV-1042",
    customer: "Acme Inc.",
    email: "billing@acme.com",
    amount: 1250,
    status: "paid",
    method: "card",
    date: "Dec 9"
  },
  {
    id: "INV-1041",
    customer: "Globex",
    email: "ap@globex.com",
    amount: 420,
    status: "pending",
    method: "bank",
    date: "Dec 8"
  },
  {
    id: "INV-1040",
    customer: "Initech",
    email: "finance@initech.com",
    amount: 89,
    status: "failed",
    method: "card",
    date: "Dec 7"
  },
  {
    id: "INV-1039",
    customer: "Umbrella",
    email: "pay@umbrella.com",
    amount: 3200,
    status: "paid",
    method: "paypal",
    date: "Dec 6"
  },
  {
    id: "INV-1038",
    customer: "Hooli",
    email: "billing@hooli.com",
    amount: 640,
    status: "refunded",
    method: "card",
    date: "Dec 4"
  },
  {
    id: "INV-1037",
    customer: "Stark Industries",
    email: "ap@stark.com",
    amount: 9800,
    status: "paid",
    method: "bank",
    date: "Dec 3"
  },
  {
    id: "INV-1036",
    customer: "Wayne Enterprises",
    email: "billing@wayne.com",
    amount: 2150,
    status: "pending",
    method: "card",
    date: "Dec 1"
  },
  {
    id: "INV-1035",
    customer: "Soylent",
    email: "pay@soylent.com",
    amount: 310,
    status: "paid",
    method: "card",
    date: "Nov 29"
  }
]

/** Monthly visitors and signups for chart demos. */
export const TRAFFIC: ReadonlyArray<{ readonly month: string; readonly visitors: number; readonly signups: number }> = [
  { month: "Jan", visitors: 18_200, signups: 640 },
  { month: "Feb", visitors: 21_400, signups: 720 },
  { month: "Mar", visitors: 19_800, signups: 690 },
  { month: "Apr", visitors: 24_900, signups: 910 },
  { month: "May", visitors: 28_300, signups: 1_040 },
  { month: "Jun", visitors: 26_700, signups: 980 },
  { month: "Jul", visitors: 31_500, signups: 1_210 },
  { month: "Aug", visitors: 34_800, signups: 1_330 },
  { month: "Sep", visitors: 33_100, signups: 1_280 },
  { month: "Oct", visitors: 38_600, signups: 1_470 },
  { month: "Nov", visitors: 41_200, signups: 1_590 },
  { month: "Dec", visitors: 44_900, signups: 1_720 }
]
