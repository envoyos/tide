import { type ChangeEvent, type ComponentProps, type ReactNode, useCallback, useMemo, useState } from "react"

import { Avatar } from "@envoyos/tide-ui/avatar"
import { Badge } from "@envoyos/tide-ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@envoyos/tide-ui/dropdown-menu"
import { Kbd } from "@envoyos/tide-ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarSearch,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar
} from "@envoyos/tide-ui/sidebar"
import { Switch } from "@envoyos/tide-ui/switch"
import { toast } from "@envoyos/tide-ui/toast"
import {
  CheckIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  EllipsisIcon,
  FolderIcon,
  InboxIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon
} from "lucide-react"

import { avatar, PROJECTS, TEAM } from "../../docs/samples/team.ts"

const MAIN = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboardIcon },
  { id: "inbox", label: "Inbox", Icon: InboxIcon, badge: "12" }
] as const

const SUB_PROJECTS = PROJECTS.slice(0, 3)
const COMPANIES = ["Acme Inc.", "Globex", "Initech"] as const

const PLUS = <PlusIcon aria-hidden="true" />
const INVITE = <UserPlusIcon aria-hidden="true" />
const COPY = <CopyIcon aria-hidden="true" />
const LOG_OUT = <LogOutIcon aria-hidden="true" />
const USER = <UserIcon aria-hidden="true" />
const SETTINGS = <SettingsIcon aria-hidden="true" />

const TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  inbox: "Inbox",
  team: "Team",
  settings: "Settings",
  account: "Profile",
  ...Object.fromEntries(PROJECTS.map((project) => [project.id, project.name])),
  ...Object.fromEntries(TEAM.map((member) => [member.username, member.name]))
}

const titleOf = (id: string) => TITLES[id] ?? id

