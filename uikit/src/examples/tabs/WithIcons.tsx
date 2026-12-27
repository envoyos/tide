import { Badge } from "@envoyos/tide-ui/badge"
import { ActivityIcon, FolderIcon, UserIcon } from "@envoyos/tide-ui/icons"
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from "@envoyos/tide-ui/tabs"

import { PROJECTS } from "../../docs/samples/team.ts"

const ACTIVITY_COUNT = 4

const PANELS = [
  { value: "projects", text: `${PROJECTS.length} projects, 2 updated today.` },
  { value: "account", text: "Team plan, renews on January 9." },
  { value: "activity", text: `${ACTIVITY_COUNT} updates since yesterday.` }
] as const

export default function WithIcons() {
  return (
    <>
      <div className="-m-1 max-w-[calc(100%+8px)] shrink-0 overflow-x-auto overscroll-x-contain p-1">
        <Tabs defaultValue="projects">
          <TabsList aria-label="Workspace">
            <TabsTab value="projects">
              <FolderIcon aria-hidden="true" />
              Projects
              <Badge size="sm">{PROJECTS.length}</Badge>
            </TabsTab>
            <TabsTab value="account">
              <UserIcon aria-hidden="true" />
              Account
            </TabsTab>
            <TabsTab value="activity">
              <ActivityIcon aria-hidden="true" />
              Activity
              <Badge size="sm" tone="accent">
                {ACTIVITY_COUNT}
              </Badge>
            </TabsTab>
          </TabsList>
          <TabsPanels>
            {PANELS.map((panel) => (
              <TabsPanel key={panel.value} value={panel.value} className="pt-3 text-sm text-fg-muted">
                {panel.text}
              </TabsPanel>
            ))}
          </TabsPanels>
        </Tabs>
      </div>
      <div className="-m-1 max-w-[calc(100%+8px)] shrink-0 overflow-x-auto overscroll-x-contain p-1">
        <Tabs defaultValue="projects">
          <TabsList variant="pill" aria-label="Workspace">
            <TabsTab value="projects">
              <FolderIcon aria-hidden="true" />
              Projects
            </TabsTab>
            <TabsTab value="account">
              <UserIcon aria-hidden="true" />
              Account
            </TabsTab>
            <TabsTab value="activity">
              <ActivityIcon aria-hidden="true" />
              Activity
            </TabsTab>
          </TabsList>
          <TabsPanels>
            {PANELS.map((panel) => (
              <TabsPanel key={panel.value} value={panel.value} className="pt-3 text-sm text-fg-muted">
                {panel.text}
              </TabsPanel>
            ))}
          </TabsPanels>
        </Tabs>
      </div>
    </>
  )
}
