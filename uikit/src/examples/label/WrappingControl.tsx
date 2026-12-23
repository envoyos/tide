import { Checkbox } from "@envoyos/tide-ui/checkbox"
import { Label } from "@envoyos/tide-ui/label"
import { Switch } from "@envoyos/tide-ui/switch"

export default function WrappingControl() {
  return (
    <div className="flex flex-col gap-4">
      <Label>
        <Checkbox defaultChecked />
        Email me product updates
      </Label>
      <Label>
        <Switch />
        Pause notifications
      </Label>
      <Label>
        <Checkbox disabled defaultChecked />
        Locked while a payment is pending
      </Label>
      <Label>
        <Switch disabled />
        Disabled switch
      </Label>
    </div>
  )
}
