import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CopyIcon,
  GlobeIcon,
  KeyRoundIcon,
  LockIcon,
  type LucideIcon,
  MessageCircleIcon,
  PauseIcon,
  PlusIcon,
  QrCodeIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  ShareIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  UserRoundIcon,
  XIcon
} from "@envoyos/tide-ui/icons"

import { CodeBlock, Section } from "../../docs/kit.tsx"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Icons",
  group: "Basics",
  order: 5,
  lead: "Lucide, from one module, at its own stroke. Icon-only buttons always carry an aria-label.",
  uses: ["lucide-react"]
}

const ICONS: ReadonlyArray<{ readonly name: string; readonly Icon: LucideIcon }> = [
  { name: "Plus", Icon: PlusIcon },
  { name: "Check", Icon: CheckIcon },
  { name: "X", Icon: XIcon },
  { name: "ChevronLeft", Icon: ChevronLeftIcon },
  { name: "ChevronDown", Icon: ChevronDownIcon },
  { name: "Copy", Icon: CopyIcon },
  { name: "Share", Icon: ShareIcon },
  { name: "QrCode", Icon: QrCodeIcon },
  { name: "Send", Icon: SendIcon },
  { name: "ArrowUpRight", Icon: ArrowUpRightIcon },
  { name: "Search", Icon: SearchIcon },
  { name: "Settings", Icon: SettingsIcon },
  { name: "SlidersHorizontal", Icon: SlidersHorizontalIcon },
  { name: "Lock", Icon: LockIcon },
  { name: "KeyRound", Icon: KeyRoundIcon },
  { name: "Pause", Icon: PauseIcon },
  { name: "MessageCircle", Icon: MessageCircleIcon },
  { name: "UserRound", Icon: UserRoundIcon },
  { name: "Globe", Icon: GlobeIcon },
  { name: "Sparkles", Icon: SparklesIcon }
]

const SIZES = [
  { px: 14, className: "size-3.5", where: "small controls" },
  { px: 16, className: "size-4", where: "everywhere else" },
  { px: 20, className: "size-5", where: "screens and features" }
] as const

export default function IconsPage() {
  return (
    <>
      <Section title="Set">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {ICONS.map(({ name, Icon }) => (
            <div
              key={name}
              className="flex flex-col items-center gap-3 rounded-xl bg-bg px-2 py-5 shadow-hairline"
            >
              <Icon className="size-5 text-fg" aria-hidden="true" />
              <span className="truncate font-mono text-[11px] text-fg-subtle">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Sizes">
        <div className="flex items-end gap-10 rounded-2xl bg-bg p-8 shadow-hairline">
          {SIZES.map(({ className, px, where }) => (
            <div key={px} className="flex flex-col items-center gap-3">
              <SparklesIcon className={className} aria-hidden="true" />
              <span className="text-[11px] text-fg-subtle">{px}px, {where}</span>
            </div>
          ))}
        </div>
        <CodeBlock
          code={`import { CopyIcon } from "@envoyos/tide-ui/icons"\n\n<CopyIcon className="size-4" aria-hidden="true" />`}
        />
      </Section>
    </>
  )
}
