import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from "@envoyos/tide-ui/tabs"

const SECTIONS = ["Overview", "Projects", "Members", "Billing", "Integrations", "Security", "Audit log"] as const

const SECTION_NOTES: Record<string, string> = {
  overview: "Name, logo and the workspace URL.",
  projects: "Who can create projects, and the default template.",
  members: "13 members and 2 pending invites.",
  billing: "Team plan, renews on January 9.",
  integrations: "GitHub, Slack and Linear are connected.",
  security: "Passkeys required, sessions expire after 30 days.",
  "audit log": "Every change to settings, kept for a year."
}

export default function ManyTabs() {
  return (
    <Tabs defaultValue="overview" className="w-full max-w-[360px]">
      <TabsList aria-label="Settings">
        {SECTIONS.map((section) => (
          <TabsTab key={section} value={section.toLowerCase()}>
            {section}
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanels>
        {SECTIONS.map((section) => (
          <TabsPanel key={section} value={section.toLowerCase()} className="pt-3 text-sm text-fg-muted">
            {SECTION_NOTES[section.toLowerCase()]}
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  )
}
