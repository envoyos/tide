import { Kbd, KbdGroup } from "@envoyos/tide-ui/kbd"

export default function Combinations() {
  return (
    <>
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
      <KbdGroup>
        <Kbd>⇧</Kbd>
        <Kbd>⌘</Kbd>
        <Kbd>M</Kbd>
      </KbdGroup>
      <Kbd>Esc</Kbd>
      <Kbd>↵</Kbd>
    </>
  )
}
