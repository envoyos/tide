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
import { UsersIcon } from "@envoyos/tide-ui/icons"
import { Item, ItemGroup } from "@envoyos/tide-ui/item"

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
          <ItemGroup>
            {TEAM.map((member) => (
              <Item
                key={member.username}
                media={<Avatar name={member.name} src={avatar(member.username)} size="sm" />}
                title={member.name}
                description={member.email}
                actions={<span className="text-sm text-fg-muted">{member.role}</span>}
              />
            ))}
          </ItemGroup>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
