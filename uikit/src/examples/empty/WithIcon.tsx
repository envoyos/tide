import { useCallback, useMemo, useRef, useState } from "react"

import { Button } from "@envoyos/tide-ui/button"
import { Empty } from "@envoyos/tide-ui/empty"
import {
  FileSpreadsheetIcon,
  FileTextIcon,
  FolderIcon,
  FolderOpenIcon,
  ImageIcon,
  UnplugIcon
} from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"
import { toast } from "@envoyos/tide-ui/toast"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const FOLDER = <FolderIcon />

const SYNCED = [
  { name: "Brand guidelines.pdf", size: "4.2 MB", icon: <FileTextIcon aria-hidden="true" /> },
  { name: "Q3 budget.xlsx", size: "312 KB", icon: <FileSpreadsheetIcon aria-hidden="true" /> },
  { name: "Launch hero.png", size: "1.8 MB", icon: <ImageIcon aria-hidden="true" /> }
] as const

// Connecting swaps the empty state for the list, so after a press the button that appears takes focus.
export default function WithIcon() {
  const [connected, setConnected] = useState(false)
  const acted = useRef(false)
  const focusAction = useCallback((node: HTMLButtonElement | null) => {
    if (node !== null && acted.current) node.focus()
  }, [])
  const connect = useCallback(async () => {
    await wait(1200)
    acted.current = true
    setConnected(true)
    toast.success("Folder connected", { description: "Design, 3 files synced." })
  }, [])
  const disconnect = useCallback(() => {
    acted.current = true
    setConnected(false)
  }, [])
  const action = useMemo(
    () => (
      <Button ref={focusAction} variant="outline" onClick={connect}>
        <FolderOpenIcon aria-hidden="true" />
        Choose a folder
      </Button>
    ),
    [connect, focusAction]
  )

  if (!connected) {
    return (
      <Empty
        icon={FOLDER}
        title="No files synced"
        description="Choose a folder on this computer. Its files show up here and stay in sync."
        actions={action}
      />
    )
  }
  return (
    <div className="flex w-full max-w-[440px] flex-col gap-3">
      <ItemGroup className="rounded-2xl">
        {SYNCED.map((file) => (
          <Item
            key={file.name}
            media={<span className="grid place-items-center text-icon [&_svg]:size-4">{file.icon}</span>}
            title={file.name}
            actions={<span className="text-sm text-fg-muted">{file.size}</span>}
          />
        ))}
      </ItemGroup>
      <Button ref={focusAction} variant="ghost" className="self-center" onClick={disconnect}>
        <UnplugIcon aria-hidden="true" />
        Disconnect folder
      </Button>
    </div>
  )
}
