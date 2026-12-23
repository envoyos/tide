import { Avatar } from "@envoyos/tide-ui/avatar"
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
import { QuoteIcon } from "lucide-react"

import { avatar } from "../../docs/samples/team.ts"

const QUOTES = [
  {
    quote: "We replaced three internal dashboards in a week. The tables alone saved us a sprint.",
    name: "Lee Robinson",
    username: "leerob",
    role: "Developer relations"
  },
  {
    quote: "Every component already looks finished, so our reviews are about the product, not the padding.",
    name: "Emil Kowalski",
    username: "emilkowalski",
    role: "Design engineer"
  },
  {
    quote: "Keyboard support everywhere. Our support team lives in the data table now.",
    name: "Tanner Linsley",
    username: "tannerlinsley",
    role: "Library author"
  }
] as const

export default function Autoplay() {
  return (
    <Carousel aria-label="What teams say" loop defaultPlaying interval={5000} className="max-w-[440px]">
      <CarouselViewport>
        <CarouselContent>
          {QUOTES.map((item) => (
            <CarouselItem key={item.username}>
              <figure className="flex h-full flex-col gap-4 rounded-2xl bg-bg p-6 shadow-card dark:bg-bg-2">
                <QuoteIcon aria-hidden="true" className="size-5 text-icon" />
                <blockquote className="m-0 text-[17px] leading-[26px] font-medium text-fg">{item.quote}</blockquote>
                <figcaption className="mt-auto flex items-center gap-3">
                  <Avatar name={item.name} src={avatar(item.username)} />
                  <span className="flex flex-col">
                    <span className="text-sm font-semibold">{item.name}</span>
                    <span className="text-sm text-fg-muted">{item.role}</span>
                  </span>
                </figcaption>
              </figure>
            </CarouselItem>
          ))}
        </CarouselContent>
      </CarouselViewport>
      <CarouselControls>
        <CarouselPrevious />
        <CarouselDots count={QUOTES.length} />
        <CarouselNext />
      </CarouselControls>
    </Carousel>
  )
}
