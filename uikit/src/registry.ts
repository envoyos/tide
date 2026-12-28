import type { ComponentType } from "react"

import {
  ActivityIcon,
  BookOpenIcon,
  BrainIcon,
  CalendarIcon,
  ChartColumnIcon,
  CompassIcon,
  DropletIcon,
  FileTextIcon,
  HouseIcon,
  LayersIcon,
  LayoutGridIcon,
  LayoutPanelLeftIcon,
  LightbulbIcon,
  ListIcon,
  type LucideIcon,
  MessageCircleIcon,
  MessageCircleQuestionMarkIcon,
  MousePointerClickIcon,
  PackageIcon,
  PaletteIcon,
  RssIcon,
  SettingsIcon,
  SparklesIcon,
  TableIcon,
  TextCursorInputIcon,
  UsersIcon
} from "@envoyos/tide-ui/icons"

export type Section = "brand" | "foundations" | "components" | "product"

export const SECTIONS: ReadonlyArray<{ readonly id: Section; readonly label: string }> = [
  { id: "brand", label: "Brand" },
  { id: "foundations", label: "Foundations" },
  { id: "components", label: "Components" },
  { id: "product", label: "Product" }
]

/** Every sidebar group: its section and icon. Key order is the order groups are listed in. */
export const GROUPS = {
  Logo: { section: "brand", icon: DropletIcon },
  Basics: { section: "foundations", icon: PaletteIcon },
  Motion: { section: "foundations", icon: SparklesIcon },
  Actions: { section: "components", icon: MousePointerClickIcon },
  Forms: { section: "components", icon: TextCursorInputIcon },
  Overlays: { section: "components", icon: LayersIcon },
  Menus: { section: "components", icon: ListIcon },
  Navigation: { section: "components", icon: CompassIcon },
  Display: { section: "components", icon: LayoutGridIcon },
  Feedback: { section: "components", icon: MessageCircleIcon },
  Layout: { section: "components", icon: LayoutPanelLeftIcon },
  Data: { section: "components", icon: TableIcon },
  Reference: { section: "components", icon: BookOpenIcon },
  Posts: { section: "product", icon: FileTextIcon },
  People: { section: "product", icon: UsersIcon },
  Activity: { section: "product", icon: ActivityIcon },
  Home: { section: "product", icon: HouseIcon },
  Suggestions: { section: "product", icon: LightbulbIcon },
  Ask: { section: "product", icon: MessageCircleQuestionMarkIcon },
  Memory: { section: "product", icon: BrainIcon },
  Results: { section: "product", icon: ChartColumnIcon },
  Planning: { section: "product", icon: CalendarIcon },
  Feed: { section: "product", icon: RssIcon },
  Settings: { section: "product", icon: SettingsIcon },
  /** Kit components that no screen in the app renders yet. */
  "No screen yet": { section: "product", icon: PackageIcon }
} as const satisfies Readonly<Record<string, { readonly section: Section; readonly icon: LucideIcon }>>

export type Group = keyof typeof GROUPS

const GROUP_ORDER = Object.keys(GROUPS)

export interface PageMeta {
  readonly title: string
  /** Sidebar group inside its section. */
  readonly group: Group
  readonly order?: number
  /** One line under the page title. */
  readonly lead?: string
  /** Libraries the page is built on, shown as chips. */
  readonly uses?: ReadonlyArray<string>
}

export interface DocPage {
  readonly section: Section
  readonly slug: string
  readonly meta: PageMeta
  /** Loads the page's own chunk. */
  readonly load: () => Promise<ComponentType>
}

// Only the metadata ships in the entry (see `pageMeta` in vite.config.ts); each page loads when opened.
const metas = import.meta.glob<PageMeta>("./pages/*/*.tsx", { query: "?meta", import: "meta", eager: true })
const components = import.meta.glob<ComponentType>("./pages/*/*.tsx", { import: "default" })

export const PAGES: ReadonlyArray<DocPage> = Object.entries(metas)
  .map(([path, meta]) => {
    const [, section = "", file = ""] = /\.\/pages\/([^/]+)\/([^/]+)\.tsx$/.exec(path) ?? []
    const load = components[path]
    if (load === undefined) throw new Error(`${path} has metadata but no page`)
    if (GROUPS[meta.group].section !== section) {
      throw new Error(`${path}: group ${meta.group} belongs to ${GROUPS[meta.group].section}`)
    }
    return {
      section: section as Section,
      slug: file,
      meta,
      load
    }
  })
  .toSorted(
    (a, b) =>
      sectionRank(a.section) - sectionRank(b.section) ||
      groupRank(a.meta.group) - groupRank(b.meta.group) ||
      (a.meta.order ?? 100) - (b.meta.order ?? 100) ||
      a.meta.title.localeCompare(b.meta.title)
  )

function sectionRank(section: Section): number {
  return SECTIONS.findIndex((entry) => entry.id === section)
}

function groupRank(group: Group): number {
  return GROUP_ORDER.indexOf(group)
}

export function findPage(section: string, slug: string): DocPage | undefined {
  return PAGES.find((page) => page.section === section && page.slug === slug)
}

export function groupsOf(
  section: Section
): ReadonlyArray<{ group: Group; pages: ReadonlyArray<DocPage> }> {
  const groups = new Map<Group, Array<DocPage>>()
  for (const page of PAGES) {
    if (page.section !== section) {
      continue
    }
    const list = groups.get(page.meta.group) ?? []
    list.push(page)
    groups.set(page.meta.group, list)
  }
  return [...groups].map(([group, pages]) => ({ group, pages }))
}
