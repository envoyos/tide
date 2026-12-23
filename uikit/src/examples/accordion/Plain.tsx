import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from "@envoyos/tide-ui/accordion"

export default function Plain() {
  return (
    <Accordion variant="plain" className="max-w-[440px]">
      <AccordionItem value="why">
        <AccordionTrigger>
          Why can I only see projects I belong to, and how do I get access to the others?
        </AccordionTrigger>
        <AccordionPanel>
          Projects are private to their members. Ask an owner to invite you from the project's member settings.
        </AccordionPanel>
      </AccordionItem>
      <AccordionItem value="data">
        <AccordionTrigger>Where are my files stored?</AccordionTrigger>
        <AccordionPanel>In your workspace storage, encrypted at rest.</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
}
