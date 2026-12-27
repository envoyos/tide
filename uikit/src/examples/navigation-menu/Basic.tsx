import { type MouseEvent, type ReactNode, useCallback, useState } from "react"

import {
  BookOpenIcon,
  ChartLineIcon,
  DatabaseIcon,
  NewspaperIcon,
  PuzzleIcon,
  UsersIcon,
  ZapIcon
} from "@envoyos/tide-ui/icons"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTopLink,
  NavigationMenuTrigger
} from "@envoyos/tide-ui/navigation-menu"

const PRODUCT = [
  {
    title: "Analytics",
    description: "See how people use your product, in real time.",
    icon: <ChartLineIcon aria-hidden="true" />
  },
  {
    title: "Automations",
    description: "Run a workflow whenever something happens.",
    icon: <ZapIcon aria-hidden="true" />
  },
  {
    title: "Reports",
    description: "Scheduled summaries for the whole team.",
    icon: <NewspaperIcon aria-hidden="true" />
  }
] as const

const RESOURCES = [
  {
    title: "Documentation",
    description: "Guides and references, from setup to scale.",
    icon: <BookOpenIcon aria-hidden="true" />
  },
  {
    title: "Integrations",
    description: "Connect the tools your team already uses.",
    icon: <PuzzleIcon aria-hidden="true" />
  },
  {
    title: "Data export",
    description: "Download everything as CSV or JSON.",
    icon: <DatabaseIcon aria-hidden="true" />
  },
  {
    title: "Community",
    description: "Ask questions and share what you built.",
    icon: <UsersIcon aria-hidden="true" />
  }
] as const

const PAGES: Record<string, string> = {
  ...Object.fromEntries([...PRODUCT, ...RESOURCES].map((link) => [link.title, link.description])),
  Pricing: "Free for 3 seats, then $12 a seat each month.",
  Changelog: "What shipped this week, and what changed."
}

function DemoLink({
  title,
  description,
  icon,
  current,
  onNavigate
}: {
  readonly title: string
  readonly description: string
  readonly icon: ReactNode
  readonly current: boolean
  readonly onNavigate: (title: string) => void
}) {
  // The demo navigates in place; in an app, the href (or your router's link) does.
  const navigate = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onNavigate(title)
  }, [onNavigate, title])
  return (
    <NavigationMenuLink
      href={`#${title.toLowerCase().replaceAll(" ", "-")}`}
      current={current}
      title={title}
      description={description}
      icon={icon}
      onClick={navigate}
    />
  )
}

function TopLink({ title, current, onNavigate }: {
  readonly title: string
  readonly current: boolean
  readonly onNavigate: (title: string) => void
}) {
  const navigate = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onNavigate(title)
  }, [onNavigate, title])
  return (
    <NavigationMenuTopLink href={`#${title.toLowerCase()}`} current={current} onClick={navigate}>
      {title}
    </NavigationMenuTopLink>
  )
}

export default function Basic() {
  const [page, setPage] = useState("Analytics")
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <NavigationMenu aria-label="Main">
        <NavigationMenuList className="flex-wrap justify-center">
          <NavigationMenuItem value="product">
            <NavigationMenuTrigger>Product</NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="m-0 flex w-[min(18rem,calc(100vw-3rem))] list-none flex-col gap-0.5 p-0">
                {PRODUCT.map((link) => (
                  <li key={link.title}>
                    <DemoLink {...link} current={page === link.title} onNavigate={setPage} />
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem value="resources">
            <NavigationMenuTrigger>Resources</NavigationMenuTrigger>
            <NavigationMenuContent>
              <ul className="m-0 grid w-[min(480px,calc(100vw-3rem))] list-none grid-cols-1 gap-0.5 p-0 sm:grid-cols-2">
                {RESOURCES.map((link) => (
                  <li key={link.title}>
                    <DemoLink {...link} current={page === link.title} onNavigate={setPage} />
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <TopLink title="Pricing" current={page === "Pricing"} onNavigate={setPage} />
          </NavigationMenuItem>
          <NavigationMenuItem>
            <TopLink title="Changelog" current={page === "Changelog"} onNavigate={setPage} />
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
      <div
        className="flex w-full max-w-[420px] flex-col gap-1 rounded-xl bg-bg-2 px-5 py-4 shadow-hairline"
        aria-live="polite"
      >
        <span className="text-[12px] font-medium text-fg-subtle">Current page</span>
        <span className="text-[17px] font-semibold tracking-[-0.01em]">{page}</span>
        <span className="text-sm text-fg-muted">{PAGES[page]}</span>
      </div>
    </div>
  )
}
