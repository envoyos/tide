import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@envoyos/tide-ui/accordion"

const FAQ = [
  {
    value: "accessible",
    q: "Is it accessible?",
    a: "Yes. It follows the WAI-ARIA accordion pattern, and each trigger says if its panel is open."
  },
  {
    value: "styled",
    q: "Is it styled?",
    a: "Yes. It uses your theme tokens. Pass a className to change anything."
  },
  {
    value: "multiple",
    q: "Can several items be open?",
    a: "Yes. Set multiple and each item opens and closes on its own."
  },
  {
    value: "animated",
    q: "Is it animated?",
    a: "Panels animate their measured height, and the plus turns into a cross. Reduced motion skips both."
  }
] as const

const FIRST_OPEN = ["accessible"]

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
