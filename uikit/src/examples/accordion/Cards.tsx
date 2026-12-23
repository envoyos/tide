import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@envoyos/tide-ui/accordion"

const FAQ = [
  {
    value: "what",
    q: "Is it accessible?",
    a: "Yes. It follows the WAI-ARIA accordion pattern, with full keyboard support and the right roles on every part."
  },
  {
    value: "cost",
    q: "Is it styled?",
    a: "It comes with calm defaults that follow your theme tokens. Pass a className to change anything."
  },
  {
    value: "accounts",
    q: "Can several items be open?",
    a: "Yes. Set multiple and each item opens and closes on its own."
  },
  {
    value: "rules",
    q: "Is it animated?",
    a: "Panels animate their measured height, and the icon turns with a small spring. Reduced motion skips both."
  }
] as const

const FIRST_OPEN = ["what"]

export default function Cards() {
  return (
    <Accordion defaultValue={FIRST_OPEN} className="max-w-[560px]">
      {FAQ.map((item) => (
        <AccordionItem key={item.value} value={item.value}>
          <AccordionTrigger>{item.q}</AccordionTrigger>
          <AccordionPanel>{item.a}</AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
