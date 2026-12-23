/** Sample workspaces and the brand colors their marks use, so every page draws Northwind or Acme the same way. */

/** Colors for sample brand marks: workspaces, projects and products that pick their own color. */
export const BRAND_COLORS = {
  violet: "#7c3aed",
  blue: "#0b5db3",
  green: "#0b7a52"
} as const

export interface Workspace {
  readonly id: string
  readonly name: string
  readonly color: string
  readonly members: number
}

export const NORTHWIND: Workspace = { id: "northwind", name: "Northwind", color: BRAND_COLORS.violet, members: 1947 }
export const ACME: Workspace = { id: "acme", name: "Acme Inc.", color: BRAND_COLORS.blue, members: 4812 }
export const FABRIKAM: Workspace = { id: "fabrikam", name: "Fabrikam", color: BRAND_COLORS.green, members: 312 }

export const WORKSPACES: ReadonlyArray<Workspace> = [NORTHWIND, ACME, FABRIKAM]
