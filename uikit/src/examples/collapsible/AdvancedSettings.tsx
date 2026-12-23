import { Button } from "@envoyos/tide-ui/button"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@envoyos/tide-ui/collapsible"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"
import { toast } from "@envoyos/tide-ui/toast"

const save = () => toast.success("Workspace settings saved")

function SettingSwitch({ id, title, defaultChecked }: {
  readonly id: string
  readonly title: string
  readonly defaultChecked: boolean
}) {
  return (
    <div className="flex h-12 items-center justify-between rounded-md bg-field px-3">
      <Label htmlFor={id} className="font-normal">{title}</Label>
      <Switch id={id} defaultChecked={defaultChecked} />
    </div>
  )
}

export default function AdvancedSettings() {
  return (
    <div className="w-full max-w-[400px] rounded-2xl bg-bg p-5 shadow-card dark:bg-bg-2">
      <div className="flex h-12 items-center justify-between font-medium">
        Workspace <span className="font-normal text-fg-muted">Acme</span>
      </div>
      <Collapsible className="mt-2">
        <CollapsibleTrigger>Advanced</CollapsibleTrigger>
        <CollapsiblePanel className="pt-3">
          <div className="flex flex-col gap-2 text-[15px]">
            <SettingSwitch id="backups" title="Automatic backups every 15 minutes" defaultChecked />
            <SettingSwitch id="summary" title="Daily summary at 08:00" defaultChecked={false} />
            <SettingSwitch id="public" title="Public project links" defaultChecked={false} />
          </div>
        </CollapsiblePanel>
      </Collapsible>
      <Button block onClick={save} className="mt-4">
        Save changes
      </Button>
    </div>
  )
}