/** Resolves to whether the text landed, so the caller confirms only a real copy. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    toast.error("Couldn't copy", { description: "Select the text and copy it by hand." })
    return false
  }
}

const runTeam = async (value: string) => {
  if (value === "copy") {
    if (await copyText("https://app.example.com/join/7Hq2")) toast.success("Invite link copied")
  }
  if (value === "invite") {
    toast("Opened the invite form")
  }
  if (value === "leave") {
    toast.warning("You left the team")
  }
}

const addWorkspace = () => toast("Opened the new workspace form")

// The menus open from the sidebar's own row parts, so they keep the sidebar's look and rail behaviour.
const renderRowAction = (props: ComponentProps<"button">) => <SidebarMenuAction {...props} showOnHover />
const renderAccountButton = (props: ComponentProps<"button">) => <SidebarMenuButton {...props} tooltip="Account" />

const WORKSPACES = TEAM.slice(1, 3)
const ME = TEAM[1]

const STATS = [
  { label: "Open tasks", value: "24", change: "6 due this week" },
  { label: "Shipped", value: "9", change: "3 more than last week" },
  { label: "Online now", value: "6", change: "of 13 members" }
] as const

const MESSAGES = [
  { username: "leerob", subject: "Can you review the pricing page?", when: "9:41", unread: true },
  { username: "shadcn", subject: "New button variants are ready", when: "8:15", unread: true },
  { username: "rauchg", subject: "Launch moved to Thursday", when: "Yesterday", unread: false },
  { username: "gaearon", subject: "Notes from the planning call", when: "Mon", unread: false }
] as const

const SETTING_ROWS = [
  { label: "Email me a weekly summary", on: true },
  { label: "Notify me when I'm mentioned", on: true },
  { label: "Show completed tasks", on: false }
] as const

const STATUS_TONE = { active: "live", paused: "paused", archived: "neutral" } as const

const nameOf = (username: string) => TEAM.find((member) => member.username === username)?.name ?? username

const row = "flex items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"

/** What the page shows for each item, so picking one visibly changes the page. */
function PageView({ active }: { readonly active: string }) {
  const project = PROJECTS.find((item) => item.id === active)
  const member = TEAM.find((item) => item.username === active)

  if (active === "dashboard") {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {STATS.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 rounded-lg bg-bg-2 p-4 shadow-hairline">
            <span className="text-[13px] text-fg-muted">{stat.label}</span>
            <span className="text-2xl font-semibold tracking-[-0.02em] tabular">{stat.value}</span>
            <span className="text-[12px] text-fg-subtle">{stat.change}</span>
          </div>
        ))}
      </div>
    )
  }

  if (active === "inbox") {
    return (
      <ul className="overflow-hidden rounded-lg bg-bg-2 shadow-hairline">
        {MESSAGES.map((message) => (
          <li key={message.subject} className={`${row} h-14`}>
            <Avatar size="sm" name={nameOf(message.username)} src={avatar(message.username)} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{nameOf(message.username)}</span>
              <span className="truncate text-[13px] text-fg-muted">{message.subject}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[12px] text-fg-subtle">
              {message.when}
              {message.unread
                ? <span role="img" aria-label="Unread" className="size-2 rounded-full bg-accent" />
                : null}
            </span>
          </li>
        ))}
      </ul>
    )
  }

  if (project) {
    return (
      <div className="flex flex-col gap-4 rounded-lg bg-bg-2 p-5 shadow-hairline">
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold">{project.name}</span>
          <Badge size="sm" tone={STATUS_TONE[project.status]} className="capitalize">
            {project.status}
          </Badge>
        </div>
        <p className="text-sm text-fg-muted">{project.description}</p>
        <div className="flex items-center gap-3 text-[13px] text-fg-muted">
          <Avatar size="xs" name={nameOf(project.owner)} src={avatar(project.owner)} />
          Led by {nameOf(project.owner)}, {project.members} members, updated {project.updated}
        </div>
      </div>
    )
  }

  if (active === "team") {
    return (
      <ul className="grid gap-2 sm:grid-cols-2">
        {TEAM.slice(0, 6).map((person) => (
          <li key={person.username} className="flex items-center gap-3 rounded-lg bg-bg-2 p-3 shadow-hairline">
            <Avatar size="sm" name={person.name} src={avatar(person.username)} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{person.name}</span>
              <span className="truncate text-[12px] text-fg-muted">{person.role}</span>
            </span>
          </li>
        ))}
      </ul>
    )
  }

  if (active === "settings") {
    return (
      <ul className="overflow-hidden rounded-lg bg-bg-2 shadow-hairline">
        {SETTING_ROWS.map((setting) => (
          <li key={setting.label} className={`${row} h-14 justify-between text-sm font-medium`}>
            {setting.label}
            <Switch defaultChecked={setting.on} aria-label={setting.label} />
          </li>
        ))}
      </ul>
    )
  }

  if (member) {
    return (
      <div className="flex items-center gap-4 rounded-lg bg-bg-2 p-5 shadow-hairline">
        <Avatar size="lg" name={member.name} src={avatar(member.username)} />
        <span className="flex min-w-0 flex-col">
          <span className="text-lg font-semibold">{member.name}</span>
          <span className="text-sm text-fg-muted">{member.role}, {member.email}</span>
        </span>
      </div>
    )
  }

  return null
}

function DemoItem({
  id,
  active,
  onSelect,
  tooltip,
  children
}: {
  readonly id: string
  readonly active: string
  readonly onSelect: (id: string) => void
  readonly tooltip: string
  readonly children: ReactNode
}) {
  const select = useCallback(() => onSelect(id), [id, onSelect])
  return (
    <SidebarMenuButton isActive={active === id} tooltip={tooltip} onClick={select}>
      {children}
    </SidebarMenuButton>
  )
}

