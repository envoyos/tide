import { Badge } from "@envoyos/tide-ui/badge"
import { Tabs, TabsList, TabsTab } from "@envoyos/tide-ui/tabs"
import { ActivityIcon, FolderIcon, UserIcon } from "lucide-react"

import { PROJECTS } from "../../docs/samples/team.ts"

const ACTIVITY_COUNT = 4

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
        </Tabs>
      </div>
    </>
  )
}
