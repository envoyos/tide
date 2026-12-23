import { Avatar } from "@envoyos/tide-ui/avatar"
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from "@envoyos/tide-ui/tabs"

import { avatar, PROJECTS, TEAM } from "../../docs/samples/team.ts"

const SHOWN_PROJECTS = PROJECTS.slice(0, 3).map((project) => ({
  ...project,
  ownerName: TEAM.find((member) => member.username === project.owner)?.name ?? project.owner
}))
const ACCOUNT = [
  ["Name", "Gabriel Stone"],
  ["Email", "gabriel@example.com"],
  ["Plan", "Team"]
] as const
const ACTIVITY = [
  { username: "leah_moreno", name: "Leah Moreno", action: "merged the website redesign", when: "12m" },
  { username: "iris_chen", name: "iris_chen", action: "published version 2.4", when: "1h" },
  { username: "gabe_stone", name: "Gabriel Stone", action: "invited 2 members", when: "3h" },
  { username: "gabe_stone", name: "Gabriel Stone", action: "moved billing to the Team plan", when: "Yesterday" }
] as const

export default function Underline() {
  return (
    <Tabs defaultValue="projects" className="w-full max-w-md self-start">
      <TabsList aria-label="Workspace">
        <TabsTab value="projects">Projects</TabsTab>
        <TabsTab value="account">Account</TabsTab>
        <TabsTab value="activity">Activity</TabsTab>
        <TabsTab value="settings" disabled>
          Settings
        </TabsTab>
      </TabsList>
      <TabsPanels>
        <TabsPanel value="projects">
          <ul className="overflow-hidden rounded-xl shadow-hairline">
            {SHOWN_PROJECTS.map((project) => (
              <li
                key={project.id}
                className="flex h-12 items-center gap-3 px-4 font-medium [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
              >
                <Avatar size="xs" name={project.ownerName} src={avatar(project.owner)} />
                {project.name}
                <span className="ms-auto text-[13px] font-normal text-fg-muted">{project.updated}</span>
              </li>
            ))}
          </ul>
        </TabsPanel>
        <TabsPanel value="account">
          <dl className="overflow-hidden rounded-xl shadow-hairline">
            {ACCOUNT.map(([key, value]) => (
              <div
                key={key}
                className="flex h-12 items-center justify-between px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
              >
                <dt className="text-[13px] text-fg-muted">{key}</dt>
                <dd className="m-0 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </TabsPanel>
        <TabsPanel value="activity">
          <ul className="flex flex-col gap-3">
            {ACTIVITY.map((entry) => (
              <li key={entry.action} className="flex items-center gap-3 text-sm">
                <Avatar size="xs" name={entry.name} src={avatar(entry.username)} />
                <span className="min-w-0 flex-1 truncate text-fg-muted">
                  <span className="font-medium text-fg">{entry.name}</span> {entry.action}
                </span>
                <span className="shrink-0 text-[13px] text-fg-subtle">{entry.when}</span>
              </li>
            ))}
          </ul>
        </TabsPanel>
      </TabsPanels>
    </Tabs>
  )
}