function DemoSubItem({
  id,
  label,
  active,
  onSelect
}: {
  readonly id: string
  readonly label: string
  readonly active: string
  readonly onSelect: (id: string) => void
}) {
  const select = useCallback(() => onSelect(id), [id, onSelect])
  // The demo switches views in place; in an app, render your router's link here.
  const renderButton = useCallback(
    (props: Record<string, unknown>) => <button type="button" {...props} onClick={select} />,
    [select]
  )
  return (
    <SidebarMenuSubItem>
      <SidebarMenuSubButton render={renderButton} isActive={active === id}>
        <span>{label}</span>
      </SidebarMenuSubButton>
    </SidebarMenuSubItem>
  )
}

function DemoPage({ active }: { readonly active: string }) {
  const { collapsed } = useSidebar()
  return (
    <SidebarInset>
      <header className="flex h-14 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--color-hairline)]">
        <SidebarTrigger />
        <span className="text-[15px] font-semibold text-fg">{titleOf(active)}</span>
        <span className="ms-auto hidden items-center gap-1.5 text-[13px] text-fg-subtle sm:flex">
          {collapsed ? "Rail" : "Expanded"}, press <Kbd size="sm">⌘</Kbd>
          <Kbd size="sm">B</Kbd>
        </span>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        {/* Profile, from the account menu, shows the signed-in member's own card. */}
        <PageView active={active === "account" && ME ? ME.username : active} />
      </div>
    </SidebarInset>
  )
}

