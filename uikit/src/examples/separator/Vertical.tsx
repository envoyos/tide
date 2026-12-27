import { BookOpenIcon, CodeXmlIcon, HistoryIcon } from "@envoyos/tide-ui/icons"
import { Separator } from "@envoyos/tide-ui/separator"

export default function Vertical() {
  return (
    <nav aria-label="Resources" className="flex h-6 items-center gap-4 text-sm">
      <a href="#vertical" className="flex items-center gap-1.5 text-fg-muted hover:text-fg focus-ring">
        <BookOpenIcon aria-hidden="true" className="size-4" />
        Docs
      </a>
      <Separator orientation="vertical" />
      <a href="https://github.com" className="flex items-center gap-1.5 text-fg-muted hover:text-fg focus-ring">
        <CodeXmlIcon aria-hidden="true" className="size-4" />
        GitHub
      </a>
      <Separator orientation="vertical" />
      <a href="#vertical" className="flex items-center gap-1.5 text-fg-muted hover:text-fg focus-ring">
        <HistoryIcon aria-hidden="true" className="size-4" />
        Changelog
      </a>
    </nav>
  )
}
