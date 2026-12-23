import { Avatar } from "@envoyos/tide-ui/avatar"
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHandle,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from "@envoyos/tide-ui/drawer"
import { UsersIcon } from "lucide-react"

import { avatar, TEAM } from "../../docs/samples/team.ts"

const SNAP_POINTS = [0.45, 1]

export default function SnapPoints() {
  return (
    <Drawer snapPoints={SNAP_POINTS} expandOnScroll>
      <DrawerTrigger variant="outline">
        <UsersIcon aria-hidden="true" />
        {TEAM.length} members
      </DrawerTrigger>
      <DrawerContent grip={false} className="h-[calc(100dvh-3rem)]">
        <DrawerHandle aria-label="Resize" className="mt-1.5" />
        <DrawerHeader className="pt-2">
          <DrawerTitle>Team members</DrawerTitle>
          <DrawerDescription>Drag up or scroll to see everyone.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <ul className="overflow-hidden rounded-xl shadow-hairline">
            {TEAM.map((member) => (
              <li
                key={member.username}
                className="flex h-16 items-center gap-3 px-4 [&+&]:shadow-[inset_0_1px_0_var(--color-hairline)]"
              >
                <Avatar name={member.name} src={avatar(member.username)} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{member.name}</span>
                  <span className="truncate text-sm text-fg-muted">{member.email}</span>
                </div>
                <span className="shrink-0 text-sm text-fg-muted">{member.role}</span>
              </li>
            ))}
          </ul>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