/** Every item switches the page, and every menu and action runs. */
export function AppSidebar({ loading = false }: { readonly loading?: boolean }) {
  const [active, setActive] = useState("dashboard")
  const [company, setCompany] = useState<string>(COMPANIES[0])
  const [query, setQuery] = useState("")
  const switchCompany = useCallback((value: string) => {
    if (value === "new") {
      toast("Opened the new workspace form")
      return
    }
    setCompany(value)
  }, [])
  const runAccount = useCallback((value: string) => {
    if (value === "signout") {
      toast("Signed out")
      return
    }
    setActive(value)
  }, [])
  const onQuery = useCallback((event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value), [])
  const needle = query.trim().toLowerCase()
  const main = MAIN.filter((item) => item.label.toLowerCase().includes(needle))
  const matches = useMemo(
    () => (needle === "" ? null : <span className="text-[12px] text-fg-subtle tabular">{main.length}</span>),
    [main.length, needle]
  )

  return (
    <>
      <Sidebar>
        <SidebarHeader>
          <DropdownMenu onAction={switchCompany}>
            <DropdownMenuTrigger
              bare
              aria-label={`Switch workspace, now ${company}`}
              className="flex h-9 w-full items-center gap-3 rounded-sm px-3 hover:bg-hover"
            >
              <span className="grid size-4 shrink-0 place-items-center rounded-[5px] bg-ink text-[10px] font-bold text-on-ink">
                {company.charAt(0)}
              </span>
              <span className="truncate text-[15px] font-semibold text-ink transition-opacity group-data-[collapsible=icon]/sidebar:opacity-0">
                {company}
              </span>
              <ChevronsUpDownIcon
                aria-hidden="true"
                className="ms-auto size-4 shrink-0 text-icon transition-opacity group-data-[collapsible=icon]/sidebar:opacity-0"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[240px]">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                {COMPANIES.map((name) => (
                  <DropdownMenuItem key={name} value={name}>
                    {name}
                    {name === company ? <CheckIcon aria-label="Current" className="ms-auto text-accent" /> : null}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem value="new" icon={PLUS}>
                New workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <SidebarSearch value={query} onChange={onQuery} end={matches} />
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>
              <span>Workspace</span>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {loading ?
                  ["70%", "52%", "84%", "60%"].map((width) => (
                    <li key={width}>
                      <SidebarMenuSkeleton width={width} />
                    </li>
                  )) :
                  main.map(({ id, label, Icon, ...rest }) => (
                    <SidebarMenuItem key={id}>
                      <DemoItem id={id} active={active} onSelect={setActive} tooltip={label}>
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                      </DemoItem>
                      {"badge" in rest ? <SidebarMenuBadge variant="accent">{rest.badge}</SidebarMenuBadge> : null}
                    </SidebarMenuItem>
                  ))}
                {!loading && main.length === 0 ?
                  <li className="px-3 py-2 text-sm text-fg-subtle">Nothing matches “{query.trim()}”</li> :
                  null}
                <SidebarMenuItem collapsible defaultOpen>
                  <SidebarMenuButton tooltip="Projects">
                    <FolderIcon aria-hidden="true" />
                    <span className="flex-1">Projects</span>
                  </SidebarMenuButton>
                  <SidebarMenuSub>
                    {SUB_PROJECTS.map((project) => (
                      <DemoSubItem
                        key={project.id}
                        id={project.id}
                        label={project.name}
                        active={active}
                        onSelect={setActive}
                      />
                    ))}
                  </SidebarMenuSub>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <DemoItem id="team" active={active} onSelect={setActive} tooltip="Team">
                    <UsersIcon aria-hidden="true" />
                    <span>Team</span>
                  </DemoItem>
                  <SidebarMenuBadge>{TEAM.length}</SidebarMenuBadge>
                  <DropdownMenu onAction={runTeam}>
                    <DropdownMenuTrigger bare render={renderRowAction} aria-label="Team options">
                      <EllipsisIcon aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" side="right">
                      <DropdownMenuItem value="invite" icon={INVITE}>
                        Invite people
                      </DropdownMenuItem>
                      <DropdownMenuItem value="copy" icon={COPY}>
                        Copy invite link
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem value="leave" icon={LOG_OUT} destructive>
                        Leave team
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarGroup collapsible>
            <SidebarGroupLabel>
              <span>Workspaces</span>
            </SidebarGroupLabel>
            <SidebarGroupAction aria-label="Add workspace" onClick={addWorkspace}>
              <PlusIcon aria-hidden="true" />
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                {WORKSPACES.map((member) => (
                  <SidebarMenuItem key={member.username}>
                    <DemoItem id={member.username} active={active} onSelect={setActive} tooltip={member.name}>
                      <Avatar
                        size="xs"
                        name={member.name}
                        src={avatar(member.username)}
                        className="size-4 opacity-100!"
                      />
                      <span>{member.name}</span>
                    </DemoItem>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarSeparator className="my-0" />
        <SidebarFooter className="shadow-none">
          <SidebarMenu>
            <SidebarMenuItem>
              <DemoItem id="settings" active={active} onSelect={setActive} tooltip="Settings">
                <SettingsIcon aria-hidden="true" />
                <span>Settings</span>
              </DemoItem>
            </SidebarMenuItem>
            {ME ?
              (
                <SidebarMenuItem>
                  <DropdownMenu onAction={runAccount}>
                    <DropdownMenuTrigger bare render={renderAccountButton} aria-label="Account">
                      <Avatar size="xs" name={ME.name} src={avatar(ME.username)} className="size-4 opacity-100!" />
                      <span className="flex min-w-0 flex-col text-start leading-tight">
                        <span className="truncate">{ME.name}</span>
                        <span className="truncate text-[12px] font-normal text-fg-subtle">{ME.email}</span>
                      </span>
                      <ChevronsUpDownIcon aria-hidden="true" className="ms-auto text-icon" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" side="top" className="w-[240px]">
                      <DropdownMenuItem value="account" icon={USER}>
                        Profile
                      </DropdownMenuItem>
                      <DropdownMenuItem value="settings" icon={SETTINGS} shortcut="mod+,">
                        Settings
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem value="signout" icon={LOG_OUT}>
                        Sign out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              ) :
              null}
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <DemoPage active={active} />
    </>
  )
}

export default function AppShell() {
  return (
    <div className="h-[560px] w-full overflow-hidden rounded-xl bg-bg shadow-hairline">
      <SidebarProvider contained storageKey={null} shortcut={false}>
        <AppSidebar />
      </SidebarProvider>
    </div>
  )
}
