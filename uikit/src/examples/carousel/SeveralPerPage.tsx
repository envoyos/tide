import {
  Carousel,
  CarouselContent,
  CarouselControls,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport
} from "@envoyos/tide-ui/carousel"
import {
  BarChart3Icon,
  CalendarIcon,
  FileTextIcon,
  FolderKanbanIcon,
  MessagesSquareIcon,
  ReceiptIcon
} from "@envoyos/tide-ui/icons"
import { cn } from "@envoyos/tide-ui/lib/cn"

const FEATURES = [
  { title: "Projects", detail: "12 active", Icon: FolderKanbanIcon, tint: "bg-accent-100 text-accent-700" },
  { title: "Reports", detail: "Weekly on Monday", Icon: BarChart3Icon, tint: "bg-info-tint text-info-fg" },
  { title: "Invoices", detail: "3 due this week", Icon: ReceiptIcon, tint: "bg-valid-tint text-valid-fg" },
  { title: "Calendar", detail: "Design review at 14:00", Icon: CalendarIcon, tint: "bg-warning-tint text-warning-fg" },
  { title: "Files", detail: "42 GB of 100 GB", Icon: FileTextIcon, tint: "bg-danger-tint text-danger-fg" },
  { title: "Messages", detail: "5 unread", Icon: MessagesSquareIcon, tint: "bg-field text-fg" }
] as const

const PER_PAGE = 3

export default function SeveralPerPage() {
  return (
    <Carousel aria-label="Features" slidesPerPage={PER_PAGE} className="max-w-[560px]">
      <CarouselViewport>
        <CarouselContent className="gap-3">
          {FEATURES.map((item) => (
            <CarouselItem key={item.title} className="basis-[calc((100%-1.5rem)/3)]">
              <div className="flex h-36 flex-col rounded-xl bg-bg p-4 shadow-hairline">
                <span className={cn("mb-auto grid size-9 place-items-center rounded-lg", item.tint)}>
                  <item.Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="font-semibold">{item.title}</span>
                <span className="truncate text-sm text-fg-muted">{item.detail}</span>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
      </CarouselViewport>
      <CarouselControls>
        <CarouselPrevious />
        <CarouselDots count={Math.ceil(FEATURES.length / PER_PAGE)} />
        <CarouselNext />
      </CarouselControls>
    </Carousel>
  )
}
