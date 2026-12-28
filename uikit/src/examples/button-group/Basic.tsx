import { Button } from "@envoyos/tide-ui/button"
import { ButtonGroup, ButtonGroupSeparator } from "@envoyos/tide-ui/button-group"
import { CopyIcon, ExternalLinkIcon, PencilIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

async function copyPath() {
  try {
    await navigator.clipboard.writeText("src/components/header.tsx")
  } catch {
    toast.error("Couldn't copy", { description: "Select the path and copy it by hand." })
    return
  }
  toast.success("Copied the file path")
}

const editFile = () => toast("Opened header.tsx in the editor")
const openFile = () => toast("Opened header.tsx in a new tab")

export default function Basic() {
  return (
    <ButtonGroup aria-label="File">
      <Button variant="secondary" onClick={copyPath}>
        <CopyIcon aria-hidden="true" />
        Copy path
      </Button>
      <ButtonGroupSeparator />
      <Button variant="secondary" onClick={editFile}>
        <PencilIcon aria-hidden="true" />
        Edit
      </Button>
      <ButtonGroupSeparator />
      <Button variant="secondary" onClick={openFile}>
        <ExternalLinkIcon aria-hidden="true" />
        Open
      </Button>
    </ButtonGroup>
  )
}
