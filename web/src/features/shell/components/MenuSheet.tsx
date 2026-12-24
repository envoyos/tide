import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@envoyos/tide-ui/sheet"

import { Sidebar } from "./Sidebar.tsx"

/** The phone's menu: the sidebar in a sheet from the left. */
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
