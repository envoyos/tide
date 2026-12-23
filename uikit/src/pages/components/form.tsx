import { Preview, PropsTable, Section } from "../../docs/kit.tsx"
import createProject from "../../examples/form/CreateProject.tsx?example"
import formError from "../../examples/form/FormError.tsx?example"
import nativeChecks from "../../examples/form/NativeChecks.tsx?example"
import type { PageMeta } from "../../registry.ts"

export const meta: PageMeta = {
  title: "Form",
  group: "Forms",
  order: 20,
  lead: "Validation, field errors, a summary and a pending submit button.",
  uses: ["@ui-sdk/react/field", "motion", "web-haptics"]
}

const PROPS = [
  {
    name: "validate",
    type: "(values) => FormFieldErrors | undefined | Promise<…>",
    description: "Runs after the browser's checks. Return a message per invalid field."
  },
  {
    name: "onSubmit",
    type: "(values, form) => void | FormIssues | Promise<…>",
    description: "Runs with valid values. Return FormIssues, or throw, to show errors."
  },
  { name: "FormField name", type: "string", description: "Wires a Field to the form's error for that name." },
  { name: "FormFieldError", type: "component", description: "The field's message, under its control." },
  {
    name: "FormSummary minErrors",
    type: "number",
    default: "2",
    description: "Show the field error list at this count."
  },
  {
    name: "FormSummary title",
    type: "(count) => ReactNode",
    default: "\"Fix 2 problems to continue\"",
    description: "The heading above the list of field errors."
  },
  { name: "FormSubmit", type: "ButtonProps", description: "A submit Button, pending while submitting." },
  { name: "useForm()", type: "{ errors, formError, pending, focusField }", description: "For parts of your own." }
] as const

export default function FormPage() {
  return (
    <>
      <Section title="Create a project">
        <Preview height="xl" example={createProject} />
      </Section>

      <Section title="Native checks only">
        <Preview example={nativeChecks} />
      </Section>

      <Section title="Form error">
        <Preview example={formError} />
      </Section>

      <Section title="Props">
        <PropsTable rows={PROPS} />
      </Section>
    </>
  )
}
