/**
 * The phone's menu sheet.
 * @stability unstable
 * @since 0.0.1
 */
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@envoyos/tide-ui/sheet"

import { Sidebar } from "./Sidebar.tsx"

/**
 * Shows the phone's menu: the sidebar in a sheet from the left. `onNavigate` runs when a link inside is followed, so
 * the caller can close the sheet.
 * @stability unstable
 * @category components
 * @since 0.0.1
 */
export function MenuSheet({ open, onOpenChange, waitingCount, onSearch, onNavigate }: {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly waitingCount: number | undefined
  readonly onSearch: () => void
  readonly onNavigate: () => void
}) {
  return (
    <Sheet side="left" open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-[320px]">
        <SheetHeader>
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <SheetBody className="p-0">
          <Sidebar waitingCount={waitingCount} onSearch={onSearch} onNavigate={onNavigate} />
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
