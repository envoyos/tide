import { Button } from "@envoyos/tide-ui/button"
import { SendIcon } from "@envoyos/tide-ui/icons"

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 1800))

const deploy = wait
const saveChanges = wait

export default function Pending() {
  return (
    <>
      <Button onClick={deploy} pendingAnnouncement="Deploying">
        Deploy
      </Button>
      <Button variant="secondary" onClick={saveChanges} pendingAnnouncement="Saving">
        Save changes
      </Button>
      <Button variant="outline" loading>
        Loading
      </Button>
      <Button variant="accent" loading>
        Upgrading
      </Button>
      <Button variant="danger" loading>
        Deleting
      </Button>
      <Button size="icon" variant="soft" loading aria-label="Sending">
        <SendIcon aria-hidden="true" />
      </Button>
    </>
  )
}
