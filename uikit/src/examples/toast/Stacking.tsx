import { Button } from "@envoyos/tide-ui/button"
import { toast } from "@envoyos/tide-ui/toast"
import { UsersIcon } from "lucide-react"

const burst = () => {
  toast("Leah Moreno joined the workspace")
  window.setTimeout(() => toast("Gabriel Stone joined the workspace"), 250)
  window.setTimeout(() => toast("Dev Malhotra joined the workspace"), 500)
  window.setTimeout(() => toast.success("3 new members"), 750)
}

export default function Stacking() {
  return (
    <Button variant="secondary" onClick={burst}>
      <UsersIcon aria-hidden="true" />
      Three joins in a row
    </Button>
  )
}
